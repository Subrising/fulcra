import { ensurePrivateDirectory } from "@getpaseo/server/daemon-files";
import { readFile, writeFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";

function normalizeClientId(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function generateClientId(): string {
  return `cid_${randomUUID().replace(/-/g, "")}`;
}

/**
 * FULCRA(pairing): the secret behind this CLI's credential for hosts it reaches by a pairing link.
 * Lose it and the CLI needs a new link for each such host.
 */
export async function getOrCreateCliDeviceSecret(home: string): Promise<Uint8Array> {
  const file = join(home, "cli-device-secret");
  ensurePrivateDirectory(home);
  try {
    await writeFile(file, randomBytes(32).toString("base64"), { mode: 0o600, flag: "wx" });
  } catch (error) {
    if ((error as { code?: string }).code !== "EEXIST") throw error;
  }
  const secret = Buffer.from((await readFile(file, "utf8")).trim(), "base64");
  if (secret.length !== 32) throw new Error(`${file} is damaged. Delete it and pair again.`);
  return secret;
}

export async function getOrCreateCliClientId(home: string): Promise<string> {
  const clientSessionKeyFile = join(home, "cli-client-id");

  try {
    const existing = normalizeClientId(await readFile(clientSessionKeyFile, "utf8"));
    if (existing) {
      return existing;
    }
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code !== "ENOENT") {
      throw error;
    }
  }

  const nextValue = generateClientId();
  ensurePrivateDirectory(home);
  await writeFile(clientSessionKeyFile, nextValue, { mode: 0o600 });
  return nextValue;
}
