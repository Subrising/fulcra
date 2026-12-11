import type { PaseoApi } from "@getpaseo/client";
import type { ZodType, input as ZodInput, output as ZodOutput } from "zod";
import type { PluginRpcContract, PluginSubscriptionContract, PluginWireInput } from "../rpc.js";
import type { PluginCleanup } from "../contracts.js";
import type { ProviderRegistration } from "./provider.js";
import type { UsageSourceRegistration } from "./usage.js";
import type { PluginLifecycleRegistration } from "./lifecycle.js";
import type { PluginNotifications } from "./notifications.js";
import type { TunnelProviderRegistration } from "./tunnel.js";
import type { WorktreeManagerRegistration } from "./worktree.js";

export interface PluginHandlerContext {
  paseo: PaseoApi;
  management?: import("./management.js").PluginManagementContextV11;
}

/** What a subscription handler receives beside its input. */
export interface PluginSubscriptionContext<Event = unknown> extends PluginHandlerContext {
  /**
   * Sends one event to this subscriber. A `Uint8Array` event travels as a binary frame; any other
   * event is JSON and must not contain a `Uint8Array`. Resolves once the event left the plugin
   * process. Events pushed after `signal` aborts are dropped.
   */
  push(event: Event): Promise<void>;
  /** Aborts when the subscriber releases, disconnects, or the plugin stops. */
  signal: AbortSignal;
}

export type PluginSettingsState<Schema extends ZodType> =
  | {
      status: "ready";
      revision: string;
      values: ZodOutput<Schema>;
    }
  | {
      status: "invalid";
      revision: string;
      error: string;
    };

export interface PluginSettings<Schema extends ZodType> {
  read(): Promise<PluginSettingsState<Schema>>;
  subscribe(listener: (state: PluginSettingsState<Schema>) => void | Promise<void>): PluginCleanup;
}

// Secrets the operator stored for this plugin in the host's login keychain. The host namespaces every
// name by plugin id; `exists` never reads the value. Hosts that predate this capability omit it.
// FULCRA(plugin-sdk): `save` and `remove` keep secrets the plugin itself collected (for example a cluster sign-in) in
// the OS credential store, under `ai.fulcra.plugin-store.<plugin id>`. `read` and `exists` see those first, then the
// operator's legacy `ai.fulcra.plugin.<plugin id>` items, which stay read-only. Hosts that predate them omit them.
export interface PluginSecrets {
  read(name: string): Promise<string | null>;
  exists(name: string): Promise<boolean>;
  save?(name: string, value: string): Promise<void>;
  remove?(name: string): Promise<void>;
}

// A notification for the user. Every accepted one joins the host's in-app list; only `now` also
// pushes to the Fulcra apps. Title only, at most 120 characters, one line. Idempotent by `key`:
// repeating a key returns the original. Requires `requirements.notify: true` in the manifest.
export interface PluginNotifyInput {
  key: string;
  title: string;
  urgency: "now" | "today" | "fyi";
  // An app route ("/inbox/…") or a fulcra:// link.
  deepLink?: string;
}

export interface PluginNotifyResult {
  id: string;
  duplicate: boolean;
}

// A provider API request the host makes for the plugin with a connected account's credential.
// `path` is relative to the account's provider API base (api.github.com; https://<site>/rest/api/…
// for Jira; api.bitbucket.org/2.0/… or the Bitbucket Data Center site's /rest/…). Authentication is
// the host's: an Authorization, Cookie or Host header is refused.
export interface PluginCredentialRequest {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  query?: Record<string, string | number | boolean | Array<string | number | boolean>>;
  headers?: Record<string, string>;
  body?: unknown;
}

// The provider's answer with the account's secret scrubbed out. `headers` holds only content-type,
// etag, last-modified, link, retry-after and the x-ratelimit-* headers. `body` is parsed JSON when
// the provider answered JSON, otherwise text.
export interface PluginCredentialResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

// The shared credential store. The plugin never receives a secret. `request` reaches only accounts
// of connectors listed in the manifest's `requirements.credentials`; methods other than GET also
// need `requirements.credentialsWrite`. Each account has a per-minute request budget.
export interface PluginCredentials {
  request(
    accountId: string,
    connectorId: string,
    request: PluginCredentialRequest,
  ): Promise<PluginCredentialResponse>;
  // Once per item: copies a token this plugin stored with `security add-generic-password` under
  // `ai.fulcra.plugin.<runtime id>` into an account. The old item is left untouched.
  importLegacy(input: {
    secretName: string;
    connector: string;
    site?: string | null;
    email?: string | null;
  }): Promise<{ accountId: string; imported: boolean }>;
}

export interface PluginServerContext extends PluginLifecycleRegistration {
  inputObservations: import("./trusted.js").TrustedPluginServer["inputObservations"];
  /** Available only in a bundled index.host.js contribution; ordinary plugins are refused. */
  admission: import("./trusted.js").TrustedPluginServer["admission"];
  guard: import("./trusted.js").TrustedPluginServer["guard"];
  claude: import("./trusted.js").TrustedPluginServer["claude"];
  issueProvenance: import("./trusted.js").TrustedPluginServer["issueProvenance"];
  secrets?: PluginSecrets;
  // Hosts that predate these capabilities omit them.
  notify?(input: PluginNotifyInput): Promise<PluginNotifyResult>;
  credentials?: PluginCredentials;
  registerSettings<Schema extends ZodType>(
    definition: import("../settings.js").SettingsDefinition<Schema>,
  ): PluginSettings<Schema>;
  /**
   * Serves a subscription.
   *
   * - Returning `undefined` synchronously keeps the subscription open until `signal` aborts.
   * - Returning a `PluginCleanup` function (synchronously or from an `async` handler) keeps the
   *   subscription open until `signal` aborts, then invokes the cleanup once (or immediately if
   *   `signal` already aborted during async setup).
   * - Resolving an `async` handler to `undefined` closes the subscription cleanly; async setup
   *   that should remain open must return its cleanup function.
   * - Throwing synchronously refuses the subscription; rejecting a returned promise closes the
   *   subscription with the error.
   */
  handle<InputSchema extends ZodType, EventSchema extends ZodType>(
    contract: PluginSubscriptionContract<InputSchema, EventSchema>,
    handler: (
      input: ZodOutput<InputSchema>,
      context: PluginSubscriptionContext<PluginWireInput<ZodInput<EventSchema>>>,
    ) => void | PluginCleanup | Promise<void | PluginCleanup>,
  ): void;
  handle<InputSchema extends ZodType, OutputSchema extends ZodType>(
    contract: PluginRpcContract<InputSchema, OutputSchema>,
    handler: (
      input: ZodOutput<InputSchema>,
      context: PluginHandlerContext,
<<<<<<< HEAD
    ) => ZodInput<OutputSchema> | Promise<ZodInput<OutputSchema>>,
    /** D13: `readOnly` declares a read. A read-only device may call only the bundled Command Centre plugin's reads. */
    options?: { readOnly?: boolean },
=======
    ) => PluginWireInput<ZodInput<OutputSchema>> | Promise<PluginWireInput<ZodInput<OutputSchema>>>,
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  ): void;
  registerProvider(provider: ProviderRegistration): void;
  registerUsageSource(source: UsageSourceRegistration): void;
  registerWorktreeManager(manager: WorktreeManagerRegistration): () => void;
  registerTunnelProvider(provider: TunnelProviderRegistration): () => void;
  notifications: PluginNotifications;
}

export type PluginServerContribution = (server: PluginServerContext) => PluginCleanup;
