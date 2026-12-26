import path from "node:path";
import { z } from "zod";
import type { Logger } from "pino";
import { readStore, withPairingLockRetry, writeStore } from "./file-store.js";
import {
  listPairedCredentials,
  revokePairedCredential,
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

function readOldDevices(home: string) {
  return oldSchema.parse(readStore(home, OLD_DEVICES_FILE) ?? { v: 1, devices: [] }).devices;
}

function refusedWarning(count: number): string {
  return `${count} paired devices are refused; set fulcra.existingDevices to true in config.json or FULCRA_EXISTING_DEVICES=1, then restart.`;
}

/** Says at start when devices that 0.2.48 paired cannot connect because the setting is off. */
export function noteExistingDevicesSetting(home: string, enabled: boolean, logger: Logger): void {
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
  return { devices, ...(refused ? { warning: refusedWarning(old.length) } : {}) };
}

/** Removes a device from the store that holds it. The caller closes its open connections. */
export async function revokePairedDevice(home: string, deviceId: string): Promise<void> {
  if (await revokePairedCredential(home, deviceId)) return;
  await withPairingLockRetry(home, () => {
    const stored = readStore(home, OLD_DEVICES_FILE) as {
      devices?: { deviceId?: string }[];
    } | null;
    const devices = stored?.devices?.filter((device) => device.deviceId !== deviceId);
    if (!stored?.devices || !devices || devices.length === stored.devices.length) {
      throw new Error("No such paired device");
    }
    writeStore(home, OLD_DEVICES_FILE, { ...stored, devices });
  });
}

/** Ends old pairing links while the daemon runs. Returns the stop function. */
export function startPairingSweep(home: string): () => void {
  const timer = setInterval(() => {
    try {
      sweepPairingClaims(home);
    } catch {
      // The next admission reads the same file and reports it.
    }
  }, SWEEP_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
