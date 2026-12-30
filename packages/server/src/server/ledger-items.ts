import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

// Fulcra 0.2.17 (FU-101): the open items of the project ledgers (`ledger` command), read-only. A ledger is
// <dir>/<project>/OPEN-ITEMS.md, a table with the columns id | item | kind | owner | status | evidence | source.
// Only IDs, owners, statuses, and kinds are read. Item text is never sent.

export interface LedgerRow {
  project: string;
  id: string;
  owner: string;
  status: string;
  kind?: string;
  /** FU-752: session IDs (full or 8-char short) written anywhere in the row, for example in the item text. */
  sessionRefs?: string[];
}

const SESSION_REF = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b[0-9a-f]{8}\b/gi;

/** Where the ledgers are: FULCRA_LEDGER_DIR, else ~/shared-vault/projects. */
export function defaultLedgerDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.FULCRA_LEDGER_DIR?.trim() || path.join(homedir(), "shared-vault", "projects");
}

const MAX_FILE_BYTES = 16 * 1024 * 1024;

/** The rows of one ledger file that are not DONE or MOVED. */
export function parseOpenRows(project: string, text: string): LedgerRow[] {
  const rows: LedgerRow[] = [];
  for (const line of text.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cells = line
      .slice(1)
      .split("|")
      .map((cell) => cell.trim());
    if (cells.length < 7) continue;
    const [id, , kind, owner, status] = cells;
    if (!id || !/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(id)) continue;
    if (/^(DONE|MOVED)\b/i.test(status ?? "")) continue;
    const sessionRefs = [
      ...new Set((line.match(SESSION_REF) ?? []).map((ref) => ref.toLowerCase())),
    ];
    rows.push({
      project,
      id,
      owner: owner ?? "",
      status: status ?? "",
      kind: kind ?? "",
      sessionRefs,
    });
  }
  return rows;
}

/**
 * Every open row of every project ledger in `dir`. A missing or unreadable ledger gives no rows. The reads are
 * async: the ledger directory can sit on a slow disk, and the daemon main thread must not wait for it (FU-77).
 */
export async function readOpenLedgerRows(
  dir: string,
  strict = false,
  missing?: () => void,
  onLedger?: () => void,
): Promise<LedgerRow[]> {
  const rows: LedgerRow[] = [];
  let projects: string[] = [];
  try {
    projects = await readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") missing?.();
    if (strict && (error as NodeJS.ErrnoException).code !== "ENOENT")
      throw new Error("Cannot list project ledgers", { cause: error });
    return rows;
  }
  for (const project of projects) {
    try {
      const file = path.join(dir, project, "OPEN-ITEMS.md");
      if ((await stat(file)).size > MAX_FILE_BYTES) {
        if (strict)
          throw Object.assign(new Error("Ledger exceeds its size limit"), {
            code: "LEDGER_SIZE_LIMIT",
          });
        continue;
      }
      rows.push(...parseOpenRows(project, await readFile(file, "utf8")));
      onLedger?.();
    } catch (error) {
      if (
        strict &&
        (error as NodeJS.ErrnoException).code !== "ENOENT" &&
        (error as NodeJS.ErrnoException).code !== "ENOTDIR"
      ) {
        const reason =
          (error as NodeJS.ErrnoException).code === "LEDGER_SIZE_LIMIT"
            ? "size limit exceeded"
            : "read failed";
        throw new Error(`Cannot read ledger for project "${project}": ${reason}`, { cause: error });
      }
      /* no ledger here */
    }
  }
  return rows;
}

