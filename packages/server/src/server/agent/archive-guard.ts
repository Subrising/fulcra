import os from "node:os";
import type { WorkActor } from "./work-actions.js";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  defaultLedgerDir,
  readOpenLedgerRows,
  rowsOwnedBy,
  isSoleLedgerOwner,
  type LedgerRow,
} from "../ledger-items.js";
import { ledgerTransaction } from "../ledger-routing/ledger.js";
import { isArchiveLead, reportsToArchiveParent, isArchiveChild } from "./archive-policy.js";
import type { StoredAgentRecord as RecordData } from "./agent-storage.js";

export interface ArchiveOptions {
  actorAgentId?: string;
  confirmed?: boolean;
  transferLedgerOwnership?: boolean;
  // Supplied only by the authenticated tool host, never by the request.
  workActor?: WorkActor;
  rollback?: boolean;
}
export class ArchiveRefusal extends Error {
  constructor(
    readonly reasons: string[],
    readonly confirmationRequired = false,
    restore = false,
  ) {
    super(
      (restore ? "Restore" : "Archive") +
        " refused: " +
        reasons.join(" ") +
        (confirmationRequired ? " Confirm in the app." : ""),
    );
  }
}
export function transferRefusal() {
  return new ArchiveRefusal([
    "Archive transfer requires this worker's current lead.",
    "Use archive_agent with transferLedgerOwnership in the lead's own MCP session, or transfer the rows with ledger set before archiving.",
  ]);
}
export function transferLeadId(options: ArchiveOptions) {
  const actor = options.workActor;
  if (actor?.kind !== "agent" || !actor.id || actor.id !== options.actorAgentId)
    throw transferRefusal();
  return actor.id;
}
interface ArchiveRead {
  closed: boolean;
  started?: number;
  rows?: Promise<LedgerRow[]>;
}
const reads = new AsyncLocalStorage<ArchiveRead>();
export function refreshArchiveRead() {
  const current = reads.getStore();
  if (current) current.rows = undefined;
}
export async function withArchiveRead<T>(run: () => Promise<T>): Promise<T> {
  const current = reads.getStore();
  if (current && !current.closed) return run();
  const scope: ArchiveRead = { closed: false };
  try {
    return await reads.run(scope, run);
  } finally {
    // Async work spawned by a request can outlive its lifecycle lane.
    scope.closed = true;
    scope.rows = undefined;
  }
}
function requestRows(warn: (message: string) => void) {
  const scope = reads.getStore();
  if (!scope || scope.closed) return readArchiveLedger(warn);
  const now = Date.now();
  if (
    !scope.rows ||
    scope.started === undefined ||
    now - scope.started >= 10000 ||
    now < scope.started
  ) {
    scope.started = now;
    scope.rows = readArchiveLedger(warn);
  }
  return scope.rows;
}
let lastFault = "";
export async function readArchiveLedger(warn: (message: string) => void, requireDirectory = false) {
  const root = defaultLedgerDir();
  function fault(message: string) {
    if (message !== lastFault) warn(message);
    lastFault = message;
  }
  try {
    let found = false;
    let missing = false;
    const rows = await readOpenLedgerRows(
      root,
      true,
      () => {
        missing = true;
      },
      () => {
        found = true;
      },
    );
    if (missing || (!found && requireDirectory)) {
      const message =
        (missing ? "Missing ledger directory: " : "No project ledgers in directory: ") + root;
      fault(message);
      if (requireDirectory) throw new ArchiveRefusal([message]);
    } else if (found) lastFault = "";
    return rows;
  } catch (error) {
    if (error instanceof ArchiveRefusal) throw error;
    const message =
      String(error) + " (" + root + "): " + String(error instanceof Error ? error.cause : error);
    fault(message);
    throw new ArchiveRefusal([message]);
  }
}
export function archiveChild(parent: RecordData, child: RecordData) {
  return isArchiveChild(parent, child, process.env.PASEO_DAEMON_SERVER_ID);
}
type ArchiveChat = Pick<RecordData, "id" | "labels" | "title">;
export async function checkWorkspaceChat(record: ArchiveChat, warn: (message: string) => void) {
  const lead = isArchiveLead(record);
  const reasons = lead ? ["This session is a lead or owner."] : [];
  await protectedRows(record, lead, reasons, warn);
  if (reasons.length) throw new ArchiveRefusal(reasons);
}
async function protectedRows(
  record: ArchiveChat,
  lead: boolean,
  reasons: string[],
  warn: (message: string) => void,
) {
  const rows = await requestRows(warn).catch((error) => {
    if (lead && error instanceof ArchiveRefusal)
      throw new ArchiveRefusal([...reasons, ...error.reasons]);
    throw error;
  });
  const owned = rowsOwnedBy(rows, {
    id: record.id,
    title: record.title ?? "",
    labels: lead ? record.labels : undefined,
  });
  for (const row of owned)
    reasons.push(
      `This session owns open ledger item ${row.id} in ${row.project}. Close it: ledger close ${row.project} ${row.id} --evidence <result>. Or transfer it: ledger set ${row.project} ${row.id} --owner <lead>. Open ledger ownership must be transferred before archive.`,
    );
  return owned;
}
// Cancellation and storage writes can outlive the ownership snapshot used for admission.
export async function assertFreshArchiveOwnership(
  record: RecordData,
  warn: (message: string) => void,
  rollback = false,
) {
  if (rollback || record.archivedAt) return;
  const reasons: string[] = [];
  await reads.exit(() => protectedRows(record, isArchiveLead(record), reasons, warn));
  if (reasons.length) throw new ArchiveRefusal(reasons);
}
async function checkArchive(
  record: RecordData,
  records: RecordData[],
  options: ArchiveOptions,
  warn: (message: string) => void,
  pending: () => Promise<string[]>,
  restore = false,
) {
  const lead = isArchiveLead(record);
  const reasons = lead ? ["This session is a lead or owner."] : [];
  const owned = await protectedRows(record, lead, reasons, warn);
  if (restore) {
    if (reasons.length && !options.confirmed) throw new ArchiveRefusal(reasons, true, true);
    return [];
  }
  const force = options.transferLedgerOwnership;
  if (force && lead)
    throw new ArchiveRefusal(["A lead or owner session cannot be force-archived."]);
  const blockers = records.some(
    (child) =>
      !child.archivedAt &&
      reportsToArchiveParent(record, child, process.env.PASEO_DAEMON_SERVER_ID),
  )
    ? ["This session has live workers. Archive the workers first."]
    : [];
  if (lead || force) blockers.push(...(await pending()));
  if (blockers.length || (!force && owned.length))
    throw new ArchiveRefusal([...reasons, ...blockers]);
  if (lead && !options.confirmed) throw new ArchiveRefusal(reasons, true);
  if (force && owned.length) {
    checkTransfer(record, records, options, owned);
    return owned;
  }
  return [];
}

