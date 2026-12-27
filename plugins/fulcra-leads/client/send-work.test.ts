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
  expect(send).toHaveBeenCalledWith("work", { messageId: expect.any(String) });
});
it("reuses the ID after a timeout until the text changes", async () => {
  const { send, submit } = setup();
  send.mockRejectedValue(new Error("timeout"));
  for (const text of ["first", "first", "second"]) {
    await expect(submit(text, true)).rejects.toThrow("timeout");
  }
  const [first, retry, changed] = send.mock.calls.map(([, options]) => options.messageId);
  expect(retry).toBe(first);
  expect(changed).not.toBe(first);
});
it("skips offline leads and empty messages", async () => {
  const { ref, submit } = setup();
  await submit("work", false);
  await submit("  ", true);
  expect(ref).not.toHaveBeenCalled();
});
