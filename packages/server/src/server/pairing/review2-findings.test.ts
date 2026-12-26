import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type * as NodeFs from "node:fs";
import path from "node:path";
import { pino } from "pino";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { removeOldDefaultOrigin } from "../persisted-config.js";
import { admitCredential, listPairedCredentials, mintPairingClaim } from "./claim-store.js";
import { withPairingLock } from "./file-store.js";
import {
  listPairedDevices,
  noteExistingDevicesSetting,
  revokePairedDevice,
  startPairingSweep,
} from "./paired-devices.js";

// FULCRA(pairing): one test for each point of the second security review of 26 Dec 2026.

/** Runs once, just before this process writes its owner file into the lock. */
const beforeOwnerWrite = vi.hoisted(() => ({ run: null as null | ((lock: string) => void) }));
/** A file name whose write fails at the rename, as on a full disk. */
const failingWrite = vi.hoisted(() => ({ name: null as null | string }));
/** How many renames fail as on Windows while a reader holds the file open. */
const busyRenames = vi.hoisted(() => ({ left: 0 }));
vi.mock("node:fs", async (importOriginal) => {
  const fs = await importOriginal<typeof NodeFs>();
  const writeOwner: typeof fs.writeFileSync = (file, data, options) => {
    const run = beforeOwnerWrite.run;
    if (run && String(file).includes(".pairing.lock")) {
      beforeOwnerWrite.run = null;
      run(path.dirname(String(file)));
    }
    fs.writeFileSync(file, data, options);
  };
  const rename: typeof fs.renameSync = (from, to) => {
    if (failingWrite.name && String(to).endsWith(failingWrite.name)) throw new Error("ENOSPC");
    if (busyRenames.left > 0) {
      busyRenames.left -= 1;
      throw Object.assign(new Error("EPERM"), { code: "EPERM" });
    }
    fs.renameSync(from, to);
  };
  return { ...fs, default: fs, writeFileSync: writeOwner, renameSync: rename };
});

const A = "a".repeat(43);
const B = "b".repeat(43);
const tempHome = () => createTempDirSync("pairing-review2-");
const claimOf = ({ id, secret }: { id: string; secret: string }) => ({ id, secret });
const admit = (home: string, credential: string, claim?: { id: string; secret: string }) =>
  admitCredential(home, { credential, claim, name: "made-up device" });
const pairDevice = async (home: string, credential: string) =>
  (await admit(home, credential, claimOf(mintPairingClaim(home))))!.deviceId;
const lockOf = (home: string) => path.join(home, ".pairing.lock");

/** A lock that a live process holds: no write of the device files is possible. */
function holdLock(home: string) {
  mkdirSync(lockOf(home));
  writeFileSync(path.join(lockOf(home), `owner-${process.pid}-held`), "");
}
const releaseHeldLock = (home: string) => removeTempDirSync(lockOf(home));
const one = () => 1;

afterEach(() => vi.useRealTimers());

describe("N1: a removal that is not saved", () => {
  test("says so, stays visible without its marker, and is written again by the timer", async () => {
    const home = tempHome();
    const deviceId = await pairDevice(home, A);
    // A file where the marker folder belongs: the marker cannot be written either.
    writeFileSync(path.join(home, "paired-removals"), "");
    holdLock(home);
    await expect(revokePairedDevice(home, deviceId)).rejects.toThrow(
      /removal is NOT saved.*only until it restarts/s,
    );
    const { warning } = listPairedDevices(home, () => false);
    expect(warning).toContain(deviceId);
    expect(warning).toContain("only until it restarts");

    releaseHeldLock(home);
    vi.useFakeTimers();
    const stop = startPairingSweep(home);
    await vi.advanceTimersByTimeAsync(31_000);
    stop();
    expect(listPairedCredentials(home)).toEqual([]);
    expect(listPairedDevices(home, () => false).warning).toBeUndefined();
  });

  test("the timer also writes a removal that was found at the start", async () => {
    const home = tempHome();
    const deviceId = await pairDevice(home, A);
    mkdirSync(path.join(home, "paired-removals"));
    writeFileSync(path.join(home, "paired-removals", deviceId), "");
    noteExistingDevicesSetting(home, true, pino({ level: "silent" }));
    vi.useFakeTimers();
    const stop = startPairingSweep(home);
    await vi.advanceTimersByTimeAsync(31_000);
    stop();
    expect(listPairedCredentials(home)).toEqual([]);
    expect(readdirSync(path.join(home, "paired-removals"))).toEqual([]);
  });
});