function checkTransfer(
  record: RecordData,
  records: RecordData[],
  options: ArchiveOptions,
  owned: LedgerRow[],
) {
  const leadId = transferLeadId(options);
  const caller = records.find((item) => item.id === leadId);
  if (
    !caller ||
    caller.archivedAt ||
    !isArchiveLead(caller) ||
    !reportsToArchiveParent(caller, record, process.env.PASEO_DAEMON_SERVER_ID)
  )
    throw transferRefusal();
  if (
    owned.some((row) =>
      [row.project, record.labels["fulcra.project"], record.labels.project].some(
        (name) => name?.trim().toLowerCase() === row.owner.toLowerCase(),
      ),
    )
  )
    throw new ArchiveRefusal(["this session owns a whole project's ledger."]);
  if (
    owned.some(
      (row) => !isSoleLedgerOwner(row, { id: record.id, title: record.title ?? "" }, records),
    )
  )
    throw new ArchiveRefusal(["co-owned or ambiguous ledger items cannot transfer automatically."]);
}
async function transferRows(rows: LedgerRow[], lead: RecordData, validate: () => Promise<void>) {
  // ledger-dispatch.py needs fcntl for both ledger locks.
  if (os.platform() === "win32")
    throw new ArchiveRefusal(["Ledger hand-over is not available on Windows."]);
  const moved: string[] = [];
  for (const row of rows) {
    try {
      await validate();
      const result = await ledgerTransaction({
        action: "archive-transfer",
        root: defaultLedgerDir(),
        project: row.project,
        item: row.id,
        expectedOwner: row.owner,
        expectedStatus: row.status,
        owner: `${lead.title?.trim() || "Lead"} (${lead.id.slice(0, 8)})`,
        note: `${new Date().toISOString()} moved from '${row.owner}' at archive`,
      });
      if (!result.ok) throw new Error(result.reason ?? "ledger refused the transfer");
      moved.push(row.project + "/" + row.id);
    } catch (error) {
      throw new ArchiveRefusal([
        `transfer failed for ${row.project}/${row.id}: ${String(error)}. Transferred items: ${moved.join(", ") || "none"}.`,
      ]);
    }
  }
  return moved;
}

