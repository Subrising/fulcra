import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import pino, { type Logger } from "pino";
import {
  historyLoadBudget,
  interactiveHistoryBudget,
  journalHistoryCache,
  JournalHistoryCache,
  logHistoryLoad,
  readHistoryLines,
  timelineRowCache,
  TimelineRowCache,
  type HistoryLine,
} from "./history-load.js";
import { JournalPages, JOURNAL_PAGE_SIZE } from "./journal-pages.js";
import { TimelineProjection, type ProjectedTimelineRow } from "./timeline-projection.js";
import {
  containsJournalSeq,
  JournalTailWindow,
  mergeSeqRanges,
  readLinesBackward,
} from "./journal-tail.js";
import { AgentTimelineItemPayloadSchema } from "@getpaseo/protocol/messages";
import { InMemoryAgentTimelineStore, submittedToolMessageId } from "./agent-timeline-store.js";
import type { AgentTimelineItem } from "./agent-sdk-types.js";
import type {
  AgentTimelineStore,
  AgentTimelineRow,
  AgentTimelineFetchOptions,
  AgentTimelineFetchResult,
  AgentTimelineIndexSnapshot,
  AgentTimelinePlacement,
} from "./agent-timeline-store-types.js";
import { TimelineIndexBuilder, type TimelineIndexData } from "./timeline-turn-index.js";

// Version 2 marks a journal that has rolled over to more segments. Daemons that predate segments
// parse the header strictly as version 1, so they refuse a rolled journal instead of appending
// reused sequence numbers to its first segment.
const Header = z
  .object({ version: z.union([z.literal(1), z.literal(2)]), agentId: z.string(), epoch: z.uuid() })
  .strict();
const ROLLED_HEADER_VERSION = 2;
const Row = z
  .object({
    seq: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    timestamp: z.string(),
    item: AgentTimelineItemPayloadSchema,
    turnId: z.string().optional(),
    providerMessageId: z.string().optional(),
  })
  .passthrough();
const Record = z.discriminatedUnion("op", [
  z.object({ op: z.literal("append"), rows: z.array(Row).min(1) }).strict(),
  z.object({ op: z.literal("update"), row: Row }).strict(),
]);
// The sidecar is a cache: anything that does not match the journal on disk is rebuilt from it.
const IndexSidecar = z.object({
  version: z.literal(2),
  agentId: z.string(),
  epoch: z.string(),
  cwd: z.string().nullable(),
  segments: z.array(z.object({ size: z.number(), inode: z.number() })),
  projectedCount: z.number().int().nonnegative().optional(),
  index: z.custom<TimelineIndexData>(
    (value) =>
      typeof value === "object" &&
      value !== null &&
      Array.isArray((value as TimelineIndexData).turns) &&
      Array.isArray((value as TimelineIndexData).files) &&
      Array.isArray((value as TimelineIndexData).external),
  ),
});
const Placement = z.object({ cwd: z.string().optional(), provider: z.string().optional() });
// Durable record of a retention in progress. Every listed segment is either still in the live
// directory or already in the staging directory, so recovery can always finish the move.
const RetentionIntent = z.object({
  version: z.literal(1),
  agentId: z.string(),
  transaction: z.string(),
  segments: z.array(z.number().int().nonnegative()),
  placement: Placement,
  retainedAt: z.string(),
});
// A retention that is published but whose delete has not finished (the registry record may still exist).
// While it is present the agent's history is the retained copy: reads resolve to it, and nothing may create
// a new live journal for the agent until the delete finishes (`commitRetention`) or is purged.
const PendingDelete = z.object({
  version: z.literal(1),
  agentId: z.string(),
  transaction: z.string(),
});
export const PENDING_DELETE_MESSAGE =
  "This agent is part way through being deleted. Delete it again to finish, and its history is kept.";
const RetainedMetadata = z.object({
  version: z.literal(1),
  agentId: z.string(),
  transaction: z.string(),
  retainedAt: z.string(),
  placement: Placement,
});
interface Segment {
  number: number;
  size: number;
  inode: number;
}
interface RowLocation {
  segment: number;
  offset: number;
  bytes: number;
  index: number;
}
class TimelineJournalIntegrityError extends Error {}

interface JournalRow {
  order: number;
  row: AgentTimelineRow;
  location: RowLocation;
  cacheBytes: number;
}
// Rows normally have consecutive sequence numbers. A projected seed may
// contain gaps or put later tool updates before earlier rows.
class JournalRows {
  private readonly entries = new JournalPages<JournalRow>();
  private readonly sparse = new Map<number, number>();
  private readonly submissions = new Map<string, Set<number>>();
  private readonly messages = new Map<number, string>();

  submission(id: string): JournalRow | undefined {
    const orders = this.submissions.get(id);
    if (!orders?.size) return undefined;
    let first = Infinity;
    for (const order of orders) first = Math.min(first, order);
    return this.entries.at(first);
  }

  hasSubmission(id: string): boolean {
    return this.submissions.has(id);
  }

  submissionIds(): Set<string> {
    return new Set([...this.submissions.keys(), ...this.messages.values()]);
  }

  private readonly prompts = new Set<number>();
  private readonly prefix = randomUUID();
  private first = 0;

  get size(): number {
    return this.entries.length;
  }

  key(order: number): string {
    return this.prefix + ":" + order;
  }

  get(seq: number): JournalRow | undefined {
    const order = this.sparse.get(seq) ?? seq - this.first;
    if (order < 0 || order >= this.size) return undefined;
    const entry = this.entries.at(order);
    return entry?.row.seq === seq ? entry : undefined;
  }

  set(entry: JournalRow, previous?: JournalRow): void {
    const oldId = previous && submissionId(previous.row.item);
    if (oldId != null) {
      const orders = this.submissions.get(oldId);
      orders?.delete(entry.order);
      if (!orders?.size) this.submissions.delete(oldId);
    }
    const item = entry.row.item;
    const id = submissionId(item);
    if (id) {
      const orders = this.submissions.get(id) ?? new Set<number>();
      orders.add(entry.order);
      this.submissions.set(id, orders);
    }
    if (item.type === "user_message" && item.messageId)
      this.messages.set(entry.order, item.messageId);
    else if (previous) this.messages.delete(entry.order);
    const { row, order } = entry;
    if (!this.size) this.first = row.seq;
    if (row.seq - this.first !== order) this.sparse.set(row.seq, order);
    if (row.item.type === "user_message") this.prompts.add(order);
    else this.prompts.delete(order);
    if (order === this.size) this.entries.push(entry);
    else this.entries.set(order, entry);
  }

  recent(limit: number): JournalRow[] {
    return this.entries.slice(Math.max(0, this.size - limit));
  }

  promptRows(): JournalRow[] {
    return [...this.prompts].sort((a, b) => a - b).map((order) => this.entries.at(order)!);
  }

  *facts(): IterableIterator<AgentTimelineRow> {
    for (const entry of this.entries.values()) yield entry.row;
  }

  values() {
    return this.entries.values();
  }
}

interface Journal {
  owner: FileAgentTimelineStore;
  directory: string;
  epoch: string;
  rows: JournalRows;
  cacheBytes: number;
  memory: InMemoryAgentTimelineStore;
  /** In order; appends go to the last one. */
  segments: Segment[];
  index: TimelineIndexBuilder;
}
const DEFAULT_SEGMENT_MAX_BYTES = 256 * 1024 * 1024;
const INDEX_DIRECTORY = "index";
const RETAINED_DIRECTORY = "retained";
const RETAINED_METADATA = "retained.json";
const INDEX_WRITE_DELAY_MS = 500;
const TAIL_READ_MIN_BYTES = 1024 * 1024;
const TAIL_READ_MAX_BYTES = 8 * 1024 * 1024;
const TAIL_READ_MAX_LIMIT = 1000;
const TAIL_READ_CHUNK_BYTES = 64 * 1024;
const MAX_CACHED_PAGES_PER_JOURNAL = 32;

/**
 * Named points in the rollover and retention sequences. Tests stop a store at each one to model a
 * crash there; production passes no hook.
 */
export type FileAgentTimelineStep =
  | "history-segment-opened"
  | "segment-temp-created"
  | "segment-header-written"
  | "segment-synced"
  | "segment-published"
  | "journal-marked-rolled"
  | "retention-intent-written"
  | `retention-segment-staged-${number}`
  | "retention-index-staged"
  | "retention-metadata-written"
  | "retention-previous-superseded"
  | "retention-published"
  | "retention-pending-recorded";

export interface FileAgentTimelineStoreOptions {
  /** A segment that would grow past this rolls over to `<hash>.<n>.jsonl`. */
  segmentMaxBytes?: number;
  logger?: Logger;
  historyCache?: JournalHistoryCache;
  rowCache?: TimelineRowCache;
  /** Retained history is read, never created. */
  createIfMissing?: boolean;
  /** Journals at least this large serve an unloaded tail fetch from the end of the file. */
  tailReadMinBytes?: number;
  /** Test seam: called after each step; throwing models a crash at that point. */
  onStep?: (step: FileAgentTimelineStep) => void | Promise<void>;
}