describe("N2: the lock has one owner", () => {
  test("a process whose lock folder another one took over does not run", () => {
    const home = tempHome();
    let other = "";
    beforeOwnerWrite.run = (lock) => {
      // Another process removes the still empty folder, makes its own and writes its owner file.
      removeTempDirSync(lock);
      mkdirSync(lock);
      other = path.join(lock, `owner-${process.pid}-other`);
      // The mock runs this hook only once, so this write goes straight through.
      writeFileSync(other, "");
    };
    const action = vi.fn();
    expect(() => withPairingLock(home, action)).toThrow("Pairing lock busy");
    expect(action).not.toHaveBeenCalled();
    expect(existsSync(other)).toBe(true);
  });

  test("a folder that was removed before the owner file was written is busy, not an error", () => {
    const home = tempHome();
    beforeOwnerWrite.run = removeTempDirSync;
    expect(() => withPairingLock(home, one)).toThrow("Pairing lock busy");
  });

  test("the release does not fail when a second process is just giving up", () => {
    const home = tempHome();
    const result = withPairingLock(home, () => {
      writeFileSync(path.join(lockOf(home), `owner-${process.pid}-late`), "");
      return 7;
    });
    expect(result).toBe(7);
  });

  test("a lock with two owners that both stopped is cleaned", () => {
    const home = tempHome();
    mkdirSync(lockOf(home));
    writeFileSync(path.join(lockOf(home), "owner-2147483646-one"), "");
    writeFileSync(path.join(lockOf(home), "owner-2147483645-two"), "");
    expect(withPairingLock(home, one)).toBe(1);
  });
});

describe("N3: a removal ends all open links", () => {
  test("a link made before the removal is refused after it", async () => {
    const home = tempHome();
    const deviceId = await pairDevice(home, A);
    const open = claimOf(mintPairingClaim(home));
    await revokePairedDevice(home, deviceId);
    expect(await admit(home, B, open)).toBeNull();
    expect(await admit(home, B, claimOf(mintPairingClaim(home)))).not.toBeNull();
  });

  test("also for a device that 0.2.48 paired", async () => {
    const home = tempHome();
    const deviceId = "dev_AAAAAAAAAAAAAAAA";
    writeFileSync(
      path.join(home, "paired-devices.json"),
      JSON.stringify({
        v: 1,
        devices: [{ deviceId, name: "old", createdAt: "2026-01-01", lastSeenAt: null }],
      }),
    );
    const open = claimOf(mintPairingClaim(home));
    await revokePairedDevice(home, deviceId);
    expect(await admit(home, B, open)).toBeNull();
  });

  test("also when the removal is not saved", async () => {
    const home = tempHome();
    const deviceId = await pairDevice(home, A);
    const open = claimOf(mintPairingClaim(home));
    holdLock(home);
    await expect(revokePairedDevice(home, deviceId)).rejects.toThrow("NOT saved");
    releaseHeldLock(home);
    expect(await admit(home, B, open)).toBeNull();
  });
});

