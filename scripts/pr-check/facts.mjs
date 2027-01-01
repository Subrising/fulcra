import { readFileSync } from "node:fs";
import { posix } from "node:path";

const patterns = Object.entries(
  JSON.parse(readFileSync(new URL("paths.json", import.meta.url))),
).map(([pattern, reason]) => [new RegExp(pattern, "i"), reason]);
const owner = (path) => /^(?:packages|plugins)\/([^/]+)(?:\/|$)/.exec(path)?.[1] ?? "repository";

const split = (text) => text.split("\0").filter(Boolean);

const testName = (path) => /\.(test|spec)\.[^/]+$/.test(path);
const isTest = (path) => testName(path) || /(^|\/)e2e\//.test(path);
const helper = (path) =>
  /(^|\/)(test-utils|fixtures|support|e2e)[/.]/.test(path) && /\.[cm]?[jt]sx?$/.test(path);
const modulePath = (path) =>
  path.replace(/(?:\.(?:native|web|ios|android))?\.[cm]?[jt]sx?$/, "").replace(/\/index$/, "");

function imports(git, head, packages, helpers, product) {
  if (!packages.length) return [];
  const names = new Map();
  for (const file of split(
    git("ls-tree", "-rz", "--name-only", head, "--", "packages", "plugins"),
  )) {
    if (!/^(packages|plugins)\/[^/]+\/package\.json$/.test(file) || !packages.includes(owner(file)))
      continue;
    const manifest = JSON.parse(git("show", head + ":" + file));
    if (manifest.name) names.set(manifest.name, { root: posix.dirname(file), manifest });
  }
  const targets = new Map();
  for (const file of helpers) {
    const key = modulePath(file);
    if (!targets.has(key)) targets.set(key, []);
    targets.get(key).push(file);
  }
  function mark(path) {
    for (const file of targets.get(modulePath(path)) ?? []) product.add(file);
  }
  let lines;
  try {
    lines = git(
      "grep",
      "-IzE",
      "-A1",
      "(from|import|require)",
      head,
      "--",
      "*.[jt]s",
      "*.[jt]sx",
      "*.[cm][jt]s",
      "*.[cm][jt]sx",
    );
  } catch (error) {
    if (error.status === 1) return [];
    throw error;
  }
  const found = new Set();
  for (const [file, code] of importLines(lines, head)) {
    if (!code || isTest(file) || /^\s*(\/\/|\*)/.test(code)) continue;
    for (const [, source] of code.matchAll(
      /\b(?:from|import|require)\s*\(?\s*["'`]([^"'`]+)["'`]/g,
    )) {
      const root = resolveImport(file, source, names, mark);
      if (!root) continue;
      const pkg = owner(root);
      if (pkg !== owner(file) && packages.includes(pkg) && owner(file) !== "repository")
        found.add(owner(file));
    }
  }
  return [...found].sort();
}

// Git grep includes one context line for imports split before the module name.
function* importLines(lines, head) {
  let pending;
  for (const line of lines.split("\n")) {
    const [file, text] = line.slice(head.length + 1).split("\0");
    if (!text) continue;
    const code = pending?.file === file ? pending.code + " " + text : text;
    pending = /\b(?:from|import|require)\s*\(?\s*$/.test(text) ? { file, code: text } : null;
    yield [file, code];
  }
}

function resolveImport(file, source, names, mark) {
  let root;
  if (source.startsWith(".")) {
    root = posix.join(posix.dirname(file), source);
    mark(root);
  } else {
    const alias = source.startsWith("@/");
    const name = source
      .split("/")
      .slice(0, source.startsWith("@") ? 2 : 1)
      .join("/");
    const workspace = names.get(name);
    if (!alias && !workspace) return null;
    root = alias ? (file.match(/^(?:packages|plugins)\/[^/]+/)?.[0] ?? ".") : workspace.root;
    const sub = source.slice(alias ? 2 : name.length + 1);
    mark(posix.join(root, sub));
    mark(posix.join(root, "src", sub.replace(/^dist\//, "")));
    if (workspace) markExports(workspace, sub, mark);
  }
  return root;
}

function markExports({ root, manifest }, sub, mark) {
  const entries = manifest.exports ?? {};
  function visit(value, match = "") {
    if (typeof value === "string")
      mark(posix.join(root, value.replace("*", () => match).replace(/^(\.\/)?dist\//, "src/")));
    else if (value && typeof value === "object")
      Object.values(value).forEach((item) => visit(item, match));
  }
  for (const [key, value] of Object.entries(entries)) {
    const [prefix, suffix] = key.split("*");
    const request = "./" + sub;
    if (suffix !== undefined && request.startsWith(prefix) && request.endsWith(suffix))
      visit(value, request.slice(prefix.length, request.length - suffix.length));
  }
  if (!sub) visit([manifest.main, manifest.module, manifest.types]);
  visit(
    entries[sub ? "./" + sub : "."] ??
      (!sub && !Object.keys(entries).some((k) => k.startsWith(".")) ? entries : null),
  );
}

function strip(code) {
  return code.replace(
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,
    (s) => s.replace(/[^\n]/g, " "),
  );
}
function inspect(code, path, tests, previous) {
  const clean = strip(code);
  const helpers = new Set();
  const count = (text) =>
    [...text.matchAll(/(?<!function )\b(\w+)(?:\.\w+)*\s*\(/g)].filter(
      ([, name]) => /^(expect|assert)/.test(name) || helpers.has(name),
    ).length;
  for (const [, name, body] of clean.matchAll(/\bfunction\s+(\w+)\s*\([^)]*\)\s*\{([^{}]*)\}/g)) {
    if (count(body)) helpers.add(name);
  }
  const aliases = new Set(
    [...clean.matchAll(/\bconst\s+(\w+)\s*=[^;\n]*\?\s*test\s*:\s*test\.skip\b/g)].map((m) => m[1]),
  );
  const cases = [
    ...clean.matchAll(
      /(?<![\w.])(x?(?:it|test|describe|suite))(?:(?:\.skipIf|\.each)\([^\n;]*?\)\s*|\.(?:skip|only|todo|concurrent))*\(/g,
    ),
  ].filter((m) => !m[0].endsWith(".skip(") || /^\s*["'`]/.test(code.slice(m.index + m[0].length)));
  if (aliases.size) {
    for (const call of clean.matchAll(/\b(\w+)\s*\(/g)) if (aliases.has(call[1])) cases.push(call);
    cases.sort((a, b) => a.index - b.index);
  }
  for (const [i, m] of cases.entries()) {
    const block = clean.slice(m.index, cases[i + 1]?.index);
    const title =
      code
        .slice(m.index + m[0].length)
        .trimStart()
        .match(/^(["'`])((?:\\.|(?!\1)[^\\])*)\1/)?.[2] ?? "";
    // Consume one previous finding per title, independently for each rule.
    function report(rule) {
      const key = rule + ":" + title;
      const n = previous.get(key) ?? 0;
      if (!tests) previous.set(key, n + 1);
      else if (n) previous.set(key, n - 1);
      else tests[rule].push({ path, line: clean.slice(0, m.index).split("\n").length });
    }
    if (
      aliases.has(m[1]) ||
      /^x|\.skip|\.todo/.test(m[0]) ||
      /\bskip\s*:\s*true|\b(?:test|it|t)\.skip\(/.test(block)
    )
      report("skipped");
    if (!/describe|suite/.test(m[1]) && !count(block)) report("noAssertion");
  }
  return count(clean);
}

function testLimits(git, left, right, before, after) {
  const limits =
    /timeout|limit|retr(?:y|ies)|repeats?|skip|runIf|todo|\bonly\b|workers?\b|workerCount/i;
  if (!left || !right) return limits.test(strip(before + after));
  const lines = [before, after].map((text) => strip(text).split("\n"));
  const patch = git("diff", "--no-ext-diff", "--no-textconv", "--unified=0", left, right);
  for (const m of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    for (const i of [0, 1]) {
      const start = Number(m[1 + 2 * i]) - 1;
      const count = Number(m[2 + 2 * i] ?? 1);
      if (lines[i].slice(start, start + count).some((line) => limits.test(line))) return true;
    }
  }
  return false;
}

function checkFile({ git, base, head }, { path, status }, old, tests, riskReasons) {
  const left = status === "A" ? null : base + ":" + old;
  const right = status === "D" ? null : head + ":" + path;
  const before = left ? git("show", left) : "";
  const after = right ? git("show", right) : "";
  if (testLimits(git, left, right, before, after))
    riskReasons.push({ path, reason: "test limits" });
  const was = left && isTest(old),
    now = right && isTest(path);
  if (!was && !now) return;
  const previous = new Map();
  const counts = {
    path: now ? path : old,
    before: was ? inspect(before, old, null, previous) : 0,
    after: now ? inspect(after, path, tests, previous) : 0,
  };
  tests.assertions.push(counts);
  if (!now) tests.removed.push(old);
  else if (!was) tests.added.push(path);
  else if (status !== "R" || before !== after) {
    tests.changed.push(path);
    if (counts.after < counts.before) tests.fewerAssertions.push(counts);
  }
}

const lineCount = (value) => Number(value) || 0; // Git writes "-" for binary files.

export function calculateFacts({ base, head, git }) {
  const files = [],
    riskReasons = [],
    owners = new Set();
  const paths = new Set();
  const tests = {
    assertions: [],
    added: [],
    changed: [],
    removed: [],
    skipped: [],
    noAssertion: [],
    fewerAssertions: [],
  };
  const diff = (flag) =>
    split(
      git("diff", "--no-ext-diff", "--no-textconv", "--find-renames", "-z", flag, base, head, "--"),
    );
  const status = diff("--name-status");
  const stats = diff("--numstat");
  let j = 0;
  function risk(path) {
    paths.add(path);
    owners.add(owner(path));
    const match = patterns.find(([re]) => re.test(path));
    if (match) riskReasons.push({ path, reason: match[1] });
  }
  for (let i = 0; i < status.length; ) {
    const type = status[i++][0];
    const old = status[i++];
    const path = type === "R" ? status[i++] : old;
    const [added, removed] = stats[j++].split("\t");
    if (type === "R") {
      j += 2;
      risk(old);
    }
    files.push({ path, status: type, added: lineCount(added), removed: lineCount(removed) });
    risk(path);
    if ([old, path].some((p) => isTest(p) || helper(p)))
      checkFile({ git, base, head }, files.at(-1), old, tests, riskReasons);
  }
  for (const key of ["removed", "skipped", "noAssertion", "fewerAssertions"]) {
    for (const issue of tests[key])
      riskReasons.push({ path: issue.path ?? issue, reason: "test: " + key });
  }
  const packages = [...owners].sort();
  const helpers = [...paths].filter((p) => helper(p) && !testName(p));
  const product = new Set([...paths].filter((p) => !testName(p) && !helper(p)));
  if (helpers.length) imports(git, base, packages, helpers, product);
  const importers = imports(git, head, packages, helpers, product);
  return {
    files,
    firstProductFile: [...paths].find((p) => product.has(p)),
    packages,
    importers,
    risk: riskReasons.length ? "high" : "low",
    riskReasons,
    tests,
  };
}
