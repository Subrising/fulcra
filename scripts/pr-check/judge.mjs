import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { calculateFacts } from "./facts.mjs";
import { checkBody } from "./body.mjs";

export function checkProofRun(run, { pr, head, main }) {
  return (
    run?.path === ".github/workflows/pr-proof.yml" &&
    run.event === "workflow_dispatch" &&
    run.head_branch === "main" &&
    run.head_sha === main &&
    run.display_title === `PR proof ${pr} at ${head}` &&
    run.status === "completed" &&
    run.conclusion === "success" &&
    run.repository?.full_name === "Subrising/fulcra"
  );
}

export function judge({ facts, body, template = "", run, reason = "", ...ids }) {
  const stops = [];
  const valid = checkProofRun(run, ids);
  if (valid && run.skips?.length) facts = withSkips(facts, run.skips);
  const kind = checkBody(body, template, facts, stops);
  const { added, changed, removed } = facts.tests;
  const updates = added.length + changed.length;
  if (["fix", "feature"].includes(kind) && !updates)
    stops.push("Add or update a test for this " + kind + ".");
  if (kind === "tests" && facts.firstProductFile)
    stops.push("Use tests only when test files and test helpers change. " + facts.firstProductFile);
  if (kind === "refactor" && (updates || removed.length))
    stops.push("Keep tests unchanged for a refactor.");
  if (kind === "documents" && facts.files.some((f) => !/\.(mdx?|txt|rst|adoc)$/i.test(f.path)))
    stops.push("Use documents only for document changes.");
  if (facts.riskReasons.some((r) => r.reason === "changes its own judge"))
    stops.push("The PR changes its own judge. Give a pass reason of at least 20 characters.");
  if (!valid || (run.kind && run.kind !== kind))
    stops.push("Run PR proof for this kind, head and main.");
  else facts = { ...facts, ...proofFacts(run) };
  reason = reason.trim();
  const pass = !stops.length || [...reason].length >= 20;
  return { facts, stops, reason, pass };
}

function withSkips(facts, skips) {
  const files = new Set(skips.map(({ file }) => file));
  for (const { path } of facts.tests.skipped) files.delete(path);
  const extra = [...files].map((path) => ({ path }));
  return {
    ...facts,
    risk: "high",
    riskReasons: facts.riskReasons.concat(
      extra.map(({ path }) => ({ path, reason: "test: skipped" })),
    ),
    tests: { ...facts.tests, skipped: facts.tests.skipped.concat(extra) },
  };
}

function proofFacts({ strength, repeats }) {
  const proof =
    { weak: "red, weak", green: "green before and after, never seen red" }[strength] ?? "passed";
  return { proof, repeats };
}

// Keep filenames and the pass reason literal in both GitHub renderers.
const literal = (s) =>
  String(s)
    .replace(/[\r\n]/g, " ")
    .replace(/[&<>]/g, (c) => "&#" + c.charCodeAt(0) + ";");
export function markdown({ facts, stops, reason }) {
  const { files, packages, importers, risk, riskReasons, tests, proof } = facts;
  const lines = [
    `Packages: ${packages.join(", ")}`,
    `Direct importers: ${importers.join(", ") || "none"}`,
    `Risk: ${risk}`,
  ];
  if (proof) lines.push("Proof: " + proof);
  if (typeof facts.repeats === "number")
    lines.push("Repeated runs: " + facts.repeats + " green in a row");
  for (const r of riskReasons) lines.push(r.path + " — " + r.reason);
  for (const f of files) lines.push(`${f.status} ${f.path} (+${f.added} -${f.removed})`);
  for (const [key, items] of Object.entries(tests))
    for (const item of items)
      lines.push(
        `${key === "assertions" ? "Assertions" : "Test " + key}: ${item.path ?? item}${item.line ? ":" + item.line : ""}${item.before !== undefined ? ` (${item.before} to ${item.after})` : ""}`,
      );
  if (stops)
    lines.push(
      "Stops: " + (stops.length || "none"),
      ...stops,
      "Pass reason: " + (reason || "none"),
    );
  return "### Pull request facts\n\n<pre>" + lines.map(literal).join("\n") + "</pre>";
}

