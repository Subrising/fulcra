// Replays the GitHub events a Nightly produces through every GitHub Actions and
// EAS workflow trigger, and checks the same filters still start a Stable
// release. Workflows are parsed with Ruby's Psych, so CI runs this without
// `npm ci`, next to the other release contract tests.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

import { nightlyReleaseTag } from "./nightly-release.mjs";

const repoRoot = new URL("../", import.meta.url);
const WORKFLOW_DIRECTORIES = [".github/workflows", "packages/app/.eas/workflows"];

function loadWorkflows() {
  const paths = WORKFLOW_DIRECTORIES.flatMap((directory) =>
    readdirSync(new URL(directory, repoRoot))
      .filter((name) => name.endsWith(".yml"))
      .map((name) => `${directory}/${name}`),
  );
  const parsed = JSON.parse(
    execFileSync(
      "ruby",
      [
        "-ryaml",
        "-rjson",
        "-e",
        "puts JSON.generate(ARGV.to_h { |path| [path, YAML.safe_load_file(path, aliases: true)] })",
        ...paths,
      ],
      { cwd: repoRoot, encoding: "utf8" },
    ),
  );
  return new Map(Object.entries(parsed));
}

const workflows = loadWorkflows();

function triggersOf(workflow) {
  // Psych reads the bare `on` key as the boolean true.
  const triggers = workflow.on ?? workflow.true;
  if (typeof triggers === "string") {
    return { [triggers]: null };
  }
  if (Array.isArray(triggers)) {
    return Object.fromEntries(triggers.map((name) => [name, null]));
  }
  return triggers;
}

