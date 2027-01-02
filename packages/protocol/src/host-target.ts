import { parseConnectionOfferFromUrl, type ConnectionOffer } from "./connection-offer-wire.js";
import {
  buildDaemonWebSocketUrl,
  buildRelayWebSocketUrl,
  isLocalWebSocketUrl,
  normalizeHostPort,
  parseConnectionUri,
  parseRelayConnectionUri,
  shouldUseTlsForDefaultHostedRelay,
} from "./daemon-endpoints.js";
import { parseSshTransportUri, type SshTransportTarget } from "./ssh-transport.js";

export type HostTarget =
  | { kind: "ssh"; ssh: SshTransportTarget; password?: string; description: string }
  | {
      kind: "socket";
      url: string;
      socketPath?: string;
      password?: string;
      invite?: string;
      offer?: ConnectionOffer;
      description: string;
    };

/**
 * How a Node client reaches a daemon: a host connection string it dials, or a
 * host routed through the daemon that `via` dials. `originPassword` authenticates
 * the client session to that origin daemon.
 */
export type HostTransportSpec =
  | string
  | { via: string; serverId: string; originServerId?: string; originPassword?: string };

/** The shared saved-host and CLI grammar. Errors never echo credential-bearing input. */
export function parseHostTarget(input: string): HostTarget {
  refuseExposedPassword(input.trim());
  try {
    return parse(input.trim());
  } catch {
    throw Object.assign(
      new Error(
        "Invalid host connection. Use host:port, ws(s)://, tcp://, unix://, pipe://, ssh:// or a pairing URL.",
      ),
      { code: "invalid_connection" },
    );
  }
}
/**
 * FULCRA(pairing): a pairing link may carry the daemon password, only as
 * `fulcra://pair?password=...#offer=...`. A web address would send it to a web server, so it is
 * refused here, before anything dials.
 */
function refuseExposedPassword(input: string): void {
  const web = /^https?:/i.test(input);
  const exposed = web
    ? webLinkMayHoldPassword(input)
    : linkPassword(input) !== undefined && !input.startsWith("fulcra://pair?");
  if (!exposed) return;
  throw Object.assign(
    new Error(
      "A password is accepted only in a fulcra://pair link. Do not put it in a web address or another link.",
    ),
    { code: "invalid_connection" },
  );
}

