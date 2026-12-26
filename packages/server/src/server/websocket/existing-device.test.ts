import { afterEach, expect, test, vi } from "vitest";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { createTestLogger } from "../../test-utils/test-logger.js";
import { loadStartupIdentity, checkCopiedDevices } from "./existing-device.js";
import { exportPublicKey, generateKeyPair } from "@getpaseo/relay/e2ee";

afterEach(() => vi.unstubAllEnvs());
test.each(["intact", "missing", "missing-id", "invalid", "unmatched", "overridden", "empty-id"])(
  "startup with a copied identity (%s)",
  async (mode) => {
    const original = createTempDirSync("source-identity-");
    const home = createTempDirSync("copy-identity-");
    const logger = createTestLogger();
    vi.stubEnv("PASEO_SERVER_ID", undefined);
    vi.stubEnv("FULCRA_EXISTING_DEVICES", undefined);
    try {
      const source = await loadStartupIdentity(original, logger, false);
      const file = path.join(home, "daemon-keypair.json");
      const id = path.join(home, "server-id");
      if (mode !== "missing") copyFileSync(path.join(original, "daemon-keypair.json"), file);
      if (mode !== "missing-id") copyFileSync(path.join(original, "server-id"), id);
      if (mode === "empty-id") writeFileSync(id, "  ");
      if (mode === "overridden") vi.stubEnv("PASEO_SERVER_ID", "other");
      if (mode === "invalid") writeFileSync(file, "{");
      if (mode === "unmatched")
        writeFileSync(
          file,
          JSON.stringify({
            ...JSON.parse(readFileSync(file, "utf8")),
            publicKeyB64: exportPublicKey(generateKeyPair().publicKey),
          }),
        );
      const snapshot = () =>
        [file, id].map((f) => (existsSync(f) ? readFileSync(f, "utf8") : null));
      const before = snapshot();
      const result = await loadStartupIdentity(home, logger, true).then(
        (identity) =>
          identity.serverId === source.serverId &&
          identity.daemonKeyPair.publicKeyB64 === source.daemonKeyPair.publicKeyB64 &&
          identity.existingDevices?.serverId === source.serverId
            ? "same"
            : "changed",
        () => "refused",
      );
      expect(result).toBe(mode === "intact" ? "same" : "refused");
      const entry = {
        deviceId: "dev_0123456789abcdef",
        name: "fixture",
        createdAt: new Date().toISOString(),
        lastSeenAt: null,
        publicKeyB64: exportPublicKey(generateKeyPair().publicKey),
        permissions: ["workspace.read"],
      };
      const registry = path.join(home, "paired-devices.json");
      const payload = JSON.stringify({ v: 1, devices: [entry] });
      writeFileSync(registry, payload, { mode: 0o600 });
      // The offline copy check validates the files independently of any host overrides.
      if (mode === "intact" || mode === "overridden") {
        expect(await checkCopiedDevices(home)).toEqual({ identity: true, compatible: 1 });
        expect(readFileSync(registry, "utf8") === payload).toBe(true);
        writeFileSync(registry, JSON.stringify({ v: 1, devices: [entry, entry] }));
      }
      await expect(checkCopiedDevices(home)).rejects.toThrow("Cannot validate copied device data");
      expect(JSON.stringify(snapshot()) === JSON.stringify(before)).toBe(true);
    } finally {
      removeTempDirSync(home);
      removeTempDirSync(original);
    }
  },
);

test.each([
  ["a new home", [], "started"],
  ["old devices without an identity", ["paired-devices.json"], "refused"],
  ["a server id without a key", ["server-id"], "refused"],
  ["a key without a server id", ["daemon-keypair.json"], "refused"],
])("startup with the setting on: %s", async (_name, present, expected) => {
  const home = createTempDirSync("new-home-");
  vi.stubEnv("PASEO_SERVER_ID", undefined);
  vi.stubEnv("FULCRA_EXISTING_DEVICES", undefined);
  try {
    for (const name of present) writeFileSync(path.join(home, name), "{}", { mode: 0o600 });

    const result = await loadStartupIdentity(home, createTestLogger(), true).then(
      () => "started",
      () => "refused",
    );

    expect(result).toBe(expected);
    const created = ["server-id", "daemon-keypair.json", "paired-devices.json"].filter((name) =>
      existsSync(path.join(home, name)),
    );
    expect(created).toEqual(
      expected === "started" ? ["server-id", "daemon-keypair.json"] : present,
    );
  } finally {
    removeTempDirSync(home);
  }
});
