import type { Logger } from "pino";

import { createConnectionOfferV2, encodeOfferToFragmentUrl } from "./connection-offer.js";
import { loadOrCreateDaemonKeyPair } from "./daemon-keypair.js";
import { mintPairingClaim } from "./pairing/claim-store.js";
import { renderPairingQr } from "./pairing-qr.js";
import { resolveRelayRuntimeConfig } from "./relay-settings.js";
import { getOrCreateServerId } from "./server-id.js";

export { revokePairedDevice } from "./pairing/paired-devices.js";

export interface LocalPairingOffer {
  relayEnabled: boolean;
  url: string | null;
  qr: string | null;
}

export async function generateLocalPairingOffer(args: {
  paseoHome: string;
  relayEnabled?: boolean;
  relayEndpoint?: string;
  relayPublicEndpoint?: string;
  relayUseTls?: boolean;
  relayPublicUseTls?: boolean;
  /** Stamp the offer so new clients require protected endpoint security from their first handshake. Defaults to true. */
  relayRequireProtectedSecurity?: boolean;
  includeQr?: boolean;
  logger?: Logger;
}): Promise<LocalPairingOffer> {
  const relayEnabled = args.relayEnabled ?? true;
  if (!relayEnabled) {
    return {
      relayEnabled: false,
      url: null,
      qr: null,
    };
  }

<<<<<<< HEAD
  const relayEndpoint = args.relayEndpoint ?? "relay.paseo.sh:443";
  const relayPublicEndpoint = args.relayPublicEndpoint ?? relayEndpoint;
  const relayUseTls = args.relayUseTls ?? relayEndpoint === "relay.paseo.sh:443";
  const relayPublicUseTls = args.relayPublicUseTls ?? relayUseTls;
=======
  const relay = resolveRelayRuntimeConfig({
    endpoint: args.relayEndpoint,
    publicEndpoint: args.relayPublicEndpoint,
    useTls: args.relayUseTls,
    publicUseTls: args.relayPublicUseTls,
  });
  const appBaseUrl = args.appBaseUrl ?? "https://app.paseo.sh";
>>>>>>> refs/remotes/upstream/tags/v0.23.0
  const serverId = getOrCreateServerId(args.paseoHome, { logger: args.logger });
  const daemonKeyPair = await loadOrCreateDaemonKeyPair(args.paseoHome, args.logger);
  const offer = await createConnectionOfferV2({
    serverId,
    daemonPublicKeyB64: daemonKeyPair.publicKeyB64,
<<<<<<< HEAD
    relay: { endpoint: relayPublicEndpoint, useTls: relayPublicUseTls },
    pairing: mintPairingClaim(args.paseoHome),
=======
    relay: { endpoint: relay.publicEndpoint, useTls: relay.publicUseTls },
>>>>>>> refs/remotes/upstream/tags/v0.23.0
    ...(args.relayRequireProtectedSecurity !== false
      ? { minimumSecurityMode: "protected" as const }
      : {}),
  });
  const url = encodeOfferToFragmentUrl({ offer });

  if (args.includeQr === false) {
    return {
      relayEnabled: true,
      url,
      qr: null,
    };
  }

  let qr: string | null = null;
  try {
    qr = await renderPairingQr(url);
  } catch (error) {
    args.logger?.debug({ error }, "Failed to render pairing QR");
  }

  return {
    relayEnabled: true,
    url,
    qr,
  };
}