describe("N3: the ended links are on disk", () => {
  const states = (home: string): string[] =>
    JSON.parse(readFileSync(path.join(home, "paired-credentials.json"), "utf8")).offers.map(
      (offer: { state: string }) => offer.state,
    );
  const oldDevice = (home: string) => {
    const deviceId = "dev_AAAAAAAAAAAAAAAA";
    writeFileSync(
      path.join(home, "paired-devices.json"),
      JSON.stringify({
        v: 1,
        devices: [{ deviceId, name: "old", createdAt: "2026-01-01", lastSeenAt: null }],
      }),
    );
    return deviceId;
  };

  test("also when the lock was busy at the moment of the refusal", async () => {
    const home = tempHome();
    const deviceId = oldDevice(home);
    mintPairingClaim(home);
    holdLock(home);
    setTimeout(() => releaseHeldLock(home), 60);
    await revokePairedDevice(home, deviceId);
    expect(states(home)).toEqual(["ended"]);
  });

  test("the device stays stored while its ended links cannot be written", async () => {
    const home = tempHome();
    const deviceId = oldDevice(home);
    mintPairingClaim(home);
    failingWrite.name = "paired-credentials.json";
    await expect(revokePairedDevice(home, deviceId)).rejects.toThrow("NOT saved");
    failingWrite.name = null;
    expect(readFileSync(path.join(home, "paired-devices.json"), "utf8")).toContain(deviceId);
  });

  test("and they are ended again at a start with a removal that was not saved", () => {
    const home = tempHome();
    const deviceId = oldDevice(home);
    mintPairingClaim(home);
    mkdirSync(path.join(home, "paired-removals"));
    writeFileSync(path.join(home, "paired-removals", deviceId), "");
    noteExistingDevicesSetting(home, true, pino({ level: "silent" }));
    expect(states(home)).toEqual(["ended"]);
  });
});

describe("M1: the old default origin of an earlier build", () => {
  const origins = (home: string) =>
    JSON.parse(readFileSync(path.join(home, "config.json"), "utf8")).daemon.cors.allowedOrigins;
  const homeWith = (allowedOrigins: string[]) => {
    const home = tempHome();
    writeFileSync(
      path.join(home, "config.json"),
      JSON.stringify({ version: 1, daemon: { cors: { allowedOrigins } } }),
    );
    return home;
  };

  test("is removed when the list is still the old default", () => {
    const home = homeWith(["https://app.paseo.sh"]);
    expect(removeOldDefaultOrigin(home)).toBe(true);
    expect(origins(home)).toEqual([]);
    expect(removeOldDefaultOrigin(home)).toBe(false);
  });

  test.each([
    [["https://app.paseo.sh", "https://own.example.test"]],
    [["https://own.example.test"]],
    [[]],
  ])("a list that a person changed stays: %j", (list) => {
    const home = homeWith(list);
    expect(removeOldDefaultOrigin(home)).toBe(false);
    expect(origins(home)).toEqual(list);
  });

  test("a home without a config file stays without one", () => {
    const home = tempHome();
    expect(removeOldDefaultOrigin(home)).toBe(false);
    expect(existsSync(path.join(home, "config.json"))).toBe(false);
  });
});

describe("a write while a reader holds the file (Windows)", () => {
  test("a removal waits for a reader in this process to close the file", async () => {
    const home = tempHome();
    const first = await pairDevice(home, A);
    const second = await pairDevice(home, B);
    // The reader closes only when the event loop runs, as an async read does.
    busyRenames.left = Number.POSITIVE_INFINITY;
    setTimeout(() => (busyRenames.left = 0), 30);
    await revokePairedDevice(home, first);
    const { devices } = listPairedDevices(home, () => false);
    expect(devices.map((device) => device.deviceId)).toEqual([second]);
  });

  test("a file that stays held is reported, not waited for without end", async () => {
    const home = tempHome();
    const deviceId = await pairDevice(home, A);
    busyRenames.left = Number.POSITIVE_INFINITY;
    await expect(revokePairedDevice(home, deviceId)).rejects.toThrow(/NOT saved/);
    busyRenames.left = 0;
  });
});