const options = { encoding: "utf8", maxBuffer: 128 * 1024 * 1024, stdio: "pipe" };
const git = (...args) => execFileSync("git", args, options);
function readTemplate(base) {
  const file = ".github/PULL_REQUEST_TEMPLATE.md";
  return git("ls-tree", base, "--", file) ? git("show", base + ":" + file) : "";
}
function cli() {
  const str = { type: "string" },
    bool = { type: "boolean" };
  const { values: v } = parseArgs({
    options: {
      base: str,
      head: str,
      body: str,
      proof: str,
      "pass-reason": str,
      json: bool,
      facts: bool,
    },
  });

  const resolve = (ref) =>
    git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
  const base = resolve(v.base),
    head = resolve(v.head);
  const facts = calculateFacts({ base, head, git });
  const read = (file) => readFileSync(file, "utf8");
  const run = v.proof ? JSON.parse(read(v.proof)) : null;
  if (v.facts) {
    if (run?.strength) Object.assign(facts, proofFacts(run));
    return console.log(markdown({ facts }));
  }
  const template = readTemplate(base);
  const result = judge({
    facts,
    template,
    body: read(v.body),
    reason: v["pass-reason"],
    run,
    main: base,
    head,
    pr: process.env.PR ?? run?.display_title?.match(/^PR proof ([1-9]\d*) at /)?.[1],
  });
  console.log(v.json ? JSON.stringify(result) : markdown(result));
  if (!result.pass) process.exitCode = 1;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    cli();
  } catch {
    console.error("Could not read the Git revisions, body or proof. Check the inputs.");
    process.exitCode = 2;
  }
}

// Run metadata binds the two commits. The read-only job reports kind and red strength separately.
function latestProof(ids, api) {
  for (let page = 1; ; page++) {
    const { workflow_runs: runs } = api(
      `actions/workflows/pr-proof.yml/runs?head_sha=${ids.main}&event=workflow_dispatch&status=success&per_page=100&page=${page}`,
    );
    const run = runs.filter((r) => checkProofRun(r, ids)).sort((a, b) => b.id - a.id)[0];
    if (!run) {
      if (runs.length < 100) return null;
      continue;
    }
    const artifact = api(`actions/runs/${run.id}/artifacts`).artifacts.find(
      (a) => a.name === "pr-proof" && !a.expired,
    );
    if (!artifact) return null;
    const file = process.env.RUNNER_TEMP + "/report.zip";
    writeFileSync(file, api(`actions/artifacts/${artifact.id}/zip`, true));
    const report = JSON.parse(execFileSync("unzip", ["-p", file, "proof.json"], options));
    if (
      report.base !== ids.main ||
      report.head !== ids.head ||
      report.verdict !== "pass" ||
      !report.kind
    )
      return null;
    const weak = report.red?.some((test) => test.strength === "weak");
    return {
      ...run,
      kind: report.kind,
      repeats: report.repeats,
      skips: report.skips ?? [],
      strength: weak ? "weak" : report.strength,
    };
  }
}

export function mergeCheck({ findInText, genericRules, parsePrivateRules }) {
  const {
    PR: pr,
    SHA: head,
    GH_REPO: repo,
    RUNNER_TEMP: temp,
    PASS_REASON: reason = "",
    FULCRA_PRIVATE_PATTERNS,
  } = process.env;
  const main = git("rev-parse", "origin/main").trim();
  const ids = { pr, head, main };
  const { body } = JSON.parse(readFileSync(temp + "/pr.json", "utf8"));
  const api = (route, binary = false) => {
    const data = execFileSync("gh", ["api", `repos/${repo}/${route}`], {
      ...options,
      encoding: "buffer",
    });
    return binary ? data : JSON.parse(data);
  };
  const run = latestProof(ids, api);
  const facts = calculateFacts({ base: main, head, git });
  const result = judge({
    ...ids,
    facts,
    body: body ?? "",
    reason,
    run,
    template: readTemplate(main),
  });
  const comment = markdown(result);
  const rules = [...genericRules, ...parsePrivateRules(FULCRA_PRIVATE_PATTERNS)];
  for (const text of [body ?? "", reason, JSON.stringify(facts), comment]) {
    if (findInText(text, rules, "pull request").length)
      throw new Error("Remove machine data before posting.");
  }
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, comment + "\n");
  execFileSync(
    "gh",
    ["api", `repos/${repo}/issues/${pr}/comments`, "--method", "POST", "--input", "-"],
    { ...options, input: JSON.stringify({ body: comment }) },
  );
  if (!result.pass) process.exitCode = 1;
}
