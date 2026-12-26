// FULCRA(pairing): synchronous on purpose. One lock covers the daemon and the CLI, and a claim is one
// read and one write with no await between them.
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { ensurePrivateDirectory, writePrivateFileAtomicSync } from "../private-files.js";

const EMPTY_LOCK_AGE_MS = 10_000;

class PairingLockBusy extends Error {
  constructor() {
    super("Pairing lock busy; retry, or stop the daemon and revoke offline");
  }
}
/** Removes the folder of the lock only when no owner file is in it. */
function removeIfEmpty(lock: string): void {
  try {
    rmdirSync(lock);
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code !== "ENOTEMPTY" && code !== "ENOENT" && code !== "EINVAL") throw error;
  }
}

function hasStopped(ownerFile: string): boolean {
  const match = /^owner-([1-9][0-9]*)-[a-zA-Z0-9-]+$/.exec(ownerFile);
  const pid = Number(match?.[1]);
  if (!Number.isSafeInteger(pid) || pid > 2147483647) return false;
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ESRCH";
  }
}

function recoverDeadOwner(lock: string): boolean {
  try {
    const files = readdirSync(lock);
    // A process that stopped between the folder and its owner file leaves an empty folder. rmdir
    // fails if an owner file appears in between.
    if (files.length === 0) {
      if (Date.now() - statSync(lock).mtimeMs <= EMPTY_LOCK_AGE_MS) return false;
    } else if (!files.every(hasStopped)) {
      return false;
    }
    // Remove the exact unique owner files. A competing recovery cannot delete
    // a later owner's file, and rmdir succeeds only while the directory is empty.
    for (const name of files) unlinkSync(path.join(lock, name));
    rmdirSync(lock);
    return true;
  } catch {
    return false;
  }
}

/**
 * Writes the owner file, then reads the folder. Another process can have removed the still empty
 * folder and made its own. The process that writes second then sees two files, so two never run.
 */
function takeOwnership(lock: string, owner: string): boolean {
  try {
    writeFileSync(owner, "", { flag: "wx", mode: 0o600 });
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === "ENOENT" || code === "EINVAL") return false;
    removeIfEmpty(lock);
    throw error;
  }
  if (readdirSync(lock).length === 1) return true;
  unlinkSync(owner);
  removeIfEmpty(lock);
  return false;
}

export function withPairingLock<T>(home: string, action: () => T): T {
  ensurePrivateDirectory(home);
  const lock = path.join(home, ".pairing.lock");
  try {
    mkdirSync(lock, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    if (!recoverDeadOwner(lock)) throw new PairingLockBusy();
    try {
      mkdirSync(lock, { mode: 0o700 });
    } catch (retryError) {
      if ((retryError as NodeJS.ErrnoException).code === "EEXIST") throw new PairingLockBusy();
      throw retryError;
    }
  }
  const owner = path.join(lock, `owner-${process.pid}-${randomUUID()}`);
  if (!takeOwnership(lock, owner)) throw new PairingLockBusy();
  try {
    return action();
  } finally {
    unlinkSync(owner);
    removeIfEmpty(lock);
  }
}
// Yield between attempts so revocation never blocks the daemon event loop.
export async function withPairingLockRetry<T>(home: string, action: () => T): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return withPairingLock(home, action);
    } catch (error) {
      if (!(error instanceof PairingLockBusy) || attempt >= 50) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
}
export function readStore(home: string, name: string): unknown {
  try {
    return JSON.parse(readFileSync(path.join(home, name), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
const RENAME_TRIES = 10;
export function writeStore(home: string, name: string, value: unknown): void {
  const file = path.join(home, name);
  const data = JSON.stringify(value) + "\n";
  // Windows refuses a rename onto a file while a reader holds it open. Readers close it at once.
  for (let attempt = 1; ; attempt++) {
    try {
      return writePrivateFileAtomicSync(file, data);
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (attempt >= RENAME_TRIES || (code !== "EPERM" && code !== "EACCES" && code !== "EBUSY"))
        throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10 * attempt);
    }
  }
}

// Removals that are not saved yet: one empty file for each device. An empty file needs no free disk
// block, and no lock.
const REMOVALS_DIR = "paired-removals";

export function markRemoval(home: string, deviceId: string): void {
  const dir = path.join(home, REMOVALS_DIR);
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(path.join(dir, deviceId), "", { mode: 0o600 });
  } catch {
    // The daemon refuses the device in memory. The write of the removal reports the fault.
  }
}

export function clearRemovalMark(home: string, deviceId: string): void {
  try {
    unlinkSync(path.join(home, REMOVALS_DIR, deviceId));
  } catch {
    // A mark that stays only keeps a removed device refused.
  }
}

export function readRemovalMarks(home: string): string[] {
  try {
    return readdirSync(path.join(home, REMOVALS_DIR));
  } catch {
    return [];
  }
}
