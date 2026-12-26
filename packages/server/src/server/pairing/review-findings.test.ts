import { mkdirSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { createTempDirSync } from "../../test-utils/temp-dir.js";
import { loadConfig } from "../config.js";
import { generateLocalPairingOffer } from "../pairing-offer.js";
import {
  PAIRED_CREDENTIALS_FILE,
  admitCredential,
  listPairedCredentials,
  mintPairingClaim,
  revokePairedCredential,
} from "./claim-store.js";

// FULCRA(pairing): one test for each finding of the security review of 26 Dec 2026.

const A = "a".repeat(43);
const B = "b".repeat(43);
const START = 1_800_000_000_000;
const tempHome = () => createTempDirSync("pairing-review-");
const claimOf = ({ id, secret }: { id: string; secret: string }) => ({ id, secret });
const admit = (
  home: string,
  credential: string,
  claim?: { id: string; secret: string },
  at = START,
) => admitCredential(home, { credential, claim, name: "made-up device" }, at);
const store = (home: string) => path.join(home, PAIRED_CREDENTIALS_FILE);

function holdLock(home: string) {
  const lock = path.join(home, ".pairing.lock");
  mkdirSync(lock);
  writeFileSync(path.join(lock, `owner-${process.pid}-held`), "");
}

describe("H3: the pairing link is never a web address", () => {
  test.each([undefined, "https://app.paseo.sh", "https://pages.example.test"])(
    "with app.baseUrl %s",
    async (appBaseUrl) => {
      const offer = await generateLocalPairingOffer({
        paseoHome: tempHome(),
        includeQr: false,
        ...(appBaseUrl ? { appBaseUrl } : {}),
      });
      expect(offer.url).toMatch(/^fulcra:\/\/pair#offer=[A-Za-z0-9_-]+$/);
    },
  );
});

describe("M1: no web page is allowed by default", () => {
  test("a new home has an empty list of allowed origins", () => {
    expect(loadConfig(tempHome(), { env: {} }).corsAllowedOrigins).toEqual([]);
  });
});

describe("L1: a known device does not need a write", () => {
  test("it connects while another process holds the lock", async () => {
    const home = tempHome();
    const first = await admit(home, A, claimOf(mintPairingClaim(home, START)));
    holdLock(home);
    expect(await admit(home, A, undefined, START + 1000)).toEqual(first);
  });

  test("an old empty lock is removed", async () => {
    const home = tempHome();
    const lock = path.join(home, ".pairing.lock");
    mkdirSync(lock);
    utimesSync(lock, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
    expect(mintPairingClaim(home).secret).toBeTruthy();
  });
});

describe("L2: wrong claims", () => {
  test("write nothing", async () => {
    const home = tempHome();
    mintPairingClaim(home, START);
    const before = statSync(store(home)).ino;
    for (let i = 0; i < 100; i++) {
      expect(await admit(home, A, { id: "made-up", secret: "made-up" }, START + i)).toBeNull();
    }
    expect(statSync(store(home)).ino).toBe(before);
  });

  test("have a limit per minute that never stops a known device", async () => {
    const home = tempHome();
    const known = await admit(home, A, claimOf(mintPairingClaim(home, START)));
    for (let i = 0; i < 10; i++) await admit(home, B, { id: "made-up", secret: "x" }, START + i);
    const next = claimOf(mintPairingClaim(home, START + 20));
    const before = statSync(store(home)).ino;
    for (let i = 0; i < 20; i++) {
      expect(await admit(home, B, { id: next.id, secret: "wrong" }, START + 30 + i)).toBeNull();
    }
    expect(statSync(store(home)).ino).toBe(before);
    expect(await admit(home, A, undefined, START + 60)).toEqual(known);
  });

  test("never stop a correct link", async () => {
    const home = tempHome();
    for (let i = 0; i < 30; i++) await admit(home, B, { id: "made-up", secret: "x" }, START + i);
    const next = claimOf(mintPairingClaim(home, START + 40));
    for (let i = 0; i < 10; i++)
      await admit(home, B, { id: "made-up", secret: "x" }, START + 50 + i);
    expect(await admit(home, B, next, START + 70)).not.toBeNull();
  });
});

describe("L4: a known device uses up a new link", () => {
  test("so it cannot pair again with it after its removal", async () => {
    const home = tempHome();
    const first = await admit(home, A, claimOf(mintPairingClaim(home, START)));
    const second = claimOf(mintPairingClaim(home, START));
    expect(await admit(home, A, second, START + 1)).toEqual(first);
    await revokePairedCredential(home, first!.deviceId);
    expect(await admit(home, A, second, START + 2)).toBeNull();
    expect(listPairedCredentials(home)).toHaveLength(0);
    expect(readFileSync(store(home), "utf8")).not.toContain(second.secret);
  });
});
