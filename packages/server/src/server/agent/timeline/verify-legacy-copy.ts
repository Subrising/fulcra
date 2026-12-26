import { createHash } from "node:crypto";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Logger } from "pino";
import { openDaemonDatabase } from "../../database/index.js";
import { createStoredAgentTimeline, timelineSchema } from "./index.js";
import { createLegacyImporter, readLegacyJournal } from "./legacy-journal.js";
import type { AgentTimelineRow } from "../agent-timeline-store-types.js";
import { TimelineProjection } from "../timeline-projection.js";

// Run the production importer against disposable SQLite only. Never append to the supplied home.
export async function verifyCopiedJournal(home: string, agentId: string, logger: Logger) {
  const chat = createHash("sha256").update(agentId).digest("hex").slice(0, 12);
  const scope = { agentId };
  const seed = await readLegacyJournal(path.join(home, "native-timeline-journal"), agentId);
  if (!seed) return { chat, status: "no-journal" as const };
  const db = openDaemonDatabase({ path: ":memory:", modules: [timelineSchema], logger });
  const timeline = createStoredAgentTimeline(db);
  const messages = (rows: readonly AgentTimelineRow[]) =>
    rows
      .filter((row) => row.item.type === "user_message" || row.item.type === "assistant_message")
      .map(({ seq, item }) => [seq, JSON.parse(JSON.stringify(item))]);
  try {
    const importer = createLegacyImporter(home, timeline);
    const records = [{ id: agentId }];
    if ((await importer.importOpen(records)) !== 1) throw new Error("Import failed");
    const page = await timeline.fetch(scope, { limit: 0 });
    const expected = messages(new TimelineProjection(seed.rows).getRows());
    const actual = messages(page.rows);
    // Compare entire message items, including local and remote sender envelopes.
    if (seed.epoch !== page.epoch || !isDeepStrictEqual(expected, actual))
      throw new Error("History mismatch");
    await timeline.append(scope, [
      {
        item: { type: "user_message", text: "Copy verification", clientMessageId: "copy-" + chat },
      },
    ]);
    if ((await importer.importOpen(records)) !== 0) throw new Error("Import repeated");
    const after = messages((await timeline.fetch(scope, { limit: 0 })).rows);
    if (
      after.length !== actual.length + 1 ||
      !isDeepStrictEqual(after.slice(0, -1), actual) ||
      after.at(-1)?.[1]?.clientMessageId !== "copy-" + chat
    )
      throw new Error("Append verification failed");
    return {
      chat,
      status: "verified" as const,
      before: expected.length,
      imported: actual.length,
      order: true,
      senders: true,
      after: after.length,
    };
  } finally {
    try {
      await timeline.close();
    } finally {
      db.close();
    }
  }
}
