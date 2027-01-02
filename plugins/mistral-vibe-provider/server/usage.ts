import type { UsageInput } from "../shared/input.js";
<<<<<<< HEAD
import { promises as fs } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { execCommand } from "@getpaseo/plugin/server";
import {
  hashAccountKey,
=======
import { z } from "zod";
import {
>>>>>>> refs/remotes/upstream/tags/v0.23.0
  toneFromUsedPct,
  unavailable,
  windowFromUsedPct,
  type UsageAccount,
  type UsageDetail,
  type UsageReport,
<<<<<<< HEAD
  type UsageWindow,
} from "@getpaseo/plugin/server/usage";

const BUDGET_URL = "https://api.mistral.ai/v1/billing/budget";
const API_KEY_ENV = "MISTRAL_API_KEY";
// Vibe stores its login under this service, with the env var name as the account.
const KEYCHAIN_SERVICE = "ai.mistral.vibe";
const KEYCHAIN_TIMEOUT_MS = 2_000;
=======
  type UsageScope,
  type UsageWindow,
} from "@getpaseo/plugin/server/usage";
import {
  ACCOUNT_SWITCHED_ERROR,
  discoverActiveLogin,
  reopenLogin,
  systemEnvironment,
  type ReopenedLogin,
  type UsageEnvironment,
} from "./credentials.js";

export { createSystemEnvironment, type UsageEnvironment } from "./credentials.js";

const DEFAULT_API_ORIGIN = "https://api.mistral.ai";
const BUDGET_PATH = "/v1/billing/budget";
const WORKSPACES_PATH = "/v1/users/me/workspaces";
const WORKSPACES_PAGE_SIZE = 100;
const WORKSPACES_MAX_PAGES = 10;
const HTTP_TIMEOUT_MS = 15_000;

// Printable ASCII without spaces: the only tokens/header values an HTTP header can carry safely.
const SENDABLE_HEADER_VALUE = /^[\x21-\x7e]+$/;
>>>>>>> refs/remotes/upstream/tags/v0.23.0

const BudgetSchema = z.object({
  usage_percentage: z.number().finite().nonnegative(),
  reset_at: z.string().datetime({ offset: true }).nullish(),
  payg_enabled: z.boolean().nullish(),
});
const BudgetResponseSchema = z.object({
  vibe_budget: z.unknown().optional(),
  api_budget: z.unknown().optional(),
});
<<<<<<< HEAD
=======
const WorkspacesPageSchema = z.object({
  workspaces: z.array(
    z.object({
      id: z.string().min(1),
      organization_id: z.string().min(1),
    }),
  ),
});
>>>>>>> refs/remotes/upstream/tags/v0.23.0

const BUDGETS = [
  {
    field: "vibe_budget",
    id: "monthly",
    label: "Monthly",
    shortLabel: "mo",
    extraId: "extra_usage",
    extraLabel: "Extra usage",
  },
  {
    field: "api_budget",
    id: "api_monthly",
    label: "API · Monthly",
    shortLabel: "API",
    extraId: "api_extra_usage",
    extraLabel: "API extra usage",
  },
] as const;

<<<<<<< HEAD
function vibeHome(env: UsageEnvironment): string {
  return env.variables["VIBE_HOME"] || join(env.homeDir, ".vibe");
}

// Vibe reads `$VIBE_HOME/.env` with python-dotenv, so a line here means what it means there:
// optional `export`, quoted or unquoted key and value, ` # comment` tails, and the last assignment
// wins, even an empty one (an empty value is no key).
const DOTENV_LINE =
  /^\s*(?:export\s+)?(?:'([^']+)'|([^=#\s]+))\s*=\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)"|(.*))/;

