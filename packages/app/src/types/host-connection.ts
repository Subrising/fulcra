import {
  buildConnectionOffer,
  RELAY_ROUTE_ID_PATTERN,
  type ConnectionOffer,
} from "@getpaseo/protocol/connection-offer";
import {
  normalizeHostPort,
  normalizeLoopbackToLocalhost,
  parseHostPort,
  serializeConnectionUri,
  serializeRelayConnectionUri,
  shouldUseTlsForDefaultHostedRelay,
} from "@getpaseo/protocol/daemon-endpoints";
import {
  DirectTcpHostConnectionSchema,
  type DirectTcpHostConnection as WireDirectTcpHostConnection,
} from "@getpaseo/protocol/host-connection-schema";
import {
  DEFAULT_SSH_DAEMON_PORT,
  serializeSshTransportUri,
  validatePort,
  validateSshHost,
} from "@getpaseo/protocol/ssh-transport";
import {
  type HostAppearance,
  defaultHostAppearance,
  HostAppearanceSchema,
} from "@/hosts/appearance";
import { z } from "zod";

export { DirectTcpHostConnectionSchema };
export type DirectTcpHostConnection = Omit<WireDirectTcpHostConnection, "password"> & {
  /** COMPAT(pairedDevices048): a 0.2.48 record of a paired direct route. Keep it: it selects the device key. */
  daemonPublicKeyB64?: string;
};

/** A `local:` id stands in for a host until its daemon reports the real one. */
export function isPlaceholderServerId(serverId: string): boolean {
  return serverId.startsWith("local:");
}

export interface DirectSocketHostConnection {
  id: string;
  type: "directSocket";
  path: string;
}

export interface DirectPipeHostConnection {
  id: string;
  type: "directPipe";
  path: string;
}

export interface RemoteSshHostConnection {
  id: string;
  type: "remoteSsh";
  host: string;
  sshPort?: number;
  daemonPort?: number;
}

export interface RelayHostConnection {
  id: string;
  type: "relay";
  relayEndpoint: string;
  useTls?: boolean;
  daemonPublicKeyB64: string;
  routeId?: string;
  /** COMPAT(pairedDevices048): set on a route that this device paired with 0.2.48. */
  deviceId?: string;
  /**
   * FULCRA(pairing): the one-time claim of the link that added this route. The host accepts it once;
   * after that it knows the device by its credential and ignores a used claim.
   */
  pairing?: { id: string; secret: string };
  /**
   * Pinned once this daemon identity has negotiated protected endpoint
   * security, or when its pairing offer required it. Never cleared by a
   * connection failure; a new daemon identity is a different connection.
   */
  minimumSecurityMode?: "protected";
}

export interface RoutedHostConnection {
  id: string;
  type: "routed";
  originServerId: string;
}

export type HostConnection =
  | RoutedHostConnection
  | DirectTcpHostConnection
  | DirectSocketHostConnection
  | DirectPipeHostConnection
  | RemoteSshHostConnection
  | RelayHostConnection;

export type HostLifecycle = Record<string, never>;

