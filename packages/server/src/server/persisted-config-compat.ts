import { linkSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

// FULCRA(upgrade): a 0.2.48 config.json must start this build, and must still start 0.2.48 on the way back.

/** Keys of 0.2.48 under `daemon` that this build reads from the `fulcra` block. */
export const MOVED_DAEMON_KEYS = [
  "memoryGuard",
  "idleLeadNudgeMinIntervalMinutes",
  "idleLeadNudge",
  "idleLeadNudgeSkipOwners",
  "ledgerDispatchEnabled",
  "projectDispatch",
  "autoResumeOnLimit",
  "autoArchiveClosedAfterHours",
] as const;

/**
 * Keys of 0.2.48 that this build does not have. They stay in the file and do not stop a start. Each
 * other unknown key stops it: a mistyped "auth" block must not start the daemon without its password.
 */
const OLD_KEYS = new Set([
  "daemon.idleSleepMinutes",
  "daemon.idleSleepProviders",
  "daemon.notificationMode",
  "daemon.nativeFinishNotices",
  "daemon.reportUpOnTurnEnd",
  "daemon.receiptRetentionMs",
  "daemon.eventDispatcherEnabled",
  "daemon.explainDailyLimit",
  "daemon.relay.pairingOfferTtlSeconds",
  "daemon.git.backgroundFetch",
  "daemon.git.backgroundFetchIntervalMs",
  "integrations",
  "agents.history",
  "features.voiceMode.turnDetection.pauseMs",
]);

/**
 * 0.2.48 moved "auto resume on limit" out of config.json into its own file. Reads that file in
 * memory as the old place; nothing writes it. A file that cannot be read means "off".
 */
export function readOldLimitResume(value: unknown, paseoHome: string): void {
  if (!isConfigRecord(value)) return;
  let enabled: boolean;
  try {
    const raw = readFileSync(join(paseoHome, "limit-resume", "settings.json"), "utf8");
    enabled = (JSON.parse(raw) as { enabled?: unknown }).enabled === true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    enabled = false;
  }
  value.daemon = { ...(value.daemon as ConfigRecord | undefined), autoResumeOnLimit: enabled };
}

export const CONFIG_BACKUP_SUFFIX = ".before-0222";

type ConfigRecord = Record<string, unknown>;

export function isConfigRecord(value: unknown): value is ConfigRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function recordAt(root: unknown, path: readonly PropertyKey[]): ConfigRecord | undefined {
  let value = root;
  for (const part of path) value = isConfigRecord(value) ? value[String(part)] : undefined;
  return isConfigRecord(value) ? value : undefined;
}

interface Issue {
  code?: string;
  path: PropertyKey[];
  keys?: string[];
}

/**
 * Removes the old 0.2.48 keys from `value` (in memory). Returns their paths. Other faults stay for
 * the schema.
 */
export function dropIgnoredKeys(
  value: unknown,
  check: (input: unknown) => { success: boolean; error?: { issues: Issue[] } },
): string[][] {
  const dropped: string[][] = [];
  for (let pass = 0; pass < 8; pass += 1) {
    const result = check(value);
    if (result.success) break;
    const before = dropped.length;
    for (const issue of result.error?.issues ?? []) {
      if (issue.code !== "unrecognized_keys") continue;
      const parent = recordAt(value, issue.path);
      for (const key of issue.keys ?? []) {
        const path = [...issue.path.map(String), key];
        if (!OLD_KEYS.has(path.join("."))) continue;
        if (!parent || !(key in parent)) continue;
        delete parent[key];
        dropped.push(path);
      }
    }
    if (dropped.length === before) break;
  }
  return dropped;
}

function keepMovedKeys(output: ConfigRecord, disk: ConfigRecord, loaded: unknown): void {
  const oldDaemon = recordAt(disk, ["daemon"]);
  for (const key of MOVED_DAEMON_KEYS) {
    const old = oldDaemon?.[key];
    if (old === undefined) continue;
    const section = recordAt(output, ["fulcra"]);
    // A changed or removed value: the old place must not bring the earlier value back.
    if (!isDeepStrictEqual(section?.[key], recordAt(loaded, ["fulcra"])?.[key])) continue;
    output.daemon = { ...(output.daemon as ConfigRecord | undefined), [key]: old };
    if (recordAt(disk, ["fulcra"])?.[key] === undefined) delete section?.[key];
  }
}

/** A value that came from the old separate file stays there, unless a person changed it. */
function dropReadFromElsewhere(output: ConfigRecord, disk: ConfigRecord, loaded: unknown): void {
  const key = "autoResumeOnLimit";
  if (recordAt(disk, ["daemon"])?.[key] !== undefined) return;
  if (recordAt(disk, ["fulcra"])?.[key] !== undefined) return;
  const section = recordAt(output, ["fulcra"]);
  if (section?.[key] === recordAt(loaded, ["fulcra"])?.[key]) delete section?.[key];
}

/**
 * Puts back what the reader left out or moved in memory, so that a save changes only what the
 * caller changed. `disk` is the file as it is now, `loaded` is what this build reads from it, and
 * `ignored` comes from `dropIgnoredKeys`.
 */
export function keepDiskKeys(
  next: ConfigRecord,
  disk: unknown,
  { loaded, ignored }: { loaded: unknown; ignored: string[][] },
): ConfigRecord {
  if (!isConfigRecord(disk)) return next;
  const output = structuredClone(next);
  for (const path of ignored) {
    const key = path.at(-1)!;
    const source = recordAt(disk, path.slice(0, -1));
    let target = output;
    for (const part of path.slice(0, -1)) {
      target[part] ??= {};
      target = target[part] as ConfigRecord;
    }
    if (source) target[key] = source[key];
  }
  keepMovedKeys(output, disk, loaded);
  dropReadFromElsewhere(output, disk, loaded);
  const section = recordAt(output, ["fulcra"]);
  // The schema fills this default. It is not a choice that a person made.
  if (
    section?.autoArchiveFinishedWorkers === false &&
    recordAt(disk, ["fulcra"])?.autoArchiveFinishedWorkers === undefined
  ) {
    delete section.autoArchiveFinishedWorkers;
  }
  if (disk.fulcra === undefined && section && Object.keys(section).length === 0) {
    delete output.fulcra;
  }
  return output;
}

/** Copies config.json one time, before this build first writes it. An existing copy is kept. */
export function backUpConfigOnce(configPath: string): void {
  // An existing copy needs no write, so a home that cannot be written is not a fault here.
  try {
    readFileSync(`${configPath}${CONFIG_BACKUP_SUFFIX}`);
    return;
  } catch {
    // No copy yet. The link below also keeps a copy that cannot be read.
  }
  let raw: Buffer;
  try {
    raw = readFileSync(configPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  const staging = `${configPath}.${randomUUID()}.tmp`;
  writeFileSync(staging, raw, { mode: 0o600, flag: "wx" });
  try {
    // A link cannot replace a file, so a copy is complete and is never written over.
    linkSync(staging, `${configPath}${CONFIG_BACKUP_SUFFIX}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  } finally {
    unlinkSync(staging);
  }
}
