import { readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import pino from "pino";
import { createTempDirSync } from "../../test-utils/temp-dir.js";
import {
  PAIRED_CREDENTIALS_FILE,
  PAIRING_CLAIM_TTL_MS,
  admitCredential,
  listPairedCredentials,
  mintPairingClaim,
  revokePairedCredential,
  sweepPairingClaims,
} from "./claim-store.js";
import { resolveDeviceAdmission } from "./device-admission.js";
import {
  listPairedDevices,
  noteExistingDevicesSetting,
  revokePairedDevice,
} from "./paired-devices.js";

const A = "a".repeat(43);
const B = "b".repeat(43);
const START = 1_800_000_000_000;
const tempHome = () => createTempDirSync("pairing-");
const claimOf = ({ id, secret }: { id: string; secret: string }) => ({ id, secret });
const admit = (
  home: string,
  credential: string,
  claim?: { id: string; secret: string },
  at = START,
) => admitCredential(home, { credential, claim, name: "made-up device" }, at);

describe("pairing claims", () => {
  test("a link works once, also for two devices at the same time", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    const [first, second] = await Promise.all([admit(home, A, claim), admit(home, B, claim)]);
    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(listPairedCredentials(home)).toHaveLength(1);
  });

  test("the winner connects again without the link, also after its time", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    const first = await admit(home, A, claim);
    expect(await admit(home, A, claim, START + 1000)).toEqual(first);
    expect(await admit(home, A, undefined, START + 2 * PAIRING_CLAIM_TTL_MS)).toEqual(first);
    expect(await admit(home, B, claim, START + 1000)).toBeNull();
  });

  test("a link is dead after ten minutes and stays dead when the clock jumps back", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    expect(await admit(home, A, claim, START + PAIRING_CLAIM_TTL_MS)).toBeNull();
    expect(await admit(home, A, claim, START + 1000)).toBeNull();
  });

  test("a clock that jumps back ends an open link", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    sweepPairingClaims(home, START + 8 * 60_000);
    expect(await admit(home, A, claim, START + 60_000)).toBeNull();
  });

  test("the sweep ends a link that nobody used", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    sweepPairingClaims(home, START + PAIRING_CLAIM_TTL_MS);
    expect(await admit(home, A, claim, START)).toBeNull();
  });

  test("five wrong secrets end the link", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    for (let attempt = 0; attempt < 5; attempt++) {
      expect(await admit(home, B, { id: claim.id, secret: `wrong-${attempt}` })).toBeNull();
    }
    expect(await admit(home, A, claim)).toBeNull();
  });

  test("the file holds hashes only and only its owner can read it", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    await admit(home, A, claim);
    const file = path.join(home, PAIRED_CREDENTIALS_FILE);
    const text = readFileSync(file, "utf8");
    expect(text).not.toContain(claim.secret);
    expect(text).not.toContain(A);
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  test("a removed device is refused, also with its old link", async () => {
    const home = tempHome();
    const claim = claimOf(mintPairingClaim(home, START));
    const device = await admit(home, A, claim);
    expect(await revokePairedCredential(home, device!.deviceId)).toBe(true);
    expect(await admit(home, A, claim)).toBeNull();
  });

  test("a damaged file refuses every relay device and is not replaced", async () => {
    const home = tempHome();
    const file = path.join(home, PAIRED_CREDENTIALS_FILE);
    writeFileSync(file, "{ damaged", { mode: 0o600 });
    const errors: unknown[] = [];
    const resolved = await resolveDeviceAdmission({
      home,
      hello: { clientType: "cli", auth: { kind: "device", credential: A } },
      passwordHash: undefined,
      securityMode: "protected",
      verifyPassword: async () => ({ ok: true, throttled: false }),
      logger: { error: (entry: unknown) => errors.push(entry) } as never,
    });
    expect(resolved).toEqual({ rejection: "device_store_unavailable" });
    expect(errors).toHaveLength(1);
    expect(() => mintPairingClaim(home)).toThrow();
    expect(readFileSync(file, "utf8")).toBe("{ damaged");
  });

  test("lists and removes devices of both kinds, and warns when old ones are refused", async () => {
    const home = tempHome();
    const old = {
      deviceId: "dev_AAAAAAAAAAAAAAAA",
      publicKeyB64: "made-up",
      name: "old phone",
      createdAt: new Date(START).toISOString(),
      lastSeenAt: null,
      permissions: ["daemon.read"],
    };
    writeFileSync(
      path.join(home, "paired-devices.json"),
      JSON.stringify({ v: 1, devices: [old] }),
      {
        mode: 0o600,
      },
    );
    await admit(home, A, claimOf(mintPairingClaim(home, START)));
    noteExistingDevicesSetting(home, false, pino({ level: "silent" }));
    const list = listPairedDevices(home, () => false);
    expect(list.devices.map((device) => device.deviceId)).toContain(old.deviceId);
    expect(list.devices).toHaveLength(2);
    // Scripts read these names from `daemon devices list`; they are the names of 0.2.48.
    const fields = ["deviceId", "name", "createdAt", "lastSeenAt", "connected"];
    for (const device of list.devices) {
      expect(Object.keys(device)).toEqual(
        expect.arrayContaining([...fields, "invites", "commandCentre"]),
      );
    }
    expect(list.warning).toContain("1 paired devices are refused");
    await revokePairedDevice(home, old.deviceId);
    expect(listPairedDevices(home, () => false).devices).toHaveLength(1);
    await expect(revokePairedDevice(home, old.deviceId)).rejects.toThrow("No such paired device");
  });
});
