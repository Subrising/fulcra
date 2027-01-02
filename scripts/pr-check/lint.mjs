import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve, relative } from "node:path";
import { parseArgs } from "node:util";

export const source = (file) => /\.[cm]?[jt]sx?$/.test(file);
import { isTest } from "./paths.mjs";
export function context() {
  const {
    values: { repo, base, head, kind, out },
  } = parseArgs({
    options: Object.fromEntries(
      ["repo", "base", "head", "kind", "out"].map((k) => [k, { type: "string" }]),
    ),
  });
  const root = resolve(repo);
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64e6,
      stdio: ["ignore", "pipe", "pipe"],
    });
  const diff = (...args) => git("diff", "--text", "--no-ext-diff", "--no-textconv", "-M", ...args);
  const entries = diff("--name-status", "-z", base, head).split("\0");
  const files = [],
    removed = [],
    renames = new Map();
  for (let i = 0; entries[i]; ) {
    const status = entries[i++],
      from = entries[i++];
    const file = status.startsWith("R") ? entries[i++] : from;
    if (file !== from) renames.set(file, from);
    if (status === "D") removed.push(file);
    else files.push(file);
  }
  const original = (file) => renames.get(file) ?? file;
  const tracked = new Set(git("ls-tree", "-rz", "--name-only", base).split("\0"));
  const existed = (file) => tracked.has(original(file));
  const read = (ref, file) =>
    ref === base && !existed(file)
      ? ""
      : git("show", ref + ":" + (ref === base ? original(file) : file));
  const tools = process.env.PR_TOOLS_ROOT || root;
  const ts = createRequire(join(tools, "package.json"))("typescript");
  function parse(file, text, visit = () => {}) {
    const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const functions = new Map();
    function walk(n, scope) {
      const name = n.name?.getText() || n.parent?.name?.getText();
      if (ts.isClassLike(n) || ts.isObjectLiteralExpression(n)) scope += "/" + name;
      if (ts.isFunctionLike(n) && n.body) {
        scope += "/" + (name ?? "callback");
        while (functions.has(scope)) scope += "#";
        functions.set(scope, { name, body: n.body, start: n.getStart(), end: n.end });
      }
      visit(n, ast);
      ts.forEachChild(n, (c) => walk(c, scope));
    }
    walk(ast, "");
    return functions;
  }
  return {
    root,
    base,
    head,
    kind,
    out,
    git,
    files,
    read,
    parse,
    ts,
    tools,
    existed,
    original,
    removed,
    diff,
  };
}

