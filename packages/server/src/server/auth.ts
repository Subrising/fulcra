<<<<<<< HEAD
import { compare, compareSync, hashSync } from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import {
  DAEMON_AUTH_PROTOCOL_PREFIX,
  DAEMON_PLAIN_PROTOCOL,
  LEGACY_BEARER_PROTOCOL_PREFIX,
  passwordFromBearerToken,
  passwordFromProtocol,
} from "@getpaseo/protocol/daemon-credential";
=======
import { compare, hash, hashSync } from "bcryptjs";
import { isIPv4 } from "node:net";
import type { RequestHandler } from "express";
import type { DaemonPasswordStore } from "./auth/daemon-password-store.js";
>>>>>>> refs/remotes/upstream/tags/v0.21.0
import { matchesLocalCredential } from "./local-credential.js";
import { isHostLinkCredential } from "./host-link-credential.js";

export type RequestPeerLocality = "loopback" | "local_ipc" | "external";

export function isLoopbackIp(address: string): boolean {
  const normalized = address.trim().toLowerCase();
  if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") {
    return true;
  }
  const ipv4 = normalized.startsWith("::ffff:") ? normalized.slice("::ffff:".length) : normalized;
  return isIPv4(ipv4) && ipv4.startsWith("127.");
}

function normalizeForwardedHostToken(raw: string): string | null {
  let token = raw.trim();
  if (!token) return null;
  if (token.startsWith('"') && token.endsWith('"') && token.length >= 2) {
    token = token.slice(1, -1).trim();
  }
  if (token.startsWith("[")) {
    const end = token.indexOf("]");
    return end === -1 ? null : token.slice(1, end);
  }
  const colonCount = token.split(":").length - 1;
  if (colonCount === 1) {
    const [host, port] = token.split(":");
    if (host && port && /^\d+$/.test(port)) {
      return host;
    }
  }
  return token;
}

function toHeaderValues(header: unknown): unknown[] {
  if (Array.isArray(header)) return header;
  if (typeof header === "string") return [header];
  return [];
}

function hasExternalXForwardedFor(header: unknown): boolean {
  for (const value of toHeaderValues(header)) {
    if (typeof value !== "string") return true;
    for (const part of value.split(",")) {
      const host = normalizeForwardedHostToken(part);
      if (!host || !isLoopbackIp(host)) {
        return true;
      }
    }
  }
  return false;
}

function hasExternalForwardedHeader(header: unknown): boolean {
  for (const value of toHeaderValues(header)) {
    if (typeof value !== "string") return true;
    for (const element of value.split(",")) {
      for (const param of element.split(";")) {
        const trimmed = param.trim();
        if (!trimmed.toLowerCase().startsWith("for=")) continue;
        const host = normalizeForwardedHostToken(trimmed.slice(4));
        if (!host || !isLoopbackIp(host)) {
          return true;
        }
      }
    }
  }
  return false;
}

function hasExternalForwardedClient(record: {
  ip?: unknown;
  headers?: Record<string, unknown>;
}): boolean {
  if (typeof record.ip === "string" && !isLoopbackIp(record.ip)) {
    return true;
  }
  const headers = record.headers;
  if (!headers) return false;
  return (
    hasExternalXForwardedFor(headers["x-forwarded-for"]) ||
    hasExternalForwardedHeader(headers.forwarded)
  );
}

function resolveServerInstance(input: {
  socket: { server?: unknown };
  fallbackServer?: object;
}): object | undefined {
  const { socket, fallbackServer } = input;
  if (socket.server && typeof socket.server === "object" && "address" in socket.server) {
    return socket.server;
  }
  if (fallbackServer && "address" in fallbackServer) {
    return fallbackServer;
  }
  return undefined;
}

function resolveServerIsTcp(input: {
  socket: { server?: unknown };
  fallbackServer?: object;
}): boolean {
  const server = resolveServerInstance(input);
  if (!server || typeof (server as { address?: unknown }).address !== "function") {
    return false;
  }
  const address = (server as { address: () => unknown }).address();
  return typeof address === "object" && address !== null;
}

export function classifyRequestPeer(input: {
  request: unknown;
  fallbackServer?: object;
}): RequestPeerLocality {
  const { request, fallbackServer } = input;
  if (!request || typeof request !== "object") {
    return "external";
  }
  const record = request as {
    ip?: unknown;
    headers?: Record<string, unknown>;
    socket?: {
      remoteAddress?: unknown;
      localPort?: unknown;
      destroyed?: unknown;
      server?: unknown;
    };
  };
  const socket = record.socket;
  if (!socket || socket.destroyed === true) {
    return "external";
  }

  let basePeer: "loopback" | "local_ipc";
  if (typeof socket.remoteAddress === "string") {
    if (!isLoopbackIp(socket.remoteAddress)) {
      return "external";
    }
    basePeer = "loopback";
  } else if (
    socket.remoteAddress !== undefined ||
    typeof socket.localPort === "number" ||
    resolveServerIsTcp({ socket, fallbackServer })
  ) {
    return "external";
  } else {
    basePeer = "local_ipc";
  }

  return hasExternalForwardedClient(record) ? "external" : basePeer;
}

