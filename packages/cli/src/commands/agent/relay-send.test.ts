import { Command } from "commander";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { addSendOptions, runSendCommand } from "./send.js";

const client = vi.hoisted(() => ({
  sendAgentMessage: vi.fn(),
  waitForFinish: vi.fn(),
  close: vi.fn(async () => {}),
  getLastServerInfoMessage: () => ({
    serverId: "source",
    features: { agentSendReportingLines: true, agentSendReceipts: true },
  }),
  checkAgentMessageRoute: vi.fn(),
}));
const bridge = vi.hoisted(() => ({
  readSendRoute: vi.fn(),
  sshSend: vi.fn(),
  readRemoteSendHost: vi.fn(),
}));
vi.mock("../../utils/client.js", () => ({ connectToDaemon: async () => client }));
vi.mock("../../utils/send-route.js", () => bridge);
const missing = Object.assign(new Error("Missing"), { code: "AGENT_NOT_FOUND" });
const target = "11111111-1111-4111-8111-111111111111";
const sender = "22222222-2222-4222-8222-222222222222";
const send = (...args: string[]) => {
  const command = addSendOptions(new Command("send")).parse([target, ...args], { from: "user" });
  return runSendCommand(
    target,
    "Ready",
    { ...command.opts(), daemonTarget: { kind: "instance", home: "test" } },
    command,
  );
};
beforeEach(() => {
  vi.stubEnv("PASEO_AGENT_ID", undefined);
  vi.stubEnv("FULCRA_SEND_RELAYED", "1");
  client.sendAgentMessage.mockResolvedValue({ deliveryStatus: "queued" });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it.each(["queue", "steer"])("accepts the old %s switch and source checks", async (mode) => {
  const result = await send(
    "--from",
    sender + "@origin",
    "--outbound-server-only",
    "source",
    "--outbound-parent",
    target + "@source",
    "--" + mode,
    "--no-wait",
    "--no-notify-on-finish",
  );
  expect(result.data.status).toBe("queued");
  expect(client.sendAgentMessage).toHaveBeenCalledWith(
    target,
    "Ready",
    expect.objectContaining({
      sourceAgentId: sender,
      sourceAgentServerId: "origin",
      notifyOnFinish: false,
      activeTurnBehavior: mode,
      sender: {
        agentId: sender,
        serverId: "origin",
        outboundParent: target + "@source",
        outboundServerOnly: "source",
      },
    }),
  );
});
it("refuses conflicting modes and spoofed sources", async () => {
  await expect(send("--queue", "--steer")).rejects.toMatchObject({ code: "CONFLICTING_SEND_MODE" });
  vi.stubEnv("PASEO_AGENT_ID", "local");
  await expect(send("--from", sender + "@origin")).rejects.toMatchObject({ code: "INVALID_FROM" });
  expect(client.sendAgentMessage).not.toHaveBeenCalled();
});
it("does not relay when a wait fails after admission", async () => {
  vi.stubEnv("FULCRA_SEND_RELAYED", undefined);
  client.waitForFinish.mockRejectedValueOnce(missing);
  await expect(send()).rejects.toMatchObject({ code: "AGENT_NOT_FOUND" });
  expect(bridge.readSendRoute).not.toHaveBeenCalled();
});
it("refuses a second hop even for a confirmed miss", async () => {
  client.sendAgentMessage.mockRejectedValueOnce(missing);
  await expect(send("--no-wait")).rejects.toMatchObject({ code: "AGENT_NOT_FOUND" });
  expect(bridge.readSendRoute).not.toHaveBeenCalled();
});
it("uses a configured route only on a confirmed miss and never after a timeout", async () => {
  vi.stubEnv("FULCRA_SEND_RELAYED", undefined);
  client.sendAgentMessage
    .mockRejectedValueOnce(new Error("timeout"))
    .mockRejectedValueOnce(missing);
  bridge.readSendRoute.mockResolvedValue({ agentId: target, route: { host: "other" } });
  bridge.readRemoteSendHost.mockResolvedValue({ serverId: "other" });
  bridge.sshSend.mockResolvedValue({ status: "held", agentId: target, message: "held" });
  await expect(send("--no-wait")).rejects.toMatchObject({ code: "SEND_FAILED" });
  expect(bridge.readSendRoute).not.toHaveBeenCalled();
  expect((await send("--no-wait")).data.status).toBe("held");
  expect(bridge.sshSend).toHaveBeenCalledTimes(1);
});
