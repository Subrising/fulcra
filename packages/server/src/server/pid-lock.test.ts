import { mkdtemp, open, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
  test("the lock file is never empty while its owner updates it", async () => {
    const parent = await mkdtemp(join(tmpdir(), "paseo-pid-lock-update-"));
    const paseoHome = join(parent, "home");
    try {
      await acquirePidLock(paseoHome, null, { ownerPid: process.pid });
      const writer = { done: false };
      let empty = 0;
      const reader = (async () => {
        while (!writer.done) {
          if ((await readFile(join(paseoHome, "paseo.pid"), "utf8")) === "") empty += 1;
        }
      })();
      try {
        for (let index = 0; index < 300; index += 1) {
          // A long and a short record in turn, so that a rest of the long one would show.
          await updatePidLock(
            paseoHome,
            index % 2 === 0
              ? { listen: "127.0.0.1:6767", serverId: "srv_é", ownerEndpoint: "/run/owner.sock" }
              : { listen: null, serverId: null },
            { ownerPid: process.pid },
          );
        }
      } finally {
        writer.done = true;
        await reader;
      }
      expect(empty).toBe(0);
      const lock = await getPidLockInfo(paseoHome);
      expect(lock).toMatchObject({ pid: process.pid, listen: null, serverId: null });
      expect(lock?.ownerEndpoint).toBeUndefined();
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  });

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
      expect(lock?.ownerEndpoint).toBeUndefined();
      expect(lock?.heartbeat).toBe(true);

      await updatePidLock(
        paseoHome,
        {
          listen: "127.0.0.1:6767",
          serverId: "srv_test",
          ownerEndpoint: "/run/user/1000/paseo/owner-1234567890abcdef.sock",
        },
        { ownerPid },
      );

      const updatedLock = await getPidLockInfo(paseoHome);
      expect(updatedLock?.listen).toBe("127.0.0.1:6767");
      expect(updatedLock?.ownerEndpoint).toBe("/run/user/1000/paseo/owner-1234567890abcdef.sock");

      // Degraded worker without ownerEndpoint clears the previous ownerEndpoint.
      await updatePidLock(
        paseoHome,
        { listen: "127.0.0.1:6767", serverId: "srv_test" },
        { ownerPid },
      );
      const degradedLock = await getPidLockInfo(paseoHome);
      expect(degradedLock?.listen).toBe("127.0.0.1:6767");
      expect(degradedLock?.ownerEndpoint).toBeUndefined();

      // Worker exit clears both listen and ownerEndpoint.
      await updatePidLock(
        paseoHome,
        { listen: null, serverId: null, ownerEndpoint: undefined },
        { ownerPid },
      );
      const clearedLock = await getPidLockInfo(paseoHome);
      expect(clearedLock?.listen).toBeNull();
      expect(clearedLock?.ownerEndpoint).toBeUndefined();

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
      ).rejects.toThrow("Another Paseo daemon is already running");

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
      ).rejects.toThrow("Another Paseo daemon is already running");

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
      ).rejects.toThrow("Another Paseo daemon is already running");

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
      ).rejects.toThrow("Another Paseo daemon is already running");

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
      ).rejects.toThrow("Another Paseo daemon is already running");

      const lock = await getPidLockInfo(paseoHome);
      expect(lock?.pid).toBe(process.pid);
      expect(lock?.listen).toBe("127.0.0.1:6767");
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test.each(["garbage", "{}"])("rejects a fresh invalid lock %s within 3 seconds", async (text) => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-invalid-"));
    try {
      await writeFile(join(paseoHome, "paseo.pid"), text);
      const start = performance.now();
      await expect(getPidLockInfo(paseoHome)).rejects.toMatchObject({
        code: "DAEMON_STATE_READ_FAILED",
      });
      expect(performance.now() - start).toBeLessThan(3_000);
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  // Supervisors before this version empty the file and then write it. A slow disk makes that gap long.
  test.each([
    ["empty", () => ""],
    ["half", (record: string) => record.slice(0, 20)],
  ])("waits for an older supervisor that left the file %s for a moment", async (_name, part) => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-old-writer-"));
    const pidPath = join(paseoHome, "paseo.pid");

    try {
      await acquirePidLock(paseoHome, "127.0.0.1:6767", { ownerPid: process.pid });
      const record = await readFile(pidPath, "utf8");
      const old = new Date(Date.now() - 60_000);
      await utimes(pidPath, old, old);
      // That supervisor keeps the file open, and Windows can show a new mtime late.
      const handle = await open(pidPath, "r+");
      await handle.truncate(0);
      const text = part(record);
      if (text) await handle.write(text, 0);

      const reading = getPidLockInfo(paseoHome);
      // A second daemon must not take the lock in this gap.
      const taking = acquirePidLock(paseoHome, null, { ownerPid: process.pid + 10_000 });
      const refused = expect(taking).rejects.toThrow("Another Paseo daemon is already running");
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      await handle.write(record, 0);
      await handle.close();

      expect(await reading).toMatchObject({ pid: process.pid, listen: "127.0.0.1:6767" });
      await refused;
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
    }
  });

  test("does not wait for an empty lock file that nobody has written to for a while", async () => {
    const paseoHome = await mkdtemp(join(tmpdir(), "paseo-pid-lock-old-empty-"));
    const pidPath = join(paseoHome, "paseo.pid");

    try {
      await writeFile(pidPath, "");
      const old = new Date(Date.now() - 60_000);
      await utimes(pidPath, old, old);

      const startedAt = performance.now();
      expect(await getPidLockInfo(paseoHome)).toBeNull();
      expect(performance.now() - startedAt).toBeLessThan(5_000);
    } finally {
      await rm(paseoHome, { recursive: true, force: true });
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
