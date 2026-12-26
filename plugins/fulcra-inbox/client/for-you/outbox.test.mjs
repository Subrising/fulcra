import test from "node:test";
import assert from "node:assert/strict";
import { createOutbox } from "./outbox.mjs";
import { findIn } from "./finished-model.mjs";

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const words = (n, over = {}) => ({
  id: ID(n),
  cardId: `card-${n}`,
  label: "Yes",
  choice: "yes",
  words: "with my words",
  marks: [],
  ...over,
});
function setup() {
  const disk = new Map();
  const host = { online: true, answers: [], undone: [], refuse: null, loseReply: false };
  const clock = { now: 1_000_000 };
  const remote = {
    answer: async (entry) => {
      if (!host.online) throw new Error("offline");
      host.answers.push(entry);
      if (host.loseReply) {
        host.loseReply = false;
        throw new Error("reply lost");
      }
      return host.refuse ? { ok: false, message: host.refuse } : { ok: true, message: null };
    },
    undo: async (id) => {
      if (!host.online) throw new Error("offline");
      host.undone.push(id);
      return { ok: true, message: null };
    },
  };
  const open = () =>
    createOutbox({
      storage: { get: (k) => disk.get(k) ?? null, set: (k, v) => void disk.set(k, v) },
      scope: "host",
      remote,
      now: () => clock.now,
    });
  return { disk, host, clock, open };
}

test("an answer without a connection survives a restart of the app and is sent once", async () => {
  const t = setup();
  t.host.online = false;
  const first = t.open();
  first.add(words(1));
  await first.flush();
  assert.equal(first.waiting(), 1);
  assert.equal(first.offline(), true);
  await first.settled();
  const second = t.open();
  await second.loaded;
  assert.equal(second.waiting(), 1);
  assert.equal(second.hides("card-1"), true);
  t.clock.now += 60_000;
  t.host.online = true;
  await second.flush();
  await second.flush();
  assert.equal(t.host.answers.length, 1);
  assert.equal(t.host.answers[0].words, "with my words");
  assert.equal(t.host.answers[0].undoMs, 0, "the undo time is over, so it goes to the owner now");
  assert.equal(second.entries().length, 0);
});
test("a lost reply sends the same id again, never a new one", async () => {
  const t = setup();
  t.host.loseReply = true;
  const box = t.open();
  box.add(words(1));
  await box.flush();
  await box.flush();
  assert.deepEqual(
    t.host.answers.map((a) => a.id),
    [ID(1), ID(1)],
  );
});
test("undo before a send leaves nothing to send", async () => {
  const t = setup();
  const box = t.open();
  const entry = box.add(words(1));
  box.undo(entry.id);
  await box.flush();
  assert.deepEqual([t.host.answers, t.host.undone], [[], []]);
  assert.equal(box.hides("card-1"), false);
});
test("undo after a send, and undo of an attempt with no reply, both reach the host", async () => {
  for (const loseReply of [false, true]) {
    const t = setup();
    t.host.loseReply = loseReply;
    const box = t.open();
    const entry = box.add(words(1));
    await box.flush();
    box.undo(entry.id);
    await box.flush();
    assert.deepEqual(t.host.undone, [ID(1)]);
    assert.equal(box.entries().length, 0);
    assert.equal(box.hides("card-1"), false);
  }
});
test("a refused answer comes back with its words", async () => {
  const t = setup();
  t.host.refuse = "This question is closed.";
  const box = t.open();
  box.add(words(1));
  const [refused] = await box.flush();
  assert.equal(refused.message, "This question is closed.");
  assert.equal(refused.entry.words, "with my words");
  assert.equal(box.entries().length, 0);
});
test("an answer added during a send goes out in the same flush", async () => {
  const t = setup();
  const box = t.open();
  box.add(words(1));
  const flush = box.flush();
  box.add(words(2));
  void box.flush();
  await flush;
  assert.deepEqual(
    t.host.answers.map((a) => a.id),
    [ID(1), ID(2)],
  );
});
test("a closed answer hides its card until a newer list is read", async () => {
  const t = setup();
  const box = t.open();
  box.add(words(1));
  await box.flush();
  t.clock.now += 9000;
  await box.flush();
  assert.equal(box.entries().length, 0);
  assert.equal(box.hides("card-1", t.clock.now - 5000), true);
  assert.equal(box.hides("card-1", t.clock.now + 1), false);
});
test("damaged storage does not block new answers", async () => {
  const t = setup();
  t.disk.set("fulcra.for-you.outbox.v1:host", "{broken");
  const box = t.open();
  await box.loaded;
  box.add(words(1));
  await box.flush();
  assert.equal(t.host.answers.length, 1);
});
test("search finds results by plain words, and sessions only in a search", () => {
  const items = [
    {
      id: "1",
      kind: "answer",
      title: "Which voice reads the science story?",
      project: "Paper Lantern",
      at: "2026-01-01T00:00:00Z",
    },
    {
      id: "2",
      kind: "session",
      title: "Science voices, second try",
      project: null,
      at: "2026-01-03T00:00:00Z",
    },
    {
      id: "3",
      kind: "update",
      title: "The harbour film is done",
      project: "Tide",
      at: "2026-01-02T00:00:00Z",
    },
  ];
  const ids = (q) => findIn(items, q).map((i) => i.id);
  assert.deepEqual(ids(""), ["3", "1"]);
  assert.deepEqual(ids("the science voices"), ["1", "2"]);
  assert.deepEqual(ids("harbour"), ["3"]);
  assert.deepEqual(ids("submarine"), []);
  assert.deepEqual(ids("where is the"), []);
});
