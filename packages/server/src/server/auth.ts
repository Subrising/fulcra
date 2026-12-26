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
import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import type { DaemonPasswordStore } from "./auth/daemon-password-store.js";
>>>>>>> refs/remotes/upstream/tags/v0.20.2
import { matchesLocalCredential } from "./local-credential.js";
import { isHostLinkCredential } from "./host-link-credential.js";

export const DAEMON_PASSWORD_BCRYPT_COST = 12;
export const DAEMON_PASSWORD_MAX_UTF8_BYTES = 72;

export interface DaemonAuthConfig {
  password?: string;
  managedByEnv?: boolean;
  passwordStore?: DaemonPasswordStore;
  getPasswordHash?: () => string | undefined;
  verifyPassword?: (token: string) => Promise<{ ok: boolean; throttled: boolean }>;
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
): Promise<{ ok: boolean; throttled: boolean }> {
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
>>>>>>> refs/remotes/upstream/tags/v0.20.2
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

/**
 * Authorizes a request to the Agent MCP endpoint (/mcp/agents), which is exempt
 * from the global daemon-password middleware. Accepts either the per-daemon-run
 * capability token the daemon injects into its own agents' configs and MCP
 * client, or a valid daemon-password bearer (so existing password-authenticated
 * callers keep working). When no daemon password is configured the endpoint is
 * open, matching the global middleware's behavior.
 */
export async function isAgentMcpRequestAuthorized(input: {
  password: string | undefined;
  verifyPassword?: (token: string) => Promise<{ ok: boolean; throttled: boolean }>;
  capabilityToken: string | null;
  authorizationHeader: string | undefined;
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
    }
  }
  if (token === null) {
    return false;
  }
  if (input.verifyPassword) {
    return (await input.verifyPassword(token)).ok;
  }
  return isBearerTokenValidAsync({ password: input.password, token });
}
