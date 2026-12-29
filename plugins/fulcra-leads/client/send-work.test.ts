import { expect, it, vi } from "vitest";
import type { AgentRef, PluginPaseoApi } from "@getpaseo/plugin/client";
import { createWorkSender } from "./send-work.js";

const lead: AgentRef = { kind: "agent", hostId: "remote", id: "a", key: "remote/a" };
function setup() {
  const send = vi.fn(async (_text: string, _options: { messageId: string }) => {});
  const ref = vi.fn(() => ({ send }));
  const paseo = { agents: { ref } } as unknown as PluginPaseoApi;
  return { send, ref, submit: createWorkSender().bind(null, paseo, lead) };
}

it("routes two fast taps to one message on the lead's computer", async () => {
  const { send, ref, submit } = setup();
  await Promise.all([submit("work", true), submit("work", true)]);
  expect(ref).toHaveBeenCalledWith(lead);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(
    "work",
    expect.objectContaining({ messageId: expect.any(String) }),
  );
});
it("queues work without replacing a running turn", async () => {
  const { send, submit } = setup();
  await submit("work", true);
  expect(send).toHaveBeenCalledWith(
    "work",
    expect.objectContaining({ activeTurnBehavior: "queue" }),
  );
});
it("reuses each text’s ID even after another submission times out", async () => {
  const { send, submit } = setup();
  send.mockRejectedValue(new Error("timeout"));
  for (const text of ["first", "first", "second", "first"]) {
    await expect(submit(text, true)).rejects.toThrow("timeout");
  }
  const [first, retry, changed, originalAgain] = send.mock.calls.map(
    ([, options]) => options.messageId,
  );
  expect(retry).toBe(first);
  expect(changed).not.toBe(first);
  expect(originalAgain).toBe(first);
});
it("skips offline leads and empty messages", async () => {
  const { ref, submit } = setup();
  await submit("work", false);
  await submit("  ", true);
  expect(ref).not.toHaveBeenCalled();
});
