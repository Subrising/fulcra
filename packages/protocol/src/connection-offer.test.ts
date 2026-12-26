import { describe, expect, it } from "vitest";
import {
  ConnectionOfferSchema,
  ConnectionOfferV2Schema,
  ConnectionOfferV3Schema,
  decodeOfferFragmentPayload,
  encodeConnectionOffer,
  parseConnectionOffer,
  parseConnectionOfferFromUrl,
} from "./connection-offer.js";
<<<<<<< HEAD
const offer = {
  v: 3,
  serverId: "srv_fixture",
  daemonPublicKeyB64: Buffer.alloc(32, 1).toString("base64"),
  relay: { endpoint: "127.0.0.1:8787", useTls: false },
  pairing: { id: "A".repeat(22), secret: "B".repeat(43), expiresAt: "2099-01-01T00:00:00.000Z" },
};
describe("v3 pairing offer", () => {
  it("round-trips an out-of-band Fulcra link", () => {
    const encoded = Buffer.from(JSON.stringify(offer)).toString("base64url");
    expect(parseConnectionOfferFromUrl(`fulcra://pair#offer=${encoded}`)).toEqual(offer);
    expect(decodeOfferFragmentPayload(encoded)).toEqual(offer);
=======

const VALID_ROUTE_ID = "rt-2nrmx77olntinarpfhkhs7win5pheswrd3tjcup6foc3uqkiz4dq";

function encodeBase64UrlNoPadUtf8(input: string): string {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

describe("connection offer", () => {
  it("decodes base64url JSON payloads", () => {
    const payload = {
      v: 2,
      serverId: "server-123",
      daemonPublicKeyB64: "pubkey",
      relay: { endpoint: "relay.paseo.sh:443" },
    };

    expect(decodeOfferFragmentPayload(encodeBase64UrlNoPadUtf8(JSON.stringify(payload)))).toEqual(
      payload,
    );
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  });
  it("refuses v2 with an update instruction", () =>
    expect(() => ConnectionOfferSchema.parse({ ...offer, v: 2 })).toThrow("Update Fulcra"));
  it("refuses public relays without TLS", () =>
    expect(() =>
      ConnectionOfferSchema.parse({
        ...offer,
        relay: { endpoint: "relay.example.com:80", useTls: false },
      }),
    ).toThrow("secure connection"));
  it("rejects unexpected credential fields", () =>
    expect(() =>
      ConnectionOfferSchema.parse({ ...offer, pairing: { ...offer.pairing, extra: true } }),
    ).toThrow());
  it("returns null without an offer", () =>
    expect(parseConnectionOfferFromUrl("fulcra://pair")).toBeNull());
});

<<<<<<< HEAD
it("does not expose raw credentials in offer decode errors", () => {
  const secret = "PAIRING_SECRET_SENTINEL_DO_NOT_LOG";
  for (const raw of [`${secret}{`, JSON.stringify({ v: 3, [secret]: secret })]) {
    const url = "fulcra://pair#offer=" + Buffer.from(raw).toString("base64url");
    let error: unknown;
    try {
      parseConnectionOfferFromUrl(url);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain(secret);
  }
=======
  it("round-trips relay TLS in offers without rejecting extra relay fields", () => {
    const offer = ConnectionOfferSchema.parse({
      v: 2,
      serverId: "server-123",
      daemonPublicKeyB64: "pubkey",
      relay: { endpoint: "relay.example.com:443", useTls: true, extra: "future" },
    });
    const encoded = encodeBase64UrlNoPadUtf8(JSON.stringify(offer));

    expect(parseConnectionOfferFromUrl(`https://app.paseo.sh/#offer=${encoded}`)).toEqual({
      v: 2,
      serverId: "server-123",
      daemonPublicKeyB64: "pubkey",
      relay: { endpoint: "relay.example.com:443", useTls: true },
    });
  });

  it("returns null when the URL has no offer fragment", () => {
    expect(parseConnectionOfferFromUrl("https://app.paseo.sh/pair")).toBeNull();
  });

  it("keeps v: 2 encoding byte-identical to JSON base64url", () => {
    const v2 = ConnectionOfferV2Schema.parse({
      v: 2,
      serverId: "srv_legacy",
      daemonPublicKeyB64: "pubkey",
      relay: { endpoint: "relay.paseo.sh:443", useTls: true },
      minimumSecurityMode: "protected",
    });

    const encoded = encodeConnectionOffer(v2);
    expect(encoded).toBe(encodeBase64UrlNoPadUtf8(JSON.stringify(v2)));
    expect(parseConnectionOffer(decodeOfferFragmentPayload(encoded))).toEqual(v2);
  });

  it("encodes and parses v: 3 offers with routeId and optional security mode", () => {
    const v3 = ConnectionOfferV3Schema.parse({
      v: 3,
      serverId: "srv_123",
      daemonPublicKeyB64: "pubkey",
      relay: { endpoint: "relay.paseo.sh:443", useTls: true, routeId: VALID_ROUTE_ID },
      minimumSecurityMode: "protected",
    });

    const encoded = encodeConnectionOffer(v3);
    expect(parseConnectionOfferFromUrl(`https://app.paseo.sh/#offer=${encoded}`)).toEqual(v3);
    expect(ConnectionOfferSchema.parse(decodeOfferFragmentPayload(encoded))).toEqual(v3);
  });

  it.each(["", "srv_not_a_route", "rt-bad", `rt-${"A".repeat(52)}`, `rt-${"a".repeat(51)}`])(
    "rejects invalid v: 3 routeId %j",
    (badRouteId) => {
      const invalid = {
        v: 3,
        serverId: "srv_123",
        daemonPublicKeyB64: "pubkey",
        relay: { endpoint: "relay.paseo.sh:443", routeId: badRouteId },
      };
      expect(() => ConnectionOfferSchema.parse(invalid)).toThrow();
      expect(() => parseConnectionOffer(invalid)).toThrow();
    },
  );
>>>>>>> refs/remotes/upstream/tags/v0.22.2
});
