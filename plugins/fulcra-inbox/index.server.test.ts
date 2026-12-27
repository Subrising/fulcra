import { describe, it, expect, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { registerInbox } from "./index.server.js";
import { createForYouStore } from "./server/for-you/store.mjs";
import { fixtureCards } from "./screens/for-you/fixtures.mjs";

it("registers only Command Centre while question review is off", () => {
  const handle = vi.fn();
  registerInbox({ handle } as never, createForYouStore({ root: tmpdir() }));
  expect(handle.mock.calls.map(([rpc]) => rpc.name)).toEqual(["organization.centre"]);
});

function setup() {
  const root = mkdtempSync(path.join(tmpdir(), "fulcra-inbox-"));
  const store = createForYouStore({ root });
  const send = vi.fn().mockResolvedValue(undefined);
  const ref = vi.fn(() => ({ send }));
  const handlers = new Map();
  registerInbox(
    {
      handle(rpc, fn) {
        handlers.set(rpc.name, fn);
      },
    } as never,
    store,
    true,
  );
  const invoke = (method: string, data = {}) =>
    handlers.get("organization.for-you." + method)(data, { paseo: { agents: { ref } } });
  const card = fixtureCards("https://example.org/files").decide;
  expect(invoke("ask", { cards: [card] }).ok).toBe(true);
  const answer = {
    id: "00000000-0000-4000-8000-000000000009",
    cardId: card.id,
    choice: "yes",
    words: null,
    marks: [],
    undoMs: 0,
  };
  return { invoke, answer, send, ref, card, store };
}

describe("For you delivery", () => {
  it("keeps routing on the host and delivers concurrent identical answers once", async () => {
    const { invoke, answer, send, ref, card } = setup();
    expect(invoke("list").cards[0].owner).toEqual({ name: card.owner.name });
    expect(invoke("answer", answer).ok).toBe(true);
    expect(invoke("answer", answer).ok).toBe(true);
    expect(invoke("answer", { ...answer, cardId: "other" }).ok).toBe(false);
    await Promise.all([invoke("deliver"), invoke("deliver")]);
    expect(ref).toHaveBeenCalledWith(card.owner.sessionId);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(expect.any(String), {
      messageId: answer.id,
      activeTurnBehavior: "steer",
    });
  });
  it("does not send an answer after undo", async () => {
    const { invoke, answer, send } = setup();
    expect(invoke("answer", { ...answer, undoMs: 8000 }).ok).toBe(true);
    expect(invoke("undo", { id: answer.id }).ok).toBe(true);
    expect((await invoke("deliver")).delivered).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });
  it("keeps an uncertain receipt after reconnect without repeating the send", async () => {
    const { invoke, answer, send } = setup();
    send.mockRejectedValueOnce(new Error("connection lost"));
    expect(invoke("answer", answer).ok).toBe(true);
    expect((await invoke("deliver")).unclear).toBe(1);
    expect((await invoke("deliver")).delivered).toBe(0);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("does not replay an interrupted write", async () => {
    const { invoke, answer, send, store } = setup();
    expect(invoke("answer", answer).ok).toBe(true);
    store.record(answer.id, "sending", { path: "send" });
    expect((await invoke("deliver")).unclear).toBe(1);
    expect(send).not.toHaveBeenCalled();
  });
});
