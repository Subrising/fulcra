// SECURITY REVIEW FU-882. Temporary read-only path for devices paired before the upgrade.
// Keep this independent of upstream credentials, pairing and permission grants.
import { lstatSync, readFileSync } from "node:fs";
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

export function existingDeviceAdmission(home: string, key: string): SessionAdmission {
  const refused = new Error("Existing device refused");
  try {
    const file = path.join(home, "paired-devices.json");
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.size > 256 * 1024) throw refused;
    if (
      process.platform !== "win32" &&
      (stat.uid !== process.getuid?.() || (stat.mode & 0o022) !== 0)
    )
      throw refused;
    const { devices } = registry.parse(JSON.parse(readFileSync(file, "utf8")));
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
    // The old grants do not confer access management or account management on this path.
    const permissions = parseDaemonPermissions(
      match.permissions.filter(
        (p) => !["access.manage", "accounts.manage", "command-centre.manage"].includes(p),
      ),
    ).filter((p) => !match.readOnly || p === "workspace.read" || p === "daemon.read");
    if (!permissions.length) throw refused;
    return { principalId: "device:" + match.deviceId, permissions };
  } catch {
    throw refused;
  }
}
