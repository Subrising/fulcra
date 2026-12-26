import { changePluginCacheBytes } from "../agent/history-load.js";
import { daemonChildExecArgv } from "../child-exec-argv.js";
import { PluginCatalogPaging, type CatalogReadState } from "./catalog-paging.js";
import { managementFailure, managementMethod, managementReason } from "./management-error.js";
import { readPackagedBundles } from "./packaged-bundles.js";
import type { TrustedPlugins } from "./trusted.js";
import type { ManagementInvocation, ManagementTarget } from "./management.js";
import { validateWorktreePath } from "../../utils/worktree-path.js";
import type { PluginHookPayload } from "@getpaseo/plugin/server";
import type { PluginLifecycleBeforeName, PluginWireBeforeRequests } from "./lifecycle/index.js";
import { SessionAttachments, type SessionOpenPlugin } from "./session-attachments.js";
import type { UsageScope } from "@getpaseo/plugin/server/usage";
import {
  ProviderInspectionSchema,
  ProviderUpdateCheckSchema,
  ProviderUpdateResultSchema,
  ProviderStatusSchema,
  type ProviderInspection,
  type ProviderUpdateCheck,
  type ProviderUpdateContext,
  type ProviderUpdateReport,
  type ProviderUpdateResult,
  type ProviderInstallationContext,
  type ProviderUpdateCheckContext,
  type ProviderStatus,
  type ProviderStatusRequest,
} from "@getpaseo/plugin/server/provider";
import type {
  PluginHookEvents,
  PluginHookAgent,
  PluginHookWorkspace,
  AgentToolResult,
  PluginWorktreeCreateInput,
  PluginWorktreeRemoveRequest,
  PluginWorktreeRestoreRequest,
  TunnelEvent,
  TunnelProviderStatus,
  TunnelTarget,
} from "@getpaseo/plugin/server";
import { z } from "zod";
import {
  validateArchiveCheckResult,
  validateBeforeRequest,
  validateBeforeResult,
} from "./lifecycle/index.js";
import { fork } from "node:child_process";
import { stat, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import type pino from "pino";
import {
  PROVIDER_CAPABILITIES,
  requireProviderCapabilities,
  type ProviderConnectRequest,
  type ProviderCatalogOptions,
  type ProviderConnection,
  type ProviderEvent,
  type ProviderInput,
} from "@getpaseo/plugin/server/provider";
import type { PluginLogEntry } from "@getpaseo/protocol/messages";
import { compileDirectoryPlugin } from "./compiler.js";
<<<<<<< HEAD
import { readPluginManifest } from "./manifest.js";
import { assertPluginCompatibility } from "@getpaseo/protocol/plugin-requirements";
import type { PluginRequirements } from "@getpaseo/protocol/messages";
=======
import type { PluginRequirements, WorkspaceArchiveWarning } from "@getpaseo/protocol/messages";
>>>>>>> refs/remotes/upstream/tags/v0.22.3
import type {
  PluginProcessMessage,
  PluginProcessRequest,
  PluginProviderMetadata,
  PluginTunnelProviderMetadata,
  PluginUsageSourceMetadata,
  PluginWorktreeManagerCapabilities,
} from "./plugin-process-protocol.js";
import {
  PluginProcessMessageSchema,
  TunnelProviderStatusSchema,
} from "./plugin-process-protocol.js";
import {
  BufferedPluginSubscription,
  type PluginRuntimeSubscription,
} from "./runtime-subscription.js";
import { PluginSessionSocket } from "./session-socket.js";
import type { PluginHostCall } from "./plugin-host-calls.js";
import { InternalPluginChild } from "./internal-child.js";
import { evaluateBundle } from "./bundle-evaluator.js";
import {
  PluginNotificationDispatcher,
  type PluginNotificationDelivery,
  type ValidatedPluginNotification,
} from "./notifications.js";

const REQUEST_TIMEOUT_MS = 30_000;
const WORKTREE_MANAGER_TIMEOUT_MS = 120_000;
const TOOL_CALL_TIMEOUT_MS = 10 * 60_000;

const worktreeCreateResultSchema = z
  .object({ type: z.literal("created"), path: z.string().min(1) })
  .strip()
  .nullable();
const worktreeRemoveResultSchema = z
  .object({ type: z.literal("removed") })
  .strip()
  .nullable();
const worktreeRestoreResultSchema = z
  .object({ type: z.literal("restored"), path: z.string().min(1) })
  .strip()
  .nullable();

export interface PluginWorktreeManagerRuntime {
  hasWorktreeManager(options?: {
    operation?: "create" | "remove" | "restore";
    preferredPluginId?: string;
  }): boolean;
  createWorktree(
    request: PluginWorktreeCreateInput,
    options?: { signal?: AbortSignal },
  ): Promise<{ pluginId: string; path: string } | null>;
  removeWorktree(
    request: PluginWorktreeRemoveRequest,
    options?: { preferredPluginId?: string; signal?: AbortSignal },
  ): Promise<{ pluginId: string } | null>;
  restoreWorktree(
    request: PluginWorktreeRestoreRequest,
    options?: { preferredPluginId?: string; signal?: AbortSignal },
  ): Promise<{ pluginId: string; path: string } | null>;
}
const MAX_LOG_ENTRIES = 500;
const MAX_LOG_BYTES = 256 * 1024;
const MAX_LOG_LINE_BYTES = 16 * 1024;
const SOFT_SHUTDOWN_TIMEOUT_MS = 2_000;

interface PluginOutputStream {
  on(event: "data", listener: (chunk: Buffer | string) => void): this;
}

interface PluginChild {
  connected: boolean;
  killed: boolean;
  stdout?: PluginOutputStream | null;
  stderr?: PluginOutputStream | null;
  send(message: PluginProcessRequest, callback?: (error: Error | null) => void): boolean;
  kill(signal?: NodeJS.Signals): boolean;
  disconnect(): void;
  on(event: "message", listener: (message: unknown) => void): this;
  on(event: "close", listener: (code: number | null, signal: NodeJS.Signals | null) => void): this;
}

interface PendingInvocation {
  resolve: (output: unknown) => void;
  reject: (error: Error) => void;
<<<<<<< HEAD
  timeout: ReturnType<typeof setTimeout>;
  management?: ManagementInvocation;
=======
  /** Absent for requests without a deadline. */
  timeout?: ReturnType<typeof setTimeout>;
  report?: (report: ProviderUpdateReport) => void;
}

interface PluginRequestOptions {
  signal?: AbortSignal;
  /** Receives `provider.installation.report` messages for the request. */
  report?: (report: ProviderUpdateReport) => void;
  /** Overrides the default per-message timeout (e.g. shared budget across serial worktree managers). */
  timeoutMs?: number;
>>>>>>> refs/remotes/upstream/tags/v0.22.3
}

interface LoadedPlugin {
  managementTarget?: ManagementTarget;
  bundledDirectory?: string;
  id: string;
  /** The manifest name, or the id when the manifest has none. */
  name: string;
  instanceId: string;
  requirements: PluginRequirements | undefined;
  clientBundle: string;
  /** Lets a client that already holds this bundle skip downloading it again. */
  clientBundleHash: string;
  methods: ReadonlySet<string>;
<<<<<<< HEAD
  /** D13: the methods the plugin registered as reads. */
  readMethods: ReadonlySet<string>;
=======
  subscriptionMethods: ReadonlySet<string>;
  subscriptions: Map<string, BufferedPluginSubscription>;
>>>>>>> refs/remotes/upstream/tags/v0.22.3
  hooks: string[];
  worktreeManager: PluginWorktreeManagerCapabilities | null;
  providers: readonly PluginProviderMetadata[];
  usageSources: readonly PluginUsageSourceMetadata[];
  tunnelProviders: readonly PluginTunnelProviderMetadata[];
  child: PluginChild | null;
  outputCapture: PluginOutputCapture | null;
  pending: Map<string, PendingInvocation>;
  providerConnections: Map<string, RemoteProviderConnection>;
  providerConnectionTombstones: Set<string>;
  tunnelExposures: Map<string, RemoteTunnelExposure>;
  sessionSocket: PluginSessionSocket | null;
  sessionClosed: Promise<void> | null;
}

/** The session socket a loaded plugin currently speaks through. */
interface PluginSessionBinding {
  socket: PluginSessionSocket;
  reattaching: boolean;
  plugin: LoadedPlugin | null;
}

interface PluginFrameInput {
  session: PluginSessionBinding;
  pluginId: string;
  child: PluginChild;
  sessionHost: PluginPaseoSessionHost;
  frame: string | Uint8Array;
  isBinary: boolean;
}

interface PendingProviderSend {
  input: ProviderInput;
  resolve: () => void;
  reject: (error: Error) => void;
}

interface RemoteProviderConnection {
  request: ProviderConnectRequest;
  capabilities: readonly string[];
  listeners: Set<(event: ProviderEvent) => void>;
  pendingSends: Map<string, PendingProviderSend>;
  sessions: Map<string, readonly string[]>;
  connected: boolean;
  closed: boolean;
  closedPromise: Promise<void>;
  resolveConnected(connection: ProviderConnection): void;
  rejectConnected(error: Error): void;
  resolveClosed(): void;
  rejectClosed(error: Error): void;
}

interface RemoteTunnelExposure {
  onEvent(event: TunnelEvent): void;
  onClosed(error?: string): void;
  closed: boolean;
  closedPromise: Promise<void>;
  resolveClosed(): void;
}

interface PluginRuntimeDependencies {
  trustedBundles?: TrustedPlugins;
  // Host capabilities reached through `host.call`: notify and the shared credential store.
  hostCalls?: (call: PluginHostCall) => Promise<unknown>;
  hostCapabilities?: { notify: boolean; credentials: boolean };
  settingsDirectory?: string;
  onSettingsChanged?: (pluginId: string, settingsId: string) => void;
  onTunnelProvidersChanged?: (pluginId: string) => void;
  onUnexpectedExit?: (pluginId: string, reason: string) => void;
  spawnChild?: () => PluginChild;
  sessionHost?: PluginPaseoSessionHost;
}

interface PluginLogTail {
  entries: PluginLogEntry[];
  bytes: number;
  nextSequence: number;
}

class PluginOutputCapture {
  private readonly pending = new Map<PluginLogEntry["stream"], Buffer>([
    ["stdout", Buffer.alloc(0)],
    ["stderr", Buffer.alloc(0)],
  ]);
  private readonly overflowed = new Set<PluginLogEntry["stream"]>();
  private readonly lastActivity = new Map<PluginLogEntry["stream"], number>();
  private activitySequence = 0;
  private flushed = false;

  constructor(
    child: PluginChild,
    private readonly emit: (stream: PluginLogEntry["stream"], message: string) => void,
  ) {
    child.stdout?.on("data", (chunk) => this.write("stdout", chunk));
    child.stderr?.on("data", (chunk) => this.write("stderr", chunk));
    child.on("close", () => this.flush());
  }

  private write(stream: PluginLogEntry["stream"], chunk: Buffer | string): void {
    if (this.flushed) return;
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    let offset = 0;
    while (offset < data.length) {
      const newline = data.indexOf(0x0a, offset);
      const end = newline === -1 ? data.length : newline;
      this.append(stream, data.subarray(offset, end));
      if (newline === -1) return;
      this.emitLine(stream);
      offset = newline + 1;
    }
  }

  private append(stream: PluginLogEntry["stream"], chunk: Buffer): void {
    if (chunk.length > 0) this.lastActivity.set(stream, ++this.activitySequence);
    const current = this.pending.get(stream) ?? Buffer.alloc(0);
    const remaining = MAX_LOG_LINE_BYTES - current.length;
    if (chunk.length > remaining) this.overflowed.add(stream);
    if (remaining <= 0) return;
    this.pending.set(stream, Buffer.concat([current, chunk.subarray(0, remaining)]));
  }

  private emitLine(stream: PluginLogEntry["stream"]): void {
    let line = this.pending.get(stream) ?? Buffer.alloc(0);
    if (!this.overflowed.has(stream) && line.at(-1) === 0x0d) line = line.subarray(0, -1);
    this.emit(stream, line.toString("utf8"));
    this.pending.set(stream, Buffer.alloc(0));
    this.overflowed.delete(stream);
    this.lastActivity.delete(stream);
  }

  private flush(): void {
    if (this.flushed) return;
    this.flushed = true;
    const pendingStreams = (["stdout", "stderr"] as const)
      .filter(
        (stream) => (this.pending.get(stream)?.length ?? 0) > 0 || this.overflowed.has(stream),
      )
      .sort(
        (left, right) => (this.lastActivity.get(left) ?? 0) - (this.lastActivity.get(right) ?? 0),
      );
    for (const stream of pendingStreams) {
      this.emitLine(stream);
    }
  }
}

export interface PluginPaseoSessionHost {
  attachPluginSocket(
    pluginId: string,
    socket: PluginSessionSocket,
  ): Promise<{ closed: Promise<void> }>;
  sendPluginNotification(notification: ValidatedPluginNotification): PluginNotificationDelivery;
}

function resolveWorkerUrl(): URL {
  return new URL(
    import.meta.url.endsWith(".ts") ? "./plugin-process.ts" : "./plugin-process.js",
    import.meta.url,
  );
}

export function resolveWorkerExecArgv(moduleUrl: string = import.meta.url): string[] {
  return daemonChildExecArgv(
    moduleUrl,
    new URL("../../terminal/terminal-ts-loader.mjs", moduleUrl),
  );
}

<<<<<<< HEAD
function spawnPluginChild(): PluginChild {
  // This IPC channel belongs to the plugin host, not the daemon supervisor.
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^PASEO_SUPERVISED$/i.test(key)) delete env[key];
  }
  return fork(fileURLToPath(resolveWorkerUrl()), [], {
=======
export function spawnPluginChild(forkChild: typeof fork = fork): PluginChild {
  return forkChild(fileURLToPath(resolveWorkerUrl()), [], {
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    execArgv: resolveWorkerExecArgv(),
    env,
    serialization: "advanced",
    stdio: ["ignore", "pipe", "pipe", "ipc"],
    windowsHide: true,
  }) as PluginChild;
}

// Kill only. Node never emits "close" for a child whose IPC channel the parent disconnected, and
// "close" is how the runtime learns that a plugin exited; the channel closes with the process.
function terminatePluginChild(child: PluginChild): void {
  if (!child.killed) child.kill();
}

function hashClientBundle(clientBundle: string): string {
  return createHash("sha256").update(clientBundle).digest("hex");
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function jsonTransportValue<Value>(value: Value): Value {
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("Provider value is not JSON-serializable");
  return JSON.parse(encoded) as Value;
}

function isInstallationRequest(message: PluginProcessRequest): boolean {
  return (
    message.type === "provider.installation.inspect" ||
    message.type === "provider.installation.check_updates" ||
    message.type === "provider.installation.update"
  );
}

function isWorktreeManagerRequest(message: PluginProcessRequest): boolean {
  return (
    message.type === "worktree.create" ||
    message.type === "worktree.remove" ||
    message.type === "worktree.restore"
  );
}

function requestTimeoutMs(message: PluginProcessRequest): number | null {
  if (message.type === "tool.call") return TOOL_CALL_TIMEOUT_MS;
  if (isWorktreeManagerRequest(message)) return WORKTREE_MANAGER_TIMEOUT_MS;
  // An updater runs as long as it needs; daemon shutdown aborts it.
  if (message.type === "provider.installation.update") return null;
  return REQUEST_TIMEOUT_MS;
}

function send(child: PluginChild, message: PluginProcessRequest): Promise<void> {
  return new Promise((resolve, reject) => {
    child.send(message, (error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

// FULCRA(trusted-bundles): a trusted distribution bundle must keep every entry file inside its verified directory.
const TRUSTED_ENTRY_FILENAMES = [
  "index.client.ts",
  "index.client.tsx",
  "index.server.ts",
  "index.server.tsx",
] as const;

async function assertTrustedEntriesInside(
  directory: string,
  bundledDirectory: string,
): Promise<void> {
  for (const filename of TRUSTED_ENTRY_FILENAMES) {
    const filePath = path.join(directory, filename);
    const info = await stat(filePath).catch(() => null);
    if (!info?.isFile()) continue;
    const resolved = await realpath(filePath);
    if (!resolved.startsWith(bundledDirectory + path.sep))
      throw new Error("Trusted entry escaped bundle");
  }
}

export class PluginRuntime {
  private readonly plugins = new Map<string, LoadedPlugin>();
  private catalogRevision = randomUUID();
  readonly catalogPaging = new PluginCatalogPaging(
    () => this.catalogReadState(),
    () => this.catalogRevision,
  );

  catalogReadState(): CatalogReadState {
    return { revision: this.catalogRevision, entries: this.catalog() };
  }

  private catalogChanged(): void {
    this.catalogRevision = randomUUID();
    this.catalogPaging.invalidate();
  }

  private readonly pendingEvents = new Set<Promise<void>>();
  private readonly logTails = new Map<string, PluginLogTail>();
  private readonly logger: pino.Logger;
  private readonly spawnChild: () => PluginChild;
  private sessionHost: PluginPaseoSessionHost | null;
  private readonly listeners = new Set<(pluginId: string, error?: string) => void>();
  private readonly unexpectedExitListeners = new Set<(pluginId: string, reason: string) => void>();
  private readonly notifications: PluginNotificationDispatcher;
  /** What `agent.open.before` plugins attached to each live session. */
  readonly sessionAttachments: SessionAttachments;

  constructor(
    logger: pino.Logger,
    private readonly daemonVersion: string,
    private readonly dependencies: PluginRuntimeDependencies = {},
  ) {
    this.logger = logger.child({ module: "plugins" });
    this.spawnChild = dependencies.spawnChild ?? (() => spawnPluginChild());
    this.sessionHost = dependencies.sessionHost ?? null;
    this.notifications = new PluginNotificationDispatcher({
      deliver: (notification) => this.requireSessionHost().sendPluginNotification(notification),
    });
    this.sessionAttachments = new SessionAttachments(
      {
        sessionOpenPlugins: () => this.sessionOpenPlugins(),
        detachEverywhere: (agentId) => this.detachTools(agentId),
      },
      this.logger,
    );
  }

  private requireSessionHost(): PluginPaseoSessionHost {
    if (!this.sessionHost) throw new Error("Plugin Paseo session host is not attached");
    return this.sessionHost;
  }

  bindPaseoSessionHost(sessionHost: PluginPaseoSessionHost): void {
    if (this.plugins.size > 0)
      throw new Error("Cannot replace the plugin session host while running");
    this.sessionHost = sessionHost;
  }

  subscribe(listener: (pluginId: string, error?: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  subscribeUnexpectedExit(listener: (pluginId: string, reason: string) => void): () => void {
    this.unexpectedExitListeners.add(listener);
    return () => this.unexpectedExitListeners.delete(listener);
  }

  async startPlugin(
    pluginId: string,
    configuredPath: string,
    canPublish: () => boolean = () => true,
  ): Promise<void> {
    if (this.plugins.has(pluginId)) throw new Error(`Plugin is already running: ${pluginId}`);
    this.appendLog(pluginId, "stdout", "[paseo] Loading plugin");
    const loaded = await this.loadDirectoryPlugin(pluginId, configuredPath, canPublish).catch(
      (error) => {
        this.appendLog(
          pluginId,
          "stderr",
          `[paseo] Plugin failed to load: ${describeError(error)}`,
        );
        throw error;
      },
    );
    if (!canPublish()) {
      await this.stopPlugin(loaded);
      throw new Error(`Plugin start cancelled: ${pluginId}`);
    }
    if (loaded.bundledDirectory)
      loaded.managementTarget = Object.freeze({
        pluginId,
        bundleDirectory: loaded.bundledDirectory,
        isCurrent: () => this.plugins.get(pluginId) === loaded,
      });
    this.plugins.set(pluginId, loaded);
<<<<<<< HEAD
    changePluginCacheBytes(Buffer.byteLength(loaded.clientBundle));
    this.catalogChanged();
    this.notifySessionOpenChange(loaded);
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    this.appendLog(pluginId, "stdout", "[paseo] Plugin ready");
  }

  async startBuiltinPlugin(input: { id: string; directory: string }): Promise<void> {
    if (this.plugins.has(input.id)) throw new Error(`Plugin is already running: ${input.id}`);
    this.appendLog(input.id, "stdout", "[paseo] Loading plugin");
    const directory = path.resolve(input.directory);
    const bundles = await compileDirectoryPlugin(directory, this.daemonVersion, input.id);
    const { manifest } = bundles;
    if (!bundles.serverBundle) throw new Error(`Built-in plugin ${input.id} needs a server entry`);
    const loaded = await this.launchPlugin({
      pluginId: input.id,
      name: manifest.name ?? input.id,
      pluginDirectory: directory,
      requirements: manifest.requirements,
      child: new InternalPluginChild(evaluateBundle(bundles.serverBundle)),
      bundle: "",
      clientBundle: bundles.clientBundle ?? "",
    });
    this.plugins.set(input.id, loaded);
<<<<<<< HEAD
    changePluginCacheBytes(Buffer.byteLength(loaded.clientBundle));
    this.notifySessionOpenChange(loaded);
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    this.appendLog(input.id, "stdout", "[paseo] Plugin ready");
  }

  async validatePlugin(configuredPath: string): Promise<void> {
    await compileDirectoryPlugin(path.resolve(configuredPath), this.daemonVersion);
  }

  async stopPluginById(pluginId: string): Promise<boolean> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) return false;
    this.plugins.delete(pluginId);
<<<<<<< HEAD
    changePluginCacheBytes(-Buffer.byteLength(loaded.clientBundle));
    this.catalogChanged();
    this.notifySessionOpenChange(loaded);
=======
    this.notifications.clearPlugin(pluginId);
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    this.rejectPending(loaded, `Plugin stopped: ${pluginId}`);
    await this.stopPlugin(loaded);
    return true;
  }

  catalog(): Array<{
    id: string;
    clientBundle: string;
    clientBundleHash: string;
    requirements?: PluginRequirements;
  }> {
    return [...this.plugins.values()]
      .map(({ id, clientBundle, clientBundleHash, requirements }) => ({
        id,
        clientBundle,
        clientBundleHash,
        requirements,
      }))
      .sort((left, right) => left.id.localeCompare(right.id));
  }

  getProviderRegistrations(pluginId: string): readonly PluginProviderMetadata[] {
    return this.plugins.get(pluginId)?.providers ?? [];
  }

  getUsageSourceRegistrations(pluginId: string): readonly PluginUsageSourceMetadata[] {
    return this.plugins.get(pluginId)?.usageSources ?? [];
  }

  getTunnelProviderRegistrations(pluginId: string): readonly PluginTunnelProviderMetadata[] {
    return this.plugins.get(pluginId)?.tunnelProviders ?? [];
  }

  async getTunnelProviderStatus(
    pluginId: string,
    providerId: string,
    options?: { signal?: AbortSignal },
  ): Promise<TunnelProviderStatus> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    if (!loaded.tunnelProviders.some((provider) => provider.id === providerId)) {
      throw new Error(`Plugin ${pluginId} does not contribute tunnel provider ${providerId}`);
    }
    return TunnelProviderStatusSchema.parse(
      await this.request(
        loaded,
        { type: "tunnel.status", requestId: randomUUID(), providerId },
        { signal: options?.signal },
      ),
    );
  }

  openTunnel(
    pluginId: string,
    providerId: string,
    exposureId: string,
    target: TunnelTarget,
    callbacks: {
      onEvent(event: TunnelEvent): void;
      onClosed(error?: string): void;
    },
  ): { close(): Promise<void> } {
    const loaded = this.plugins.get(pluginId);
    if (!loaded?.child) throw new Error(`Plugin is not available: ${pluginId}`);
    if (!loaded.tunnelProviders.some((provider) => provider.id === providerId)) {
      throw new Error(`Plugin ${pluginId} does not contribute tunnel provider ${providerId}`);
    }
    if (loaded.tunnelExposures.has(exposureId)) {
      throw new Error(`Duplicate tunnel exposure: ${exposureId}`);
    }
    let resolveClosed!: () => void;
    const closedPromise = new Promise<void>((resolve) => {
      resolveClosed = resolve;
    });
    const state: RemoteTunnelExposure = {
      onEvent: callbacks.onEvent,
      onClosed: callbacks.onClosed,
      closed: false,
      closedPromise,
      resolveClosed,
    };
    const finish = (error?: string) => {
      if (state.closed) return;
      state.closed = true;
      loaded.tunnelExposures.delete(exposureId);
      state.resolveClosed();
      state.onClosed(error);
    };
    loaded.tunnelExposures.set(exposureId, state);
    void send(loaded.child, {
      type: "tunnel.open",
      exposureId,
      providerId,
      target,
    }).catch((error) => {
      finish(describeError(error));
    });
    return {
      close: async () => {
        if (state.closed) return;
        if (loaded.child?.connected) {
          await send(loaded.child, { type: "tunnel.close", exposureId }).catch(() => undefined);
        } else {
          finish();
          return;
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            state.closedPromise,
            new Promise<void>((resolve) => {
              timer = setTimeout(() => {
                finish();
                resolve();
              }, 5_000);
            }),
          ]);
        } finally {
          if (timer) clearTimeout(timer);
        }
      },
    };
  }

  fetchUsage(pluginId: string, sourceId: string, input: unknown): Promise<unknown> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    return this.request(loaded, { type: "usage.fetch", requestId: randomUUID(), sourceId, input });
  }

  discoverUsage(pluginId: string, sourceId: string, scope: UsageScope): Promise<unknown> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    return this.request(loaded, {
      type: "usage.discover",
      requestId: randomUUID(),
      sourceId,
      scope,
    });
  }

  async getProviderStatus(
    pluginId: string,
    providerId: string,
    request: ProviderStatusRequest,
  ): Promise<ProviderStatus> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    return ProviderStatusSchema.parse(
      await this.request(loaded, {
        type: "provider.status",
        requestId: randomUUID(),
        providerId,
        request,
      }),
    );
  }

  async inspectProviderInstallation(
    pluginId: string,
    providerId: string,
    context: ProviderInstallationContext,
  ): Promise<ProviderInspection> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    return ProviderInspectionSchema.parse(
      await this.request(
        loaded,
        {
          type: "provider.installation.inspect",
          requestId: randomUUID(),
          providerId,
          request: { launch: context.launch },
        },
        { signal: context.signal },
      ),
    );
  }

  async checkProviderUpdates(
    pluginId: string,
    providerId: string,
    context: ProviderUpdateCheckContext,
  ): Promise<ProviderUpdateCheck> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    return ProviderUpdateCheckSchema.parse(
      await this.request(
        loaded,
        {
          type: "provider.installation.check_updates",
          requestId: randomUUID(),
          providerId,
          request: { launch: context.launch, installedVersion: context.installedVersion },
        },
        { signal: context.signal },
      ),
    );
  }

  async updateProvider(
    pluginId: string,
    providerId: string,
    context: ProviderUpdateContext,
  ): Promise<ProviderUpdateResult> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    return ProviderUpdateResultSchema.parse(
      await this.request(
        loaded,
        {
          type: "provider.installation.update",
          requestId: randomUUID(),
          providerId,
          request: { launch: context.launch },
        },
        { signal: context.signal, report: (report) => context.report(report) },
      ),
    );
  }

  async connectProvider(
    pluginId: string,
    providerId: string,
    request: ProviderConnectRequest,
  ): Promise<ProviderConnection> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded?.child) throw new Error(`Plugin is not available: ${pluginId}`);
    if (!loaded.providers.some((provider) => provider.id === providerId)) {
      throw new Error(`Plugin ${pluginId} does not contribute provider ${providerId}`);
    }
    const connectionId = randomUUID();
    let resolveConnected!: (connection: ProviderConnection) => void;
    let rejectConnected!: (error: Error) => void;
    let resolveClosed!: () => void;
    let rejectClosed!: (error: Error) => void;
    const connected = new Promise<ProviderConnection>((resolve, reject) => {
      resolveConnected = resolve;
      rejectConnected = reject;
    });
    const closed = new Promise<void>((resolve, reject) => {
      resolveClosed = resolve;
      rejectClosed = reject;
    });
    void closed.catch(() => undefined);
    const state: RemoteProviderConnection = {
      request,
      capabilities: [],
      listeners: new Set(),
      pendingSends: new Map(),
      sessions: new Map(),
      connected: false,
      closed: false,
      closedPromise: closed,
      resolveConnected,
      rejectConnected,
      resolveClosed,
      rejectClosed,
    };
    loaded.providerConnections.set(connectionId, state);
    const timeout = setTimeout(() => {
      if (state.connected) return;
      this.abandonProviderConnect(
        loaded,
        connectionId,
        state,
        new Error(`Plugin provider connection timed out: ${pluginId}.${providerId}`),
      );
    }, REQUEST_TIMEOUT_MS);
    void send(loaded.child, {
      type: "provider.connect",
      providerId,
      connectionId,
      request,
    }).catch((error) => {
      clearTimeout(timeout);
      this.abandonProviderConnect(loaded, connectionId, state, error);
    });
    return connected.finally(() => clearTimeout(timeout));
  }

  getLogs(pluginId: string): PluginLogEntry[] {
    return (
      this.logTails.get(pluginId)?.entries.map((entry) => ({
        sequence: entry.sequence,
        timestamp: entry.timestamp,
        stream: entry.stream,
        message: entry.message,
      })) ?? []
    );
  }

  clearLogs(pluginId: string): void {
    changePluginCacheBytes(-(this.logTails.get(pluginId)?.bytes ?? 0));
    this.logTails.delete(pluginId);
  }

  managementTarget(pluginId: string): ManagementTarget | undefined {
    return this.plugins.get(pluginId)?.managementTarget;
  }

  async invoke(
    pluginId: string,
    method: string,
    input: unknown,
    management?: ManagementInvocation,
    options?: { readOnlyCaller?: boolean },
  ): Promise<unknown> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    // D13: a read-only caller (a device holding only reads) reaches only the bundled Command Centre plugin's declared
    // reads. Refused here, before anything is sent to the plugin; the management it gets can run reads only.
    if (options?.readOnlyCaller && (!loaded.managementTarget || !loaded.readMethods.has(method))) {
      management?.close();
      throw new Error("This device can only read Command Centre");
    }
    if (management && !management.isFor(loaded.managementTarget)) {
      management.close();
      management = undefined;
    }
    if (!loaded.methods.has(method))
      throw new Error(`Plugin ${pluginId} does not contribute RPC ${method}`);
    try {
      return await this.request(
        loaded,
        {
          type: "invoke",
          requestId: randomUUID(),
          method,
          input,
          ...(management
            ? {
                management: {
                  invocationId: management.id,
                  principal: management.principal,
                  ...(management.readOnly ? { readOnly: true as const } : {}),
                  ...(management.accountsManage ? { accountsManage: true as const } : {}),
                },
              }
            : {}),
        },
        management,
      );
    } finally {
      management?.close();
    }
  }

  /** Starts one subscriber's handler in the plugin process. */
  startSubscription(pluginId: string, method: string, input: unknown): PluginRuntimeSubscription {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    if (!loaded.subscriptionMethods.has(method))
      throw new Error(`Plugin ${pluginId} does not contribute subscription ${method}`);
    const subscriptionId = randomUUID();
    const subscription = new BufferedPluginSubscription();
    loaded.subscriptions.set(subscriptionId, subscription);
    const ready = this.request(loaded, {
      type: "subscribe",
      requestId: randomUUID(),
      subscriptionId,
      method,
      input,
    }).then(
      () => undefined,
      (error: unknown) => {
        loaded.subscriptions.delete(subscriptionId);
        throw error;
      },
    );
    return {
      ready,
      attach: (sink) => subscription.attach(sink),
      release: () => {
        subscription.released();
        if (!loaded.subscriptions.delete(subscriptionId)) return;
        if (loaded.child?.connected)
          void send(loaded.child, { type: "unsubscribe", subscriptionId }).catch(() => undefined);
      },
    };
  }

  hasHook(name: keyof PluginHookEvents): boolean {
    for (const loaded of this.plugins.values()) if (loaded.hooks.includes(name)) return true;
    return false;
  }

  emit<Name extends keyof PluginHookEvents>(name: Name, event: PluginHookEvents[Name]): void {
    for (const loaded of this.plugins.values()) {
      if (!loaded.hooks.includes(name)) {
        continue;
      }
      const request = this.request(loaded, {
        type: "hook",
        requestId: randomUUID(),
        name,
        input: wireEvent(name, event),
      })
        .then(() => undefined)
        .catch((error) => {
          this.appendLog(
            loaded.id,
            "stderr",
            `Lifecycle hook ${name} failed: ${describeError(error)}`,
          );
        });
      this.pendingEvents.add(request);
      void request.finally(() => this.pendingEvents.delete(request));
    }
  }

  async drainEvents(): Promise<void> {
    await Promise.all(this.pendingEvents);
  }

  async wait(
    name: "worktree.create.after",
    payload: PluginHookPayload<"worktree.create.after">,
  ): Promise<void> {
    const plugins = [...this.plugins.values()].sort((left, right) =>
      left.id.localeCompare(right.id),
    );
    for (const loaded of plugins) {
      if (!loaded.hooks.includes(name)) continue;
      try {
        await this.request(loaded, { type: "hook", requestId: randomUUID(), name, input: payload });
      } catch (error) {
        throw new Error(`Plugin ${loaded.id} ${name} failed: ${describeError(error)}`, {
          cause: error,
        });
      }
    }
  }

  async before<Name extends PluginLifecycleBeforeName>(
    name: Name,
    input: PluginWireBeforeRequests[Name],
  ): Promise<PluginWireBeforeRequests[Name]> {
    let request = validateBeforeRequest(name, input);
    const plugins = [...this.plugins.values()].sort((left, right) => {
      return left.id.localeCompare(right.id);
    });
    for (const loaded of plugins) {
      if (!loaded.hooks.includes(name)) {
        continue;
      }
      try {
        const output = await this.request(loaded, {
          type: "hook",
          requestId: randomUUID(),
          name,
          input: request,
        });
        request = await validateBeforeResult(name, request, output);
        if (name === "worktree.create.before") {
          const worktree = request as PluginWireBeforeRequests["worktree.create.before"];
          worktree.path = await validateWorktreePath({
            candidate: worktree.path,
            repoPath: worktree.repoRoot,
          });
        }
      } catch (error) {
        throw new Error(`Plugin ${loaded.id} ${name} failed: ${describeError(error)}`, {
          cause: error,
        });
      }
    }
    return request;
  }

  /**
   * Asks every plugin with a `workspace.archive.before` hook, in parallel, what archiving this
   * workspace would destroy. A check that throws, returns an invalid result or times out becomes a
   * `check_failed` warning, so a broken plugin cannot make a workspace impossible to archive.
   * Rejects only when `signal` aborts.
   */
  async checkWorkspaceArchive(
    workspace: PluginHookWorkspace,
    options: { signal: AbortSignal },
  ): Promise<WorkspaceArchiveWarning[]> {
    const plugins = [...this.plugins.values()]
      .filter((loaded) => loaded.hooks.includes("workspace.archive.before"))
      .sort((left, right) => left.id.localeCompare(right.id));
    const results = await Promise.all(
      plugins.map((loaded) => this.checkPluginWorkspaceArchive(loaded, workspace, options.signal)),
    );
    return results.flat();
  }

  private async checkPluginWorkspaceArchive(
    loaded: LoadedPlugin,
    workspace: PluginHookWorkspace,
    signal: AbortSignal,
  ): Promise<WorkspaceArchiveWarning[]> {
    const plugin = { id: loaded.id, name: loaded.name };
    try {
      const output = await this.request(
        loaded,
        {
          type: "hook",
          requestId: randomUUID(),
          name: "workspace.archive.before",
          input: { workspace },
        },
        { signal },
      );
      const { warnings } = validateArchiveCheckResult(output);
      return warnings.map(({ message, code }) =>
        code === undefined ? { message, plugin } : { message, code, plugin },
      );
    } catch (error) {
      signal.throwIfAborted();
      this.appendLog(
        loaded.id,
        "stderr",
        `Lifecycle hook workspace.archive.before failed: ${describeError(error)}`,
      );
      return [
        {
          code: "check_failed",
          message: `Couldn't check this workspace: ${describeError(error)}`,
          plugin,
        },
      ];
    }
  }

  hasWorktreeManager(options?: {
    operation?: "create" | "remove" | "restore";
    preferredPluginId?: string;
  }): boolean {
    const operation = options?.operation ?? "create";
    const supports = (manager: PluginWorktreeManagerCapabilities | null): boolean => {
      if (!manager) return false;
      if (operation === "remove") return manager.hasRemove;
      if (operation === "restore") return manager.hasRestore;
      return true;
    };
    if (options?.preferredPluginId) {
      return supports(this.plugins.get(options.preferredPluginId)?.worktreeManager ?? null);
    }
    for (const loaded of this.plugins.values()) {
      if (supports(loaded.worktreeManager)) return true;
    }
    return false;
  }

  async createWorktree(
    request: PluginWorktreeCreateInput,
    options?: { signal?: AbortSignal },
  ): Promise<{ pluginId: string; path: string } | null> {
    const plugins = [...this.plugins.values()]
      .filter((plugin) => plugin.worktreeManager !== null)
      .sort((left, right) => left.id.localeCompare(right.id));
    // All create callbacks share one timeout budget.
    const deadline = Date.now() + WORKTREE_MANAGER_TIMEOUT_MS;
    for (const loaded of plugins) {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        throw new Error("Worktree creation manager budget expired");
      }
      try {
        const raw = await this.request(
          loaded,
          { type: "worktree.create", requestId: randomUUID(), request },
          { signal: options?.signal, timeoutMs: remainingMs },
        );
        const parsed = worktreeCreateResultSchema.parse(raw ?? null);
        if (parsed !== null) {
          return { pluginId: loaded.id, path: parsed.path };
        }
      } catch (error) {
        throw new Error(`Plugin ${loaded.id} worktree.create failed: ${describeError(error)}`, {
          cause: error,
        });
      }
    }
    return null;
  }

  async removeWorktree(
    request: PluginWorktreeRemoveRequest,
    options?: { preferredPluginId?: string; signal?: AbortSignal },
  ): Promise<{ pluginId: string } | null> {
    if (!options?.preferredPluginId) return null;
    const loaded = this.plugins.get(options.preferredPluginId);
    if (!loaded?.worktreeManager?.hasRemove) return null;
    try {
      const raw = await this.request(
        loaded,
        { type: "worktree.remove", requestId: randomUUID(), request },
        { signal: options.signal },
      );
      const parsed = worktreeRemoveResultSchema.parse(raw ?? null);
      if (parsed !== null) {
        return { pluginId: loaded.id };
      }
      return null;
    } catch (error) {
      throw new Error(`Plugin ${loaded.id} worktree.remove failed: ${describeError(error)}`, {
        cause: error,
      });
    }
  }

  async restoreWorktree(
    request: PluginWorktreeRestoreRequest,
    options?: { preferredPluginId?: string; signal?: AbortSignal },
  ): Promise<{ pluginId: string; path: string } | null> {
    if (!options?.preferredPluginId) return null;
    const loaded = this.plugins.get(options.preferredPluginId);
    if (!loaded?.worktreeManager?.hasRestore) return null;
    try {
      const raw = await this.request(
        loaded,
        { type: "worktree.restore", requestId: randomUUID(), request },
        { signal: options.signal },
      );
      const parsed = worktreeRestoreResultSchema.parse(raw ?? null);
      if (parsed !== null) {
        return { pluginId: loaded.id, path: parsed.path };
      }
      return null;
    } catch (error) {
      throw new Error(`Plugin ${loaded.id} worktree.restore failed: ${describeError(error)}`, {
        cause: error,
      });
    }
  }

  async getProviderCatalogCacheKey(
    pluginId: string,
    providerId: string,
    options: ProviderCatalogOptions,
  ): Promise<string | undefined> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded) throw new Error(`Plugin is not available: ${pluginId}`);
    const output = await this.request(loaded, {
      type: "provider.catalog_key",
      requestId: randomUUID(),
      providerId,
      options,
    });
    if (output !== undefined && typeof output !== "string")
      throw new Error("Invalid catalogue key from plugin");
    return output;
  }

  isToolPluginAvailable(pluginId: string, pluginInstanceId: string): boolean {
    return this.plugins.get(pluginId)?.instanceId === pluginInstanceId;
  }

  private sessionOpenPlugins(): SessionOpenPlugin[] {
    return [...this.plugins.values()]
      .filter((loaded) => loaded.child && loaded.hooks.includes("agent.open.before"))
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((loaded) => ({
        id: loaded.id,
        instanceId: loaded.instanceId,
        open: async (input) => {
          const output = await this.request(loaded, {
            type: "hook",
            requestId: randomUUID(),
            name: "agent.open.before",
            input,
          });
          return validateBeforeResult("agent.open.before", input, output);
        },
        detach: (agentId) => {
          if (loaded.child)
            void send(loaded.child, { type: "tools.detach", agentId }).catch(() => {});
        },
      }));
  }

  private detachTools(agentId: string): void {
    for (const loaded of this.plugins.values()) {
      if (loaded.child) void send(loaded.child, { type: "tools.detach", agentId }).catch(() => {});
    }
  }

  async callTool(
    pluginId: string,
    pluginInstanceId: string,
    agent: PluginHookAgent,
    name: string,
    input: unknown,
    signal?: AbortSignal,
  ): Promise<AgentToolResult> {
    const loaded = this.plugins.get(pluginId);
    if (!loaded || loaded.instanceId !== pluginInstanceId)
      return { isError: true, text: `Plugin is not available: ${pluginId}` };
    const requestId = randomUUID();
    try {
      return (await this.request(
        loaded,
        { type: "tool.call", requestId, agent, name, input },
<<<<<<< HEAD
        undefined,
        signal,
=======
        { signal },
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      )) as AgentToolResult;
    } catch (error) {
      if (signal?.aborted) throw error;
      return { isError: true, text: describeError(error) };
    }
  }

  private request(
    loaded: LoadedPlugin,
    message: Extract<PluginProcessRequest, { requestId: string }>,
<<<<<<< HEAD
    management?: ManagementInvocation,
    signal?: AbortSignal,
=======
    options: PluginRequestOptions = {},
>>>>>>> refs/remotes/upstream/tags/v0.22.3
  ): Promise<unknown> {
    const { signal, report } = options;
    const child = loaded.child;
    const pluginId = loaded.id;
    if (!child) throw new Error(`Plugin ${pluginId} has no server entry`);
    const requestId = message.requestId;
    signal?.throwIfAborted();
    const baseTimeoutMs = message.type === "tool.call" ? TOOL_CALL_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
    const timeoutMs = management ? 50_000 : baseTimeoutMs;
    return new Promise((resolve, reject) => {
      const cancel = () => {
        clearTimeout(timeout);
        management?.close();
        loaded.pending.delete(requestId);
        if (message.type === "tool.call")
          void send(child, { type: "tool.cancel", requestId }).catch(() => {});
        if (message.type === "hook")
          void send(child, { type: "hook.cancel", requestId }).catch(() => {});
        if (isWorktreeManagerRequest(message))
          void send(child, { type: "worktree.cancel", requestId }).catch(() => {});
        if (isInstallationRequest(message))
          void send(child, { type: "provider.installation.cancel", requestId }).catch(() => {});
        if (message.type === "tunnel.status")
          void send(child, { type: "tunnel.status.cancel", requestId }).catch(() => {});
        signal?.removeEventListener("abort", cancel);
        reject(signal?.reason ?? new Error("Plugin request canceled"));
      };
<<<<<<< HEAD
      const timeout = setTimeout(() => {
        management?.close();
        loaded.pending.delete(requestId);
        signal?.removeEventListener("abort", cancel);
        if (message.type === "tool.call")
          void send(child, { type: "tool.cancel", requestId }).catch(() => {});
        if (message.type === "hook") {
          void send(child, { type: "hook.cancel", requestId }).catch(() => {});
        }
        reject(
          Object.assign(
            new Error(
              management
                ? "Management outcome uncertain; do not replay"
                : `Plugin RPC timed out: ${pluginId}.${message.type}`,
            ),
            {
              code: management ? "uncertain" : undefined,
            },
          ),
        );
      }, timeoutMs);
=======
      const timeoutMs = options.timeoutMs ?? requestTimeoutMs(message);
      const timeout =
        timeoutMs === null
          ? undefined
          : setTimeout(() => {
              loaded.pending.delete(requestId);
              signal?.removeEventListener("abort", cancel);
              if (message.type === "tool.call")
                void send(child, { type: "tool.cancel", requestId }).catch(() => {});
              if (message.type === "hook") {
                void send(child, { type: "hook.cancel", requestId }).catch(() => {});
              }
              if (isWorktreeManagerRequest(message)) {
                void send(child, { type: "worktree.cancel", requestId }).catch(() => {});
              }
              // The handler may still start after the daemon gave up on it.
              if (message.type === "subscribe") {
                const { subscriptionId } = message;
                void send(child, { type: "unsubscribe", subscriptionId }).catch(() => {});
              }
              if (isInstallationRequest(message))
                void send(child, { type: "provider.installation.cancel", requestId }).catch(
                  () => {},
                );
              if (message.type === "tunnel.status")
                void send(child, { type: "tunnel.status.cancel", requestId }).catch(() => {});
              const operation =
                message.type === "invoke" || message.type === "subscribe"
                  ? message.method
                  : message.type;
              reject(new Error(`Plugin RPC timed out: ${pluginId}.${operation}`));
            }, timeoutMs);
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      signal?.addEventListener("abort", cancel, { once: true });
      loaded.pending.set(requestId, {
        resolve: (value) => {
          signal?.removeEventListener("abort", cancel);
          resolve(value);
        },
        reject: (error) => {
          signal?.removeEventListener("abort", cancel);
          reject(error);
        },
        timeout,
<<<<<<< HEAD
        management,
=======
        report,
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      });
      void send(child, message).catch((error) => {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", cancel);
        loaded.pending.delete(requestId);
        reject(error);
      });
    });
  }

  async stopAll(): Promise<void> {
    const loaded = [...this.plugins.values()];
    this.plugins.clear();
<<<<<<< HEAD
    for (const plugin of loaded) changePluginCacheBytes(-Buffer.byteLength(plugin.clientBundle));
    this.catalogChanged();
=======
    this.notifications.clearAll();
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    for (const plugin of loaded) {
      this.rejectPending(plugin, `Plugin stopped: ${plugin.id}`);
    }
    await Promise.all(loaded.map((plugin) => this.stopPlugin(plugin)));
  }

  private async loadDirectoryPlugin(
    pluginId: string,
    configuredPath: string,
    canPublish: () => boolean,
  ): Promise<LoadedPlugin> {
    const directory = path.resolve(configuredPath);
    const bundledDirectory = await this.dependencies.trustedBundles?.verifyBundledDirectory(
      pluginId,
      directory,
    );
    let bundles: Awaited<ReturnType<typeof compileDirectoryPlugin>>;
    if (bundledDirectory) {
      const trustedManifest = await readPluginManifest(directory);
      assertPluginCompatibility({
        ...trustedManifest,
        version: this.daemonVersion,
        runtime: "daemon",
      });
      if (trustedManifest.id !== pluginId) throw new Error("Trusted bundle ID override refused");
      await assertTrustedEntriesInside(directory, bundledDirectory);
      const compiled = this.dependencies.trustedBundles?.requiresPackagedRuntime(pluginId)
        ? await readPackagedBundles(bundledDirectory, this.daemonVersion)
        : await compileDirectoryPlugin(directory, this.daemonVersion);
      bundles = { ...compiled, manifest: trustedManifest };
    } else {
      bundles = await compileDirectoryPlugin(directory, this.daemonVersion);
    }
    const { manifest } = bundles;
    if (!canPublish()) throw new Error(`Plugin start cancelled: ${pluginId}`);
    // Bound the full encoded catalog entry, not JS character count. A failed load is
    // surfaced in plugin settings/logs and does not disturb already running plugins.
    const catalogBytes = Buffer.byteLength(
      JSON.stringify({
        id: pluginId,
        clientBundle: bundles.clientBundle ?? "",
        requirements: manifest.requirements,
      }),
    );
    if (catalogBytes > 1024 * 1024)
      throw new Error("Plugin catalog entry exceeds 1 MiB; reduce the client bundle");
    const serverBundle = bundles.serverBundle;
    if (!serverBundle) {
      const clientBundle = bundles.clientBundle ?? "";
      return {
        id: pluginId,
<<<<<<< HEAD
        bundledDirectory,
=======
        name: manifest.name ?? pluginId,
>>>>>>> refs/remotes/upstream/tags/v0.22.3
        instanceId: randomUUID(),
        clientBundle,
        clientBundleHash: hashClientBundle(clientBundle),
        requirements: manifest.requirements,
        methods: new Set(),
<<<<<<< HEAD
        readMethods: new Set(),
=======
        subscriptionMethods: new Set(),
        subscriptions: new Map(),
>>>>>>> refs/remotes/upstream/tags/v0.22.3
        hooks: [],
        worktreeManager: null,
        providers: [],
        usageSources: [],
        tunnelProviders: [],
        child: null,
        outputCapture: null,
        pending: new Map(),
        providerConnections: new Map(),
        providerConnectionTombstones: new Set(),
        tunnelExposures: new Map(),
        sessionSocket: null,
        sessionClosed: null,
      };
    }
    return this.launchPlugin({
      pluginId,
      name: manifest.name ?? pluginId,
      pluginDirectory: directory,
      bundledDirectory,
      requirements: manifest.requirements,
      child: this.spawnChild(),
      bundle: serverBundle,
      clientBundle: bundles.clientBundle ?? "",
    });
  }

  private async launchPlugin(input: {
    pluginId: string;
    name: string;
    pluginDirectory: string;
    bundledDirectory?: string;
    requirements: PluginRequirements | undefined;
    child: PluginChild;
    bundle: string;
    clientBundle: string;
  }): Promise<LoadedPlugin> {
<<<<<<< HEAD
    const { pluginId, bundledDirectory, requirements, child, bundle, clientBundle } = input;
    const sessionHost = this.sessionHost;
    if (!sessionHost) throw new Error("Plugin Paseo session host is not attached");
=======
    const { pluginId, requirements, child, bundle, clientBundle } = input;
    const sessionHost = this.requireSessionHost();
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    const outputCapture = new PluginOutputCapture(child, (stream, message) => {
      this.appendLog(pluginId, stream, message);
    });
    const session: PluginSessionBinding = {
      socket: new PluginSessionSocket(child),
      reattaching: false,
      plugin: null,
    };
    const pending = new Map<string, PendingInvocation>();
    const sessionAttachment = await sessionHost
      .attachPluginSocket(pluginId, session.socket)
      .catch((error) => {
        terminatePluginChild(child);
        throw error;
      });
    let loaded: LoadedPlugin | null = null;
    let ready: Extract<PluginProcessMessage, { type: "ready" }>;
    try {
      ready = await new Promise<Extract<PluginProcessMessage, { type: "ready" }>>(
        (resolve, reject) => {
          let settled = false;
          const timeout = setTimeout(
            () => fail(new Error(`Plugin ${pluginId} did not initialize`)),
            REQUEST_TIMEOUT_MS,
          );
          const fail = (error: Error): void => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            reject(error);
          };
          child.on("message", (rawMessage) => {
            const parsed = PluginProcessMessageSchema.safeParse(rawMessage);
            if (!parsed.success) {
              const error = new Error(
                `Plugin ${pluginId} sent an invalid message: ${parsed.error.message}`,
              );
              if (loaded) this.handleMalformedChildMessage(loaded, rawMessage, error);
              else fail(error);
              return;
            }
            const message = parsed.data;
            if (message.type === "paseo_frame") {
              this.routePluginFrame({
                session,
                pluginId,
                child,
                sessionHost,
                frame: message.data,
                isBinary: message.isBinary,
              });
            } else if (message.type === "paseo_close") {
              session.socket.peerClosed();
            } else if (message.type === "ready") {
              if (settled) return;
              settled = true;
              clearTimeout(timeout);
              resolve(message);
            } else if (message.type === "fatal") {
              fail(new Error(message.error));
            } else if (loaded) {
              this.handleChildMessage(loaded, message);
            }
          });
          child.on("close", () => {
            session.socket.peerClosed();
            if (!loaded) {
              fail(new Error(`Plugin ${pluginId} exited during initialization`));
              return;
            }
            void this.handleChildClose(loaded);
          });
          void send(child, {
            type: "initialize",
            pluginId,
            pluginDirectory: input.pluginDirectory,
            appVersion: this.daemonVersion,
            bundle,
            settingsDirectory: this.dependencies.settingsDirectory
              ? path.join(this.dependencies.settingsDirectory, pluginId)
              : undefined,
            capabilities: this.dependencies.hostCalls
              ? (this.dependencies.hostCapabilities ?? { notify: false, credentials: false })
              : { notify: false, credentials: false },
          }).catch(fail);
        },
      );
    } catch (error) {
      session.socket.close();
      await sessionAttachment.closed;
      terminatePluginChild(child);
      throw error;
    }
    loaded = {
      id: pluginId,
<<<<<<< HEAD
      bundledDirectory,
=======
      name: input.name,
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      instanceId: randomUUID(),
      clientBundle,
      clientBundleHash: hashClientBundle(clientBundle),
      requirements,
      methods: new Set(ready.methods),
<<<<<<< HEAD
      readMethods: new Set((ready.readMethods ?? []).filter((m) => ready.methods.includes(m))),
=======
      subscriptionMethods: new Set(ready.subscriptions ?? []),
      subscriptions: new Map(),
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      hooks: ready.hooks ?? [],
      worktreeManager: ready.worktreeManager ?? null,
      providers: ready.providers ?? [],
      usageSources: ready.usageSources ?? [],
      tunnelProviders: ready.tunnelProviders ?? [],
      child,
      outputCapture,
      pending,
      providerConnections: new Map(),
      providerConnectionTombstones: new Set(),
      tunnelExposures: new Map(),
      sessionSocket: session.socket,
      sessionClosed: sessionAttachment.closed,
    };
    session.plugin = loaded;
    this.logger.info(
      { pluginId, methods: ready.methods, providers: ready.providers },
      "Loaded plugin",
    );
    return loaded;
  }

  /**
   * Frames still in flight belong to the closed session; only a fresh hello
   * means the child redialled and wants a new one. Attaching on the close
   * instead would leave a socket nobody speaks to until the host's hello
   * timeout closed it, and that close would attach another.
   */
  private routePluginFrame(input: PluginFrameInput): void {
    const { session, frame, isBinary } = input;
    if (session.socket.readyState === 1) {
      session.socket.receive(frame, isBinary);
      return;
    }
    if (session.reattaching || !isSessionHelloFrame({ frame, isBinary })) return;
    if (!this.canReattachPluginSession(input)) return;
    session.reattaching = true;
    void this.reattachPluginSession(input).finally(() => {
      session.reattaching = false;
    });
  }

  private async reattachPluginSession(input: PluginFrameInput): Promise<void> {
    const { session, pluginId, sessionHost, child, frame, isBinary } = input;
    const replacement = new PluginSessionSocket(child);
    try {
      const attachment = await sessionHost.attachPluginSocket(pluginId, replacement);
      if (!this.canReattachPluginSession(input)) {
        replacement.close();
        return;
      }
      session.socket = replacement;
      if (session.plugin) {
        session.plugin.sessionSocket = replacement;
        session.plugin.sessionClosed = attachment.closed;
      }
      replacement.receive(frame, isBinary);
      this.appendLog(pluginId, "stdout", "[paseo] Re-attached plugin session");
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.appendLog(pluginId, "stderr", `[paseo] Failed to re-attach plugin session: ${reason}`);
      this.logger.warn({ pluginId, err: error }, "Failed to re-attach a plugin session");
      this.notify(pluginId, `Plugin session could not be re-attached: ${pluginId}`);
    }
  }

  /**
   * A published plugin whose process is still up. Anything else is either still
   * loading or being torn down, and must not get a new session.
   */
  private canReattachPluginSession(input: {
    session: PluginSessionBinding;
    pluginId: string;
    child: PluginChild;
  }): boolean {
    const { session, pluginId, child } = input;
    return (
      session.plugin !== null && this.plugins.get(pluginId) === session.plugin && child.connected
    );
  }

  private handleChildMessage(loaded: LoadedPlugin, message: PluginProcessMessage): void {
    if (message.type === "hooks.changed") {
      loaded.hooks = message.hooks;
      return;
    }
    if (message.type === "worktree_manager.changed") {
      loaded.worktreeManager = message.worktreeManager;
      return;
    }
    if (this.handleTunnelMessage(loaded, message)) return;
    if (message.type === "settings.changed") {
      this.dependencies.onSettingsChanged?.(loaded.id, message.settingsId);
      return;
    }
<<<<<<< HEAD
    if (message.type === "management.invoke") {
      const pending = [...loaded.pending.values()].find(
        (entry) => entry.management?.id === message.invocationId,
      );
      const invoke =
        this.plugins.get(loaded.id) === loaded && pending?.management
          ? pending.management.invoke(message.callId, message.command)
          : Promise.reject(new Error("Management invocation unavailable"));
      void invoke
        .then(
          (output) =>
            loaded.child &&
            send(loaded.child, {
              type: "host.result",
              callId: message.callId,
              output,
            }),
          (error: unknown) => {
            // FULCRA(plugin-host): the plugin gets the plain code; the log keeps the real reason.
            this.logger.warn(
              {
                pluginId: loaded.id,
                method: managementMethod(message.command),
                reason: managementReason(error),
              },
              "Management call failed",
            );
            return (
              loaded.child &&
              send(loaded.child, {
                type: "host.error",
                callId: message.callId,
                ...managementFailure(error),
              })
            );
          },
        )
        .catch(() => undefined);
      return;
    }
    if (message.type === "management.audit") {
      const pending = [...loaded.pending.values()].find(
        (entry) => entry.management?.id === message.invocationId,
      );
      const audit =
        this.plugins.get(loaded.id) === loaded && pending?.management
          ? pending.management.recordAccountAction(message.entry)
          : Promise.reject(new Error("Management invocation unavailable"));
      void audit
        .then(
          (output) =>
            loaded.child &&
            send(loaded.child, { type: "host.result", callId: message.callId, output }),
          (error: unknown) =>
            loaded.child &&
            send(loaded.child, {
              type: "host.error",
              callId: message.callId,
              ...managementFailure(error),
            }),
        )
        .catch(() => undefined);
      return;
    }
    if (message.type === "host.call") {
      this.handleHostCall(loaded, message);
=======
    if (message.type === "provider.installation.report") {
      loaded.pending.get(message.requestId)?.report?.(message.report);
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      return;
    }
    if (message.type.startsWith("provider.")) {
      this.handleProviderMessage(loaded, message);
      return;
    }
    if (message.type === "subscription.event") {
      loaded.subscriptions.get(message.subscriptionId)?.event(message.event);
      return;
    }
    if (message.type === "subscription.closed") {
      const subscription = loaded.subscriptions.get(message.subscriptionId);
      loaded.subscriptions.delete(message.subscriptionId);
      subscription?.closed(message.error);
      return;
    }
    if (message.type === "notification.send") {
      void this.handleNotificationSend(loaded, message);
      return;
    }
    if (message.type !== "result" && message.type !== "error") return;
    const pending = loaded.pending.get(message.requestId);
    if (!pending) return;
    pending.management?.close();
    loaded.pending.delete(message.requestId);
    clearTimeout(pending.timeout);
    if (message.type === "result") pending.resolve(message.output);
    else pending.reject(new Error(message.error));
  }

<<<<<<< HEAD
  private handleHostCall(
    loaded: LoadedPlugin,
    message: Extract<PluginProcessMessage, { type: "host.call" }>,
  ): void {
    const child = loaded.child;
    if (!child) return;
    const hostCalls = this.dependencies.hostCalls;
    const result = hostCalls
      ? hostCalls({
          pluginId: loaded.id,
          requirements: loaded.requirements,
          method: message.method,
          input: message.input,
        })
      : Promise.reject(new Error(`${message.method} is not available on this host`));
    void result
      .then(
        (output) => send(child, { type: "host.result", callId: message.callId, output }),
        (error: unknown) =>
          send(child, { type: "host.error", callId: message.callId, error: describeError(error) }),
      )
      .catch(() => undefined);
=======
  private handleTunnelMessage(loaded: LoadedPlugin, message: PluginProcessMessage): boolean {
    if (message.type === "tunnel_providers.changed") {
      loaded.tunnelProviders = message.tunnelProviders;
      this.dependencies.onTunnelProvidersChanged?.(loaded.id);
      return true;
    }
    if (message.type === "tunnel.event") {
      const exposure = loaded.tunnelExposures.get(message.exposureId);
      if (exposure && !exposure.closed) exposure.onEvent(message.event);
      return true;
    }
    if (message.type === "tunnel.closed") {
      const exposure = loaded.tunnelExposures.get(message.exposureId);
      if (exposure && !exposure.closed) {
        exposure.closed = true;
        loaded.tunnelExposures.delete(message.exposureId);
        exposure.resolveClosed();
        exposure.onClosed(message.error);
      }
      return true;
    }
    return false;
  }

  private async handleNotificationSend(
    loaded: LoadedPlugin,
    message: Extract<PluginProcessMessage, { type: "notification.send" }>,
  ): Promise<void> {
    try {
      const result = await this.notifications.dispatch(loaded.id, message.input);
      if (loaded.child?.connected) {
        await send(loaded.child, {
          type: "notification.result",
          requestId: message.requestId,
          result,
        }).catch(() => undefined);
      }
    } catch (error) {
      if (loaded.child?.connected) {
        await send(loaded.child, {
          type: "notification.error",
          requestId: message.requestId,
          error: describeError(error),
        }).catch(() => undefined);
      }
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.3
  }

  private handleProviderMessage(loaded: LoadedPlugin, message: PluginProcessMessage): void {
    if (!("connectionId" in message)) return;
    const state = loaded.providerConnections.get(message.connectionId);
    if (!state) {
      if (!loaded.providerConnectionTombstones.has(message.connectionId)) return;
      if (message.type === "provider.connected" && loaded.child?.connected) {
        void send(loaded.child, {
          type: "provider.close",
          connectionId: message.connectionId,
        }).catch(() => undefined);
      }
      if (message.type === "provider.closed" || message.type === "provider.connect_failed") {
        loaded.providerConnectionTombstones.delete(message.connectionId);
      }
      return;
    }
    if (message.type === "provider.connected") {
      this.finishProviderConnect(loaded, message.connectionId, state, message);
      return;
    }
    if (message.type === "provider.connect_failed") {
      this.abandonProviderConnect(loaded, message.connectionId, state, new Error(message.error));
      return;
    }
    if (message.type === "provider.accepted" || message.type === "provider.rejected") {
      const pending = state.pendingSends.get(message.acceptanceId);
      if (!pending) return;
      state.pendingSends.delete(message.acceptanceId);
      if (message.type === "provider.accepted") {
        this.trackAcceptedProviderInput(state, pending.input);
        pending.resolve();
      } else pending.reject(new Error(message.error));
      return;
    }
    if (message.type === "provider.event") {
      this.publishProviderEvent(loaded, message.connectionId, state, message.event);
      return;
    }
    if (message.type === "provider.closed") {
      loaded.providerConnections.delete(message.connectionId);
      if (message.error) {
        this.failRemoteProviderConnection(state, new Error(message.error));
        return;
      }
      state.closed = true;
      this.rejectProviderSends(state, "Provider connection closed");
      state.resolveClosed();
    }
  }

  private finishProviderConnect(
    loaded: LoadedPlugin,
    connectionId: string,
    state: RemoteProviderConnection,
    message: Extract<PluginProcessMessage, { type: "provider.connected" }>,
  ): void {
    if (!Number.isInteger(message.version) || message.version < 1) {
      this.abandonProviderConnect(
        loaded,
        connectionId,
        state,
        new Error(`Plugin provider selected invalid version: ${message.version}`),
      );
      return;
    }
    if (!state.request.versions.includes(message.version)) {
      this.abandonProviderConnect(
        loaded,
        connectionId,
        state,
        new Error(`Plugin provider selected an unoffered version: ${message.version}`),
      );
      return;
    }
    const knownCapabilities = new Set<string>(PROVIDER_CAPABILITIES);
    const invalidCapability = message.capabilities.find(
      (capability) =>
        knownCapabilities.has(capability) && !state.request.capabilities.includes(capability),
    );
    if (invalidCapability) {
      this.abandonProviderConnect(
        loaded,
        connectionId,
        state,
        new Error(`Plugin provider selected an unoffered capability: ${invalidCapability}`),
      );
      return;
    }
    const capabilities = PROVIDER_CAPABILITIES.filter((capability) =>
      message.capabilities.includes(capability),
    );
    const connection: ProviderConnection = {
      version: message.version,
      capabilities,
      send: (input) => this.sendProviderInput(loaded, connectionId, state, input),
      onEvent(listener) {
        state.listeners.add(listener);
        return () => state.listeners.delete(listener);
      },
      close: () => this.closeProviderConnection(loaded, connectionId, state),
    };
    state.capabilities = capabilities;
    state.connected = true;
    state.resolveConnected(connection);
  }

  private abandonProviderConnect(
    loaded: LoadedPlugin,
    connectionId: string,
    state: RemoteProviderConnection,
    error: Error,
  ): void {
    if (state.connected || state.closed) return;
    loaded.providerConnections.delete(connectionId);
    loaded.providerConnectionTombstones.add(connectionId);
    state.closed = true;
    state.rejectConnected(error);
    state.rejectClosed(error);
    if (loaded.child?.connected) {
      void send(loaded.child, { type: "provider.close", connectionId }).catch(() => undefined);
    }
  }

  private sendProviderInput(
    loaded: LoadedPlugin,
    connectionId: string,
    state: RemoteProviderConnection,
    input: ProviderInput,
  ): Promise<void> {
    if (state.closed) return Promise.reject(new Error("Provider connection is closed"));
    try {
      if (input.type === "session.open" || !("sessionId" in input)) {
        requireProviderCapabilities(state.capabilities, input);
      } else {
        const capabilities = state.sessions.get(input.sessionId);
        if (!capabilities) throw new Error(`Unknown provider session: ${input.sessionId}`);
        requireProviderCapabilities(capabilities, input);
      }
    } catch (error) {
      return Promise.reject(error);
    }
    const child = loaded.child;
    if (!child) return Promise.reject(new Error(`Plugin has no server entry: ${loaded.id}`));
    const acceptanceId = randomUUID();
    return new Promise((resolve, reject) => {
      state.pendingSends.set(acceptanceId, { input, resolve, reject });
      void send(child, {
        type: "provider.send",
        connectionId,
        acceptanceId,
        input: jsonTransportValue(input),
      }).catch((error) => {
        state.pendingSends.delete(acceptanceId);
        reject(error);
      });
    });
  }

  private async closeProviderConnection(
    loaded: LoadedPlugin,
    connectionId: string,
    state: RemoteProviderConnection,
  ): Promise<void> {
    if (state.closed) return;
    const child = loaded.child;
    if (!child) throw new Error(`Plugin has no server entry: ${loaded.id}`);
    await send(child, { type: "provider.close", connectionId });
    await state.closedPromise;
  }

  private publishProviderEvent(
    loaded: LoadedPlugin,
    connectionId: string,
    state: RemoteProviderConnection,
    event: ProviderEvent,
  ): void {
    if (
      event.type === "timeline.item" &&
      event.item.type === "plugin" &&
      event.item.pluginId !== loaded.id
    ) {
      this.failProviderConnection(
        loaded,
        connectionId,
        state,
        new Error(
          `Provider plugin ${loaded.id} cannot emit timeline items for ${event.item.pluginId}`,
        ),
      );
      return;
    }
    if (event.type === "session.opened") {
      const knownCapabilities = new Set<string>(PROVIDER_CAPABILITIES);
      const invalidCapability = event.capabilities.find(
        (capability) =>
          knownCapabilities.has(capability) && !state.capabilities.includes(capability),
      );
      if (invalidCapability) {
        this.failProviderConnection(
          loaded,
          connectionId,
          state,
          new Error(`Provider session selected an unoffered capability: ${invalidCapability}`),
        );
        return;
      }
      const selectedCapabilities = event.capabilities;
      event = {
        ...event,
        capabilities: PROVIDER_CAPABILITIES.filter((capability) =>
          selectedCapabilities.includes(capability),
        ),
      };
      if (
        event.parentSessionId &&
        !state.sessions.get(event.parentSessionId)?.includes("session.subsession")
      ) {
        this.failProviderConnection(
          loaded,
          connectionId,
          state,
          new Error(`Provider parent session did not negotiate session.subsession`),
        );
        return;
      }
    }
    if (event.type === "session.opened") {
      state.sessions.set(event.sessionId, event.capabilities);
    }
    for (const listener of state.listeners) listener(event);
    if (event.type === "session.closed") state.sessions.delete(event.sessionId);
  }

  private failProviderConnection(
    loaded: LoadedPlugin,
    connectionId: string,
    state: RemoteProviderConnection,
    error: Error,
  ): void {
    loaded.providerConnections.delete(connectionId);
    this.failRemoteProviderConnection(state, error);
    if (loaded.child?.connected) {
      void send(loaded.child, { type: "provider.close", connectionId }).catch(() => undefined);
    }
  }

  private trackAcceptedProviderInput(state: RemoteProviderConnection, input: ProviderInput): void {
    if (input.type === "session.open" && !state.sessions.has(input.sessionId)) {
      state.sessions.set(input.sessionId, []);
    }
  }

  private handleMalformedChildMessage(
    loaded: LoadedPlugin,
    rawMessage: unknown,
    error: Error,
  ): void {
    const connectionId = readConnectionId(rawMessage);
    const state = connectionId ? loaded.providerConnections.get(connectionId) : undefined;
    if (!connectionId || !state) {
      this.appendLog(loaded.id, "stderr", `[paseo] ${error.message}`);
      terminatePluginChild(loaded.child!);
      return;
    }
    this.failProviderConnection(loaded, connectionId, state, error);
  }

  private failRemoteProviderConnection(state: RemoteProviderConnection, error: Error): void {
    if (state.closed) return;
    for (const sessionId of state.sessions.keys()) {
      const event: ProviderEvent = {
        type: "session.runtime_failed",
        sessionId,
        error: { message: error.message },
      };
      for (const listener of state.listeners) listener(event);
    }
    state.closed = true;
    state.rejectConnected(error);
    this.rejectProviderSends(state, error.message);
    state.rejectClosed(error);
  }

  private rejectProviderSends(state: RemoteProviderConnection, message: string): void {
    for (const pending of state.pendingSends.values()) pending.reject(new Error(message));
    state.pendingSends.clear();
  }

  private async handleChildClose(loaded: LoadedPlugin): Promise<void> {
    loaded.sessionSocket?.peerClosed();
    const wasPublished = this.plugins.get(loaded.id) === loaded;
    if (wasPublished) {
      this.plugins.delete(loaded.id);
<<<<<<< HEAD
      changePluginCacheBytes(-Buffer.byteLength(loaded.clientBundle));
      this.catalogChanged();
      this.notifySessionOpenChange(loaded);
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    }
    this.notifications.clearPlugin(loaded.id);
    this.rejectPending(loaded, `Plugin process exited: ${loaded.id}`);
    for (const state of loaded.providerConnections.values()) {
      this.failRemoteProviderConnection(state, new Error(`Plugin process exited: ${loaded.id}`));
    }
    loaded.providerConnections.clear();
    const exposures = [...loaded.tunnelExposures.values()];
    loaded.tunnelExposures.clear();
    for (const exposure of exposures) {
      if (exposure.closed) continue;
      exposure.closed = true;
      exposure.resolveClosed();
      exposure.onClosed(`Plugin process exited: ${loaded.id}`);
    }
    await loaded.sessionClosed;
    if (wasPublished) {
      const reason = `Plugin process exited: ${loaded.id}`;
      this.notify(loaded.id, reason);
      this.dependencies.onUnexpectedExit?.(loaded.id, reason);
      for (const listener of this.unexpectedExitListeners) listener(loaded.id, reason);
    }
  }

  private async stopPlugin(loaded: LoadedPlugin): Promise<void> {
    this.appendLog(loaded.id, "stdout", "[paseo] Stopping plugin");
    for (const [connectionId, state] of loaded.providerConnections) {
      if (state.connected) continue;
      this.abandonProviderConnect(
        loaded,
        connectionId,
        state,
        new Error(`Plugin stopped: ${loaded.id}`),
      );
    }
    const { child, sessionSocket, sessionClosed } = loaded;
    if (!child || !sessionSocket || !sessionClosed) {
      this.appendLog(loaded.id, "stdout", "[paseo] Plugin stopped");
      return;
    }
    if (child.killed) {
      sessionSocket.peerClosed();
      await sessionClosed;
      this.appendLog(loaded.id, "stdout", "[paseo] Plugin stopped");
      return;
    }
    const closed = new Promise<void>((resolve) =>
      child.on("close", () => {
        resolve();
      }),
    );
    if (child.connected) {
      await send(child, { type: "shutdown" }).catch(() => undefined);
    }
    let forceTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
      if (!child.killed) child.kill("SIGTERM");
      forceTimer = setTimeout(() => {
        child.kill("SIGKILL");
      }, SOFT_SHUTDOWN_TIMEOUT_MS);
    }, SOFT_SHUTDOWN_TIMEOUT_MS);
    await closed.finally(() => {
      if (forceTimer) clearTimeout(forceTimer);
    });
    sessionSocket.peerClosed();
    await sessionClosed;
    this.appendLog(loaded.id, "stdout", "[paseo] Plugin stopped");
  }

  /** Rejects in-flight requests and closes open subscriptions with the reason. */
  private rejectPending(loaded: LoadedPlugin, message: string): void {
    for (const invocation of loaded.pending.values()) {
      invocation.management?.close();
      clearTimeout(invocation.timeout);
      invocation.reject(new Error(message));
    }
    loaded.pending.clear();
    const subscriptions = [...loaded.subscriptions.values()];
    loaded.subscriptions.clear();
    for (const subscription of subscriptions) subscription.closed(message);
  }

  private appendLog(pluginId: string, stream: PluginLogEntry["stream"], message: string): void {
    const boundedMessage = Buffer.from(message).subarray(0, MAX_LOG_LINE_BYTES).toString("utf8");
    let tail = this.logTails.get(pluginId);
    if (!tail) {
      tail = { entries: [], bytes: 0, nextSequence: 1 };
      this.logTails.set(pluginId, tail);
    }
    const entry: PluginLogEntry = {
      sequence: tail.nextSequence++,
      timestamp: new Date().toISOString(),
      stream,
      message: boundedMessage,
    };
    const previousBytes = tail.bytes;
    tail.entries.push(entry);
    tail.bytes += Buffer.byteLength(boundedMessage);
    while (tail.entries.length > MAX_LOG_ENTRIES || tail.bytes > MAX_LOG_BYTES) {
      const removed = tail.entries.shift();
      if (!removed) break;
      tail.bytes -= Buffer.byteLength(removed.message);
    }
    changePluginCacheBytes(tail.bytes - previousBytes);
    this.logger.info({ pluginId, ...entry }, "Plugin output");
  }

  private notify(pluginId: string, error?: string): void {
    for (const listener of this.listeners) listener(pluginId, error);
  }
}

function isSessionHelloFrame(input: { frame: string | Uint8Array; isBinary: boolean }): boolean {
  const { frame, isBinary } = input;
  if (isBinary || typeof frame !== "string") return false;
  try {
    return (JSON.parse(frame) as { type?: unknown }).type === "hello";
  } catch {
    return false;
  }
}

function readConnectionId(value: unknown): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const connectionId = Reflect.get(value, "connectionId");
  return typeof connectionId === "string" ? connectionId : null;
}

// COMPAT(pluginTurnTimeline): added in v0.16.0-beta.3; plugins built before the field left the SDK type read `timeline`; remove after 2027-05-31
function wireEvent<Name extends keyof PluginHookEvents>(
  name: Name,
  event: PluginHookEvents[Name],
): PluginHookEvents[Name] {
  return name === "agent.turn.after" ? { ...event, timeline: [] } : event;
}
