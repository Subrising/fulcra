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
import type { RequestHandler } from "express";
import type { DaemonPasswordStore } from "./auth/daemon-password-store.js";
>>>>>>> refs/remotes/upstream/tags/v0.21.1
import { matchesLocalCredential } from "./local-credential.js";
import { isHostLinkCredential } from "./host-link-credential.js";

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
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    if (!password || shouldBypassBearerAuth(req.method, req.path)) {
      next();
      return;
    }

    void (async () => {
      try {
        const token = extractHttpBearerToken(req.header("authorization"));
        const localCredential = req.path === "/api/status" ? auth?.localCredential?.() : null;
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
 * 2. Daemon `localCredential` (`$PASEO_HOME/local-credential`) -> owner caller.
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

  if (input.localCredential !== null && matchesLocalCredential(input.localCredential, token)) {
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
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    }
  }

  return { kind: "unauthorized" };
}
