import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, appendFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve, relative } from "node:path";
import { parseArgs } from "node:util";

export const source = (file) => /\.[cm]?[jt]sx?$/.test(file);
export const isTest = (file) => /\.(test|spec)\.|(^|\/)e2e\//.test(file);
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
  const files = git("diff", "--name-only", "--no-renames", "--diff-filter=AM", "-z", base, head)
    .split("\0")
    .filter(Boolean);
  const tracked = new Set(git("ls-tree", "-rz", "--name-only", base).split("\0"));
  const read = (ref, file) =>
    ref === base && !tracked.has(file) ? "" : git("show", ref + ":" + file);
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
  return { root, base, head, kind, out, git, files, read, parse, ts, tools, tracked };
}

function checkCatch(ts, n, report, line, lines) {
  if (ts.isCallExpression(n) && n.expression.name?.text === "catch") {
    const fn = n.arguments[0],
      body = fn?.body;
    if (
      body &&
      (body.getText() === "undefined" || body.statements?.length === 0) &&
      !/(?:\/\/|\/\*)\s*\w/.test(fn.getFullText() + lines[line - 1])
    )
      report(line, "Explain the empty catch or handle the error.");
  }
}
function prepare(dir, ctx, errors) {
  const { base, head, git, files, read, parse, ts } = ctx;
  const pkg = (path) => path.match(/^(?:packages|plugins)\/[^/]+(?=\/)/)?.[0] || "";
  const changed = files.filter(source);
  const info = new Map();
  for (const file of changed) {
    const added = new Set();
    for (const [, start, count] of git(
      "diff",
      "--no-renames",
      "-U0",
      base,
      head,
      "--",
      file,
    ).matchAll(/^@@ .*?\+(\d+)(?:,(\d+))? @@/gm)) {
      for (let i = 0; i < Number(count ?? 1); i++) added.add(Number(start) + i);
    }
    const text = read(head, file),
      lines = text.split("\n");
    const report = (line, message) => {
      if (added.has(line)) errors.push(file + ":" + line + " " + message);
    };
    for (const line of added) {
      const comment = lines[line - 1].match(
        /(?:\/\/|\/\*)\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?\b(.*)/,
      )?.[1];
      if (
        comment !== undefined &&
        !/ -- .*\w/.test(comment) &&
        (!comment.trim().replace("*/", "").trim() ||
          /unused-vars|max-lines-per-function|no-empty|no-focused-tests|catch|import/.test(comment))
      )
        report(line, "Give a reason after -- for disabling a rule.");
    }
    let manifest;
    const current = parse(file, text, (n, ast) => {
      const line = ast.getLineAndCharacterOfPosition(n.getStart()).line + 1;
      checkCatch(ts, n, report, line, lines);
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
      // Oxlint recognises Vitest imports. Keep Playwright calls on their original lines.
      writeFileSync(path, code.replace(/(from\s*["'])@playwright\/test(["'])/g, "$1vitest$2"));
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
