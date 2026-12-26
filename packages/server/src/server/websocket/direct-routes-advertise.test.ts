import { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import pino from "pino";
import { afterEach, expect, test, vi } from "vitest";
import { createTestPaseoDaemon } from "../test-utils/paseo-daemon.js";

afterEach(() => vi.unstubAllEnvs());

// The daemon must hand the routes to the socket server, which it builds after the device login.
test.each([
  ["1", true],
  ["0", false],
])(
  "existing devices %s: the signed-in client learns the direct routes: %s",
  async (on, told) => {
    vi.stubEnv("FULCRA_EXISTING_DEVICES", on);
    const daemon = await createTestPaseoDaemon({
      relayEnabled: true,
      relayEndpoint: "127.0.0.1:1",
      relayUseTls: false,
      directRoutesAdvertise: [{ host: "10.99.0.1", port: 6767 }],
      logger: pino({ level: "silent" }),
    });
    const client = new DaemonClient({
      url: `ws://127.0.0.1:${daemon.port}/ws`,
      clientId: "cid_routes",
      clientType: "cli",
      reconnect: { enabled: false },
    });
    try {
      await client.connect();
      const info = client.getLastServerInfoMessage();
      expect(info?.directRoutes).toEqual(
        told ? [{ kind: "lan", endpoint: "10.99.0.1:6767" }] : undefined,
      );
      expect(info?.features?.directDeviceLogin).toBe(told ? true : undefined);
    } finally {
      await client.close();
      await daemon.close();
    }
  },
  60_000,
);
