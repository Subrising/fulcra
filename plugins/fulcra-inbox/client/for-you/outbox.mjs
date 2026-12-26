// Answers on this device. An answer is saved here before anything is sent, and it stays until the host has it. The
// same id is sent every time, so a lost reply cannot make a second answer. Nothing here talks to the network itself.
import { UNDO_MS } from "../../shared/for-you/card.mjs";

export const OUTBOX_KEY = "fulcra.for-you.outbox.v1";
export const CARDS_KEY = "fulcra.for-you.cards.v1";

/**
 * `storage` is { get(key), set(key, value) }, both may be async. `remote` is { answer(entry), undo(id) }; a throw means
 * "no connection" and keeps the entry, an { ok: false } is the host's own refusal and ends it.
 */
export function createOutbox({ storage, scope, remote, now = Date.now, onChange = () => {} }) {
  const key = `${OUTBOX_KEY}:${scope}`;
  let entries = [],
    offline = false,
    storageFailed = false,
    flushing = null,
    again = false,
    saving = Promise.resolve();
  const save = () => {
    const value = JSON.stringify(entries);
    saving = saving
      .then(() => storage.set(key, value))
      .then(
        () => (storageFailed = false),
        () => (storageFailed = true),
      );
    onChange();
    return saving;
  };
  const closed = new Map();
  const drop = (id) => {
    entries = entries.filter((e) => e.id !== id);
  };
  const loaded = Promise.resolve()
    .then(() => storage.get(key))
    .then((raw) => {
      const saved = raw ? JSON.parse(raw) : [];
      if (Array.isArray(saved)) {
        const have = new Set(entries.map((e) => e.id));
        entries = [
          ...saved.filter((e) => e && typeof e.id === "string" && !have.has(e.id)),
          ...entries,
        ];
      }
      onChange();
      return undefined;
    })
    .catch(() => {});

  // oxlint-disable-next-line complexity -- one ordered sequence of checks, kept as it runs
  async function run() {
    await loaded;
    const refused = [];
    for (const entry of entries.slice()) {
      const live = () => entries.find((e) => e.id === entry.id);
      try {
        if (live()?.undone && !live().attempted) {
          drop(entry.id);
          await save();
        } else if (live() && !live().sent && !live().undone) {
          // Saved before the send: after a crash the host may have it, so only a real undo can take it back.
          live().attempted = true;
          await save();
          const { id, cardId, choice, words, marks, undoUntil } = live();
          const r = await remote.answer({
            id,
            cardId,
            choice,
            words,
            marks,
            // One second more than the button shows, so an undo on the last moment still arrives in time.
            undoMs: Math.max(0, undoUntil - now()) + (undoUntil > now() ? 1000 : 0),
          });
          offline = false;
          if (!r.ok) {
            // oxlint-disable-next-line max-depth -- a split would move the checks away from the loop they guard
            if (!live()?.undone) refused.push({ entry: live() ?? entry, message: r.message });
            drop(entry.id);
          } else if (live()) live().sent = true;
          await save();
        }
        if (live()?.undone) {
          const r = await remote.undo(entry.id);
          offline = false;
          if (!r.ok) refused.push({ entry: live() ?? entry, message: r.message, sent: true });
          drop(entry.id);
          await save();
        } else if (live()?.sent && live().undoUntil <= now()) {
          closed.set(entry.cardId, now());
          drop(entry.id);
          await save();
        }
      } catch {
        offline = true;
        onChange();
        break;
      }
    }
    return refused;
  }
  return {
    loaded,
    entries: () => entries,
    /** Cards with an answer. A list that was read before the answer closed must not show the question again. */
    hides: (cardId, listReadAt = 0) =>
      entries.some((e) => e.cardId === cardId && !e.undone) ||
      (closed.get(cardId) ?? -1) >= listReadAt,
    waiting: () => entries.filter((e) => !e.sent && !e.undone).length,
    offline: () => offline,
    storageFailed: () => storageFailed,
    add(entry) {
      const full = {
        ...entry,
        undoUntil: now() + UNDO_MS,
        attempted: false,
        sent: false,
        undone: false,
      };
      entries = [...entries, full];
      void save();
      return full;
    },
    /** True when the answer never left the device, or the host is told to drop it on the next flush. */
    undo(id) {
      const entry = entries.find((e) => e.id === id);
      if (!entry) return false;
      // A send that started may already be on the host, so the host must hear about the undo.
      if (!entry.attempted) drop(id);
      else entry.undone = true;
      void save();
      return true;
    },
    /** Sends what waits, in order. A call during a pass gets one more pass, for what was added since. */
    flush() {
      if (flushing) {
        again = true;
        return flushing;
      }
      flushing = (async () => {
        const refused = [];
        do {
          again = false;
          refused.push(...(await run()));
        } while (again && !offline);
        return refused;
      })().finally(() => (flushing = null));
      return flushing;
    },
    settled: () => saving,
  };
}
