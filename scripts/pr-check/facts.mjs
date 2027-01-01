import { readFileSync } from "node:fs";
import { owner, helper, isTest, testHelpers } from "./paths.mjs";

const patterns = Object.entries(
  JSON.parse(readFileSync(new URL("paths.json", import.meta.url))),
).map(([pattern, reason]) => [new RegExp(pattern, "i"), reason]);
const split = (text) => text.split("\0").filter(Boolean);
function strip(code) {
  return code.replace(
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,
    (s) => s.replace(/[^\n]/g, " "),
  );
}
function inspect(code, path, tests, previous, titles) {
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
      /(?<![\w.])(x?(?:it|test|describe|suite))(?:\.describe)?(?:\.(?:skip|only|todo|fixme|fail|concurrent))*(?:\.(?:skipIf|runIf|each)\([^;]*?\)\s*)?\(/g,
    ),
  ].filter(
    (m) =>
      !m[0].match(/\.(skip|fixme|fail)\($/) || /^\s*["'`]/.test(code.slice(m.index + m[0].length)),
  );
  if (aliases.size) {
    for (const call of clean.matchAll(/\b(\w+)\s*\(/g)) if (aliases.has(call[1])) cases.push(call);
    cases.sort((a, b) => a.index - b.index);
  }
  for (const [i, m] of cases.entries()) {
    const method = m[0].split("(", 1)[0];
    const start = m.index + m[0].length;
    const block = clean.slice(start, cases[i + 1]?.index);
    const title =
      code
        .slice(start)
        .trimStart()
        .match(/^(["'`])((?:\\.|(?!\1)[^\\])*)\1/)?.[2] ?? "";
    const suite = /(?:^x?|\.)(?:describe|suite)\b/.test(method);
    if (!suite && title) titles.push({ path, title });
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
      /^x(?:it|test|describe)\b|\.(?:skip|skipIf|todo|fixme|fail)\b/.test(method) ||
      /\bskip\s*:\s*true|\b(?:test|it|t|ctx)\.(?:skip|fixme|fail)\(/.test(block)
    )
      report("skipped");
    if (!suite && !count(block)) report("noAssertion");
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
