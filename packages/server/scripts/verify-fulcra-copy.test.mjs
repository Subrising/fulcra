// Run with node --test after building the server. No providers or daemon.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), "copy-check-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, "native-timeline-journal");
  const agents = path.join(root, "agents", "project");
  mkdirSync(dir);
  mkdirSync(agents, { recursive: true });
  const stamp = "2026-12-20T01:00:00.000Z";
  function add(role, archived, journal = true) {
    const id = randomUUID();
    writeFileSync(
      path.join(agents, id + ".json"),
      JSON.stringify({
        id,
        provider: "codex",
        cwd: root,
        createdAt: stamp,
        updatedAt: stamp,
        ...(archived ? { archivedAt: stamp } : {}),
        labels: { "fulcra.role": role },
      }),
    );
    if (!journal) return;
    const file = path.join(dir, createHash("sha256").update(id).digest("hex") + ".jsonl");
    const lines = [
      { version: 2, agentId: id, epoch: randomUUID() },
      {
        op: "append",
        rows: [
          { seq: 1, timestamp: stamp, item: { type: "user_message", text: "private sample" } },
        ],
      },
    ];
    writeFileSync(file, lines.map((x) => JSON.stringify(x)).join("\n") + "\n");
  }
  const snapshot = () =>
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => [
        path.relative(root, path.join(e.parentPath, e.name)),
        createHash("sha256")
          .update(readFileSync(path.join(e.parentPath, e.name)))
          .digest("hex"),
      ]);
  function check(code, option = "--restored-copy") {
    const before = snapshot();
    const result = spawnSync(
      process.execPath,
      [
        path.join(import.meta.dirname, "verify-fulcra-copy.mjs"),
        option,
        root,
        path.dirname(import.meta.dirname),
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          PASEO_HOME: root,
          PASEO_RELAY_ENABLED: "false",
          FULCRA_LIMIT_RESUME: "off",
        },
      },
    );
    assert.deepEqual(snapshot(), before);
    assert.equal((result.stdout + result.stderr).includes("private sample"), false);
    const stage = result.stderr.match(
      /Copy check failed during (arguments|modules|records|open|archives|devices)\./,
    )?.[1];
    assert.equal(result.status, code, stage ?? "Unexpected verifier exit");
    return result.stdout
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
  }
  return { add, check, root };
}
test("copied devices report only compatibility counts and leave the source unchanged", async (t) => {
  const { check, root } = fixture(t);
  const { loadOrCreateDaemonKeyPair } = await import("../dist/server/server/daemon-keypair.js");
  const { generateKeyPair, exportPublicKey } = await import("@getpaseo/relay/e2ee");
  await loadOrCreateDaemonKeyPair(root);
  writeFileSync(path.join(root, "server-id"), "fixture", { mode: 0o600 });
  const file = path.join(root, "paired-devices.json");
  writeFileSync(file, JSON.stringify({ v: 1, devices: [] }), { mode: 0o600 });
  assert.deepEqual(check(2, "--copied-devices"), [{ identity: true, compatible: 0 }]);
  const device = {
    deviceId: "dev_0123456789abcdef",
    name: "private sample",
    createdAt: new Date().toISOString(),
    lastSeenAt: null,
    permissions: ["workspace.read"],
    publicKeyB64: exportPublicKey(generateKeyPair().publicKey),
  };
  writeFileSync(file, JSON.stringify({ v: 1, devices: [device] }));
  assert.deepEqual(check(0, "--copied-devices"), [{ identity: true, compatible: 1 }]);
});
test("copy proof reads both archived roles, verifies messages and leaves every file intact", (t) => {
  const { add, check } = fixture(t);
  add("planning", true);
  add("implementation", true);
  add("implementation", false);
  const [proof, counts] = check(0);
  assert.deepEqual(
    { ...proof, chat: null },
    {
      chat: null,
      status: "verified",
      before: 1,
      imported: 1,
      order: true,
      senders: true,
      after: 2,
    },
  );
  assert.deepEqual(counts, {
    verified: 1,
    missing: 0,
    archived: 2,
    opened: { lead: true, worker: true },
  });
});
test("incomplete archive coverage and absent open journals cannot pass", (t) => {
  const { add, check } = fixture(t);
  add("owner", true);
  add("implementation", true);
  add("implementation", false, false);
  const [proof, counts] = check(2);
  assert.equal(proof.status, "no-journal");
  assert.deepEqual(counts, {
    verified: 0,
    missing: 1,
    archived: 2,
    opened: { lead: false, worker: true },
  });
});
