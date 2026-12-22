// Run in the copy harness with no network and no file writes. Print counts only.
import { realpath, readdir, readFile, lstat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

async function main() {
  const [option, copy, server] = process.argv.slice(2);
  if (option !== "--restored-copy" || !copy || !server) throw new Error("Missing arguments");
  const home = await realpath(copy);
  const root = path.join(await realpath(server), "dist", "server", "server");
  const load = (file) => import(pathToFileURL(path.join(root, file)).href);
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
      records.set(record.id, Boolean(record.archivedAt));
    }
  }
  await read(path.join(home, "agents"), true);
  let verified = 0,
    missing = 0,
    archived = 0;
  for (const [id, isArchived] of records) {
    if (isArchived) {
      archived++;
      continue;
    }
    const proof = await verifyCopiedJournal(home, id, logger);
    console.log(JSON.stringify(proof));
    if (proof.status === "verified") verified++;
    else missing++;
  }
  console.log(JSON.stringify({ verified, missing, archived }));
  if (!verified || missing) process.exitCode = 2;
}
main().catch(() => {
  console.error("Copy check failed. No private data was printed.");
  process.exitCode = 1;
});
