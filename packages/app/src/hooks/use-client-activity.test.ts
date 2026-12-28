// @vitest-environment jsdom
import { DaemonClient, type DaemonTransport } from "@getpaseo/client/internal/daemon-client";
import { renderHook } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { useClientActivity } from "./use-client-activity";
import { HEARTBEAT_INTERVAL_MS } from "./client-activity-tracker";

async function connectRoute() {
  let open!: () => void;
  let receive!: (data: unknown, isBinary: boolean) => void;
  const heartbeats: string[] = [];
  const transport: DaemonTransport = {
    send(data) {
      if (typeof data !== "string") return;
      const frame = JSON.parse(data);
      if (frame.type === "ping") receive(JSON.stringify({ type: "pong" }), false);
      if (frame.type === "session" && frame.message.type === "client_heartbeat") {
        heartbeats.push(frame.message.focusedAgentId);
      }
    },
    close() {},
    onOpen(handler) {
      open = handler;
      return () => {};
    },
    onMessage(handler) {
      receive = handler;
      return () => {};
    },
    onClose: () => () => {},
    onError: () => () => {},
  };
  const client = new DaemonClient({
    url: "ws://test",
    clientId: "activity-test",
    suppressSendErrors: true,
    transportFactory: () => transport,
  });
  const connected = client.connect();
  open();
  receive(
    JSON.stringify({
      type: "session",
      message: {
        type: "status",
        payload: { status: "server_info", serverId: "host", hostname: null, version: null },
      },
    }),
    false,
  );
  await connected;
  return { client, heartbeats };
}

test("heartbeats follow a replacement connection for the same host", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const first = await connectRoute();
  const next = await connectRoute();
  const { rerender, unmount } = renderHook(
    ({ client, focus }) =>
      useClientActivity({ client, focusedAgentId: focus, focusedTerminalId: null }),
    { initialProps: { client: first.client, focus: "agent" } },
  );
  try {
    expect(first.heartbeats).toEqual(["agent"]);
    await first.client.close();
    rerender({ client: next.client, focus: "agent" });
    expect.soft(next.heartbeats).toEqual(["agent"]);

    vi.advanceTimersByTime(HEARTBEAT_INTERVAL_MS);
    expect.soft(next.heartbeats).toEqual(["agent", "agent"]);

    rerender({ client: next.client, focus: "another-agent" });
    expect(next.heartbeats).toEqual(["agent", "agent", "another-agent"]);
  } finally {
    unmount();
    await first.client.close();
    await next.client.close();
    vi.useRealTimers();
  }
});
