import type { HostConnection } from "@/types/host-connection";

export interface ConnectionCandidate {
  connectionId: string;
  connection: HostConnection;
}

export type ConnectionProbeState =
  | { status: "pending"; latencyMs: null }
  | { status: "unavailable"; latencyMs: null }
  | { status: "available"; latencyMs: number };

export interface SelectBestConnectionInput {
  candidates: ConnectionCandidate[];
  probeByConnectionId: Map<string, ConnectionProbeState>;
  preferredConnectionId?: string | null;
}

export interface SelectPriorityUpgradeInput {
  activeConnection: HostConnection;
  candidates: readonly HostConnection[];
  probeByConnectionId: Map<string, ConnectionProbeState>;
  preferredConnectionId?: string | null;
}

const LOCAL_IPC_TIER = 0;
const NETWORK_TIER = 1;

/**
 * Private local IPC transports (Unix domain sockets and Windows named pipes)
 * authenticate directly as the local daemon owner over OS permissions rather
 * than traversing the network stack.
 */
export function isLocalIpcConnection(connection: HostConnection): boolean {
  return connection.type === "directSocket" || connection.type === "directPipe";
}

function transportPriorityTier(connection: HostConnection): number {
  return isLocalIpcConnection(connection) ? LOCAL_IPC_TIER : NETWORK_TIER;
}

function isPreferredConnection(
  connectionId: string,
  preferredConnectionId: string | null | undefined,
): boolean {
  return preferredConnectionId != null && connectionId === preferredConnectionId;
}

function getAvailableLatency(input: {
  connectionId: string;
  probeByConnectionId: Map<string, ConnectionProbeState>;
}): number | null {
  const probe = input.probeByConnectionId.get(input.connectionId);
  return probe?.status === "available" ? probe.latencyMs : null;
}

/**
<<<<<<< HEAD
 * L46: a reachable direct connection always wins over the relay. The daemon authenticates Command Centre
 * management only on a direct (password) connection; a relay session never can, so the relay is a fallback
 * for reachability. Latency decides only between connections of the same kind.
 */
export function connectionPreferenceRank(connection: HostConnection): number {
  return connection.type === "relay" ? 1 : 0;
=======
 * Orders connections for probing by transport tier (private local IPC before
 * network routes), starting with `preferredConnectionId` inside each tier and
 * preserving the original order otherwise.
 */
export function orderConnectionsForProbe(
  connections: readonly HostConnection[],
  preferredConnectionId?: string | null,
): HostConnection[] {
  return [...connections].sort((left, right) => {
    const tierDiff = transportPriorityTier(left) - transportPriorityTier(right);
    if (tierDiff !== 0) return tierDiff;
    const leftPreferred = isPreferredConnection(left.id, preferredConnectionId) ? 0 : 1;
    const rightPreferred = isPreferredConnection(right.id, preferredConnectionId) ? 0 : 1;
    return leftPreferred - rightPreferred;
  });
}

function isBetterAvailableCandidate(input: {
  candidate: ConnectionCandidate;
  candidateLatencyMs: number;
  best: ConnectionCandidate;
  bestLatencyMs: number;
  preferredConnectionId: string | null | undefined;
}): boolean {
  const { candidate, candidateLatencyMs, best, bestLatencyMs, preferredConnectionId } = input;
  const candidateTier = transportPriorityTier(candidate.connection);
  const bestTier = transportPriorityTier(best.connection);
  if (candidateTier !== bestTier) {
    return candidateTier < bestTier;
  }

  const candidateIsPreferred = isPreferredConnection(candidate.connectionId, preferredConnectionId);
  const bestIsPreferred = isPreferredConnection(best.connectionId, preferredConnectionId);

  if (candidateTier === LOCAL_IPC_TIER && candidateIsPreferred !== bestIsPreferred) {
    return candidateIsPreferred;
  }

  if (candidateLatencyMs !== bestLatencyMs) {
    return candidateLatencyMs < bestLatencyMs;
  }

  return candidateIsPreferred && !bestIsPreferred;
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

export function selectBestConnection(input: SelectBestConnectionInput): string | null {
  const { candidates, probeByConnectionId, preferredConnectionId } = input;
  if (candidates.length === 0) {
    return null;
  }

<<<<<<< HEAD
  let bestConnectionId: string | null = null;
  let bestLatency: number | null = null;
  let bestRank: number | null = null;
=======
  let best: ConnectionCandidate | null = null;
  let bestLatencyMs: number | null = null;
>>>>>>> refs/remotes/upstream/tags/v0.22.2

  for (const candidate of candidates) {
    const latencyMs = getAvailableLatency({
      connectionId: candidate.connectionId,
      probeByConnectionId,
    });
    if (latencyMs === null) {
      continue;
    }
<<<<<<< HEAD
    const rank = connectionPreferenceRank(candidate.connection);
    if (
      bestLatency === null ||
      bestRank === null ||
      rank < bestRank ||
      (rank === bestRank && latencyMs < bestLatency)
    ) {
      bestConnectionId = candidate.connectionId;
      bestLatency = latencyMs;
      bestRank = rank;
=======
    if (
      best === null ||
      bestLatencyMs === null ||
      isBetterAvailableCandidate({
        candidate,
        candidateLatencyMs: latencyMs,
        best,
        bestLatencyMs,
        preferredConnectionId,
      })
    ) {
      best = candidate;
      bestLatencyMs = latencyMs;
>>>>>>> refs/remotes/upstream/tags/v0.22.2
    }
  }

  return best?.connectionId ?? null;
}

/**
 * Returns a freshly probed route that strictly outranks an already-online
 * active connection by transport class (private local IPC over network routes,
 * or a preferred local IPC route over a non-preferred one) without waiting for
 * network RTT hysteresis.
 */
export function selectPriorityUpgradeConnection(input: SelectPriorityUpgradeInput): string | null {
  const { activeConnection, candidates, probeByConnectionId, preferredConnectionId } = input;
  const localIpcCandidates: ConnectionCandidate[] = candidates
    .filter((connection) => isLocalIpcConnection(connection))
    .map((connection) => ({ connectionId: connection.id, connection }));

  if (localIpcCandidates.length === 0) {
    return null;
  }

  if (!isLocalIpcConnection(activeConnection)) {
    return selectBestConnection({
      candidates: localIpcCandidates,
      probeByConnectionId,
      preferredConnectionId,
    });
  }

  if (preferredConnectionId && activeConnection.id !== preferredConnectionId) {
    const preferredCandidate = localIpcCandidates.find(
      (candidate) => candidate.connectionId === preferredConnectionId,
    );
    if (
      preferredCandidate &&
      getAvailableLatency({
        connectionId: preferredCandidate.connectionId,
        probeByConnectionId,
      }) !== null
    ) {
      return preferredCandidate.connectionId;
    }
  }

  return null;
}
