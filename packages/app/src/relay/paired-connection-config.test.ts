import { describe, expect, it } from "vitest";
import { relayConnectionFromOffer } from "@/types/host-connection";
import { relaySignIn } from "./paired-connection-config";

const key = "a".repeat(43) + "=";
const base = {
  id: "relay:relay.test:443",
  type: "relay" as const,
  relayEndpoint: "relay.test:443",
  daemonPublicKeyB64: key,
};

describe("relaySignIn", () => {
  it("shows the old device key for a route that 0.2.48 paired", () => {
    const signIn = relaySignIn({ ...base, deviceId: "dev_abcdefghijklmnop" }, "srv_old");

    expect(signIn.e2ee?.getDeviceKeyPair).toBeTypeOf("function");
    expect(signIn.deviceAuth).toBeUndefined();
  });

  it("shows its own credential and the claim for a route from a new link", () => {
    const connection = relayConnectionFromOffer({
      v: 2,
      serverId: "srv_new",
      daemonPublicKeyB64: key,
      relay: { endpoint: "relay.test:443" },
      pairing: {
        id: "offer_1",
        secret: "made-up-secret",
        expiresAt: "2030-01-01T00:00:00.000Z",
      },
    });
    const signIn = relaySignIn(connection, "srv_new");

    expect(signIn.deviceAuth?.claim).toEqual({ id: "offer_1", secret: "made-up-secret" });
    expect(signIn.e2ee?.getDeviceKeyPair).toBeUndefined();
  });

  it("shows no device key on a route without a device id", () => {
    expect(relaySignIn(base, "srv_other").e2ee?.getDeviceKeyPair).toBeUndefined();
  });

  it("asks for no device key on a route that only speaks the protected handshake", () => {
    const signIn = relaySignIn({ ...base, minimumSecurityMode: "protected" }, "srv_new");

    expect(signIn.e2ee?.getDeviceKeyPair).toBeUndefined();
    expect(signIn.deviceAuth).toBeUndefined();
  });
});