export function isLocalSocketRequest(request: unknown): boolean {
  return classifyRequestPeer({ request }) !== "external";
}

export const DAEMON_PASSWORD_BCRYPT_COST = 12;
export const DAEMON_PASSWORD_MAX_UTF8_BYTES = 72;

export interface DaemonPasswordVerification {
  ok: boolean;
  throttled: boolean;
}

export interface DaemonAuthConfig {
  password?: string;
  managedByEnv?: boolean;
  passwordStore?: DaemonPasswordStore;
  getPasswordHash?: () => string | undefined;
  verifyPassword?: (token: string) => Promise<DaemonPasswordVerification>;
  localCredential?: () => string | null;
}

export interface BearerAuthRejectContext {
  path: string;
  method: string;
  hasToken: boolean;
}

interface BearerValidationInput {
  password: string | undefined;
  token: string | null;
}

export async function isBearerTokenValidAsync(input: BearerValidationInput): Promise<boolean> {
  if (isHostLinkCredential(input.token)) return false;
  if (!input.password) {
    return true;
  }
  if (input.token === null) {
    return false;
  }

  return compare(input.token, input.password);
}

export function isBearerTokenValid(input: BearerValidationInput): boolean {
  return isBearerTokenValidSync(input);
}

export function isBearerTokenValidSync(input: BearerValidationInput): boolean {
  if (isHostLinkCredential(input.token)) return false;
  if (!input.password) {
    return true;
  }
  if (input.token === null) {
    return false;
  }

  return compareSync(input.token, input.password);
}

export function hashDaemonPassword(password: string): string {
  return hashSync(password, DAEMON_PASSWORD_BCRYPT_COST);
}

export function hashDaemonPasswordAsync(password: string): Promise<string> {
  return hash(password, DAEMON_PASSWORD_BCRYPT_COST);
}

export function resolveDaemonPasswordHash(auth: DaemonAuthConfig | undefined): string | undefined {
  return auth?.getPasswordHash ? auth.getPasswordHash() : auth?.password;
}

export async function verifyDaemonPasswordToken(
  auth: DaemonAuthConfig | undefined,
  token: string | null,
): Promise<DaemonPasswordVerification> {
  const password = resolveDaemonPasswordHash(auth);
  if (!password) {
    return { ok: true, throttled: false };
  }
  if (token === null) {
    return { ok: false, throttled: false };
  }
  if (auth?.verifyPassword) {
    return auth.verifyPassword(token);
  }
  return { ok: await compare(token, password), throttled: false };
}

export function extractHttpBearerToken(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const [scheme, ...tokenParts] = value.trim().split(/\s+/);
  if (scheme !== "Bearer" || tokenParts.length !== 1) {
    return null;
  }
  // Current clients send `b64u.<base64url>` for any password that is not a plain token.
  return tokenParts[0] ? passwordFromBearerToken(tokenParts[0]) : null;
}

/**
 * The offered subprotocol that carries the password: the encoded `fulcra.auth.` form from current clients first, else
 * the legacy `paseo.bearer.` form from older ones.
 */
export function extractWsBearerProtocol(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const offered = value.split(",").map((protocol) => protocol.trim());
  return (
    offered.find((protocol) => protocol.startsWith(DAEMON_AUTH_PROTOCOL_PREFIX)) ??
    offered.find(
      (protocol) =>
        protocol.startsWith(LEGACY_BEARER_PROTOCOL_PREFIX) &&
        protocol.length > LEGACY_BEARER_PROTOCOL_PREFIX.length,
    ) ??
    null
  );
}

/** The password an offered subprotocol carries (decoded for the current form), or null. */
export function extractWsBearerToken(protocol: string | null): string | null {
  return protocol ? passwordFromProtocol(protocol) : null;
}

/**
 * The subprotocol to answer with. A current client also offers the plain `fulcra.v1`, which carries no secret, so the
 * handshake never echoes the credential; an older client offers only its credential protocol, which is echoed as
 * before (a browser refuses a handshake that answers none of its offers).
 */
export function selectDaemonProtocol(offered: Iterable<string>): string | false {
  const list = [...offered];
  if (!list.some((protocol) => extractWsBearerToken(protocol) !== null)) return false;
  if (list.includes(DAEMON_PLAIN_PROTOCOL)) return DAEMON_PLAIN_PROTOCOL;
  return list.find((protocol) => extractWsBearerToken(protocol) !== null) ?? false;
}

