// FULCRA: tests for our merge lane: the "Merge PR" workflow, its CI proof and the ci-passed report on main.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { selectPassedCI } from "../.github/scripts/ci-check.mjs";
import { complete, proveMerge } from "../.github/scripts/ci-finished.mjs";

function proofFixture() {
  const sha = "a".repeat(40),
    merged = "b".repeat(40),
    tree = "c".repeat(40);
  const run = {
    id: 123,
    run_attempt: 1,
    path: ".github/workflows/merge-pr.yml",
    event: "workflow_dispatch",
    head_branch: "main",
    conclusion: "success",
    display_title: `Merge PR 1 at ${sha}`,
    repository: { full_name: "Subrising/fulcra" },
  };
  const data = {
    pr: {
      merged: true,
      base: { ref: "main", repo: run.repository },
      head: { sha, repo: run.repository },
      merge_commit_sha: merged,
    },
    merge: {
      parents: [{ sha: "d".repeat(40) }, { sha }],
      commit: {
        tree: { sha: tree },
        author: {
          name: "Subrising",
          email: "9071774+Subrising@users.noreply.github.com",
        },
        committer: {
          name: "Subrising",
          email: "9071774+Subrising@users.noreply.github.com",
        },
      },
    },
    head: { commit: { tree: { sha: tree } } },
    checks: {
      total_count: 1,
      check_runs: [
        {
          name: "ci-passed",
          id: 100,
          app: { id: 15368 },
          head_sha: sha,
          status: "completed",
          conclusion: "success",
          details_url: "https://github.com/Subrising/fulcra/actions/runs/456/job/789",
        },
      ],
    },
    ci: {
      id: 456,
      run_attempt: 1,
      status: "completed",
      path: ".github/workflows/ci.yml",
      event: "pull_request",
      head_sha: sha,
      conclusion: "success",
      repository: run.repository,
      pull_requests: [{ number: 1 }],
      html_url: "https://github.com/Subrising/fulcra/actions/runs/456",
    },
  };
  const writes = [];
  const api = async (path, body) => {
    if (body) {
      writes.push(body);
      return {};
    }
    if (path === "/pulls/1") return data.pr;
    if (path === `/commits/${sha}`) return data.head;
    if (path === `/commits/${merged}`) return data.merge;
    if (path.startsWith(`/commits/${sha}/check-runs`)) return data.checks;
    if (path.startsWith(`/commits/${merged}/check-runs`))
      return { check_runs: writes.map((write) => ({ ...write, app: { id: 15368 } })) };
    if (path === "/actions/runs/456") return data.ci;
    throw new Error(`Unexpected API route ${path}`);
  };
  return { run, data, api, writes };
}

test("tested-tree proof retains successful CI provenance beside a cancelled run", async () => {
  const fixture = proofFixture();
  fixture.data.checks.check_runs.push({
    ...fixture.data.checks.check_runs[0],
    id: 101,
    conclusion: "cancelled",
    details_url: "https://github.com/Subrising/fulcra/actions/runs/999/job/123",
  });
  fixture.data.checks.total_count = 2;
  const proof = await proveMerge(fixture.run, fixture.api);
  assert.equal(proof.ciRunId, 456);
  assert.equal(proof.ciAttempt, 1);
});

test("merge proof refuses changed trees, identities, workflows and stale checks", async () => {
  const good = proofFixture();
  assert.equal((await proveMerge(good.run, good.api)).number, 1);
  for (const mutate of [
    (f) => (f.data.head.commit.tree.sha = "e".repeat(40)),
    (f) => (f.data.pr.head.sha = "e".repeat(40)),
    (f) => (f.data.pr.base.ref = "other"),
    (f) => f.data.merge.parents.pop(),
    (f) => (f.data.merge.commit.author.name = "account"),
    (f) => (f.data.merge.commit.author.email = "1234567+somebody@users.noreply.github.com"),
    (f) => (f.data.merge.commit.committer.email = "1234567+somebody@users.noreply.github.com"),
    (f) => {
      f.data.merge.commit.author = f.data.merge.commit.committer = {
        name: "Fulcra",
        email: "fulcra@users.noreply.github.com",
      };
    },
    (f) => (f.data.checks.check_runs[0].conclusion = "failure"),
    (f) => (f.data.checks.check_runs[0].app.id = 1),
    (f) => f.data.checks.check_runs.push(f.data.checks.check_runs[0]),
    (f) => (f.data.ci.path = ".github/workflows/other.yml"),
    (f) => (f.data.ci.event = "push"),
    (f) => (f.data.ci.id = 999),
    (f) => (f.data.ci.run_attempt = 0),
    (f) => (f.data.ci.status = "in_progress"),
    (f) => (f.run.event = "pull_request"),
    (f) => (f.run.display_title = "Merge PR 1 at invalid"),
  ]) {
    const f = proofFixture();
    mutate(f);
    await assert.rejects(proveMerge(f.run, f.api));
    assert.equal(f.writes.length, 0);
  }
});