// FU-423: a session snapshot (fetch_agent) reports archive protection for display. Hundreds of snapshots after a
// restart each listed and read every project ledger again. Snapshots share one read per directory for this long;
// an in-flight read is joined. The archive and restore actions themselves still read fresh.
export const LEDGER_SNAPSHOT_TTL_MS = 2_000;
const sharedLedgerReads = new Map<string, { at: number; rows: Promise<LedgerRow[]> }>();
export function readOpenLedgerRowsShared(
  dir: string,
  strict = false,
  now = Date.now(),
): Promise<LedgerRow[]> {
  const key = `${strict ? "strict" : "lenient"}:${dir}`;
  const hit = sharedLedgerReads.get(key);
  if (hit && now - hit.at >= 0 && now - hit.at < LEDGER_SNAPSHOT_TTL_MS) return hit.rows;
  const rows = readOpenLedgerRows(dir, strict);
  sharedLedgerReads.set(key, { at: now, rows });
  // A failed read is not shared: the next snapshot tries again.
  rows.catch(() => {
    if (sharedLedgerReads.get(key)?.rows === rows) sharedLedgerReads.delete(key);
  });
  return rows;
}

/**
 * Match the lead title, full ID, short ID in brackets, or owner-selected project label.
 */
export function rowsOwnedBy(
  rows: readonly LedgerRow[],
  chat: { id: string; title: string; labels?: Record<string, string> | null },
): LedgerRow[] {
  const short = `(${chat.id.slice(0, 8)})`.toLowerCase();
  const title = chat.title.trim().toLowerCase();
  return rows.filter((row) => {
    const owner = row.owner.toLowerCase();
    return (
      owner === chat.id.toLowerCase() ||
      owner === chat.id.slice(0, 8).toLowerCase() ||
      owner.includes(`(${chat.id.toLowerCase()})`) ||
      owner.includes(short) ||
      (title.length >= 4 && owner === title) ||
      [chat.labels?.["fulcra.project"], chat.labels?.project].some(
        (project) => !!project?.trim() && owner === project.trim().toLowerCase(),
      )
    );
  });
}

/** Transfer must not remove another session's ownership or guess between identical titles. */
export function isSoleLedgerOwner(
  row: LedgerRow,
  chat: { id: string; title: string },
  records: readonly { id: string; title?: string | null; archivedAt?: string | null }[],
): boolean {
  const owner = row.owner.trim().toLowerCase();
  const id = chat.id.toLowerCase();
  if (owner === id) return true;
  if (owner === id.slice(0, 8) || owner.includes("(" + id.slice(0, 8) + ")")) {
    if (
      records.some(
        (other) => other.id !== chat.id && other.id.toLowerCase().startsWith(id.slice(0, 8)),
      )
    )
      return false;
    if (owner === id.slice(0, 8)) return true;
  }
  const ids =
    owner.match(/(?<=\()[a-f0-9]{8}(?=\))|\b[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\b/g) ?? [];
  if (ids.length)
    return (
      ids.length === 1 && [id, id.slice(0, 8)].includes(ids[0]!) && owner.includes(`(${ids[0]})`)
    );
  const title = chat.title.trim().toLowerCase();
  return (
    !!title &&
    owner === title &&
    !records.some(
      (other) =>
        other.id !== chat.id && !other.archivedAt && other.title?.trim().toLowerCase() === title,
    )
  );
}

interface NudgeRowSelection {
  rows: readonly LedgerRow[];
  chat: { id: string; title: string; labels?: Record<string, string> | null };
  skipOwners?: readonly string[];
}

export function rowsEligibleForNudge({
  rows,
  chat,
  skipOwners = [],
}: NudgeRowSelection): LedgerRow[] {
  return rowsOwnedBy(rows, chat).filter(
    (row) => !isNudgeOwnerSkipped(row.owner, skipOwners) && isLedgerRowReady(row),
  );
}

export function isLedgerRowReady(row: Pick<LedgerRow, "status" | "kind">): boolean {
  const status = row.status.trim();
  const kind = row.kind?.trim() ?? "";
  return (
    !/^(DONE|MOVED|DECIDE|STANDING)\b/i.test(status) &&
    !/^(?:(?:OPEN|IN PROGRESS)\b)?[\s:(,–—-]*BLOCKED\b/i.test(status) &&
    !/^(RULE|DECIDE|STANDING)\b/i.test(kind)
  );
}

export function isNudgeOwnerSkipped(owner: string, skipOwners: readonly string[]): boolean {
  const normalizedOwner = owner.trim().toLowerCase();
  return skipOwners.some((entry) => entry.trim().toLowerCase() === normalizedOwner);
}
