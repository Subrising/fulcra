import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkRollout } from "./check-0222-rollout.mjs";

const ready = { version: 1, fulcra: { existingDevices: true, autoResumeOnLimit: false } };

function home(t, files) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "rollout-0222-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, value] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), typeof value === "string" ? value : JSON.stringify(value));
  }
  return dir;
}
const record = (state) => ({
  agentId: "target-1",
  state,
  request: { text: "secret text", sender: { agentId: "sender-1" } },
});

test("passes with no waiting message and both settings", (t) => {
  const dir = home(t, { "config.json": ready, "held-messages.json": [record("delivered")] });
  assert.deepEqual(checkRollout(dir).stops, []);
});

test("stops at a waiting message and never prints its text", (t) => {
  const dir = home(t, { "config.json": ready, "held-messages.json": [record("queued")] });
  const { lines, stops } = checkRollout(dir);
  assert.equal(stops.length, 1);
  assert.match(lines.join("\n"), /from sender-1 to target-1 \(queued\)/);
  assert.doesNotMatch(lines.join("\n") + stops.join("\n"), /secret text/);
});

test("stops at each missing setting and at an unreadable queue file", (t) => {
  const dir = home(t, { "config.json": { version: 1 }, "held-messages.json": "not json" });
  assert.equal(checkRollout(dir).stops.length, 3);
});

test("an uncertain message that the sender knows about is a line with the number, no stop", (t) => {
  const known = { ...record("uncertain"), uncertaintyReported: true };
  const dir = home(t, { "config.json": ready, "held-messages.json": [known, known] });
  const { lines, stops } = checkRollout(dir);
  assert.deepEqual(stops, []);
  assert.match(lines.join("\n"), /sender knows about: 2/);
  assert.match(lines.join("\n"), /wait in held-messages.json: 0/);
});

test("stops at uncertain without a report and at each other state, also with the mark", (t) => {
  for (const waiting of [
    record("uncertain"),
    { ...record("uncertain"), uncertaintyReported: false },
    { ...record("uncertain"), uncertaintyReported: "true" },
    { ...record("queued"), uncertaintyReported: true },
    { ...record("dispatching"), uncertaintyReported: true },
  ]) {
    const known = { ...record("uncertain"), uncertaintyReported: true };
    const dir = home(t, { "config.json": ready, "held-messages.json": [known, waiting] });
    assert.equal(checkRollout(dir).stops.length, 1, JSON.stringify(waiting.state));
  }
});
