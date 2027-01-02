import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { context, source } from "./lint.mjs";

import { isTest, testHelpers } from "./paths.mjs";

// Vitest 4 JSON failureMessages: expect, expect.fail and node:assert start with
// AssertionError. Resolved .rejects says Error: promise resolved ... instead of
// rejecting. Timeout says Error: STACK_TRACE_ERROR. Product throws say Error.
// A missing local export called through Vite says TypeError: (...name) is not
// a function. Suite message says Cannot find module or Parse failure.
// node --test: cause.name is AssertionError (also .rejects), TypeError or Error.
// Timeout is testTimeoutFailure. Load errors go to stderr: Cannot find module,
// does not provide an export named, or SyntaxError: Unexpected token.
function classify(message) {
  if (
    /^Error: (?:expected .+ to (?:have|match|be|equal|deeply|contain|include|throw)\b|Snapshot `.+` mismatched)/.test(
      message,
    ) &&
    /node_modules\/(?:vitest|@vitest\/expect)\//.test(message.split("\n")[1])
  )
    return "assertion";
  if (/^AssertionError\b|^Error: promise resolved .* instead of rejecting/s.test(message))
    return "assertion";
  if (
    /does not provide an export|Cannot find (module|package)|Failed to resolve import|Missing .* export/.test(
      message,
    )
  )
    return "import";
  if (/^TypeError: .* is not a (?:function|constructor)/.test(message)) return "not-a-function";
  if (/STACK_TRACE_ERROR|testTimeoutFailure|timed out/i.test(message)) return "timeout";
  if (/SyntaxError:|Parse failure|Transform failed|Unexpected token/.test(message))
    return "compile";
  return "other";
}
function row(file, name, status, message = "") {
  return {
    file,
    name,
    status,
    strength: "none",
    ...(status === "failed" && { class: classify(message), message: message.split("\n")[0] }),
  };
}
// Node's reporter receives structured errors before TAP formatting loses the cause.
export default async function* reporter(events) {
  let stderr = "";
  for await (const { type, data } of events) {
    if (type === "test:stderr") stderr += data.message;
    if (type !== "test:pass" && type !== "test:fail") continue;
    const error = data.details.error,
      cause = error?.cause;
    if (error?.failureType === "subtestsFailed" || data.details.type === "suite") continue;
    const message = cause?.name
      ? cause.name + ": " + cause.message
      : stderr.split("\n").find((s) => /^(SyntaxError|Error)/.test(s)) || error?.failureType;
    const status = error ? "failed" : "passed";
    const file = relative(process.cwd(), data.file ?? data.name);
    const result = row(file, data.name, data.skip || data.todo ? "skipped" : status, message);
    yield JSON.stringify(result) + "\n";
    stderr = "";
  }
}