function checkHandler(ts, n, report, ast, file) {
  const line = (node) => ast.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  if (
    ts.isPropertyAccessExpression(n) &&
    n.name.text === "only" &&
    (isTest(file) || /(^|\/)e2e\//.test(file)) &&
    /^(?:test(?:\.describe)?|it|describe)$/.test(n.expression.getText())
  )
    report(line(n.name), "no-focused-tests: remove .only");
  checkCatch(ts, n, report, line);
}
function checkCatch(ts, n, report, line) {
  const clause = ts.isCatchClause(n);
  if (!clause && !(ts.isCallExpression(n) && n.expression.name?.text === "catch")) return;
  const handler = clause ? n.block : n.arguments[0];
  const body = clause ? handler : handler?.body;
  if (!body || /\/\*\s*\w|\/\/\s*\w/.test(handler.getText())) return;
  let value = body;
  if (ts.isBlock(body)) {
    if (body.statements.length > 1) return;
    const statement = body.statements[0];
    if (statement && !ts.isReturnStatement(statement)) return;
    value = statement?.expression;
  }
  if (!value || ["undefined", "null"].includes(value.getText()))
    report(
      line(clause ? n : n.expression.name),
      "no-empty: explain the empty catch or handle the error.",
    );
}
function* suppressions(ts, ast, added) {
  const starts = ast.getLineStarts();
  for (const line of added) {
    const start = starts[line - 1];
    const text = ast.text.slice(start, starts[line]).trimEnd();
    for (const match of text.matchAll(
      /\/[/*]\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?\b/g,
    )) {
      const pos = start + match.index;
      const token = ts.getTokenAtPosition(ast, pos);
      if (
        token.getStart(ast) <= pos &&
        pos < token.end &&
        (ts.isStringLiteral(token) ||
          ts.isTemplateLiteralToken(token) ||
          ts.isRegularExpressionLiteral(token) ||
          ts.isJsxText(token))
      )
        continue;
      const tail = text.slice(match.index + match[0].length);
      yield [line, tail.split("*/", 1)[0].trim()];
    }
  }
}
function checkSuppressions(ts, ast, added, report) {
  for (const [line, rules] of suppressions(ts, ast, added)) {
    if (/(?:^| )-- .*\w/.test(rules)) continue;
    if (
      !rules ||
      /unused-vars|max-lines-per-function|no-empty|no-focused-tests|catch|import/.test(rules)
    )
      report(line, "Give a reason after -- for disabling a rule.");
  }
}
function prepare(dir, ctx, errors) {
  const { base, head, git, files, read, parse, ts } = ctx;
  const pkg = (path) => path.match(/^(?:packages|plugins)\/[^/]+(?=\/)/)?.[0] || "";
  const changed = files.filter(source);
  const info = new Map();
  for (const file of changed) {
    const added = new Set();
    for (const [, start, count] of ctx
      .diff("-U0", base, head, "--", ctx.original(file), file)
      .matchAll(/^@@ .*?\+(\d+)(?:,(\d+))? @@/gm)) {
      for (let i = 0; i < Number(count ?? 1); i++) added.add(Number(start) + i);
    }
    const text = read(head, file);
    const report = (line, message) => {
      if (added.has(line)) errors.push(file + ":" + line + " " + message);
    };
    let manifest;
    const current = parse(file, text, (n, ast) => {
      if (n === ast) checkSuppressions(ts, ast, added, report);
      const line = ast.getLineAndCharacterOfPosition(n.getStart()).line + 1;
      checkHandler(ts, n, report, ast, file);
      const spec =
        n.moduleSpecifier?.text ??
        (ts.isCallExpression(n) && ["require", "import"].includes(n.expression.getText())
          ? n.arguments[0]?.text
          : null);
      if (typeof spec !== "string") return;
      const owner = pkg(file);
      if (spec.startsWith(".") && pkg(join(dirname(file), spec)) !== owner)
        report(line, "Use a package import for " + spec);
      if (spec.startsWith("@getpaseo/")) {
        const path = owner ? owner + "/package.json" : "package.json";
        if (!manifest)
          manifest = JSON.parse(
            git("ls-tree", "--name-only", head, "--", path) ? read(head, path) : "{}",
          );
        const name = spec.split("/").slice(0, 2).join("/");
        if (
          name !== manifest.name &&
          !["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"].some(
            (k) => Object.hasOwn(manifest[k] ?? {}, name),
          )
        )
          report(line, "Declare import " + name + " in " + path);
      }
    });
    const old = read(base, file);
    info.set(file, { added, current, old: parse(file, old), report });
    for (const [tree, code] of [
      ["before", old],
      ["after", text],
    ]) {
      const path = join(dir, tree, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, code);
    }
  }
  return info;
}
function lint(dir) {
  const ctx = context(),
    errors = [];
  const info = prepare(dir, ctx, errors);
  if (!info.size) return errors;
  function scan(tree) {
    const cwd = join(dir, tree);
    const result = spawnSync(
      join(ctx.tools, "node_modules/.bin/oxlint"),
      [
        "-c",
        join(import.meta.dirname, "oxlint.json"),
        "--disable-nested-config",
        "--no-ignore",
        "-f",
        "json",
        ".",
      ],
      { cwd, encoding: "utf8", maxBuffer: 64e6 },
    );
    if (![0, 1].includes(result.status)) throw result.error ?? Error(result.stderr);
    const { diagnostics, number_of_files } = JSON.parse(result.stdout);
    if (number_of_files !== info.size) throw Error("Oxlint did not check every file");
    for (const d of diagnostics) {
      const file = relative(cwd, resolve(cwd, d.filename));
      const { added, current, old, report } = info.get(file);
      const line = d.labels[0].span.line;
      if (!d.code?.includes("max-lines-per-function")) {
        if (tree === "after") report(line, d.code + " " + d.message);
        continue;
      }
      const map = tree === "before" ? old : current;
      for (const [key, fn] of map) {
        const ast = fn.body.getSourceFile();
        const at = (pos) => ast.getLineAndCharacterOfPosition(pos).line + 1;
        if (at(fn.start) !== line) continue;
        fn.tooLong = true;
        if (tree === "after" && !old.get(key)?.tooLong) {
          const first = [...added].find((i) => i >= line && i <= at(fn.end));
          if (first) report(first, d.code + " " + d.message);
        }
      }
    }
  }
  scan("before");
  scan("after");
  return errors;
}
if (process.argv[1] === import.meta.filename) {
  const dir = mkdtempSync(join(tmpdir(), "lint-"));
  try {
    const errors = lint(dir);
    const summary = errors.length ? errors.join("\n") : "Added lines passed lint.";
    console.log(summary);
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        "## Lint\n\n    " + summary.replaceAll("\n", "\n    ") + "\n",
      );
    process.exitCode = Number(errors.length > 0);
  } catch (error) {
    console.error(error);
    process.exitCode = 2;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
