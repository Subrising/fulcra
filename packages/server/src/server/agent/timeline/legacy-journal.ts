import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { z } from "zod";
import { AgentTimelineItemPayloadSchema } from "@getpaseo/protocol/messages";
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
  const invalid = new Error("Cannot import incomplete or inconsistent Fulcra history");
  const root = await statIfPresent(directory);
  if (!root) return null;
  if (!root.isDirectory()) throw invalid;
  const assertStable = async () => {
    for (const suffix of [".pending.json", ".intent.json"]) {
      if (await statIfPresent(path.join(directory, "retained", hash + suffix))) throw invalid;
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
    if (segment.index !== index) throw invalid;
    const file = path.join(directory, segment.name);
    const stat = await lstat(file);
    if (!stat.isFile()) throw invalid;
    verify.push(async () => {
      const next = await lstat(file);
      if (
        !next.isFile() ||
        stat.ino !== next.ino ||
        stat.size !== next.size ||
        stat.mtimeMs !== next.mtimeMs
      )
        throw invalid;
    });
    let first = true;
    const input = createReadStream(file, { encoding: "utf8" });
    try {
      for await (const line of createInterface({ input, crlfDelay: Infinity })) {
        const value: unknown = JSON.parse(line);
        if (first) {
          const meta = header.parse(value);
          // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
          if (
            meta.agentId !== agentId ||
            (epoch && epoch !== meta.epoch) ||
            (files.length > 1 && meta.version !== 2)
          )
            throw invalid;
          epoch = meta.epoch;
          first = false;
          continue;
        }
        // Validate without replacing the original payload. Preserve legacy sender envelopes.
        const record = operation.parse(value);
        if (record.op === "update") {
          // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
          if (!rows.has(record.row.seq)) throw invalid;
          rows.set(record.row.seq, (value as { row: AgentTimelineRow }).row);
        } else {
          // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
          for (const entry of (value as { rows: AgentTimelineRow[] }).rows) {
            // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
            if (entry.seq <= maximum) throw invalid;
            rows.set(entry.seq, entry);
            maximum = entry.seq;
          }
        }
      }
    } catch {
      // A parser exception can contain conversation text.
      throw invalid;
    } finally {
      input.destroy();
    }
    if (first) throw invalid;
  }
  for (const check of verify) await check();
  if (!epoch || (await segments()).length !== files.length) throw invalid;
  await assertStable();
  return { epoch, rows: Array.from(rows.values()) };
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
    async importOpen(records: readonly { id: string; archivedAt?: string | null }[]) {
      let imported = 0;
      if (!(await statIfPresent(directory))) return imported;
      for (const record of records) {
        if (!record.archivedAt && (await importOne(record.id)) === "imported") imported++;
      }
      return imported;
    },
  };
}