function errorCode(error: unknown): unknown {
  return error && typeof error === "object" && "code" in error ? error.code : undefined;
}

/** Absent, or unreachable because a parent is not a directory: nothing can be stored there. */
function isMissing(error: unknown): boolean {
  const code = errorCode(error);
  return code === "ENOENT" || code === "ENOTDIR";
}

async function exists(file: string): Promise<boolean> {
  try {
    await fsp.lstat(file);
    return true;
  } catch (error) {
    if (isMissing(error)) return false;
    throw error;
  }
}

/** Makes renames and creations in a directory durable. Windows cannot open a directory for this. */
async function syncDirectory(directory: string): Promise<void> {
  if (process.platform === "win32") return;
  const handle = await fsp.open(directory, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/** Temp file, fsync, rename, directory fsync: readers see the old file or the whole new one. */
async function writeFileDurably(file: string, content: string): Promise<void> {
  const temporary = `${file}.${randomUUID()}.tmp`;
  const handle = await fsp.open(temporary, "w", 0o600);
  try {
    await handle.writeFile(content);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await fsp.rename(temporary, file);
  await syncDirectory(path.dirname(file));
}

/** One daemon owns a home. Writes commit before the manager publishes a timeline row. */
export class FileAgentTimelineStore implements AgentTimelineStore {
  private readonly journals = new Map<string, Journal>();
  private readonly pins = new Map<string, number>();
  private readonly faults = new Map<string, unknown>();
  private readonly pending = new Map<string, Promise<unknown>>();
  private readonly cwds = new Map<string, string>();
  private readonly indexTimers = new Map<string, NodeJS.Timeout>();
  private readonly retainedStores = new Map<string, FileAgentTimelineStore>();
  /** Agents whose retention state has been checked since the last retention attempt. */
  private readonly reconciled = new Set<string>();
  private readonly segmentMaxBytes: number;
  private readonly logger: Logger;
  private readonly historyCache: JournalHistoryCache;
  private readonly rowCache: TimelineRowCache;
  private readonly createIfMissing: boolean;
  private readonly tailReadMinBytes: number;
  /** Read results by agent and request; each lives in the row cache under `key`. */
  private readonly pages = new Map<string, Map<string, { signature: string; key: object }>>();
  private readonly onStep?: FileAgentTimelineStoreOptions["onStep"];
  constructor(
    private readonly directory: string,
    options?: FileAgentTimelineStoreOptions,
  ) {
    this.historyCache = options?.historyCache ?? journalHistoryCache;
    this.rowCache = options?.rowCache ?? timelineRowCache;
    this.logger = options?.logger ?? pino({ level: "silent" });
    this.segmentMaxBytes = options?.segmentMaxBytes ?? DEFAULT_SEGMENT_MAX_BYTES;
    this.createIfMissing = options?.createIfMissing ?? true;
    this.tailReadMinBytes = options?.tailReadMinBytes ?? TAIL_READ_MIN_BYTES;
    this.onStep = options?.onStep;
  }
  private async step(name: FileAgentTimelineStep): Promise<void> {
    await this.onStep?.(name);
  }
  private hash(id: string): string {
    return createHash("sha256").update(id).digest("hex");
  }
  private segmentName(id: string, number: number): string {
    return number === 0 ? `${this.hash(id)}.jsonl` : `${this.hash(id)}.${number}.jsonl`;
  }
  private file(id: string, number = 0): string {
    return path.join(this.directory, this.segmentName(id, number));
  }
  private indexFile(id: string): string {
    return path.join(this.directory, INDEX_DIRECTORY, `${this.hash(id)}.json`);
  }
  private retainedRoot(): string {
    return path.join(this.directory, RETAINED_DIRECTORY);
  }
  private retainedDirectory(id: string): string {
    return path.join(this.retainedRoot(), this.hash(id));
  }
  private stagingDirectory(id: string): string {
    return `${this.retainedDirectory(id)}.staging`;
  }
  private pendingFile(id: string): string {
    return `${this.retainedDirectory(id)}.pending.json`;
  }
  private async pendingDelete(id: string): Promise<boolean> {
    return (await exists(this.pendingFile(id))) || (await exists(this.intentFile(id)));
  }
  private async recordPending(id: string, transaction: string): Promise<void> {
    const marker: z.infer<typeof PendingDelete> = { version: 1, agentId: id, transaction };
    await writeFileDurably(this.pendingFile(id), JSON.stringify(marker) + "\n");
    await this.step("retention-pending-recorded");
  }
  /** The journal reads use: the live one, or the retained copy while a delete is pending. */
  private async readable(id: string): Promise<Journal> {
    await this.reconcileRetention(id);
    if (!(await this.pendingDelete(id))) return this.load(id);
    const store = await this.openRetainedStore(id);
    if (!store)
      throw new TimelineJournalIntegrityError("Timeline retention lost its retained copy");
    return store.load(id);
  }
  private intentFile(id: string): string {
    return `${this.retainedDirectory(id)}.intent.json`;
  }
  private async listDirectory(directory: string): Promise<string[]> {
    try {
      return await fsp.readdir(directory);
    } catch (error) {
      if (isMissing(error)) return [];
      throw error;
    }
  }
  private async segmentNumbers(id: string): Promise<number[]> {
    const pattern = new RegExp(`^${this.hash(id)}(?:\\.([1-9]\\d*))?\\.jsonl$`);
    return (await this.listDirectory(this.directory))
      .flatMap((name) => {
        const match = pattern.exec(name);
        return match ? [match[1] === undefined ? 0 : Number(match[1])] : [];
      })
      .sort((a, b) => a - b);
  }
  /** Segment files whose publication never finished. They were never visible, so they go. */
  private async removeUnpublishedSegments(id: string): Promise<void> {
    const pattern = new RegExp(`^${this.hash(id)}(?:\\.[1-9]\\d*)?\\.jsonl\\.[0-9a-f-]+\\.tmp$`);
    for (const name of await this.listDirectory(this.directory))
      if (pattern.test(name)) await fsp.rm(path.join(this.directory, name), { force: true });
  }
  private serialize<T>(id: string, operation: () => Promise<T>): Promise<T> {
    const task = (this.pending.get(id) ?? Promise.resolve()).then(operation);
    // Rejections are retained by faults; this barrier also orders explicit deletion.
    const settled = task.then(
      () => undefined,
      () => undefined,
    );
    this.pending.set(id, settled);
    void settled.then(() => {
      if (this.pending.get(id) === settled) this.pending.delete(id);
      this.historyCache.trim();
      return undefined;
    });
    return task;
  }
  /**
   * A segment is written and synced under a temporary name and published by rename, so a crash
   * leaves either no segment or a complete header, never an empty or torn one.
   */
  private async createSegment(
    id: string,
    number: number,
    epoch: string,
    version: number,
  ): Promise<fs.Stats | null> {
    const final = this.file(id, number);
    if (await exists(final)) return null;
    const temporary = `${final}.${randomUUID()}.tmp`;
    const handle = await fsp.open(
      temporary,
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL,
      0o600,
    );
    try {
      await this.step("segment-temp-created");
      await handle.writeFile(JSON.stringify({ version, agentId: id, epoch }) + "\n");
      await this.step("segment-header-written");
      await handle.sync();
      await this.step("segment-synced");
    } finally {
      await handle.close();
    }
    if (await exists(final)) {
      await fsp.rm(temporary, { force: true });
      return null;
    }
    await fsp.rename(temporary, final);
    await this.step("segment-published");
    await syncDirectory(this.directory);
    return fsp.lstat(final);
  }
  private async openSegment(
    id: string,
    number: number,
    directory = this.directory,
  ): Promise<{ handle: fsp.FileHandle; stat: fs.Stats }> {
    const handle = await fsp.open(
      path.join(directory, this.segmentName(id, number)),
      fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK,
    );
    try {
      const stat = await handle.stat();
      if (
        !stat.isFile() ||
        stat.nlink !== 1 ||
        stat.size > Math.max(this.segmentMaxBytes, DEFAULT_SEGMENT_MAX_BYTES)
      )
        throw new TimelineJournalIntegrityError("Invalid timeline journal");
      await this.step("history-segment-opened");
      return { handle, stat };
    } catch (error) {
      await handle.close();
      throw error;
    }
  }
  private remember(id: string, journal: Journal): void {
    this.journals.set(id, journal);
    this.historyCache.set(journal, {
      bytes: journal.cacheBytes,
      busy: () => this.pending.has(id) || this.indexTimers.has(id) || this.pins.has(id),
      evict: () => {
        if (this.journals.get(id) === journal) this.journals.delete(id);
        this.dropRows(journal);
      },
    });
  }
  private forget(id: string): void {
    const journal = this.journals.get(id);
    if (journal) {
      this.historyCache.delete(journal);
      this.dropRows(journal);
    }
    this.journals.delete(id);
    this.dropPages(id);
  }
  private dropRows(journal: Journal): void {
    for (let order = 0; order < journal.rows.size; order++)
      this.rowCache.delete(journal.rows.key(order));
  }
  private async load(id: string, interactive = false): Promise<Journal> {
    if (this.faults.has(id)) throw this.faults.get(id);
    const cached = this.journals.get(id);
    if (cached) {
      this.historyCache.touch(cached);
      return cached;
    }
    // Never mint a new epoch over a pending delete: that is how an empty journal replaced the history.
    await this.reconcileRetention(id);
    if (await this.pendingDelete(id)) throw new Error(PENDING_DELETE_MESSAGE);
    const replayBytes = (
      await Promise.all(
        (
          await this.segmentNumbers(id)
        ).map(async (number) => (await fsp.lstat(this.file(id, number))).size),
      )
    ).reduce((sum, bytes) => sum + bytes, 0);
    const budget =
      interactive || replayBytes <= 1024 * 1024 ? interactiveHistoryBudget : historyLoadBudget;
    const release = await budget.acquire(replayBytes);
    try {
      logHistoryLoad(this.logger, "start", "journal", replayBytes);
      await this.removeUnpublishedSegments(id);
      if (this.createIfMissing) {
        await fsp.mkdir(this.directory, { recursive: true, mode: 0o700 });
        await this.createSegment(id, 0, randomUUID(), 1);
      }
      const numbers = await this.segmentNumbers(id);
      // Before the contiguity check: a set-aside interrupted part way leaves a gap (0, 2, …) that only this
      // restart can finish. It still requires a version-1 segment 0, so a rolled journal's gap stays an error.
      if (numbers[0] === 0 && numbers.length > 1 && (await this.setAsideReseededTail(id, numbers)))
        numbers.splice(1);
      numbers.forEach((number, position) => {
        if (number !== position)
          throw new TimelineJournalIntegrityError("Timeline journal segment missing");
      });
      let journal: Journal | undefined;
      for (const number of numbers) journal = await this.replaySegment(id, number, journal);
      if (!journal) throw new TimelineJournalIntegrityError("Timeline journal segment missing");
      this.remember(id, journal);
      logHistoryLoad(this.logger, "end", "journal", replayBytes);
      return journal;
    } catch (error) {
      logHistoryLoad(this.logger, "error", "journal", replayBytes);
      if (isJournalIntegrityError(error)) this.faults.set(id, error);
      throw error;
    } finally {
      release();
    }
  }
  private async replaySegment(id: string, number: number, journal?: Journal): Promise<Journal> {
    const { handle, stat } = await this.openSegment(id, number);
    try {
      let first = true;
      let trailingWhitespace = false;
      for await (const line of readHistoryLines(handle)) {
        if (first) {
          first = false;
          const header = Header.parse(JSON.parse(line.text));
          if (header.agentId !== id || (journal && header.epoch !== journal.epoch))
            throw new TimelineJournalIntegrityError("Timeline journal identity changed");
          if (!journal) {
            journal = {
              owner: this,
              directory: this.directory,
              epoch: header.epoch,
              rows: new JournalRows(),
              cacheBytes: 4096,
              memory: new InMemoryAgentTimelineStore(true),
              segments: [],
              index: new TimelineIndexBuilder(this.cwds.get(id) ?? null),
            };
            journal.memory.initialize(id, { epoch: header.epoch });
          }
          journal.segments.push({ number, size: stat.size, inode: stat.ino });
        } else {
          if (!line.text.trim()) {
            trailingWhitespace = true;
            continue;
          }
          if (trailingWhitespace)
            throw new TimelineJournalIntegrityError("Invalid timeline journal");
          this.apply(id, journal!, Record.parse(JSON.parse(line.text)), number, line);
        }
      }
      if (first)
        throw new TimelineJournalIntegrityError("Incomplete timeline journal; retain for recovery");
      return journal!;
    } finally {
      await handle.close();
    }
  }
  /**
   * A daemon from before segments that reseeds an agent deletes only `<hash>.jsonl` and writes a fresh version-1
   * segment 0, leaving this store's later segments behind. This store marks segment 0 as version 2 before it ever
   * creates segment 1, so a version-1 segment 0 beside later segments can only mean that reseed. The later
   * segments belong to the replaced history: they are renamed aside (`…orphaned-<time>`, never deleted) so the
   * agent reads the journal the older daemon wrote instead of faulting.
   */
  private async setAsideReseededTail(id: string, numbers: number[]): Promise<boolean> {
    const handle = await fsp.open(
      this.file(id, 0),
      fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
    );
    let firstLine: string;
    try {
      const buffer = Buffer.alloc(4096);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      firstLine = buffer.subarray(0, bytesRead).toString("utf8").split("\n")[0] ?? "";
    } finally {
      await handle.close();
    }
    const header = Header.safeParse(
      (() => {
        try {
          return JSON.parse(firstLine);
        } catch {
          return null;
        }
      })(),
    );
    if (!header.success || header.data.version !== 1 || header.data.agentId !== id) return false;
    const stamp = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    for (const number of numbers.slice(1))
      await fsp.rename(this.file(id, number), `${this.file(id, number)}.orphaned-${stamp}`);
    await syncDirectory(this.directory);
    return true;
  }
  private apply(
    id: string,
    journal: Journal,
    record: z.infer<typeof Record>,
    segment: number,
    line: Pick<HistoryLine, "offset" | "bytes">,
  ): void {
    this.validate(id, journal, record);
    const rows = record.op === "append" ? record.rows : [record.row];
    let rebuildProjection = false;
    for (const [index, source] of rows.entries()) {
      const previous = record.op === "update" ? journal.rows.get(source.seq) : undefined;
      const row = compactJournalRow(source);
      const location = { segment, offset: line.offset, bytes: line.bytes, index };
      const order = previous?.order ?? journal.rows.size;
      const cacheBytes = rowCharge(row, order);
      journal.cacheBytes += cacheBytes - (previous?.cacheBytes ?? 0);
      if (previous) this.rowCache.delete(journal.rows.key(order));
      journal.rows.set({ row, location, order, cacheBytes }, previous);
      if (record.op === "append") {
        if (!rebuildProjection && !("seqStart" in row) && row.seq === journal.memory.getNextSeq(id))
          journal.memory.append(id, row.item, row);
        else rebuildProjection = true;
        journal.index.add(source);
      } else {
        if (!previous || !samePromptSlot(previous.row, row)) rebuildProjection = true;
        if (needsIndexRebuild(previous?.row, row))
          journal.index = TimelineIndexBuilder.fromRows(journal.rows.facts(), journal.index.cwd);
      }
    }
    if (rebuildProjection)
      journal.memory.initialize(id, {
        epoch: journal.epoch,
        rows: [...journal.rows.facts()],
      });
  }
  /** Reads only records that contribute to the requested projected page. */
  private async materialize(
    id: string,
    journal: Journal,
    selected: JournalRow[],
    purpose: "page" | "full" = "page",
  ): Promise<AgentTimelineRow[]> {
    if (selected.length === 0) return [];
    const output = new Map<number, AgentTimelineRow>();
    const missing = selected.filter((entry) => {
      const row = this.rowCache.get(journal.rows.key(entry.order)) as AgentTimelineRow | undefined;
      if (row) output.set(entry.row.seq, row);
      return !row;
    });
    if (missing.length) await this.readRows(id, journal, missing, output, purpose);
    return selected.map((entry) => {
      const row = output.get(entry.row.seq);
      if (!row) throw new TimelineJournalIntegrityError("Timeline journal changed");
      // Pages borrow these rows until cachedRead copies the final result.
      // Full reads go directly to the caller.
      return purpose === "full" ? structuredClone(row) : row;
    });
  }
  private async readRows(
    id: string,
    journal: Journal,
    selected: JournalRow[],
    output: Map<number, AgentTimelineRow>,
    purpose: "page" | "full",
  ): Promise<void> {
    const groups = new Map<string, JournalRow[]>();
    for (const entry of selected) {
      const key = `${entry.location.segment}:${entry.location.offset}`;
      const group = groups.get(key) ?? [];
      group.push(entry);
      groups.set(key, group);
    }
    const records = [...groups.values()].sort(
      (left, right) =>
        left[0]!.location.segment - right[0]!.location.segment ||
        left[0]!.location.offset - right[0]!.location.offset,
    );
    const replayBytes = records.reduce((sum, entries) => sum + entries[0]!.location.bytes, 0);
    const interactivePage = purpose === "page" && replayBytes <= 16 * 1024 * 1024;
    const budget = interactivePage ? interactiveHistoryBudget : historyLoadBudget;
    const release = await budget.acquire(replayBytes);
    const level = replayBytes <= 1024 * 1024 ? "debug" : "info";
    const handles = new Map<number, fsp.FileHandle>();
    try {
      logHistoryLoad(this.logger, "start", "journal", replayBytes, level);
      if (selected.length === journal.rows.size) {
        await this.streamRows(id, journal, groups, output);
      } else {
        await this.readPageRecords(id, journal, records, handles, output);
      }
      logHistoryLoad(this.logger, "end", "journal", replayBytes, level);
      for (const entry of selected) {
        const row = output.get(entry.row.seq);
        if (row)
          this.rowCache.set(
            journal.rows.key(entry.order),
            row,
            2 * Buffer.byteLength(JSON.stringify(row)) + 256,
          );
      }
    } catch (error) {
      if (isJournalIntegrityError(error)) journal.owner.faults.set(id, error);
      logHistoryLoad(this.logger, "error", "journal", replayBytes, level);
      throw error;
    } finally {
      try {
        await Promise.all([...handles.values()].map((handle) => handle.close()));
      } finally {
        release();
      }
    }
  }
  private async checkedHandle(
    id: string,
    journal: Journal,
    number: number,
  ): Promise<fsp.FileHandle> {
    const { handle, stat } = await this.openSegment(id, number, journal.directory);
    const segment = journal.segments[number]!;
    if (stat.ino === segment.inode && stat.size === segment.size) return handle;
    await handle.close();
    throw new TimelineJournalIntegrityError("Timeline journal changed");
  }
  private async streamRows(
    id: string,
    journal: Journal,
    groups: Map<string, JournalRow[]>,
    output: Map<number, AgentTimelineRow>,
  ): Promise<void> {
    for (const segment of journal.segments) {
      const handle = await this.checkedHandle(id, journal, segment.number);
      try {
        for await (const line of readHistoryLines(handle)) {
          const entries = groups.get(`${segment.number}:${line.offset}`);
          if (entries) this.collectRecord(line.text, entries, output);
        }
      } finally {
        await handle.close();
      }
    }
  }
  private async readPageRecords(
    id: string,
    journal: Journal,
    records: JournalRow[][],
    handles: Map<number, fsp.FileHandle>,
    output: Map<number, AgentTimelineRow>,
  ): Promise<void> {
    for (let index = 0; index < records.length; ) {
      const first = records[index]![0]!.location;
      let end = first.offset + first.bytes;
      let next = index + 1;
      while (next < records.length) {
        const location = records[next]![0]!.location;
        if (
          location.segment !== first.segment ||
          location.offset !== end ||
          end + location.bytes - first.offset > 1024 * 1024
        )
          break;
        end += location.bytes;
        next++;
      }
      let handle = handles.get(first.segment);
      if (!handle) {
        handle = await this.checkedHandle(id, journal, first.segment);
        handles.set(first.segment, handle);
      }
      const buffer = await readJournalRange(handle, first.offset, end - first.offset);
      for (; index < next; index++) {
        const entries = records[index]!;
        const location = entries[0]!.location;
        this.collectRecord(
          buffer.toString(
            "utf8",
            location.offset - first.offset,
            location.offset - first.offset + location.bytes,
          ),
          entries,
          output,
        );
      }
    }
  }
  private collectRecord(
    text: string,
    entries: JournalRow[],
    output: Map<number, AgentTimelineRow>,
  ): void {
    const record = Record.parse(JSON.parse(text));
    for (const entry of entries) {
      const row = record.op === "append" ? record.rows[entry.location.index] : record.row;
      if (!row || row.seq !== entry.row.seq)
        throw new TimelineJournalIntegrityError("Timeline journal changed");
      output.set(row.seq, row);
    }
  }
  private rowsForRanges(
    journal: Journal,
    ranges: Array<{ startSeq: number; endSeq: number }>,
  ): JournalRow[] {
    const merged = mergeSeqRanges(ranges);
    const span = merged.reduce((sum, range) => sum + range.endSeq - range.startSeq + 1, 0);
    if (span > journal.rows.size * 2)
      return [...journal.rows.values()].filter(({ row }) => containsJournalSeq(merged, row.seq));
    const selected: JournalRow[] = [];
    for (const range of merged)
      for (let seq = range.startSeq; seq <= range.endSeq; seq++) {
        const entry = journal.rows.get(seq);
        if (entry) selected.push(entry);
      }
    return selected.sort((left, right) => left.order - right.order);
  }
  private async fetchPage(
    id: string,
    journal: Journal,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult> {
    const page = journal.memory.fetch(id, options);
    const ranges = page.rows.flatMap((row) => row.sourceSeqRanges);
    const selected = this.rowsForRanges(journal, ranges);
    const projection = new TimelineProjection();
    for (const row of await this.materialize(id, journal, selected)) projection.append(row);
    return { ...page, rows: projection.getRows() };
  }
  /**
   * Repeat reads of an unchanged journal are served from the row cache. The key is the request
   * and the size, inode and mtime of every segment, so an append, rollover or replacement misses.
   */
  private async cachedRead<T>(id: string, request: string, read: () => Promise<T>): Promise<T> {
    await this.reconcileRetention(id);
    if (this.faults.has(id) || (await this.pendingDelete(id))) return structuredClone(await read());
    const signature = await this.journalSignature(id);
    const known = signature === null ? undefined : this.pages.get(id)?.get(request);
    const cached = known?.signature === signature ? this.rowCache.get(known!.key) : undefined;
    if (cached) return structuredClone(cached as T);
    const result = await read();
    // A fetch that created the journal or faulted leaves nothing to key on.
    if (
      signature === null ||
      this.faults.has(id) ||
      signature !== (await this.journalSignature(id))
    )
      return structuredClone(result);
    this.rememberPage(id, request, signature, result);
    return structuredClone(result);
  }
  private rememberPage(id: string, request: string, signature: string, result: unknown): void {
    const key = {};
    const pages = this.pages.get(id) ?? new Map<string, { signature: string; key: object }>();
    pages.delete(request);
    pages.set(request, { signature, key });
    for (const [oldest, entry] of pages) {
      if (pages.size <= MAX_CACHED_PAGES_PER_JOURNAL) break;
      pages.delete(oldest);
      this.rowCache.delete(entry.key);
    }
    this.pages.set(id, pages);
    this.rowCache.set(key, result, 2 * Buffer.byteLength(JSON.stringify(result)) + 256);
  }
  private async journalSignature(id: string): Promise<string | null> {
    const numbers = await this.segmentNumbers(id);
    if (numbers.length === 0) return null;
    const stats = await Promise.all(numbers.map((number) => fsp.lstat(this.file(id, number))));
    return JSON.stringify(stats.map((stat) => [stat.ino, stat.size, stat.mtimeMs]));
  }
  private dropPages(id: string): void {
    for (const entry of this.pages.get(id)?.values() ?? []) this.rowCache.delete(entry.key);
    this.pages.delete(id);
  }
  /**
   * Serves a tail page, or a page before a cursor, of an unloaded journal from the end of its
   * files, so "limit 20" never replays a large journal. Returns null, and the caller loads the
   * journal, whenever the read cannot prove the page equals the one a full replay gives.
   */
  private async fetchTail(
    id: string,
    options?: AgentTimelineFetchOptions,
    live = false,
  ): Promise<AgentTimelineFetchResult | null> {
    const limit = tailLimit(options);
    if (limit === null || this.journals.has(id) || this.faults.has(id)) return null;
    const numbers = await this.tailSegmentNumbers(id);
    if (!numbers) return null;
    const segments: Array<{ handle: fsp.FileHandle; stat: fs.Stats }> = [];
    let bytesRead = 0;
    try {
      for (const number of numbers) segments.push(await this.openSegment(id, number));
      const reader = (handle: fsp.FileHandle) => (offset: number, bytes: number) => {
        bytesRead += bytes;
        if (bytesRead > TAIL_READ_MAX_BYTES) throw new Error("Tail read too large");
        return readJournalRange(handle, offset, bytes);
      };
      const head = await this.readTailHead(id, segments, reader);
      if (!head) return null;
      // A stale cursor resets to the tail; the full fetch reports that.
      if (options?.cursor && options.cursor.epoch !== head.epoch) return null;
      const window = new JournalTailWindow({
        epoch: head.epoch,
        minSeq: head.minSeq,
        limit,
        direction: options?.direction === "before" ? "before" : "tail",
        beforeSeq: options?.cursor?.seq,
      });
      let result: AgentTimelineFetchResult | null = null;
      for (let number = segments.length - 1; number >= 0 && !result; number--) {
        const { handle, stat } = segments[number]!;
        result = await this.scanTail(id, head.epoch, reader(handle), stat.size, window, live);
      }
      result ??= window.page(true)!;
      logHistoryLoad(
        this.logger,
        "end",
        "journal",
        bytesRead,
        bytesRead <= 1024 * 1024 ? "debug" : "info",
      );
      return result;
    } catch {
      // The full load reports any fault in the journal.
      return null;
    } finally {
      await Promise.all(segments.map(({ handle }) => handle.close()));
    }
  }
  /** Segments of a journal large enough for a tail read, or null. */
  private async tailSegmentNumbers(id: string): Promise<number[] | null> {
    await this.reconcileRetention(id);
    if (await this.pendingDelete(id)) return null;
    const numbers = await this.segmentNumbers(id);
    if (numbers.length === 0 || numbers.some((number, position) => number !== position))
      return null;
    let size = 0;
    for (const number of numbers) size += (await fsp.lstat(this.file(id, number))).size;
    return size < this.tailReadMinBytes ? null : numbers;
  }
  /** The epoch and the first row's seq, which a full replay reports as minSeq. Null when unsure. */
  private async readTailHead(
    id: string,
    segments: Array<{ handle: fsp.FileHandle; stat: fs.Stats }>,
    reader: (handle: fsp.FileHandle) => (offset: number, bytes: number) => Promise<Buffer>,
  ): Promise<{ epoch: string; minSeq: number } | null> {
    const first = segments[0]!;
    const read = reader(first.handle);
    let head = Buffer.alloc(0);
    let headerEnd = -1;
    let recordEnd = -1;
    while (recordEnd === -1 && head.length < Math.min(first.stat.size, 1024 * 1024)) {
      const bytes = Math.min(Math.max(4096, head.length), first.stat.size - head.length);
      head = Buffer.concat([head, await read(head.length, bytes)]);
      headerEnd = head.indexOf(10);
      recordEnd = headerEnd === -1 ? -1 : head.indexOf(10, headerEnd + 1);
    }
    if (recordEnd === -1) return null;
    const header = Header.parse(JSON.parse(head.toString("utf8", 0, headerEnd)));
    // A version-1 first segment beside later ones is a reseed that only a full load repairs.
    if (header.agentId !== id || (segments.length > 1 && header.version !== ROLLED_HEADER_VERSION))
      return null;
    const record = Record.parse(JSON.parse(head.toString("utf8", headerEnd + 1, recordEnd)));
    if (record.op !== "append") return null;
    if (segments.length > 1) {
      const last = segments.at(-1)!;
      const lastHead = await reader(last.handle)(0, Math.min(last.stat.size, 4096));
      const lastHeader = Header.parse(
        JSON.parse(lastHead.toString("utf8", 0, Math.max(0, lastHead.indexOf(10)))),
      );
      if (lastHeader.agentId !== id || lastHeader.epoch !== header.epoch) return null;
    }
    const projection = new TimelineProjection();
    for (const row of record.rows) projection.append(row);
    return { epoch: header.epoch, minSeq: projection.getRows()[0]?.seqStart ?? 0 };
  }
  /** Feeds one segment's records, newest first, until the window proves its page. */
  private async scanTail(
    id: string,
    epoch: string,
    read: (offset: number, bytes: number) => Promise<Buffer>,
    size: number,
    window: JournalTailWindow,
    live: boolean,
  ): Promise<AgentTimelineFetchResult | null> {
    for await (const line of readLinesBackward(read, size, TAIL_READ_CHUNK_BYTES)) {
      if (!line.text.trim()) throw new TimelineJournalIntegrityError("Invalid timeline journal");
      if (line.header) {
        const header = Header.parse(JSON.parse(line.text));
        if (header.agentId !== id || header.epoch !== epoch)
          throw new TimelineJournalIntegrityError("Timeline journal identity changed");
        return null;
      }
      if (!window.add(Record.parse(JSON.parse(line.text))))
        throw new TimelineJournalIntegrityError("Timeline sequence must advance");
      const page = live ? window.liveSuffix() : window.provenPage();
      if (page) return page;
    }
    return null;
  }
  private validate(id: string, journal: Journal, record: z.infer<typeof Record>): void {
    const maximum = journal.memory.getNextSeq(id) - 1;
    if (record.op === "append") {
      const seen = new Set<number>();
      for (const row of record.rows) {
        if (row.seq <= maximum || seen.has(row.seq))
          throw new TimelineJournalIntegrityError("Timeline sequence must advance");
        seen.add(row.seq);
      }
    } else if (!journal.rows.get(record.row.seq))
      throw new TimelineJournalIntegrityError("Timeline update has no original row");
  }
  /**
   * Flips the first segment's header from version 1 to 2 in place (same length, one byte) before
   * any later segment exists, so an older daemon refuses the journal rather than extending it.
   */
  private async markRolled(id: string, segment: Segment): Promise<void> {
    const handle = await fsp.open(this.file(id, 0), fs.constants.O_RDWR | fs.constants.O_NOFOLLOW);
    try {
      const stat = await handle.stat();
      if (stat.ino !== segment.inode || stat.size !== segment.size)
        throw new TimelineJournalIntegrityError("Timeline journal changed");
      const prefix = Buffer.alloc(12);
      await handle.read(prefix, 0, prefix.length, 0);
      if (prefix.toString("utf8") === `{"version":${ROLLED_HEADER_VERSION}`) return;
      if (prefix.toString("utf8") !== '{"version":1')
        throw new TimelineJournalIntegrityError("Unexpected timeline journal header");
      await handle.write(Buffer.from(String(ROLLED_HEADER_VERSION)), 0, 1, 11);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await this.step("journal-marked-rolled");
  }
  private async rotate(id: string, journal: Journal, previous: Segment): Promise<Segment> {
    if (previous.number === 0) await this.markRolled(id, previous);
    const number = previous.number + 1;
    const stat = await this.createSegment(id, number, journal.epoch, ROLLED_HEADER_VERSION);
    if (!stat) throw new TimelineJournalIntegrityError("Timeline journal changed");
    const segment = { number, size: stat.size, inode: stat.ino };
    journal.segments.push(segment);
    return segment;
  }
  private async commit(id: string, value: unknown): Promise<void> {
    const journal = await this.load(id, true),
      record = Record.parse(value);
    this.validate(id, journal, record);
    const bytes = Buffer.from(JSON.stringify(record) + "\n");
    let segment = journal.segments[journal.segments.length - 1]!;
    const headerBytes = Buffer.byteLength(
      JSON.stringify({ version: ROLLED_HEADER_VERSION, agentId: id, epoch: journal.epoch }) + "\n",
    );
    // Refused before any write, so the journal stays usable.
    if (headerBytes + bytes.length > this.segmentMaxBytes)
      throw new TimelineJournalIntegrityError("Timeline record exceeds the segment size limit");
    try {
      if (segment.size + bytes.length > this.segmentMaxBytes)
        segment = await this.rotate(id, journal, segment);
      const fd = await fsp.open(
        this.file(id, segment.number),
        fs.constants.O_WRONLY |
          fs.constants.O_APPEND |
          fs.constants.O_NOFOLLOW |
          fs.constants.O_NONBLOCK,
      );
      try {
        const stat = await fd.stat();
        if (
          !stat.isFile() ||
          stat.nlink !== 1 ||
          stat.ino !== segment.inode ||
          stat.size !== segment.size
        )
          throw new TimelineJournalIntegrityError("Timeline journal changed");
        await fd.writeFile(bytes);
        await fd.sync();
      } finally {
        await fd.close();
      }
      const offset = segment.size;
      segment.size += bytes.length;
      this.apply(id, journal, record, segment.number, { offset, bytes: bytes.length });
      this.remember(id, journal);
      this.dropPages(id);
      this.scheduleIndexWrite(id);
    } catch (error) {
      this.faults.set(id, error);
      throw error;
    }
  }
  private scheduleIndexWrite(id: string): void {
    if (this.indexTimers.has(id)) return;
    const timer = setTimeout(() => {
      this.indexTimers.delete(id);
      void this.flushIndex(id).catch(() => undefined);
    }, INDEX_WRITE_DELAY_MS);
    timer.unref?.();
    this.indexTimers.set(id, timer);
  }
  private clearIndexTimer(id: string): void {
    const timer = this.indexTimers.get(id);
    if (timer) clearTimeout(timer);
    this.indexTimers.delete(id);
  }
  private async writeIndex(id: string): Promise<void> {
    const journal = this.journals.get(id);
    if (!journal) return;
    const sidecar: z.infer<typeof IndexSidecar> = {
      version: 2,
      agentId: id,
      epoch: journal.epoch,
      cwd: journal.index.cwd,
      segments: journal.segments.map(({ size, inode }) => ({ size, inode })),
      projectedCount: journal.memory.count(id),
      index: journal.index.toData(),
    };
    const file = this.indexFile(id),
      temporary = `${file}.${randomUUID()}.tmp`;
    // Not recursive: a store whose directory was removed must not recreate it.
    await fsp.mkdir(path.dirname(file), { mode: 0o700 }).catch((error: unknown) => {
      if (errorCode(error) !== "EEXIST") throw error;
    });
    await fsp.writeFile(temporary, JSON.stringify(sidecar), { mode: 0o600 });
    await fsp.rename(temporary, file);
  }
  private async readIndexSidecar(id: string): Promise<z.infer<typeof IndexSidecar> | null> {
    try {
      const parsed = IndexSidecar.safeParse(
        JSON.parse(await fsp.readFile(this.indexFile(id), "utf8")),
      );
      return parsed.success && parsed.data.agentId === id ? parsed.data : null;
    } catch {
      return null;
    }
  }
  /**
   * The sidecar answers only while every segment still has the size and inode it recorded and it
   * was built for the cwd this store now places paths with.
   */
  private async readCurrentSidecar(
    id: string,
  ): Promise<(AgentTimelineIndexSnapshot & { projectedCount?: number }) | null> {
    const sidecar = await this.readIndexSidecar(id);
    if (!sidecar || sidecar.cwd !== (this.cwds.get(id) ?? null)) return null;
    const numbers = await this.segmentNumbers(id);
    if (numbers.length !== sidecar.segments.length) return null;
    for (const number of numbers) {
      const stat = await fsp.lstat(this.file(id, number)).catch(() => null);
      const recorded = sidecar.segments[number];
      if (!stat || !recorded || stat.size !== recorded.size || stat.ino !== recorded.inode)
        return null;
    }
    return {
      epoch: sidecar.epoch,
      cwd: sidecar.cwd,
      index: sidecar.index,
      projectedCount: sidecar.projectedCount,
    };
  }
  private async hasJournal(id: string): Promise<boolean> {
    return (await this.segmentNumbers(id)).length > 0;
  }
  /**
   * Finishes a retention that an earlier process or attempt started. Runs before any read or
   * write of the agent, so a split between the live and retained directories is never observed.
   */
  private async reconcileRetention(id: string): Promise<void> {
    if (this.reconciled.has(id)) return;
    let text: string;
    try {
      text = await fsp.readFile(this.intentFile(id), "utf8");
    } catch (error) {
      if (!isMissing(error)) throw error;
      this.reconciled.add(id);
      return;
    }
    const intent = RetentionIntent.parse(JSON.parse(text));
    if (intent.agentId !== id)
      throw new TimelineJournalIntegrityError("Timeline retention intent identity changed");
    await this.completeRetention(id, intent);
    this.reconciled.add(id);
  }
  /** Every step is idempotent, so this can resume after a crash at any point. */
  private async completeRetention(
    id: string,
    intent: z.infer<typeof RetentionIntent>,
  ): Promise<void> {
    const staging = this.stagingDirectory(id),
      target = this.retainedDirectory(id);
    // Published already, and only the intent was left behind.
    if (
      !(await exists(staging)) &&
      (await this.readRetainedMetadata(id))?.transaction === intent.transaction
    ) {
      if (!(await exists(this.pendingFile(id)))) await this.recordPending(id, intent.transaction);
      await fsp.rm(this.intentFile(id), { force: true });
      await syncDirectory(this.retainedRoot());
      return;
    }
    await fsp.mkdir(path.join(staging, INDEX_DIRECTORY), { recursive: true, mode: 0o700 });
    for (const number of intent.segments) {
      const staged = path.join(staging, this.segmentName(id, number));
      if (await exists(staged)) continue;
      const live = this.file(id, number);
      if (!(await exists(live)))
        throw new TimelineJournalIntegrityError("Timeline retention lost a journal segment");
      await fsp.rename(live, staged);
      await this.step(`retention-segment-staged-${number}`);
    }
    await syncDirectory(this.directory);
    await fsp
      .rename(this.indexFile(id), path.join(staging, INDEX_DIRECTORY, `${this.hash(id)}.json`))
      .catch((error: unknown) => {
        if (!isMissing(error)) throw error;
      });
    await this.step("retention-index-staged");
    const metadata: z.infer<typeof RetainedMetadata> = {
      version: 1,
      agentId: id,
      transaction: intent.transaction,
      retainedAt: intent.retainedAt,
      placement: intent.placement,
    };
    await writeFileDurably(path.join(staging, RETAINED_METADATA), JSON.stringify(metadata) + "\n");
    await syncDirectory(staging);
    await this.step("retention-metadata-written");
    // An agent id deleted twice keeps both histories; readers use the newest. The previous copy
    // is renamed, never removed, and the new one is published by one directory rename.
    if (await exists(target)) {
      await fsp.rename(target, `${target}.superseded-${Date.now()}-${randomUUID().slice(0, 8)}`);
      await syncDirectory(this.retainedRoot());
      await this.step("retention-previous-superseded");
    }
    await fsp.rename(staging, target);
    await syncDirectory(this.retainedRoot());
    await this.step("retention-published");
    await this.recordPending(id, intent.transaction);
    await fsp.rm(this.intentFile(id), { force: true });
    await syncDirectory(this.retainedRoot());
  }
  private async readRetainedMetadata(id: string): Promise<z.infer<typeof RetainedMetadata> | null> {
    try {
      const text = await fsp.readFile(
        path.join(this.retainedDirectory(id), RETAINED_METADATA),
        "utf8",
      );
      const parsed = RetainedMetadata.safeParse(JSON.parse(text));
      return parsed.success && parsed.data.agentId === id ? parsed.data : null;
    } catch (error) {
      if (isMissing(error) || error instanceof SyntaxError) return null;
      throw error;
    }
  }
  private async retainedStore(id: string): Promise<FileAgentTimelineStore | null> {
    await this.serialize(id, () => this.reconcileRetention(id));
    return this.openRetainedStore(id);
  }
  /** Opens the retained copy without taking this agent's queue; callers have reconciled already. */
  private async openRetainedStore(id: string): Promise<FileAgentTimelineStore | null> {
    const cached = this.retainedStores.get(id);
    if (cached) return cached;
    const store = new FileAgentTimelineStore(this.retainedDirectory(id), {
      segmentMaxBytes: this.segmentMaxBytes,
      createIfMissing: false,
      logger: this.logger,
      historyCache: this.historyCache,
    });
    if (!(await store.hasJournal(id))) return null;
    // Placement comes from durable metadata; the index sidecar is only a cache of it.
    const cwd = (await this.readRetainedMetadata(id))?.placement.cwd;
    if (cwd) await store.setIndexCwd(id, cwd);
    this.retainedStores.set(id, store);
    for (const [previousId, previous] of this.retainedStores) {
      if (this.retainedStores.size <= 64) break;
      if (previous.pending.size || previous.indexTimers.size) continue;
      for (const journalId of previous.journals.keys()) previous.forget(journalId);
      this.retainedStores.delete(previousId);
    }
    return store;
  }
  pinAgent(id: string): () => void {
    this.pins.set(id, (this.pins.get(id) ?? 0) + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const count = this.pins.get(id)! - 1;
      if (count) this.pins.set(id, count);
      else this.pins.delete(id);
      this.historyCache.trim();
    };
  }
  private forgetRetainedStore(id: string): void {
    const store = this.retainedStores.get(id);
    if (store) for (const journalId of store.journals.keys()) store.forget(journalId);
    this.retainedStores.delete(id);
  }
  appendCommitted(
    id: string,
    item: AgentTimelineItem,
    options?: { timestamp?: string; turnId?: string },
  ): Promise<AgentTimelineRow> {
    const input = structuredClone({ item, options });
    return this.serialize(id, async () => {
      const row = {
        seq: (await this.load(id, true)).memory.getNextSeq(id),
        timestamp: input.options?.timestamp ?? new Date().toISOString(),
        item: input.item,
        ...(input.options?.turnId ? { turnId: input.options.turnId } : {}),
      };
      await this.commit(id, { op: "append", rows: [row] });
      return structuredClone(row);
    });
  }
  getLiveTail(id: string) {
    return this.serialize(id, async () => {
      const options = { limit: 128 };
      const suffix = await this.fetchTail(id, options, true);
      if (suffix) return { ...suffix, rows: suffix.rows.slice(-options.limit) };
      const journal = await this.readable(id);
      // Limit source records. A single merged display row can span the entire journal.
      const selected = journal.rows.recent(options.limit);
      const projection = new TimelineProjection(await this.materialize(id, journal, selected));
      const nextSeq = journal.memory.getNextSeq(id);
      return {
        epoch: journal.epoch,
        window: { nextSeq },
        rows: structuredClone(projection.getRows()),
      };
    });
  }

  getProjectedCount(id: string) {
    return this.serialize(id, async () => {
      const cold =
        !this.journals.has(id) && !this.faults.has(id) && !(await this.pendingDelete(id));
      if (cold) {
        const sidecar = await this.readCurrentSidecar(id);
        if (sidecar?.projectedCount !== undefined) return sidecar.projectedCount;
      }
      const journal = await this.readable(id);
      if (cold && journal.owner === this) {
        await this.writeIndex(id).catch((error) =>
          this.logger?.warn({ err: error }, "Could not save the timeline count"),
        );
      }
      return journal.memory.count(id);
    });
  }

  hasLoadedSubmission(id: string, messageId: string): boolean {
    return this.journals.get(id)?.rows.hasSubmission(messageId) ?? false;
  }

  getSubmissionIds(id: string) {
    return this.serialize(id, async () => (await this.readable(id)).rows.submissionIds());
  }

  getSubmission(id: string, messageId: string) {
    return this.serialize(id, async () => {
      const journal = await this.readable(id);
      const entry = journal.rows.submission(messageId);
      if (!entry) return null;
      const [row] = await this.materialize(id, journal, [entry]);
      return structuredClone(row ?? null);
    });
  }

  fetchCommitted(id: string, options?: AgentTimelineFetchOptions) {
    return this.serialize(id, () =>
      this.cachedRead(
        id,
        pageRequestKey(options),
        async () =>
          (await this.fetchTail(id, options)) ??
          this.fetchPage(id, await this.readable(id), options),
      ),
    );
  }
  fetchExistingCommitted(id: string, options?: AgentTimelineFetchOptions) {
    return this.serialize(id, async () => {
      await this.reconcileRetention(id);
      // A failed delete keeps the registry record while its history is retained.
      // Read that copy without creating a new live journal or releasing the write fence.
      if (!(await this.pendingDelete(id)) && !(await this.hasJournal(id))) return null;
      return this.cachedRead(
        id,
        pageRequestKey(options),
        async () =>
          (await this.fetchTail(id, options)) ??
          this.fetchPage(id, await this.readable(id), options),
      );
    });
  }
  getLatestCommittedSeq(id: string) {
    return this.serialize(id, async () => (await this.readable(id)).memory.getNextSeq(id) - 1);
  }
  getCommittedRows(id: string) {
    return this.serialize(id, async () =>
      this.readable(id).then((journal) =>
        this.materialize(id, journal, [...journal.rows.values()], "full"),
      ),
    );
  }
  getCommittedPromptRows(id: string) {
    return this.serialize(id, () =>
      this.cachedRead(id, "prompts", async () => {
        const journal = await this.readable(id);
        const prompts = journal.rows.promptRows();
        return this.materialize(id, journal, prompts);
      }),
    );
  }
  getLastItem(id: string) {
    return this.serialize(id, async () => {
      const journal = await this.readable(id);
      const page = await this.fetchPage(id, journal, { limit: 1 });
      return structuredClone(
        page.rows.find((row) => row.seqEnd === page.window.maxSeq)?.item ?? null,
      );
    });
  }
  getLastAssistantMessage(id: string) {
    return this.serialize(id, async () => {
      const journal = await this.readable(id);
      const ranges = journal.memory.getLastAssistantRanges(id);
      if (!ranges) return null;
      const selected = this.rowsForRanges(journal, ranges);
      const projection = new TimelineProjection();
      for (const row of await this.materialize(id, journal, selected)) projection.append(row);
      const item = projection.getRows().at(-1)?.item;
      return item?.type === "assistant_message" ? item.text : null;
    });
  }
  setAsideJournal(id: string): Promise<void> {
    return this.serialize(id, async () => {
      await this.reconcileRetention(id);
      if (await this.pendingDelete(id)) throw new Error(PENDING_DELETE_MESSAGE);
      this.clearIndexTimer(id);
      const suffix = ".orphaned-" + randomUUID();
      // Keep the first segment until all later segments are safe. Never unlink
      // unreadable history or substitute the live suffix for a backup.
      const numbers = await this.segmentNumbers(id);
      if (!numbers.length)
        throw new TimelineJournalIntegrityError("Timeline journal segment missing");
      try {
        for (const number of numbers.toReversed()) {
          const file = this.file(id, number);
          await fsp.rename(file, file + suffix);
        }
        await syncDirectory(this.directory);
      } catch (error) {
        this.faults.set(id, error);
        throw error;
      }
      this.forget(id);
      this.faults.delete(id);
    });
  }

  /** Removes the live journal and its index. Retained history is untouched; see `purgeAgent`. */
  deleteAgent(id: string): Promise<void> {
    return this.serialize(id, async () => {
      this.clearIndexTimer(id);
      await this.reconcileRetention(id);
      // Highest segment first, so an interrupted delete leaves a readable prefix.
      for (const number of (await this.segmentNumbers(id)).toReversed())
        await fsp.rm(this.file(id, number), { force: true });
      await fsp.rm(this.indexFile(id), { force: true });
      this.forget(id);
      this.faults.delete(id);
    });
  }
  /**
   * Moves the live journal, its index and its placement to `retained/<hash>/` as one recoverable
   * transaction: a durable intent, a staging directory, then a single directory rename. It
   * resolves only once the retained copy is published; a crash part way is finished on the next
   * access or by `recoverInterruptedRetention`.
   */
  retainAgent(id: string, placement?: AgentTimelinePlacement): Promise<void> {
    return this.serialize(id, async () => {
      this.clearIndexTimer(id);
      this.reconciled.delete(id);
      await this.reconcileRetention(id);
      this.reconciled.delete(id);
      if (this.journals.has(id)) await this.writeIndex(id);
      const numbers = await this.segmentNumbers(id);
      // A retry after a delete that retained but did not finish: the retention is already complete.
      if (numbers.length === 0 && (await this.pendingDelete(id))) {
        this.reconciled.add(id);
        return;
      }
      this.forget(id);
      this.faults.delete(id);
      this.forgetRetainedStore(id);
      if (numbers.length > 0) {
        await fsp.mkdir(this.retainedRoot(), { recursive: true, mode: 0o700 });
        await syncDirectory(this.directory);
        const intent: z.infer<typeof RetentionIntent> = {
          version: 1,
          agentId: id,
          transaction: randomUUID(),
          segments: numbers,
          placement: {
            ...(placement?.cwd ? { cwd: placement.cwd } : {}),
            ...(placement?.provider ? { provider: placement.provider } : {}),
          },
          retainedAt: new Date().toISOString(),
        };
        await writeFileDurably(this.intentFile(id), JSON.stringify(intent) + "\n");
        await this.step("retention-intent-written");
        await this.completeRetention(id, intent);
      }
      this.reconciled.add(id);
    });
  }
  /** Marks a retained agent's delete as finished; live history may be created for the id again. */
  commitRetention(id: string): Promise<{ committed: boolean }> {
    return this.serialize(id, async () => {
      await this.reconcileRetention(id);
      const committed = await exists(this.pendingFile(id));
      await fsp.rm(this.pendingFile(id), { force: true });
      if (committed) await syncDirectory(this.retainedRoot());
      return { committed };
    });
  }
  /** Agents with a retention whose delete has not finished, after finishing any interrupted move. */
  async listPendingDeletes(): Promise<string[]> {
    await this.recoverInterruptedRetention();
    const pending: string[] = [];
    for (const name of await this.listDirectory(this.retainedRoot())) {
      if (!name.endsWith(".pending.json")) continue;
      const parsed = PendingDelete.safeParse(
        JSON.parse(await fsp.readFile(path.join(this.retainedRoot(), name), "utf8")),
      );
      if (parsed.success) pending.push(parsed.data.agentId);
    }
    return pending;
  }
  /** Finishes every retention a previous process left part way. Run once at startup. */
  async recoverInterruptedRetention(): Promise<string[]> {
    const recovered: string[] = [];
    for (const name of await this.listDirectory(this.retainedRoot())) {
      if (!name.endsWith(".intent.json")) continue;
      const intent = RetentionIntent.parse(
        JSON.parse(await fsp.readFile(path.join(this.retainedRoot(), name), "utf8")),
      );
      await this.serialize(intent.agentId, () => this.reconcileRetention(intent.agentId));
      recovered.push(intent.agentId);
    }
    return recovered;
  }
  /** Removes live and retained history for an agent. Reports whether anything was there. */
  purgeAgent(id: string): Promise<{ purged: boolean }> {
    return this.serialize(id, async () => {
      this.clearIndexTimer(id);
      await this.reconcileRetention(id);
      const numbers = await this.segmentNumbers(id);
      for (const number of numbers.toReversed())
        await fsp.rm(this.file(id, number), { force: true });
      await fsp.rm(this.indexFile(id), { force: true });
      this.forget(id);
      this.faults.delete(id);
      this.forgetRetainedStore(id);
      await fsp.rm(this.pendingFile(id), { force: true });
      const hash = this.hash(id);
      const retained = (await this.listDirectory(this.retainedRoot())).filter(
        (name) => name === hash || name.startsWith(`${hash}.superseded-`),
      );
      for (const name of retained)
        await fsp.rm(path.join(this.retainedRoot(), name), { recursive: true, force: true });
      return { purged: numbers.length > 0 || retained.length > 0 };
    });
  }
  /** Paths in the index are stored relative to this directory; a change rebuilds the index. */
  setIndexCwd(id: string, cwd: string): Promise<void> {
    return this.serialize(id, async () => {
      if (this.cwds.get(id) === cwd) return;
      this.cwds.set(id, cwd);
      const journal = this.journals.get(id);
      if (journal && journal.index.cwd !== cwd) {
        journal.index = TimelineIndexBuilder.fromRows(journal.rows.facts(), cwd);
        this.scheduleIndexWrite(id);
      }
    });
  }
  /**
   * Serves a loaded journal from memory, an unloaded one from a current sidecar, and otherwise
   * loads it. Returns null when the agent has no journal, without creating one.
   */
  getTimelineIndex(
    id: string,
    options?: { retained?: boolean },
  ): Promise<AgentTimelineIndexSnapshot | null> {
    if (options?.retained)
      return this.retainedStore(id).then((store) => store?.getTimelineIndex(id) ?? null);
    return this.serialize(id, async () => {
      if (this.faults.has(id)) throw this.faults.get(id);
      await this.reconcileRetention(id);
      if (await this.pendingDelete(id)) {
        const store = await this.openRetainedStore(id);
        return store ? store.getTimelineIndex(id) : null;
      }
      const loaded = this.journals.get(id);
      if (loaded)
        return { epoch: loaded.epoch, cwd: loaded.index.cwd, index: loaded.index.toData() };
      const sidecar = await this.readCurrentSidecar(id);
      if (sidecar) return { epoch: sidecar.epoch, cwd: sidecar.cwd, index: sidecar.index };
      if (!(await this.hasJournal(id))) return null;
      const journal = await this.load(id);
      return { epoch: journal.epoch, cwd: journal.index.cwd, index: journal.index.toData() };
    });
  }
  /** Reads retained history for a deleted agent. Null when nothing was retained. */
  async fetchRetained(
    id: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult | null> {
    const store = await this.retainedStore(id);
    return store ? store.fetchCommitted(id, options) : null;
  }
  /** Where a deleted agent ran, as recorded when it was retained. */
  async getRetainedPlacement(id: string): Promise<AgentTimelinePlacement | null> {
    await this.serialize(id, () => this.reconcileRetention(id));
    return (await this.readRetainedMetadata(id))?.placement ?? null;
  }
  /** Writes any pending index sidecar now. Sidecars otherwise follow writes after a short delay. */
  flushIndex(id: string): Promise<void> {
    this.clearIndexTimer(id);
    return this.serialize(id, () => this.writeIndex(id));
  }
  bulkInsert(id: string, rows: readonly AgentTimelineRow[]): Promise<void> {
    const input = structuredClone(rows);
    return this.serialize(id, async () => {
      if (input.length) await this.commit(id, { op: "append", rows: input });
    });
  }
  updateCommittedRow(id: string, row: AgentTimelineRow): Promise<void> {
    const input = structuredClone(row);
    return this.serialize(id, () => this.commit(id, { op: "update", row: input }));
  }
}

function toolReceipt(item: Extract<AgentTimelineItem, { type: "tool_call" }>) {
  const name = item.name === "heartbeat" || item.name === "agent_message" ? item.name : "";
  const submittedMessageId = item.metadata?.submittedMessageId;
  if (typeof submittedMessageId === "string") return { name, metadata: { submittedMessageId } };
  return { name };
}

function submissionId(item: AgentTimelineItem) {
  return item.type === "user_message" ? item.clientMessageId : submittedToolMessageId(item);
}

function rowCharge(row: AgentTimelineRow, order: number): number {
  // Reserve space for up to three open pages once per journal, even
  // when the recent window moves. Implicit prompts can each own a turn.
  const bytes = Buffer.byteLength(JSON.stringify(row)) + (order < 3 * JOURNAL_PAGE_SIZE ? 1024 : 0);
  if (row.item.type === "user_message") return bytes + 1024;
  if (row.item.type === "tool_call") return bytes + 512;
  return bytes + 128;
}

function needsIndexRebuild(previous: AgentTimelineRow | undefined, row: AgentTimelineRow): boolean {
  return (
    previous?.turnId !== row.turnId ||
    previous?.timestamp !== row.timestamp ||
    previous?.item.type !== row.item.type ||
    row.item.type === "tool_call"
  );
}

// A provider acknowledgement replaces a prompt at the same position.
// Page reads get its new id from disk without rebuilding the projection.
function samePromptSlot(previous: AgentTimelineRow, next: AgentTimelineRow): boolean {
  return (
    previous.item.type === "user_message" &&
    next.item.type === "user_message" &&
    previous.timestamp === next.timestamp &&
    previous.turnId === next.turnId &&
    isSingleSource(previous) &&
    isSingleSource(next)
  );
}

function isSingleSource(row: AgentTimelineRow): boolean {
  if (!("seqStart" in row)) return true;
  const projected = row as ProjectedTimelineRow;
  const ranges = projected.sourceSeqRanges;
  return (
    projected.seqStart === row.seq &&
    projected.seqEnd === row.seq &&
    ranges?.length === 1 &&
    ranges[0]?.startSeq === row.seq &&
    ranges[0].endSeq === row.seq
  );
}

/** Payloads stay on disk. These fields alone determine projection grouping and turn/file indexes. */
function compactJournalRow(row: AgentTimelineRow): AgentTimelineRow {
  const item = row.item;
  let compact: AgentTimelineItem;
  switch (item.type) {
    case "assistant_message":
      compact = {
        type: item.type,
        text: "",
        ...(item.messageId !== undefined ? { messageId: item.messageId } : {}),
      };
      break;
    case "reasoning":
      compact = { type: item.type, text: "" };
      break;
    case "user_message":
      compact = {
        type: item.type,
        text: "",
        clientMessageId: item.clientMessageId,
        messageId: item.messageId,
      };
      break;
    case "tool_call": {
      let detail: Extract<AgentTimelineItem, { type: "tool_call" }>["detail"] = {
        type: "unknown",
        input: null,
        output: null,
      };
      switch (item.detail.type) {
        case "shell":
          detail = { type: "shell", command: "" };
          break;
        case "read":
          detail = { type: "read", filePath: item.detail.filePath };
          break;
        case "write":
          detail = { type: "write", filePath: item.detail.filePath };
          break;
        case "edit":
          detail = {
            type: "edit",
            filePath: item.detail.filePath,
            files: item.detail.files?.map(({ path: filePath, kind }) => ({ path: filePath, kind })),
          };
          break;
        case "unknown":
          detail = {
            type: "unknown",
            input: null,
            output: null,
            files: item.detail.files?.map(({ path: filePath, kind }) => ({ path: filePath, kind })),
          };
          break;
      }
      compact = {
        type: item.type,
        callId: item.callId,
        ...toolReceipt(item),
        status: "running",
        error: null,
        detail,
      };
      break;
    }
    case "plugin":
      compact = {
        type: item.type,
        pluginId: item.pluginId,
        id: item.id,
        kind: item.kind,
        version: item.version,
        data: null,
      };
      break;
    case "todo":
      compact = { type: item.type, items: [] };
      break;
    case "error":
      compact = { type: item.type, message: "" };
      break;
    case "notification":
      compact = { type: item.type, level: item.level, message: "" };
      break;
    case "compaction":
      compact = { type: item.type, status: item.status };
      break;
  }
  return { ...row, item: compact };
}

function pageRequestKey(options?: AgentTimelineFetchOptions): string {
  return JSON.stringify([
    options?.direction ?? "tail",
    options?.cursor ?? null,
    options?.limit ?? null,
    options?.turn ?? null,
    options?.wholeTurns ?? false,
  ]);
}
/** The page size of a tail fetch or a fetch before a cursor, or null for any other fetch. */
function tailLimit(options?: AgentTimelineFetchOptions): number | null {
  const limit = options?.limit ?? 0;
  const direction = options?.direction ?? "tail";
  if (
    options?.wholeTurns ||
    options?.turn ||
    direction === "after" ||
    (direction === "tail" && options?.cursor)
  )
    return null;
  return limit >= 1 && limit <= TAIL_READ_MAX_LIMIT ? limit : null;
}
async function readJournalRange(
  handle: fsp.FileHandle,
  offset: number,
  bytes: number,
): Promise<Buffer> {
  const buffer = Buffer.alloc(bytes);
  let position = 0;
  while (position < bytes) {
    const result = await handle.read(buffer, position, bytes - position, offset + position);
    if (result.bytesRead === 0) throw new TimelineJournalIntegrityError("Timeline journal changed");
    position += result.bytesRead;
  }
  return buffer;
}
function isJournalIntegrityError(error: unknown): boolean {
  return (
    error instanceof TimelineJournalIntegrityError ||
    error instanceof SyntaxError ||
    error instanceof z.ZodError
  );
}
