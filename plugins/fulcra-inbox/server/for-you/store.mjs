// For you, on disk. A card is one file. Every answer goes to an append-only log, flushed to the disk, before anything
// else happens, so a crash cannot lose it. The log is also the delivery record: the answer id is the message id for
// every attempt, so a restart repeats an attempt with the same identity and the receiver drops the copy.
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { answerProblem, checkCard, UNDO_MS } from "../../shared/for-you/card.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const MAX_CARDS = 200;
/** States that end an answer's delivery. "retry" and "sending" are tried again with the same id. */
const SETTLED = new Set(["delivered", "unknown", "returned"]);

export function createForYouStore({ root, now = Date.now }) {
  const dir = () => {
    const base = path.join(typeof root === "function" ? root() : root, "for-you");
    fs.mkdirSync(path.join(base, "cards"), { recursive: true, mode: 0o700 });
    return base;
  };
  const logFile = () => path.join(dir(), "answers.jsonl");
  let cache = null;

  // The log is read again only when its size changed. A torn last line (a crash in the middle of a write) is skipped.
  function answers() {
    const file = logFile();
    const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
    if (cache && cache.file === file && cache.size === size) return cache.answers;
    const map = new Map();
    for (const line of size ? fs.readFileSync(file, "utf8").split("\n") : []) {
      if (!line.trim()) continue;
      let event;
      try {
        event = JSON.parse(line);
      } catch {
        continue;
      }
      if (event.type === "answer" && !map.has(event.id))
        map.set(event.id, { ...event, undone: false, delivery: null });
      const known = map.get(event.id);
      if (!known) continue;
      if (event.type === "undo") known.undone = true;
      if (event.type === "delivery")
        known.delivery = {
          state: event.state,
          at: event.at,
          reason: event.reason ?? null,
          path: event.path ?? null,
        };
    }
    cache = { file, size, answers: map };
    return map;
  }
  function append(event) {
    const file = logFile();
    const fd = fs.openSync(file, "a+", 0o600);
    try {
      const { size } = fs.fstatSync(fd);
      const last = Buffer.alloc(1);
      if (size) fs.readSync(fd, last, 0, 1, size - 1);
      const start = size && last.toString() !== "\n" ? "\n" : "";
      fs.writeSync(fd, `${start}${JSON.stringify(event)}\n`);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    cache = null;
  }
  const liveAnswer = (cardId) =>
    [...answers().values()].findLast(
      (a) => a.cardId === cardId && !a.undone && a.delivery?.state !== "returned",
    ) ?? null;

  return {
    /** Every open card that passes the gate, oldest ask first. */
    cards() {
      const folder = path.join(dir(), "cards"),
        out = [];
      for (const name of fs.readdirSync(folder)) {
        if (!name.endsWith(".json")) continue;
        try {
          const card = JSON.parse(fs.readFileSync(path.join(folder, name), "utf8"));
          if (`${card.id}.json` === name && !checkCard(card).length && !liveAnswer(card.id))
            out.push(card);
        } catch {
          /* an unreadable file is not a card */
        }
      }
      return out
        .sort((a, b) => Date.parse(a.askedAt) - Date.parse(b.askedAt) || a.id.localeCompare(b.id))
        .slice(0, MAX_CARDS);
    },
    card(id) {
      return this.cards().find((c) => c.id === id) ?? null;
    },
    /** All cards or none: one refused card stops the write, and each reason names its card. */
    ask(cards) {
      const refused = cards.flatMap((card, i) => {
        const reasons = checkCard(card);
        if (!reasons.length && liveAnswer(card.id))
          reasons.push("This card already has an answer. Use a new id for a new question");
        return reasons.length ? [{ card: String(card?.id ?? `card ${i + 1}`), reasons }] : [];
      });
      if (new Set(cards.map((c) => c?.id)).size !== cards.length)
        refused.push({ card: "the file", reasons: ["Two cards have the same id"] });
      if (!refused.length) {
        const ids = new Set([...this.cards(), ...cards].map((c) => c.id));
        if (ids.size > MAX_CARDS)
          refused.push({ card: "the file", reasons: [`More than ${MAX_CARDS} cards would wait`] });
      }
      if (refused.length) return { ok: false, refused };
      for (const card of cards) {
        const file = path.join(dir(), "cards", `${card.id}.json`),
          temporary = `${file}.${randomUUID()}`;
        fs.writeFileSync(temporary, `${JSON.stringify(card, null, 2)}\n`, { mode: 0o600 });
        fs.renameSync(temporary, file);
      }
      return { ok: true, refused: [] };
    },
    /**
     * Writes the answer. The same id again is the same answer, so a phone that lost the reply can send it again.
     * `route` says where it goes: a session, or a Command Centre record.
     */
    answer({ id, card, route, choice, words, marks, undoMs = UNDO_MS, via = null }) {
      if (!UUID.test(id)) return { ok: false, message: "The answer has no valid id." };
      const known = answers().get(id);
      if (known) return { ok: true, message: null, undoUntil: known.undoUntil };
      if (!card) return { ok: false, message: "This question is closed." };
      if (liveAnswer(card.id))
        return { ok: false, message: "This question already has an answer." };
      const body = { choice, words: words?.trim() || null, marks };
      const problem = answerProblem(card, body);
      if (problem) return { ok: false, message: problem };
      const at = now(),
        undoUntil = at + Math.min(Math.max(0, undoMs), UNDO_MS + 2000);
      const { id: cardId, project, question, options, media = [], kind } = card;
      append({
        type: "answer",
        id,
        cardId,
        at: new Date(at).toISOString(),
        undoUntil,
        ...body,
        via,
        route,
        card: { id: cardId, project, kind, question, options, media },
      });
      return { ok: true, message: null, undoUntil };
    },
    undo(id) {
      const known = answers().get(id);
      if (!known || known.undone) return { ok: true, message: null };
      if (known.delivery)
        return { ok: false, message: "Too late to undo. The answer is already sent." };
      append({ type: "undo", id, at: new Date(now()).toISOString() });
      return { ok: true, message: null };
    },
    /** Answers whose undo time ended and whose delivery has no final result. */
    due() {
      return [...answers().values()].filter(
        (a) => !a.undone && a.undoUntil <= now() && !(a.delivery && SETTLED.has(a.delivery.state)),
      );
    },
    /** The next moment an answer becomes due, or null. */
    nextDue() {
      const times = [...answers().values()]
        .filter((a) => !a.undone && !a.delivery)
        .map((a) => a.undoUntil);
      return times.length ? Math.min(...times) : null;
    },
    /** `path` is the route an attempt used. An attempt with an unclear result may only be repeated on the same one. */
    record(id, state, { reason = null, path: route = null } = {}) {
      const before = answers().get(id)?.delivery;
      if (!answers().has(id)) return;
      if (before && before.state === state && before.reason === reason && before.path === route)
        return;
      append({
        type: "delivery",
        id,
        state,
        reason,
        path: route,
        at: new Date(now()).toISOString(),
      });
    },
    get: (id) => answers().get(id) ?? null,
    /** Newest first. */
    answered: () => [...answers().values()].filter((a) => !a.undone).reverse(),
    liveAnswer,
  };
}