const env = { ...process.env, CI: "true", NODE_TEST_CONTEXT: undefined };
function vitestRows(root, report) {
  const batch = [];
  const json = JSON.parse(readFileSync(report));
  for (const suite of json.testResults) {
    const file = relative(root, suite.name);
    for (const a of suite.assertionResults) {
      const skipped = ["pending", "todo", "skipped"].includes(a.status);
      batch.push(row(file, a.fullName, skipped ? "skipped" : a.status, a.failureMessages[0]));
    }
    if (suite.status === "failed" && !suite.assertionResults.some((a) => a.status === "failed"))
      batch.push(row(file, "", "failed", suite.message));
  }
  return batch;
}
function importsModule(ts, file, text, name) {
  if (!text.includes(name)) return false;
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  function visit(n) {
    if (ts.isImportDeclaration(n) && n.moduleSpecifier.text === name) return true;
    if (
      ts.isCallExpression(n) &&
      (n.expression.text === "require" || n.expression.kind === ts.SyntaxKind.ImportKeyword) &&
      n.arguments[0]?.text === name
    )
      return true;
    return ts.forEachChild(n, visit);
  }
  return visit(ast);
}
function relatedNodeTests(ts, root, targets) {
  const files = execFileSync("git", ["ls-files", "-z"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64e6,
  })
    .split("\0")
    .filter(source);
  const imports = new Map(),
    tests = [];
  for (const file of files) {
    const text = readFileSync(join(root, file), "utf8");
    if (
      isTest(file) &&
      importsModule(ts, file, text, "node:test") &&
      !/\.(real|local)\.|(^|\/)e2e\//.test(file)
    )
      tests.push(file);
    for (const [, spec] of text.matchAll(/(?:from|require|import)\s*\(?\s*["'](\.[^"']+)["']/g)) {
      const key = stem(join(dirname(file), spec));
      if (!imports.has(key)) imports.set(key, []);
      imports.get(key).push(stem(file));
    }
  }
  const seen = new Set(targets.map(stem));
  for (const key of seen) for (const importer of imports.get(key) ?? []) seen.add(importer);
  return tests.filter((f) => seen.has(stem(f)));
}
function runnerArgs({ node, pattern, files, root, related, exclude, cwd, report }) {
  return node
    ? [
        "--test",
        ...(pattern ? ["--test-skip-pattern=^(?:" + pattern + ")$"] : []),
        "--test-concurrency=1",
        "--test-reporter=" + import.meta.filename,
        ...files,
      ]
    : [
        join(root, "node_modules/vitest/vitest.mjs"),
        related ? "related" : "run",
        "--run",
        "--reporter=json",
        "--no-file-parallelism",
        ...(pattern ? ["-t", "^(?!(?:" + pattern + ")$).*"] : []),
        ...exclude.flatMap((file) => ["--exclude", relative(cwd, join(root, file))]),
        ...(related ? ["--passWithNoTests"] : []),
        "--outputFile=" + report,
        "--exclude",
        "**/*.real.*",
        "--exclude",
        "**/*.local.*",
        "--exclude",
        "**/e2e/**",
        ...files.map((f) => resolve(root, f)),
      ];
}
function run(ts, root, targets, related, dir, exclude = [], pattern = "") {
  const rows = [];
  if (related && targets.length) {
    const nodeTests = relatedNodeTests(ts, root, targets).filter((f) => !exclude.includes(f));
    rows.push(...run(ts, root, nodeTests, false, dir));
    exclude = exclude.concat(nodeTests);
    targets = targets.filter((f) => !f.startsWith("scripts/"));
  }
  const groups = Map.groupBy(targets, (f) => {
    if (!related && importsModule(ts, f, readFileSync(join(root, f), "utf8"), "node:test"))
      return "node";
    return f.match(/^(?:packages\/[^/]+|plugins)\//)?.[0] ?? ".";
  });
  for (const [group, files] of groups) {
    const node = group === "node",
      cwd = node ? root : join(root, group);
    const report = join(dir, "report.json");
    rmSync(report, { force: true });
    const args = runnerArgs({ node, pattern, files, root, related, exclude, cwd, report });
    const child = spawnSync(process.execPath, args, {
      cwd,
      encoding: "utf8",
      env,
      maxBuffer: 64e6,
    });
    if (![0, 1].includes(child.status)) throw child.error ?? Error(child.stderr);
    const batch = [];
    if (node) {
      for (const line of child.stdout.trim().split("\n").filter(Boolean))
        batch.push(JSON.parse(line));
    } else {
      if (!existsSync(report)) throw Error(child.stderr || "No Vitest report");
      batch.push(...vitestRows(root, report));
    }
    if (child.status && !batch.some((r) => r.status === "failed"))
      batch.push(row(group, "runner", "failed", child.stderr || "Runner failed"));
    if (!related)
      for (const file of files)
        if (!batch.some((r) => r.file === file))
          batch.push(row(file, "runner", "failed", "Test file was not run"));
    rows.push(...batch);
  }
  return rows;
}

// Share installed dependencies, but point workspace imports at this tree's dist.
function link(root, tree, sub = "node_modules") {
  const from = join(root, sub),
    to = join(tree, sub);
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  for (const item of readdirSync(from, { withFileTypes: true })) {
    const path = join(sub, item.name);
    if (item.name === "@getpaseo") link(root, tree, path);
    else {
      const local = join(tree, "packages", item.name);
      symlinkSync(
        sub.endsWith("@getpaseo") && existsSync(local) ? local : join(root, path),
        join(tree, path),
      );
    }
  }
}
function build(tree, targets) {
  const built = new Set();
  function dependencies(pkg) {
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }))
      if (dep.startsWith("@getpaseo/")) dependency(dep.split("/")[1]);
  }
  function dependency(name) {
    if (built.has(name)) return;
    built.add(name);
    const folder = join(tree, "packages", name),
      path = join(folder, "package.json");
    if (!existsSync(path)) return;
    const pkg = JSON.parse(readFileSync(path));
    dependencies(pkg);
    if (pkg.scripts?.build && !["app", "website", "desktop"].includes(name)) {
      console.log("Build", name);
      const result = spawnSync("npm", ["run", pkg.scripts["build:only"] ? "build:only" : "build"], {
        cwd: folder,
        env,
        encoding: "utf8",
        maxBuffer: 64e6,
      });
      if (result.error) throw result.error;
      if (result.status !== 0) {
        const lines = (result.stdout + "\n" + result.stderr).split("\n");
        const first =
          lines.find((line) => /error TS\d+|^\w*Error:|^npm error/.test(line)) ??
          lines.find((line) => line.trim() && !line.startsWith(">"));
        throw Error(name + " build failed: " + (first || result.signal));
      }
    }
  }
  function manifest(folder) {
    const path = join(tree, folder, "package.json");
    if (existsSync(path)) dependencies(JSON.parse(readFileSync(path)));
  }
  for (const file of targets) {
    const [area, workspace] = file.split("/");
    if (area === "plugins") manifest("plugins");
    if (area === "packages" || area === "plugins") manifest(join(area, workspace));
    if (existsSync(join(tree, file)))
      for (const [, name] of readFileSync(join(tree, file), "utf8").matchAll(
        /["']@getpaseo\/([\w-]+)/g,
      ))
        dependency(name);
  }
}

