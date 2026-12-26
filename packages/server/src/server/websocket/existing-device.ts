// SECURITY REVIEW FU-882. Temporary read-only path for devices paired before the upgrade.
// Keep this independent of upstream credentials, pairing and permission grants.
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { exportPublicKey, importPublicKey, importSecretKey } from "@getpaseo/relay/e2ee";
import { matchesExistingIdentity } from "@getpaseo/relay/existing-devices";
import { loadOrCreateDaemonKeyPair } from "../daemon-keypair.js";
import { getOrCreateServerId } from "../server-id.js";
import type { Logger } from "pino";
import { parseDaemonPermissions } from "../authorization/index.js";
import type { SessionAdmission } from "../websocket-server.js";

const registry = z
  .object({
    v: z.literal(1),
    devices: z
      .array(
        z
          .object({
            deviceId: z.string().regex(/^dev_[A-Za-z0-9_-]{16}$/),
            publicKeyB64: z.string(),
            name: z.string().max(64),
            createdAt: z.string().datetime(),
            lastSeenAt: z.string().datetime().nullable(),
            permissions: z.array(z.string()),
            readOnly: z.boolean().optional(),
            commandCentre: z.boolean().optional(),
            accountsManage: z.boolean().optional(),
            invites: z.boolean().optional(),
          })
          .strict(),
      )
      .max(32),
  })
  .strict();

export function existingDevicesEnabled(
  configured?: boolean,
  override = process.env.FULCRA_EXISTING_DEVICES,
) {
  return override === undefined ? configured === true : override === "1";
}

export async function loadStartupIdentity(home: string, logger: Logger, configured?: boolean) {
  if (existingDevicesEnabled(configured)) {
    // A new home has no identity to keep and no device that trusts one: create it as usual.
    if (await isNewHome(home)) {
      getOrCreateServerId(home, { logger });
      await loadOrCreateDaemonKeyPair(home, logger);
    }
    return readStartupIdentity(home, process.env.PASEO_SERVER_ID);
  }
  const serverId = getOrCreateServerId(home, { logger });
  const daemonKeyPair = await loadOrCreateDaemonKeyPair(home, logger);
  return { serverId, daemonKeyPair, existingDevices: undefined };
}

/** True only when the identity files and the old device list are all absent, not merely unreadable. */
async function isNewHome(home: string) {
  const names = ["server-id", "daemon-keypair.json", "paired-devices.json"];
  const absent = await Promise.all(
    names.map((name) =>
      lstat(path.join(home, name)).then(
        () => false,
        (error: NodeJS.ErrnoException) => error.code === "ENOENT",
      ),
    ),
  );
  return absent.every(Boolean);
}

// In compatibility mode, never let startup replace the identity a paired client trusts.
async function readStartupIdentity(home: string, override?: string) {
  try {
    const serverId = (await stableRead(home, "server-id")).trim();
    if (!serverId || (override?.trim() && override.trim() !== serverId)) throw new Error();
    const data = JSON.parse(await stableRead(home, "daemon-keypair.json"));
    if (data.v !== 2) throw new Error();
    const keyPair = {
      publicKey: importPublicKey(data.publicKeyB64),
      secretKey: importSecretKey(data.secretKeyB64),
    };
    const publicKeyB64 = exportPublicKey(keyPair.publicKey);
    if (data.publicKeyB64 !== publicKeyB64 || !matchesExistingIdentity(keyPair)) throw new Error();
    return {
      serverId,
      daemonKeyPair: { keyPair, publicKeyB64 },
      existingDevices: { home, serverId },
    };
  } catch {
    throw new Error("Cannot confirm the saved daemon identity. Check the pre-upgrade backup.");
  }
}

async function stableRead(
  home: string,
  name: "server-id" | "daemon-keypair.json" | "paired-devices.json",
) {
  const refused = new Error("Existing device refused");
  const file = path.join(home, name);
  const before = await lstat(file, { bigint: true });
  if (!before.isFile()) throw refused;
  const handle = await open(
    file,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0),
  );
  try {
    const stat = await handle.stat({ bigint: true });
    // Windows reports a different device number for a handle and a path.
    // Compare path devices before and after the read and match the full file ID.
    if (
      before.ino !== stat.ino ||
      before.ctimeNs !== stat.ctimeNs ||
      (process.platform !== "win32" && before.dev !== stat.dev)
    )
      throw refused;
    if (!stat.isFile() || stat.size > 262144n) throw refused;
    if (
      process.platform !== "win32" &&
      (Number(stat.uid) !== process.getuid?.() ||
        (stat.mode & (name === "daemon-keypair.json" ? 0o077n : 0o022n)) !== 0n)
    )
      throw refused;
    const buffer = Buffer.alloc(Number(stat.size) + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead !== Number(stat.size)) throw refused;
    const current = await lstat(file, { bigint: true });
    if (
      !current.isFile() ||
      before.dev !== current.dev ||
      stat.ino !== current.ino ||
      stat.ctimeNs !== current.ctimeNs
    )
      throw refused;
    return buffer.toString("utf8", 0, bytesRead);
  } finally {
    await handle.close();
  }
}

async function readRegistry(home: string) {
  return registry.parse(JSON.parse(await stableRead(home, "paired-devices.json")));
}

// Only the sandbox verifier uses this. No transport, login or session is created.
export async function checkCopiedDevices(home: string) {
  try {
    await readStartupIdentity(home);
    const { devices } = await readRegistry(home);
    for (const device of devices) {
      const result = await existingDeviceAdmission(home, device.publicKeyB64);
      if (result.principalId !== "device:" + device.deviceId) throw new Error();
    }
    return { identity: true, compatible: devices.length };
  } catch {
    throw new Error("Cannot validate copied device data");
  }
}

export async function existingDeviceAdmission(
  home: string,
  key: string,
): Promise<SessionAdmission> {
  const refused = new Error("Existing device refused");
  try {
    const { devices } = await readRegistry(home);
    const ids = new Set<string>();
    const keys = new Set<string>();
    for (const device of devices) {
      const canonical = exportPublicKey(importPublicKey(device.publicKeyB64));
      if (ids.has(device.deviceId) || keys.has(canonical) || canonical !== device.publicKeyB64)
        throw refused;
      ids.add(device.deviceId);
      keys.add(canonical);
    }
    const match = devices.find((d) => d.publicKeyB64 === key);
    if (!match) throw refused;
    // The upstream plugin RPC grants more than the old daemon.manage permission.
    // Never turn an old device login into plugin, pairing or account administration.
    const permissions = parseDaemonPermissions(
      match.permissions.filter(
        (p) =>
          !["access.manage", "accounts.manage", "command-centre.manage", "daemon.manage"].includes(
            p,
          ),
      ),
    ).filter((p) => !match.readOnly || p === "workspace.read" || p === "daemon.read");
    if (!permissions.length) throw refused;
    return { principalId: "device:" + match.deviceId, permissions, authMethod: "existing_device" };
  } catch {
    throw refused;
  }
}