test("merge proof accepts a merge that GitHub's API made before the owner address", async () => {
  const f = proofFixture();
  f.data.merge.commit.author = {
    name: "github-actions[bot]",
    email: "41898282+github-actions[bot]@users.noreply.github.com",
  };
  await assert.rejects(proveMerge(f.run, f.api));
  f.data.merge.commit.committer = { name: "GitHub", email: "noreply@github.com" };
  assert.equal((await proveMerge(f.run, f.api)).number, 1);
});

test("completion reconciles its merge gate and sends one keyed notice per invocation", async () => {
  const f = proofFixture(),
    notices = [];
  const event = { repository: f.run.repository, workflow_run: f.run };
  await complete(event, f.api, async (notice) => notices.push(notice));
  await complete(event, f.api, async (notice) => notices.push(notice));
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].conclusion, "success");
  assert.equal(notices.length, 2);
  assert.equal(notices[0].eventId, notices[1].eventId);
  await assert.rejects(
    complete(event, f.api, async () => {
      throw new Error("Receiver unavailable");
    }),
  );
});

test("bot merge completion records main green without a main CI run", async () => {
  const f = proofFixture();
  const reads = [];
  await complete(
    { repository: f.run.repository, workflow_run: f.run },
    async (path, body) => {
      if (!body) reads.push(path);
      return f.api(path, body);
    },
    async () => {},
  );
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].name, "ci-passed");
  assert.equal(f.writes[0].head_sha, f.data.pr.merge_commit_sha);
  assert.equal(f.writes[0].external_id, `tested-tree:${f.data.pr.merge_commit_sha}:456:1`);
  assert.equal(f.writes[0].details_url, f.data.ci.html_url);
  assert.deepEqual(
    reads.filter((path) => path.startsWith("/actions/")),
    ["/actions/runs/456"],
  );
  const workflow = readFileSync(
    new URL("../.github/workflows/ci-finished.yml", import.meta.url),
    "utf8",
  );
  assert.match(
    workflow,
    /workflow_run:\s*\n\s+workflows: \[Merge PR\]\s*\n\s+types: \[completed\]/,
  );
  assert.doesNotMatch(workflow.split("jobs:")[0], /^\s+(push|pull_request|pull_request_target):/m);
  assert.match(workflow, /checks: write/);
  assert.match(workflow, /ref: main/);
  assert.match(workflow, /persist-credentials: false/);
});

test("M3 and L1: main proof binds the CI run and exact attempt outside the display URL", async () => {
  const f = proofFixture();
  f.data.ci.run_attempt = 2;
  await complete({ repository: f.run.repository, workflow_run: f.run }, f.api, async () => {});
  assert.equal(f.writes.length, 1);
  assert.equal(f.writes[0].external_id, `tested-tree:${f.data.pr.merge_commit_sha}:456:2`);
  f.writes[0].details_url = "https://github.com/Subrising/fulcra/actions/runs/123/job/999";
  await complete({ repository: f.run.repository, workflow_run: f.run }, f.api, async () => {});
  assert.equal(f.writes.length, 1, "a replaced display URL must not duplicate the bound gate");
});

const repoRoot = new URL("../", import.meta.url);

const mergeWorkflow = () =>
  readFileSync(new URL(".github/workflows/merge-pr.yml", repoRoot), "utf8");
function mergeStep(name) {
  const block = mergeWorkflow().split(`      - name: ${name}\n`)[1]?.split("\n      - ")[0];
  assert.ok(block, `missing merge step: ${name}`);
  return block
    .split("        run: |\n")[1]
    .split("\n")
    .map((line) => line.replace(/^          /, ""))
    .join("\n");
}
function executable(path, source) {
  writeFileSync(path, source);
  chmodSync(path, 0o755);
}

