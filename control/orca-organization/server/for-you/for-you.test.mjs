// For you on the server: the card files, the answer log, undo, and one delivery per answer, on a temporary folder.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createForYouStore } from "./store.mjs";

const root = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const out = path.join(root, "runtime", "for-you-service.mjs");
await createRequire(import.meta.url)("esbuild").build({
  entryPoints: [path.join(root, "server/for-you/service.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: out,
});
const { createForYou } = await import(out);

const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const OWNER = ID(900);
const card = (id = "launch-day", over = {}) => ({
  id,
  project: "Paper Lantern",
  kind: "decide",
  question: "Do we start on Monday?",
  options: [
    { key: "yes", label: "Yes", result: "Work starts on Monday." },
    { key: "no", label: "No", result: "Work waits for a new day." },
  ],
  ifSkipped: "Nothing moves until you answer.",
  seconds: 10,
  askedAt: "2026-01-02T03:04:05Z",
  owner: { sessionId: OWNER, name: "Planner" },
  source: { evidence: "The plan is ready." },
  ...over,
});
const empty = {
  inbox: async () => ({ items: [], stale: false, partial: false }),
  decision: async () => ({ decision: null }),
  held: async () => ({ message: null }),
};
function setup({ inbox = {}, rows = [] } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "for-you-"));
  const clock = { now: Date.parse("2026-01-02T04:00:00Z") };
  // The host's own rule: a message id that was accepted is not delivered a second time.
  const host = { received: new Map(), calls: [], fail: null, queue: [] };
  const paseo = {
    agents: {
      ref: (id) => ({
        send: async (text, options) => {
          host.calls.push({ id, ...options });
          if (host.fail?.before) throw host.fail.before;
          if (!host.received.has(options.messageId)) host.received.set(options.messageId, text);
          if (host.fail?.after) throw host.fail.after;
        },
      }),
    },
  };
  const state = { rows };
  const start = () => {
    const store = createForYouStore({ root: home, now: () => clock.now });
    const service = createForYou({
      store,
      inbox: { ...empty, ...inbox },
      call: async (method, input) => {
        if (method === "list") return state.rows;
        if (method === "operator-native-queue") {
          host.queue.push(input);
          return { result: { nativeReceipt: { state: "queued" } } };
        }
        return { brief: null };
      },
      projects: async () => ({ projects: [] }),
      sessions: async () => [],
      now: () => clock.now,
      sleep: async (ms) => void (clock.now += ms),
    });
    return { store, service };
  };
  return { home, clock, host, paseo, state, start };
}
const say = (n, over = {}) => ({
  id: ID(n),
  cardId: "launch-day",
  choice: "yes",
  words: null,
  marks: [],
  undoMs: 8000,
  ...over,
});

