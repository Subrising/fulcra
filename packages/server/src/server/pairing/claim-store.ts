import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { readStore, withPairingLock, withPairingLockRetry, writeStore } from "./file-store.js";

// FULCRA(pairing): a pairing link works once, for ten minutes. A device that used a link proves
// itself afterwards with its own credential; the daemon keeps only the hash.

export const PAIRED_CREDENTIALS_FILE = "paired-credentials.json";
export const PAIRING_CLAIM_TTL_MS = 10 * 60 * 1000;
const MAX_WRONG_TRIES = 5;
const MAX_OPEN_OFFERS = 4;
const MAX_ENDED_OFFERS = 200;
const MAX_DEVICES = 32;
const CLOCK_SLACK_MS = 60 * 1000;

const offerSchema = z.object({
  id: z.string(),
  secretHash: z.string(),
  createdAt: z.number(),
  expiresAt: z.number(),
  seenAt: z.number(),
  wrong: z.number(),
  state: z.enum(["open", "used", "ended"]),
});
const deviceSchema = z.object({
  deviceId: z.string(),
  credentialHash: z.string().regex(/^[a-f0-9]{64}$/),
  name: z.string(),
  createdAt: z.string(),
  firstSeenAt: z.string(),
  lastSeenAt: z.string(),
});
const fileSchema = z.object({
  v: z.literal(1),
  offers: z.array(offerSchema),
  devices: z.array(deviceSchema),
});
type Store = z.infer<typeof fileSchema>;
type Offer = z.infer<typeof offerSchema>;
export type PairedCredential = Omit<z.infer<typeof deviceSchema>, "credentialHash">;

const sha256 = (value: string) => createHash("sha256").update(value).digest();
const matches = (value: string, hashHex: string) => {
  const stored = Buffer.from(hashHex, "hex");
  return stored.length === 32 && timingSafeEqual(sha256(value), stored);
};

/** A missing file is an empty store. A file that cannot be read or parsed throws: never "no rule". */
function load(home: string): Store {
  return fileSchema.parse(
    readStore(home, PAIRED_CREDENTIALS_FILE) ?? { v: 1, offers: [], devices: [] },
  );
}

function save(home: string, store: Store): void {
  const open = store.offers.filter((offer) => offer.state === "open").slice(-MAX_OPEN_OFFERS);
  const ended = store.offers.filter((offer) => offer.state !== "open").slice(-MAX_ENDED_OFFERS);
  writeStore(home, PAIRED_CREDENTIALS_FILE, { ...store, offers: [...ended, ...open] });
}

/**
 * Ends offers that are past their time. An ended offer stays ended, so a clock that jumps back
 * cannot open it again; a clock that jumps back while an offer is open ends it.
 */
function endExpired(offers: Offer[], now: number): boolean {
  let changed = false;
  for (const offer of offers) {
    if (offer.state !== "open") continue;
    if (now >= offer.expiresAt || now < offer.seenAt - CLOCK_SLACK_MS) offer.state = "ended";
    else if (now > offer.seenAt) offer.seenAt = now;
    else continue;
    changed = true;
  }
  return changed;
}

export function mintPairingClaim(home: string, now = Date.now()) {
  return withPairingLock(home, () => {
    const store = load(home);
    endExpired(store.offers, now);
    const id = randomBytes(16).toString("base64url");
    const secret = randomBytes(32).toString("base64url");
    const expiresAt = now + PAIRING_CLAIM_TTL_MS;
    store.offers.push({
      id,
      secretHash: sha256(secret).toString("hex"),
      createdAt: now,
      expiresAt,
      seenAt: now,
      wrong: 0,
      state: "open",
    });
    save(home, store);
    return { id, secret, expiresAt: new Date(expiresAt).toISOString() };
  });
}

/** Keeps the time of open offers on disk while the daemon runs. */
export function sweepPairingClaims(home: string, now = Date.now()): void {
  if (!load(home).offers.some((offer) => offer.state === "open")) return;
  withPairingLock(home, () => {
    const store = load(home);
    if (endExpired(store.offers, now)) save(home, store);
  });
}

function takeOffer(store: Store, claim: { id: string; secret: string }): boolean {
  const offer = store.offers.find((entry) => entry.id === claim.id);
  if (!offer || offer.state !== "open") return false;
  if (!matches(claim.secret, offer.secretHash)) {
    offer.wrong += 1;
    if (offer.wrong >= MAX_WRONG_TRIES) offer.state = "ended";
    return false;
  }
  offer.state = "used";
  return true;
}

/**
 * Admits a known credential, or registers it with an unused claim. The check and the write happen
 * under one lock, so only one of two devices with the same link wins. A device that lost the answer
 * to its claim is already known and connects again with the same credential.
 */
export function admitCredential(
  home: string,
  input: { credential: string; claim?: { id: string; secret: string }; name: string },
  now = Date.now(),
): Promise<{ deviceId: string } | null> {
  return withPairingLockRetry(home, () => {
    const store = load(home);
    const changed = endExpired(store.offers, now);
    const seen = new Date(now).toISOString();
    const known = store.devices.find((device) => matches(input.credential, device.credentialHash));
    if (known) {
      known.lastSeenAt = seen;
      save(home, store);
      return { deviceId: known.deviceId };
    }
    const full = store.devices.length >= MAX_DEVICES;
    if (!input.claim || full || !takeOffer(store, input.claim)) {
      if (changed || input.claim) save(home, store);
      return null;
    }
    const deviceId = `cred_${randomBytes(12).toString("base64url")}`;
    store.devices.push({
      deviceId,
      credentialHash: sha256(input.credential).toString("hex"),
      name: input.name.slice(0, 64),
      createdAt: seen,
      firstSeenAt: seen,
      lastSeenAt: seen,
    });
    save(home, store);
    return { deviceId };
  });
}

export function listPairedCredentials(home: string): PairedCredential[] {
  return load(home).devices.map(({ credentialHash: _credentialHash, ...device }) => device);
}

export function revokePairedCredential(home: string, deviceId: string): Promise<boolean> {
  return withPairingLockRetry(home, () => {
    const store = load(home);
    const devices = store.devices.filter((device) => device.deviceId !== deviceId);
    if (devices.length === store.devices.length) return false;
    save(home, { ...store, devices });
    return true;
  });
}
