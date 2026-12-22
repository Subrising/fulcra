// SECURITY REVIEW FU-882. Temporary read-only path for devices paired before the upgrade.
// Keep this independent of upstream credentials, pairing and permission grants.
import { constants } from "node:fs";
import { lstat, open } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { exportPublicKey, importPublicKey } from "@getpaseo/relay/e2ee";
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

export function existingDeviceSettings(
  home: string,
  serverId: string,
  configured?: boolean,
  override = process.env.FULCRA_EXISTING_DEVICES,
) {
  const enabled = override === undefined ? configured === true : override === "1";
  return enabled ? { home, serverId } : undefined;
}

async function readRegistry(home: string) {
  const refused = new Error("Existing device refused");
  const file = path.join(home, "paired-devices.json");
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
      (Number(stat.uid) !== process.getuid?.() || (stat.mode & 0o022n) !== 0n)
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
    return registry.parse(JSON.parse(buffer.toString("utf8", 0, bytesRead)));
  } finally {
    await handle.close();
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