test("the gate refuses the whole file and saves nothing", () => {
  const { service, store } = setup().start();
  const r = service.ask([card(), card("bad", { question: "Is AB-401 done?" })]);
  assert.equal(r.ok, false);
  assert.deepEqual(r.refused, [
    { card: "bad", reasons: ["The question has a tracking code (AB-401)"] },
  ]);
  assert.equal(store.cards().length, 0);
});
test("the owner's session id and the evidence never reach the screen", async () => {
  const { service } = setup().start();
  service.ask([card()]);
  const { cards } = await service.list();
  assert.equal(cards.length, 1);
  assert.doesNotMatch(JSON.stringify(cards), new RegExp(`${OWNER}|evidence`));
});
test("the answer goes to the owner only after the undo time, and once", async () => {
  const t = setup();
  const { service } = t.start();
  service.ask([card()]);
  assert.equal((await service.answer(say(1))).ok, true);
  assert.equal(t.host.received.size, 0);
  assert.equal((await service.list()).cards.length, 0);
  const started = t.clock.now;
  assert.deepEqual(await service.deliver(t.paseo), { delivered: 1, waiting: 0, unclear: 0 });
  assert.ok(t.clock.now - started >= 8000);
  t.clock.now += 60_000;
  await service.deliver(t.paseo);
  assert.equal(t.host.calls.length, 1);
  assert.equal(t.host.calls[0].activeTurnBehavior, "steer");
  assert.match(t.host.received.get(ID(1)), /Choice: Yes \(yes\)/);
});
test("undo in time sends nothing and the question is open again; undo after the send says so", async () => {
  const t = setup();
  const { service } = t.start();
  service.ask([card()]);
  await service.answer(say(1));
  assert.equal(service.undo(ID(1)).ok, true);
  t.clock.now += 20_000;
  await service.deliver(t.paseo);
  assert.equal(t.host.calls.length, 0);
  assert.equal((await service.list()).cards.length, 1);
  await service.answer(say(2));
  await service.deliver(t.paseo);
  assert.match(service.undo(ID(2)).message, /already sent/);
});
test("a restart in the undo time delivers it once; a restart after the delivery sends nothing", async () => {
  const t = setup();
  const first = t.start().service;
  first.ask([card()]);
  await first.answer(say(1));
  await t.start().service.deliver(t.paseo);
  t.clock.now += 60_000;
  await t.start().service.deliver(t.paseo);
  assert.equal(t.host.calls.length, 1);
});
test("a crash in the middle of a send repeats the same message id, so the owner gets one copy", async () => {
  const t = setup();
  t.host.fail = { after: new Error("socket closed") };
  const first = t.start();
  first.service.ask([card()]);
  await first.service.answer(say(1));
  await first.service.deliver(t.paseo);
  assert.equal(first.store.get(ID(1)).delivery.state, "sending");
  t.host.fail = null;
  t.clock.now += 60_000;
  const second = t.start();
  assert.equal((await second.service.deliver(t.paseo)).delivered, 1);
  assert.deepEqual(
    t.host.calls.map((c) => c.messageId),
    [ID(1), ID(1)],
  );
  assert.equal(t.host.received.size, 1);
});
test("a busy owner is tried again; an unclear result is never sent again", async () => {
  const t = setup();
  const { service, store } = t.start();
  service.ask([card()]);
  await service.answer(say(1));
  t.host.fail = { before: Object.assign(new Error("busy"), { code: "PROVENANCE_REFUSED" }) };
  assert.deepEqual(await service.deliver(t.paseo), { delivered: 0, waiting: 1, unclear: 0 });
  t.host.fail = { before: new Error("agent_request_outcome_unknown") };
  t.clock.now += 60_000;
  assert.deepEqual(await service.deliver(t.paseo), { delivered: 0, waiting: 0, unclear: 1 });
  t.host.fail = null;
  t.clock.now += 60_000;
  await service.deliver(t.paseo);
  assert.equal(t.host.received.size, 0);
  assert.equal(store.get(ID(1)).delivery.state, "unknown");
});
test("a managed owner gets it through the controller queue, never as a plain message", async () => {
  const t = setup({ rows: [{ id: OWNER, mode: "delegated", generation: 4 }] });
  const { service } = t.start();
  service.ask([card()]);
  await service.answer(say(1));
  await service.deliver(t.paseo);
  assert.equal(t.host.calls.length, 0);
  assert.equal(t.host.queue.length, 1);
  assert.equal(t.host.queue[0].messageId, ID(1));
  assert.equal(t.host.queue[0].expectedGeneration, 4);
});
test("an attempt with no result is not repeated on another route", async () => {
  const t = setup();
  t.host.fail = { after: new Error("socket closed") };
  const { service, store } = t.start();
  service.ask([card()]);
  await service.answer(say(1));
  await service.deliver(t.paseo);
  t.state.rows = [{ id: OWNER, mode: "delegated", generation: 1 }];
  t.clock.now += 60_000;
  await service.deliver(t.paseo);
  assert.equal(t.host.queue.length, 0);
  assert.equal(store.get(ID(1)).delivery.state, "unknown");
});
test("the same answer twice is one answer; a second answer for the card is refused", async () => {
  const { service, store } = setup().start();
  service.ask([card()]);
  await service.answer(say(1));
  assert.equal((await service.answer(say(1))).ok, true);
  assert.match((await service.answer(say(2, { choice: "no" }))).message, /closed|already/);
  assert.equal(store.answered().length, 1);
});
test("a torn last line in the log loses nothing before it and nothing after it", async () => {
  const t = setup();
  const first = t.start();
  first.service.ask([card(), card("second")]);
  await first.service.answer(say(1));
  fs.appendFileSync(path.join(t.home, "for-you", "answers.jsonl"), '{"type":"answ');
  const second = t.start();
  await second.service.answer(say(2, { cardId: "second" }));
  assert.equal(t.start().store.answered().length, 2);
});

