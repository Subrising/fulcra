import { readFileSync } from "node:fs";
import { owner, helper, isTest, testHelpers } from "./paths.mjs";

const patterns = Object.entries(
  JSON.parse(readFileSync(new URL("paths.json", import.meta.url))),
).map(([pattern, reason]) => [new RegExp(pattern, "i"), reason]);
const split = (text) => text.split("\0").filter(Boolean);
// Preserve offsets and newlines. Inside template substitutions, scan code again.
function strip(code) {
  const token =
    /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*'|\w+|[^\s]/g;
  const template = /[`}](?:\\[\s\S]|[^`\\$]|\$(?!\{))*(?:`|\$\{)/y;
  const regex = /\/(?:\\[^\r\n]|\[(?:\\.|[^\]\\\r\n])*\]|[^/\\[\r\n])+\/[a-z]*/y;
  const templates = [];
  let out = "",
    start = 0,
    depth = 0,
    last = "";
  for (let m; (m = token.exec(code)); ) {
    const word = m[0];
    if (word === "`" || (word === "}" && templates.at(-1) === depth)) {
      if (word === "}") templates.pop();
      template.lastIndex = m.index;
      if (!template.test(code)) continue;
      token.lastIndex = template.lastIndex;
      last = "value";
      if (code[token.lastIndex - 1] === "{") {
        templates.push(depth);
        last = "{";
      }
    } else if (word === "/" && /^(?:[=(:,;!&|?{}[\]>]|return|throw|case)?$/.test(last)) {
      regex.lastIndex = m.index;
      if (!regex.test(code)) continue;
      token.lastIndex = regex.lastIndex;
      last = "value";
    } else if (/^["']/.test(word)) last = "value";
    else if (!/^\/[/*]/.test(word)) {
      if (word === "{") depth++;
      if (word === "}") depth--;
      last = word;
      continue;
    }
    out += code.slice(start, m.index) + code.slice(m.index, token.lastIndex).replace(/[^\n]/g, " ");
    start = token.lastIndex;
  }
  return out + code.slice(start);
}
function inspect(code, path, tests, previous, titles) {
  const clean = strip(code);
  const helpers = new Set();
  const count = (text, local = true) =>
    [
      ...text.matchAll(
        /(?<!function )\b(?:(?:t|ctx)\.(?=assert))?(\w+)(?:\s*\.\w+)*(?:<[^;()]+>)?\s*\((?![^()\n]*\)\s*(?:\{|:\s*(?:void|Promise)))/g,
      ),
    ].filter(([, name]) => /^(expect|assert)/.test(name) || (local && helpers.has(name))).length;
  for (const [, name, body] of clean.matchAll(
    /\bfunction\s+(\w+)\s*\((?:[^()]|\([^()]*\))*\)\s*(?::[^{};]+)?\{((?:[^{}]|(?<==)\{\w+\})*)\}/g,
  )) {
    if (count(body, false)) helpers.add(name);
  }
  const aliases = new Map();
  for (const [, name, value] of clean.matchAll(
    /\bconst\s+(\w+)\s*=\s*((?:test|it)\.(?:skipIf|runIf)\(|[^;\n]*\?\s*test\s*:\s*test\.skip\b)/g,
  ))
    aliases.set(name, !value.includes(".runIf"));
  const cases = [
    ...clean.matchAll(
      /(?<!function )(?<![\w.])(\w+)(?:\.describe)?(?:\.(?:skip|only|todo|fixme|fail|concurrent))*(?:\s*\.(?:skipIf|runIf)\([^;]*?\)\s*)?(?:\s*\.each(?:<[\s\S]*?>)?\([\s\S]*?\)\s*)?\(/g,
    ),
  ].filter((m) => {
    if (!/^(?:beforeEach|x?(?:it|test|describe|suite))$/.test(m[1]) && !aliases.has(m[1]))
      return false;
    if (/\.(skip|fixme|fail)\($/.test(m[0]))
      return /^\s*["'`]/.test(code.slice(m.index + m[0].length));
    return true;
  });
  // Consume one previous finding per title, independently for each rule.
  function report(rule, title, index) {
    const key = rule + ":" + title;
    const n = previous.get(key) ?? 0;
    if (!tests) previous.set(key, n + 1);
    else if (n) previous.set(key, n - 1);
    else tests[rule].push({ path, line: clean.slice(0, index).split("\n").length });
  }
  const prefix = clean.slice(0, cases[0]?.index);
  for (const skip of prefix.matchAll(/\b(?:test|it|t|ctx|context)\.(?:skip|fixme|fail)\(/g))
    report("skipped", "", skip.index);
  for (const [i, m] of cases.entries()) {
    const method = m[0].split("(", 1)[0].trim();
    const start = m.index + m[0].length;
    const block = clean.slice(start, cases[i + 1]?.index);
    const title =
      code
        .slice(start)
        .trimStart()
        .match(/^(["'`])((?:\\.|(?!\1)[^\\])*)\1/)?.[2] ?? "";
    const suite = /(?:^x?|\.)(?:beforeEach|describe|suite)\b/.test(method);
    if (!suite && title) titles.push({ path, title });
    if (
      aliases.get(m[1]) ||
      /^x(?:it|test|describe)\b|\.(?:skip|skipIf|todo|fixme|fail)\b/.test(method) ||
      /\bskip\s*:\s*true|\b(?:test|it|t|ctx|context)\.(?:skip|fixme|fail)\(/.test(block)
    )
      report("skipped", title, m.index);
    if (!suite && !count(block)) report("noAssertion", title, m.index);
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

function checkFile({ git, base, head }, { path, status }, old, tests, riskReasons, titles) {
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
    before: was ? inspect(before, old, null, previous, titles.before) : 0,
    after: now ? inspect(after, path, tests, previous, titles.after) : 0,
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
  const titles = { before: [], after: [] };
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
    files.push({
      path,
      ...(type === "R" ? { oldPath: old } : {}),
      status: type,
      added: lineCount(added),
      removed: lineCount(removed),
    });
    risk(path);
    if ([old, path].some((p) => isTest(p) || helper(p)))
      checkFile({ git, base, head }, files.at(-1), old, tests, riskReasons, titles);
  }
  tests.removedCases = missingTitles(titles);
  for (const key of ["removedCases", "removed", "skipped", "noAssertion", "fewerAssertions"]) {
    for (const issue of tests[key])
      riskReasons.push({ path: issue.path ?? issue, reason: "test: " + key });
  }
  const packages = [...owners].sort();
  const found = new Set();
  const helpers = testHelpers({ git, base, head, files: paths, importers: found });
  return {
    files,
    firstProductFile: [...paths].find((p) => !isTest(p) && !helpers.has(p)),
    packages,
    importers: [...found].sort(),
    risk: riskReasons.length ? "high" : "low",
    riskReasons,
    tests,
  };
}

// Match within each file first, then match moves between files.
function missingTitles({ before, after }) {
  function unmatched(items, others, key) {
    const counts = new Map();
    for (const item of others) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
    return items.filter((item) => {
      const id = key(item),
        n = counts.get(id);
      if (!n) return true;
      counts.set(id, n - 1);
      return false;
    });
  }
  const local = (item) => item.path + "\0" + item.title;
  return unmatched(
    unmatched(before, after, local),
    unmatched(after, before, local),
    (item) => item.title,
  );
}
