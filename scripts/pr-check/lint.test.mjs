import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
function lint(t, code, old = "", file = "packages/a/lib.ts", previous = file, attrs = false) {
  const repo = mkdtempSync(join(tmpdir(), "lint-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git("init", "-q");
  mkdirSync(join(repo, file, ".."), { recursive: true });
  symlinkSync(resolve(import.meta.dirname, "../../node_modules"), join(repo, "node_modules"));
  function commit(text, path) {
    if (path === file && previous !== file) git("rm", previous);
    if (attrs) {
      writeFileSync(join(repo, ".gitattributes"), "*.ts -diff\n");
      git("add", ".gitattributes");
    }
    mkdirSync(join(repo, path, ".."), { recursive: true });
    writeFileSync(join(repo, path), text);
    git("add", path);
    git(
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.invalid",
      "commit",
      "-qm",
      "fixture",
    );
    return git("rev-parse", "HEAD");
  }
  const child = spawnSync(
    process.execPath,
    [
      join(import.meta.dirname, "lint.mjs"),
      "--repo",
      repo,
      "--base",
      commit(old, previous),
      "--head",
      commit(code, file),
    ],
    { encoding: "utf8" },
  );
  assert.ok([0, 1].includes(child.status), child.stderr);
  if (child.status) assert.ok(child.stdout, child.stderr);
  return child.status === 0 ? "" : child.stdout;
}
const long = "export function fn(){\n" + "run();\n".repeat(101) + "}";
test("bad: a swallowed error", (t) => assert.match(lint(t, "run().catch(()=>undefined)"), /catch/));
test("bad: a very long new function", (t) => assert.match(lint(t, long), /max-lines-per-function/));
test("bad: an import across packages", (t) => assert.match(lint(t, 'import "../b/lib"'), /import/));
test("good: an old long function that the change only touches in one line", (t) =>
  assert.equal(lint(t, long.replace("run", "walk"), long), ""));
test("growth inside an old long function is allowed", (t) =>
  assert.equal(lint(t, long.replace("run();", "walk();\nrun();"), long), ""));
test("crossing the function limit stops", (t) =>
  assert.match(lint(t, long, long.replace("run();\n".repeat(3), "")), /max-lines-per-function/));
for (const file of ["lib.test.ts", "lib.spec.ts", "e2e/lib.ts"])
  test("no length limit in " + file, (t) =>
    assert.equal(
      lint(t, 'describe("suite",()=>{\n' + "run();\n".repeat(310) + "})", "", "packages/a/" + file),
      "",
    ),
  );
test("lint added lines only and require explanations", (t) => {
  const output = lint(
    t,
    "const old=1;\nconst fresh=1;\ntry{run()}catch{}\n// oxlint-disable-next-line no-unused-vars\nconst hidden=1;\nimport '@getpaseo/b';",
    "const old=1;\n",
  );
  for (const rule of ["fresh", "no-empty", "reason", "@getpaseo/b"])
    assert.ok(output.includes(rule), output);
  assert.ok(!output.includes("old"));
});
test("the judge handles skips and missing assertions", (t) => {
  const code =
    'import {test} from "vitest"; test.skipIf(x)("a",()=>{});test.skip("b",()=>{});test("c",()=>{})';
  assert.equal(lint(t, code, "", "packages/a/lib.test.ts"), "");
});
test("Playwright and explained empty handlers", (t) => {
  assert.match(
    lint(
      t,
      'import {test} from "@playwright/test";test.only("a",()=>{})',
      "",
      "packages/a/lib.spec.ts",
    ),
    /no-focused-tests/,
  );
  assert.equal(lint(t, "run().catch(()=>{ /* Already removed */ })"), "");
});
test("a long anonymous callback", (t) =>
  assert.match(lint(t, "run(()=>{\n" + "go();\n".repeat(101) + "})"), /max-lines-per-function/));
test("catch location and handler comments", (t) => {
  const out = lint(
    t,
    'run()\n.catch(()=>{})\nfetch("https://example.org").catch(()=>null)\ntry{run()}catch{return undefined}\nrun().catch(()=>{return;})\nrun().catch(()=>{/* optional */ return null})',
    "run()\n",
  );
  for (const n of [2, 3, 4, 5]) assert.ok(out.includes(":" + n + " "), out);
  assert.ok(!out.includes(":6 "));
});
test("focused fixture tests", (t) => {
  const out = lint(
    t,
    'import {test,it,describe} from "./fixtures";\ntest.only();\nit.only();\ndescribe.only();\ntest.describe.only();',
    "",
    "packages/a/a.spec.ts",
  );
  assert.equal(out.match(/no-focused-tests/g)?.length, 4);
});
test("renames retain old limits", (t) =>
  assert.equal(lint(t, long, long, "packages/a/new.ts", "packages/a/old.ts"), ""));
test("attributes cannot hide lines", (t) =>
  assert.match(
    lint(t, "const unused=1", "", "packages/a/x.ts", "packages/a/x.ts", true),
    /unused-vars/,
  ));
test("strings containing suppression comments do not disable lint", (t) => {
  assert.equal(lint(t, 'export const example="// oxlint-disable-next-line no-unused-vars";'), "");
});
const disable = "// oxlint-disable-next-line no-unused-vars";
test("suppression after a template expression", (t) => {
  assert.match(
    lint(
      t,
      "export const label = (name: string) => `${name}!`;\n" + disable + "\nconst hidden = 1;",
    ),
    /:2 .*reason/,
  );
});
test("suppression after a regex containing a backtick", (t) => {
  assert.match(
    lint(
      t,
      "export const tick = (x: string) => x.split(/`/);\n/* oxlint-disable */\nconst hidden = 1;",
    ),
    /:2 .*reason/,
  );
});
test("template text and JSX text are ignored but interpolation is code", (t) => {
  const code = [
    "export const label = `" + disable,
    "${",
    " " + disable,
    " 1}`;",
    "export const jsx = <p>" + disable + "</p>;",
  ].join("\n");
  const output = lint(t, code, "", "packages/a/x.tsx");
  assert.match(output, /:3 .*reason/);
  assert.equal(output.match(/reason/g)?.length, 1);
});