const packet = (over = {}) => ({
  id: ID(50),
  revision: 3,
  state: "open",
  askedOf: "human",
  action: { type: "none" },
  title: "Where do practice copies live?",
  situation: "A practice copy lets us try a change first.",
  options: [
    { id: "keep", title: "Keep them here", summary: "Nothing changes.", destructive: false },
    { id: "drop", title: "Delete them", summary: "The copies go away.", destructive: true },
  ],
  recommendation: { optionId: "keep", why: "It is ready." },
  createdAt: "2026-01-02T03:04:05Z",
  ...over,
});
const withDecision = (p, choose) => ({
  inbox: async () => ({
    items: [
      { key: `decision-${p.id}`, source: "decision", urgency: "now", ref: `decision:${p.id}` },
    ],
    stale: false,
    partial: false,
  }),
  decision: async () => ({ decision: p }),
  choose,
});
test("a Command Centre decision is a card, and its answer goes to the decision record", async () => {
  const chosen = [];
  const t = setup({
    inbox: withDecision(packet(), async (input) => {
      chosen.push(input);
      return { ok: true, message: null };
    }),
  });
  // A restart between the list and the answer: the route is read again.
  const { cards } = await t.start().service.list();
  assert.equal(cards[0].question, "Where do practice copies live?");
  assert.equal(cards[0].options[0].recommended, true);
  assert.match(cards[0].options[1].result, /hard to undo/);
  const { service } = t.start();
  await service.answer(say(1, { cardId: cards[0].id, choice: "drop", words: "do it" }));
  await service.deliver(t.paseo);
  assert.equal(t.host.calls.length, 0);
  assert.equal(chosen.length, 1);
  assert.deepEqual(
    [chosen[0].optionId, chosen[0].expectedRevision, chosen[0].confirmDestructive, chosen[0].note],
    ["drop", 3, true, "do it"],
  );
});
test("a decision that changed puts the question back with the reason", async () => {
  const t = setup({
    inbox: withDecision(packet(), async () => ({ ok: false, message: "Changed since you looked" })),
  });
  const { service } = t.start();
  const { cards } = await service.list();
  await service.answer(say(1, { cardId: cards[0].id, choice: "keep" }));
  await service.deliver(t.paseo);
  const again = await service.list();
  assert.equal(again.cards[0].returned, "Changed since you looked");
  assert.equal(again.waiting, 0);
});
test("an approval that needs a paired device is counted, not shown as a card", async () => {
  const t = setup({ inbox: withDecision(packet({ action: { type: "promotion" } }), null) });
  const list = await t.start().service.list();
  assert.deepEqual([list.cards.length, list.needDevice], [0, 1]);
});
test("a failed inbox read says so and keeps the filed cards", async () => {
  const t = setup({ inbox: { inbox: async () => Promise.reject(new Error("down")) } });
  const { service } = t.start();
  service.ask([card()]);
  const list = await service.list();
  assert.equal(list.cards.length, 1);
  assert.match(list.gap, /could not be read/);
});
