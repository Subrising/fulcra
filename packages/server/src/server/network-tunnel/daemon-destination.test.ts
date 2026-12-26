import { EventEmitter } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import pino from "pino";
import { describe, expect, test, vi } from "vitest";
import {
  decodeNetworkTunnelFrame,
  encodeNetworkTunnelFrame,
  type DecodedNetworkTunnelFrame,
} from "@getpaseo/protocol/network-tunnel";
import { isDaemonDestination, NetworkTunnelService } from "./index.js";

// FULCRA(pairing): finding L3. A tunnel to the daemon would arrive there as a local owner.

const at = (address: string) => [
  { address, family: address.includes(":") ? (6 as const) : (4 as const) },
];
const own = Object.values(networkInterfaces())
  .flatMap((entries) => entries ?? [])
  .map((entry) => entry.address);

describe("a tunnel to the daemon itself", () => {
  test.each(["127.0.0.1", "127.9.9.9", "::1", "::ffff:127.0.0.1", "0.0.0.0", "::"])(
    "%s on a daemon port is refused",
    (address) => {
      expect(isDaemonDestination(at(address), 6767, [6767])).toBe(true);
    },
  );

  test("an address of one of the interfaces on a daemon port is refused", () => {
    const open = own.filter((address) => !isDaemonDestination(at(address), 6767, [6767]));
    expect(open.length).toBe(0);
  });

  test("other ports and other computers stay open", () => {
    expect(isDaemonDestination(at("127.0.0.1"), 3000, [6767])).toBe(false);
    expect(isDaemonDestination(at("192.0.2.10"), 6767, [6767])).toBe(false);
  });

  test("the service does not dial it", async () => {
    let dialled = 0;
    const server = createServer((socket) => {
      dialled++;
      socket.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    const frames: DecodedNetworkTunnelFrame[] = [];
    const events = new EventEmitter();
    const service = new NetworkTunnelService({
      refuses: (addresses, target) => isDaemonDestination(addresses, target, [port]),
    });
    service.attachTunnelSocket(
      {
        readyState: 1,
        bufferedAmount: 0,
        send: (data: unknown, done?: () => void) => {
          if (typeof data !== "string") frames.push(decodeNetworkTunnelFrame(data as Uint8Array));
          done?.();
        },
        close: () => {},
        terminate: () => {},
        on: (event: string, listener: (...args: unknown[]) => void) => events.on(event, listener),
        once: (event: string, listener: (...args: unknown[]) => void) =>
          events.once(event, listener),
      },
      { principalId: "device:made-up", logger: pino({ level: "silent" }) },
    );
    events.emit(
      "message",
      Buffer.from(encodeNetworkTunnelFrame({ type: "open", streamId: 1, host: "localhost", port })),
      true,
    );
    await vi.waitFor(() => expect(frames.length).toBeGreaterThan(0));
    service.close();
    server.close();
    expect(frames[0].type).toBe("close");
    expect(dialled).toBe(0);
  });
});
