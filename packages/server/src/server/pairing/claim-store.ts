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
const MAX_FAILED_CLAIMS_PER_MINUTE = 10;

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
  const store = fileSchema.parse(
    readStore(home, PAIRED_CREDENTIALS_FILE) ?? { v: 1, offers: [], devices: [] },
  );
  const cut = cutOffers.get(home);
  if (cut) {
    for (const offer of store.offers) if (cut.has(offer.id)) offer.state = "ended";
  }
  return store;
}

/** Links that a removal ended. They stay ended here also when the file cannot be written. */
const cutOffers = new Map<string, Set<string>>();
const unsavedCuts = new Set<string>();

/** For a caller that holds the pairing lock: writes the ended links when that is still open. */
export function saveEndedClaims(home: string): void {
  if (unsavedCuts.has(home)) save(home, load(home));
}

export function endOpenPairingClaims(home: string): void {
  try {
    const open = load(home).offers.filter((offer) => offer.state === "open");
    if (open.length === 0) return;
    cutOffers.set(
      home,
      new Set([...(cutOffers.get(home) ?? []), ...open.map((offer) => offer.id)]),
    );
    unsavedCuts.add(home);
    withPairingLock(home, () => save(home, load(home)));
  } catch {
    // The timer writes it later. An unreadable file already refuses every new pairing.
  }
}

function save(home: string, store: Store): void {
  const open = store.offers.filter((offer) => offer.state === "open").slice(-MAX_OPEN_OFFERS);
  const ended = store.offers.filter((offer) => offer.state !== "open").slice(-MAX_ENDED_OFFERS);
  writeStore(home, PAIRED_CREDENTIALS_FILE, { ...store, offers: [...ended, ...open] });
  unsavedCuts.delete(home);
}

/** Times of the failed claims of the last minute, for each home. Known devices are never counted. */
const failedClaims = new Map<string, number[]>();

function recentFailures(home: string, now: number): number[] {
  const recent = (failedClaims.get(home) ?? []).filter((at) => at <= now && at > now - 60_000);
  failedClaims.set(home, recent);
  return recent;
}

/**
 * Ends offers that are past their time. An ended offer stays ended, so a clock that jumps back
 * cannot open it again; a clock that jumps back while an offer is open ends it.
 */
function endExpired(offers: Offer[], now: number) {
  let ended = false;
  let seen = false;
  for (const offer of offers) {
    if (offer.state !== "open") continue;
    if (now >= offer.expiresAt || now < offer.seenAt - CLOCK_SLACK_MS) {
      offer.state = "ended";
      ended = true;
    } else if (now > offer.seenAt) {
      offer.seenAt = now;
      seen = true;
    }
  }
  return { ended, seen };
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
  const open = load(home).offers.some((offer) => offer.state === "open");
  if (!open && !unsavedCuts.has(home)) return;
  withPairingLock(home, () => {
    const store = load(home);
    const { ended, seen } = endExpired(store.offers, now);
    if (ended || seen || unsavedCuts.has(home)) save(home, store);
  });
}

interface Claim {
  id: string;
  secret: string;
}
interface CredentialInput {
  credential: string;
  claim?: Claim;
  name: string;
}

const findDevice = (store: Store, credential: string) =>
  store.devices.find((device) => matches(credential, device.credentialHash));

const proves = (store: Store, claim: Claim) =>
  store.offers.some((offer) => offer.id === claim.id && matches(claim.secret, offer.secretHash));

/** The open offer that this claim names and proves. A wrong secret counts against that offer. */
function openOffer(store: Store, claim: Claim): { offer?: Offer; wrong: boolean } {
  const offer = store.offers.find((entry) => entry.id === claim.id);
  if (!offer || offer.state !== "open") return { wrong: false };
  if (matches(claim.secret, offer.secretHash)) return { offer, wrong: false };
  offer.wrong += 1;
  if (offer.wrong >= MAX_WRONG_TRIES) offer.state = "ended";
  return { wrong: true };
}

/**
 * Says if this device may go on to the password check: its credential is known, or its claim is open
 * and correct. It does not use up the claim. A missing or wrong claim writes nothing, unless it is a
 * wrong secret for an open link.
 */
export async function checkCredential(
  home: string,
  input: Pick<CredentialInput, "credential" | "claim">,
  now = Date.now(),
): Promise<boolean> {
  const store = load(home);
  if (findDevice(store, input.credential)) return true;
  const claim = input.claim;
  if (!claim) return false;
  const failures = recentFailures(home, now);
  // Above the limit a wrong claim is only read, never written. A correct one still pairs, so a
  // stranger cannot stop the owner from pairing a new device.
  const limited = failures.length >= MAX_FAILED_CLAIMS_PER_MINUTE;
  const named = store.offers.some((offer) => offer.id === claim.id && offer.state === "open");
  const open =
    named &&
    store.devices.length < MAX_DEVICES &&
    (!limited || proves(store, claim)) &&
    (await withPairingLockRetry(home, () => {
      const current = load(home);
      const { ended } = endExpired(current.offers, now);
      const { offer, wrong } = openOffer(current, claim);
      if (ended || wrong) save(home, current);
      return offer !== undefined;
    }));
  if (!open) failures.push(now);
  return open;
}

/** Writes "last seen" and uses up a link of a device that is already known. */
function noteKnownDevice(home: string, input: CredentialInput, now: number): void {
  try {
    withPairingLock(home, () => {
      const store = load(home);
      const known = findDevice(store, input.credential);
      if (!known) return;
      endExpired(store.offers, now);
      known.lastSeenAt = new Date(now).toISOString();
      const offer = input.claim && openOffer(store, input.claim).offer;
      if (offer) offer.state = "used";
      save(home, store);
    });
  } catch {
    // The device is known. A busy lock or a full disk must not lock the owner out.
  }
}

/**
 * Admits a known credential, or registers it with an unused claim. The check and the write happen
 * under one lock, so only one of two devices with the same link wins. A device that lost the answer
 * to its claim is already known and connects again with the same credential.
 */
export async function admitCredential(
  home: string,
  input: CredentialInput,
  now = Date.now(),
): Promise<{ deviceId: string } | null> {
  const known = findDevice(load(home), input.credential);
  if (known) {
    noteKnownDevice(home, input, now);
    return { deviceId: known.deviceId };
  }
  if (!(await checkCredential(home, input, now))) return null;
  return withPairingLockRetry(home, () => {
    const store = load(home);
    const winner = findDevice(store, input.credential);
    if (winner) return { deviceId: winner.deviceId };
    endExpired(store.offers, now);
    const offer = input.claim && openOffer(store, input.claim).offer;
    if (!offer || store.devices.length >= MAX_DEVICES) return null;
    offer.state = "used";
    const seen = new Date(now).toISOString();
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
