import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { parseAgentMessage } from "../agent-messages/envelope.js";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import { AgentStorage, parseStoredAgentRecord } from "../agent-storage.js";
import { AgentManager } from "../agent-manager.js";
import { loadAgentHistory } from "../agent-loading.js";
import { verifyCopiedJournal } from "./verify-legacy-copy.js";
import { createStoredAgentTimeline } from "./index.js";
import { openTestTimelineDatabase } from "./testing.js";
import { createLegacyImporter, readLegacyJournal } from "./legacy-journal.js";

const stamp = "2026-12-20T01:00:00.000Z";
const envelope =
  '<paseo-system version="1" kind="agent-message" source-agent-id="lead" message-id="original" source-server-id="other">\nhello &amp; goodbye\n</paseo-system>';
function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "journal-copy-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, "native-timeline-journal");
  mkdirSync(dir);
  const timeline = createStoredAgentTimeline(openTestTimelineDatabase());
  const importer = createLegacyImporter(root, timeline);
  const file = (id: string, suffix = ".jsonl") =>
    path.join(dir, createHash("sha256").update(id).digest("hex") + suffix);
  function seed(id: string) {
    const epoch = randomUUID();
    const header = { version: 2, agentId: id, epoch };
    const user = {
      seq: 1,
      timestamp: stamp,
      item: { type: "user_message", text: envelope, clientMessageId: "receipt" },
    };
    const assistant = {
      seq: 2,
      timestamp: stamp,
      item: { type: "assistant_message", text: "answer" },
    };
    const lines = (...rows: unknown[]) =>
      [header, ...rows].map((v) => JSON.stringify(v)).join("\n") + "\n";
    writeFileSync(file(id), lines({ op: "append", rows: [user, assistant] }));
    writeFileSync(
      file(id, ".1.jsonl"),
      lines(
        { op: "update", row: { ...assistant, item: { ...assistant.item, text: "corrected" } } },
        {
          op: "append",
          rows: [{ seq: 5, timestamp: stamp, item: { type: "user_message", text: "follow up" } }],
        },
      ),
    );
    return epoch;
  }
  return { dir, file, timeline, importer, seed };
}

test("open chats keep sender, message order, updates, gaps, receipts and one later message", async () => {
  const { file, timeline, importer, seed } = fixture();
  const records = [{ id: "open-lead" }, { id: "open-worker" }];
  const epochs = records.map(({ id }) => seed(id));
  const before = records.map(({ id }) => readFileSync(file(id)));
  expect(await importer.importOpen(records)).toBe(2);
  for (const [i, { id: agentId }] of records.entries()) {
    const scope = { agentId };
    const { rows, epoch } = await timeline.fetch(scope, { limit: 0 });
    expect(epoch).toBe(epochs[i]);
    expect(rows.map((r) => [r.seq, r.item.type])).toEqual([
      [1, "user_message"],
      [2, "assistant_message"],
      [5, "user_message"],
    ]);
    expect(rows[0].item).toEqual({
      type: "user_message",
      text: envelope,
      clientMessageId: "receipt",
    });
    expect(rows[1].item).toEqual({ type: "assistant_message", text: "corrected" });
    expect(rows[2].item).toEqual({ type: "user_message", text: "follow up" });
    const first = rows[0].item;
    expect(first.type === "user_message" && parseAgentMessage(first.text)?.source).toMatchObject({
      kind: "agent-message",
      agentId: "lead",
      serverId: "other",
    });
    await timeline.append(scope, [{ item: { type: "assistant_message", text: "new" } }]);
    expect((await timeline.fetch(scope, { limit: 0 })).rows.map((r) => r.seq)).toEqual([
      1, 2, 5, 6,
    ]);
    expect(readFileSync(file(agentId)).equals(before[i])).toBe(true);
  }
  expect(await importer.importOpen(records)).toBe(0);
});

test.each(["archived-lead", "archived-worker"])("read %s without importing it", async (id) => {
  const { dir, file, timeline, importer, seed } = fixture();
  seed(id);
  const files = [file(id), file(id, ".1.jsonl")];
  const before = files.map((name) => readFileSync(name));
  expect(await importer.importOpen([{ id, archivedAt: stamp }])).toBe(0);
  expect((await readLegacyJournal(dir, id))?.rows.length).toBe(3);
  expect(await timeline.describe({ agentId: id })).toBeNull();
  expect(files.every((name, i) => readFileSync(name).equals(before[i]))).toBe(true);
});