const stem = (file) => file.replace(/\.[cm]?[jt]sx?$/, "").replace(/\/index$/, "");
function changes(ctx) {
  const { base, head, read, files, parse, ts, existed } = ctx;
  const helpers = testHelpers(ctx),
    additions = new Map(),
    bodies = new Set(),
    previous = new Map();
  const signature = (fn) => fn.name + "\0" + fn.body.getText();
  for (const file of [...files, ...ctx.removed]) {
    if (!source(file) || isTest(file) || helpers.has(file)) continue;
    const classes = new Set();
    const old = parse(file, read(base, file), (n) => {
      if (ts.isClassLike(n)) classes.add(n.name?.text);
    });
    for (const fn of old.values()) if (fn.name) bodies.add(signature(fn));
    previous.set(file, { old, classes });
  }
  for (const file of files) {
    if (!previous.has(file)) continue;
    const { old, classes } = previous.get(file);
    const fresh = [];
    const next = parse(file, read(head, file), (n) => {
      if (ts.isClassLike(n) && n.name && !classes.has(n.name.text))
        fresh.push({ name: n.name.text });
    });
    for (const [key, fn] of next) if (fn.name && !old.has(key)) fresh.push(fn);
    const added = fresh.filter((fn) => !fn.body || !bodies.has(signature(fn)));
    if (added.length || (!existed(file) && !fresh.length)) additions.set(file, added);
  }
  return { helpers, additions };
}