function parseDotenvValue(content: string, name: string): string | undefined {
  let found: string | undefined;
  for (const line of content.split(/\r\n|\n|\r/)) {
    const match = DOTENV_LINE.exec(line);
    if (!match || (match[1] ?? match[2]) !== name) continue;
    const quoted = match[3] ?? match[4];
    const value =
      quoted !== undefined
        ? quoted.replace(/\\(["'\\])/g, "$1")
        : (match[5] ?? "").replace(/\s+#.*/, "").trimEnd();
    found = value;
  }
  return found || undefined;
}

/** Everything the usage source takes from the machine, so tests can supply synthetic ones. */
export interface UsageEnvironment {
  fetch: typeof fetch;
  platform: NodeJS.Platform;
  /** The environment variables Vibe would see: `MISTRAL_API_KEY` and `VIBE_HOME`. */
  variables: Readonly<Record<string, string | undefined>>;
  /** The user's home directory, where Vibe keeps `.vibe` unless `VIBE_HOME` says otherwise. */
  homeDir: string;
  /** The Keychain password Vibe stored under `service` for `MISTRAL_API_KEY`, if any. */
  readKeychain(service: string): Promise<string | undefined>;
}

async function readMacKeychain(service: string): Promise<string | undefined> {
  try {
    // The absolute path, as Vibe uses: a `security` planted on PATH must not see Keychain queries.
    const { stdout } = await execCommand(
      "/usr/bin/security",
      ["find-generic-password", "-a", API_KEY_ENV, "-w", "-s", service],
      { timeout: KEYCHAIN_TIMEOUT_MS },
    );
    return stdout.trim() || undefined;
  } catch {
    return undefined;
  }
}

const systemEnvironment: UsageEnvironment = {
  fetch: (input, init) => fetch(input, init),
  platform: process.platform,
  variables: process.env,
  homeDir: homedir(),
  readKeychain: readMacKeychain,
};

async function readApiKey(input: UsageInput, env: UsageEnvironment): Promise<string | undefined> {
  if (input.store === "env") return env.variables[API_KEY_ENV] || undefined;
  if (input.store === "keychain") return env.readKeychain(KEYCHAIN_SERVICE);
  try {
    // Vibe never reads a FIFO (e.g. a 1Password environment file): opening one blocks.
    if (!(await fs.stat(input.path)).isFile()) return undefined;
    return parseDotenvValue(await fs.readFile(input.path, "utf8"), API_KEY_ENV);
  } catch {
    return undefined;
  }
}

// Printable ASCII without spaces: the only keys an HTTP header can carry, and Vibe refuses the rest.
const SENDABLE_KEY = /^[\x21-\x7e]+$/;

export async function fetchUsage(
  input: UsageInput,
  env: UsageEnvironment = systemEnvironment,
): Promise<UsageReport> {
  const apiKey = await readApiKey(input, env);
  if (!apiKey) throw new Error("Mistral Vibe login store no longer exists");
  // An invalid header value makes fetch throw an error that quotes the whole Bearer value.
  if (!SENDABLE_KEY.test(apiKey)) {
    throw new Error("Mistral Vibe login is not a valid API key (check for stray whitespace)");
  }

  const res = await env
    .fetch(BUDGET_URL, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    })
    .catch(() => {
      // Never forward the raw error: a fetch failure can echo the request headers.
      throw new Error("Could not reach the Mistral billing API");
    });
=======
interface AuthenticatedGetOptions {
  url: string;
  bearerToken: string;
  invalidTokenMessage: string;
  extraHeaders?: Readonly<Record<string, string>>;
  unreachableMessage: string;
  env: UsageEnvironment;
}

/**
 * Single credentialed-request boundary for all Mistral API calls: validates every header value
 * before invoking `fetch`, blocks redirects, enforces the request deadline, and replaces raw
 * transport errors so Bearer headers can never leak into error messages.
 */
async function authenticatedGet({
  url,
  bearerToken,
  invalidTokenMessage,
  extraHeaders,
  unreachableMessage,
  env,
}: AuthenticatedGetOptions): Promise<Response> {
  if (!SENDABLE_HEADER_VALUE.test(bearerToken)) {
    throw new Error(invalidTokenMessage);
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${bearerToken}`,
    Accept: "application/json",
  };
  if (extraHeaders) {
    for (const [name, value] of Object.entries(extraHeaders)) {
      if (!SENDABLE_HEADER_VALUE.test(value)) {
        throw new Error(`Mistral Vibe request header ${name} is invalid`);
      }
      headers[name] = value;
    }
  }
  return env
    .fetch(url, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
      headers,
    })
    .catch(() => {
      // Never forward the raw error: a fetch failure can echo the request headers.
      throw new Error(unreachableMessage);
    });
}

interface ResolvedTenant {
  organizationId: string;
  workspaceId?: string;
}

type TenantResolution =
  | { status: "ok"; tenant: ResolvedTenant }
  | { status: "rejected"; httpStatus: number }
  | { status: "missing" };

async function discoverTenant(
  audience: string,
  idToken: string,
  workspaceSelection: string | undefined,
  env: UsageEnvironment,
): Promise<TenantResolution> {
  const base = audience.replace(/\/+$/, "");
  for (let page = 0; page < WORKSPACES_MAX_PAGES; page += 1) {
    const offset = page * WORKSPACES_PAGE_SIZE;
    const res = await authenticatedGet({
      url: `${base}${WORKSPACES_PATH}?limit=${WORKSPACES_PAGE_SIZE}&offset=${offset}`,
      bearerToken: idToken,
      invalidTokenMessage: "Mistral Vibe OIDC token is invalid",
      unreachableMessage: "Could not reach the Mistral workspace API",
      env,
    });
    if (res.status === 401) return { status: "rejected", httpStatus: res.status };
    if (!res.ok) throw new Error(`Mistral workspace API returned ${res.status}`);
    const parsed = WorkspacesPageSchema.safeParse(
      await res.json().catch(() => {
        throw new Error("Mistral returned an unreadable workspace response");
      }),
    );
    if (!parsed.success) throw new Error("Mistral returned an invalid workspace response");
    for (const workspace of parsed.data.workspaces) {
      if (!workspaceSelection || workspace.id === workspaceSelection) {
        return {
          status: "ok",
          tenant: { organizationId: workspace.organization_id, workspaceId: workspace.id },
        };
      }
    }
    if (parsed.data.workspaces.length < WORKSPACES_PAGE_SIZE) break;
  }
  return { status: "missing" };
}

type ReopenedOidcLogin = Extract<ReopenedLogin, { kind: "oidc" }>;

async function resolveOidcTenant(
  login: ReopenedOidcLogin,
  env: UsageEnvironment,
): Promise<TenantResolution> {
  if (login.knownTenant) return { status: "ok", tenant: login.knownTenant };
  return discoverTenant(login.audience, login.idToken, login.workspaceId, env);
}

async function fetchBudgetReport({
  origin,
  bearerToken,
  invalidTokenMessage,
  extraHeaders,
  forbiddenActor,
  env,
}: {
  origin: string;
  bearerToken: string;
  invalidTokenMessage: string;
  extraHeaders?: Readonly<Record<string, string>>;
  forbiddenActor: "key" | "account";
  env: UsageEnvironment;
}): Promise<UsageReport> {
  const res = await authenticatedGet({
    url: `${origin.replace(/\/+$/, "")}${BUDGET_PATH}`,
    bearerToken,
    invalidTokenMessage,
    extraHeaders,
    unreachableMessage: "Could not reach the Mistral billing API",
    env,
  });
>>>>>>> refs/remotes/upstream/tags/v0.23.0
  if (res.status === 401) {
    return unavailable({ kind: "rejected", status: res.status, refreshedBy: "vibe" });
  }
  if (res.status === 403) {
<<<<<<< HEAD
    return unavailable({
      kind: "no_quota",
      detail:
        "Mistral denied billing access (403). The key may lack see_org_inference_usage permission.",
=======
    const actor = forbiddenActor === "key" ? "The key" : "Your account";
    return unavailable({
      kind: "no_quota",
      detail: `Mistral denied billing access (403). ${actor} may lack see_org_inference_usage permission.`,
>>>>>>> refs/remotes/upstream/tags/v0.23.0
    });
  }
  if (res.status === 404) {
    return unavailable({
      kind: "no_quota",
      detail: "Mistral's billing allowance endpoint is unavailable for this account (404).",
    });
  }
  if (!res.ok) throw new Error(`Mistral billing API returned ${res.status}`);

  const response = BudgetResponseSchema.safeParse(
    await res.json().catch(() => {
      throw new Error("Mistral returned an unreadable billing response");
    }),
  );
  if (!response.success) throw new Error("Mistral returned an invalid billing response");
  const windows: UsageWindow[] = [];
  const details: UsageDetail[] = [];
  // Vibe's billing contract describes monthly allowances. Preserve the original
  // Vibe window ID so saved pins continue to identify the same quota.
  // https://github.com/mistralai/mistral-vibe/blob/main/vibe/app_server/_billing.py
  for (const spec of BUDGETS) {
    const raw = response.data[spec.field];
    if (raw == null) continue;
    const budget = BudgetSchema.safeParse(raw);
    if (!budget.success) {
      details.push({
        id: `${spec.id}_invalid`,
        label: spec.label,
        value: "Usage unavailable: invalid allowance data",
      });
      continue;
    }
    const allowance = budget.data;
    windows.push(
      windowFromUsedPct({
        id: spec.id,
        label: spec.label,
        shortLabel: spec.shortLabel,
        summary: true,
        utilizationPct: allowance.usage_percentage,
        resetsAt: allowance.reset_at,
        tone: toneFromUsedPct(allowance.usage_percentage),
      }),
    );
    if (allowance.payg_enabled != null) {
      const value = allowance.payg_enabled ? "Enabled" : "Disabled";
      details.push({ id: spec.extraId, label: spec.extraLabel, value });
    }
  }
  if (windows.length === 0)
    return unavailable({
      kind: "no_quota",
      detail: "Mistral returned no valid Vibe or API allowance. Missing data is not zero usage.",
    });
  return { status: "available", windows, details };
}

<<<<<<< HEAD
/** What distinguishes one login from another of the same store; keeps account keys stable. */
function accountLocator(input: UsageInput): string {
  if (input.store === "env") return API_KEY_ENV;
  if (input.store === "keychain") return KEYCHAIN_SERVICE;
  return input.path;
}

/** Same precedence as Vibe: process env, then `$VIBE_HOME/.env`, then the macOS Keychain. */
export async function discover(env: UsageEnvironment = systemEnvironment): Promise<UsageAccount[]> {
  const candidates: UsageInput[] = [
    { store: "env" },
    { store: "dotenv", path: join(vibeHome(env), ".env") },
  ];
  if (env.platform === "darwin") {
    candidates.push({ store: "keychain" });
  }
  for (const input of candidates) {
    if (await readApiKey(input, env)) {
      return [
        {
          key: hashAccountKey(`mistral-vibe:${input.store}:${accountLocator(input)}`),
          harness: "Vibe",
          input,
        },
      ];
    }
  }
  return [];
=======
async function fetchOidcUsage(
  login: ReopenedOidcLogin,
  env: UsageEnvironment,
): Promise<UsageReport> {
  if (login.expiresAtMs <= env.now()) {
    return unavailable({
      kind: "expired",
      expiresAt: new Date(login.expiresAtMs).toISOString(),
      refreshedBy: "vibe",
    });
  }

  const resolved = await resolveOidcTenant(login, env);
  if (resolved.status === "rejected") {
    return unavailable({ kind: "rejected", status: resolved.httpStatus, refreshedBy: "vibe" });
  }
  if (resolved.status === "missing") {
    return unavailable({
      kind: "no_quota",
      detail: "No accessible Mistral workspace found for this account.",
    });
  }
  if (login.expectedOrgId && resolved.tenant.organizationId !== login.expectedOrgId) {
    throw new Error(ACCOUNT_SWITCHED_ERROR);
  }

  const extraHeaders: Record<string, string> = {
    "x-external-organization-id": resolved.tenant.organizationId,
    ...(resolved.tenant.workspaceId
      ? { "x-external-workspace-id": resolved.tenant.workspaceId }
      : {}),
  };

  return fetchBudgetReport({
    origin: login.audience,
    bearerToken: login.idToken,
    invalidTokenMessage: "Mistral Vibe OIDC token is invalid",
    extraHeaders,
    forbiddenActor: "account",
    env,
  });
}

export async function fetchUsage(
  input: UsageInput,
  env: UsageEnvironment = systemEnvironment,
): Promise<UsageReport> {
  const reopened = await reopenLogin(input, env);
  if (!reopened) throw new Error("Mistral Vibe login store no longer exists");
  if (reopened.kind === "oidc") {
    return fetchOidcUsage(reopened, env);
  }

  return fetchBudgetReport({
    origin: DEFAULT_API_ORIGIN,
    bearerToken: reopened.apiKey,
    invalidTokenMessage: "Mistral Vibe login is not a valid API key (check for stray whitespace)",
    forbiddenActor: "key",
    env,
  });
}

export async function discover(
  scope: UsageScope = { kind: "global" },
  env: UsageEnvironment = systemEnvironment,
): Promise<UsageAccount[]> {
  const account = await discoverActiveLogin(scope, env);
  return account ? [account] : [];
>>>>>>> refs/remotes/upstream/tags/v0.23.0
}