test("per-chat proof checks the real importer and appends only in disposable SQLite", async () => {
  const { dir, seed, file, timeline } = fixture();
  const home = path.dirname(dir);
  const logger = createTestLogger();
  for (const id of ["open-worker", "open-lead"]) {
    seed(id);
    const before = readFileSync(file(id));
    const report = await verifyCopiedJournal(home, id, logger);
    expect(report).toMatchObject({
      status: "verified",
      before: 3,
      imported: 3,
      order: true,
      senders: true,
      after: 4,
    });
    expect(JSON.stringify(report)).not.toContain(id);
    expect(readFileSync(file(id))).toEqual(before);
    expect(await timeline.describe({ agentId: id })).toBeNull();
  }
  expect(await verifyCopiedJournal(home, "missing", logger)).toMatchObject({
    status: "no-journal",
  });
});

test.each(["planning", "implementation"])(
  "history loader opens archived %s without a provider or database write",
  async (role) => {
    const { dir, file, timeline, seed } = fixture();
    const id = randomUUID();
    const epoch = seed(id);
    const paths = [file(id), file(id, ".1.jsonl")];
    const before = paths.map((f) => readFileSync(f));
    const logger = createTestLogger();
    const storage = new AgentStorage(path.join(dir, "..", "agents"), logger);
    await storage.upsert(
      parseStoredAgentRecord({
        id,
        provider: "codex",
        cwd: dir,
        createdAt: stamp,
        updatedAt: stamp,
        archivedAt: stamp,
        labels: { "fulcra.role": role },
      }),
    );
    const manager = new AgentManager({
      logger,
      registry: storage,
      timeline,
      clients: {},
      archivedJournalDir: dir,
    });
    const loaded = await loadAgentHistory(id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
      validProviders: [],
    });
    expect(loaded.kind).toBe("stored");
    const page = await manager.fetchTimeline(id, { limit: 1 });
    expect(page.epoch).toBe(epoch);
    expect(page.rows.map((r) => r.seq)).toEqual([5]);
    const prev = await manager.fetchTimeline(id, {
      direction: "before",
      cursor: { epoch, seq: 5 },
      limit: 2,
    });
    expect(prev.rows.map((r) => r.seq)).toEqual([1, 2]);
    expect((await manager.getTimelinePrompts(id)).rows.map((r) => r.seq)).toEqual([1, 5]);
    expect((await manager.getTimelineRows(id))[0]!.item).toMatchObject({ text: envelope });
    expect(manager.getAgent(id)).toBeNull();
    expect(await timeline.describe({ agentId: id })).toBeNull();
    expect((await storage.get(id))?.archivedAt).toBe(stamp);
    expect(paths.every((f, i) => readFileSync(f).equals(before[i]))).toBe(true);
  },
);

test.each(["gap", "bad epoch", "partial", "duplicate", "update", "delete"])(
  "refuse %s before writing SQLite",
  async (fault) => {
    const { dir, file, timeline, importer, seed } = fixture();
    const id = "damaged";
    const epoch = seed(id);
    const last = file(id, ".1.jsonl");
    const source = readFileSync(last, "utf8");
    if (fault === "gap") writeFileSync(file(id, ".3.jsonl"), source);
    if (fault === "bad epoch") writeFileSync(last, source.replace(epoch, randomUUID()));
    if (fault === "partial") writeFileSync(last, source + '{"op":');
    if (fault === "duplicate") writeFileSync(last, source.replace('"seq":5', '"seq":1'));
    if (fault === "update") writeFileSync(last, source.replace('"seq":2', '"seq":9'));
    if (fault === "delete") {
      mkdirSync(path.join(dir, "retained"));
      writeFileSync(path.join(dir, "retained", path.basename(file(id, ".intent.json"))), "{}");
    }
    await expect(importer.importOpen([{ id }])).rejects.toThrow("Cannot import");
    expect(await timeline.describe({ agentId: id })).toBeNull();
  },
);
