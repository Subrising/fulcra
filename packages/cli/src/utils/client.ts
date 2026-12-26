import { readFileSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import {
  createLeanHostClient,
  parseHostTarget,
  type DaemonClientCore,
} from "@getpaseo/client/node/lean";
import type { HelloClientInfo, HelloClientPlatform } from "@getpaseo/protocol/daemon-clients";
import { CLIENT_CAPS } from "@getpaseo/protocol/client-capabilities";
import {
  readDaemonInstance,
  waitForDaemonReady,
  resolvePaseoHome,
  type DaemonInstance,
} from "@getpaseo/server/daemon-files";
import { describeDaemonTarget, type DaemonTarget } from "./daemon-target.js";
export type { DaemonTarget } from "./daemon-target.js";
import {
  normalizeLoopbackToLocalhost,
  parseConnectionUri,
} from "@getpaseo/protocol/daemon-endpoints";
import { getOrCreateCliClientId } from "./client-id.js";
import { resolveCliVersion } from "../version.js";

type DaemonClient = DaemonClientCore;

export interface ConnectOptions {
  target: DaemonTarget;
  timeout?: number;
  instance?: DaemonInstance;
}
export function resolveClientPaseoHome(
  target: DaemonTarget,
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return target.kind === "instance" ? target.home : resolvePaseoHome(env);
}
export function defaultConnectTimeout(target: DaemonTarget, directTimeout = 15_000): number {
  if (target.kind === "endpoint") {
    const host = parseHostTarget(target.host);
    if (host.kind === "socket" && host.offer) return 90_000;
  }
  return directTimeout;
}

export function getDaemonHost(options: ConnectOptions): string {
  return describeDaemonTarget(options.target);
}

export function buildDaemonConnectionCommandError(options: ConnectOptions & { error: unknown }) {
  const error = options.error;
  let message = error instanceof Error ? error.message : String(error);
  if (error && typeof error === "object" && "message" in error) message = String(error.message);
  if (options.target.kind === "endpoint")
    message = message.replaceAll(options.target.host, describeDaemonTarget(options.target));
  // `--host host:8443` against a TLS listener connects, then the plain-ws handshake is rejected with
  // an HTTP status. The status alone reads as a server fault; it is almost always a missing scheme,
  // so say which one to use instead of leaving the reader to guess.
  if (
    options.target.kind === "endpoint" &&
    /Unexpected server response: (400|426|501)/.test(message)
  ) {
    const bare = options.target.host.trim();
    if (!/^[a-z+]+:\/\//i.test(bare))
      message += `. If this endpoint terminates TLS (for example behind \`tailscale serve\`), address it as wss://${bare} -- a scheme-less host is dialled as plain ws://`;
  }
  let code = "DAEMON_UNREACHABLE";
  if (typeof error === "object" && error !== null && "code" in error) code = String(error.code);
  else if (message === "Password required") code = "AUTH_REQUIRED";
  else if (message === "Incorrect password") code = "AUTH_FAILED";
  return {
    code,
    message: message.startsWith("Cannot connect to daemon at ")
      ? message
      : `Cannot connect to daemon at ${describeDaemonTarget(options.target)}: ${message}`,
    details: describeConnectionRemedy(code, options.target, message),
  };
}

<<<<<<< HEAD
/**
 * Schemes a user may reasonably type for a daemon that is reachable over HTTP(S) or WebSocket --
 * a `tailscale serve` front end, a reverse proxy, or the daemon's own listener. The value is whether
 * that scheme implies TLS.
 *
 * Without this, `normalizeDaemonHost` fell through to its `includes(":")` branch and returned the URL
 * with its scheme still attached, and `resolveDaemonTarget` then wrapped it again as
 * `ws://wss://host:8443/ws`. Node parses that as hostname "wss" with the rest as a path, so the
 * failure was `getaddrinfo ENOTFOUND wss` -- the real host name never reached the resolver.
 */
const URL_ENDPOINT_SCHEMES = new Map<string, boolean>([
  ["ws:", false],
  ["wss:", true],
  ["http:", false],
  ["https:", true],
]);

interface UrlEndpoint {
  useTls: boolean;
  /** host:port, IPv6 already bracketed, port defaulted from the scheme when omitted. */
  hostPort: string;
  password?: string;
  scheme: string;
}

function parseUrlEndpoint(trimmed: string): UrlEndpoint | null {
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const useTls = URL_ENDPOINT_SCHEMES.get(url.protocol);
  if (useTls === undefined || !url.hostname) return null;
  // parseHostPort requires an explicit port, so the scheme's default is supplied here rather than
  // letting a portless URL fail as "Invalid host:port".
  const port = url.port || (useTls ? "443" : "80");
  // URL.hostname already brackets an IPv6 literal, so it must not be bracketed again.
  const hostPort = `${url.hostname}:${port}`;
  return {
    useTls,
    hostPort,
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    scheme: url.protocol,
  };
}

function describeConnectionRemedy(code: string, target: DaemonTarget): string {
=======
function describeConnectionRemedy(code: string, target: DaemonTarget, message: string): string {
>>>>>>> refs/remotes/upstream/tags/v0.22.0
  if (code === "AUTH_REQUIRED")
    return "The daemon requires a password. Set PASEO_PASSWORD and retry.";
  if (code === "AUTH_FAILED")
    return "The daemon rejected the password. Check PASEO_PASSWORD and retry.";
  if (target.kind === "instance")
    return `Start with: paseo daemon start --home ${JSON.stringify(target.home)}`;
  const tlsUrl =
    message === "Unexpected server response: 400" ? tlsUrlForBareHost(target.host.trim()) : null;
  if (tlsUrl)
    return `The endpoint returned HTTP 400 to a plaintext WebSocket request. If this endpoint uses TLS, use ${tlsUrl}.`;
  return "Check the selected endpoint and credentials. SSH transport does not install or start the daemon.";
}

function tlsUrlForBareHost(host: string): string | null {
  if (host.includes("://")) return null;
  try {
    const parsed = parseHostTarget(host);
    if (parsed.kind !== "socket" || parsed.offer || parsed.socketPath) return null;
    const url = new URL(parsed.url);
    const port = url.port || "80";
    url.protocol = "wss:";
    url.port = port;
    return url.toString();
  } catch {
    return null;
  }
<<<<<<< HEAD

  if (trimmed.startsWith("tcp://")) {
    try {
      const parsed = parseConnectionUri(trimmed);
      const endpoint = normalizeHostPort(
        parsed.isIpv6 ? `[${parsed.host}]:${parsed.port}` : `${parsed.host}:${parsed.port}`,
      );
      const query = new URLSearchParams();
      if (parsed.useTls) {
        query.set("ssl", "true");
      }
      if (parsed.password) {
        query.set("password", parsed.password);
      }
      const queryString = query.toString();
      const suffix = queryString ? `?${queryString}` : "";
      return `tcp://${endpoint}${suffix}`;
    } catch {
      return null;
    }
  }

  if (
    trimmed.startsWith("unix://") ||
    trimmed.startsWith("pipe://") ||
    trimmed.startsWith("\\\\.\\pipe\\")
  ) {
    return trimmed.startsWith("\\\\.\\pipe\\") ? `pipe://${trimmed}` : trimmed;
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("~")) {
    return `unix://${trimmed}`;
  }

  // Windows absolute paths (e.g. C:\Users\foo) are filesystem paths, not TCP or IPC targets.
  if (/^[A-Za-z]:[/\\]/.test(trimmed)) {
    return null;
  }

  if (/^\d+$/.test(trimmed)) {
    return `127.0.0.1:${trimmed}`;
  }

  const url = parseUrlEndpoint(trimmed);
  if (url) return `${url.scheme}//${url.hostPort}`;

  // A bare host:port is plain ws. A scheme-less TLS endpoint cannot be detected here; the connect
  // path turns the resulting handshake rejection into an explicit hint.
  return trimmed.includes(":") ? trimmed : null;
}

function stripIpcPrefix(trimmed: string): string {
  if (trimmed.startsWith("unix://")) return trimmed.slice("unix://".length).trim();
  if (trimmed.startsWith("pipe://")) return trimmed.slice("pipe://".length).trim();
  return trimmed;
}

export function resolveDaemonTarget(host: string): TransportTarget {
  const trimmed = normalizeDaemonHost(host);
  if (!trimmed) {
    throw new Error(`Invalid daemon target: ${host}`);
  }
  if (
    trimmed.startsWith("unix://") ||
    trimmed.startsWith("pipe://") ||
    trimmed.startsWith("\\\\.\\pipe\\")
  ) {
    const socketPath = stripIpcPrefix(trimmed);
    if (!socketPath) {
      throw new Error("Invalid IPC daemon target: missing socket path");
    }
    const isUnixSocket = trimmed.startsWith("unix://");
    return {
      type: "ipc",
      url: isUnixSocket ? `ws+unix://${socketPath}:/ws` : "ws://localhost/ws",
      socketPath,
    };
  }

  if (trimmed.startsWith("tcp://")) {
    const parsed = parseConnectionUri(trimmed);
    const endpoint = normalizeHostPort(
      parsed.isIpv6 ? `[${parsed.host}]:${parsed.port}` : `${parsed.host}:${parsed.port}`,
    );
    return {
      type: "tcp",
      url: buildDaemonWebSocketUrl(endpoint, { useTls: parsed.useTls }),
    };
  }

  const url = parseUrlEndpoint(trimmed);
  if (url) {
    return { type: "tcp", url: buildDaemonWebSocketUrl(url.hostPort, { useTls: url.useTls }) };
  }

  return {
    type: "tcp",
    url: `ws://${trimmed}/ws`,
  };
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.0
}

/**
 * FULCRA(endpoint-urls): the host grammar upstream parses has no http(s) URLs and rejects a password in
 * the URL. Rewrite those to the ws(s) form it accepts; the password travels in the client config.
 */
function hostConnection(host: string): string {
  const trimmed = host.trim();
  const url = parseUrlEndpoint(trimmed);
  if (!url) return trimmed;
  const hasUserinfo = Boolean(new URL(trimmed).username || new URL(trimmed).password);
  if (url.scheme.startsWith("ws") && !hasUserinfo) return trimmed;
  return `${url.useTls ? "wss" : "ws"}://${url.hostPort}`;
}

export function resolveDaemonPassword(host: string): string | undefined {
  const trimmed = host.trim();
  const fromUrl = parseUrlEndpoint(trimmed)?.password;
  if (fromUrl) return fromUrl;
  const fromUri = parseHostTarget(hostConnection(trimmed)).password;
  if (fromUri) return fromUri;
  const fromEnv = process.env.PASEO_PASSWORD;
  return fromEnv && fromEnv.length > 0 ? fromEnv : undefined;
}

// COMPAT(ownerIpc): added in v0.21.4, remove after 2027-06-15.
// Client-only fallback for authenticating against an already-running pre-IPC daemon
// whose paseo.pid publishes `listen` with no `ownerEndpoint` (status, stop --keep-terminals,
// restart, and Desktop auto-upgrade version probing). New daemons never accept this token.
const LEGACY_LOCAL_CREDENTIAL_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function readLegacyLocalCredential(home: string): string | undefined {
  try {
    const token = readFileSync(path.join(home, "local-credential"), "utf8").trim();
    return LEGACY_LOCAL_CREDENTIAL_PATTERN.test(token) ? token : undefined;
  } catch {
    return undefined;
  }
}

function normalizeLegacyTarget(target: string): string | null {
  try {
    const trimmed = target.trim();
    if (trimmed.startsWith("tcp://")) {
      const parsed = parseConnectionUri(trimmed);
      const endpoint = parsed.isIpv6
        ? `[${parsed.host}]:${parsed.port}`
        : `${parsed.host}:${parsed.port}`;
      return normalizeLoopbackToLocalhost(endpoint);
    }
    if (trimmed.startsWith("unix://") || trimmed.startsWith("pipe://")) return trimmed;
    if (trimmed.startsWith("/")) return `unix://${trimmed}`;
    if (trimmed.startsWith("\\\\.\\pipe\\")) return `pipe://${trimmed}`;
    if (/^\d+$/.test(trimmed)) return `localhost:${trimmed}`;
    return normalizeLoopbackToLocalhost(trimmed);
  } catch {
    return null;
  }
}

async function resolveLegacyLocalCredentialForPreIpcEndpoint(
  home: string,
  host: string,
): Promise<string | undefined> {
  const instance = await readDaemonInstance(home).catch(() => null);
  if (!instance || instance.ownerEndpoint || !instance.listen) return undefined;
  const selected = normalizeLegacyTarget(host);
  const listening = normalizeLegacyTarget(instance.listen);
  if (!selected || !listening || selected !== listening) return undefined;
  return readLegacyLocalCredential(home);
}

function mapNodePlatform(platform: NodeJS.Platform): HelloClientPlatform {
  if (platform === "darwin") return "macos";
  if (platform === "linux") return "linux";
  if (platform === "win32") return "windows";
  return "unknown";
}

function mapNodeOsName(platform: NodeJS.Platform): string | undefined {
  if (platform === "darwin") return "macOS";
  if (platform === "linux") return "Linux";
  if (platform === "win32") return "Windows";
  return undefined;
}

function resolveCliClientInfo(): HelloClientInfo {
  const name = hostname()
    .replace(/\.local$/i, "")
    .trim()
    .slice(0, 128);
  const osName = mapNodeOsName(process.platform);
  return {
    appKind: "cli",
    platform: mapNodePlatform(process.platform),
    ...(name ? { name } : {}),
    ...(osName ? { osName } : {}),
  };
}

async function connectSelectedDaemon(options: ConnectOptions): Promise<DaemonClient> {
  const timeout = options.timeout ?? defaultConnectTimeout(options.target);
  const home = resolveClientPaseoHome(options.target);
<<<<<<< HEAD
  const credential = resolveDaemonCredential(host, home);
  const client = createHostClient(hostConnection(host), {
    clientId: await getOrCreateCliClientId(home),
    clientType: "cli",
    callerAgentId: process.env.PASEO_AGENT_ID?.trim() || undefined,
    callerAgentWitness: process.env.PASEO_AGENT_CALLER_WITNESS?.trim() || undefined,
=======
  // COMPAT(ownerIpc): added in v0.21.4, remove after 2027-06-15.
  // Already running pre-IPC supervisors publish only listen (no ownerEndpoint).
  // Never retry a failed owner socket over TCP.
  const target =
    options.target.kind === "instance"
      ? await waitForDaemonReady(home, { timeoutMs: timeout, instance: options.instance })
      : { listen: options.target.host, ownerEndpoint: undefined };
  const host = target.ownerEndpoint ?? target.listen;
  const password = target.ownerEndpoint ? undefined : resolveDaemonPassword(host);
  let legacyLocalCredential: string | undefined;
  if (!target.ownerEndpoint && !password) {
    legacyLocalCredential =
      options.target.kind === "instance"
        ? readLegacyLocalCredential(home)
        : await resolveLegacyLocalCredentialForPreIpcEndpoint(home, host);
  }
  const client = createLeanHostClient(host, {
    clientId: await getOrCreateCliClientId(home),
    clientType: "cli",
    clientInfo: resolveCliClientInfo(),
>>>>>>> refs/remotes/upstream/tags/v0.22.0
    appVersion: resolveCliVersion(),
    capabilities: {
      [CLIENT_CAPS.projectlessWorkspaces]: true,
      [CLIENT_CAPS.workspaceArchiveWarnings]: true,
    },
    ...(password ? { password } : {}),
    ...(legacyLocalCredential ? { legacyLocalCredential } : {}),
    connectTimeoutMs: timeout,
    reconnect: { enabled: false },
  });
  try {
    await client.connect();
    return client;
  } catch (error) {
    await client.close();
    throw error;
  }
}

export async function connectToDaemon(options: ConnectOptions): Promise<DaemonClient> {
  try {
    return await connectSelectedDaemon(options);
  } catch (error) {
    throw buildDaemonConnectionCommandError({ ...options, error });
  }
}

/**
 * Try to connect to the daemon, returns null if connection fails
 */
export async function tryConnectToDaemon(options: ConnectOptions): Promise<DaemonClient | null> {
  try {
    return await connectToDaemon(options);
  } catch {
    return null;
  }
}

/** Minimal agent type for ID resolution */
interface AgentLike {
  id: string;
  title?: string | null;
}

const FULL_AGENT_UUID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Resolve an agent ID from a partial ID or name.
 * Supports:
 * - Full ID match
 * - Prefix match (first N characters)
 * - Title/name match (case-insensitive)
 *
 * Returns the full agent ID if found, null otherwise.
 */
export function resolveAgentId(idOrName: string, agents: AgentLike[]): string | null {
  if (!idOrName || agents.length === 0) {
    return null;
  }

  const query = idOrName.toLowerCase();

  // A complete agent UUID is an exact identity, never a name search fallback.
  if (FULL_AGENT_UUID_PATTERN.test(idOrName)) {
    return agents.find((a) => a.id.toLowerCase() === query)?.id ?? null;
  }

  // Try exact ID match first
  const exactMatch = agents.find((a) => a.id === idOrName);
  if (exactMatch) {
    return exactMatch.id;
  }

  // Try ID prefix match
  const prefixMatches = agents.filter((a) => a.id.toLowerCase().startsWith(query));
  if (prefixMatches.length === 1 && prefixMatches[0]) {
    return prefixMatches[0].id;
  }

  // Try title/name match (case-insensitive)
  const titleMatches = agents.filter((a) => a.title?.toLowerCase() === query);
  if (titleMatches.length === 1 && titleMatches[0]) {
    return titleMatches[0].id;
  }

  // Try partial title match
  const partialTitleMatches = agents.filter((a) => a.title?.toLowerCase().includes(query));
  if (partialTitleMatches.length === 1 && partialTitleMatches[0]) {
    return partialTitleMatches[0].id;
  }

  // If we have multiple prefix matches and no unique title match, return first prefix match
  const firstPrefixMatch = prefixMatches[0];
  if (firstPrefixMatch) {
    return firstPrefixMatch.id;
  }

  return null;
}
