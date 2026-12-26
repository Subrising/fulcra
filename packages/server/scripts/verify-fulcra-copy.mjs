// Run in the copy harness with no network and no file writes. Print counts only.
import { realpath, readdir, readFile, lstat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

let stage = "arguments";
async function main() {
  const [option, copy, server] = process.argv.slice(2);
  if (!["--restored-copy", "--copied-devices"].includes(option) || !copy || !server)
    throw new Error("Missing arguments");
  const home = await realpath(copy);
  const root = path.join(await realpath(server), "dist", "server", "server");
  const load = (file) => import(pathToFileURL(path.join(root, file)).href);
  stage = "modules";
  if (option === "--copied-devices") {
    const { checkCopiedDevices } = await load("websocket/existing-device.js");
    stage = "devices";
    const result = await checkCopiedDevices(home);
    console.log(JSON.stringify(result));
    if (!result.compatible) process.exitCode = 2;
    return;
  }
  const { parseStoredAgentRecord } = await load("agent/agent-storage.js");
  const { verifyCopiedJournal } = await load("agent/timeline/verify-legacy-copy.js");
  const logger = createRequire(path.join(root, "bootstrap.js"))("pino")({ level: "silent" });
  const records = new Map();
  async function read(dir, includeProjects) {
    if (!(await lstat(dir)).isDirectory()) throw new Error("Invalid directory");
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) throw new Error("Unexpected link");
      if (includeProjects && entry.isDirectory()) await read(file, false);
      if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
      const record = parseStoredAgentRecord(JSON.parse(await readFile(file, "utf8")));
      if (records.has(record.id)) throw new Error("Duplicate agent");
      records.set(record.id, record);
    }
  }
  stage = "records";
  await read(path.join(home, "agents"), true);
  stage = "open";
  let verified = 0,
    missing = 0,
    archived = 0;
  for (const [id, record] of records) {
    if (record.archivedAt) {
      archived++;
      continue;
    }
    const proof = await verifyCopiedJournal(home, id, logger);
    console.log(JSON.stringify(proof));
    if (proof.status === "verified") verified++;
    else missing++;
  }
  stage = "archives";
  const opened = await checkArchives({ home, records, load, logger });
  console.log(JSON.stringify({ verified, missing, archived, opened }));
  if (!verified || missing || !opened.worker || !opened.lead) process.exitCode = 2;
}

function archivedRole(record, isArchiveLead) {
  const role = record.labels?.["fulcra.role"];
  if (["planning", "lead", "orchestration"].includes(role)) return "lead";
  if (isArchiveLead(record)) return;
  if (role === "implementation" || role === "worker" || record.labels?.["fulcra.reports-to"])
    return "worker";
}

async function checkArchives({ home, records, load, logger }) {
  const { AgentManager } = await load("agent/agent-manager.js");
  const { AgentTimeline } = await load("agent/timeline/index.js");
  const { loadAgentHistory } = await load("agent/agent-loading.js");
  const { isArchiveLead } = await load("agent/archive-policy.js");
  // Supply only an in-memory timeline and a read-only registry. No provider may start.
  const registry = { get: async (id) => records.get(id) ?? null };
  const timeline = new AgentTimeline();
  const manager = new AgentManager({
    logger,
    registry,
    timeline,
    clients: {},
    archivedJournalDir: path.join(home, "native-timeline-journal"),
  });
  const opened = { lead: false, worker: false };
  try {
    for (const [id, record] of records) {
      if (!record.archivedAt || record.internal) continue;
      const kind = archivedRole(record, isArchiveLead);
      if (!kind || opened[kind] || !(await manager.hasArchivedJournal(id))) continue;
      const source = await loadAgentHistory(id, {
        agentManager: manager,
        agentStorage: registry,
        logger,
        validProviders: [],
      });
      if (source.kind !== "stored") throw new Error("Unexpected live session");
      const page = await manager.fetchTimeline(id, { limit: 30 });
      if (manager.getAgent(id) || (await timeline.describe({ agentId: id })))
        throw new Error("Archive changed");
      opened[kind] = page.rows.length > 0;
      if (opened.worker && opened.lead) break;
    }
  } finally {
    await timeline.close();
  }
  return opened;
}
main().catch(() => {
  console.error("Copy check failed during " + stage + ".");
  process.exitCode = 1;
});
