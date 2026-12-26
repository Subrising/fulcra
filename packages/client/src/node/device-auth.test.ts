import { describe, expect, test } from "vitest";
import { hostDeviceAuth } from "./device-auth.js";

const link = (daemonPublicKeyB64: string, serverId = "srv_made_up") =>
  `https://app.paseo.sh/#offer=${Buffer.from(
    JSON.stringify({
      v: 2,
      serverId,
      daemonPublicKeyB64,
      relay: { endpoint: "127.0.0.1:1" },
      pairing: { id: "i", secret: "s", expiresAt: "2030-01-01T00:00:00.000Z" },
    }),
  ).toString("base64url")}`;
const secret = new Uint8Array(32).fill(7);
const credential = (connection: string) =>
  hostDeviceAuth(connection, secret).deviceAuth?.credential;

describe("device credential for a pairing link", () => {
  test("is the same for the same host and differs for another host key", () => {
    expect(credential(link("key-one"))).toBe(credential(link("key-one")));
    expect(credential(link("key-two"))).not.toBe(credential(link("key-one")));
    expect(credential(link("key-one", "srv_other"))).not.toBe(credential(link("key-one")));
  });
});
