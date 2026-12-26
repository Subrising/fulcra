import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { carryNetworkSettings, restoreConfig } from "./restore-pre-0222-config.mjs";

function home(t, files) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "restore-0222-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, value] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), JSON.stringify(value));
  }
  return dir;
}
const read = (dir, name) => JSON.parse(readFileSync(path.join(dir, name), "utf8"));

test("puts the old config back without the new block and keeps the newer file", (t) => {
  const dir = home(t, {
    "config.json": { version: 1, fulcra: { autoResumeOnLimit: true } },
    "config.json.before-0222": { version: 1, daemon: { idleSleepMinutes: 5 }, fulcra: {} },
  });
  const { removedFulcraBlock, warnings } = restoreConfig(dir);
  assert.equal(removedFulcraBlock, true);
  // Neither file says anything about the relay, so the safe value is written and named.
  assert.deepEqual(warnings, ["daemon.relay differs. A safe value is used."]);
  assert.deepEqual(read(dir, "config.json"), {
    version: 1,
    daemon: { idleSleepMinutes: 5, relay: { enabled: false, requireProtectedSecurity: true } },
  });
  assert.deepEqual(read(dir, "config.json.after-0222").fulcra, { autoResumeOnLimit: true });
  if (process.platform !== "win32") {
    assert.equal(statSync(path.join(dir, "config.json")).mode & 0o777, 0o600);
  }
});

test("changes nothing without a backup", (t) => {
  const dir = home(t, { "config.json": { version: 1 } });
  assert.throws(() => restoreConfig(dir), /no .*before-0222/);
  assert.deepEqual(read(dir, "config.json"), { version: 1 });
});

test("changes nothing while the daemon runs", (t) => {
  const dir = home(t, {
    "config.json": { version: 1, fulcra: {} },
    "config.json.before-0222": { version: 1 },
    "paseo.pid": { pid: process.pid },
  });
  assert.throws(() => restoreConfig(dir), /still runs/);
  assert.deepEqual(read(dir, "config.json").fulcra, {});
});

const withPassword = (password, more = {}) => ({ daemon: { auth: { password }, ...more } });

test("keeps a password that was set or changed after the upgrade", (t) => {
  for (const before of [{ daemon: {} }, {}, withPassword("old-hash")]) {
    const dir = home(t, {
      "config.json": withPassword("new-hash"),
      "config.json.before-0222": before,
    });
    restoreConfig(dir);
    assert.equal(read(dir, "config.json").daemon.auth.password, "new-hash");
  }
});

test("keeps a removed password removed and says it", (t) => {
  const dir = home(t, {
    "config.json": { daemon: {} },
    "config.json.before-0222": withPassword("old-hash"),
  });
  const { warnings } = restoreConfig(dir);
  assert.equal(read(dir, "config.json").daemon.auth, undefined);
  assert.match(warnings.join(" "), /starts WITHOUT a password/);
});

test("names the network keys that change back, without their values", (t) => {
  const dir = home(t, {
    "config.json": { daemon: { listen: "127.0.0.1:6767", cors: { allowedOrigins: [] } } },
    "config.json.before-0222": {
      daemon: { listen: "0.0.0.0:6767", cors: { allowedOrigins: ["https://old.example"] } },
    },
  });
  const text = restoreConfig(dir).warnings.join(" ");
  assert.match(text, /daemon\.listen/);
  assert.match(text, /daemon\.cors\.allowedOrigins/);
  assert.doesNotMatch(text, /6767|old\.example/);
});

test("changes nothing when the current file cannot be read", (t) => {
  const dir = home(t, { "config.json.before-0222": withPassword("old-hash") });
  writeFileSync(path.join(dir, "config.json"), "{ not json");
  assert.throws(() => restoreConfig(dir), /password is not known. Nothing was changed/);
  assert.equal(readFileSync(path.join(dir, "config.json"), "utf8"), "{ not json");
  assert.equal(read(dir, "config.json.before-0222").daemon.auth.password, "old-hash");
});

test("renames the used copy, so a second upgrade makes a new one and the old one stays", (t) => {
  const dir = home(t, {
    "config.json": { version: 1 },
    "config.json.before-0222": { version: 1, daemon: { listen: "first" } },
  });
  const { used } = restoreConfig(dir);
  assert.equal(existsSync(path.join(dir, "config.json.before-0222")), false);
  assert.equal(read(dir, path.basename(used)).daemon.listen, "first");
});

test("a removed password brings no old setting back that opens the daemon", (t) => {
  const old = withPassword("old-hash", {
    listen: "0.0.0.0:6767",
    hostnames: true,
    allowedHosts: true,
    cors: { allowedOrigins: ["*"] },
    trustedProxies: true,
    relay: { enabled: true, endpoint: "relay.example:443" },
    directRoutes: { advertise: [{ host: "100.64.0.1", port: 6767 }] },
    serviceProxy: { listen: "0.0.0.0:8080" },
    mcp: { enabled: true },
  });
  const dir = home(t, {
    "config.json": { daemon: { listen: "127.0.0.1:6767" } },
    "config.json.before-0222": old,
  });
  const text = restoreConfig(dir).warnings.join("\n");
  assert.deepEqual(read(dir, "config.json").daemon, {
    listen: "127.0.0.1:6767",
    relay: { enabled: false, requireProtectedSecurity: true },
  });
  for (const key of [
    "listen",
    "hostnames",
    "cors.allowedOrigins",
    "trustedProxies",
    "relay",
    "directRoutes",
    "serviceProxy",
    "mcp",
  ]) {
    assert.match(text, new RegExp(`daemon\\.${key} differs`));
  }
  assert.doesNotMatch(text, /6767|8080|100\.64|relay\.example|old-hash/);
});

test("with a password, the other settings stay old and are named", (t) => {
  const dir = home(t, {
    "config.json": withPassword("new-hash", { listen: "127.0.0.1:6767", mcp: { enabled: false } }),
    "config.json.before-0222": withPassword("old-hash", { listen: "0.0.0.0:6767" }),
  });
  const text = restoreConfig(dir).warnings.join("\n");
  assert.equal(read(dir, "config.json").daemon.listen, "0.0.0.0:6767");
  assert.match(text, /daemon\.listen differs/);
  assert.match(text, /daemon\.mcp differs/);
});

test("without a newer file, the shared function changes nothing", () => {
  const settings = withPassword("old-hash", { listen: "0.0.0.0:6767" });
  assert.deepEqual(carryNetworkSettings(undefined, settings), []);
  assert.deepEqual(settings, withPassword("old-hash", { listen: "0.0.0.0:6767" }));
});
