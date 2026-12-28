import { spawnSync } from "node:child_process";
import { mkdtemp, open, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir, uptime } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { describe, expect, test } from "vitest";

import {
  acquirePidLock,
  getPidLockInfo,
  isLocked,
  PidLockError,
  refreshPidLock,
  releasePidLock,
  updatePidLock,
} from "./pid-lock.js";

describe("pid-lock ownership", () => {
  test("writes and releases lock for explicit owner pid", async () => {
    const parent = await mkdtemp(join(tmpdir(), "paseo-pid-lock-owner-"));
    const paseoHome = join(parent, "home");
    const ownerPid = process.pid + 10_000;

    try {
      await (
        acquirePidLock as unknown as (
          home: string,
          sockPath: string | null,
          options: { ownerPid: number },
        ) => Promise<void>
      )(paseoHome, null, { ownerPid });

      if (process.platform !== "win32") {
        expect((await stat(paseoHome)).mode & 0o777).toBe(0o700);
      }
      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(ownerPid);
      expect(lock?.listen).toBeNull();
      expect(lock?.heartbeat).toBe(true);

      await (
        updatePidLock as unknown as (
          home: string,
          patch: { listen: string },
          options: { ownerPid: number },
        ) => Promise<void>
      )(paseoHome, { listen: "127.0.0.1:6767" }, { ownerPid });

      const updatedLock = await getPidLockInfo(paseoHome);
      expect(updatedLock?.listen).toBe("127.0.0.1:6767");

      await (
        releasePidLock as unknown as (home: string, options: { ownerPid: number }) => Promise<void>
      )(paseoHome, { ownerPid: ownerPid + 1 });
      const lockAfterWrongOwnerRelease = await getPidLockInfo(paseoHome);
      expect(lockAfterWrongOwnerRelease?.pid).toBe(ownerPid);

      await (
        releasePidLock as unknown as (home: string, options: { ownerPid: number }) => Promise<void>
      )(paseoHome, { ownerPid });
      const lockAfterOwnerRelease = await getPidLockInfo(paseoHome);
      expect(lockAfterOwnerRelease).toBeNull();
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  });

  test("keeps a stale heartbeat lock when the recorded pid is alive without a reachability check", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-stale-heartbeat-"));
    const replacementOwnerPid = process.pid + 10_000;

    try {
      const pidPath = join(paseoHome, "paseo.pid");
      await writeFile(
        pidPath,
        JSON.stringify({
          pid: process.pid,
          startedAt: new Date().toISOString(),
          hostname: "old-host",
          uid: process.getuid?.() ?? 0,
          listen: "127.0.0.1:6767",
          desktopManaged: true,
          heartbeat: true,
        }),
      );
      const staleTime = new Date(Date.now() - 10 * 60_000);
      await utimes(pidPath, staleTime, staleTime);

      await expect(isLocked(paseoHome)).resolves.toMatchObject({ locked: true });
      await expect(
        acquirePidLock(paseoHome, null, { ownerPid: replacementOwnerPid }),
      ).rejects.toThrow("Another Fulcra daemon is already running");

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(process.pid);
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("preserves a stale live desktop heartbeat lock", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-stale-desktop-heartbeat-"));
    const replacementOwnerPid = process.pid + 10_000;

    try {
      const pidPath = join(paseoHome, "paseo.pid");
      await writeFile(
        pidPath,
        JSON.stringify({
          pid: process.pid,
          startedAt: new Date().toISOString(),
          hostname: "old-host",
          uid: process.getuid?.() ?? 0,
          listen: "127.0.0.1:6767",
          desktopManaged: true,
          heartbeat: true,
        }),
      );
      const staleTime = new Date(Date.now() - 10 * 60_000);
      await utimes(pidPath, staleTime, staleTime);

      await expect(
        acquirePidLock(paseoHome, null, { ownerPid: replacementOwnerPid }),
      ).rejects.toThrow("Another Fulcra daemon is already running");

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(process.pid);
      expect(lock?.listen).toBe("127.0.0.1:6767");
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("keeps a stale live lock written by a pre-heartbeat daemon", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-legacy-live-"));
    const pidPath = join(paseoHome, "paseo.pid");

    try {
      await writeFile(
        pidPath,
        JSON.stringify({
          pid: process.pid,
          startedAt: new Date().toISOString(),
          hostname: "old-host",
          uid: process.getuid?.() ?? 0,
          listen: "127.0.0.1:6767",
          desktopManaged: true,
        }),
      );
      const staleTime = new Date(Date.now() - 10 * 60_000);
      await utimes(pidPath, staleTime, staleTime);

      await expect(
        acquirePidLock(paseoHome, null, { ownerPid: process.pid + 10_000 }),
      ).rejects.toThrow("Another Fulcra daemon is already running");

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(process.pid);
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("preserves a stale live legacy desktop lock", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-legacy-desktop-"));
    const replacementOwnerPid = process.pid + 10_000;
    const pidPath = join(paseoHome, "paseo.pid");

    try {
      await writeFile(
        pidPath,
        JSON.stringify({
          pid: process.pid,
          startedAt: new Date().toISOString(),
          hostname: "old-host",
          uid: process.getuid?.() ?? 0,
          listen: "127.0.0.1:6767",
          desktopManaged: true,
        }),
      );
      const staleTime = new Date(Date.now() - 10 * 60_000);
      await utimes(pidPath, staleTime, staleTime);

      await expect(
        acquirePidLock(paseoHome, null, { ownerPid: replacementOwnerPid }),
      ).rejects.toThrow("Another Fulcra daemon is already running");

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(process.pid);
      expect(lock?.heartbeat).toBeUndefined();
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("rejects a heartbeat refresh after another supervisor takes ownership", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-refresh-owner-"));

    try {
      await acquirePidLock(paseoHome, null, { ownerPid: process.pid + 10_000 });

      await expect(refreshPidLock(paseoHome, { ownerPid: process.pid })).rejects.toBeInstanceOf(
        PidLockError,
      );
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("retries a heartbeat refresh while its owner is rewriting the lock", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-refresh-rewrite-"));
    const pidPath = join(paseoHome, "paseo.pid");

    try {
      await acquirePidLock(paseoHome, null, { ownerPid: process.pid });
      const lock = await getPidLockInfo(paseoHome);
      expect(lock).not.toBeNull();

      const rewriteHandle = await open(pidPath, "r+");
      await rewriteHandle.truncate(0);

      const refresh = refreshPidLock(paseoHome, { ownerPid: process.pid });
      await new Promise((resolve) => setTimeout(resolve, 250));
      await rewriteHandle.writeFile(JSON.stringify(lock));
      await rewriteHandle.close();

      await expect(refresh).resolves.toBeUndefined();
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("keeps a fresh lock when the recorded pid is alive", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-fresh-heartbeat-"));

    try {
      await writeFile(
        join(paseoHome, "paseo.pid"),
        JSON.stringify({
          pid: process.pid,
          startedAt: new Date().toISOString(),
          hostname: "current-host",
          uid: process.getuid?.() ?? 0,
          listen: "127.0.0.1:6767",
          desktopManaged: true,
          heartbeat: true,
        }),
      );

      await expect(
        acquirePidLock(paseoHome, null, { ownerPid: process.pid + 10_000 }),
      ).rejects.toThrow("Another Fulcra daemon is already running");

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(process.pid);
      expect(lock?.listen).toBe("127.0.0.1:6767");
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("keeps a live owner visible during a slow lock rewrite", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-rewrite-"));
    const pidPath = join(paseoHome, "paseo.pid");
    try {
      await acquirePidLock(paseoHome, null);
      const record = await readFile(pidPath);
      // An older supervisor can pause between truncation and writing the new record.
      await writeFile(pidPath, "");
      const [lock] = await Promise.all([
        getPidLockInfo(paseoHome),
        delay(1_000).then(() => writeFile(pidPath, record)),
      ]);
      expect(lock).not.toBeNull();
      expect(lock?.pid).toBe(process.pid);
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("keeps the minimum retries when an empty lock is 9.9 seconds old", async () => {
    const home = await mkdtemp(join(tmpdir(), "paseo-pid-lock-retries-"));
    const path = join(home, "paseo.pid");
    try {
      await acquirePidLock(home, null);
      const record = await readFile(path, "utf-8");
      await writeFile(path, "");
      const old = new Date(Date.now() - 9_900);
      await utimes(path, old, old);
      const [lock] = await Promise.all([
        getPidLockInfo(home),
        delay(300).then(() => writeFile(path, record)),
      ]);
      expect(lock).toEqual(JSON.parse(record));
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  test("takes over a half-written update only after the owner has exited", async () => {
    const home = await mkdtemp(join(tmpdir(), "paseo-pid-lock-crash-"));
    const path = join(home, "paseo.pid");
    const old = new Date(Date.now() - 60_000);
    try {
      const child = spawnSync(process.execPath, ["-e", ""]);
      expect(child.status).toBe(0);
      for (const [ownerPid, broken] of [
        [child.pid, false],
        [process.pid, true],
        [child.pid, true],
      ] as const) {
        const owner = { ownerPid };
        await acquirePidLock(home, null, owner);
        await updatePidLock(home, { listen: "a".repeat(1024), serverId: "old" }, owner);
        const mixed = await readFile(path);
        await updatePidLock(
          home,
          broken ? { listen: null, serverId: null } : { listen: "b".repeat(1024), serverId: "new" },
          owner,
        );
        const next = await readFile(path);
        next.copy(mixed, 0, 0, Math.floor(next.length / 2));
        if (broken) {
          expect(() => JSON.parse(mixed.toString())).toThrow(SyntaxError);
        } else {
          expect(JSON.parse(mixed.toString()).listen).toMatch(/^b+a+$/);
        }
        await writeFile(path, mixed);
        await utimes(path, old, old);
        if (ownerPid === process.pid) {
          await expect(acquirePidLock(home, null, { ownerPid: child.pid })).rejects.toThrow(
            PidLockError,
          );
          expect(await readFile(path)).toEqual(mixed);
        } else {
          await acquirePidLock(home, null);
          expect((await getPidLockInfo(home))?.pid).toBe(process.pid);
        }
        await rm(path);
      }
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  test("takes over a broken pre-boot lock even when its PID is in use", async () => {
    const home = await mkdtemp(join(tmpdir(), "paseo-pid-lock-boot-"));
    const path = join(home, "paseo.pid");
    try {
      const content = `{"pid":${process.ppid},"startedAt":`;
      const old = new Date(Date.now() - uptime() * 1000 - 60_000);
      await writeFile(path, content);
      await utimes(path, old, old);
      expect(await getPidLockInfo(home, { waitForOwner: false })).toBeNull();
      expect(await readFile(path, "utf-8")).toBe(content);
      await acquirePidLock(home, null);
      expect((await getPidLockInfo(home))?.pid).toBe(process.pid);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  test("only one concurrent start takes over a broken lock", async () => {
    const home = await mkdtemp(join(tmpdir(), "paseo-pid-lock-race-"));
    const path = join(home, "paseo.pid");
    try {
      const child = spawnSync(process.execPath, ["-e", ""]);
      expect(child.status).toBe(0);
      const old = new Date(Date.now() - 60_000);
      await writeFile(path, `{"pid":${child.pid},"startedAt":`);
      await utimes(path, old, old);
      expect(await getPidLockInfo(home)).toBeNull();
      const owners = [process.pid, process.ppid];
      const starts = await Promise.allSettled(
        owners.map((ownerPid) => acquirePidLock(home, null, { ownerPid })),
      );
      const winners = owners.filter((_, index) => starts[index].status === "fulfilled");
      expect(winners).toHaveLength(1);
      expect((await getPidLockInfo(home))?.pid).toBe(winners[0]);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  test("starts over an empty lock file left by a supervisor killed before writing it", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-empty-"));
    const ownerPid = process.pid + 10_000;

    try {
      await writeFile(join(paseoHome, "paseo.pid"), "");

      await expect(getPidLockInfo(paseoHome)).resolves.toBeNull();
      await acquirePidLock(paseoHome, null, { ownerPid });

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(ownerPid);
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("keeps a lock file whose contents cannot be read as a lock", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-unparseable-"));
    const pidPath = join(paseoHome, "paseo.pid");

    try {
      await writeFile(pidPath, JSON.stringify({ pid: "unknown" }));

      await expect(
        acquirePidLock(paseoHome, null, { ownerPid: process.pid + 10_000 }),
      ).rejects.toThrow("Cannot read daemon state");

      await expect(readFile(pidPath, "utf-8")).resolves.toBe(JSON.stringify({ pid: "unknown" }));
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });
});
