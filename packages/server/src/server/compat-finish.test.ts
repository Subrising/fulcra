import { join } from "node:path";
import { readdir, readFile } from "node:fs/promises";
import { createTempDir, removeTempDir } from "../test-utils/temp-dir.js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createNoticeBridge,
  forwardedEvent,
  subscriberFor,
  type ForwardNotice,
} from "./compat-finish.js";
import type { SendAgentMessageRequest } from "@getpaseo/protocol/messages";

const parent = "11111111-1111-4111-8111-111111111111";
const worker = "22222222-2222-4222-8222-222222222222";
const line = parent + "@old";
const notice: ForwardNotice = {
  subscriberAgentId: line,
  targetAgentId: worker,
  messageId: "result",
  event: "finished",
  text: "DONE check complete",
};
let home: string;
beforeEach(async () => {
  home = await createTempDir("rollout-");
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await removeTempDir(home);
});
function fixture() {
  const lookup = vi.fn().mockResolvedValue({ id: worker, labels: { "fulcra.reports-to": line } });
  const route = vi.fn().mockResolvedValue({ agentId: parent, route: { host: "test" } });
  const host = vi.fn().mockResolvedValue({ serverId: "old", mainAssistantId: null });
  const send = vi.fn().mockResolvedValue({ agentId: parent, status: "queued", message: "queued" });
  const forward = createNoticeBridge(home, "new", lookup, { route, host, send });
  return { lookup, route, host, send, forward };
}
it("requires the rollout switch and excludes a relay-off sandbox", () => {
  const sender = { agentId: parent, serverId: "old" };
  vi.stubEnv("PASEO_RELAY_ENABLED", "true");
  vi.stubEnv("FULCRA_ROLLOUT_SENDS", undefined);
  expect(subscriberFor(sender, "new")).toBeNull();
  vi.stubEnv("FULCRA_ROLLOUT_SENDS", "1");
  expect(subscriberFor(sender, "new")).toBe(line);
  expect(subscriberFor(sender, "old")).toBe(parent);
  vi.stubEnv("PASEO_RELAY_ENABLED", "false");
  expect(subscriberFor(sender, "new")).toBeNull();
});

it("audit 02 remote results wake only for an identified forwarded result line", async () => {
  const { holdForwardedFinish } = await import("./compat-finish.js");
  expect(
    holdForwardedFinish("finished", "info\n<agent-response>\nDONE result\n</agent-response>"),
  ).toBe(false);
  expect(
    holdForwardedFinish("finished", "DONE title\n<agent-response>\nFYI\n</agent-response>"),
  ).toBe(true);
  expect(holdForwardedFinish("finished", "WAITING")).toBe(true);
  expect(
    holdForwardedFinish(
      "finished",
      "[notice forwarded from host source, session worker] finished\nDONE complete",
    ),
  ).toBe(false);
  expect(holdForwardedFinish("errored", "network")).toBe(false);
});
it.each(["wrong server", "stale line", "no route", "archived", "wrong parent"])(
  "blocks %s before sending",
  async (kind) => {
    const { lookup, route, host, send, forward } = fixture();
    if (kind === "wrong server") host.mockResolvedValue({ serverId: "elsewhere" });
    if (kind === "stale line") lookup.mockResolvedValue({ id: worker, labels: {} });
    if (kind === "no route") route.mockResolvedValue(null);
    if (kind === "archived")
      lookup.mockResolvedValue({
        id: worker,
        archivedAt: "now",
        labels: { "fulcra.reports-to": line },
      });
    if (kind === "wrong parent") route.mockResolvedValue({ agentId: worker, route: {} });
    await expect(forward(notice)).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  },
);
it.each(["finished", "errored", "permission-required", "closed"] as const)(
  "delivers %s once with a qualified sender",
  async (event) => {
    const { forward, send } = fixture();
    await forward({ ...notice, event });
    await forward({ ...notice, event });
    expect(send).toHaveBeenCalledTimes(1);
    const [{ sender, prompt, options }] = send.mock.calls[0]!;
    expect(options).toMatchObject({ steer: true, notifyOnFinish: false });
    expect(sender).toMatchObject({
      agentId: worker,
      serverId: "new",
      outboundParent: line,
      outboundServerOnly: "old",
    });
    const msg: SendAgentMessageRequest = {
      type: "send_agent_message_request",
      requestId: "check",
      sender,
      text: prompt,
      notifyOnFinish: false,
      agentId: parent,
    };
    expect(forwardedEvent(msg, parent, "old")).toBe(event);
    expect(forwardedEvent({ ...msg, sender: undefined }, parent, "old")).toBeUndefined();
    expect(forwardedEvent(msg, worker, "old")).toBeUndefined();
    const dir = join(home, "rollout-notices");
    expect(await readFile(join(dir, (await readdir(dir))[0]!), "utf8")).toBe("pending\nqueued\n");
  },
);
it("does not send twice when the result is uncertain", async () => {
  const { forward, send } = fixture();
  send.mockRejectedValueOnce(new Error("lost reply"));
  await expect(forward(notice)).rejects.toThrow("lost reply");
  await expect(forward(notice)).rejects.toThrow("earlier notice");
  expect(send).toHaveBeenCalledTimes(1);
});
it("protects a notice from simultaneous claimants", async () => {
  const { forward, send } = fixture();
  await Promise.allSettled([forward(notice), forward(notice)]);
  expect(send).toHaveBeenCalledTimes(1);
});
