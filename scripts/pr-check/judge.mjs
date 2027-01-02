import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { calculateFacts } from "./facts.mjs";
import { helper, isDocument } from "./paths.mjs";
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
  if (
    kind === "documents" &&
    facts.files.some((f) =>
      [f.path, f.oldPath].some((path) => path && (!isDocument(path) || helper(path))),
    )
  )
    stops.push("Use documents only for document changes.");
  if (facts.riskReasons.some((r) => r.reason === "changes its own judge"))
    stops.push("The PR changes its own judge. Give a pass reason of at least 20 characters.");
  if (!valid || (run.kind && run.kind !== kind))
    stops.push("Run PR proof for this kind, head and main.");
  else facts = { ...facts, ...proofFacts(run, kind) };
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

function proofFacts({ strength, repeats, alreadyRed = [], notes = [] }, kind) {
  const proof =
    kind === "documents"
      ? "no test needed"
      : ({ weak: "red, weak", green: "green before and after, never seen red" }[strength] ??
        "passed");
  return { proof, repeats, alreadyRed, notes };
}

// Keep filenames and the pass reason literal in both GitHub renderers.
const literal = (s) =>
  String(s)
    .replace(/[\r\n]/g, " ")
    .replace(/[&<>]/g, (c) => "&#" + c.charCodeAt(0) + ";");
function plainLines({ facts, stops, reason }) {
  const {
    files,
    packages,
    importers,
    risk,
    riskReasons,
    tests,
    proof,
    alreadyRed = [],
    notes = [],
  } = facts;
  const lines = [`Risk: ${risk}`];
  if (stops) lines.push("Stops: " + (stops.length || "none"), ...stops);
  if (proof) lines.push("Proof: " + proof);
  if (typeof facts.repeats === "number")
    lines.push("Repeated runs: " + facts.repeats + " green in a row");
  if (stops) lines.push("Pass reason: " + (reason || "none"));
  lines.push(
    "Packages: " + packages.join(", "),
    "Direct importers: " + (importers.join(", ") || "none"),
  );
  if (alreadyRed.length) lines.push("Already red on main: " + alreadyRed.length);
  for (const { file, name } of alreadyRed) lines.push(file + " — " + name);
  for (const note of notes) lines.push(note);
  for (const r of riskReasons) lines.push(r.path + " — " + r.reason);
  for (const f of files)
    lines.push(
      `${f.status} ${f.oldPath ? f.oldPath + " → " : ""}${f.path} (+${f.added} -${f.removed})`,
    );
  for (const [key, items] of Object.entries(tests))
    for (const item of items) {
      lines.push(testLine(key, item));
    }
  return lines;
}

function testLine(key, item) {
  const label = key === "assertions" ? "Assertions" : "Test " + key;
  const location = (item.path ?? item) + (item.line ? ":" + item.line : "");
  let detail = item.title ? " — " + item.title : "";
  if (item.before !== undefined) detail = ` (${item.before} to ${item.after})`;
  return label + ": " + location + detail;
}

function render(lines, limit) {
  let out = "### Pull request facts\n\n<pre>";
  for (const [i, line] of lines.entries()) {
    const encoded = literal(line).replaceAll("@", "@\u200b");
    if (out.length + encoded.length + 80 >= limit) {
      out +=
        lines.length -
        i +
        (limit === 60000 ? " more lines are in the run summary" : " more lines omitted");
      break;
    }
    out += encoded + "\n";
  }
  return out + "</pre>";
}
export function markdown(result, limit = Infinity) {
  return render(plainLines(result), limit);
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
    if (run?.strength) Object.assign(facts, proofFacts(run, run.kind));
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
function latestProof(ids, api, at) {
  for (let page = 1; ; page++) {
    const { workflow_runs: runs } = api(
      `actions/workflows/pr-proof.yml/runs?head_sha=${ids.main}&event=workflow_dispatch&status=success&per_page=100&page=${page}`,
    );
    const run = runs.filter((r) => checkProofRun(r, ids)).sort((a, b) => b.id - a.id)[0];
    if (!run) {
      if (runs.length < 100) return null;
      continue;
    }
    at("read the proof file");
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
    for (const items of [report.skips, report.alreadyRed]) {
      if (
        items !== undefined &&
        !items.every((item) => typeof item?.file === "string" && typeof item.name === "string")
      )
        throw new Error();
    }
    if (report.notes !== undefined && !report.notes.every((note) => typeof note === "string"))
      throw new Error();
    const weak = report.red?.some((test) => test.strength === "weak");
    return {
      ...run,
      kind: report.kind,
      repeats: report.repeats,
      alreadyRed: report.alreadyRed,
      notes: report.notes,
      skips: report.skips ?? [],
      strength: weak ? "weak" : report.strength,
    };
  }
}

export function mergeCheck({ body, reason, gh, scan, at }) {
  const { PR: pr, SHA: head } = process.env;
  at("read Git");
  const main = git("rev-parse", "origin/main").trim();
  const template = readTemplate(main);
  const ids = { pr, head, main };
  at("calculate the facts");
  const facts = calculateFacts({ base: main, head, git });
  scan(plainLines({ facts }).join("\n"));
  const api = (route, binary = false) => {
    const data = gh(route);
    return binary ? data : JSON.parse(data);
  };
  let run,
    stage = "read the proof run";
  const failures = [];
  try {
    run = latestProof(ids, api, (name) => {
      stage = name;
    });
  } catch {
    failures.push("The judge could not run: " + stage);
  }
  at("check the pull request");
  const result = judge({ ...ids, facts, body, reason, run, template });
  result.stops.unshift(...failures);
  const lines = plainLines(result);
  scan(lines.join("\n"));
  return {
    stopped: result.stops.length > 0,
    comment: render(lines, 60000),
    summary: render(lines, 900000),
  };
}