export async function preflightArchive(input: {
  id: string;
  options: ArchiveOptions;
  restore: boolean;
  getRecord: (id: string) => Promise<RecordData | undefined>;
  list: () => Promise<RecordData[]>;
  detach: (parent: RecordData, child: RecordData) => boolean;
  pendingMessages: (id: string) => number;
  runningChildren: (id: string) => Promise<boolean>;
  assertAccepted: (id: string) => Promise<void>;
  warn: (message: string) => void;
}) {
  const { id, options, restore } = input;
  // Failed restore and import must put the original archive back.
  if (options.rollback) return [];
  const root = await input.getRecord(id);
  // Already archived chats keep their existing timestamp and delete behavior.
  if (!root || (!restore && root.archivedAt)) return [];
  const records = await input.list();
  const pending = [root];
  const visited = new Set<string>();
  const transfers = await withArchiveRead(async () => {
    let rows: LedgerRow[] = [];
    while (pending.length) {
      const current = pending.pop()!;
      if (visited.has(current.id)) continue;
      visited.add(current.id);
      const request = current.id === id ? options : {};
      const owned = await checkArchive(
        current,
        records,
        request,
        input.warn,
        async () => {
          const reasons: string[] = [];
          const messages = input.pendingMessages(current.id);
          if (messages)
            reasons.push(
              `This session has ${messages} pending messages. Resolve them before archive.`,
            );
          const reports = records.filter(
            (r) =>
              r.finishNotice?.parentId === current.id &&
              ["pending", "sending", "unknown"].includes(r.finishNotice.status),
          ).length;
          if (reports)
            reasons.push(
              `This session has ${reports} unread reports. Read and acknowledge them first.`,
            );
          if (
            current.requiresAttention &&
            (!request.transferLedgerOwnership || current.attentionReason !== "finished")
          )
            reasons.push(
              `This session needs attention (${current.attentionReason ?? "unspecified"}). Read its result or resolve its permission request.`,
            );
          if (await input.runningChildren(current.id))
            reasons.push("This session has running provider subagents. Wait for them to finish.");
          return reasons;
        },
        restore,
      ).catch((error) => {
        if (current.id !== id && error instanceof ArchiveRefusal)
          throw new ArchiveRefusal(
            error.reasons.map((reason) => (current.title || current.id) + ": " + reason),
          );
        throw error;
      });
      if (restore) break;
      if (owned.length) rows = owned;
      await input.assertAccepted(current.id);
      for (const child of records)
        if (archiveChild(current, child) && (child.internal || !input.detach(current, child)))
          pending.push(child);
    }
    return rows;
  });
  if (!transfers.length) return [];
  const leadId = transferLeadId(options);
  const lead = records.find((item) => item.id === leadId)!;
  return transferRows(transfers, lead, async () => {
    const fresh = await input.getRecord(id);
    if (!fresh || fresh.archivedAt) throw new Error("Worker unavailable");
    await checkArchive(fresh, await input.list(), options, input.warn, async () => []);
  });
}
