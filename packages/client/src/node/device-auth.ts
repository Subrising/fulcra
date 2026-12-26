import { createHmac } from "node:crypto";
import { parseHostTarget } from "@getpaseo/protocol/host-target";

/**
 * FULCRA(pairing): for a pairing link, the credential this process shows to that host. It comes from
 * a secret the process already keeps, so nothing new is saved for each link. It is bound to the
 * host's key as well as its id: a forged link that names a real id with another key gets a
 * credential that the real host does not know.
 */
export function hostDeviceAuth(connection: string, deviceSecret: Uint8Array | undefined) {
  if (!deviceSecret) return {};
  const target = parseHostTarget(connection);
  if (target.kind !== "socket" || !target.offer) return {};
  const credential = createHmac("sha256", deviceSecret)
    .update(`paseo-device-credential:${target.offer.serverId}:${target.offer.daemonPublicKeyB64}`)
    .digest("base64url");
  const { pairing } = target.offer;
  const claim = pairing ? { claim: { id: pairing.id, secret: pairing.secret } } : {};
  return { deviceAuth: { credential, ...claim } };
}