/** A link that cannot be decoded cannot be checked, so it counts as one that holds a password. */
function webLinkMayHoldPassword(input: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    return true;
  }
  if (/^https?:\/\/[^/?#]*:[^/?#]*@/i.test(decoded)) return true;
  // URLSearchParams decodes a name a second time, as the reader of a #connect= link does.
  const names = [...new URLSearchParams(decoded.replace(/[?#]/g, "&")).keys()];
  return names.some((name) => name.toLowerCase() === "password");
}

/** The `password` of the part before `#offer=`. */
function linkPassword(input: string): string | undefined {
  const fragment = input.indexOf("#offer=");
  const query = input.indexOf("?");
  if (fragment < 0 || query < 0 || query > fragment) return undefined;
  return new URLSearchParams(input.slice(query + 1, fragment)).get("password") || undefined;
}

/**
 * True when the connection's bytes never leave this machine. An SSH target dials a
 * loopback tunnel, and a relay forwards elsewhere, so neither is local.
 */
export function isLocalHostTarget(target: HostTarget): boolean {
  return target.kind === "socket" && !target.offer && isLocalWebSocketUrl(target.url);
}

function parse(input: string): HostTarget {
  if (!input) throw new Error("empty");
  if (input.startsWith("ssh://")) {
    return sshTarget(input);
  }

  if (input.startsWith("relay://") || input.includes("#connect=")) {
    const relay = parseRelayConnectionUri(input);
    return relayTarget(relay.offer, relay.password);
  }
  const offer = parseConnectionOfferFromUrl(input);
  if (offer) return relayTarget(offer, linkPassword(input));
  if (
    input.startsWith("unix://") ||
    input.startsWith("pipe://") ||
    input.startsWith("/") ||
    input.startsWith("~") ||
    input.startsWith("\\\\.\\pipe\\")
  ) {
    const socketPath = input.replace(/^(unix|pipe):\/\//, "");
    if (!socketPath || socketPath === "~") throw new Error("empty socket");
    const pipe = input.startsWith("pipe://") || input.startsWith("\\\\.\\pipe\\");
    return {
      kind: "socket",
      socketPath,
      url: pipe ? "ws://localhost/ws" : `ws+unix://${socketPath}:/ws`,
      description: `${pipe ? "pipe" : "unix"}://${socketPath}`,
    };
  }
  if (input.startsWith("tcp://")) return tcpTarget(input);
  if (/^wss?:\/\//.test(input)) return websocketTarget(input);
  const endpoint = validatedEndpoint(/^\d+$/.test(input) ? `127.0.0.1:${input}` : input);
  return {
    kind: "socket",
    url: buildDaemonWebSocketUrl(endpoint, { useTls: false }),
    description: `tcp://${endpoint}`,
  };
}
function relayTarget(offer: ConnectionOffer, password?: string): HostTarget {
  const endpoint = validatedEndpoint(offer.relay.endpoint);
  return {
    kind: "socket",
    url: buildRelayWebSocketUrl({
      endpoint,
      serverId: offer.serverId,
      ...(offer.v === 3 ? { routeId: offer.relay.routeId } : {}),
      role: "client",
      useTls: offer.relay.useTls ?? shouldUseTlsForDefaultHostedRelay(offer.relay.endpoint),
    }),
    offer,
    password,
    ...(offer.invite ? { invite: offer.invite } : {}),
    description: `relay://${endpoint}/${encodeURIComponent(offer.serverId)}`,
  };
}

function tcpTarget(input: string): HostTarget {
  const uri = new URL(input);
  if (uri.pathname && uri.pathname !== "/") throw new Error("Unexpected TCP path");
  if (uri.hash) throw new Error("Unexpected TCP fragment");
  const parts = parseConnectionUri(input);
  const endpoint = validatedEndpoint(
    `${parts.isIpv6 ? `[${parts.host}]` : parts.host}:${parts.port}`,
  );
  return {
    kind: "socket",
    url: buildDaemonWebSocketUrl(endpoint, { useTls: parts.useTls }),
    password: parts.password,
    ...(parts.invite ? { invite: parts.invite } : {}),
    description: `tcp://${endpoint}`,
  };
}
function websocketTarget(input: string): HostTarget {
  const url = new URL(input);
  if (!url.hostname || url.username || url.password || url.hash) throw new Error("invalid url");
  const password = url.searchParams.get("password") ?? undefined;
  const invite = url.searchParams.get("invite") || undefined;
  // Unknown query parameters may themselves contain credentials; discovery shows only the origin.
  if (url.pathname === "/") url.pathname = "/ws";
  url.searchParams.delete("password");
  url.searchParams.delete("invite");
  return {
    kind: "socket",
    url: url.toString(),
    password,
    ...(invite ? { invite } : {}),
    description: url.origin,
  };
}

function sshTarget(input: string): HostTarget {
  const uri = new URL(input);
  if (uri.searchParams.getAll("password").length > 1) throw new Error("Duplicate daemon password");
  const password = uri.searchParams.get("password") || undefined;
  uri.searchParams.delete("password");
  const ssh = parseSshTransportUri(uri.toString());
  return {
    kind: "ssh",
    ssh,
    ...(password ? { password } : {}),
    description: `ssh://${uri.hostname}${ssh.sshPort ? `:${ssh.sshPort}` : ""} (daemon port ${ssh.daemonPort})`,
  };
}

/** A bare endpoint has exactly one authority; URL syntax must use an explicit supported scheme. */
function validatedEndpoint(input: string): string {
  if (!/^(?:[a-zA-Z0-9_][a-zA-Z0-9_.-]*|\[[0-9a-fA-F:.]+\]):[0-9]{1,5}$/.test(input))
    throw new Error("Invalid endpoint");
  // URL parsing validates IPv6 literals and rejects invalid authority/port encodings.
  const url = new URL(`http://${input}`);
  if (!url.hostname) throw new Error("Missing endpoint host");
  return normalizeHostPort(input);
}
