import { readFileSync } from "node:fs";

let needs;
try {
  needs = JSON.parse(process.env.NEEDS);
} catch {
  console.error("NEEDS must contain valid JSON.");
  process.exit(1);
}
if (!needs || typeof needs !== "object" || Array.isArray(needs)) {
  console.error("NEEDS must be an object keyed by job name.");
  process.exit(1);
}

// Read only the workflow's indented job blocks, block list and single-line conditions.
const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
const jobs = new Map();
for (const [, name, body] of workflow.matchAll(/^  ([\w-]+):\n((?:    .*\n)*)/gm)) {
  jobs.set(name, body);
}
const list = jobs.get("ci-passed")?.match(/^    needs:\n((?:      - .*\n)+)/m)?.[1];
if (!list) {
  console.error("Cannot read the ci-passed needs list.");
  process.exit(1);
}

function skipError(name) {
  if (needs.changes?.result !== "success") return "changes did not succeed";
  const condition = jobs.get(name)?.match(/^    if: \$\{\{ !cancelled\(\) && \((.+)\) \}\}$/m)?.[1];
  if (!condition) return "no recognized change filter";

  for (const term of condition.split(" || ")) {
    const key = term.match(/^needs\.changes\.outputs\.([\w-]+) != 'false'$/)?.[1];
    if (!key) return "unrecognized change filter";
    if (needs.changes.outputs?.[key] !== "false") return `changes output ${key} is not "false"`;
  }
}

const names = list
  .trimEnd()
  .split("\n")
  .map((line) => line.slice("      - ".length).trim());
const missing = Object.keys(needs).filter((name) => !names.includes(name));
if (missing.length) {
  console.error(`Jobs missing from the parsed ci-passed needs list: ${missing.join(", ")}`);
  process.exitCode = 1;
}

for (const name of names) {
  const result = needs[name]?.result;
  const status = JSON.stringify(result) ?? "missing result";
  let error;
  if (result === "skipped") error = skipError(name);
  else if (result !== "success") error = "expected success";
  if (error) {
    console.error(`${name}: ${status} — ${error}`);
    process.exitCode = 1;
  } else {
    console.log(`${name}: ${status}`);
  }
}