export function createRequireBearerMiddleware(
  auth: DaemonAuthConfig | undefined,
  onReject?: (context: BearerAuthRejectContext) => void,
): RequestHandler {
  return (req, res, next) => {
<<<<<<< HEAD
    if (isHostLinkCredential(extractHttpBearerToken(req.header("authorization")))) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
=======
    const password = resolveDaemonPasswordHash(auth);
>>>>>>> refs/remotes/upstream/tags/v0.21.0
    if (!password || shouldBypassBearerAuth(req.method, req.path)) {
      next();
      return;
    }

    void (async () => {
      try {
        const token = extractHttpBearerToken(req.header("authorization"));
        const localCredential =
          req.path === "/api/status" && isLocalSocketRequest(req)
            ? auth?.localCredential?.()
            : null;
        const isLocal =
          localCredential !== null &&
          localCredential !== undefined &&
          token !== null &&
          matchesLocalCredential(localCredential, token);
        if (!isLocal) {
          const verification = await verifyDaemonPasswordToken(auth, token);
          if (!verification.ok) {
            onReject?.({
              path: req.path,
              method: req.method,
              hasToken: token !== null,
            });
            if (verification.throttled) {
              res.status(429).json({ error: "Too many authentication attempts" });
            } else {
              res.status(401).json({ error: "Unauthorized" });
            }
            return;
          }
        }

        next();
      } catch (error) {
        next(error);
      }
    })();
  };
}

const SELF_AUTHENTICATING_ROUTES = new Set(["/api/files/download", "/mcp/agents"]);

function isBearerFreeRoute(path: string): boolean {
  return path === "/api/health" || SELF_AUTHENTICATING_ROUTES.has(path);
}

export function shouldBypassBearerAuth(method: string, path: string): boolean {
  if (method === "OPTIONS") {
    return true;
  }
  return isBearerFreeRoute(path);
}

export type AgentMcpCaller =
  | { kind: "agent"; agentId: string }
  | { kind: "owner"; callerAgentId: string | undefined }
  | { kind: "forbidden"; reason: string }
  | { kind: "throttled" }
  | { kind: "unauthorized" };

export interface ResolveAgentMcpCallerInput {
  authorizationHeader: string | undefined;
<<<<<<< HEAD
}): Promise<boolean> {
  const token = extractHttpBearerToken(input.authorizationHeader);
  // Reserved report credentials select only native metadata read/consume, never the agent action endpoint.
  if (token?.startsWith("report1.") || isHostLinkCredential(token)) return false;
  if (!input.password) {
    return true;
  }
  if (input.capabilityToken !== null && token !== null) {
    // Constant-time compare; length-guard first because timingSafeEqual throws
    // on differing buffer lengths.
    const provided = Buffer.from(token);
    const expected = Buffer.from(input.capabilityToken);
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return true;
=======
  queryCallerAgentId: string | undefined;
  resolveAgentToken: (token: string) => string | null;
  localCredential: string | null;
  allowLocalCredential: boolean;
  passwordHash: string | undefined;
  verifyPassword?: (token: string) => Promise<DaemonPasswordVerification>;
}

/**
 * Resolves the authenticated caller for `/mcp/agents`, which is exempt from the
 * global daemon-password middleware and enforces its own auth boundary. Fails
 * closed even when no daemon password is configured so callers cannot drop
 * credentials to become an unrestricted owner.
 *
 * Resolution order:
 * 1. Per-agent capability token -> agent caller strictly bound to its agentId
 *    (rejects mismatched `?callerAgentId=` with `forbidden`).
 * 2. Daemon `localCredential` (`$PASEO_HOME/local-credential`) on local
 *    transports only -> owner caller.
 * 3. Configured daemon password -> owner caller (or `throttled` under rate limit).
 * 4. Anything else -> `unauthorized`.
 */
export async function resolveAgentMcpCaller(
  input: ResolveAgentMcpCallerInput,
): Promise<AgentMcpCaller> {
  const token = extractHttpBearerToken(input.authorizationHeader);
  if (token === null) {
    return { kind: "unauthorized" };
  }

  const boundAgentId = input.resolveAgentToken(token);
  if (boundAgentId !== null) {
    if (input.queryCallerAgentId !== undefined && input.queryCallerAgentId !== boundAgentId) {
      return {
        kind: "forbidden",
        reason: "callerAgentId does not match token",
      };
    }
    return { kind: "agent", agentId: boundAgentId };
  }

  if (
    input.allowLocalCredential &&
    input.localCredential !== null &&
    matchesLocalCredential(input.localCredential, token)
  ) {
    return { kind: "owner", callerAgentId: input.queryCallerAgentId || undefined };
  }

  if (input.passwordHash) {
    const verification = input.verifyPassword
      ? await input.verifyPassword(token)
      : { ok: await compare(token, input.passwordHash), throttled: false };
    if (verification.ok) {
      return { kind: "owner", callerAgentId: input.queryCallerAgentId || undefined };
    }
    if (verification.throttled) {
      return { kind: "throttled" };
>>>>>>> refs/remotes/upstream/tags/v0.21.0
    }
  }

  return { kind: "unauthorized" };
}