function globToRegExp(pattern) {
  const source = pattern
    .split("**")
    .map((part) =>
      part
        .split("*")
        .map((text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join("[^/]*"),
    )
    .join(".*");
  return new RegExp(`^${source}$`);
}

// GitHub filter semantics: patterns apply in order and the last match wins.
function matchesFilter(patterns, value) {
  let matched = false;
  for (const pattern of patterns) {
    const negated = pattern.startsWith("!");
    if (globToRegExp(negated ? pattern.slice(1) : pattern).test(value)) {
      matched = !negated;
    }
  }
  return matched;
}

function startsWorkflow(workflow, event) {
  const triggers = triggersOf(workflow);
  if (!(event.name in triggers)) {
    return false;
  }
  const filter = triggers[event.name] ?? {};
  if (event.name === "push") {
    if (filter.tags || filter["tags-ignore"]) {
      return filter.tags
        ? matchesFilter(filter.tags, event.tag)
        : !matchesFilter(filter["tags-ignore"], event.tag);
    }
    // A push filter that names only branches never starts on a tag push.
    // Path filters are not evaluated for tag pushes.
    return !(filter.branches || filter["branches-ignore"]);
  }
  if (event.name === "release") {
    return !filter.types || filter.types.includes(event.action);
  }
  if (event.name === "workflow_dispatch") {
    return event.workflow === undefined;
  }
  return true;
}

function startedWorkflows(event) {
  return [...workflows]
    .filter(([path, workflow]) => {
      if (event.name === "workflow_dispatch") {
        return path.endsWith(`/${event.workflow}`) && "workflow_dispatch" in triggersOf(workflow);
      }
      return startsWorkflow(workflow, event);
    })
    .map(([path]) => path)
    .sort();
}

// Evaluates a workflow job's `if:` expression. Missing context reads as undefined,
// like GitHub's null, and upstream job results read from `needs`.
function evaluateJobIf(expression, context) {
  const source = expression
    .trim()
    .replace(/^\$\{\{\s*([\s\S]*?)\s*\}\}$/, "$1")
    .replace(/\bneeds\.([\w-]+)/g, 'needs["$1"]')
    .replace(/\bafter\.([\w-]+)/g, 'after["$1"]')
    .replace(/([\w\]])\.(?=[A-Za-z_])/g, "$1?.");
  return runInNewContext(source, {
    always: () => true,
    cancelled: () => false,
    startsWith: (value, prefix) => String(value ?? "").startsWith(prefix),
    contains: (value, search) => String(value ?? "").includes(search),
    format: (template, ...args) =>
      String(template).replace(/\{(\d+)\}/g, (_, index) => String(args[Number(index)] ?? "")),
    needs: {},
    after: {},
    vars: {},
    inputs: {},
    ...context,
  });
}

function runningJobs(path, context) {
  const workflow = workflows.get(path);
  return Object.entries(workflow.jobs)
    .filter(([, job]) => job.if === undefined || evaluateJobIf(String(job.if), context))
    .map(([name]) => name);
}

const NIGHTLY_VERSION = "0.21.8-nightly.20261218.1";
const NIGHTLY_TAG = nightlyReleaseTag(NIGHTLY_VERSION);
// FULCRA: the workflows that publish, deploy or change a release. Each starts only by hand, for the owner.
const PUBLISHERS = [
  ".github/workflows/android-apk-release.yml",
  ".github/workflows/deploy-app.yml",
  ".github/workflows/deploy-fulcra-website.yml",
  ".github/workflows/deploy-relay.yml",
  ".github/workflows/deploy-website.yml",
  ".github/workflows/desktop-release.yml",
  ".github/workflows/desktop-rollout.yml",
  ".github/workflows/docker.yml",
  ".github/workflows/nightly.yml",
  ".github/workflows/npm-release.yml",
  ".github/workflows/release-notes-sync.yml",
];
// FULCRA: every other GitHub workflow with its complete list of triggers. A new file must be added here.
const OTHER_WORKFLOWS = {
  ".github/workflows/ci.yml": [
    "merge_group",
    "pull_request",
    "push",
    "schedule",
    "workflow_dispatch",
  ],
  ".github/workflows/ci-finished.yml": ["workflow_run"],
  ".github/workflows/desktop-packages.yml": ["workflow_call", "workflow_dispatch"],
  ".github/workflows/merge-pr.yml": ["workflow_dispatch"],
  ".github/workflows/nix.yml": ["workflow_call", "workflow_dispatch"],
  ".github/workflows/pr-proof.yml": ["workflow_dispatch"],
  ".github/workflows/upstream-watch.yml": ["schedule", "workflow_dispatch"],
};

test("a per-Nightly v<version> tag starts zero tag-triggered workflows across GitHub Actions and EAS", () => {
  assert.equal(NIGHTLY_TAG, `v${NIGHTLY_VERSION}`);
  assert.deepEqual(startedWorkflows({ name: "push", tag: NIGHTLY_TAG }), []);
});

test("publishing or editing a Nightly prerelease deploys nothing", () => {
  const release = { tag_name: NIGHTLY_TAG, prerelease: true, draft: false };
  for (const action of ["created", "published", "prereleased", "edited", "released"]) {
    const started = startedWorkflows({ name: "release", action });
    for (const path of started) {
      const jobs = runningJobs(path, {
        github: { event_name: "release", event: { action, release } },
      });
      assert.deepEqual(jobs, [], `${path} runs ${jobs} on a ${action} Nightly prerelease`);
    }
  }
});

test("Nightly has no schedule and plans only from main", () => {
  assert.deepEqual(startedWorkflows({ name: "schedule" }), [
    ".github/workflows/ci.yml",
    ".github/workflows/upstream-watch.yml",
  ]);
  const plans = (ref) =>
    runningJobs(".github/workflows/nightly.yml", {
      github: { event_name: "workflow_dispatch", ref },
    }).includes("plan");
  assert.equal(plans("refs/heads/main"), true);
  assert.equal(plans("refs/heads/feature"), false);
});

test("a manual Nightly defaults dry_run to false", () => {
  const { inputs } = triggersOf(workflows.get(".github/workflows/nightly.yml")).workflow_dispatch;
  assert.equal(inputs.dry_run.default, false);
});

test("Nightly runs desktop, GPUI, npm, and mobile lanes in parallel and isolates GPUI retries from Electron desktop", () => {
  const github = { event_name: "workflow_dispatch", ref: "refs/heads/main" };
  const jobsFor = (platforms, publish = "true") =>
    runningJobs(".github/workflows/nightly.yml", {
      github,
      needs: { plan: { outputs: { action: "build", publish, platforms } } },
    }).filter((job) => job !== "plan");

  assert.deepEqual(jobsFor("macos windows linux npm android ios gpui-macos gpui-linux"), [
    "desktop",
    "gpui-macos",
    "gpui-linux",
    "npm",
    "android",
    "ios",
    "publish",
  ]);
  assert.deepEqual(jobsFor("macos windows linux npm"), ["desktop", "npm", "publish"]);
  assert.deepEqual(jobsFor("windows"), ["desktop", "publish"]);
  assert.deepEqual(jobsFor("gpui-macos"), ["gpui-macos", "publish"]);
  assert.deepEqual(jobsFor("gpui-linux"), ["gpui-linux", "publish"]);
  assert.deepEqual(jobsFor("gpui-macos gpui-linux"), ["gpui-macos", "gpui-linux", "publish"]);
  assert.deepEqual(jobsFor("npm"), ["npm", "publish"]);
  assert.deepEqual(jobsFor("android"), ["android", "publish"]);
  assert.deepEqual(jobsFor("ios"), ["ios", "publish"]);
  // dry_run sets publish=false, skipping every build and publish job.
  assert.deepEqual(
    jobsFor("macos windows linux npm android ios gpui-macos gpui-linux", "false"),
    [],
  );

  // Quiet day (action=skip) still runs iOS approval check + publish when a pending iOS build exists.
  const skipJobs = (hasPendingIos, publish = "true") =>
    runningJobs(".github/workflows/nightly.yml", {
      github,
      needs: {
        plan: {
          outputs: {
            action: "skip",
            publish,
            platforms: "",
            ...(hasPendingIos ? { has_pending_ios: "true" } : {}),
          },
        },
      },
    }).filter((job) => job !== "plan");
  assert.deepEqual(skipJobs(false), []);
  assert.deepEqual(skipJobs(true), ["ios", "publish"]);
  assert.deepEqual(skipJobs(true, "false"), []);
});

test("Nightly unifies GPUI without separate workflow chaining or GPUI_NIGHTLY_UPLOAD kill-switch", () => {
  assert.equal(workflows.has(".github/workflows/gpui-nightly.yml"), false);
  const source = readFileSync(new URL(".github/workflows/nightly.yml", repoRoot), "utf8");
  assert.doesNotMatch(source, /git (push|tag)\b/);
  assert.doesNotMatch(source, /0\.0\.0-nightly|GPUI_NIGHTLY_UPLOAD|workflow_run/);
  assert.match(source, /node scripts\/nightly-publish\.mjs[\s\S]*--version "\$VERSION"/);
  const dispatched = [...source.matchAll(/run-workflow-and-wait\.sh ([\w.-]+)/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(dispatched.sort(), [
    "android-apk-release.yml",
    "desktop-release.yml",
    "npm-release.yml",
  ]);
  // ios job installs node_modules before invoking `eas workflow:run` (which loads app.config.js locally).
  const iosJobSource = source.slice(source.indexOf("\n  ios:\n"), source.indexOf("\n  publish:\n"));
  assert.match(iosJobSource, /scripts\/npm-retry\.mjs ci --ignore-scripts/);
  assert.ok(
    iosJobSource.indexOf("scripts/npm-retry.mjs ci --ignore-scripts") <
      iosJobSource.indexOf("npx eas workflow:run"),
  );
});

test("nightly-ios.yml is workflow_dispatch-only and distributes to the Paseo Beta TestFlight group", () => {
  const path = "packages/app/.eas/workflows/nightly-ios.yml";
  const workflow = workflows.get(path);
  assert.deepEqual(Object.keys(triggersOf(workflow)), ["workflow_dispatch"]);
  assert.deepEqual(workflow.jobs.distribute_ios.params.external_groups, ["Paseo Beta"]);
  assert.equal(workflow.jobs.distribute_ios.params.wait_processing_timeout_seconds, 3600);
  for (const tag of ["v0.21.4", "v0.21.4-beta.1", NIGHTLY_TAG]) {
    assert.ok(!startedWorkflows({ name: "push", tag }).includes(path), tag);
  }
  assert.deepEqual(startedWorkflows({ name: "workflow_dispatch", workflow: "nightly-ios.yml" }), [
    path,
  ]);

  // Fresh build path runs build_ios -> distribute_ios -> verify_beta_state (skipping distribute_existing_ios).
  const freshCheck = { status: "ready", target_build_number: "2026121801" };
  assert.deepEqual(
    runningJobs(path, {
      inputs: { check_only: false },
      needs: { check_review: { outputs: freshCheck } },
      after: {
        check_review: { status: "success", outputs: freshCheck },
        build_ios: { status: "success", outputs: { app_build_version: "2026121801" } },
        distribute_ios: { status: "success", outputs: {} },
        distribute_existing_ios: { status: "skipped", outputs: {} },
      },
    }),
    ["check_review", "build_ios", "distribute_ios", "verify_beta_state"],
  );

  // Idempotent retry when build already exists on ASC skips build_ios/distribute_ios and runs distribute_existing_ios -> verify_beta_state.
  const resumeCheck = {
    status: "ready_to_distribute",
    target_build_number: "2026121801",
  };
  assert.deepEqual(
    runningJobs(path, {
      inputs: { check_only: false },
      needs: { check_review: { outputs: resumeCheck } },
      after: {
        check_review: { status: "success", outputs: resumeCheck },
        build_ios: { status: "skipped", outputs: {} },
        distribute_ios: { status: "skipped", outputs: {} },
        distribute_existing_ios: { status: "success", outputs: {} },
      },
    }),
    ["check_review", "distribute_existing_ios", "verify_beta_state"],
  );

  // Failed distribution never runs verify_beta_state.
  assert.deepEqual(
    runningJobs(path, {
      inputs: { check_only: false },
      needs: { check_review: { outputs: resumeCheck } },
      after: {
        check_review: { status: "success", outputs: resumeCheck },
        build_ios: { status: "skipped", outputs: {} },
        distribute_ios: { status: "skipped", outputs: {} },
        distribute_existing_ios: { status: "failure", outputs: {} },
      },
    }),
    ["check_review", "distribute_existing_ios"],
  );

  // check_only runs only check_review even if check_review reports ready_to_distribute.
  assert.deepEqual(
    runningJobs(path, {
      inputs: { check_only: true },
      needs: { check_review: { outputs: resumeCheck } },
      after: {
        check_review: { status: "success", outputs: resumeCheck },
        build_ios: { status: "skipped", outputs: {} },
        distribute_ios: { status: "skipped", outputs: {} },
        distribute_existing_ios: { status: "skipped", outputs: {} },
      },
    }),
    ["check_review"],
  );
});

test("a Nightly Android APK dispatch skips ensure-release and builds only the APK artifact", () => {
  const path = ".github/workflows/android-apk-release.yml";
  const inputs = {
    tag: NIGHTLY_TAG,
    checkout_ref: "0123456789abcdef0123456789abcdef01234567",
    nightly_version: NIGHTLY_VERSION,
  };
  const github = {
    event_name: "workflow_dispatch",
    ref: "refs/heads/main",
    ref_name: "main",
    event: { inputs },
  };
  const needs = { "ensure-release": { result: "skipped" } };
  assert.deepEqual(
    startedWorkflows({ name: "workflow_dispatch", workflow: "android-apk-release.yml" }),
    [path],
  );
  assert.deepEqual(runningJobs(path, { github, inputs, needs }), ["publish-android-apk"]);

  // Tag-triggered Stable Android APK still runs both ensure-release and publish-android-apk.
  const stableGithub = {
    event_name: "push",
    ref: "refs/tags/v0.21.4",
    ref_name: "v0.21.4",
    event: {},
  };
  assert.deepEqual(
    runningJobs(path, {
      github: stableGithub,
      needs: { "ensure-release": { result: "success" } },
    }),
    ["ensure-release", "publish-android-apk"],
  );
});

test("a Nightly desktop dispatch builds every platform without creating or finalizing a release", () => {
  const path = ".github/workflows/desktop-release.yml";
  const inputs = {
    tag: NIGHTLY_TAG,
    checkout_ref: "0123456789abcdef0123456789abcdef01234567",
    publish: "false",
    platform: "all",
    rollout_hours: "18",
    nightly_version: NIGHTLY_VERSION,
  };
  const github = {
    event_name: "workflow_dispatch",
    ref: "refs/heads/main",
    ref_name: "main",
    event: { inputs },
  };
  const needs = { "create-release": { result: "skipped" } };
  assert.deepEqual(
    startedWorkflows({ name: "workflow_dispatch", workflow: "desktop-release.yml" }),
    [path],
  );
  assert.deepEqual(runningJobs(path, { github, inputs, needs }), [
    "publish-macos",
    "publish-linux",
    "publish-windows",
  ]);
  // Dispatching with publish=true still never creates or finalizes a GitHub release for a Nightly.
  const publishInputs = { ...inputs, publish: "true" };
  const publishGithub = { ...github, event: { inputs: publishInputs } };
  assert.deepEqual(
    runningJobs(path, { github: publishGithub, inputs: publishInputs, needs }).filter(
      (job) => job === "create-release" || job === "finalize-rollout",
    ),
    [],
  );
});

test("a Nightly npm dispatch runs the publish job", () => {
  const path = ".github/workflows/npm-release.yml";
  const inputs = {
    nightly_version: NIGHTLY_VERSION,
    nightly_commit: "0123456789abcdef0123456789abcdef01234567",
    package: "@getpaseo/highlight",
    dry_run: false,
  };
  const github = { event_name: "workflow_dispatch", ref: "refs/heads/main", ref_name: "main" };
  assert.deepEqual(runningJobs(path, { github, inputs }), ["publish"]);
});

test("no GitHub workflow starts by a tag or a release, and a push to main starts only CI", () => {
  const onGitHub = (event) =>
    startedWorkflows(event).filter((path) => path.startsWith(".github/workflows/"));
  for (const tag of ["v0.21.4", "desktop-v0.21.4", "android-v0.21.4", "app-v0.21.4"])
    assert.deepEqual(onGitHub({ name: "push", tag }), [], tag);
  for (const action of ["created", "published", "released"])
    assert.deepEqual(onGitHub({ name: "release", action }), [], action);
  for (const [path, workflow] of workflows) {
    if (!path.startsWith(".github/workflows/") || path.endsWith("/ci.yml")) continue;
    assert.ok(!("push" in triggersOf(workflow)), path);
  }
});

test("each GitHub workflow is a known one with known triggers", () => {
  const expected = { ...OTHER_WORKFLOWS };
  for (const path of PUBLISHERS) expected[path] = ["workflow_dispatch"];
  const actual = {};
  for (const [path, workflow] of workflows)
    if (path.startsWith(".github/workflows/"))
      actual[path] = Object.keys(triggersOf(workflow)).sort();
  assert.deepEqual(actual, expected);
});

test("each job of a publisher runs only when the owner starts it by hand", () => {
  const owner = "owner";
  for (const path of PUBLISHERS) {
    for (const [name, job] of Object.entries(workflows.get(path).jobs)) {
      assert.match(
        String(job.if),
        /^\$\{\{ github\.actor == github\.repository_owner && github\.triggering_actor == github\.repository_owner( && \(.+\))? \}\}$/,
        `${path} ${name}`,
      );
    }
    for (const [actor, triggering_actor] of [
      ["someone", "someone"],
      [owner, "someone"],
      ["github-actions[bot]", "github-actions[bot]"],
    ]) {
      const github = {
        actor,
        triggering_actor,
        repository_owner: owner,
        repository: "Subrising/fulcra",
        event_name: "workflow_dispatch",
        ref: "refs/heads/main",
        event: { inputs: {} },
      };
      assert.deepEqual(runningJobs(path, { github }), [], `${path} for ${actor}`);
    }
  }
});

test("release-ios-beta.yml is retired and a Beta tag launches no EAS iOS or npm workflows", () => {
  assert.equal(workflows.has("packages/app/.eas/workflows/release-ios-beta.yml"), false);
  const tag = "v0.21.4-beta.1";
  const started = startedWorkflows({ name: "push", tag });
  assert.deepEqual(
    started.filter((path) => path.startsWith("packages/app/.eas/workflows/")),
    [],
  );
  const github = { event_name: "push", ref: `refs/tags/${tag}`, ref_name: tag };
  assert.deepEqual(runningJobs(".github/workflows/npm-release.yml", { github }), []);
});

test("a v0.22.2 tag push starts no EAS workflow and all require dispatch", () => {
  for (const [path, workflow] of workflows) {
    if (!path.startsWith("packages/app/.eas/workflows/")) continue;
    assert.equal(startsWorkflow(workflow, { name: "push", tag: "v0.22.2" }), false, path);
    assert.deepEqual(Object.keys(triggersOf(workflow)), ["workflow_dispatch"], path);
  }
});
