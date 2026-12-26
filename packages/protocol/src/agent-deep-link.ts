import { buildInternalLink, buildInternalLinkRoute, parseInternalLink } from "./internal-link.js";

export interface AgentDeepLinkTarget {
  serverId: string;
  agentId: string;
}

export function buildAgentDeepLinkRoute(
  target: AgentDeepLinkTarget,
): `/h/${string}/agent/${string}` {
  return buildInternalLinkRoute({
    kind: "agent",
    serverId: target.serverId,
    agentId: target.agentId,
  }) as `/h/${string}/agent/${string}`;
}

export function buildAgentDeepLink(target: AgentDeepLinkTarget): string {
  return buildInternalLink({
    kind: "agent",
    serverId: target.serverId,
    agentId: target.agentId,
  });
}

export function parseAgentDeepLink(input: string): AgentDeepLinkTarget | null {
<<<<<<< HEAD
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  if (
    !["paseo:", "orca:"].includes(url.protocol) ||
    url.hostname !== "h" ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash
  ) {
    return null;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 3 || segments[1] !== "agent") {
    return null;
  }

  try {
    const serverId = normalizeSegment(decodeURIComponent(segments[0] ?? ""));
    const agentId = normalizeSegment(decodeURIComponent(segments[2] ?? ""));
    return serverId && agentId ? { serverId, agentId } : null;
  } catch {
=======
  const target = parseInternalLink(input);
  if (!target || target.kind !== "agent") {
>>>>>>> refs/remotes/upstream/tags/v0.21.0
    return null;
  }
  return { serverId: target.serverId, agentId: target.agentId };
}
