import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { calculateFacts } from "./facts.mjs";
import { checkProofRun, judge, markdown } from "./judge.mjs";

const body = `## What and why
Repair the parser for empty records.
## Blast radius
server and cli can read empty records.
## Impacted
Command line users.
## Not changed
The wire format.
## Proof: red, then green
Kind: fix
Empty records failed before and pass now.
## Risk and way back
Risk: low
Revert the parser change.`;
const ids = { pr: "7", main: "a".repeat(40), head: "b".repeat(40) };
function proof({ main, head, pr } = ids) {
  return {
    id: 123,
    path: ".github/workflows/pr-proof.yml",
    event: "workflow_dispatch",
    head_branch: "main",
    head_sha: main,
    display_title: `PR proof ${pr} at ${head}`,
    status: "completed",
    conclusion: "success",
    repository: { full_name: "Subrising/fulcra" },
  };
}
const path = "packages/server/parser.test.ts";
const good = 'test("empty", () => { expect(parse("")).toEqual([]) })';
function repo(t, initial, changes) {
  const cwd = mkdtempSync(join(tmpdir(), "judge-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  function put(file, text) {
    const name = join(cwd, file);
    mkdirSync(dirname(name), { recursive: true });
    if (text === null) rmSync(name);
    else writeFileSync(name, text);
  }
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" });
  git("init", "-q");
  function commit(files) {
    for (const [file, text] of Object.entries(files)) put(file, text);
    git("add", "-A");
    git(
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@invalid",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "-qm",
      "fixture",
    );
    return git("rev-parse", "HEAD").trim();
  }
  const base = commit({ "packages/server/parser.ts": "old", ...initial });
  const head = commit(changes);
  return { cwd, put, git, base, head, facts: calculateFacts({ base, head, git }) };
}
function check(facts, text = body, run = proof(), reason = "", template = "") {
  return judge({ facts, body: text, run, ...ids, reason, template }).stops.join("\n");
}
test("a repair and direct importers by name and relative path", (t) => {
  const { facts } = repo(
    t,
    {
      "packages/server/package.json": '{"name":"@scope/server"}',
      "packages/cli/x.ts": 'export * from "@scope/server/sub"',
      "plugins/helper/x.js": 'require("../../packages/server/parser")',
      "packages/app/a.spec.js": 'import "@scope/server"',
      "packages/client/a.ts": 'import "../../plugins/helper/x"',
    },
    { [path]: good, "packages/server/parser.ts": "new" },
  );
  assert.match(markdown(judge({ facts, body, run: proof(), ...ids })), /Proof: passed/);
  assert.deepEqual(facts.importers.sort(), ["cli", "helper"]);
  assert.match(check(facts), /helper/);
  assert.equal(check(facts, body.replace("cli", "cli helper")), "");
});
test("empty blast radius, placeholders, template, order and repeated parts", (t) => {
  const { facts } = repo(t, {}, { [path]: good });
  for (const value of ["", "<!-- server -->", "-", "none", "N/A", "todo", "## server"])
    assert.match(check(facts, body.replace(/server and cli.*/, value)), /Blast radius/);
  for (const placeholder of ["- TODO", "**None**", "N/A", "<!-- words -->", "---"]) {
    assert.match(check(facts, body.replace("The wire format.", placeholder)), /Not changed/);
  }
  for (const title of body.match(/^## .*/gm)) {
    assert.ok(check(facts, body.replace(title, "")));
    assert.ok(check(facts, body + "\n" + title + "\nExtra"));
  }
  assert.ok(
    check(
      facts,
      body
        .replace("Impacted", "TEMP")
        .replace("Not changed", "Impacted")
        .replace("TEMP", "Not changed"),
    ),
  );
  assert.ok(check(facts, body, proof(), "", body));
  for (const part of ["Command line users.", "The wire format."]) {
    assert.ok(check(facts, body.replace(part, "Nothing because isolated")));
    assert.equal(check(facts, body.replace(part, "Nothing because this only affects parsing")), "");
  }
  for (const field of ["Kind: fix", "Risk: low"])
    for (const replacement of ["", field + "\n" + field, "invalid"])
      assert.ok(check(facts, body.replace(field, replacement)));
});
test("blast radius that leaves out a touched package", (t) => {
  assert.match(
    check(
      repo(t, {}, { [path]: good, "plugins/tool/a.js": "x" }).facts,
      body.replace("cli", "toolbox"),
    ),
    /tool/,
  );
});
for (const [name, value, key] of [
  ["a skipped test", good.replace("test", "test.skip"), "skipped"],
  ["node test with skip option", good.replace("() =>", "{skip:true}, () =>"), "skipped"],
  ["a test without an assertion", good + '\nit("silent",()=>{})', "noAssertion"],
  ["a removed test without a reason", null, "removed"],
  ["fewer assertions", good, "fewerAssertions"],
]) {
  test(name, (t) => {
    const { facts } = repo(
      t,
      { [path]: key === "fewerAssertions" ? good + "\n" + good : good },
      { [path]: value, "packages/server/new.spec.ts": good + "\n" },
    );
    assert.equal(facts.tests[key].length, 1);
    assert.equal(facts.risk, "high");
    const high = body.replace("low", "high");
    assert.match(check(facts, high), /parser.test.ts/);
    const explain = (why) => high.replace("Kind: fix", "Kind: fix\n" + path + " " + why);
    assert.ok(check(facts, explain("")));
    assert.equal(check(facts, explain("because the old API was removed")), "");
  });
}
test("unchanged rename below e2e is not removal", (t) => {
  const { facts } = repo(t, { "e2e/old.js": good }, { "e2e/old.js": null, "e2e/new.js": good });
  assert.deepEqual(facts.tests.removed, []);
});
test("a high-risk path with Risk: low", (t) => {
  const paths = [
    "sign-in",
    "accounts",
    "pairing",
    "relay",
    "ssh",
    "token",
    "secrets",
    "storage",
    "migration",
    "archive",
    "delete",
    "retention",
    "guard",
    "timeout",
    "limits",
    "installer",
    "vitest.config",
    "test-list",
  ]
    .map((x) => "packages/server/" + x + ".ts")
    .concat([
      ".github/a",
      "package.json",
      "package-lock.json",
      "patches/a",
      "scripts/release.sh",
      "scripts/ci.mjs",
      "scripts/publish.js",
      "scripts/merge.sh",
      "packages/website/a",
    ]);
  const { facts } = repo(t, {}, Object.fromEntries(paths.map((p) => [p, "{}"])));
  for (const p of paths)
    assert.ok(
      facts.riskReasons.some((r) => r.path === p),
      p,
    );
  assert.match(check(facts), /Risk: high/);
});
for (const file of [
  "scripts/pr-check/judge.mjs",
  ".github/workflows/pr-proof.yml",
  ".github/workflows/merge-pr.yml",
  ".oxlintrc.json",
  "eslint.config.js",
]) {
  test("a change of the judge, proof or lint config itself: " + file, (t) => {
    const { facts } = repo(t, {}, { [file]: "{}", [path]: good });
    const high = body.replace("cli", "repository").replace("low", "high");
    assert.match(check(facts, high), /changes its own judge/);
    for (const n of [19, 20]) {
      const result = judge({ facts, body: high, run: proof(), ...ids, reason: "x".repeat(n) });
      assert.equal(result.pass, n === 20);
      assert.ok(result.stops.length);
    }
  });
}
for (const [name, patch] of Object.entries({
  "a proof run of an older commit": { display_title: "PR proof 7 at old" },
  "a proof run of an older main": { head_sha: "old" },
  pr: { display_title: "PR proof 8 at " + ids.head },
  repository: { repository: null },
  branch: { head_branch: "other" },
  status: { status: "queued" },
  conclusion: { conclusion: "failure" },
  event: { event: "push" },
  path: { path: "other" },
})) {
  test(name, () => assert.equal(checkProofRun({ ...proof(), ...patch }, ids), false));
}
test("a refactor without a new test, fix and feature require tests, documents only", (t) => {
  const { facts } = repo(t, {}, { "packages/server/a.ts": "new" });
  const kind = (k) => body.replace("Kind: fix", "Kind: " + k);
  assert.equal(check(facts, kind("refactor")), "");
  for (const k of ["fix", "feature", "documents"]) assert.ok(check(facts, kind(k)));
  const changed = repo(t, { [path]: good }, { [path]: good + "\n" }).facts;
  assert.ok(check(changed, kind("refactor")));
  assert.equal(check(changed, kind("feature")), "");
  assert.equal(
    check(
      repo(t, {}, { "docs/a.md": "words" }).facts,
      kind("documents").replace("cli", "repository"),
    ),
    "",
  );
  assert.match(check(changed, body, null), /proof/i);
  assert.ok(check(changed, body, { ...proof(), kind: "documents" }));
  const weak = { ...proof(), strength: "weak" };
  assert.equal(check(changed, body, weak), "");
  assert.match(markdown(judge({ facts: changed, body, run: weak, ...ids })), /red, weak/);
});
test("a large pull request (60 files, 3,000 lines) with good proof", (t) => {
  const { facts } = repo(
    t,
    {},
    Object.fromEntries(
      Array.from({ length: 60 }, (_, i) => [
        i ? "packages/server/" + i + ".ts" : path,
        ((i ? "code" : good) + "\n").repeat(50),
      ]),
    ),
  );
  assert.equal(facts.files.length, 60);
  assert.equal(
    facts.files.reduce((n, f) => n + f.added, 0),
    3000,
  );
  assert.equal(check(facts), "");
});
test("CLI facts only, JSON, missing proof and errors", (t) => {
  const { cwd, put, base, head } = repo(t, {}, { [path]: good });
  put("body", body);
  put("proof", JSON.stringify(proof({ ...ids, main: base, head })));
  const cli = (...args) =>
    spawnSync(
      process.execPath,
      [join(import.meta.dirname, "judge.mjs"), "--base", base, "--head", head, ...args],
      { cwd, encoding: "utf8", env: { ...process.env, PR: "7" } },
    );
  const facts = cli("--facts");
  assert.equal(facts.status, 0, facts.stderr);
  assert.match(facts.stdout, /parser.test.ts/);
  assert.doesNotMatch(facts.stdout, /Stops|Pass reason/);
  put("documents", JSON.stringify({ kind: "documents", strength: "none" }));
  assert.match(cli("--facts", "--proof", "documents").stdout, /Proof: no test needed/);
  assert.equal(cli("--body", "body").status, 1);
  assert.equal(cli("--body", "body", "--pass-reason", "Reviewed the missing proof").status, 0);
  assert.equal(cli("--body", "absent").status, 2);
  const json = cli("--body", "body", "--proof", "proof", "--json");
  assert.equal(json.status, 0, json.stderr);
  assert.equal(JSON.parse(json.stdout).pass, true);
});

function mergeFixture(t, changes = {}) {
  const workflow = readFileSync(
    new URL("../../.github/workflows/merge-pr.yml", import.meta.url),
    "utf8",
  );
  const step = "Judge the pull request";
  assert.ok(workflow.indexOf(step) > workflow.indexOf("Check candidate commit identities"));
  assert.ok(workflow.indexOf(step) < workflow.indexOf("Merge with the workflow token"));
  assert.match(workflow, /cp -R scripts\/pr-check/);
  const script = workflow
    .split("- name: " + step)[1]
    .split("        run: |\n")[1]
    .split("\n      - ")[0]
    .replace(/^          /gm, "");
  assert.doesNotMatch(script, /\$\{\{/);
  const { cwd, put, base, head, git } = repo(t, {}, { [path]: good, ...changes });
  git("update-ref", "refs/remotes/origin/main", base);
  const run = proof({ ...ids, main: base, head });
  put(
    "runs",
    JSON.stringify({
      workflow_runs: [{ ...run, id: 125, conclusion: "failure" }, { ...run, id: 124 }, run],
    }),
  );
  put("proof.json", JSON.stringify({ base, head, kind: "fix", strength: "weak", verdict: "pass" }));
  execFileSync("zip", ["-q", "report.zip", "proof.json"], { cwd });
  put(
    "gh",
    `#!/bin/sh
echo raw-error-canary >&2
case "$2" in
*/workflows*) if [ "$HANG" = yes ]; then exec sleep 4; fi; cat runs;;
*/runs/124/artifacts*) echo '{"artifacts":[{"id":41,"name":"other"},{"id":42,"name":"pr-proof"}]}';;
*/artifacts/42/zip) cat report.zip;;
*/issues/7/comments) if [ "$REFUSE" = yes ]; then exit 4; fi; cat >> comments;;
*) exit 9;;
esac`,
  );
  execFileSync("chmod", ["+x", "gh"], { cwd });
  put("comments", "");
  put("summary", "");
  function call(text, reason = "", env = {}, title = "$(exit 3)") {
    put("temp/pr.json", JSON.stringify({ body: text, title }));
    return spawnSync("bash", ["-c", script], {
      cwd,
      encoding: "utf8",
      timeout: 3000,
      env: {
        ...process.env,
        PATH: cwd + ":" + process.env.PATH,
        RUNNER_TEMP: join(cwd, "temp"),
        SHA: head,
        PR: "7",
        GH_REPO: "Subrising/fulcra",
        GITHUB_STEP_SUMMARY: join(cwd, "summary"),
        PASS_REASON: reason,
        FULCRA_PRIVATE_PATTERNS: 'private-text\nraw & "quoted"',
        ...env,
      },
    });
  }
  const temp = join(cwd, "temp");
  mkdirSync(temp);
  for (const file of ["judge.mjs", "facts.mjs", "body.mjs", "paths.mjs", "paths.json"])
    put("temp/pr-check/" + file, readFileSync(new URL(file, import.meta.url)));
  put(
    "temp/check-machine-data.mjs",
    readFileSync(new URL("../check-machine-data.mjs", import.meta.url)),
  );
  const read = (file) => readFileSync(join(cwd, file), "utf8");
  return { put, base, head, call, read, cwd };
}

test("Merge PR scans before publishing, selects the newest good proof and logs overrides", (t) => {
  const { put, base, head, call, read, cwd } = mergeFixture(t);
  const reason = "Reviewed the stop $(touch unsafe)";
  assert.notEqual(call(body + " private-text", reason).status, 0);
  assert.notEqual(call(body, reason + " private-text").status, 0);
  put("temp/pr-check/paths.json", JSON.stringify({ parser: 'raw & "quoted"' }));
  assert.equal(call(body, reason).status, 2);
  put("temp/pr-check/paths.json", JSON.stringify({ parser: "private-text" }));
  assert.equal(call(body, reason).status, 2);
  put("temp/pr-check/paths.json", readFileSync(new URL("paths.json", import.meta.url)));
  assert.equal(read("comments") + read("summary"), "");
  const ok = call(body);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(read("summary"), /red, weak/);
  assert.equal(JSON.parse(read("comments")).body.trim(), read("summary").trim());
  const skips = ["dynamic one", "dynamic two"].map((name) => ({ file: path, name }));
  put("proof.json", JSON.stringify({ base, head, kind: "fix", verdict: "pass", skips }));
  execFileSync("zip", ["-q", "report.zip", "proof.json"], { cwd });
  const high = body.replace("Risk: low", "Risk: high");
  assert.equal(call(high).status, 1);
  assert.equal(
    read("summary").match(/Explain the skip in Proof for packages\/server\/parser.test.ts/g)
      ?.length,
    1,
  );
  assert.equal(
    call(high.replace("Kind: fix", "Kind: fix\n" + path + " requires an unavailable browser"))
      .status,
    0,
  );
  put(
    "proof.json",
    JSON.stringify({
      base,
      head,
      kind: "tests",
      strength: "green",
      repeats: 20,
      verdict: "pass",
      alreadyRed: [{ file: path, name: "prior failure" }],
      notes: ["still failing"],
    }),
  );
  execFileSync("zip", ["-q", "report.zip", "proof.json"], { cwd });
  assert.equal(call(testsBody).status, 0);
  assert.match(
    read("summary"),
    /Proof: green before and after, never seen red\nRepeated runs: 20 green in a row/,
  );
  assert.match(read("summary"), /Already red on main: 1.*prior failure.*still failing/s);
  put("runs", '{"workflow_runs":[]}');
  assert.equal(call(body).status, 1);
  assert.equal(call(body, reason).status, 0);
  assert.match(read("comments"), /Reviewed the stop/);
  assert.throws(() => read("unsafe"));
});

test("old skips and missing assertions survive a line shift and edited rename", (t) => {
  const next = "packages/server/renamed.test.ts";
  const old = 'test.skipIf(platform("other"))("old",()=>{})\n' + good + "\n";
  const { tests } = repo(t, { [path]: old }, { [path]: null, [next]: "// moved\n" + old }).facts;
  assert.deepEqual(tests.skipped, []);
  assert.deepEqual(tests.noAssertion, []);
  assert.deepEqual(tests.changed, [next]);
});
test("a new skip with the same title counts once alongside an old skip", (t) => {
  const skipped = good.replace("test", "test.skip");
  const { tests } = repo(t, { [path]: skipped }, { [path]: [skipped, skipped].join("\n") }).facts;
  assert.deepEqual(tests.skipped, [{ path, line: 2 }]);
});
test("an old test loses its last assertion while an empty test stays empty", (t) => {
  const old = 'it("old",()=>{})\n';
  const { tests } = repo(t, { [path]: old + good }, { [path]: old + 'test("empty",()=>{})' }).facts;
  assert.deepEqual(tests.noAssertion, [{ path, line: 2 }]);
  assert.deepEqual(tests.fewerAssertions, [{ path, before: 1, after: 0 }]);
});
test("changing the title of an old skip reports the new case", (t) => {
  const old = 'test.skip("old",()=>{})';
  const { tests } = repo(t, { [path]: old }, { [path]: old.replace("old", "new") }).facts;
  assert.deepEqual(tests.skipped, [{ path, line: 1 }]);
  assert.deepEqual(tests.noAssertion, [{ path, line: 1 }]);
});
test("a simple local helper counts at its call site", (t) => {
  const source = 'function verify() { expect(true).toBe(true) }\nit("check",()=>verify())';
  const { tests } = repo(t, {}, { [path]: source }).facts;
  assert.deepEqual(tests.noAssertion, []);
});

test("an inline skip belongs to its enclosing title and does not split the assertion", (t) => {
  const inline = good.replace("expect", "test.skip(!ready(), reason); expect");
  const { tests } = repo(t, { [path]: good }, { [path]: inline }).facts;
  assert.equal(tests.skipped.length, 1);
  assert.deepEqual(tests.noAssertion, []);
});

test("a conditional test.skip alias and skipIf share the same title", (t) => {
  const old = "const gated = ready() ? test : test.skip;\n" + good.replace("test", "gated");
  const { tests } = repo(
    t,
    { [path]: old },
    { [path]: good.replace("test", "test.skipIf(!ready())") },
  ).facts;
  assert.deepEqual(tests.skipped, []);
});

const testsBody = body.replace("Kind: fix", "Kind: tests");
const helper = "packages/server/src/fixtures/data.ts";
const green = { ...proof(), kind: "tests", strength: "green", repeats: 5 };
test("a pull request of the kind tests that also changes one line of product code", (t) => {
  const { facts } = repo(t, {}, { [path]: good, "packages/server/parser.ts": "new" });
  assert.match(
    check(facts, testsBody, green),
    /Use tests only when test files and test helpers change\. .*parser\.ts/,
  );
});
test("tests checks both sides of renames", (t) => {
  for (const [from, to] of [
    ["product.ts", "testing.ts"],
    ["testing.ts", "product.ts"],
  ]) {
    const { facts } = repo(t, { [from]: good }, { [from]: null, [to]: good });
    assert.match(check(facts, testsBody, green), /Use tests only.*product\.ts/);
  }
});
test("a helper that product code imports", (t) => {
  for (const [file, source, remove] of [
    ["packages/server/src/index.ts", 'import "./fixtures/data.js"', true],
    ["packages/server/src/index.ts", 'export * from "@/fixtures/data"', false],
    ["packages/cli/main.ts", 'require("@scope/server/fixtures/data")', false],
    ["main.ts", 'import("./packages/server/src/fixtures/data")', true],
    ["main.ts", 'import(\n "./packages/server/src/fixtures/data"\n)', false],
    ["packages/cli/main.ts", 'import "@scope/server/public/data"', true],
  ]) {
    const { facts } = repo(
      t,
      {
        "packages/server/package.json":
          '{"name":"@scope/server","exports":{"./public/*":"./dist/fixtures/*.js"}}',
        [file]: source,
        ...(remove ? { [helper]: "old" } : {}),
      },
      { [helper]: remove ? null : "new" },
    );
    assert.match(check(facts, testsBody, green), /Use tests only.*fixtures\/data\.ts/);
  }
});
test("a changed timeout in a test with Risk: low", (t) => {
  const { facts } = repo(
    t,
    { [path]: good + "\nsetTimeout(fn, 10)" },
    { [path]: good + "\nsetTimeout(fn, 20)" },
  );
  assert.ok(facts.riskReasons.some((r) => r.reason === "test limits"));
  assert.match(check(facts, testsBody, green), /Risk: high/);
  assert.equal(check(facts, testsBody.replace("low", "high"), green), "");
  assert.match(check(facts), /Risk: high/);
});
test("test limits include removed lines and helpers but ignore comments, strings and unchanged lines", (t) => {
  const names = [
    "limit",
    "retry",
    "retries",
    "repeats",
    "skip",
    "skipIf",
    "runIf",
    "todo",
    "only",
    "maxWorkers",
    "workerCount",
  ];
  const limits = Object.fromEntries(
    names.map((name, i) => ["test-support/" + i + ".ts", name + "(1)"]),
  );
  const { facts } = repo(
    t,
    { [helper]: "timeout(3)\n", [path]: "limit(1)\n/*\nold\n*/\n" + good },
    {
      [helper]: "",
      [path]: "limit(1)\n/*\nonly\n*/\n" + good + '\n// skip\nconst msg="retries"',
      ...limits,
    },
  );
  assert.deepEqual(
    facts.riskReasons
      .filter((r) => r.reason === "test limits")
      .map((r) => r.path)
      .sort(),
    [helper, ...Object.keys(limits)].sort(),
  );
});
test("tests kind rejects a removed test without a reason and shows assertion counts", (t) => {
  const extra = "packages/server/extra.test.ts";
  const { facts } = repo(t, { [path]: good }, { [path]: null, [extra]: good + "\n" + good });
  assert.match(check(facts, testsBody.replace("low", "high"), green), /Explain the removal/);
  const output = markdown({ facts });
  assert.match(output, /parser.test.ts \(1 to 0\)/);
  assert.match(output, /extra.test.ts \(0 to 2\)/);
});
test("a changed test and its helper", (t) => {
  const { facts } = repo(
    t,
    { [path]: good, [helper]: "old" },
    { [path]: 'import "./src/fixtures/data"\n' + good + "\n" + good, [helper]: "new" },
  );
  const result = judge({ facts, body: testsBody, run: green, ...ids });
  assert.deepEqual(result.stops, []);
  assert.match(markdown(result), /parser.test.ts \(1 to 2\)/);
  assert.match(markdown(result), /Proof: green before and after, never seen red/);
  assert.match(markdown(result), /Repeated runs: 5 green in a row/);
});

test("review shared helpers and product reach through an unchanged helper", async (t) => {
  const { isTest, testHelpers } = await import("./paths.mjs");
  const folder = "packages/website/src/";
  const a = folder + "test-utils/a.ts",
    b = folder + "test-fixtures/b.ts";
  const files = [
    b,
    "tests/x.ts",
    "test/x.ts",
    "test-support/x.ts",
    "test-stubs/x.ts",
    "fixtures/x.json",
    "e2e/util.ts",
    "a-fixture.ts",
    "a-fixtures.js",
    "fixtures.ts",
    "testing.ts",
    "a-test-utils.ts",
    "vitest-setup.ts",
  ];
  assert.ok(isTest("a.test.ts") && isTest("a.spec.js"));
  for (const reached of [false, true]) {
    const ctx = repo(
      t,
      {
        [a]: 'export * from "../test-fixtures/b"',
        [folder + (reached ? "page.ts" : "page.test.ts")]: 'import "~/test-utils/a"',
        [b]: "old",
      },
      { [b]: "new" },
    );
    assert.deepEqual(
      testHelpers({ ...ctx, files: [...files, "support/a.ts", "product.ts"] }),
      new Set(files.slice(Number(reached))),
    );
  }
});
test("review remove, rename and move titles", (t) => {
  const other = "packages/server/other.test.ts";
  const one = good.replace("empty", "one"),
    two = good.replace("empty", "two");
  const { facts } = repo(
    t,
    { [path]: good + "\n" + one, [other]: two },
    { [path]: two + "\n" + one, [other]: one },
  );
  assert.match(check(facts, testsBody.replace("low", "high"), green), /parser.test.ts.*empty/);
  assert.match(markdown({ facts }), /parser.test.ts.*empty/);
  assert.doesNotMatch(check(facts, testsBody, green), /other.test.ts/);
});
test("review skip forms and multiline each", (t) => {
  const skips = [
    "test.fixme",
    "it.fixme",
    "test.describe.skip",
    "test.describe.fixme",
    "describe.skip",
    "test.fail",
  ];
  const source = skips
    .map((x) => good.replace("test", x))
    .concat(good.replace("expect", "ctx.skip();expect"), 'test.each([\n[1],\n])("silent",()=>{})');
  const { tests } = repo(t, {}, { [path]: source.join("\n") }).facts;
  assert.equal(tests.skipped.length, 7);
  assert.equal(tests.noAssertion.length, 1);
});
const documentsBody = body.replace("Kind: fix", "Kind: documents").replace("cli", "repository");

test("a timeout in docs/testing.md is low risk", (t) => {
  const { facts } = repo(t, {}, { "docs/testing.md": "timeout" });
  assert.equal(facts.risk, "low");
});

test("documents need proof but no test", (t) => {
  const { facts } = repo(t, {}, { "docs/guide.md": "guide" });
  assert.match(check(facts, documentsBody, null), /Run PR proof/);
  const result = judge({ facts, body: documentsBody, run: proof(), ...ids });
  assert.deepEqual(result.stops, []);
  assert.equal(result.facts.proof, "no test needed");
  assert.match(markdown(result), /Proof: no test needed/);
});

test("only the folder makes a document a helper", async () => {
  const { helper: isHelper } = await import("./paths.mjs");
  for (const ext of ["md", "mdx", "txt", "rst", "adoc"])
    assert.equal(isHelper("docs/mock-input." + ext), false);
  for (const dir of ["test-fixtures", "snapshots", "__snapshots__", "test-data", "testdata"])
    assert.equal(isHelper(dir + "/input.md"), true);
});

test("a fixture document is a test helper", (t) => {
  const { facts } = repo(t, {}, { "packages/server/fixtures/input.md": "input" });
  assert.equal(check(facts, testsBody, green), "");
  assert.equal(check(facts, documentsBody), "Use documents only for document changes.");
});

test("a document under .github is repository automation", (t) => {
  const { facts } = repo(t, {}, { ".github/testing.md": "timeout" });
  assert.equal(facts.risk, "high");
  assert.deepEqual(
    facts.riskReasons.map((r) => r.reason),
    ["repository automation"],
  );
});

test("review documents cannot rename away product", (t) => {
  const { facts } = repo(
    t,
    {},
    { "packages/server/parser.ts": null, "packages/server/info.md": "old" },
  );
  assert.match(check(facts, body.replace("Kind: fix", "Kind: documents")), /documents only/);
  assert.equal(facts.files[0].oldPath, "packages/server/parser.ts");
});
test("review guard changes need a pass", (t) => {
  const files = [
    "scripts/check-machine-data.mjs",
    "scripts/check-commit-identity.mjs",
    ".github/scripts/ci-check.mjs",
    "scripts/oxlint/rules.mjs",
    ".gitattributes",
  ];
  const { facts } = repo(t, {}, Object.fromEntries(files.map((f) => [f, ""])));
  assert.equal(facts.riskReasons.filter((r) => r.reason === "changes its own judge").length, 5);
});
test("review heading levels and fences", (t) => {
  const { facts } = repo(t, {}, { [path]: good });
  assert.equal(check(facts, body + "\n### rollback\n```sh\n# comment\n## Impacted\n```"), "");
});
test("review bounded comment and summary", (t) => {
  const { facts } = repo(t, {}, { [path]: good });
  facts.files = Array(12000).fill({ path: "x".repeat(100), status: "M", added: 1, removed: 0 });
  const result = {
    facts: { ...facts, proof: "passed" },
    stops: ["Review code"],
    reason: "Reviewed changes",
  };
  const comment = markdown(result, 60000),
    summary = markdown(result, 900000);
  assert.ok(comment.length < 60000 && summary.length < 900000 && summary.length > comment.length);
  assert.match(
    comment,
    /Risk:.*Stops:.*Proof:.*Pass reason:.*Packages:.*Direct importers:.*\d+ more lines are in the run summary/s,
  );
});
test("review neutralize mentions", (t) => {
  const { facts } = repo(t, {}, { ["scripts/@team.ts"]: "x" });
  assert.doesNotMatch(markdown({ facts, stops: [], reason: "ask @team" }), /@team/);
});
test("review already red and notes do not stop", (t) => {
  const { facts } = repo(t, {}, { [path]: good });
  const result = judge({
    facts,
    body,
    ...ids,
    run: {
      ...proof(),
      alreadyRed: [{ file: path, name: "old failure" }],
      notes: ["existing issue"],
    },
  });
  assert.ok(result.pass);
  assert.match(
    markdown(result),
    /Already red on main: 1.*parser.test.ts.*old failure.*existing issue/s,
  );
});

test("named test helpers stay helpers unless reachable from product code", async (t) => {
  const { testHelpers } = await import("./paths.mjs");
  const files = [
    "fakes.ts",
    "api-fakes.js",
    "db.contract.ts",
    "db.test-driver.ts",
    "test-client.ts",
    "mock-api.ts",
    "api-mock.ts",
    "db.fixture.ts",
    "api-fixture-test.ts",
    "git-test-env.ts",
    "provider-test-config.ts",
  ];
  const ctx = repo(
    t,
    { "app.ts": 'import "./used-fakes"' },
    {
      "used-fakes.ts": "export {}",
      "lib.test.ts": 'import "./fakes"',
      ...Object.fromEntries(files.map((file) => [file, "export {}"])),
    },
  );
  assert.deepEqual(
    testHelpers({ ...ctx, files: [...files, "used-fakes.ts", "contracts.ts", "mockup.tsx"] }),
    new Set(files),
  );
});
test("each suites remains a case for missing assertions and removed titles", (t) => {
  const { tests } = repo(
    t,
    { [path]: 'test.each(suites)("old",()=>expect(true).toBe(true))' },
    { [path]: 'test.each(suites)("silent",()=>parse())' },
  ).facts;
  assert.deepEqual(tests.noAssertion, [{ path, line: 1 }]);
  assert.deepEqual(tests.removedCases, [{ path, title: "old" }]);
});
test("skip and suite detection ignore parameter arguments", (t) => {
  const source = [
    'test.each(cases.failures)("failure",()=>expect(true).toBe(true))',
    'test.each([{skip:true}])("data",()=>expect(true).toBe(true))',
    'test.runIf(suites.skipReason)("conditional",()=>parse())',
    'test.skipIf(suites.disabled)("disabled",()=>parse())',
  ].join("\n");
  const { tests } = repo(t, {}, { [path]: source }).facts;
  assert.deepEqual(tests.skipped, [{ path, line: 4 }]);
  assert.deepEqual(tests.noAssertion, [
    { path, line: 3 },
    { path, line: 4 },
  ]);
});

test("regex quotes and comments do not hide later test changes", (t) => {
  const prefix = String.raw`const pattern = /it's[/"]/g;
 // test.skip("fake", () => expect(false))
 /* it('fake',()=>assert(false)) */
 const ratio = 6 / 2;
 `;
  const { tests } = repo(
    t,
    { [path]: prefix + good + '\ntest("old",()=>assert(true))' },
    { [path]: prefix + good.replace("test", "test.skip") },
  ).facts;
  assert.deepEqual(tests.assertions, [{ path, before: 2, after: 1 }]);
  assert.equal(tests.skipped.length, 1);
  assert.equal(tests.removedCases[0].title, "old");
});
test("nested templates mask text and retain interpolation calls", (t) => {
  const code =
    'const s = "escaped \\" expect(false)";\nconst msg = `outer ${`expect(fake) ${expect(true)}`}`;\n' +
    good;
  const { tests } = repo(t, {}, { [path]: code }).facts;
  assert.equal(tests.assertions[0].after, 2);
});
test("context asserts and generic assertions count", (t) => {
  const code =
    'test("node", t=>t.assert.equal(1,1));\nit("types",()=>expectTypeOf<Foo>().toEqualTypeOf<Bar>())';
  const { tests } = repo(t, {}, { [path]: code }).facts;
  assert.equal(tests.assertions[0].after, 2);
  assert.deepEqual(tests.noAssertion, []);
});
test("files directly under workspace roots belong to the repository", (t) => {
  const { facts } = repo(
    t,
    {
      "plugins/vitest.config.mjs": 'import "../scripts/setup"',
      "packages/config.js": 'import "../scripts/setup"',
    },
    { "scripts/setup.ts": "new", "packages/settings.ts": "settings", "plugins/test.js": "test" },
  );
  assert.deepEqual(facts.packages, ["repository"]);
  assert.deepEqual(facts.importers, []);
});

test("multiline methods, typed each and conditional aliases count", (t) => {
  const code =
    'const posix = test.skipIf(isWindows);\nposix.each([1])("one",()=>expect\n.poll(read).toBe(1));\nit.each<[number]>([[1]])("two",()=>expect\n.soft(1).toBe(1));';
  const { tests } = repo(t, {}, { [path]: code }).facts;
  assert.equal(tests.assertions[0].after, 2);
  assert.equal(tests.skipped.length, 1);
  assert.deepEqual(tests.noAssertion, []);
});

test("a helper before the first case can skip it", (t) => {
  const code = "function guard(context) { if (!ready) context.skip(); }\n" + good;
  const { tests } = repo(t, {}, { [path]: code }).facts;
  assert.deepEqual(tests.skipped, [{ path, line: 1 }]);
});
test("JSX attributes in assertion helpers do not hide their calls", (t) => {
  const code =
    'function mount() { expect(true).toBe(true); return <Panel value={size} />; }\nit("render",()=>mount())';
  const { tests } = repo(t, {}, { "packages/app/panel.test.tsx": code }).facts;
  assert.equal(tests.assertions[0].after, 2);
  assert.deepEqual(tests.noAssertion, []);
});

const override = "Reviewed the broken proof check";
for (const [name, step, file, env] of [
  ["invalid JSON", "read the proof run", "runs"],
  ["broken zip", "read the proof file", "report.zip"],
  ["invalid judge", "load the judge", "temp/pr-check/judge.mjs"],
  ["missing facts", "load the judge", "temp/pr-check/facts.mjs"],
  ["missing body", "load the judge", "temp/pr-check/body.mjs"],
  ["broken Git", "read Git", null, { GIT_DIR: "raw-error-canary" }],
  ["hung gh", "read the proof run", null, { HANG: "yes", JUDGE_GH_TIMEOUT_MS: "150" }],
]) {
  test("technical stop: " + name, (t) => {
    const { call, read, put } = mergeFixture(t);
    if (file) put(file, name.startsWith("missing") ? null : "raw-error-canary @!");
    for (const reason of ["", "x".repeat(19), override]) {
      put("comments", "");
      put("summary", "");
      const result = call(body, reason, env);
      assert.equal(result.status, reason === override ? 0 : 1);
      for (const text of [read("summary"), JSON.parse(read("comments")).body]) {
        assert.ok(text.includes("The judge could not run: " + step));
        assert.ok(text.includes(reason || "none"));
      }
      assert.doesNotMatch(
        result.stderr + result.stdout + read("comments") + read("summary"),
        /raw-error-canary|SyntaxError|at file:/,
      );
    }
  });
}
for (const [name, answer] of [
  ["empty", "{}"],
  ["no stop flag", '{ comment: "x", summary: "x" }'],
  ["no answer", "undefined"],
]) {
  test("technical stop: the judge returns wrong data: " + name, (t) => {
    const { call, read, put } = mergeFixture(t);
    put(
      "temp/pr-check/judge.mjs",
      `export const mergeCheck = ({ at }) => { at("read Git"); return ${answer}; };`,
    );
    for (const reason of ["", override]) {
      put("summary", "");
      assert.equal(call(body, reason).status, reason ? 0 : 1);
      assert.match(read("summary"), /The judge could not run: read its result/);
    }
  });
}
test("technical stop: comment failure retains a normal stop", (t) => {
  const { call, read, put } = mergeFixture(t);
  for (const reason of ["", override]) {
    put("summary", "");
    const child = call(body, reason, { REFUSE: "yes" });
    assert.equal(child.status, reason ? 0 : 1);
    assert.match(read("summary"), /The judge could not run: post the comment/);
    assert.match(read("summary"), /parser.test.ts/);
    assert.ok(read("summary").includes(reason || "none"));
    assert.doesNotMatch(child.stderr + child.stdout + read("summary"), /raw-error-canary/);
  }
  put("runs", '{"workflow_runs":[]}');
  for (const reason of ["", override]) {
    put("summary", "");
    assert.equal(call(body, reason, { REFUSE: "yes" }).status, reason ? 0 : 1);
    assert.match(read("summary"), /Run PR proof/);
    assert.match(read("summary"), /post the comment/);
  }
});
test("hard stop: machine data and scan errors cannot be passed", (t) => {
  const { call, read, put } = mergeFixture(t);
  put("temp/pr-check/judge.mjs", "raw-error-canary @!");
  for (const child of [
    call(body + " private-text", override),
    call(body, override + " private-text"),
    call(body, override, {}, "private-text"),
  ]) {
    assert.equal(child.status, 2);
    assert.match(child.stderr, /Remove machine data/);
    assert.doesNotMatch(child.stderr + child.stdout, /private-text|raw-error-canary/);
  }
  put("temp/check-machine-data.mjs", "raw-error-canary @!");
  const broken = call(body, override);
  assert.equal(broken.status, 2);
  assert.match(broken.stderr, /The machine data scan could not run/);
  assert.doesNotMatch(broken.stderr + broken.stdout, /raw-error-canary/);
  assert.equal(read("summary") + read("comments"), "");
});
test("hard stop: private file name during proof failure", (t) => {
  const { put, call, read } = mergeFixture(t, { "private-text.ts": "export {}" });
  put("runs", "raw-error-canary");
  const child = call(body, override);
  assert.equal(child.status, 2);
  assert.match(child.stderr, /Remove machine data/);
  assert.equal(read("summary") + read("comments"), "");
});

test("technical stop: malformed proof data preserves the facts and normal stops", (t) => {
  const { put, call, read, cwd, base, head } = mergeFixture(t);
  put("proof.json", JSON.stringify({ base, head, kind: "fix", verdict: "pass", skips: [null] }));
  execFileSync("zip", ["-q", "report.zip", "proof.json"], { cwd });
  const result = call(body.replace("server and cli", "cli"), "x".repeat(20));
  assert.equal(result.status, 0);
  for (const text of [read("summary"), JSON.parse(read("comments")).body]) {
    assert.match(text, /The judge could not run: read the proof file/);
    assert.match(text, /Name server in Blast radius/);
    assert.match(text, /parser.test.ts/);
  }
});
