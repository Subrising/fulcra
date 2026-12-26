import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { AgentTimelineItemPayloadSchema } from "@getpaseo/protocol/messages";
import { readJsonLines } from "../../../utils/json-lines.js";
import type { AgentTimelineRow } from "../agent-timeline-store-types.js";
import type { AgentTimeline } from "./index.js";

export async function hasLegacyJournal(directory: string, agentId: string) {
  const root = await statIfPresent(directory);
  if (!root) return false;
  if (!root.isDirectory()) throw new Error("Invalid archive directory");
  const hash = createHash("sha256").update(agentId).digest("hex");
  const file = await statIfPresent(path.join(directory, hash + ".jsonl"));
  if (file && !file.isFile()) throw new Error("Invalid archive file");
  return !!file;
}

const header = z
  .object({ version: z.union([z.literal(1), z.literal(2)]), agentId: z.string(), epoch: z.uuid() })
  .strict();
const row = z
  .object({
    seq: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER - 1),
    timestamp: z.string(),
    item: AgentTimelineItemPayloadSchema,
    turnId: z.string().optional(),
    providerMessageId: z.string().optional(),
  })
  .passthrough();
const operation = z.discriminatedUnion("op", [
  z.object({ op: z.literal("append"), rows: z.array(row).min(1) }).strict(),
  z.object({ op: z.literal("update"), row }).strict(),
]);

/** The reason is a fixed text. It never holds a part of the file. */
export class LegacyJournalError extends Error {
  constructor(readonly reason: string) {
    super(
      `The old history of this chat cannot be imported (${reason}). The old file is kept unchanged.`,
    );
  }
}

async function statIfPresent(file: string) {
  try {
    return await lstat(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

// The journal is authoritative. Its sidecars can be stale. Never repair, unlink or rewrite it.
// oxlint-disable-next-line complexity -- one ordered sequence of checks, kept as it runs
export async function readLegacyJournal(directory: string, agentId: string) {
  const hash = createHash("sha256").update(agentId).digest("hex");
  const invalid = (reason: string) => new LegacyJournalError(reason);
  const root = await statIfPresent(directory);
  if (!root) return null;
  if (!root.isDirectory()) throw invalid("the archive is not a folder");
  const assertStable = async () => {
    for (const suffix of [".pending.json", ".intent.json"]) {
      if (await statIfPresent(path.join(directory, "retained", hash + suffix)))
        throw invalid("a write was not finished");
    }
  };
  await assertStable();
  const pattern = new RegExp("^" + hash + "(?:\\.([1-9][0-9]*))?\\.jsonl$");
  const segments = async () =>
    (await readdir(directory))
      .flatMap((name) => {
        const match = pattern.exec(name);
        return match ? [{ name, index: Number(match[1] ?? 0) }] : [];
      })
      .sort((a, b) => a.index - b.index);
  const files = await segments();
  if (!files.length) return null;
  const rows = new Map<number, AgentTimelineRow>();
  const verify: Array<() => Promise<void>> = [];
  let epoch: string | undefined;
  let maximum = 0;
  for (const [index, segment] of files.entries()) {
    if (segment.index !== index) throw invalid("a part of the history is missing");
    const file = path.join(directory, segment.name);
    const stat = await lstat(file);
    if (!stat.isFile()) throw invalid("a part is not a file");
    verify.push(async () => {
      const next = await lstat(file);
      if (
        !next.isFile() ||
        stat.ino !== next.ino ||
        stat.size !== next.size ||
        stat.mtimeMs !== next.mtimeMs
      )
        throw invalid("the file changed while it was read");
    });
    let first = true;
    let lineNumber = 0;
    const input = createReadStream(file, { encoding: "utf8" });
    try {
      for await (const line of readJsonLines(input)) {
        lineNumber += 1;
        const value: unknown = JSON.parse(line);
        if (first) {
          const meta = header.parse(value);
          // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
          if (
            meta.agentId !== agentId ||
            (epoch && epoch !== meta.epoch) ||
            (files.length > 1 && meta.version !== 2)
          )
            throw invalid("the header does not match");
          epoch = meta.epoch;
          first = false;
          continue;
        }
        // Validate without replacing the original payload. Preserve legacy sender envelopes.
        const record = operation.parse(value);
        if (record.op === "update") {
          // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
          if (!rows.has(record.row.seq)) throw invalid("an update names a missing row");
          rows.set(record.row.seq, (value as { row: AgentTimelineRow }).row);
        } else {
          // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
          for (const entry of (value as { rows: AgentTimelineRow[] }).rows) {
            // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
            if (entry.seq <= maximum) throw invalid("the rows are not in order");
            rows.set(entry.seq, entry);
            maximum = entry.seq;
          }
        }
      }
    } catch (error) {
      if (error instanceof LegacyJournalError) throw error;
      // A parser exception can contain conversation text.
      throw invalid(`part ${index + 1}, line ${lineNumber} cannot be read`);
    } finally {
      input.destroy();
    }
    if (first) throw invalid("a part is empty");
  }
  for (const check of verify) await check();
  if (!epoch || (await segments()).length !== files.length)
    throw invalid("the file changed while it was read");
  await assertStable();
  return { epoch, rows: Array.from(rows.values()) };
}

/** A reason for a log line: our own fixed text, or a system code. Never a parser message. */
function failureReason(error: unknown) {
  if (error instanceof LegacyJournalError) return error.reason;
  const { code, name } = error as NodeJS.ErrnoException;
  return code ?? name;
}

export function createLegacyImporter(home: string, timeline: AgentTimeline) {
  const directory = path.join(home, "native-timeline-journal");
  async function importOne(agentId: string) {
    const scope = { agentId };
    if (await timeline.describe(scope)) return "present";
    const seed = await readLegacyJournal(directory, agentId);
    if (!seed) return "missing";
    return (await timeline.importJournal(scope, seed)).kind;
  }
  return {
    /**
     * A history that does not import stays as it is and gets no timeline, so the next start
     * tries it again. It does not stop the other chats.
     */
    async importOpen(
      records: readonly { id: string; archivedAt?: string | null }[],
      onFailure?: (agentId: string, reason: string) => void,
    ) {
      let imported = 0;
      if (!(await statIfPresent(directory))) return imported;
      for (const record of records) {
        if (record.archivedAt) continue;
        try {
          if ((await importOne(record.id)) === "imported") imported++;
        } catch (error) {
          onFailure?.(record.id, failureReason(error));
        }
      }
      return imported;
    },
  };
}