function modulePath(file, spec, tree) {
  const pkg = file.match(/^packages\/[^/]+/)?.[0];
  if (pkg && /^(?:@|\/src)\//.test(spec)) return pkg + spec.replace(/^@/, "/src");
  return relative(tree, resolve(tree, dirname(file), spec));
}
function missing(r, additions, tree, existed) {
  const name = r.message
    .match(/export named ['"]([^'"]+)|([\w$]+)\)? is not a (?:function|constructor)/)
    ?.slice(1)
    .find(Boolean);
  const spec = r.message.match(/(?:module|package) ['"]([^'"]+)/i)?.[1];
  const target = spec && stem(modulePath(r.file, spec, tree));
  for (const [file, functions] of additions) {
    if (spec && target !== stem(file)) continue;
    if (name && functions.some((fn) => fn.name === name)) return true;
    if (!name && spec && !existed(file)) return true;
  }
  return false;
}
function emptyBody(ts, body, file) {
  const fn = body.parent;
  if (ts.isConstructorDeclaration(fn)) {
    const call = body.statements.find(
      (s) =>
        ts.isExpressionStatement(s) &&
        ts.isCallExpression(s.expression) &&
        s.expression.expression.kind === ts.SyntaxKind.SuperKeyword,
    );
    return call ? "{" + call.getText() + "}" : "{}";
  }
  if (!/\.[cm]?tsx?$/.test(file)) return "{}";
  // Return immediately at runtime. Keep references and inferred types visible to tsc.
  const original = ts.isBlock(body)
    ? body.getText().slice(1, -1)
    : "return (" + body.getText() + ");";
  const exit = ts.isSetAccessorDeclaration(fn) ? "return;" : "return undefined as never;";
  return "{ if (true as boolean) " + exit + " " + original + "\n}";
}
function emptyBodies(tree, additions, ts) {
  for (const [file, functions] of additions) {
    const path = join(tree, file);
    const text = readFileSync(path, "utf8");
    let end = 0,
      output = "";
    for (const { body } of functions) {
      if (!body || body.getStart() < end) continue; // An outer body already covers it.
      output += text.slice(end, body.getStart()) + emptyBody(ts, body, file);
      end = body.end;
    }
    writeFileSync(path, output + text.slice(end));
  }
}

function repeatTests(ctx, result, dir) {
  const files = new Set(result.green.map((r) => r.file));
  const related = [...files].filter((f) => !ctx.files.includes(f));
  if (related.length > 5)
    result.notes.push(`${related.length} related test files ran one time, not 20 times`);
  result.repeats = 1;
  for (const file of files) {
    if (!ctx.existed(file) || (related.length > 5 && related.includes(file))) continue;
    const prior = result.alreadyRed.filter((r) => r.file === file);
    if (prior.length && !result.green.some((r) => r.file === file && r.status === "passed"))
      continue;
    const names = prior.map((r) => r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const pattern = names.join("|");
    result.repeats = 20;
    for (let i = 2; i <= 20; i++) {
      const rows = run(ctx.ts, ctx.root, [file], false, dir, [], pattern);
      const failure = rows.find((r) => r.status === "failed");
      if (failure) {
        result.reasons.push(`${file} ${failure.name} failed on run ${i}.`);
        return;
      }
    }
  }
}

function browserOnly(ctx, notes) {
  if (!ctx.files.length && ctx.removed.length && ctx.removed.every(isTest))
    notes.push("Only removed tests");
  else if (
    ctx.files.length &&
    ctx.files.every(
      (f) => /(^|\/)e2e\//.test(f) || notes.includes(f + " not run here: CI runs them"),
    )
  )
    notes.splice(0, notes.length, "Browser tests: CI runs them, not repeated here");
  else return false;
  return true;
}
function selectTargets(ctx, related, { reasons, notes }) {
  const { files, read, head } = ctx;
  const tests = files.filter(isTest);
  if (related && (tests.length || ctx.removed.some(isTest)))
    reasons.push("Refactors must keep tests unchanged.");
  const targets = (related ? files.filter((f) => !isTest(f)) : tests).filter((f) => {
    if (!source(f) || /\.(real|local)\./.test(f)) return false;
    if (/(^|\/)e2e\//.test(f) || importsModule(ctx.ts, f, read(head, f), "@playwright/test")) {
      notes.push(f + " not run here: CI runs them");
      return false;
    }
    return true;
  });
  return targets;
}
function overlay(ctx, before, helpers, tests) {
  const fromHead = new Set([...helpers, ...tests]);
  for (const file of ctx.files) {
    const from = ctx.original(file);
    if (!fromHead.has(file) && (from === file || isTest(file))) continue;
    mkdirSync(dirname(join(before, file)), { recursive: true });
    copyFileSync(
      fromHead.has(file) ? join(ctx.root, file) : join(before, from),
      join(before, file),
    );
  }
}
function prove(ctx, dir, tree) {
  const { root, base, head, kind, files } = ctx;
  const result = {
    base,
    head,
    kind,
    red: [],
    green: [],
    empty: [],
    skips: [],
    alreadyRed: [],
    strength: "none",
    reasons: [],
    notes: [],
  };
  const { reasons, notes } = result;
  const related = kind === "refactor";
  if (kind === "documents") return result;
  const testsOnly = kind === "tests";
  if (!["feature", "fix", "refactor", "tests"].includes(kind)) throw Error("Unknown kind");
  const targets = selectTargets(ctx, related, result);
  const relatedHelpers = testsOnly ? files.filter((f) => !isTest(f) && !/(^|\/)e2e\//.test(f)) : [];
  if ((!targets.length && !relatedHelpers.length) || reasons.length) {
    if (testsOnly && browserOnly(ctx, notes)) result.strength = "green";
    else if (!reasons.length) reasons.push("No runnable tests or sources.");
    return result;
  }
  const before = tree(base);
  const { helpers, additions } =
    related || testsOnly ? { helpers: relatedHelpers, additions: new Map() } : changes(ctx);
  overlay(ctx, before, helpers, related ? [] : targets);
  function check(folder) {
    build(folder, [...targets, ...relatedHelpers]);
    const rows = run(ctx.ts, folder, targets, related, dir);
    if (relatedHelpers.length)
      rows.push(...run(ctx.ts, folder, relatedHelpers, true, dir, targets));
    return rows;
  }
  result.red = check(before);
  const absent = result.red.filter(
    (r) =>
      ["import", "not-a-function"].includes(r.class) && missing(r, additions, before, ctx.existed),
  );
  if (absent.length && [...additions.values()].some((a) => a.length)) {
    try {
      const empty = tree(head);
      emptyBodies(empty, additions, ctx.ts);
      result.empty = check(empty);
    } catch (error) {
      notes.push("Could not build or run the empty functions. " + error.message.split("\n")[0]);
    }
  }
  result.green = check(root);
  compareBase(ctx, result, tree, dir);
  if (testsOnly && !reasons.length) repeatTests(ctx, result, dir);
  return judge(result, absent);
}
const same = (a, b) => a.file === b.file && a.name === b.name;
function unconditionalSkip(ctx, file, name) {
  const { ts } = ctx;
  let found = false;
  ctx.parse(file, ctx.read(ctx.base, file), (n) => {
    if (!ts.isCallExpression(n) || n.arguments[0]?.text !== name) return;
    const options = n.arguments[1];
    if (
      /\.(skip|todo)$/.test(n.expression.getText()) ||
      options?.properties?.some(
        (p) => p.name?.text === "skip" && p.initializer?.kind === ts.SyntaxKind.TrueKeyword,
      )
    )
      found = true;
  });
  return found;
}
function compareBase(ctx, result, tree, dir) {
  const { green, red, reasons, notes } = result;
  const cases = green.filter(
    (r) =>
      r.status === "failed" ||
      (r.status === "skipped" &&
        (ctx.kind === "refactor" || !unconditionalSkip(ctx, r.file, r.name))),
  );
  const files = [
    ...new Set(cases.filter((r) => ctx.existed(r.file)).map((r) => ctx.original(r.file))),
  ];
  let baseline = ctx.kind === "refactor" ? red : [];
  if (files.length && ctx.kind !== "refactor") {
    const clean = tree(ctx.base);
    build(clean, files);
    baseline = run(ctx.ts, clean, files, false, dir);
  }
  for (const { file, name, status } of cases) {
    const prior = baseline.some(
      (r) => r.file === ctx.original(file) && r.name === name && r.status === status,
    );
    if (status === "failed") {
      if (prior && name && name !== "runner" && name !== file)
        result.alreadyRed.push({ file, name });
      else reasons.push(`${file} ${name} failed on HEAD run 1.`);
    } else if (!prior) {
      result.skips.push({ file, name });
      notes.push(`New skip in ${file} — ${name}. Explain it in the PR proof.`);
    }
  }
}
function judge(result, absent) {
  const { red, green, reasons, notes, kind } = result;
  const related = kind === "refactor";
  const passes = (r) => r.status === "passed";
  if (!green.some(passes)) reasons.push("HEAD must pass.");

  const failed = (r) => r.status === "failed" && !result.alreadyRed.some((g) => same(r, g));
  if (related) {
    if (
      red.some(failed) ||
      !red.some((r) => passes(r) && green.some((g) => passes(g) && same(r, g)))
    )
      reasons.push("Pass a related test on both revisions.");
    return result;
  }
  for (const r of red) {
    const matches = (g) => r.file === g.file && (!r.name || r.name === r.file || same(r, g));
    if (!green.some((g) => passes(g) && matches(g))) continue;
    if (r.class === "assertion") r.strength = "full";
    if (absent.includes(r)) {
      r.strength = result.empty.some((e) => matches(e) && e.class === "assertion")
        ? "full"
        : "weak";
      if (r.strength === "weak")
        notes.push(r.file + " red, weak: no assertion failure with empty functions.");
    }
  }
  result.strength =
    ["full", "weak", "none"].find((s) => red.some((r) => r.strength === s)) ?? "none";
  if (kind === "tests") {
    if (!reasons.length && red.some(passes) && !red.some(failed)) {
      result.strength = "green";
      notes.push("green before and after, never seen red");
    }
    return result;
  }
  if (result.strength === "none")
    reasons.push("Show an assertion failure on BASE or a missing addition.");
  return result;
}

if (process.argv[1] === import.meta.filename) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), "proof-")),
    trees = [];
  try {
    const ctx = context();
    ctx.root = realpathSync(ctx.root);
    const result = prove(ctx, dir, (ref) => {
      const path = join(dir, String(trees.length));
      ctx.git("worktree", "add", "--detach", "-q", path, ref);
      trees.push(path);
      link(ctx.root, path);
      for (const name of existsSync(join(path, "packages"))
        ? readdirSync(join(path, "packages"))
        : [])
        link(ctx.root, path, "packages/" + name + "/node_modules");
      return path;
    });
    result.verdict = result.reasons.length ? "fail" : "pass";
    writeFileSync(ctx.out, JSON.stringify(result, null, 2));
    const summary =
      [
        "## PR proof — " + result.verdict + " (" + result.kind + ", " + result.strength + ")",
        ...result.reasons,
        ...result.notes,
        ...["red", "empty", "green"].flatMap((k) =>
          [k + ": " + result[k].length + " results"].concat(
            result[k]
              .filter((r) => r.class)
              .map(
                (r) => "    " + r.file + " " + r.name + " — " + r.class + " (" + r.strength + ")",
              ),
          ),
        ),
      ].join("\n\n") + "\n";
    console.log(summary);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    process.exitCode = Number(result.verdict === "fail");
  } catch (error) {
    console.error(error);
    process.exitCode = 2;
  } finally {
    for (const path of trees)
      execFileSync("git", ["worktree", "remove", "--force", path], { cwd: path, stdio: "pipe" });
    rmSync(dir, { recursive: true, force: true });
  }
}