test("merge workflow limits writes and authenticates check reads", () => {
  const source = mergeWorkflow();
  assert.match(
    source,
    /permissions:\n  contents: write\n  pull-requests: write\n  checks: read\n  actions: read\n\n/,
  );
  assert.equal((source.match(/permissions:/g) ?? []).length, 1);
  assert.match(source, /persist-credentials: false/);
  assert.match(source, /group: merge-pr-main/);
  assert.match(mergeStep("Check the PR, tested SHA, and merge title"), /gh api .*check-runs/);
  assert.doesNotMatch(source, /curl/);
  assert.ok(
    source.indexOf("- name: Check candidate commit identities") <
      source.indexOf("- name: Merge with the workflow token"),
  );
  assert.ok(
    source.indexOf("- name: Scan candidate commit metadata") <
      source.indexOf("- name: Merge with the workflow token"),
  );
  assert.match(mergeStep("Scan candidate commit metadata"), /--commits "origin\/main\.\.\$SHA"/);
  assert.match(
    mergeStep("Scan the merge commit and source"),
    /node "\$RUNNER_TEMP\/check-machine-data.mjs" --commits "\$MERGED\^1\.\.\$MERGED"/,
  );
});

test("merge workflow rejects unsafe callers, PRs, CI results, and identities", () => {
  const root = mkdtempSync(join(tmpdir(), "fulcra-merge-test-"));
  try {
    const bin = join(root, "bin");
    mkdirSync(bin);
    mkdirSync(join(root, "scripts/pr-check"), { recursive: true });
    mkdirSync(join(root, ".github", "scripts"), { recursive: true });
    writeFileSync(
      join(root, ".github", "scripts", "ci-check.mjs"),
      readFileSync(new URL(".github/scripts/ci-check.mjs", repoRoot)),
    );
    writeFileSync(
      join(root, "scripts/check-machine-data.mjs"),
      readFileSync(new URL("scripts/check-machine-data.mjs", repoRoot)),
    );
    writeFileSync(
      join(root, "scripts/check-commit-identity.mjs"),
      readFileSync(new URL("scripts/check-commit-identity.mjs", repoRoot)),
    );
    executable(
      join(bin, "git"),
      `#!/usr/bin/env node
const ref = process.argv.at(-1);
console.log((ref === "origin/main" ? "d" : "c").repeat(40));
`,
    );
    const fixture = join(root, "fixture.json");
    const calls = join(root, "calls.jsonl");
    executable(
      join(bin, "gh"),
      `#!/usr/bin/env node
const fs=require('node:fs'); const f=JSON.parse(fs.readFileSync(process.env.FIXTURE)); const a=process.argv.slice(2);
fs.appendFileSync(process.env.CALLS,JSON.stringify(a)+'\\n');
const has=(part)=>a.some(x=>x.includes(part));
if (a.includes('POST')) fs.writeFileSync(process.env.CALLS+'.commit',fs.readFileSync(a[a.indexOf('--input')+1]));
if (a.includes('PATCH') && f.refused) { console.log(JSON.stringify({ message: 'Repository rule violations found' })); process.exit(1); }
console.log(JSON.stringify(a.includes('POST') ? f.created : a.includes('PATCH') ? { object: f.created } : has('/check-runs') ? f.checks : has('/actions/runs/') ? (f.runs?.[a.at(-1).split('/').at(-1)] ?? f.ci) : has('/commits/') ? f.commit : has('/git/ref/heads/main') ? { object: { sha: f.main ?? f.created.sha } } : f.pr));
`,
    );
    const sha = "a".repeat(40);
    const base = {
      pr: {
        state: "open",
        base: { ref: "main", repo: { full_name: "Subrising/fulcra" } },
        head: { sha, repo: { full_name: "Subrising/fulcra" } },
        draft: false,
        title: "Safe title",
      },
      checks: {
        total_count: 1,
        check_runs: [
          {
            name: "ci-passed",
            id: 100,
            app: { id: 15368 },
            head_sha: sha,
            status: "completed",
            conclusion: "success",
            details_url: "https://github.com/Subrising/fulcra/actions/runs/456/job/789",
          },
        ],
      },
      ci: {
        id: 456,
        run_attempt: 1,
        status: "completed",
        conclusion: "success",
        path: ".github/workflows/ci.yml",
        event: "pull_request",
        head_sha: sha,
        repository: { full_name: "Subrising/fulcra" },
      },
      created: { sha: "b".repeat(40) },
      commit: {
        commit: {
          author: {
            name: "Subrising",
            email: "9071774+Subrising@users.noreply.github.com",
          },
          committer: {
            name: "Subrising",
            email: "9071774+Subrising@users.noreply.github.com",
          },
        },
      },
    };
    const env = {
      ...process.env,
      GH_TOKEN: "FU182_FAKE_TOKEN_NEVER_AUTHENTICATE",
      PATH: `${bin}:${process.env.PATH}`,
      GH_REPO: "Subrising/fulcra",
      PR: "1",
      SHA: sha,
      MERGED: "b".repeat(40),
      ACTOR: "Subrising",
      TRIGGERING_ACTOR: "Subrising",
      OWNER: "Subrising",
      EVENT: "workflow_dispatch",
      REF: "refs/heads/main",
      RUNNER_TEMP: root,
      GITHUB_API_URL: "https://api.github.com",
      FULCRA_PRIVATE_PATTERNS: "i\tDO_NOT_PUBLISH",
      FIXTURE: fixture,
      CALLS: calls,
      GITHUB_OUTPUT: join(root, "output"),
    };
    const attempt = (name, data = base, overrides = {}) => {
      writeFileSync(fixture, JSON.stringify(data));
      return spawnSync("bash", ["-c", mergeStep(name)], {
        cwd: root,
        env: { ...env, ...overrides },
        encoding: "utf8",
      });
    };
    const run = (...args) => attempt(...args).status;
    assert.equal(run("Check the caller and inputs"), 0);
    for (const overrides of [
      { ACTOR: "other-user" },
      { TRIGGERING_ACTOR: "other-user" },
      { GH_REPO: "other/repo" },
      { PR: "1;exit 0" },
      { SHA: "abc" },
      { REF: "refs/heads/other" },
      { FULCRA_PRIVATE_PATTERNS: "" },
      { EVENT: "pull_request", HEAD_REF: "other", HEAD_REPO: "Subrising/fulcra" },
    ]) {
      assert.notEqual(
        run("Check the caller and inputs", base, overrides),
        0,
        JSON.stringify(overrides),
      );
    }
    assert.equal(run("Check the PR, tested SHA, and merge title"), 0);
    const superseded = structuredClone(base);
    superseded.checks.check_runs.push({
      ...base.checks.check_runs[0],
      id: 101,
      conclusion: "cancelled",
    });
    superseded.checks.total_count = 2;
    assert.equal(run("Check the PR, tested SHA, and merge title", superseded), 0);
    const otherApp = structuredClone(base);
    otherApp.checks.check_runs.push({
      ...base.checks.check_runs[0],
      id: 101,
      app: { id: 1 },
      conclusion: "failure",
    });
    otherApp.checks.total_count = 2;
    assert.equal(run("Check the PR, tested SHA, and merge title", otherApp), 0);
    for (const event of ["workflow_dispatch", "push"]) {
      const dispatched = structuredClone(superseded);
      dispatched.checks.check_runs[0].conclusion = "cancelled";
      dispatched.checks.check_runs[1].conclusion = "success";
      dispatched.ci.event = event;
      assert.notEqual(run("Check the PR, tested SHA, and merge title", dispatched), 0);
    }
    for (const change of [
      (f) => (f.pr.head.repo.full_name = "outside/fork"),
      (f) => (f.pr.head.repo = null),
      (f) => delete f.pr.head.repo,
      (f) => (f.pr.base.repo.full_name = "outside/fork"),
      (f) => (f.ci.path = ".github/workflows/other.yml"),
      (f) => (f.ci.head_sha = "c".repeat(40)),
      (f) => (f.ci.event = "workflow_dispatch"),
      (f) => delete f.checks.total_count,
      (f) => (f.checks.check_runs[0].app = null),
      (f) => (f.checks.check_runs[0].conclusion = "skipped"),
      (f) => (f.pr.draft = true),
      (f) => (f.pr.base.ref = "next"),
      (f) => (f.pr.head.sha = "c".repeat(40)),
      (f) => (f.pr.state = "closed"),
      (f) => (f.pr.title = "DO_NOT_PUBLISH"),
      (f) => (f.checks.check_runs = []),
      (f) => (f.checks.check_runs[0].head_sha = "c".repeat(40)),
      (f) => (f.checks.check_runs[0].conclusion = "failure"),
      (f) => (f.checks.check_runs[0].status = "in_progress"),
      (f) => (f.checks.check_runs[0].app.id = 1),
      (f) => f.checks.check_runs.push(f.checks.check_runs[0]),
    ]) {
      const data = structuredClone(base);
      change(data);
      assert.notEqual(run("Check the PR, tested SHA, and merge title", data), 0);
    }
    const literalTitle = structuredClone(base);
    literalTitle.pr.title = "Literal $(touch injected) `touch injected`";
    assert.equal(run("Check the PR, tested SHA, and merge title", literalTitle), 0);
    assert.equal(run("Merge with the workflow token", literalTitle), 0);
    assert.equal(existsSync(join(root, "injected")), false);
    const mergeCall = readFileSync(calls, "utf8")
      .trim()
      .split("\n")
      .map(JSON.parse)
      .find((args) => args.includes("PATCH"));
    const written = JSON.parse(readFileSync(`${calls}.commit`, "utf8"));
    const ownerIdentity = {
      name: "Subrising",
      email: "9071774+Subrising@users.noreply.github.com",
    };
    assert.deepEqual(written, {
      message: `Fulcra ${literalTitle.pr.title} (#1)`,
      tree: "c".repeat(40),
      parents: ["d".repeat(40), sha],
      author: ownerIdentity,
      committer: ownerIdentity,
    });
    assert.ok(mergeCall.includes("repos/Subrising/fulcra/git/refs/heads/main"));
    assert.ok(mergeCall.includes(`sha=${"b".repeat(40)}`));
    assert.ok(mergeCall.includes("force=false"));
    const refusal = attempt("Merge with the workflow token", {
      ...base,
      refused: true,
      main: "d".repeat(40),
    });
    assert.equal(refusal.status, 1);
    assert.match(
      refusal.stdout,
      /::error title=Merge refused::GitHub refused to move main .* main is at d{12}\. PR #1 is not merged\. GitHub says: Repository rule violations found/,
    );
    // The update arrived, but its answer was lost: the merge is good.
    assert.equal(run("Merge with the workflow token", { ...base, refused: true }), 0);
    const wait = "Wait until GitHub marks the PR as merged";
    const mergedPr = { ...base.pr, merged: true, merge_commit_sha: "b".repeat(40) };
    const quick = { MERGE_POLL_SECONDS: "0" };
    assert.equal(run(wait, { ...base, pr: mergedPr }, quick), 0);
    assert.notEqual(run(wait, base, quick), 0);
    assert.equal(run("Check the merge identity"), 0);
    for (const change of [
      (f) => (f.commit.commit.author.name = "other-user"),
      (f) => (f.commit.commit.author.email = "invalid"),
      (f) => (f.commit.commit.committer.name = "GitHub"),
      (f) => (f.commit.commit.committer.email = "invalid"),
    ]) {
      const data = structuredClone(base);
      change(data);
      assert.notEqual(run("Check the merge identity", data), 0);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function identityFixture({ upstreamMessage = "Upstream ancestor fixture" } = {}) {
  const root = mkdtempSync(join(tmpdir(), "fulcra-identities-test-"));
  const project = join(root, "project"),
    upstream = join(root, "upstream.git"),
    bin = join(root, "bin");
  mkdirSync(project);
  mkdirSync(bin);
  const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Fulcra",
    GIT_AUTHOR_EMAIL: "fulcra@users.noreply.github.com",
    GIT_COMMITTER_NAME: "Fulcra",
    GIT_COMMITTER_EMAIL: "fulcra@users.noreply.github.com",
    RUNNER_TEMP: root,
    FULCRA_PRIVATE_PATTERNS: "i\tDO_NOT_PUBLISH",
  };
  const gitAt = (cwd, ...args) =>
    execFileSync(realGit, args, {
      cwd,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  const git = (...args) => gitAt(project, ...args);
  git("init", "--initial-branch=main");
  writeFileSync(join(project, "fixture"), "Identity fixture.\n");
  git("add", ".");
  git("commit", "-qm", "Identity fixture base");
  const main = git("rev-parse", "HEAD"),
    tree = git("rev-parse", "HEAD^{tree}");
  gitAt(root, "clone", "--bare", project, upstream);
  const createAt = (cwd, parent, message, identity = {}) =>
    execFileSync(realGit, ["commit-tree", tree, "-p", parent, "-m", message], {
      cwd,
      env: { ...env, ...identity },
      encoding: "utf8",
    }).trim();
  const upstreamIdentity = {
    GIT_AUTHOR_NAME: "Upstream Fixture",
    GIT_AUTHOR_EMAIL: "upstream@fixture.invalid",
    GIT_COMMITTER_NAME: "Upstream Fixture",
    GIT_COMMITTER_EMAIL: "upstream@fixture.invalid",
  };
  const ancestor = createAt(upstream, main, upstreamMessage, upstreamIdentity);
  const release = createAt(upstream, ancestor, "Upstream release fixture", upstreamIdentity);
  gitAt(upstream, "tag", "-a", "v0.11.4", "-m", "Release fixture", release);
  git("fetch", "--no-tags", upstream, "refs/tags/v0.11.4:refs/fixture/upstream-release");
  git("update-ref", "refs/remotes/origin/main", main);
  git("remote", "add", "origin", project);
  const calls = join(root, "calls.jsonl");
  executable(
    join(bin, "git"),
    `#!/usr/bin/env node
const fs=require('node:fs');const {spawnSync}=require('node:child_process');const a=process.argv.slice(2);
fs.appendFileSync(process.env.CALLS,JSON.stringify(a)+'\\n');
if(a[0]==='fetch'){
 const at=a.indexOf('https://github.com/getpaseo/paseo.git');
 if(at>=0){if(process.env.FAIL_UPSTREAM_FETCH==='1')process.exit(1);a[at]=process.env.FIXTURE_UPSTREAM;}
 else if(!a.includes('origin'))process.exit(2);
}
const r=spawnSync(process.env.REAL_GIT,a,{stdio:'inherit'});process.exit(r.status??1);
`,
  );
  writeFileSync(
    join(root, "check-commit-identity.mjs"),
    readFileSync(new URL("scripts/check-commit-identity.mjs", repoRoot)),
  );
  writeFileSync(
    join(root, "check-machine-data.mjs"),
    readFileSync(new URL("scripts/check-machine-data.mjs", repoRoot)),
  );
  return {
    ancestor,
    release,
    upstreamIdentity,
    git,
    create: (identity = {}) => createAt(project, main, "Candidate fixture", identity),
    prerelease(tag) {
      const sha = createAt(upstream, release, `Prerelease fixture ${tag}`, upstreamIdentity);
      gitAt(upstream, "tag", tag, sha);
      git("fetch", "--no-tags", upstream, `refs/tags/${tag}:refs/fixture/${tag}`);
      return sha;
    },
    deleteFinalTag: () => gitAt(upstream, "tag", "-d", "v0.11.4"),
    calls: () => readFileSync(calls, "utf8"),
    run(name, sha, overrides = {}) {
      git("update-ref", "refs/heads/candidate", sha);
      return spawnSync("bash", ["-c", mergeStep(name)], {
        cwd: project,
        encoding: "utf8",
        env: {
          ...env,
          SHA: sha,
          PATH: `${bin}:${env.PATH}`,
          REAL_GIT: realGit,
          FIXTURE_UPSTREAM: upstream,
          CALLS: calls,
          ...overrides,
        },
      });
    },
    close: () => rmSync(root, { recursive: true, force: true }),
  };
}

test("workflow identity gate accepts the allowlist and rejects other commit identities", () => {
  const f = identityFixture();
  const run = (identity) => f.run("Check candidate commit identities", f.create(identity));
  try {
    assert.equal(run({}).status, 0);
    const ownerEmail = "9071774+Subrising@users.noreply.github.com";
    assert.equal(
      run({
        GIT_AUTHOR_NAME: "Subrising",
        GIT_AUTHOR_EMAIL: ownerEmail,
        GIT_COMMITTER_NAME: "Subrising",
        GIT_COMMITTER_EMAIL: ownerEmail,
      }).status,
      0,
    );
    assert.equal(
      run({
        GIT_AUTHOR_NAME: "github-actions[bot]",
        GIT_AUTHOR_EMAIL: "41898282+github-actions[bot]@users.noreply.github.com",
        GIT_COMMITTER_NAME: "GitHub",
        GIT_COMMITTER_EMAIL: "noreply@github.com",
      }).status,
      0,
    );
    for (const identity of [
      { GIT_AUTHOR_NAME: "unlisted" },
      { GIT_AUTHOR_EMAIL: "invalid" },
      { GIT_COMMITTER_NAME: "unlisted" },
      { GIT_COMMITTER_EMAIL: "invalid" },
      { GIT_AUTHOR_EMAIL: "1234567+somebody@users.noreply.github.com" },
      { GIT_COMMITTER_EMAIL: "1234567+somebody@users.noreply.github.com" },
    ])
      assert.notEqual(run(identity).status, 0);
  } finally {
    f.close();
  }
});

test("workflow identity gate accepts an upstream ancestor of a fetched release tag", () => {
  const f = identityFixture();
  try {
    assert.notEqual(f.ancestor, f.release);
    const result = f.run("Check candidate commit identities", f.ancestor);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    f.close();
  }
});

test("workflow identity gate trusts only final release tag names", () => {
  const f = identityFixture();
  try {
    for (const tag of ["v0.12.0-beta.1", "v0.12.0-rc.1", "v0.12.0+build.1", "v0.12"]) {
      const sha = f.prerelease(tag);
      assert.notEqual(f.run("Check candidate commit identities", sha).status, 0, tag);
    }
    assert.equal(f.run("Check candidate commit identities", f.ancestor).status, 0);
    f.deleteFinalTag();
    assert.notEqual(f.run("Check candidate commit identities", f.ancestor).status, 0);
  } finally {
    f.close();
  }
});

test("workflow identity gate skips upstream fetch for approved identities during an outage", () => {
  const f = identityFixture();
  try {
    for (const identity of [
      {},
      {
        GIT_AUTHOR_NAME: "github-actions[bot]",
        GIT_AUTHOR_EMAIL: "41898282+github-actions[bot]@users.noreply.github.com",
        GIT_COMMITTER_NAME: "GitHub",
        GIT_COMMITTER_EMAIL: "noreply@github.com",
      },
    ]) {
      const result = f.run("Check candidate commit identities", f.create(identity), {
        FAIL_UPSTREAM_FETCH: "1",
      });
      assert.equal(result.status, 0, result.stderr);
    }
    assert.doesNotMatch(f.calls(), /https:\/\/github\.com\/getpaseo\/paseo\.git/);
  } finally {
    f.close();
  }
});

test("workflow identity gate refuses a non-Fulcra commit outside upstream releases", () => {
  const f = identityFixture();
  try {
    const sha = f.create({ GIT_AUTHOR_NAME: "Other Fixture" });
    assert.notEqual(f.run("Check candidate commit identities", sha).status, 0);
  } finally {
    f.close();
  }
});

test("workflow identity gate refuses a matching upstream name without ancestry", () => {
  const f = identityFixture();
  try {
    const sha = f.create(f.upstreamIdentity);
    assert.notEqual(sha, f.ancestor);
    assert.notEqual(f.run("Check candidate commit identities", sha).status, 0);
  } finally {
    f.close();
  }
});

test("workflow identity gate refuses an upstream fetch failure without using cached refs", () => {
  const f = identityFixture();
  try {
    assert.equal(f.run("Check candidate commit identities", f.ancestor).status, 0);
    assert.notEqual(
      f.run("Check candidate commit identities", f.ancestor, { FAIL_UPSTREAM_FETCH: "1" }).status,
      0,
    );
  } finally {
    f.close();
  }
});

test("workflow identity gate ignores fork-only tags and clears stale verification refs", () => {
  const f = identityFixture();
  try {
    const sha = f.create(f.upstreamIdentity);
    f.git("tag", "v99.0.0", sha);
    f.git("update-ref", "refs/verified-paseo-release-tags/v99.0.0", sha);
    assert.notEqual(f.run("Check candidate commit identities", sha).status, 0);
  } finally {
    f.close();
  }
});

test("candidate scanner still refuses personal data in an accepted upstream ancestor", () => {
  const f = identityFixture({ upstreamMessage: "DO_NOT_PUBLISH" });
  try {
    const identity = f.run("Check candidate commit identities", f.release);
    assert.equal(identity.status, 0, identity.stderr);
    const scan = f.run("Scan candidate commit metadata", f.release);
    assert.notEqual(scan.status, 0);
    assert.match(scan.stderr, /private-1/);
    assert.ok(scan.stderr.includes(f.ancestor.slice(0, 12)));
    assert.ok(!scan.stderr.includes("DO_NOT_PUBLISH"));
  } finally {
    f.close();
  }
});

test("FU-371: shared merge admission rejects a fork PR even with the tested SHA", async () => {
  const { assertPRHead } = await import("../.github/scripts/ci-check.mjs");
  const { pr } = proofFixture().data;
  assert.doesNotThrow(() => assertPRHead(pr, pr.head.sha));
  for (const repo of [{ full_name: "outside/fork" }, null, undefined]) {
    assert.throws(() => assertPRHead({ ...pr, head: { ...pr.head, repo } }, pr.head.sha));
  }
  assert.throws(() =>
    assertPRHead({ ...pr, base: { ...pr.base, repo: { full_name: "outside/fork" } } }, pr.head.sha),
  );
  assert.throws(() => assertPRHead(pr, "f".repeat(40)));
});

test("CI selection ignores cancelled runs and refuses failures or incomplete checks", async () => {
  const fixture = proofFixture();
  const sha = fixture.data.pr.head.sha;
  const success = fixture.data.checks.check_runs[0];
  const select = (check_runs, extra = {}) =>
    selectPassedCI({ total_count: check_runs.length, check_runs, ...extra }, sha, fixture.api);
  const cancelled = { ...success, id: 101, conclusion: "cancelled" };
  assert.equal((await select([success, cancelled])).gate, success);
  const latest = { ...success, id: 102 };
  assert.equal((await select([success, latest, cancelled])).gate, latest);
  for (const other of [
    { ...cancelled, conclusion: "failure" },
    { ...cancelled, status: "in_progress", conclusion: null },
    { ...cancelled, conclusion: "timed_out" },
    { ...cancelled, conclusion: "neutral" },
    { ...cancelled, conclusion: "skipped" },
    { ...cancelled, head_sha: "b".repeat(40) },
    { ...cancelled, id: undefined },
    success,
  ])
    await assert.rejects(select([success, other]));
  await assert.rejects(select([]));
  await assert.rejects(select([cancelled]));
  await assert.rejects(select([{ ...success, app: { id: 1 } }]));
  await assert.rejects(select([{ ...success, app: null }]), /Missing CI check app identity/);
  for (const total_count of [undefined, null, -1, 0, 101])
    await assert.rejects(select([success], { total_count }), /Incomplete CI check results/);
});

test("merge admission and tested-tree proof enforce the same PR CI provenance", async () => {
  for (const scenario of [
    "cancelled-dispatch",
    "cancelled-other-workflow",
    "real-newer-dispatch",
    "skipped",
    "stale-check",
    "stale-run",
    "other-app-failure",
  ]) {
    const fixture = proofFixture();
    const real = fixture.data.checks.check_runs[0];
    const other = {
      ...real,
      id: 101,
      details_url: "https://github.com/Subrising/fulcra/actions/runs/999/job/888",
    };
    const otherRun = { ...fixture.data.ci, id: 999, event: "workflow_dispatch" };
    fixture.data.checks.check_runs = [real, other];
    if (scenario.startsWith("cancelled-")) real.conclusion = "cancelled";
    if (scenario === "cancelled-other-workflow") {
      otherRun.event = "pull_request";
      otherRun.path = ".github/workflows/other.yml";
    }
    if (scenario === "skipped") real.conclusion = "skipped";
    if (scenario === "stale-check") real.head_sha = "e".repeat(40);
    if (scenario === "stale-run") fixture.data.ci.head_sha = "e".repeat(40);
    if (["skipped", "stale-check", "stale-run"].includes(scenario))
      fixture.data.checks.check_runs = [real];
    if (scenario === "other-app-failure") {
      other.app = { id: 1 };
      other.conclusion = "failure";
    }
    fixture.data.checks.total_count = fixture.data.checks.check_runs.length;
    const api = async (route) => (route === "/actions/runs/999" ? otherRun : fixture.api(route));
    const admission = () => selectPassedCI(fixture.data.checks, fixture.data.pr.head.sha, api);
    if (scenario === "other-app-failure") {
      assert.equal((await admission()).run.id, 456);
      assert.equal((await proveMerge(fixture.run, api)).ciRunId, 456);
    } else {
      await assert.rejects(admission(), undefined, scenario);
      await assert.rejects(proveMerge(fixture.run, api), undefined, scenario);
    }
  }
});
