import { load } from "js-yaml";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const pre = 'import test from "node:test";import assert from "node:assert/strict";';
const call = pre + 'import {value} from "./lib.mjs";test("value",()=>assert.equal(value(),2))';
const good = "export function value(){return 2}";
function proof(t, before, after, kind = "fix", temp = tmpdir()) {
  const repo = mkdtempSync(join(temp, "proof-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: repo,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git("init", "-q");
  mkdirSync(join(repo, "node_modules/@getpaseo"), { recursive: true });
  for (const pkg of ["typescript", "vitest"])
    symlinkSync(
      resolve(import.meta.dirname, "../../node_modules", pkg),
      join(repo, "node_modules", pkg),
    );
  symlinkSync(join(repo, "packages/lib"), join(repo, "node_modules/@getpaseo/lib"));
  function commit(files) {
    for (const [name, code] of Object.entries(files)) {
      if (code === null) {
        git("rm", name);
        continue;
      }
      mkdirSync(dirname(join(repo, name)), { recursive: true });
      writeFileSync(join(repo, name), code);
      git("add", name);
    }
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
  const base = commit(before),
    head = commit(after),
    out = join(repo, "proof.json");
  const child = spawnSync(
    process.execPath,
    [
      join(import.meta.dirname, "proof.mjs"),
      "--repo",
      repo,
      "--base",
      base,
      "--head",
      head,
      "--kind",
      kind,
      "--out",
      out,
    ],
    { encoding: "utf8", env: { ...process.env, TMPDIR: temp } },
  );
  assert.ok([0, 1].includes(child.status), child.stderr);
  const result = JSON.parse(readFileSync(out));
  if (existsSync(join(repo, "count")))
    assert.equal(Number(readFileSync(join(repo, "count"))), result.verdict === "pass" ? 20 : 7);
  assert.equal(child.status, result.verdict === "pass" ? 0 : 1);
  assert.equal(git("worktree", "list").trim().split("\n").length, 1);
  return result;
}
const lib = "scripts/lib.mjs",
  spec = "scripts/lib.test.mjs";
test("bad: a test that passes on the old code", (t) => {
  assert.equal(proof(t, { [lib]: good }, { [spec]: call }).verdict, "fail");
});
test("bad: red only from an import error of something that the change does not add", (t) => {
  const result = proof(t, { [lib]: good }, { [spec]: call.replace("./lib", "./absent") });
  assert.equal(result.red[0].class, "import");
  assert.equal(result.strength, "none");
});
test("bad: a new function whose test passes also when the function is empty (red, weak)", (t) => {
  const result = proof(
    t,
    { [lib]: "export {}" },
    { [lib]: good, [spec]: call.replace("assert.equal(value(),2)", "assert.doesNotThrow(value)") },
    "feature",
  );
  assert.equal(result.strength, "weak");
  assert.equal(result.verdict, "pass");
});
test("good: a repair with an assertion red", (t) => {
  const result = proof(
    t,
    { [lib]: good.replace("2", "1") },
    {
      [lib]: good,
      [spec]: call,
      "scripts/a.real.test.mjs": "throw Error()",
      "scripts/b.local.test.mjs": "throw Error()",
    },
  );
  assert.equal(result.red[0].class, "assertion");
  assert.equal(result.verdict, "pass");
});
test("good: a new function with full proof", (t) => {
  const result = proof(t, { README: "start" }, { [lib]: good, [spec]: call }, "feature");
  assert.equal(result.strength, "full");
  assert.equal(result.empty[0].class, "assertion");
});
test("Vitest finds a new function through a linked temporary folder", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "linked-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const alias = join(dir, "alias");
  mkdirSync(join(dir, "real"));
  symlinkSync("real", alias, "dir");
  const file = "packages/a/lib.test.mjs";
  const result = proof(
    t,
    { README: "start" },
    {
      "packages/a/lib.mjs": good,
      [file]: call.replace(pre, 'import {test,assert} from "vitest";'),
    },
    "feature",
    alias,
  );
  assert.equal(result.verdict, "pass", JSON.stringify(result));
  assert.equal(result.strength, "full");
  assert.equal(result.green[0].file, file);
});
test("good: a refactor whose existing tests are green on both", (t) => {
  const result = proof(
    t,
    {
      "packages/a/lib.mjs": good,
      "packages/a/lib.test.mjs": call.replace(pre, 'import {test,assert} from "vitest";'),
    },
    { "packages/a/lib.mjs": good.replace("2", "1+1") },
    "refactor",
  );
  assert.equal(result.verdict, "pass", JSON.stringify(result));
});
test("Vitest matches a new method and reports a newly skipped case", (t) => {
  const result = proof(
    t,
    { "packages/a/lib.mjs": "export const api={}" },
    {
      "packages/a/lib.mjs": "export const api={value(){return 2}}",
      "packages/a/lib.test.mjs":
        'import {test,expect} from "vitest";import {api} from "./lib.mjs";test("value",()=>expect(api.value()).toBe(2));test.skip("skip",()=>{})',
    },
  );
  assert.equal(result.red[0].class, "not-a-function");
  assert.equal(result.strength, "full");
  assert.equal(result.verdict, "pass");
  assert.deepEqual(result.skips, [{ file: "packages/a/lib.test.mjs", name: "skip" }]);
  assert.ok(result.notes.some((n) => n.includes("packages/a/lib.test.mjs") && n.includes("skip")));
});
test("clean BASE distinguishes new skips from existing ones", (t) => {
  const second = ';test("old",()=>assert.ok(true));test.skip("prior",()=>{})';
  const result = proof(
    t,
    { [lib]: good.replace("2", "1"), [spec]: call + second },
    { [lib]: good, [spec]: call + second.replace("test(", "test.skip(") },
  );
  assert.equal(result.verdict, "pass");
  assert.deepEqual(result.skips, [{ file: spec, name: "old" }]);
});
for (const [type, path] of [
  ["module", "/src/utils/new"],
  ["package", "@/utils/new"],
]) {
  test("Vitest missing " + path + " matches only a new file in this package", (t) => {
    const file = "packages/a/src/utils/new.ts";
    const code = `import {test,expect} from "vitest";
 test("new",async()=>{
 const api=await import("../utils/new").catch(()=>{throw Error("Cannot find ${type} '${path}' imported from test")})
 expect(api.value()).toBe(2)
 })`;
    const result = proof(
      t,
      { README: "start" },
      { [file]: good, "packages/a/src/hooks/x.test.ts": code },
      "feature",
    );
    assert.equal(result.strength, "full", JSON.stringify(result));
  });
}
test("an alias in another package or an existing module gives no red", (t) => {
  const file = "packages/a/src/utils/new.ts";
  const result = proof(
    t,
    { [file]: "export const ready=false" },
    {
      [file]: good + ";export const ready=true",
      "packages/b/src/utils/new.ts": good,
      "packages/a/src/x.test.ts": `import {test} from "vitest";import {ready} from "./utils/new";test("x",()=>{if(!ready)throw Error("Cannot find package '@/utils/new'")})`,
    },
  );
  assert.equal(result.strength, "none");
});
test("Vitest wait and rejection assertions reported as Error", (t) => {
  const file = "packages/a/lib.mjs";
  const result = proof(
    t,
    { [file]: good.replace("2", "1") },
    {
      [file]: good,
      "packages/a/lib.test.mjs": `import {test,expect} from "vitest";import {value} from "./lib.mjs";
for(const message of ["expected [ …(3) ] to have a length of 4 but got 3","expected Error: … to match object { … }"]) test(message,()=>{return expect(Promise.reject(Error(String(value())))).rejects.toMatchObject({message:"2"})})`,
    },
  );
  assert.deepEqual(
    result.red.map((r) => r.class),
    ["assertion", "assertion"],
  );
});
test("a changed test helper is present on BASE", (t) => {
  const helper = "scripts/test-utils/extra.mjs";
  const result = proof(
    t,
    { [lib]: good.replace("2", "1"), [helper]: "export function expected(){return 1}" },
    {
      [lib]: good,
      [helper]: "export function expected(){return 2}",
      [spec]:
        'import {expected} from "./test-utils/extra.mjs";' +
        call.replace("value(),2", "value(),expected()"),
    },
  );
  assert.equal(result.verdict, "pass");
});
test("a product exception is not an assertion", (t) => {
  const result = proof(
    t,
    { [lib]: 'export function value(){throw Error("no")}' },
    { [lib]: good, [spec]: call },
  );
  assert.equal(result.red[0].class, "other");
  assert.equal(result.verdict, "fail");
});
test("documents and Playwright do not count as red", (t) => {
  assert.equal(proof(t, { README: "a" }, { README: "b" }, "documents").verdict, "pass");
  const result = proof(t, { [lib]: good }, { "packages/a/e2e/a.spec.ts": "throw Error()" });
  assert.match(result.notes[0], /CI runs them/);
  assert.equal(result.verdict, "fail");
});
test("each revision builds its own workspace entry point", (t) => {
  const file = "packages/lib/src.mjs";
  const pkg = { name: "@getpaseo/lib", main: "dist.mjs", scripts: { build: "node build.mjs" } };
  const result = proof(
    t,
    {
      [file]: good.replace("2", "1"),
      "packages/lib/package.json": JSON.stringify(pkg),
      "packages/lib/build.mjs":
        'import {copyFileSync} from "node:fs";copyFileSync("src.mjs","dist.mjs")',
    },
    { [file]: good, [spec]: call.replace("./lib.mjs", "@getpaseo/lib") },
  );
  assert.equal(result.strength, "full", JSON.stringify(result));
  assert.equal(result.verdict, "pass");
});
test("emptying a new outer function also removes its nested function", (t) => {
  const result = proof(
    t,
    { [lib]: "export {}" },
    {
      [lib]:
        "export function value(){function inner(){return 2} return inner()} export const tail=1",
      [spec]: call,
    },
  );
  assert.equal(result.strength, "full");
});
test("workflow checks the caller, PR head and inputs before running candidate code", () => {
  const workflow = load(
    readFileSync(new URL("../../.github/workflows/pr-proof.yml", import.meta.url), "utf8"),
  );
  const { steps } = workflow.jobs.proof;
  for (const step of steps.filter((s) => s.run))
    assert.equal(spawnSync("bash", ["-n"], { input: step.run }).status, 0);
  const repo = "Subrising/fulcra",
    sha = "a".repeat(40);
  const env = {
    PATH: process.env.PATH,
    OWNER: "owner",
    GITHUB_ACTOR: "owner",
    TRIGGER: "owner",
    PR: "7",
    GITHUB_REPOSITORY: repo,
    SHA: sha,
    KIND: "fix",
  };
  const fixture = {
    state: "open",
    draft: false,
    base: { ref: "main", repo: { full_name: repo } },
    head: { sha, repo: { full_name: repo } },
  };
  const check = (patch) =>
    spawnSync("bash", ["-c", 'gh(){ echo "$FIXTURE"; }\n' + steps[0].run], {
      env: { ...env, ...patch, FIXTURE: JSON.stringify(fixture) },
    }).status;
  assert.equal(check({}), 0);
  assert.equal(check({ KIND: "tests" }), 0);
  assert.ok(workflow.on.workflow_dispatch.inputs.kind.options.includes("tests"));
  assert.equal(workflow.jobs.proof["timeout-minutes"], 120);
  for (const patch of [
    { PR: "0" },
    { SHA: "b".repeat(40) },
    { KIND: "other" },
    { TRIGGER: "other" },
  ])
    assert.notEqual(check(patch), 0, JSON.stringify(patch));
});
test("tests: a new test for old behaviour runs once on each revision", (t) => {
  const once = 'import {writeFileSync} from "node:fs";writeFileSync("once","",{flag:"wx"});';
  const result = proof(t, { [lib]: good }, { [spec]: once + call }, "tests");
  assert.equal(result.verdict, "pass");
  assert.equal(result.strength, "green");
  assert.ok(result.notes.includes("green before and after, never seen red"));
});
const count =
  pre +
  `import {existsSync,readFileSync,writeFileSync} from "node:fs";
test("counter",()=>{
const n=existsSync("count")?Number(readFileSync("count"))+1:1
writeFileSync("count",String(n))
assert.notEqual(n,7)
})`;
test("tests: a changed test runs 20 times", (t) => {
  const result = proof(
    t,
    { [lib]: good, [spec]: call },
    { [spec]: count.replace("n,7", "n,21") },
    "tests",
  );
  assert.equal(result.verdict, "pass");
  assert.equal(result.repeats, 20);
});
test("tests: an unstable test names run 7", (t) => {
  const result = proof(t, { [lib]: good, [spec]: call }, { [spec]: count }, "tests");
  assert.equal(result.verdict, "fail");
  assert.match(result.reasons.join(" "), /counter.*run 7|run 7.*counter/);
});
test("tests: a helper alone selects and repeats its related tests", (t) => {
  const helper = "packages/a/support/value.mjs";
  const result = proof(
    t,
    {
      [helper]: good.replace("2", "1"),
      "packages/a/lib.test.mjs": call
        .replace(pre, 'import {test,assert} from "vitest";')
        .replace("./lib", "./support/value"),
    },
    { [helper]: good },
    "tests",
  );
  assert.equal(result.verdict, "pass", JSON.stringify(result));
  assert.equal(result.red[0].status, "passed");
  assert.equal(result.repeats, 20);
});
test("tests: no related tests stops", (t) => {
  const helper = "packages/a/support/value.mjs";
  assert.equal(proof(t, { [helper]: good }, { [helper]: good + "\n" }, "tests").verdict, "fail");
});
test("tests: an assertion on BASE keeps full strength", (t) => {
  const testCode =
    pre +
    'import {statSync} from "node:fs";test("checkout",()=>assert.ok(statSync(".git").isDirectory()))';
  const result = proof(t, { README: "start" }, { [spec]: testCode }, "tests");
  assert.equal(result.strength, "full");
  assert.equal(result.verdict, "pass");
});
test("node runner in packages and product entry point stays on BASE", (t) => {
  const f = "packages/a/lib.mjs";
  assert.equal(
    proof(t, { [f]: good.replace("2", "1") }, { [f]: good, "packages/a/entry.test.mjs": call })
      .strength,
    "full",
  );
});
test("plugin Vitest loads plugins config", (t) => {
  const f = "plugins/a/lib.mjs";
  const result = proof(
    t,
    {
      [f]: good.replace("2", "1"),
      "plugins/vitest.config.mjs": "export default {test:{globals:true}}",
    },
    { [f]: good, "plugins/a/x.test.mjs": call.replace(pre, "") },
  );
  assert.equal(result.strength, "full");
});
test("scripts refactor follows indirect node imports", (t) => {
  assert.equal(
    proof(
      t,
      {
        [lib]: good,
        "scripts/mid.mjs": 'export * from "./lib.mjs"',
        [spec]: call.replace("./lib", "./mid"),
      },
      { [lib]: good + "\n" },
      "refactor",
    ).verdict,
    "pass",
  );
});
test("browser and removal notes", (t) => {
  for (const [after, note] of [
    [{ "scripts/e2e/a.spec.ts": "test()" }, "Browser tests: CI runs them, not repeated here"],
    [{ [spec]: null }, "Only removed tests"],
  ]) {
    const r = proof(t, { [spec]: call }, after, "tests");
    assert.equal(r.strength, "green");
    assert.ok(r.notes.includes(note));
  }
});
test("a moved function gives no red", (t) => {
  assert.equal(
    proof(
      t,
      { [lib]: good },
      { [lib]: null, "scripts/new.mjs": good, [spec]: call.replace("./lib", "./new") },
    ).verdict,
    "fail",
  );
});
test("a changed renamed test repeats", (t) => {
  assert.equal(
    proof(
      t,
      { [lib]: good, [spec]: call },
      { [spec]: null, "scripts/new.test.mjs": call + "\n// changed" },
      "tests",
    ).repeats,
    20,
  );
});
test("constructor, snapshot and product error", (t) => {
  const f = "packages/a/lib.mjs";
  const result = proof(
    t,
    { [f]: 'export function value(){throw Error("expected x to be y")}' },
    {
      [f]: good + ";export class Box{get(){return 2}}",
      "packages/a/lib.test.mjs":
        'import {test,expect} from "vitest";import {Box,value} from "./lib.mjs";test("box",()=>expect(new Box().get()).toBe(2));test("product",()=>value());test("snap",()=>expect(typeof Box).toMatchInlineSnapshot(\x60"function"\x60))',
    },
  );
  assert.deepEqual(
    result.red.map((r) => r.class),
    ["not-a-function", "other", "assertion"],
  );
  assert.equal(result.red[0].strength, "full");
});
test("clean BASE excuses only existing failures", (t) => {
  const old = ';test("prior",()=>assert.fail())';
  const r = proof(
    t,
    { [lib]: good.replace("2", "1"), [spec]: call + old },
    { [lib]: good, [spec]: call + old + "\n" },
  );
  assert.deepEqual(r.alreadyRed, [{ file: spec, name: "prior" }]);
  assert.equal(r.verdict, "pass");
});
test("six related files run once", (t) => {
  const helper = "packages/a/test-utils/lib.mjs";
  const files = Object.fromEntries(
    Array.from({ length: 6 }, (_, i) => [
      "packages/a/" + i + ".test.mjs",
      call.replace(pre, 'import {test,assert} from "vitest";').replace("./lib", "./test-utils/lib"),
    ]),
  );
  const r = proof(t, { ...files, [helper]: good }, { [helper]: good + "\n" }, "tests");
  assert.ok(r.notes.includes("6 related test files ran one time, not 20 times"));
});
test("a new failure and a previously green case both stop", (t) => {
  const prior = ';test("prior",()=>assert.ok(true))';
  const result = proof(
    t,
    { [lib]: good.replace("2", "1"), [spec]: call + prior },
    {
      [lib]: good,
      [spec]: call + prior.replace("true", "false") + ';test("new",()=>assert.fail())',
    },
  );
  assert.equal(result.verdict, "fail");
  assert.deepEqual(result.alreadyRed, []);
  assert.equal(result.reasons.length, 2);
});
test("a known failure is excluded from the other case's repeats", (t) => {
  const prior = ';test("prior",()=>assert.fail())';
  const result = proof(
    t,
    { [lib]: good, [spec]: call + prior },
    { [spec]: count.replace("n,7", "n,21") + prior },
    "tests",
  );
  assert.equal(result.verdict, "pass");
  assert.deepEqual(result.alreadyRed, [{ file: spec, name: "prior" }]);
});
const unitFile = "packages/a/lib.mjs",
  unitTest = "packages/a/lib.test.mjs";
const vitestCall = call.replace(pre, 'import {test,assert} from "vitest";');
for (const kind of ["fix", "refactor"])
  test("conditional skip on HEAD: " + kind, (t) => {
    const body =
      (kind === "refactor"
        ? vitestCall.replace("assert.equal(value(),2)", "assert.ok(value())")
        : vitestCall) + ';test.skipIf(value()===2)("conditional",()=>assert.ok(true))';
    const result = proof(
      t,
      { [unitFile]: good.replace("2", "1"), [unitTest]: body },
      { [unitFile]: good, ...(kind === "fix" ? { [unitTest]: body + "\n" } : {}) },
      kind,
    );
    assert.deepEqual(result.skips, [{ file: unitTest, name: "conditional" }]);
  });
test("renamed repair uses the original body", (t) => {
  const text = good + "\n// retained lines for rename detection\n// retained second line\n";
  const r = proof(
    t,
    { [lib]: text.replace("2", "1") },
    { [lib]: null, "scripts/new.mjs": text, [spec]: call.replace("./lib", "./new") },
  );
  assert.equal(r.red[0].class, "assertion");
  assert.equal(r.verdict, "pass");
});
for (const owner of ["plugins", "plugins/a"])
  test("SDK build from " + owner, (t) => {
    const src = 'import {unit} from "@getpaseo/lib";export function value(){return unit*2}';
    const file = "plugins/a/lib.mjs";
    const r = proof(
      t,
      {
        [file]: src.replace("*2", "*1"),
        [owner + "/package.json"]: '{"dependencies":{"@getpaseo/lib":"*"}}',
        "packages/lib/package.json": JSON.stringify({
          name: "@getpaseo/lib",
          main: "dist.mjs",
          scripts: { build: "cp src.mjs dist.mjs" },
        }),
        "packages/lib/src.mjs": "export const unit=1",
      },
      { [file]: src, "plugins/a/lib.test.mjs": vitestCall },
    );
    assert.equal(r.strength, "full", JSON.stringify(r));
  });
test("package refactor includes node tests alongside Vitest", (t) => {
  const r = proof(
    t,
    { [unitFile]: good, [unitTest]: call, "packages/a/other.test.mjs": vitestCall },
    { [unitFile]: good.replace("2", "1+1") },
    "refactor",
  );
  assert.equal(r.verdict, "pass", JSON.stringify(r));
  assert.deepEqual(r.green.map((x) => x.file).sort(), [unitTest, "packages/a/other.test.mjs"]);
});
test("browser test with e2e helper", (t) => {
  const r = proof(
    t,
    { README: "start" },
    { "packages/a/e2e/ui.spec.ts": "test()", "packages/a/e2e/helper.ts": "export const x=1" },
    "tests",
  );
  assert.equal(r.strength, "green");
  assert.ok(r.notes.includes("Browser tests: CI runs them, not repeated here"));
});
test("extracting an unchanged function is not a new function", (t) => {
  const r = proof(
    t,
    { [lib]: good },
    {
      [lib]: 'export {value} from "./new.mjs"',
      "scripts/new.mjs": good,
      [spec]: call.replace("./lib", "./new"),
    },
  );
  assert.equal(r.verdict, "fail");
  assert.equal(r.strength, "none");
});
test("runner selection ignores imports inside strings", (t) => {
  const file = "packages/a/lib.mjs";
  const after = {
    [file]: good,
    "packages/a/node.test.mjs": call + ";void 'import {test} from \"@playwright/test\"'",
    "packages/a/v.test.mjs": vitestCall + ";void 'import test from \"node:test\"'",
  };
  const r = proof(t, { [file]: good.replace("2", "1") }, after);
  assert.deepEqual(
    r.green
      .filter((a) => a.status === "passed")
      .map((a) => a.file)
      .sort(),
    ["packages/a/node.test.mjs", "packages/a/v.test.mjs"],
  );
});
function typedProof(t, fail) {
  const build =
    "node ../../node_modules/typescript/bin/tsc --target es2022 --module commonjs --strict --noUnusedParameters --noUnusedLocals --skipLibCheck src.tsx" +
    (fail ? " && node check.cjs" : "");
  const before = {
    "packages/lib/package.json": JSON.stringify({
      name: "@getpaseo/lib",
      main: "src.js",
      scripts: { build },
    }),
    "packages/lib/check.cjs":
      'const {value}=require("./src.js");if(value && !value(2))throw Error("empty build rejected")',
    "packages/lib/src.tsx": "export const old=1",
  };
  const code = `export const value=(x:number):number=>x+1
export async function next(x:number):Promise<number>{return x}
export function* gen(x:number):Generator<number,number>{yield x;return x}
export function guard(x:unknown):x is string{return typeof x==="string"}
export function check(x:unknown):asserts x is string{if(!guard(x))throw Error()}
export class Parent{constructor(public x:number){}}
export class Child extends Parent{constructor(x:number){super(x)} get size():number{return this.x} set size(x:number){this.x=x}}
`;
  return proof(
    t,
    before,
    {
      "packages/lib/src.tsx": code,
      [spec]:
        pre +
        'import * as api from "@getpaseo/lib";test("typed",()=>{if(api.Child)assert.equal(new api.Child(1).x,1);assert.equal(api.value(1),2)})',
    },
    "feature",
  );
}
test("empty typed functions compile and keep super", (t) => {
  const r = typedProof(t, false);
  assert.equal(r.strength, "full", JSON.stringify(r));
});
test("empty build note includes the first error", (t) => {
  const r = typedProof(t, true);
  assert.ok(
    r.notes.some((n) => n.includes("empty build rejected")),
    JSON.stringify(r),
  );
});
