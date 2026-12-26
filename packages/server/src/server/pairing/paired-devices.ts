import path from "node:path";
import { z } from "zod";
import type { Logger } from "pino";
import {
  clearRemovalMark,
  markRemoval,
  readRemovalMarks,
  readStore,
  withPairingLockRetry,
  writeStore,
} from "./file-store.js";
import {
  endOpenPairingClaims,
  listPairedCredentials,
  revokePairedCredential,
  saveEndedClaims,
  sweepPairingClaims,
} from "./claim-store.js";

// FULCRA(pairing): one list and one remove for both kinds of paired device: those 0.2.48 paired
// (paired-devices.json, device key) and those paired with a one-time link.

const OLD_DEVICES_FILE = "paired-devices.json";
const SWEEP_INTERVAL_MS = 30_000;

const oldSchema = z.object({
  v: z.literal(1),
  devices: z.array(
    z
      .object({
        deviceId: z.string(),
        name: z.string(),
        createdAt: z.string(),
        lastSeenAt: z.string().nullable(),
        invites: z.boolean().optional(),
        commandCentre: z.boolean().optional(),
        readOnly: z.boolean().optional(),
        accountsManage: z.boolean().optional(),
      })
      .passthrough(),
  ),
});

const oldDevicesRefused = new Set<string>();
/** Removed device ids, for each home. A removal counts from here, also before its write. */
const removedDevices = new Map<string, Set<string>>();
/** Removals that a write could not save yet, for each home. The timer writes them again. */
const unsavedIds = new Map<string, Set<string>>();
const RECENT_MS = 7 * 24 * 60 * 60 * 1000;

function setFor(map: Map<string, Set<string>>, home: string): Set<string> {
  const key = path.resolve(home);
  let set = map.get(key);
  if (!set) map.set(key, (set = new Set()));
  return set;
}

const removedSet = (home: string) => setFor(removedDevices, home);

export function isRemovedPrincipal(home: string, principalId: string | undefined): boolean {
  if (!principalId?.startsWith("device:")) return false;
  return removedSet(home).has(principalId.slice("device:".length));
}

function isStored(home: string, deviceId: string): boolean {
  try {
    return [...readOldDevices(home), ...listPairedCredentials(home)].some(
      (device) => device.deviceId === deviceId,
    );
  } catch {
    return true;
  }
}

/** The first step of a removal: from now on the daemon refuses this device. */
export function refusePairedDevice(home: string, deviceId: string): void {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(deviceId) || !isStored(home, deviceId)) return;
  removedSet(home).add(deviceId);
  markRemoval(home, deviceId);
  // A link that is open now can also be known to the removed device.
  endOpenPairingClaims(home);
}

function unsavedRemovals(home: string): string[] {
  const ids = new Set([...readRemovalMarks(home), ...setFor(unsavedIds, home)]);
  return [...ids].filter((deviceId) => isStored(home, deviceId));
}

function unsavedWarning(deviceIds: string[]): string {
  return `The removal of ${deviceIds.join(", ")} is NOT saved. The daemon refuses these devices only until it restarts. It tries to save the removal again; do not restart it before that.`;
}

function readOldDevices(home: string) {
  return oldSchema.parse(readStore(home, OLD_DEVICES_FILE) ?? { v: 1, devices: [] }).devices;
}

function refusedWarning(count: number): string {
  return `${count} paired devices are refused; set fulcra.existingDevices to true in config.json or FULCRA_EXISTING_DEVICES=1, then restart.`;
}

/**
 * At the start: refuses again what a removal could not save, and says when devices that 0.2.48 paired
 * cannot connect because the setting is off.
 */
export function noteExistingDevicesSetting(home: string, enabled: boolean, logger: Logger): void {
  const unsaved = unsavedRemovals(home);
  for (const deviceId of unsaved) {
    removedSet(home).add(deviceId);
    setFor(unsavedIds, home).add(deviceId);
  }
  // The links that were open at that removal can still be open in the file.
  if (unsaved.length > 0) endOpenPairingClaims(home);
  if (unsaved.length > 0) logger.warn({ deviceIds: unsaved }, unsavedWarning(unsaved));
  const key = path.resolve(home);
  oldDevicesRefused.delete(key);
  if (enabled) return;
  oldDevicesRefused.add(key);
  try {
    const count = readOldDevices(home).length;
    if (count > 0) logger.warn({ count }, refusedWarning(count));
  } catch (error) {
    logger.warn({ err: error }, "Cannot read paired-devices.json; old paired devices are refused");
  }
}

