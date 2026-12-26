import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { restoreConfig } from "./restore-pre-0222-config.mjs";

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
  assert.deepEqual(restoreConfig(dir), { removedFulcraBlock: true });
  assert.deepEqual(read(dir, "config.json"), { version: 1, daemon: { idleSleepMinutes: 5 } });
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
