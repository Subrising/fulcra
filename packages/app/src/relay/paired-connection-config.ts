// FULCRA(pairing): how the app signs in to a host that admits only known devices.
import type { DaemonClientConfig } from "@getpaseo/client/internal/daemon-client";
import type { HostConnection } from "@/types/host-connection";
import { buildDaemonWebSocketUrl } from "@/utils/daemon-endpoints";
import { deviceCredential, getDeviceIdentity, loadPairedDeviceKeyPair } from "./device-identity";

type RelayConnection = Extract<HostConnection, { type: "relay" }>;
export type DeviceRouteConnection = Extract<HostConnection, { type: "directTcp" }> & {
  daemonPublicKeyB64: string;
};

export function isDeviceRoute(connection: HostConnection): connection is DeviceRouteConnection {
  return connection.type === "directTcp" && Boolean(connection.daemonPublicKeyB64);
}

/**
 * The sign-in part of a relay client config.
 * A route from a new link shows its own credential and the one-time claim.
 * A route from 0.2.48 shows the device key that the host already knows, so it needs no new pairing.
 */
export function relaySignIn(
  connection: RelayConnection,
  serverId: string,
): Pick<DaemonClientConfig, "e2ee" | "deviceAuth"> {
  const { daemonPublicKeyB64, pairing, deviceId, minimumSecurityMode } = connection;
  // 0.2.48 wrote a device id on each route that it paired. No other host gets the device key.
  const isFrom048 = !pairing && Boolean(deviceId);
  return {
    e2ee: {
      enabled: true,
      daemonPublicKeyB64,
      ...(minimumSecurityMode ? { minimumMode: minimumSecurityMode } : {}),
      ...(isFrom048 ? { serverId, getDeviceKeyPair: () => loadPairedDeviceKeyPair() } : {}),
    },
    ...(pairing
      ? {
          deviceAuth: {
            credential: () => deviceCredential(serverId, daemonPublicKeyB64),
            claim: pairing,
          },
        }
      : {}),
  };
}

/**
 * The one config for a direct route that 0.2.48 learned. The host password and the desktop local
 * credential never go to a learned address, and the channel is pinned to the host key.
 */
export function buildDeviceRouteClientConfig(input: {
  base: Omit<DaemonClientConfig, "url">;
  connection: DeviceRouteConnection;
  serverId: string;
}): DaemonClientConfig {
  const {
    password: _password,
    legacyLocalCredential: _localCredential,
    authHeader: _authHeader,
    ...rest
  } = input.base;
  return {
    ...rest,
    url: buildDaemonWebSocketUrl(input.connection.endpoint, {
      useTls: input.connection.useTls ?? false,
    }),
    e2ee: {
      enabled: true,
      directDevice: true,
      serverId: input.serverId,
      daemonPublicKeyB64: input.connection.daemonPublicKeyB64,
      getDeviceKeyPair: () => getDeviceIdentity(),
    },
  };
}