/** The rows of `daemon devices list`, with the field names of 0.2.48. */
export function listPairedDevices(home: string, connected: (deviceId: string) => boolean) {
  const old = readOldDevices(home);
  const devices = [
    ...old.map((device) => ({
      deviceId: device.deviceId,
      name: device.name,
      createdAt: device.createdAt,
      firstSeenAt: null,
      lastSeenAt: device.lastSeenAt,
      connected: connected(device.deviceId),
      invites: device.invites === true,
      commandCentre: device.commandCentre === true,
      ...(device.readOnly ? { readOnly: true } : {}),
      ...(device.accountsManage ? { accountsManage: true } : {}),
    })),
    ...listPairedCredentials(home).map((device) =>
      Object.assign(device, {
        connected: connected(device.deviceId),
        invites: false,
        commandCentre: false,
      }),
    ),
  ];
  const refused = old.length > 0 && oldDevicesRefused.has(path.resolve(home));
  const unsaved = unsavedRemovals(home);
  const warnings = [
    ...(refused ? [refusedWarning(old.length)] : []),
    ...(unsaved.length > 0 ? [unsavedWarning(unsaved)] : []),
  ];
  return { devices, ...(warnings.length > 0 ? { warning: warnings.join(" ") } : {}) };
}

/** Devices that paired in the last 7 days: a removed device can have paired a second one. */
export function recentlyPairedDevices(home: string, now = Date.now()) {
  return [...readOldDevices(home), ...listPairedCredentials(home)]
    .filter((device) => Date.parse(device.createdAt) > now - RECENT_MS)
    .map(({ deviceId, name, createdAt }) => ({ deviceId, name, createdAt }));
}

/**
 * Removes a device from the store that holds it. The caller refuses it first and closes its open
 * connections. A write that fails leaves the device refused.
 */
export async function revokePairedDevice(home: string, deviceId: string): Promise<void> {
  refusePairedDevice(home, deviceId);
  try {
    await removeFromStore(home, deviceId);
  } catch (error) {
    if (!removedSet(home).has(deviceId)) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    setFor(unsavedIds, home).add(deviceId);
    throw new Error(
      `The removal is NOT saved (${reason}). The daemon refuses the device only until it restarts. It tries to save the removal again. Free disk space, or remove the device again, before a restart.`,
      { cause: error },
    );
  }
  forgetUnsaved(home, deviceId);
}

function forgetUnsaved(home: string, deviceId: string): void {
  setFor(unsavedIds, home).delete(deviceId);
  clearRemovalMark(home, deviceId);
}

async function retryUnsavedRemovals(home: string): Promise<void> {
  for (const deviceId of setFor(unsavedIds, home)) {
    try {
      if (isStored(home, deviceId)) await removeFromStore(home, deviceId);
      forgetUnsaved(home, deviceId);
    } catch {
      // The next tick tries again. The device stays refused and in the warning.
    }
  }
}

async function removeFromStore(home: string, deviceId: string): Promise<void> {
  if (await revokePairedCredential(home, deviceId)) return;
  await withPairingLockRetry(home, () => {
    const stored = readStore(home, OLD_DEVICES_FILE) as {
      devices?: { deviceId?: string }[];
    } | null;
    const devices = stored?.devices?.filter((device) => device.deviceId !== deviceId);
    if (!stored?.devices || !devices || devices.length === stored.devices.length) {
      throw new Error("No such paired device");
    }
    // First the ended links: a stop between the two writes then leaves the device and its mark, so
    // the next start ends the links again.
    saveEndedClaims(home);
    writeStore(home, OLD_DEVICES_FILE, { ...stored, devices });
  });
}

/**
 * Ends old pairing links, and saves removals that failed, while the daemon runs. Returns the stop
 * function.
 */
export function startPairingSweep(home: string): () => void {
  const timer = setInterval(() => {
    try {
      sweepPairingClaims(home);
    } catch {
      // The next admission reads the same file and reports it.
    }
    void retryUnsavedRemovals(home);
  }, SWEEP_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