export interface HostProfile {
  serverId: string;
  password?: string;
  label: string;
  appearance: HostAppearance;
  lifecycle: HostLifecycle;
  connections: HostConnection[];
  preferredConnectionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export function defaultLifecycle(): HostLifecycle {
  return {};
}

export function normalizeHostLabel(value: string | null | undefined, serverId: string): string {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : serverId;
}

export function orderHostsLocalFirst<T extends { serverId: string }>(
  hosts: readonly T[],
  localServerId: string | null,
): readonly T[] {
  if (!localServerId) {
    return hosts;
  }
  const localIndex = hosts.findIndex((host) => host.serverId === localServerId);
  if (localIndex <= 0) {
    return hosts;
  }
  const ordered = hosts.slice();
  const [local] = ordered.splice(localIndex, 1);
  if (local) {
    ordered.unshift(local);
  }
  return ordered;
}

/**
 * Resolves which host a settings host section should target: the picker
 * selection, else the local daemon, else the first connected host.
 *
 * Only a serverId that names a currently connected host is used. Both the
 * selection and the local daemon can name a host that isn't connected (a stale
 * selection, or a local daemon whose id persists in storage while it's stopped);
 * using one would resolve the section to an unknown id and render "host not found".
 */
export function resolveActiveHostServerId(params: {
  selectedServerId: string | null;
  localServerId: string | null;
  hosts: readonly { serverId: string }[];
  orderedHosts: readonly { serverId: string }[];
}): string | null {
  const { selectedServerId, localServerId, hosts, orderedHosts } = params;
  const connected = (serverId: string | null): string | null =>
    serverId && hosts.some((host) => host.serverId === serverId) ? serverId : null;
  return (
    connected(selectedServerId) ?? connected(localServerId) ?? orderedHosts[0]?.serverId ?? null
  );
}

function hostConnectionEquals(left: HostConnection, right: HostConnection): boolean {
  if (left.type !== right.type || left.id !== right.id) {
    return false;
  }

  if (left.type === "routed" && right.type === "routed")
    return left.originServerId === right.originServerId;
  if (left.type === "directTcp" && right.type === "directTcp") {
    return (
      left.endpoint === right.endpoint &&
      (left.useTls ?? false) === (right.useTls ?? false) &&
      left.daemonPublicKeyB64 === right.daemonPublicKeyB64
    );
  }
  if (left.type === "directSocket" && right.type === "directSocket") {
    return left.path === right.path;
  }
  if (left.type === "directPipe" && right.type === "directPipe") {
    return left.path === right.path;
  }
  if (left.type === "remoteSsh" && right.type === "remoteSsh") {
    return remoteSshConnectionEquals(left, right);
  }
  if (left.type === "relay" && right.type === "relay") {
    return relayHostConnectionEquals(left, right);
  }

  return false;
}

function relayHostConnectionEquals(left: RelayHostConnection, right: RelayHostConnection): boolean {
  return (
    left.relayEndpoint === right.relayEndpoint &&
    left.useTls === right.useTls &&
    left.daemonPublicKeyB64 === right.daemonPublicKeyB64 &&
    left.routeId === right.routeId &&
    left.deviceId === right.deviceId &&
    left.pairing?.id === right.pairing?.id
  );
}

function remoteSshConnectionEquals(
  left: RemoteSshHostConnection,
  right: RemoteSshHostConnection,
): boolean {
  return (
    left.host === right.host &&
    left.sshPort === right.sshPort &&
    left.daemonPort === right.daemonPort
  );
}

function hostLifecycleEquals(left: HostLifecycle, right: HostLifecycle): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function upsertHostConnectionById(
  connections: HostConnection[],
  connection: HostConnection,
): HostConnection[] {
  const next: HostConnection[] = [];
  let replaced = false;
  for (const existing of connections) {
    if (existing.id !== connection.id) {
      next.push(existing);
      continue;
    }

    if (replaced) continue;
    next.push(connection);
    replaced = true;
  }
  if (!replaced) next.push(connection);
  // A pin is never lost: the replaced record counts as much as the incoming one.
  return shareRelaySecurityPin(next, [...connections, connection]);
}

/**
 * The security pin belongs to the daemon identity, not to one relay address.
 * Once any relay route to a key is pinned, by a strict offer or a learned
 * handshake, every route to that key is pinned.
 */
function shareRelaySecurityPin(
  connections: HostConnection[],
  pinSources: HostConnection[],
): HostConnection[] {
  const pinnedKeys = new Set<string>();
  for (const connection of pinSources) {
    if (connection.type === "relay" && connection.minimumSecurityMode === "protected") {
      pinnedKeys.add(connection.daemonPublicKeyB64);
    }
  }
  return connections.map((connection) =>
    connection.type === "relay" &&
    connection.minimumSecurityMode !== "protected" &&
    pinnedKeys.has(connection.daemonPublicKeyB64)
      ? { ...connection, minimumSecurityMode: "protected" as const }
      : connection,
  );
}

function relaySecurityPinEquals(left: HostConnection, right: HostConnection): boolean {
  const pinOf = (connection: HostConnection) =>
    connection.type === "relay" ? connection.minimumSecurityMode : undefined;
  return pinOf(left) === pinOf(right);
}

/**
 * Records that the relay daemon identity `daemonPublicKeyB64` negotiated
 * protected endpoint security. Every relay route to that identity is pinned.
 * Returns the same array when nothing changes.
 */
export function pinRelayProtectedSecurityInProfiles(input: {
  profiles: HostProfile[];
  serverId: string;
  daemonPublicKeyB64: string;
  now?: string;
}): HostProfile[] {
  const now = input.now ?? new Date().toISOString();
  let changed = false;
  const next = input.profiles.map((host) => {
    if (host.serverId !== input.serverId) return host;
    const connections = host.connections.map((connection) => {
      if (
        connection.type !== "relay" ||
        connection.daemonPublicKeyB64 !== input.daemonPublicKeyB64 ||
        connection.minimumSecurityMode === "protected"
      ) {
        return connection;
      }
      changed = true;
      return { ...connection, minimumSecurityMode: "protected" as const };
    });
    return changed ? { ...host, connections, updatedAt: now } : host;
  });
  return changed ? next : input.profiles;
}

function hasProfileChanged(input: {
  matchingCount: number;
  previous: HostProfile;
  serverId: string;
  password?: string;
  createdAt: string;
  label: string;
  preferredConnectionId: string;
  lifecycle: HostLifecycle;
  connections: HostConnection[];
}): boolean {
  const { previous, connections } = input;
  return (
    input.matchingCount > 1 ||
    previous.serverId !== input.serverId ||
    input.password !== previous.password ||
    input.createdAt !== previous.createdAt ||
    input.label !== previous.label ||
    input.preferredConnectionId !== previous.preferredConnectionId ||
    !hostLifecycleEquals(previous.lifecycle, input.lifecycle) ||
    connections.length !== previous.connections.length ||
    connections.some((candidate, index) => {
      const old = previous.connections[index];
      // Identity equality decides profile matching; the pin is policy on top of it.
      return (
        !old || !hostConnectionEquals(candidate, old) || !relaySecurityPinEquals(candidate, old)
      );
    })
  );
}

export interface UpsertHostConnectionResult {
  profiles: HostProfile[];
  /**
   * True when inserting the connection replaced a previously saved relay daemon key,
   * indicating a new cryptographic daemon identity for that host.
   */
  identityReplaced: boolean;
}

<<<<<<< HEAD
const DIRECT_DEVICE_ID_PREFIX = "directDevice:";

export function isDirectDeviceConnection(connection: HostConnection): boolean {
  return connection.type === "directTcp" && Boolean(connection.daemonPublicKeyB64);
}

/**
 * Learn routes only from a connection that proved the host key: the relay or a device route. A password route
 * (a typed address, a desktop socket, a routed host) could be anything on the network.
 */
export function canLearnDirectRoutesFrom(
  host: HostProfile,
  activeConnectionId: string | null,
): boolean {
  const active = host.connections.find((entry) => entry.id === activeConnectionId);
  return Boolean(active && (active.type === "relay" || isDirectDeviceConnection(active)));
}

// Same rules as the host (`direct-routes.ts`): canonical decimal octets only, and an anchored *.ts.net name.
const CANONICAL_OCTET = /^(0|[1-9]\d{0,2})$/;
const CANONICAL_PORT = /^[1-9]\d{0,4}$/;
const TAILNET_HOSTNAME = /^(?=.{1,100}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+ts\.net$/;

function isTailscaleOrLanEndpoint(endpoint: string): boolean {
  const split = endpoint.lastIndexOf(":");
  if (split < 1) return false;
  const host = endpoint.slice(0, split);
  const portText = endpoint.slice(split + 1);
  if (!CANONICAL_PORT.test(portText) || Number(portText) > 65535) return false;
  if (TAILNET_HOSTNAME.test(host)) return true;
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every((part) => CANONICAL_OCTET.test(part))) return false;
  const [a, b, c, d] = parts.map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return false;
  return (
    (a === 100 && b >= 64 && b <= 127) ||
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

/**
 * Direct routes a paired device learns from its host (server_info after sign-in). Each route signs in with the
 * device key and the pinned host key, like the relay, and never with a password. The relay stays. Routes the
 * host no longer lists are dropped. Only Tailscale and private LAN addresses are kept, at most 8, so a bad
 * host cannot point the app at an address outside the local networks. A host without a paired relay route
 * gets none: there is no device key to sign in with.
 */
export function withLearnedDirectDeviceRoutes(
  host: HostProfile,
  routes: ReadonlyArray<{ endpoint: string; tls?: boolean }> | undefined,
  hostSupportsDeviceLogin: boolean,
): HostProfile {
  const relay = host.connections.find(
    (connection): connection is RelayHostConnection =>
      connection.type === "relay" && Boolean(connection.deviceId),
  );
  const kept = host.connections.filter((connection) => !isDirectDeviceConnection(connection));
  const learned: HostConnection[] = [];
  if (relay && hostSupportsDeviceLogin) {
    for (const route of (routes ?? []).slice(0, 8)) {
      // Check the raw text before any parser: a lenient parser reads "010.0.0.1" as another address.
      if (!isTailscaleOrLanEndpoint(route.endpoint)) continue;
      let endpoint: string;
      try {
        endpoint = normalizeHostPort(route.endpoint);
      } catch {
        continue;
      }
      if (endpoint !== route.endpoint) continue;
      const id = `${DIRECT_DEVICE_ID_PREFIX}${endpoint}`;
      if (learned.some((connection) => connection.id === id)) continue;
      learned.push({
        id,
        type: "directTcp",
        endpoint,
        useTls: route.tls === true,
        daemonPublicKeyB64: relay.daemonPublicKeyB64,
      });
    }
  }
  const unchanged =
    kept.length + learned.length === host.connections.length &&
    host.connections
      .filter(isDirectDeviceConnection)
      .every((old) => learned.some((next) => hostConnectionEquals(old, next)));
  if (unchanged) return host;
  const connections = [...kept, ...learned];
  const preferred = connections.some((c) => c.id === host.preferredConnectionId)
    ? host.preferredConnectionId
    : (relay?.id ?? connections[0]?.id ?? null);
  return {
    ...host,
    connections,
    preferredConnectionId: preferred,
    updatedAt: new Date().toISOString(),
  };
=======
function resolveUpsertedHostPassword(input: {
  password?: string;
  savedPassword?: string;
  identityReplaced: boolean;
}): string | undefined {
  return input.password || (input.identityReplaced ? undefined : input.savedPassword);
>>>>>>> refs/remotes/upstream/tags/v0.23.0
}

export function upsertHostConnectionInProfiles(input: {
  profiles: HostProfile[];
  serverId: string;
  label?: string;
  connection: HostConnection;
  preferConnection?: boolean;
  password?: string;
  now?: string;
}): UpsertHostConnectionResult {
  const serverId = input.serverId.trim();
  if (!serverId) {
    throw new Error("serverId is required");
  }

  const now = input.now ?? new Date().toISOString();
  const password = input.password;
  const normalizedConnection = input.connection;
  const labelTrimmed = input.label?.trim() ?? "";
  const derivedLabel = labelTrimmed || serverId;
  const existing = input.profiles;
  const matchingIndexes = existing.reduce<number[]>((matches, daemon, index) => {
    if (
      daemon.serverId === serverId ||
      // A routed candidate names its origin; its destination belongs to the host profile.
      (normalizedConnection.type !== "routed" &&
        daemon.connections.some((existingConnection) =>
          hostConnectionEquals(existingConnection, normalizedConnection),
        ))
    ) {
      matches.push(index);
    }
    return matches;
  }, []);

  if (matchingIndexes.length === 0) {
    const profile: HostProfile = {
      serverId,
      ...(password ? { password } : {}),
      label: derivedLabel,
      appearance: defaultHostAppearance(),
      lifecycle: defaultLifecycle(),
      connections: [normalizedConnection],
      preferredConnectionId: normalizedConnection.id,
      createdAt: now,
      updatedAt: now,
    };
    return { profiles: [...existing, profile], identityReplaced: false };
  }

  const matchedProfiles = matchingIndexes.map((index) => existing[index]);
  const prev = matchedProfiles.find((daemon) => daemon.serverId === serverId) ?? matchedProfiles[0];
  const savedConnections = matchedProfiles.flatMap((daemon) => daemon.connections);
  // A host has one daemon identity. A relay connection with another key
  // replaces it: routes to the old key go, and so does the password saved for
  // the old daemon, so it is never sent to the new one.
  const identityReplaced =
    normalizedConnection.type === "relay" &&
    findReplacedRelayKey(savedConnections, normalizedConnection.daemonPublicKeyB64) !== null;
  // COMPAT(pairedDevices048): a direct route pinned to another key cannot reach this daemon.
  const usesReplacedKey = (connection: HostConnection) =>
    normalizedConnection.type === "relay" &&
    connection.type === "directTcp" &&
    Boolean(connection.daemonPublicKeyB64) &&
    connection.daemonPublicKeyB64 !== normalizedConnection.daemonPublicKeyB64;
  const isRandomWindowsOwnerPipe =
    normalizedConnection.type === "directPipe" &&
    normalizedConnection.path.startsWith("\\\\.\\pipe\\paseo-owner-");
  const keptConnections = (
    identityReplaced
      ? savedConnections.filter((connection) => connection.type !== "relay")
      : savedConnections
  ).filter(
    (connection) =>
      !usesReplacedKey(connection) &&
      (!isRandomWindowsOwnerPipe ||
        connection.type !== "directPipe" ||
        !connection.path.startsWith("\\\\.\\pipe\\paseo-owner-") ||
        connection.id === normalizedConnection.id),
  );
  const nextConnections = upsertHostConnectionById(keptConnections, normalizedConnection);
  const { password: savedPassword, ...prevWithoutPassword } = prev;
  const nextPassword = resolveUpsertedHostPassword({
    password,
    savedPassword,
    identityReplaced,
  });
  const nextLifecycle = prev.lifecycle;
  const nextLabel = prev.label === prev.serverId ? derivedLabel : prev.label;
  const keepsPreviousPreference =
    !input.preferConnection &&
    Boolean(prev.preferredConnectionId) &&
    nextConnections.some((connection) => connection.id === prev.preferredConnectionId);
  const nextPreferredConnectionId = keepsPreviousPreference
    ? prev.preferredConnectionId!
    : normalizedConnection.id;
  const nextCreatedAt = matchedProfiles.reduce(
    (earliest, daemon) => (daemon.createdAt < earliest ? daemon.createdAt : earliest),
    prev.createdAt,
  );
  const changed = hasProfileChanged({
    matchingCount: matchingIndexes.length,
    previous: prev,
    serverId,
    password: nextPassword,
    createdAt: nextCreatedAt,
    label: nextLabel,
    preferredConnectionId: nextPreferredConnectionId,
    lifecycle: nextLifecycle,
    connections: nextConnections,
  });

  if (!changed) {
    return { profiles: existing, identityReplaced };
  }

  const nextProfile: HostProfile = {
    ...prevWithoutPassword,
    ...(nextPassword ? { password: nextPassword } : {}),
    serverId,
    label: nextLabel,
    lifecycle: nextLifecycle,
    connections: nextConnections,
    preferredConnectionId: nextPreferredConnectionId,
    createdAt: nextCreatedAt,
    updatedAt: now,
  };

  const firstIndex = matchingIndexes[0];
  const matchingIndexSet = new Set(matchingIndexes);
  const next = existing.filter((_daemon, index) => !matchingIndexSet.has(index));
  next.splice(firstIndex, 0, nextProfile);
  return { profiles: next, identityReplaced };
}

export function connectionFromListen(listen: string): HostConnection | null {
  const normalizedListen = listen.trim();
  if (!normalizedListen) {
    return null;
  }

  if (normalizedListen.startsWith("pipe://")) {
    const path = normalizedListen.slice("pipe://".length).trim();
    return path ? { id: `pipe:${path}`, type: "directPipe", path } : null;
  }

  if (normalizedListen.startsWith("unix://")) {
    const path = normalizedListen.slice("unix://".length).trim();
    return path ? { id: `socket:${path}`, type: "directSocket", path } : null;
  }

  if (normalizedListen.startsWith("\\\\.\\pipe\\")) {
    return {
      id: `pipe:${normalizedListen}`,
      type: "directPipe",
      path: normalizedListen,
    };
  }

  if (normalizedListen.startsWith("/")) {
    return {
      id: `socket:${normalizedListen}`,
      type: "directSocket",
      path: normalizedListen,
    };
  }

  try {
    const endpoint = normalizeLoopbackToLocalhost(normalizeHostPort(normalizedListen));
    return {
      id: `direct:${endpoint}`,
      type: "directTcp",
      endpoint,
    };
  } catch {
    return null;
  }
}

/**
 * The host connection string (`@getpaseo/protocol/host-target` grammar) that dials
 * this connection, or null for a routed connection, which has no address of its own.
 */
export function hostConnectionUri(connection: HostConnection, serverId: string): string | null {
  switch (connection.type) {
    case "directTcp":
      // A paired-device route signs in with the device key and a pinned host key. A plain address does neither.
      if (connection.daemonPublicKeyB64) return null;
      return serializeConnectionUri({
        ...parseHostPort(connection.endpoint),
        useTls: connection.useTls ?? false,
      });
    case "directSocket":
      return `unix://${connection.path}`;
    case "directPipe":
      return `pipe://${connection.path}`;
    case "remoteSsh":
      return serializeSshTransportUri(connection);
    case "relay": {
      if (!serverId || !connection.daemonPublicKeyB64) return null;
      return serializeRelayConnectionUri({
        offer: buildConnectionOffer({
          serverId,
          daemonPublicKeyB64: connection.daemonPublicKeyB64,
          endpoint: connection.relayEndpoint,
          useTls: connection.useTls ?? shouldUseTlsForDefaultHostedRelay(connection.relayEndpoint),
          routeId: connection.routeId,
          minimumSecurityMode: connection.minimumSecurityMode,
        }),
      });
    }
    case "routed":
      return null;
  }
}

export function relayConnectionFromOffer(offer: ConnectionOffer): RelayHostConnection {
  // COMPAT(oldRelayOfferTls): added in v0.1.73, remove after 2026-11-10.
  const useTls = offer.relay.useTls ?? shouldUseTlsForDefaultHostedRelay(offer.relay.endpoint);
  const relayEndpoint = normalizeHostPort(offer.relay.endpoint);
  return {
    id: useTls ? `relay:wss:${relayEndpoint}` : `relay:${relayEndpoint}`,
    type: "relay",
    relayEndpoint,
    useTls,
    daemonPublicKeyB64: offer.daemonPublicKeyB64.trim(),
    ...(offer.v === 3 ? { routeId: offer.relay.routeId } : {}),
    ...(offer.minimumSecurityMode ? { minimumSecurityMode: offer.minimumSecurityMode } : {}),
    ...(offer.pairing ? { pairing: { id: offer.pairing.id, secret: offer.pairing.secret } } : {}),
  };
}

export function createRemoteSshHostConnection(input: {
  host: string;
  sshPort?: number;
  daemonPort?: number;
}): RemoteSshHostConnection {
  const host = validateSshHost(input.host);
  const sshPort = input.sshPort === undefined ? undefined : validatePort(input.sshPort, "SSH port");

  const daemonPort =
    input.daemonPort === undefined || input.daemonPort === DEFAULT_SSH_DAEMON_PORT
      ? undefined
      : validatePort(input.daemonPort, "Daemon port");

  const id = [
    "ssh",
    encodeURIComponent(host),
    sshPort === undefined ? "" : String(sshPort),
    daemonPort === undefined ? "" : String(daemonPort),
  ].join(":");

  return {
    id,
    type: "remoteSsh",
    host,
    ...(sshPort !== undefined ? { sshPort } : {}),
    ...(daemonPort !== undefined ? { daemonPort } : {}),
  };
}

const StoredHostConnectionSchema = z.discriminatedUnion("type", [
  z.strictObject({ id: z.string(), type: z.literal("routed"), originServerId: z.string().min(1) }),
  z.strictObject({
    id: z.string().optional(),
    type: z.literal("directTcp"),
    endpoint: z.string(),
    useTls: z.boolean().optional(),
    password: z.string().optional(),
    daemonPublicKeyB64: z.string().optional(),
  }),
  z.strictObject({
    id: z.string().optional(),
    type: z.literal("directSocket"),
    path: z.string(),
  }),
  z.strictObject({
    id: z.string().optional(),
    type: z.literal("directPipe"),
    path: z.string(),
  }),
  z.strictObject({
    id: z.string().optional(),
    type: z.literal("remoteSsh"),
    host: z.string(),
    sshPort: z.number().optional(),
    daemonPort: z.number().optional(),
  }),
  z.strictObject({
    id: z.string().optional(),
    type: z.literal("relay"),
    relayEndpoint: z.string(),
    useTls: z.boolean().optional(),
    daemonPublicKeyB64: z.string(),
    routeId: z.string().regex(RELAY_ROUTE_ID_PATTERN).optional(),
    minimumSecurityMode: z.literal("protected").optional(),
    deviceId: z.string().optional(),
    pairing: z.strictObject({ id: z.string(), secret: z.string() }).optional(),
  }),
]);
const StoredHostProfileSchema = z.strictObject({
  // COMPAT(pairedDevices048): 0.2.48 wrote this; it is read so that the record stays, then dropped.
  pairingRequired: z.enum(["pairing-upgraded", "device-removed"]).optional(),
  serverId: z.string().trim().min(1),
  password: z.string().optional(),
  label: z.string().optional(),
  appearance: HostAppearanceSchema.optional(),
  lifecycle: z.strictObject({}).optional(),
  // Read one by one, so a connection kind another build wrote skips only that connection.
  connections: z.array(z.unknown()).min(1),
  preferredConnectionId: z.string().nullable().optional(),
  createdAt: z.string().datetime({ offset: true }).optional(),
  updatedAt: z.string().datetime({ offset: true }).optional(),
});
type StoredHostConnection = z.infer<typeof StoredHostConnectionSchema>;

function normalizeStoredDirectTcp(
  connection: Extract<StoredHostConnection, { type: "directTcp" }>,
): HostConnection | null {
  try {
    const endpoint = normalizeLoopbackToLocalhost(normalizeHostPort(connection.endpoint));
    const deviceKey = connection.daemonPublicKeyB64?.trim();
    const parsed = DirectTcpHostConnectionSchema.parse({
      id: deviceKey ? `directDevice:${endpoint}` : `direct:${endpoint}`,
      type: "directTcp",
      endpoint,
      useTls: connection.useTls,
    });
    return {
      id: parsed.id,
      type: parsed.type,
      endpoint: parsed.endpoint,
      useTls: parsed.useTls,
      ...(deviceKey ? { daemonPublicKeyB64: deviceKey } : {}),
    };
  } catch {
    return null;
  }
}

function normalizeStoredRelay(
  connection: Extract<StoredHostConnection, { type: "relay" }>,
): HostConnection | null {
  try {
    const relayEndpoint = normalizeHostPort(connection.relayEndpoint);
    const daemonPublicKeyB64 = connection.daemonPublicKeyB64.trim();
    if (!daemonPublicKeyB64) return null;
    const useTls = connection.useTls;
    return {
      id: useTls === true ? `relay:wss:${relayEndpoint}` : `relay:${relayEndpoint}`,
      type: "relay",
      relayEndpoint,
      ...(useTls !== undefined ? { useTls } : {}),
      daemonPublicKeyB64,
      ...(connection.routeId ? { routeId: connection.routeId } : {}),
      ...(connection.minimumSecurityMode
        ? { minimumSecurityMode: connection.minimumSecurityMode }
        : {}),
      ...(connection.deviceId ? { deviceId: connection.deviceId } : {}),
      ...(connection.pairing ? { pairing: connection.pairing } : {}),
    };
  } catch {
    return null;
  }
}

function normalizeStoredConnection(connection: StoredHostConnection): HostConnection | null {
  if (connection.type === "routed") return connection;
  if (connection.type === "directTcp") return normalizeStoredDirectTcp(connection);
  if (connection.type === "directSocket") {
    const path = connection.path.trim();
    return path ? { id: `socket:${path}`, type: "directSocket", path } : null;
  }
  if (connection.type === "directPipe") {
    const path = connection.path.trim();
    return path ? { id: `pipe:${path}`, type: "directPipe", path } : null;
  }
  if (connection.type === "remoteSsh") {
    try {
      return createRemoteSshHostConnection({
        host: connection.host,
        ...(connection.sshPort !== undefined ? { sshPort: connection.sshPort } : {}),
        ...(connection.daemonPort !== undefined ? { daemonPort: connection.daemonPort } : {}),
      });
    } catch {
      return null;
    }
  }
  if (connection.type === "relay") return normalizeStoredRelay(connection);

  return null;
}

export function normalizeStoredHostProfile(entry: unknown): HostProfile | null {
  return readStoredHost(entry)?.profile ?? null;
}

interface StoredHostRead {
  profile: HostProfile;
  unreadableConnections: unknown[];
  movedConnectionPassword: boolean;
}

function readStoredHost(entry: unknown): StoredHostRead | null {
  const result = StoredHostProfileSchema.safeParse(entry);
  if (!result.success) {
    return null;
  }
  const record = result.data;
  const serverId = record.serverId;
  const storedConnections: StoredHostConnection[] = [];
  const unreadableConnections: unknown[] = [];
  for (const stored of record.connections) {
    const parsed = StoredHostConnectionSchema.safeParse(stored);
    if (parsed.success) storedConnections.push(parsed.data);
    else unreadableConnections.push(stored);
  }
  // COMPAT(connectionPassword): added in v0.9.1, remove after 2027-03-24 once stored direct passwords have migrated.
  const legacyPassword = storedConnections.find(
    (connection) => connection.type === "directTcp" && connection.password,
  );
  const password =
    record.password ?? (legacyPassword?.type === "directTcp" ? legacyPassword.password : undefined);

  const connections = storedConnections
    .map((connection) => normalizeStoredConnection(connection))
    .filter((connection): connection is HostConnection => connection !== null);
  if (connections.length === 0) {
    return null;
  }

  const now = new Date().toISOString();
  const label = normalizeHostLabel(record.label, serverId);
  const preferredConnectionId =
    record.preferredConnectionId !== null &&
    record.preferredConnectionId !== undefined &&
    connections.some((connection) => connection.id === record.preferredConnectionId)
      ? record.preferredConnectionId
      : (connections[0]?.id ?? null);

  return {
    profile: {
      serverId,
      ...(password ? { password } : {}),
      label,
      appearance: record.appearance ?? defaultHostAppearance(),
      lifecycle: defaultLifecycle(),
      connections,
      preferredConnectionId,
      createdAt: record.createdAt ?? now,
      updatedAt: record.updatedAt ?? now,
    },
    unreadableConnections,
    movedConnectionPassword: legacyPassword !== undefined,
  };
}

/**
 * Stored registry entries this build can't read, such as a connection kind added by a newer
 * build. `writeHostRegistry` writes them back so that build still finds them.
 */
export interface UnreadableHostEntries {
  hosts: unknown[];
  connectionsByServerId: Map<string, unknown[]>;
}

export function readHostRegistry(stored: unknown[]): {
  hosts: HostProfile[];
  unreadable: UnreadableHostEntries;
  // COMPAT(connectionPassword): added in v0.9.1, remove after 2027-03-24 with stored-password migration.
  movedConnectionPassword: boolean;
} {
  const hosts: HostProfile[] = [];
  const unreadable: UnreadableHostEntries = { hosts: [], connectionsByServerId: new Map() };
  let movedConnectionPassword = false;
  for (const entry of stored) {
    const read = readStoredHost(entry);
    if (!read) {
      unreadable.hosts.push(entry);
      continue;
    }
    hosts.push(read.profile);
    if (read.unreadableConnections.length > 0) {
      unreadable.connectionsByServerId.set(read.profile.serverId, read.unreadableConnections);
    }
    movedConnectionPassword ||= read.movedConnectionPassword;
  }
  return { hosts, unreadable, movedConnectionPassword };
}

export function writeHostRegistry(
  hosts: HostProfile[],
  unreadable: UnreadableHostEntries,
): unknown[] {
  const savedServerIds = new Set(hosts.map((host) => host.serverId));
  const written: unknown[] = hosts.map((host) => {
    const kept = unreadable.connectionsByServerId.get(host.serverId);
    return kept ? { ...host, connections: [...host.connections, ...kept] } : host;
  });
  for (const entry of unreadable.hosts) {
    // A host this build saved again replaces the entry it couldn't read.
    const serverId = readStoredServerId(entry);
    if (serverId === null || !savedServerIds.has(serverId)) written.push(entry);
  }
  return written;
}

/** Drops the entries this build couldn't read for a host you removed. */
export function forgetUnreadableHost(
  unreadable: UnreadableHostEntries,
  serverId: string,
): UnreadableHostEntries {
  const connectionsByServerId = new Map(unreadable.connectionsByServerId);
  connectionsByServerId.delete(serverId);
  return {
    hosts: unreadable.hosts.filter((entry) => readStoredServerId(entry) !== serverId),
    connectionsByServerId,
  };
}

function readStoredServerId(entry: unknown): string | null {
  if (typeof entry !== "object" || entry === null || !("serverId" in entry)) return null;
  return typeof entry.serverId === "string" ? entry.serverId.trim() : null;
}

/**
 * The saved relay daemon key that `daemonPublicKeyB64` would replace, or null
 * when every saved relay connection already uses that key (or there is none).
 */
export function findReplacedRelayKey(
  connections: readonly HostConnection[],
  daemonPublicKeyB64: string,
): string | null {
  for (const connection of connections) {
    // COMPAT(pairedDevices048): a 0.2.48 direct route is pinned to the daemon key too.
    const pinnedKey =
      connection.type === "relay" || connection.type === "directTcp"
        ? connection.daemonPublicKeyB64
        : undefined;
    if (pinnedKey && pinnedKey !== daemonPublicKeyB64) return pinnedKey;
  }
  return null;
}

export function hostHasConnection(host: HostProfile, connection: HostConnection): boolean {
  return host.connections.some((existing) => hostConnectionEquals(existing, connection));
}

export function registryHasConnection(hosts: HostProfile[], connection: HostConnection): boolean {
  return hosts.some((host) => hostHasConnection(host, connection));
}
