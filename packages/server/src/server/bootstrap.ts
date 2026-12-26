<<<<<<< HEAD
import { initializeWindowsPrivateFiles } from "./windows-private-file.js";
import { resolveAdvertisedDirectRoutes } from "./direct-routes.js";
import { resourceCleanupMode } from "./agent/session-resources.js";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";
// FULCRA(trusted-bundle): configured routing preserves verified bundle/principal/lifetime admission.
import {
  createAgentStartMemoryGuard,
  DEFAULT_MEMORY_GUARD_SETTINGS,
  type MemoryGuardSettings,
  parseWarnAllowAvailableGB,
} from "./host-memory-guard.js";
import { startSyncIoMeter } from "./sync-io-meter.js";
import { checkNativeReportOriginPublication, requireNativeReportOrigin } from "./report-origin.js";
import type { NativeReportOrigin } from "./report-origin.js";
import { startInsightsRecorder } from "../utils/insights/recorder.js";
import { startLimitResume } from "./limit-resume/start.js";
import { startReportUp } from "./report-up.js";
import {
  backgroundIdsForStop,
  recordOpenSessions,
  ReviveCarry,
  reviveAfterRestart,
  sealStopRecord,
  startLiveRecorder,
} from "./revive-on-restart.js";
import { heldSendsFor } from "./held-sends.js";
import { queuedAgentMessagesFor } from "./queued-agent-messages.js";
import { mountHostLinkRoutes } from "./host-link-routes.js";
import { createHostLinkRuntime } from "./host-link-runtime.js";
import type { HostLinks } from "./host-links.js";
import { setHostAutomations } from "./automations/automation-service.js";
import { startHostAutomations } from "./automations/start-host-automations.js";
import { DEFAULT_RELAY_ENDPOINT } from "@getpaseo/protocol/daemon-endpoints";
import { registerNativeRadiusScratch } from "./plugins/native-radius-scratch.js";
import { consumeManagementDispatch } from "./plugins/management.js";
import { controllerDistribution, type TrustedPlugins } from "./plugins/trusted.js";
import { packagedInspectorFlags } from "./inspector-flavour.js";
import { ControllerChannel } from "./plugins/controller-channel.js";
import { createControllerService } from "./plugins/controller-service.js";
import { initializeTrustedPlugins } from "./plugins/trusted-bootstrap.js";
import { daemonBootDenyRules, recordDaemonBoot } from "./plugins/daemon-boot.js";
import {
  createRestartRecovery,
  upstreamRestartRecoveryEnabled,
} from "./agent/restart-recovery/index.js";
import { sendPromptToAgent } from "./agent/agent-prompt.js";
=======
import { createRealpathAwarePathMatcher } from "../utils/path.js";
import { unarchiveWorkspaceAgents } from "./workspace-archive-service.js";
import { createRestartRecovery } from "./agent/restart-recovery/index.js";
import { sendPromptToAgent, unarchiveAgentState } from "./agent/agent-prompt.js";
import { createChangeRequestWatches } from "./agent/change-request-watches/index.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { createIdleRuntimeCleanup } from "./agent/idle-runtime-cleanup/index.js";
import {
  agentSubscriptionsSchema,
  createAgentSubscriptions,
  createSqliteAgentSubscriptionStore,
  createSubscriptionObservation,
} from "./agent/agent-subscriptions/index.js";
import {
  agentMessageQueueSchema,
  createSqliteAgentMessageQueueStore,
  type AgentMessageDelivery,
  type AgentMessageQueueStore,
} from "./agent/agent-messages/index.js";
import type { AgentQueueBackend } from "./session/agent-queue-source.js";
import {
  connectWorkspaceGitToRuntimeStore,
  createWorkspaceRuntimeStore,
} from "./workspace-runtime-store/index.js";
import type { PluginRegistries } from "@getpaseo/protocol/plugin-registry";
import { describeHookWorkspace } from "./plugins/lifecycle/index.js";
import express from "express";
import { createServer as createHTTPServer, type IncomingMessage, type ServerResponse } from "http";
import { constants } from "fs";
import { mkdir, open, rm, stat } from "fs/promises";
import {
  getCachedHostMachineKind,
  primeHostMachineKind,
  type HostMachineKind,
} from "./host-machine-kind.js";
import { getHostName } from "./host-name.js";
import { applyWindowsNoDefaultCurrentDirectoryInExePath } from "./paseo-env.js";
import path from "node:path";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { toNodeHandler } from "@modelcontextprotocol/node";
import type { Logger } from "pino";
import { z } from "zod";

<<<<<<< HEAD
function getNativeReportGrantDirectory(distribution: ReturnType<typeof controllerDistribution>) {
  return distribution?.reportGrantDirectory;
}

export type ListenTarget =
  | { type: "tcp"; host: string; port: number }
  | { type: "socket"; path: string }
  | { type: "pipe"; path: string };
=======
import {
  createDaemonListeners,
  parseListenString,
  formatListenTarget,
  splitListen,
  type ListenTarget,
  type TailscaleNetwork,
} from "./listeners.js";
export { parseListenString, formatListenTarget, type ListenTarget } from "./listeners.js";
import {
  createLoopbackAgentEndpoint,
  createTerminalActivityJsonParser,
  isLoopbackRemoteAddress,
  type LoopbackAgentEndpoint,
} from "./loopback-agent-endpoint.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4

function resolveBoundListenTarget(
  listenTarget: ListenTarget,
  httpServer: ReturnType<typeof createHTTPServer>,
): ListenTarget {
  if (listenTarget.type !== "tcp") {
    return listenTarget;
  }

  const address = httpServer.address();
  if (!address || typeof address === "string") {
    throw new Error("HTTP server did not expose a TCP address after listening");
  }

  return {
    type: "tcp",
    host: listenTarget.host,
    port: address.port,
  };
}

export async function fanOutReconciledWorkspaceUpdates(input: {
  sessions: Iterable<{
    syncWorkspaceGitObserversForExternalWorkspaceIds(workspaceIds: Iterable<string>): Promise<void>;
    emitWorkspaceUpdatesForExternalWorkspaceIds(workspaceIds: Iterable<string>): Promise<void>;
  }>;
  workspaceIds: readonly string[];
  logger: Pick<Logger, "warn">;
}): Promise<void> {
  await Promise.all(
    Array.from(input.sessions, async (session) => {
      try {
        await session.syncWorkspaceGitObserversForExternalWorkspaceIds(input.workspaceIds);
      } catch (error) {
        input.logger.warn(
          { err: error },
          "Failed to sync workspace Git observers after reconciliation",
        );
      }
      try {
        await session.emitWorkspaceUpdatesForExternalWorkspaceIds(input.workspaceIds);
      } catch (error) {
        input.logger.warn({ err: error }, "Failed to emit workspace updates after reconciliation");
      }
    }),
  );
}

import { VoiceAssistantWebSocketServer, isDaemonOriginAllowed } from "./websocket-server.js";
import { WorkspaceSetupRuntime } from "./workspace-setup-runtime.js";
import { createWorkspaceLabelService } from "./workspace-labels/index.js";
<<<<<<< HEAD
import { createGitHubService, runGitHubCli } from "../services/github-service.js";
import { createHostIntegrations } from "./integrations/host-integrations.js";
import { handlePluginHostCall } from "./plugins/plugin-host-calls.js";
=======
import { createChangeRequestRouter } from "../services/change-request-router.js";
import { createForgeService } from "../services/forge-registry.js";
import { createForgeResolver } from "../services/forge-resolver.js";
import { createGitHubService } from "../services/github-service.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { createPaseoWorktree as createRegisteredPaseoWorktree } from "./paseo-worktree-service.js";
import { createWorkspaceProvisioningService } from "./session/workspace-provisioning/workspace-provisioning-service.js";
import { createPaseoWorktreeWorkflow } from "./worktree-session.js";
import { DownloadTokenStore } from "./file-download/token-store.js";
import { formatAttachmentContentDisposition } from "./file-download/content-disposition.js";
import type { OpenAiSpeechProviderConfig } from "./speech/providers/openai/config.js";
import type { LocalSpeechProviderConfig } from "./speech/providers/local/config.js";
import type { RequestedSpeechProviders } from "./speech/speech-types.js";
import { createSpeechService, type SpeechService } from "./speech/speech-runtime.js";
import { createSpeechSettingsOwner } from "./speech/speech-settings.js";
<<<<<<< HEAD
import { AgentManager, ArchiveNotQuietError } from "./agent/agent-manager.js";
=======
import { AgentManager } from "./agent/agent-manager.js";
import {
  createStoredAgentTimeline,
  timelineSchema,
  type AgentTimeline,
} from "./agent/timeline/index.js";
import { openDaemonDatabase, type DaemonDatabase } from "./database/index.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { AgentStorage } from "./agent/agent-storage.js";
import {
  FileAgentTimelineStore,
  type FileAgentTimelineStoreOptions,
} from "./agent/file-agent-timeline-store.js";
import { attachAgentStoragePersistence } from "./persistence-hooks.js";
import { createAgentMcpServer, createPaseoMcpServer } from "./agent/mcp-server.js";
import { mcpServerSchema, PaseoMcpServer } from "./mcp-server/index.js";
import { OWNER_PERMISSIONS } from "./authorization/index.js";
import {
  createPaseoToolCatalog,
  createPaseoAgentToolManifest,
  type PaseoToolHostDependencies,
} from "./agent/tools/paseo-tools.js";
import type { PaseoToolRuntimeContext } from "./agent/tools/types.js";
import { createAgentProviderRuntime } from "./agent/provider-runtime.js";
import { PROVIDER_BACKGROUND_REFRESH_INTERVAL_MS } from "./agent/provider-refresh-schedule.js";
import { bootstrapWorkspaceRegistries } from "./workspace-registry-bootstrap.js";
import { WorkspaceReconciliationService } from "./workspace-reconciliation-service.js";
import {
  FileBackedProjectRegistry,
  FileBackedWorkspaceRegistry,
  type WorkspaceArchiveContext,
} from "./workspace-registry.js";
import { workspaceRegistryFiles } from "./workspace-registry-storage.js";
import { CheckoutDiffManager } from "./checkout-diff-manager.js";
import { ScheduleService } from "./schedule/service.js";
import { DaemonConfigStore, type MutableDaemonConfig } from "./daemon-config-store.js";
<<<<<<< HEAD
import { resolveSkillTargets } from "./orchestration-skills/internal/paths.js";
=======
import {
  resolveDaemonToolsFromConfigOptions,
  resolveDaemonToolsFromMutableConfig,
  type ResolvedDaemonToolsConfig,
} from "./tools-config.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { createOrchestrationSkills } from "./orchestration-skills/index.js";
import {
  resolveReloadableConfig,
  resolveListenAddress,
  type ResolvedDaemonSettings,
  type CliConfigOverrides,
} from "./config.js";
import { isPaseoToolPolicyEnabled, resolvePaseoToolPolicy } from "./agent/paseo-tool-policy.js";
import { BrowserToolsBroker } from "./browser-tools/broker.js";
import { DaemonConfigBrowserToolsPolicy } from "./browser-tools/policy.js";
import { WorkspaceGitServiceImpl } from "./workspace-git-service.js";
import type { BackgroundGitFetchConfig } from "./git-background-fetch-config.js";
import { resolveWorkspaceIdForPath } from "./resolve-workspace-id-for-path.js";
import {
  archivePersistedWorkspaceRecord,
  killTerminalsForWorkspace,
  type ActiveWorkspaceRef,
  type ArchiveDependencies,
} from "./workspace-archive-service.js";
<<<<<<< HEAD
import { startAutoArchiveIdle } from "./auto-archive-idle.js";
import { defaultLedgerDir, readOpenLedgerRows } from "./ledger-items.js";
=======
import { WorkspaceArchiveOperations } from "./workspace-archive-operations.js";
import {
  createWorkspaceArchive,
  formatArchiveWarningsSummary,
  type WorkspaceArchive,
  type WorkspaceArchiveFactory,
} from "./workspace-archive/index.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { setupAutoArchiveOnMerge } from "./auto-archive-on-merge/index.js";
import { wrapSessionMessage, type SessionOutboundMessage } from "./messages.js";
import type { TerminalManager } from "../terminal/terminal-manager.js";
import { startWorkerTerminalManager } from "../terminal/worker-terminal-manager.js";
import { withTerminalCreateHook } from "../terminal/terminal-create-hook.js";
import { applyTerminalAgentHookSetting } from "../terminal/agent-hooks/terminal-agent-hook-setting.js";
import { daemonKeyFingerprint, loadOrCreateDaemonKeyPair } from "./daemon-keypair.js";
import { createRelayRuntime, type RelayRuntime } from "./relay-runtime.js";
<<<<<<< HEAD
import { OfferStore } from "./pairing/offer-store.js";
import { DeviceRegistry } from "./pairing/device-registry.js";
import { RelayDeviceGate } from "./pairing/relay-device-gate.js";
import type { PushNotificationSender } from "./push/index.js";
=======
import { admitSecuredRelaySocket } from "./websocket/secure-relay-ingress.js";
import type { PushNotifications, PushNotificationSender } from "./push/index.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { getOrCreateServerId } from "./server-id.js";
import { DAEMON_SERVER_ID_ENV } from "./own-session-guard.js";
import { resolveDaemonVersion } from "./daemon-version.js";
import type { AgentClient, AgentProvider } from "./agent/agent-sdk-types.js";
import type {
  AgentProfile,
  AgentSkillSelection,
  FirstAgentContext,
  PluginSource,
  TerminalProfile,
} from "@getpaseo/protocol/messages";
import type {
  AgentProviderRuntimeSettingsMap,
  ProviderOverride,
} from "./agent/provider-launch-config.js";
import { type PersistedConfig } from "./persisted-config.js";
import { releaseWorkspaceServicePortPlan } from "./workspace-service-port-registry.js";
import { FileObserver } from "./file-explorer/observer.js";
import { ProjectConfigStore } from "../utils/paseo-config-file.js";
import { ScriptHealthMonitor } from "./script-health-monitor.js";
import { createScriptStatusEmitter } from "./script-status-projection.js";
import { WorkspaceScriptRuntimeStore } from "./workspace-script-runtime-store.js";
import { createWorkspaceScriptsService } from "./session/workspace-scripts/workspace-scripts-service.js";
import {
  assertWorkspaceAutomationAllowedForWorkspace,
  isCheckoutUntrusted,
} from "./workspace-automation-gate.js";
import { spawnWorkspaceScript } from "./worktree-bootstrap.js";
import {
  createManagedProcessRegistry,
  createSystemManagedProcessTable,
  type ManagedProcessRegistry,
} from "./managed-processes/managed-processes.js";
import { terminateWithTreeKill, withDetachedJobsPreserved } from "../utils/tree-kill.js";
import { withTimeout } from "../utils/promise-timeout.js";
import { isHostnameAllowed, type HostnamesConfig } from "./hostnames.js";
import {
  createRequireBearerMiddleware,
<<<<<<< HEAD
  isAgentMcpRequestAuthorized,
  extractHttpBearerToken,
=======
  resolveAgentMcpCaller,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  type DaemonAuthConfig,
} from "./auth.js";
import { AgentMcpTokenRegistry } from "./agent/mcp-token-registry.js";
import { DaemonPasswordStore } from "./auth/daemon-password-store.js";
import {
  isOwnerSocket,
  isUnixOwnerEndpoint,
  removeStaleUnixSocket,
  startOwnerListener,
  type OwnerListener,
} from "./owner-ipc.js";
import { createWebUiMiddleware } from "./web-ui.js";
import { WorkspaceAutoName } from "./workspace-auto-name.js";
import { createGitMutationService } from "./session/git-mutation/git-mutation-service.js";
import { workspaceIdsOnCheckout } from "./workspace-directory.js";
import { configureGitProcessPolicy } from "../utils/run-git-command.js";
import { resolveGitProcessPolicy } from "../utils/git-process-scheduler.js";
import { acquireDaemonProcessLauncher } from "../utils/spawn.js";
import { resolveFirstAgentPromptTitle } from "./agent/create-agent-title.js";
import {
  createAgentCommand,
  type CreateAgentCommandDependencies,
} from "./agent/create-agent/create.js";
import { archiveAgentCommand, cancelAgentRunCommand } from "./agent/lifecycle-command.js";
import { WorkAcceptanceStore, liveCandidateId } from "./agent/work-acceptance.js";
import { isAgentMcpToken } from "./agent/agent-mcp-token.js";
import { CreateAgentLifecycleDispatch } from "./agent/create-agent-lifecycle-dispatch.js";
import {
  HubRelationshipController,
  type HubRelationshipClock,
  type HubRelationshipRetryPolicy,
} from "./hub/relationship-controller.js";
import {
  DirectHubRelationshipRemote,
  type HubRelationshipRemote,
} from "./hub/relationship-remote.js";
import { DaemonExecutions } from "./hub/daemon-executions.js";
import { PluginService } from "./plugins/index.js";
import { createPluginWorkspaceArchiveCheck } from "./plugins/workspace-archive-check.js";
import {
  closeWorkspaceServiceTunnels,
  parseServiceTunnelExposureId,
  TunnelManager,
} from "./tunnels/index.js";
import { BuiltinPluginLoader } from "./plugins/builtin/index.js";
import { ManagedPluginSources } from "./plugins/managed-source.js";
import { ProjectIconStore } from "../utils/project-custom-icon.js";

const MCP_DEBUG_BATCH_LIMIT = 10;
const MCP_DEBUG_SECRET = "[redacted]";
const DOWNLOAD_OPEN_FLAGS =
  process.platform === "win32" ? constants.O_RDONLY : constants.O_RDONLY | constants.O_NOFOLLOW;

const TerminalActivityReportSchema = z.object({
  terminalId: z.string().min(1),
  token: z.string().min(1),
  state: z.enum(["running", "idle", "needs-input"]),
});

const TERMINAL_ACTIVITY_STATE_MAP = {
  running: "working",
  idle: "idle",
  "needs-input": "attention",
} as const;

export function createTerminalActivityRouteHandler(
  terminalManager: TerminalManager,
): express.RequestHandler {
  return async (req, res) => {
    if (!isLoopbackRemoteAddress(req.socket.remoteAddress)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const parsed = TerminalActivityReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid terminal activity report" });
      return;
    }

    const validation = terminalManager.validateTerminalActivityToken(
      parsed.data.terminalId,
      parsed.data.token,
    );
    if (validation !== "valid") {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    try {
      const updated = await terminalManager.setTerminalActivity(
        parsed.data.terminalId,
        TERMINAL_ACTIVITY_STATE_MAP[parsed.data.state],
      );
      if (!updated) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      res.status(204).end();
    } catch {
      res.status(500).json({ error: "Failed to update terminal activity" });
    }
  };
}

function describeMcpRequest(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { shape: value === null ? "null" : typeof value };
  }
  const request = value as Record<string, unknown>;
  return {
    shape: "request",
    ...(typeof request.jsonrpc === "string" ? { jsonrpc: request.jsonrpc } : {}),
    ...(typeof request.method === "string" ? { method: request.method } : {}),
    hasId: "id" in request,
    hasParams: "params" in request,
  };
}

function describeMcpDebugPayload(value: unknown): Record<string, unknown> {
  if (!Array.isArray(value)) return describeMcpRequest(value);
  const sampled = value.slice(0, MCP_DEBUG_BATCH_LIMIT).map(describeMcpRequest);
  return {
    shape: "batch",
    count: value.length,
    sampled,
    ...(sampled.length < value.length ? { skipped: value.length - sampled.length } : {}),
  };
}

export type PaseoOpenAIConfig = OpenAiSpeechProviderConfig;
export type PaseoLocalSpeechConfig = LocalSpeechProviderConfig;

export interface PaseoSpeechSttLanguages {
  dictation: string | undefined;
  voice: string;
}

export interface PaseoSpeechConfig {
  providers: RequestedSpeechProviders;
  // Where local models live, whether or not a feature currently uses the local provider.
  localModelsDir: string;
  sttLanguages?: PaseoSpeechSttLanguages;
  /** FULCRA(core-fixes): silence that ends a voice-mode turn, in ms. */
  voiceTurnPauseMs?: number;
  local?: PaseoLocalSpeechConfig;
}

export type DaemonLifecycleIntent =
  | {
      type: "shutdown";
      clientId: string;
      requestId: string;
      reason: string;
      keepTerminals: boolean;
    }
  | {
      type: "restart";
      clientId: string;
      requestId: string;
      reason: string;
      keepTerminals: boolean;
    }
  | {
      type: "fatal";
      reason: string;
      keepTerminals: false;
    };

export interface PaseoDaemonConfig {
  /** Immutable distribution input from the embedding host, never config.json. */
  bundledPluginsDirectory?: string;
  /** FULCRA(trusted-bundle): immutable embedding-host identity; ordinary config and labels cannot set it. */
  bundledControllerPluginId?: string;
  listen: string;
  paseoHome: string;
  /** User-home root for managed skills. Embedders must isolate scratch daemons. */
  skillsHome?: string;
  daemonVersion?: string;
  desktopManaged?: boolean;
  worktreesRoot?: string;
  corsAllowedOrigins: string[];
  allowedHosts?: HostnamesConfig;
  hostnames?: HostnamesConfig;
  trustedProxies?: true | string[];
  tools?: ResolvedDaemonToolsConfig;
  mcpEnabled?: boolean;
  mcpInjectIntoAgents?: boolean;
  mcpInjectLabels?: Record<string, string>;
  usageEnabled?: boolean;
  browserToolsEnabled?: boolean;
  git?: {
    maxProcessesPerSecond: number;
    maxProcessConcurrency: number;
  };
  gitBackgroundFetch?: BackgroundGitFetchConfig;
  autoArchiveAfterMerge?: boolean;
  explainDailyLimit?: number;
  notificationMode?: "all" | "primes" | "off";
  enableTerminalAgentHooks?: boolean;
  reportUpOnTurnEnd?: boolean;
  nativeFinishNotices?: boolean;
  receiptRetentionMs?: number;
  memoryGuard?: Partial<MemoryGuardSettings>;
  ledgerDispatchEnabled?: boolean;
  projectDispatch?: MutableDaemonConfig["projectDispatch"];
  idleLeadNudge?: boolean;
  idleLeadNudgeSkipOwners?: string[];
  idleLeadNudgeMinIntervalMinutes?: number;
  reviveOnRestart?: boolean;
  idleSleepMinutes?: number;
  idleSleepProviders?: string[];
  autoArchiveClosedAfterHours?: number;
  autoResumeOnLimit?: boolean;
  appendSystemPrompt?: string;
  terminalProfiles?: TerminalProfile[];
  agentProfiles?: AgentProfile[];
  skillSelection?: AgentSkillSelection;
  pluginsEnabled?: boolean;
  // Public OAuth client ids per connector, from config.json `integrations.oauthClientIds`.
  oauthClientIds?: Record<string, string>;
  plugins?: Record<string, PluginSource>;
  pluginRegistries?: PluginRegistries;
  pluginRegistryUrl?: string;
  mcpDebug: boolean;
  isDev?: boolean;
  agentClients: Partial<Record<AgentProvider, AgentClient>>;
  agentStoragePath: string;
  relayEnabled?: boolean;
  relayEnabledMutable?: boolean;
  relayRequireProtectedSecurity?: boolean;
  relayEndpoint?: string;
  relayPairingOfferTtlSeconds?: number;
  /** Device-key login on direct sockets. Unset: follows relay enabled/disabled. */
  directDeviceLogin?: boolean;
  /** Routes to advertise to paired devices instead of the auto list (`daemon.directRoutes.advertise`). */
  directRoutesAdvertise?: Array<{ host: string; port: number; tls?: boolean }>;
  relayPublicEndpoint?: string;
  relayUseTls?: boolean;
  relayPublicUseTls?: boolean;
  deprecatedConfigWarnings?: string[];
  webUi?: {
    enabled: boolean;
    distDir: string | null;
  };
  appBaseUrl?: string;
  auth?: DaemonAuthConfig;
  openai?: PaseoOpenAIConfig;
  speech?: PaseoSpeechConfig;
  voiceLlmProvider?: AgentProvider | null;
  voiceLlmProviderExplicit?: boolean;
  voiceLlmModel?: string | null;
  dictationFinalTimeoutMs?: number;
  downloadTokenTtlMs?: number;
  agentProviderSettings?: AgentProviderRuntimeSettingsMap;
  idleRuntimeCleanup?: boolean;
  resumeOnStartup?: boolean;
  resumePrompt?: string;
  providerCatalogRefreshTimeoutMs?: number;
  timelineRetention?: "keep" | "purge";
  metadataGeneration?: {
    providers?: Array<{
      provider: string;
      model?: string;
      thinkingOptionId?: string;
    }>;
    instructions?: string;
  };
  providerOverrides?: Record<string, ProviderOverride>;
  log?: PersistedConfig["log"];
  onLifecycleIntent?: (intent: DaemonLifecycleIntent) => void;
  pushNotificationSender?: PushNotificationSender;
  pushNotifications?: PushNotifications;
  managedProcesses?: ManagedProcessRegistry;
  configReload?: {
    env: NodeJS.ProcessEnv;
    cli?: CliConfigOverrides;
    overrideControlledPaths: string[];
    relayEnabledFallback: boolean;
    startupPersisted: PersistedConfig;
  };
}

export interface PaseoDaemon {
  config: PaseoDaemonConfig;
  agentManager: AgentManager;
  agentStorage: AgentStorage;
  terminalManager: TerminalManager;
  tunnelManager: TunnelManager;
  scriptRuntimeStore: WorkspaceScriptRuntimeStore;
  browserToolsBroker: BrowserToolsBroker;
  start(): Promise<void>;
  /** Stops the daemon. Terminals keep running for the next daemon only with keepTerminals. */
  stop(options?: { keepTerminals?: boolean }): Promise<void>;
  getListenTarget(): ListenTarget | null;
  getOwnerEndpoint(): string | undefined;
  getServerId(): string;
}

export interface PaseoDaemonDependencies {
  builtinPlugins?: BuiltinPluginLoader;
  lazyTerminalWorker?: boolean;
  speechService?: SpeechService;
  getTailscaleNetwork?: () => TailscaleNetwork;
  hubRelationshipRemote?: HubRelationshipRemote;
  hubRelationshipClock?: HubRelationshipClock;
  hubRelationshipRetryPolicy?: HubRelationshipRetryPolicy;
  createHubDaemonId?: () => string;
  startOwnerListener?: typeof startOwnerListener;
  serverFeatureOverrides?: {
    daemonStatusRpc?: boolean;
    relayConfig?: boolean;
  };
  /** Test seam: called at each timeline rollover and retention step; throwing models a crash. */
  timelineStoreStep?: FileAgentTimelineStoreOptions["onStep"];
  // Tests pass an in-memory store so no daemon test can reach the OS keychain.
  credentialBackend?: import("./integrations/credential-backend.js").CredentialBackend | null;
  // Tests pass null (or a stub) so no daemon test reads this Mac's own `gh` login.
  hostGithubSignIn?: import("./integrations/host-github-sign-in.js").HostGithubSignIn | null;
}

function createTimelineStore(
  config: PaseoDaemonConfig,
  dependencies: PaseoDaemonDependencies,
  logger: Logger,
): FileAgentTimelineStore {
  return new FileAgentTimelineStore(path.join(config.paseoHome, "native-timeline-journal"), {
    logger,
    ...(dependencies.timelineStoreStep ? { onStep: dependencies.timelineStoreStep } : {}),
  });
}

/**
 * Finishes interrupted retention moves, then finishes each pending delete whose registry record is
 * already gone. A pending delete whose record remains stays pending: its history reads from the
 * retained copy until the user deletes the agent again.
 */
async function finishTimelineRetention(
  store: FileAgentTimelineStore,
  agentStorage: AgentStorage,
  logger: Logger,
): Promise<void> {
  try {
    const recovered = await store.recoverInterruptedRetention();
    if (recovered.length > 0)
      logger.info({ count: recovered.length }, "Finished interrupted timeline retention");
    for (const agentId of await store.listPendingDeletes()) {
      if (await agentStorage.get(agentId)) continue;
      await store.commitRetention(agentId);
      logger.info({ agentId }, "Finished a delete whose history was already retained");
    }
  } catch (error) {
    logger.error({ err: error }, "Failed to finish interrupted timeline retention");
  }
}

function resolveBuiltinPluginLoader(dependencies: PaseoDaemonDependencies): BuiltinPluginLoader {
  return dependencies.builtinPlugins ?? new BuiltinPluginLoader();
}

function createBootstrapManagedProcessRegistry(
  config: Pick<PaseoDaemonConfig, "paseoHome" | "managedProcesses">,
  logger: Logger,
): ManagedProcessRegistry {
  if (config.managedProcesses) {
    return config.managedProcesses;
  }

  return createManagedProcessRegistry({
    paseoHome: config.paseoHome,
    processTable: createSystemManagedProcessTable(),
    terminateProcess: terminateWithTreeKill,
    logger,
  });
}

async function reconcileManagedProcessLedger(
  managedProcesses: ManagedProcessRegistry,
  logger: Logger,
): Promise<void> {
  const reapResult = await managedProcesses.reapStale();
  if (reapResult.checked > 0 || reapResult.errors.length > 0) {
    logger.info(reapResult, "Managed helper process ledger reconciled");
  }
}

function mountWebUi(app: express.Application, config: PaseoDaemonConfig, logger: Logger): void {
  app.use(
    createWebUiMiddleware({
      enabled: config.webUi?.enabled ?? false,
      distDir: config.webUi?.distDir ?? null,
      label: getHostName(),
      logger,
    }),
  );
}

function resolveExpressTrustProxySetting(config: PaseoDaemonConfig): true | string[] {
  return config.trustedProxies ?? ["loopback"];
}

function initialRelayConfig(config: ResolvedDaemonSettings): MutableDaemonConfig["relay"] {
  return {
    enabled: config.relayEnabled ?? true,
<<<<<<< HEAD
    requireProtectedSecurity: config.relayRequireProtectedSecurity ?? false,
    endpoint: config.relayEndpoint ?? DEFAULT_RELAY_ENDPOINT,
    useTls: config.relayUseTls ?? true,
    endpointMutable:
      config.relayEnabledMutable !== false &&
      process.env.PASEO_RELAY_ENDPOINT === undefined &&
      process.env.PASEO_RELAY_USE_TLS === undefined,
  };
}

function initialNotificationMode(
  config: ResolvedDaemonSettings,
): MutableDaemonConfig["notificationMode"] {
  return config.notificationMode ?? "primes";
}

function initialNudgeConfig(
  config: ResolvedDaemonSettings,
): Pick<
  MutableDaemonConfig,
  | "ledgerDispatchEnabled"
  | "projectDispatch"
  | "idleLeadNudge"
  | "idleLeadNudgeSkipOwners"
  | "idleLeadNudgeMinIntervalMinutes"
> {
  return {
    ledgerDispatchEnabled: config.ledgerDispatchEnabled ?? false,
    projectDispatch: config.projectDispatch,
    idleLeadNudge: config.idleLeadNudge,
    idleLeadNudgeSkipOwners: config.idleLeadNudgeSkipOwners ?? [],
    idleLeadNudgeMinIntervalMinutes: config.idleLeadNudgeMinIntervalMinutes ?? 60,
  };
}

function initialMcpConfig(config: ResolvedDaemonSettings): MutableDaemonConfig["mcp"] {
  return {
    enabled: config.mcpEnabled ?? true,
    injectIntoAgents: config.mcpInjectIntoAgents ?? true,
    injectLabels: config.mcpInjectLabels ?? {},
=======
    requireProtectedSecurity: config.relayRequireProtectedSecurity ?? true,
  };
}

function createInitialMetadataGenerationConfig(
  config: ResolvedDaemonSettings,
): MutableDaemonConfig["metadataGeneration"] {
  const instructions = config.metadataGeneration?.instructions?.trim();
  return {
    providers: config.metadataGeneration?.providers ?? [],
    ...(instructions ? { instructions } : {}),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  };
}

function resolveReloadEnv(config: PaseoDaemonConfig): NodeJS.ProcessEnv {
  return config.configReload?.env ?? process.env;
}

function isListenOverridden(config: PaseoDaemonConfig): boolean {
  return config.configReload?.overrideControlledPaths.includes("daemon.listen") === true;
}

function createInitialMutableDaemonConfig(config: ResolvedDaemonSettings): MutableDaemonConfig {
  const providers = config.providerOverrides ?? {};
  const tools = resolveDaemonToolsFromConfigOptions({
    tools: config.tools,
    mcpEnabled: config.mcpEnabled,
    mcpInjectIntoAgents: config.mcpInjectIntoAgents,
    browserToolsEnabled: config.browserToolsEnabled,
  });

  const initialConfig: MutableDaemonConfig = {
<<<<<<< HEAD
    relay: initialRelayConfig(config),
    mcp: initialMcpConfig(config),
=======
    relay: createInitialRelayConfig(config),
    tools: {
      enabled: tools.enabled,
      groups: { ...tools.groups },
    },
    // COMPAT(legacyToolsConfig): added in v0.18.2, keep legacy fields synced for older clients.
    mcp: {
      enabled: config.mcpEnabled ?? true,
      injectIntoAgents: tools.enabled,
    },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    ...(config.hostnames !== undefined ? { hostnames: config.hostnames } : {}),
    cors: { allowedOrigins: config.corsAllowedOrigins },
    trustedProxies: config.trustedProxies ?? ["loopback"],
    git: config.git ?? resolveGitProcessPolicy({ env: process.env }),
    app: { baseUrl: config.appBaseUrl ?? "" },
    ...(config.providerCatalogRefreshTimeoutMs !== undefined
      ? { catalogRefreshTimeoutMs: config.providerCatalogRefreshTimeoutMs }
      : {}),
    usage: { enabled: config.usageEnabled !== false },
    // COMPAT(legacyToolsConfig): added in v0.18.2, keep legacy field synced for older clients.
    browserTools: { enabled: tools.groups.browser },
    providers,
    metadataGeneration: createInitialMetadataGenerationConfig(config),
    autoArchiveAfterMerge: config.autoArchiveAfterMerge ?? false,
    explainDailyLimit: config.explainDailyLimit,
    notificationMode: initialNotificationMode(config),
    enableTerminalAgentHooks: config.enableTerminalAgentHooks ?? false,
<<<<<<< HEAD
    reportUpOnTurnEnd: config.reportUpOnTurnEnd,
    nativeFinishNotices: Boolean(config.nativeFinishNotices),
    ...initialNudgeConfig(config),
    reviveOnRestart: config.reviveOnRestart !== false,
    autoResumeOnLimit: config.autoResumeOnLimit ?? true,
    // FU-657 row 12: the upstream idle runtime release stays off unless agents.idleRuntimeCleanup is true.
    idleRuntimeCleanup: config.idleRuntimeCleanup === true,
    // FU-657 row 4: upstream restart recovery stays off unless agents.resumeOnStartup is true.
=======
    idleRuntimeCleanup: config.idleRuntimeCleanup !== false,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    resumeOnStartup: config.resumeOnStartup === true,
    resumePrompt: config.resumePrompt ?? "Resume working.",
    appendSystemPrompt: config.appendSystemPrompt ?? "",
    pluginsEnabled: config.pluginsEnabled ?? false,
    plugins: config.plugins ?? {},
    skills: { selection: config.skillSelection },
  };

  if (config.terminalProfiles !== undefined) {
    initialConfig.terminalProfiles = config.terminalProfiles;
  }

  if (config.agentProfiles !== undefined) {
    initialConfig.agentProfiles = config.agentProfiles;
  }

  return initialConfig;
}

// oxlint-disable-next-line complexity -- FULCRA: upstream body plus the named core patch seams; split on the next upstream merge.
export async function createPaseoDaemon(
  config: PaseoDaemonConfig,
  rootLogger: Logger,
  dependencies: PaseoDaemonDependencies = {},
): Promise<PaseoDaemon> {
<<<<<<< HEAD
  configureGitProcessPolicy(
    config.git ?? resolveGitProcessPolicy({ env: process.env }),
    rootLogger,
  );
  const logger = rootLogger.child({ module: "bootstrap" });
  await initializeWindowsPrivateFiles(logger).catch(() => {
    logger.warn("Windows durable file commits are unavailable.");
  });
  const stopSyncIoMeter = startSyncIoMeter((sites) =>
    logger.info({ sites }, "Synchronous disk calls on the main thread in the last minute"),
  );
  const obsoleteTimelineDirectory = path.join(config.paseoHome, "agent-timelines");
  await rm(obsoleteTimelineDirectory, { recursive: true, force: true }).catch((error) => {
    logger.warn(
      { err: error, path: obsoleteTimelineDirectory },
      "Failed to remove obsolete agent timeline data",
    );
=======
  applyWindowsNoDefaultCurrentDirectoryInExePath(process.env);
  const logger = rootLogger.child({ module: "bootstrap" });
  // Start the tiny Linux process-launcher helper before loading SQLite, registries,
  // or workspaces while daemon RSS is small so the one-time helper fork() stays cheap.
  const releaseProcessLauncher = await acquireDaemonProcessLauncher({
    socketBaseDir: path.join(config.paseoHome, "run"),
    logger: rootLogger.child({ module: "process-launcher" }),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  });
  let database: DaemonDatabase | null = null;
  let timeline: AgentTimeline | null = null;
  try {
    // Start hardware detection at the beginning of bootstrap so it overlaps with disk/registry init
    // and does not hold up the listener when probes are slow.
    const hostMachineKindReady = primeHostMachineKind();
    configureGitProcessPolicy(config.git ?? resolveGitProcessPolicy({ env: process.env }));
    for (const warning of config.deprecatedConfigWarnings ?? []) {
      logger.warn(warning);
    }
    const obsoleteTimelineDirectory = path.join(config.paseoHome, "agent-timelines");
    await rm(obsoleteTimelineDirectory, { recursive: true, force: true }).catch((error) => {
      logger.warn(
        { err: error, path: obsoleteTimelineDirectory },
        "Failed to remove obsolete agent timeline data",
      );
    });
    await mkdir(config.paseoHome, { recursive: true });
    database = openDaemonDatabase({
      path: path.join(config.paseoHome, "paseo.db"),
      modules: [timelineSchema, agentMessageQueueSchema, agentSubscriptionsSchema, mcpServerSchema],
      logger: rootLogger.child({ module: "database" }),
    });
    timeline = createStoredAgentTimeline(database);
    const agentMessageQueueStore = createSqliteAgentMessageQueueStore(database);
    return await assemblePaseoDaemon({
      config,
      logger,
      dependencies,
      hostMachineKindReady,
      database,
      timeline,
      agentMessageQueueStore,
      releaseProcessLauncher,
    });
  } catch (error) {
    try {
      if (timeline) {
        await timeline.close();
      }
      database?.close();
    } finally {
      await releaseProcessLauncher().catch(() => undefined);
    }
    throw error;
  }
}

/** What `createPaseoDaemon` opens before assembling the daemon around it. */
interface PaseoDaemonAssembly {
  config: PaseoDaemonConfig;
  logger: Logger;
  dependencies: PaseoDaemonDependencies;
  hostMachineKindReady: Promise<HostMachineKind | null>;
  database: DaemonDatabase;
  timeline: AgentTimeline;
  agentMessageQueueStore: AgentMessageQueueStore;
  releaseProcessLauncher: () => Promise<void>;
}

async function assemblePaseoDaemon({
  config,
  logger,
  dependencies,
  hostMachineKindReady,
  database,
  timeline,
  agentMessageQueueStore,
  releaseProcessLauncher,
}: PaseoDaemonAssembly): Promise<PaseoDaemon> {
  const bootstrapStart = performance.now();
  const elapsed = () => `${(performance.now() - bootstrapStart).toFixed(0)}ms`;
  const daemonVersion = config.daemonVersion ?? resolveDaemonVersion(import.meta.url);
  const initialMutableConfig = createInitialMutableDaemonConfig(config);
  const speechService =
    dependencies.speechService ??
    createSpeechService({
      logger,
      openaiConfig: config.openai,
      speechConfig: config.speech,
    });
  logger.info({ elapsed: elapsed() }, "Speech service created");
  const daemonConfigStore = new DaemonConfigStore(config.paseoHome, initialMutableConfig, logger, {
    relayEnabledMutable: config.relayEnabledMutable ?? true,
    startupPersisted: config.configReload?.startupPersisted,
    speech: createSpeechSettingsOwner({
      paseoHome: config.paseoHome,
      env: resolveReloadEnv(config),
      speechService,
    }),
    reloadSource: {
      resolve: (persisted) => {
        const reloaded = resolveReloadableConfig(persisted, {
          env: resolveReloadEnv(config),
          cli: config.configReload?.cli,
          relayEnabledFallback: config.configReload?.relayEnabledFallback,
        });
        return {
          mutable: createInitialMutableDaemonConfig(reloaded),
          listen: config.configReload
            ? resolveListenAddress(resolveReloadEnv(config), config.configReload.cli, persisted)
            : persisted.daemon?.listen,
          overrideControlledPaths: reloaded.overrideControlledPaths,
        };
      },
    },
  });
  const orchestrationSkills = createOrchestrationSkills(daemonConfigStore, () =>
    resolveSkillTargets(config.skillsHome),
  );
  void orchestrationSkills.autoUpdate().catch((error) => {
    logger.error({ err: error }, "Failed to maintain orchestration skills at startup");
  });
  const browserToolsPolicy = new DaemonConfigBrowserToolsPolicy(daemonConfigStore);
  const browserToolsBroker = new BrowserToolsBroker({});
<<<<<<< HEAD
  const serverId = getOrCreateServerId(config.paseoHome, { logger });
  // Agents and terminals inherit this, so `daemon stop` and `daemon restart` can refuse to end their own daemon.
  process.env[DAEMON_SERVER_ID_ENV] = serverId;
  let wsServer: VoiceAssistantWebSocketServer | null = null;
  const hostIntegrations = createHostIntegrations({
    paseoHome: config.paseoHome,
    serverId,
    logger,
    oauthClientIds: config.oauthClientIds,
    backend: dependencies.credentialBackend,
    hostSignIn: dependencies.hostGithubSignIn,
    // Until the WebSocket server exists, a push fails and the outbox retries it.
    sendPush: (payload) =>
      wsServer
        ? wsServer.sendPushNotification(payload)
        : Promise.reject(new Error("Push is not ready yet")),
  });
  const agentStorage = new AgentStorage(config.agentStoragePath, logger);
  const trustedPlugins: TrustedPlugins = await initializeTrustedPlugins(
    agentStorage,
    config.bundledPluginsDirectory,
    config.paseoHome,
    {
      controllerPluginId: config.bundledControllerPluginId,
      // Lifecycle status and authenticated Retry remain available while the child is down.
      // ControllerChannel/supervisor still refuse operational dispatch until ready.
      enabled: () => controllerDistribution(trustedPlugins) !== undefined,
      validate: (command) => {
        const distribution = controllerDistribution(trustedPlugins);
        if (!distribution) throw Error("Command Centre distribution unavailable");
        return distribution.validate(command);
      },
      // D13: read-only management runs only what the distribution classifies as a read; none without a classifier.
      isRead: (command) => controllerDistribution(trustedPlugins)?.isRead?.(command) === true,
    },
  );
  const distribution = controllerDistribution(trustedPlugins);
  registerNativeRadiusScratch(trustedPlugins.management, distribution);
  // Every boot records itself before admitting input, with or without the controller distribution, so the
  // owned controller's per-boot chain cannot step over a boot that ran without it (W1 row 9).
  const previousBoot = recordDaemonBoot(config.paseoHome, trustedPlugins.boot);
  trustedPlugins.denyToAgents(daemonBootDenyRules(config.paseoHome));
  const pluginRuntime: PluginService = new PluginService(logger, daemonConfigStore, daemonVersion, {
    trustedBundles: trustedPlugins,
=======
  const tunnelManager = new TunnelManager({ logger });
  const pluginRuntime: PluginService = new PluginService(logger, daemonConfigStore, daemonVersion, {
    tunnelManager,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    usageAgents: {
      hasAgent: (id) => agentManager.getAgent(id) !== null,
      usageSession: (id) => agentManager.usageSession(id),
      providerEnvironments: () => providerSnapshotManager.listProviderEnvironments(),
      resolveLaunch: (provider) => providerSnapshotManager.resolveUsageLaunch(provider),
      isProviderActive: (provider, options) =>
        providerSnapshotManager.isProviderActiveForUsage(provider, options),
    },
    managedSources: new ManagedPluginSources(config.paseoHome, {
      registries: config.pluginRegistries,
      defaultUrl: config.pluginRegistryUrl,
    }),
    builtinPlugins: resolveBuiltinPluginLoader(dependencies),
    settingsDirectory: path.join(config.paseoHome, "plugin-settings"),
<<<<<<< HEAD
    hostCalls: (call) => handlePluginHostCall(hostIntegrations.services, call),
    hostCapabilities: {
      notify: hostIntegrations.services.notifications !== undefined,
      credentials: hostIntegrations.services.credentials !== undefined,
=======
    onRequiredPluginFailure: ({ pluginId, reason }) => {
      const message = `Required plugin "${pluginId}" stopped unexpectedly (${reason}). Stopping daemon to fail closed. Fix the plugin, or clear the required flag with "paseo plugin unrequire ${pluginId} --offline" or in config.json.`;
      logger.fatal({ pluginId, reason }, message);
      if (config.onLifecycleIntent) {
        config.onLifecycleIntent({
          type: "fatal",
          reason: message,
          keepTerminals: false,
        });
        return;
      }
      void stop({ keepTerminals: false }).catch((stopError) => {
        logger.error({ err: stopError }, "Failed to stop daemon after required plugin failure");
      });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    },
  });
  // A plugin-origin session lists only the connectors its loaded manifest declares.
  hostIntegrations.services.pluginCredentialGrants = (pluginId) =>
    pluginRuntime.catalog().find((plugin) => plugin.id === pluginId)?.requirements?.credentials ??
    [];

  const daemonKeyPair = await loadOrCreateDaemonKeyPair(config.paseoHome, logger);
  const managedProcesses = createBootstrapManagedProcessRegistry(config, logger);
  // Reconcile the helper-process ledger in the background so it never blocks the
  // daemon from coming up; terminating a live leftover can take a few seconds.
  // Best-effort, so a failure is logged here rather than crashing startup.
  void reconcileManagedProcessLedger(managedProcesses, logger).catch((error) => {
    logger.warn({ err: error }, "Failed to reconcile managed helper process ledger");
  });
  let relayRuntime: RelayRuntime | null = null;

  const downloadTokenTtlMs = config.downloadTokenTtlMs ?? 60000;

  const downloadTokenStore = new DownloadTokenStore({
    ttlMs: downloadTokenTtlMs,
  });

  // Per-agent capability tokens authenticating local agent processes to the
  // Agent MCP endpoint (/_internal/mcp/agents). Random 256-bit tokens kept strictly in
  // memory and revoked on close, archive, delete, or daemon shutdown.
  const agentMcpTokens = new AgentMcpTokenRegistry();

  const listenTarget = parseListenString(splitListen(config.listen)[0]);

  const app = express();
  app.set("trust proxy", resolveExpressTrustProxySetting(config));
  daemonConfigStore.onFieldChange("trustedProxies", (value) => {
    app.set("trust proxy", value ?? ["loopback"]);
  });
  let boundListenTarget: ListenTarget | null = null;
  let loopbackAgentEndpoint: LoopbackAgentEndpoint | null = null;
  let workspaceRegistry: FileBackedWorkspaceRegistry | null = null;
  const terminalManager = withTerminalCreateHook(
    await startWorkerTerminalManager({
      paseoHome: config.paseoHome,
      paseoVersion: daemonVersion,
      logger,
      getTerminalActivityUrl: () => loopbackAgentEndpoint?.getTerminalActivityUrl() ?? null,
      eagerLaunch: !dependencies.lazyTerminalWorker,
    }),
    pluginRuntime,
  );
  applyTerminalAgentHookSetting({ store: daemonConfigStore, logger });

  const scriptRuntimeStore = new WorkspaceScriptRuntimeStore();
  const workspaceFileObserver = new FileObserver();
  const projectConfigStore = new ProjectConfigStore({
    fileObserver: workspaceFileObserver,
    logger: logger.child({ module: "project-config" }),
  });
  const workspaceSetupRuntime = new WorkspaceSetupRuntime();
  const workspaceArchiveOperations = new WorkspaceArchiveOperations();
  let configuredHostnames = config.hostnames ?? config.allowedHosts;
  let appBaseUrl = config.appBaseUrl ?? "";
  daemonConfigStore.onFieldChange("hostnames", (value) => {
    configuredHostnames = value as HostnamesConfig | undefined;
  });
  daemonConfigStore.onFieldChange("app.baseUrl", (value) => {
    appBaseUrl = typeof value === "string" ? value : "";
  });
<<<<<<< HEAD
  let serviceProxyListenTarget: ListenTarget | null = null;
  const scriptHealthMonitor = new ScriptHealthMonitor({
    serviceProxy,
    onChange: createScriptStatusEmitter({
      sessions: () =>
        wsServer?.listSessions().map((session) => ({
          emit: (message) => session.emitServerMessage(message),
        })) ?? [],
      serviceProxy,
      runtimeStore: scriptRuntimeStore,
      daemonPort: () => (boundListenTarget?.type === "tcp" ? boundListenTarget.port : null),
      resolveWorkspaceDirectory: async (workspaceId) =>
        (await workspaceRegistry?.get(workspaceId))?.cwd ?? null,
      logger,
      serviceProxyPublicBaseUrl,
    }),
  });
  const handleBranchChange = createBranchChangeRouteHandler({
    serviceProxy,
    onRoutesChanged: (workspaceId) => {
      scriptHealthMonitor.invalidateWorkspace(workspaceId);
    },
=======
  let wsServer: VoiceAssistantWebSocketServer | null = null;
  let scriptHealthMonitor!: ScriptHealthMonitor;
  const emitScriptStatus = createScriptStatusEmitter({
    sessions: () =>
      wsServer?.listSessions().map((session) => ({
        emit: (message) => session.emitServerMessage(message),
      })) ?? [],
    runtimeStore: scriptRuntimeStore,
    projectConfigStore,
    tunnelManager,
    resolveWorkspaceDirectory: async (workspaceId) =>
      (await workspaceRegistry?.get(workspaceId))?.cwd ?? null,
    resolveHealth: (workspaceId, scriptName) =>
      scriptHealthMonitor.getHealthForScript(workspaceId, scriptName),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    logger,
  });
  scriptHealthMonitor = new ScriptHealthMonitor({
    runtimeStore: scriptRuntimeStore,
    onChange: emitScriptStatus,
  });
  const unsubscribeServiceTunnelStatus = tunnelManager.subscribe((event) => {
    if (event.type !== "exposure.changed") return;
    const parsed = parseServiceTunnelExposureId(event.exposure.id);
    if (parsed) {
      void emitScriptStatus(parsed.workspaceId);
    }
  });

  // Host allowlist / DNS rebinding protection (vite-like semantics).
  // Validate the accepted connection so extra TCP listeners also enforce the allowlist.
  app.use((req, res, next) => {
    if (req.socket.localPort !== undefined) {
      const hostHeader = typeof req.headers.host === "string" ? req.headers.host : undefined;
      if (!isHostnameAllowed(hostHeader, configuredHostnames)) {
        res.status(403).json({ error: "Invalid Host header" });
        return;
      }
    }
    next();
  });

  // MCP Server routes (/mcp with its /mcp/agents alias, OAuth discovery, /oauth/*): mounted after
  // the Host allowlist (DNS-rebinding check) and before global CORS, Web UI, and daemon bearer
  // auth, so browser requests carrying Origin to /mcp are refused with 403 and the MCP Server uses
  // its own auth independent of daemon credentials. Other paths fall through.
  let mcpServerRoutes: express.RequestHandler | null = null;
  app.use((req, res, next) => {
    if (!mcpServerRoutes) {
      next();
      return;
    }
    mcpServerRoutes(req, res, next);
  });

  // CORS - allow same-origin + configured origins
  const fixedAllowedOrigins = [
    // Packaged desktop renderers use the custom paseo:// protocol scheme.
    "paseo://app",
    // For TCP, add localhost variants
    ...(listenTarget.type === "tcp"
      ? [
          `http://${listenTarget.host}:${listenTarget.port}`,
          `http://localhost:${listenTarget.port}`,
          `http://127.0.0.1:${listenTarget.port}`,
        ]
      : []),
  ];
  const allowedOrigins = new Set([...config.corsAllowedOrigins, ...fixedAllowedOrigins]);
  daemonConfigStore.onFieldChange("cors.allowedOrigins", (value) => {
    allowedOrigins.clear();
    for (const origin of [...((value as string[] | undefined) ?? []), ...fixedAllowedOrigins]) {
      allowedOrigins.add(origin);
    }
  });

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && isDaemonOriginAllowed(origin, req.headers.host ?? null, allowedOrigins)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  const handleTerminalActivityRequest = createTerminalActivityRouteHandler(terminalManager);

  // Local, harmless, and token-gated; deliberately skips daemon auth.
  app.post(
    "/api/terminal-activity",
    createTerminalActivityJsonParser(),
    handleTerminalActivityRequest,
  );

  // Serve the bundled browser web UI when enabled. Mounted after host/CORS
  // handling, but before daemon bearer auth, so static app files load without
  // the daemon password while API/WebSocket calls remain protected.
  mountWebUi(app, config, logger);

<<<<<<< HEAD
  let hostLinks: HostLinks | null = null;
  mountHostLinkRoutes(app, () => hostLinks);
  let localCredential: string | null = null;
  const daemonAuth = { ...config.auth, localCredential: () => localCredential };
=======
  let ownerListener: OwnerListener | null = null;
  const passwordStore =
    config.auth?.passwordStore ??
    new DaemonPasswordStore({
      initialHash: config.auth?.password,
      managedByEnv: config.auth?.managedByEnv === true,
      persistHash: (hash) => daemonConfigStore.persistAuthPasswordHash(hash),
    });
  daemonConfigStore.attachPasswordOwner(passwordStore);
  const daemonAuth: DaemonAuthConfig = {
    getPasswordHash: () => passwordStore.getPasswordHash(),
    verifyPassword: (token) => passwordStore.verify(token),

    managedByEnv: passwordStore.getStatus().managedByEnv,
    passwordStore,
  };
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  app.use(
    createRequireBearerMiddleware(daemonAuth, (context) => {
      logger.warn(context, "Rejected HTTP request with invalid daemon password");
    }),
  );

  app.use(express.json());

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.get("/api/status", (_req, res) => {
    const machineKind = getCachedHostMachineKind();
    const passwordStatus = passwordStore.getStatus();
    res.json({
      status: "server_info",
      serverId,
      hostname: getHostName(),
      version: daemonVersion,
      ...(machineKind ? { machineKind } : {}),
      listen: formatListenTarget(boundListenTarget ?? listenTarget),
      passwordConfigured: passwordStatus.configured,
      passwordManagedByEnv: passwordStatus.managedByEnv,
    });
  });

  const handleFileDownload = async (req: express.Request, res: express.Response): Promise<void> => {
    const token =
      typeof req.query.token === "string" && req.query.token.trim().length > 0
        ? req.query.token.trim()
        : null;

    if (!token) {
      res.status(400).json({ error: "Missing download token" });
      return;
    }

    const entry = downloadTokenStore.consumeToken(token);
    if (!entry) {
      res.status(403).json({ error: "Invalid or expired token" });
      return;
    }

    let fileHandle: Awaited<ReturnType<typeof open>> | null = null;
    try {
      fileHandle = await open(entry.absolutePath, DOWNLOAD_OPEN_FLAGS);
      const fileStats = await fileHandle.stat();
      if (res.destroyed) {
        return;
      }
      if (!fileStats.isFile()) {
        res.status(404).json({ error: "File not found" });
        return;
      }

      res.setHeader("Content-Type", entry.mimeType);
      res.setHeader("Content-Disposition", formatAttachmentContentDisposition(entry.fileName));
      res.setHeader("Content-Length", fileStats.size.toString());

      const stream = fileHandle.createReadStream();
      fileHandle = null;
      res.once("close", () => stream.destroy());
      stream.on("error", (err) => {
        logger.error({ err }, "Failed to stream download");
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to read file" });
        } else {
          res.end();
        }
      });
      stream.pipe(res);
    } catch (err) {
      logger.error({ err }, "Failed to download file");
      if (!res.headersSent) {
        res.status(404).json({ error: "File not found" });
      }
    } finally {
      await fileHandle?.close().catch(() => undefined);
    }
  };

  app.get("/api/files/download", (req, res) => {
    void handleFileDownload(req, res);
  });

  const httpServer = createHTTPServer(app);
  const listeners = createDaemonListeners({
    http: httpServer,
    listen: config.listen,
    overridden: isListenOverridden(config),
    getMain: () => boundListenTarget,
    getTailscaleNetwork: dependencies.getTailscaleNetwork,
  });
  daemonConfigStore.attachListeners(listeners);

  const projectRegistry = new FileBackedProjectRegistry(
    path.join(config.paseoHome, "projects", "projects.json"),
    logger,
  );
  const projectIconStore = new ProjectIconStore({
    paseoHome: config.paseoHome,
    worktreesRoot: config.worktreesRoot,
  });
  const workspaceRegistryFile = workspaceRegistryFiles(config.paseoHome);
  workspaceRegistry = new FileBackedWorkspaceRegistry(workspaceRegistryFile.filePath, logger, {
    legacyFilePath: workspaceRegistryFile.legacyFilePath,
  });
  const workspaceLabelService = createWorkspaceLabelService({
    paseoHome: config.paseoHome,
    workspaceRegistry,
  });
  const github = createGitHubService();
  const forgeResolver = createForgeResolver({
    createService: (forge) => (forge === "github" ? github : createForgeService(forge)),
  });
  const workspaceGitService = new WorkspaceGitServiceImpl({
    logger,
    paseoHome: config.paseoHome,
    worktreesRoot: config.worktreesRoot,
    backgroundFetch: config.gitBackgroundFetch,
    deps: {
      forgeResolver,
    },
  });
  const workspaceRuntimeStore = createWorkspaceRuntimeStore();
  connectWorkspaceGitToRuntimeStore(workspaceGitService, workspaceRuntimeStore);
  workspaceRegistry.subscribeToMutations(async (mutation) => {
    if (mutation.kind === "remove" && mutation.workspace) {
      const cwd = path.resolve(mutation.workspace.cwd);
      const workspaces = await workspaceRegistry.listActive();
      const hasActiveWorkspace = workspaces.some(
        (workspace) => !workspace.archivedAt && path.resolve(workspace.cwd) === cwd,
      );
      if (!hasActiveWorkspace) workspaceRuntimeStore.remove(cwd);
    }
    if (mutation.kind === "archive" && mutation.workspace) {
      pluginRuntime.emit("workspace.archive.after", {
        workspace: describeHookWorkspace(mutation.workspace),
      });
    }
  });
  const workspaceProvisioning = createWorkspaceProvisioningService({
    paseoHome: config.paseoHome,
    unarchiveWorkspaceAgents: (request) =>
      unarchiveWorkspaceAgents({
        ...request,
        agentStorage,
        unarchiveAgent: (id) => unarchiveAgentState(agentStorage, agentManager, id),
        sessionLogger: logger,
      }),
    lifecycle: pluginRuntime,
    serverId,
    projectRegistry,
    workspaceRegistry,
    workspaceGitService,
    isDirectory: async (target) => (await stat(target).catch(() => null))?.isDirectory() ?? false,
    logger,
  });
  const agentProviderRuntime = await createAgentProviderRuntime({
    paseoHome: config.paseoHome,
    logger,
    snapshotManager: {
      refreshTimeoutMs: config.providerCatalogRefreshTimeoutMs,
      runtimeSettings: config.agentProviderSettings,
      providerOverrides: config.providerOverrides,
      workspaceGitService,
      managedProcesses,
      isDev: config.isDev === true,
      extraClients: config.agentClients,
      backgroundRefresh: { intervalMs: PROVIDER_BACKGROUND_REFRESH_INTERVAL_MS },
    },
  });
  const providerSnapshotManager = agentProviderRuntime.snapshotManager;
  daemonConfigStore.onFieldChange("catalogRefreshTimeoutMs", (value) => {
    providerSnapshotManager.setRefreshTimeoutMs(typeof value === "number" ? value : undefined);
  });
  daemonConfigStore.onFieldChange("git.maxProcessesPerSecond", () => {
    const git = daemonConfigStore.get().git;
    if (git) configureGitProcessPolicy(git, logger);
  });
  daemonConfigStore.onFieldChange("git.maxProcessConcurrency", () => {
    const git = daemonConfigStore.get().git;
    if (git) configureGitProcessPolicy(git, logger);
  });
  const hasActiveVoiceTools = (agentId: string): boolean =>
    wsServer?.resolveVoiceCallerContext(agentId)?.enableVoiceTools === true;
  const initialAgentManagerState = providerSnapshotManager.getAgentManagerProviderState();
  const durableTimelineStore = createTimelineStore(config, dependencies, logger);
  // A retention interrupted by a crash is finished before any agent reads its history.
  await finishTimelineRetention(durableTimelineStore, agentStorage, logger);
  const agentManager = new AgentManager({
    sessionResourceMode: () => resourceCleanupMode(process.env.FULCRA_SESSION_RESOURCE_CLEANUP),
    sessionResourcesFile: path.join(config.paseoHome, "runtime", "session-resources.json"),
    costOutboxFile: path.join(config.paseoHome, "usage", "pending-costs.json"),
    archiveServerId: serverId,
    workAcceptance: new WorkAcceptanceStore({
      file: path.join(config.paseoHome, "work-acceptance", "assignments.json"),
      resolveCandidate: liveCandidateId,
    }),
    reportRegistryFile: path.join(config.paseoHome, "agent-requests", "report-authority.json"),
    reportGrantDirectory: getNativeReportGrantDirectory(distribution),
    durableTimelineStore,
    timelineRetention: config.timelineRetention,
    pluginLifecycle: pluginRuntime,
<<<<<<< HEAD
    startAdmission: createAgentStartMemoryGuard({
      settings: () => ({
        ...DEFAULT_MEMORY_GUARD_SETTINGS,
        ...config.memoryGuard,
        // PASEO_MEMORY_WARN_ALLOW_AVAILABLE_GB wins over daemon.memoryGuard.warnAllowAvailableGB.
        ...(parseWarnAllowAvailableGB(process.env.PASEO_MEMORY_WARN_ALLOW_AVAILABLE_GB) !==
        undefined
          ? {
              warnAllowAvailableGB: parseWarnAllowAvailableGB(
                process.env.PASEO_MEMORY_WARN_ALLOW_AVAILABLE_GB,
              ),
            }
          : {}),
        // PASEO_MEMORY_GUARD=off turns the guard off. The test setup uses it: a test must not depend on the memory of
        // the machine that runs it.
        ...(process.env.PASEO_MEMORY_GUARD === "off" ? { enabled: false } : {}),
      }),
      logger,
    }),
    trustedPlugins,
    mcpRefreshAdmission: (agent) => trustedPlugins.mcpRefresh(agent),
    pluginAgentTools: pluginRuntime,
=======
    pluginSessions: pluginRuntime,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    clients: initialAgentManagerState.clients,
    providerDefinitions: initialAgentManagerState.providerDefinitions,
    registry: agentStorage,
    timeline,
    appendSystemPrompt: config.appendSystemPrompt,
    onWorkspaceStateMayHaveChanged: ({ cwd }) => {
      workspaceGitService.onWorkspaceStateMayHaveChanged(cwd);
    },
    mcpTokenRegistry: agentMcpTokens,
    hasActiveVoiceTools,
    resolvePaseoToolPolicy: (provider) =>
      resolvePaseoToolPolicy(provider, daemonConfigStore.get().providers),
    resolveWorkspaceProjectResourceApproval: async (workspaceId, cwd) => {
      const workspace = await workspaceRegistry.get(workspaceId);
      return (
        workspace !== null &&
        workspace.archivedAt === null &&
        workspace.untrustedSource === undefined &&
        createRealpathAwarePathMatcher(workspace.cwd)(cwd)
      );
    },
    logger,
  });
<<<<<<< HEAD
  // FU-349: a close interrupted by a restart finishes once its worker is archived. Nothing else is accepted by a restart.
  void agentManager.workAcceptance
    ?.recover((id) => Boolean(agentStorage.getCached(id)?.archivedAt))
    .catch((error) => logger.warn({ err: error }, "Work acceptance recovery failed"));
  daemonConfigStore.setDispatchOwnerAdmission(() => agentManager.assertDispatchOwner());
  // Display-only background-job sample for providers without a task protocol (MULTIHOST-DESIGN §6).
  agentManager.startBackgroundWorkSampling();
=======
  const runningAgentCwdById = new Map<string, string>();
  const unsubscribeRunningAgentInvalidation = agentManager.subscribe((event) => {
    if (event.type === "agent_removed") {
      const previousCwd = runningAgentCwdById.get(event.agentId);
      runningAgentCwdById.delete(event.agentId);
      if (previousCwd) {
        workspaceGitService.markUnwatchedStateStale(previousCwd);
      }
      return;
    }
    if (event.type !== "agent_state" || event.agent.internal) {
      return;
    }
    const previousCwd = runningAgentCwdById.get(event.agent.id);
    if (event.agent.lifecycle === "running") {
      runningAgentCwdById.set(event.agent.id, event.agent.cwd);
      return;
    }
    if (previousCwd) {
      runningAgentCwdById.delete(event.agent.id);
      workspaceGitService.markUnwatchedStateStale(previousCwd);
    }
  });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  const syncPluginProviders = () => {
    agentManager.updateProviderRegistry(
      providerSnapshotManager.replacePluginProviders(pluginRuntime.getProviderRegistrations()),
    );
  };
  const unsubscribePluginProviders =
    pluginRuntime.subscribeProviderRegistrations(syncPluginProviders);
  const unsubscribeObservedUsage = agentManager.onUsageObserved((agentId, observation) =>
    pluginRuntime.observeUsage(agentId, observation),
  );

  const detachAgentStoragePersistence = attachAgentStoragePersistence(
    logger,
    agentManager,
    agentStorage,
  );
  await agentStorage.initialize();
  const upstreamRestartRecovery = () =>
    upstreamRestartRecoveryEnabled({
      resumeOnStartup: daemonConfigStore.get().resumeOnStartup,
      reviveOnRestart: config.reviveOnRestart !== false,
    });
  if (daemonConfigStore.get().resumeOnStartup === true && !upstreamRestartRecovery())
    logger.warn(
      "agents.resumeOnStartup is ignored while daemon.reviveOnRestart is on: revive-on-restart owns restarts",
    );
  const restartRecovery = createRestartRecovery({
    storage: agentStorage,
    settings: () => ({
<<<<<<< HEAD
      enabled: upstreamRestartRecovery(),
=======
      enabled: daemonConfigStore.get().resumeOnStartup === true,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      prompt: daemonConfigStore.get().resumePrompt ?? "Resume working.",
    }),
    eligible: async (record) =>
      !record.workspaceId || !(await workspaceRegistry?.get(record.workspaceId))?.archivedAt,
    dispatch: (agentId, prompt) => {
      if (!wsServer) throw new Error("Daemon is not accepting agent messages");
      return sendPromptToAgent({
        agentMessages: wsServer.agentMessages,
        agentId,
        prompt,
        agentManager,
        agentStorage,
        logger,
        unarchive: false,
        resumesTurn: true,
      });
    },
    report: (agentId, err) => logger.error({ agentId, err }, "Agent restart recovery failed"),
  });
  // FU-657 row 4: Fulcra recovery (revive-on-restart, limit-resume, the controller) owns restarts. The upstream pass
  // rewrites running records to closed and reads every archived record, so it runs only when the owner opts in and
  // revive-on-restart is off (upstreamRestartRecoveryEnabled).
  if (upstreamRestartRecovery()) await restartRecovery.prepareStartup();
  logger.info({ elapsed: elapsed() }, "Agent storage initialized");
  await bootstrapWorkspaceRegistries({
    serverId,
    paseoHome: config.paseoHome,
    agentStorage,
    projectRegistry,
    workspaceRegistry,
    workspaceGitService,
    logger,
  });
  await workspaceLabelService.initialize();
  logger.info({ elapsed: elapsed() }, "Workspace registries bootstrapped");
  const teardownArchivedWorkspaceRuntime = (workspaceId: string): void => {
    void closeWorkspaceServiceTunnels(tunnelManager, workspaceId);
    scriptRuntimeStore.removeForWorkspace(workspaceId);
    releaseWorkspaceServicePortPlan(workspaceId);
  };
  const workspaceReconciliation = new WorkspaceReconciliationService({
    serverId,
    paseoHome: config.paseoHome,
    projectRegistry,
    workspaceRegistry,
    logger,
    workspaceGitService,
    onProjectUpdate: (update) => wsServer?.publishProjectUpdate(update),
    onWorkspaceArchived: teardownArchivedWorkspaceRuntime,
    onWorkspacesChanged: async (workspaceIds) => {
      await fanOutReconciledWorkspaceUpdates({
        sessions: wsServer?.listSessions() ?? [],
        workspaceIds,
        logger,
      });
    },
  });
  await workspaceReconciliation.start();
  void workspaceReconciliation.reconcileNow().catch((error) => {
    logger.warn({ err: error }, "Initial workspace reconciliation failed");
  });
  const checkoutDiffManager = new CheckoutDiffManager({
    logger,
    paseoHome: config.paseoHome,
    workspaceGitService,
    workspaceRuntimeStore,
  });
  const archiveWorkspaceRecordExternal = async (
    workspaceId: string,
    context?: WorkspaceArchiveContext,
    archivedAt?: string,
  ) => {
    const existingWorkspace = await archivePersistedWorkspaceRecord({
      workspaceId,
      workspaceRegistry,
      context,
      archivedAt,
    });
    if (!existingWorkspace || existingWorkspace.archivedAt) return;
    teardownArchivedWorkspaceRuntime(workspaceId);
  };
  // external path→workspace adapter, not ownership: archive-by-path requests that
  // arrive with a worktree path and no workspaceId (old clients / CLI).
  const findWorkspaceIdForCwdExternal = async (cwd: string): Promise<string | null> => {
    // Explicit archive administration must prefer an archived exact match to an active ancestor.
    return resolveWorkspaceIdForPath(cwd, await workspaceRegistry.listAll());
  };
  const ensureWorkspaceForCreateExternal = async (
    cwd: string,
    firstAgentContext?: FirstAgentContext,
    context?: { background?: boolean; callerWorkspaceId?: string },
  ): Promise<string> => {
    const workspace = await workspaceProvisioning.createWorkspaceForDirectory(
      cwd,
      resolveFirstAgentPromptTitle(firstAgentContext),
      undefined,
      context,
    );
    if (firstAgentContext) {
      workspaceAutoName.scheduleForDirectory({
        workspaceId: workspace.workspaceId,
        cwd: workspace.cwd,
        firstAgentContext,
      });
    }
    return workspace.workspaceId;
  };
  const listActiveWorkspacesExternal = async (): Promise<ActiveWorkspaceRef[]> => {
    const workspaces = await workspaceRegistry.listActive();
    return workspaces
      .filter((workspace) => !workspace.archivedAt)
      .map((workspace) => ({
        workspaceId: workspace.workspaceId,
        cwd: workspace.cwd,
        kind: workspace.kind,
        worktreeRoot: workspace.worktreeRoot,
        isPaseoOwnedWorktree: workspace.isPaseoOwnedWorktree,
        isPaseoOwnedDirectory: workspace.isPaseoOwnedDirectory,
        mainRepoRoot: workspace.mainRepoRoot,
        worktreeManagerPluginId: workspace.worktreeManagerPluginId,
        untrustedSource: workspace.untrustedSource,
      }));
  };
  const markWorkspaceArchiving = (workspaceIds: Iterable<string>, archivingAt: string) =>
    workspaceArchiveOperations.markArchiving(workspaceIds, archivingAt);
  const clearWorkspaceArchiving = (workspaceIds: Iterable<string>) =>
    workspaceArchiveOperations.clearArchiving(workspaceIds);
  const emitWorkspaceUpdatesExternal = async (workspaceIds: Iterable<string>) => {
    await wsServer?.publishWorkspaceUpdates(workspaceIds);
  };
  const ensureWorkspaceForCreateAndBroadcastExternal = async (
    cwd: string,
    firstAgentContext?: FirstAgentContext,
    context?: { background?: boolean; callerWorkspaceId?: string },
  ): Promise<string> => {
    const workspaceId = await ensureWorkspaceForCreateExternal(cwd, firstAgentContext, context);
    await emitWorkspaceUpdatesExternal([workspaceId]);
    return workspaceId;
  };
  const emitWorkspaceUpdateForCwdExternal = async (cwd: string) => {
    const workspaceIds = workspaceIdsOnCheckout(await workspaceRegistry.listActive(), cwd);
    await emitWorkspaceUpdatesExternal(workspaceIds);
  };
  const emitExternalSessionMessage = (message: SessionOutboundMessage) => {
    wsServer?.broadcast(wrapSessionMessage(message));
  };
  const workspaceAutoName = new WorkspaceAutoName({
    agentManager,
    workspaceRegistry,
    workspaceGitService,
    projectConfigStore,
    providerSnapshotManager,
    readDaemonConfig: () => ({ metadataGeneration: daemonConfigStore.get().metadataGeneration }),
    gitMutation: createGitMutationService({
      workspaceGitService,
      logger,
    }),
    emitWorkspaceUpdateForCwd: emitWorkspaceUpdateForCwdExternal,
    emitWorkspaceUpdateForWorkspaceId: async (workspaceId) => {
      await emitWorkspaceUpdatesExternal([workspaceId]);
    },
    logger,
  });

  // Every daemon and session archive caller builds its WorkspaceArchive here, so plugin
  // `workspace.archive.before` checks apply to the app, CLI, MCP, schedules and auto-archive alike.
  const pluginWorkspaceArchiveCheck = createPluginWorkspaceArchiveCheck({
    plugins: pluginRuntime,
    getWorkspace: (workspaceIdToCheck) => workspaceRegistry.get(workspaceIdToCheck),
  });
  const workspaceArchiveFactory: WorkspaceArchiveFactory = (archiveDeps) =>
    createWorkspaceArchive(archiveDeps, { extraChecks: [pluginWorkspaceArchiveCheck] });
  const buildDaemonWorkspaceArchiveDependencies = (
    overrides: Partial<ArchiveDependencies> = {},
  ): ArchiveDependencies => ({
    lifecycle: pluginRuntime,
    paseoHome: config.paseoHome,
    paseoWorktreesBaseRoot: config.worktreesRoot,
    worktreeManagers: pluginRuntime,
    workspaceArchiveOperations,
    github,
    workspaceGitService,
    projectConfigStore,
    agentManager,
    agentStorage,
    findWorkspaceIdForCwd: findWorkspaceIdForCwdExternal,
    listActiveWorkspaces: listActiveWorkspacesExternal,
    getWorkspace: (workspaceIdToGet) => workspaceRegistry.get(workspaceIdToGet),
    archiveWorkspaceRecord: (workspaceIdToArchive, archivedAt) =>
      archiveWorkspaceRecordExternal(workspaceIdToArchive, undefined, archivedAt),
    emitWorkspaceUpdatesForWorkspaceIds: emitWorkspaceUpdatesExternal,
    markWorkspaceArchiving,
    clearWorkspaceArchiving,
    killTerminalsForWorkspace: (workspaceIdToKill) =>
      killTerminalsForWorkspace(
        { terminalManager, sessionLogger: overrides.sessionLogger ?? logger },
        workspaceIdToKill,
      ),
    stopWorkspaceSetup: (workspaceIdToStop) => workspaceSetupRuntime.stop(workspaceIdToStop),
    assertWorkspaceAutomationAllowed: (guardedWorkspaceId) =>
      assertWorkspaceAutomationAllowedForWorkspace(workspaceRegistry, guardedWorkspaceId),
    isCheckoutUntrusted: (checkoutPath) => isCheckoutUntrusted(workspaceRegistry, checkoutPath),
    sessionLogger: logger,
    ...overrides,
  });
  const createDaemonWorkspaceArchive = (
    overrides?: Partial<ArchiveDependencies>,
  ): WorkspaceArchive =>
    workspaceArchiveFactory(buildDaemonWorkspaceArchiveDependencies(overrides));

  setupAutoArchiveOnMerge({
    lifecycle: pluginRuntime,
    paseoHome: config.paseoHome,
    paseoWorktreesBaseRoot: config.worktreesRoot,
    worktreeManagers: pluginRuntime,
    workspaceArchiveOperations,
    daemonConfigStore,
    workspaceGitService,
    projectConfigStore,
    github,
    agentManager,
    agentStorage,
    terminalManager,
    logger,
    findWorkspaceIdForCwd: findWorkspaceIdForCwdExternal,
    getWorkspace: (workspaceId) => workspaceRegistry.get(workspaceId),
    assertWorkspaceAutomationAllowed: (guardedWorkspaceId) =>
      assertWorkspaceAutomationAllowedForWorkspace(workspaceRegistry, guardedWorkspaceId),
    isCheckoutUntrusted: (checkoutPath) => isCheckoutUntrusted(workspaceRegistry, checkoutPath),
    listActiveWorkspaces: listActiveWorkspacesExternal,
    getAutoArchivedChangeRequestUrl: async (workspaceId) =>
      (await workspaceRegistry.get(workspaceId))?.autoArchivedChangeRequestUrl ?? null,
    archiveWorkspaceRecord: archiveWorkspaceRecordExternal,
    markWorkspaceArchiving,
    clearWorkspaceArchiving,
    emitWorkspaceUpdatesForWorkspaceIds: emitWorkspaceUpdatesExternal,
    createWorkspaceArchive: createDaemonWorkspaceArchive,
  });

  const createPaseoWorktreeForTools = async (
    input: Parameters<typeof createPaseoWorktreeWorkflow>[1],
  ) => {
    return createPaseoWorktreeWorkflow(
      {
        lifecycle: pluginRuntime,
        paseoHome: config.paseoHome,
        worktreesRoot: config.worktreesRoot,
        createPaseoWorktree: async (workflowInput) => {
          return createRegisteredPaseoWorktree(workflowInput, {
            lifecycle: pluginRuntime,
            worktreeManagers: pluginRuntime,
            github,
            workspaceGitService,
            workspaceProvisioning,
          });
        },
        warmWorkspaceGitData: async (workspace) => {
          await Promise.all(
            wsServer
              ?.listSessions()
              .map((session) => session.warmWorkspaceGitDataForWorkspace(workspace)) ?? [],
          );
        },
        autoNameWorkspaceBranchForFirstAgent: (autoNameInput) =>
          workspaceAutoName.scheduleForWorktree(autoNameInput),
        emitWorkspaceUpdateForWorkspaceId: async (workspaceId) => {
          await emitWorkspaceUpdatesExternal([workspaceId]);
        },
        cacheWorkspaceSetupSnapshot: () => {},
        startWorkspaceSetup: (workspaceId, operation) =>
          workspaceSetupRuntime.start(workspaceId, operation),
        assertWorkspaceAutomationAllowed: (guardedWorkspaceId) =>
          assertWorkspaceAutomationAllowedForWorkspace(workspaceRegistry, guardedWorkspaceId),
        emit: emitExternalSessionMessage,
        sessionLogger: logger,
        terminalManager,
        scriptRuntimeStore,
        projectConfigStore,
        getDaemonTcpPort: () => (boundListenTarget?.type === "tcp" ? boundListenTarget.port : null),
        getDaemonTcpHost: () => (boundListenTarget?.type === "tcp" ? boundListenTarget.host : null),
        onScriptsChanged: null,
      },
      input,
    );
  };

  const createAgentCommandDependencies: CreateAgentCommandDependencies = {
    agentManager,
    agentStorage,
    logger,
    paseoHome: config.paseoHome,
    worktreesRoot: config.worktreesRoot,
    terminalManager,
    providerSnapshotManager,
    createPaseoWorktree: createPaseoWorktreeForTools,
    ensureWorkspaceForCreate: ensureWorkspaceForCreateAndBroadcastExternal,
  };
  const createAgent = (input: Parameters<typeof createAgentCommand>[1]) =>
    createAgentCommand(createAgentCommandDependencies, input);
<<<<<<< HEAD
  const hostLinkRuntime = await createHostLinkRuntime({
    home: config.paseoHome,
    serverId,
    protected: () => Boolean(config.auth?.password),
    agentManager,
    agentStorage,
    logger,
    workspace: ensureWorkspaceForCreateAndBroadcastExternal,
  });
  hostLinks = hostLinkRuntime.service;
  const archiveWorkspaceByIdExternal = (workspaceId: string, requestId: string) =>
    archiveByScope(
      {
        paseoHome: config.paseoHome,
        paseoWorktreesBaseRoot: config.worktreesRoot,
        github,
        workspaceGitService,
        agentManager,
        agentStorage,
        findWorkspaceIdForCwd: findWorkspaceIdForCwdExternal,
        listActiveWorkspaces: listActiveWorkspacesExternal,
        getWorkspace: (workspaceIdToGet) => workspaceRegistry.get(workspaceIdToGet),
        archiveWorkspaceRecord: archiveWorkspaceRecordExternal,
        emitWorkspaceUpdatesForWorkspaceIds: emitWorkspaceUpdatesExternal,
        markWorkspaceArchiving: markWorkspaceArchivingExternal,
        clearWorkspaceArchiving: clearWorkspaceArchivingExternal,
        killTerminalsForWorkspace: (workspaceIdToKill) =>
          killTerminalsForWorkspace({ terminalManager, sessionLogger: logger }, workspaceIdToKill),
        stopWorkspaceSetup: (workspaceIdToStop) => workspaceSetupRuntime.stop(workspaceIdToStop),
        assertWorkspaceAutomationAllowed: (guardedWorkspaceId) =>
          assertWorkspaceAutomationAllowedForWorkspace(workspaceRegistry, guardedWorkspaceId),
        sessionLogger: logger,
      },
      { scope: { kind: "workspace", workspaceId }, requestId },
    );
=======
  const archiveWorkspaceByIdExternal = async (
    workspaceId: string,
    requestId: string,
    options?: { actorAgentId?: string },
  ) => {
    const result = await createDaemonWorkspaceArchive().archive({
      scope: { kind: "workspace", workspaceId },
      ...(options?.actorAgentId ? { actorAgentId: options.actorAgentId } : {}),
      requestId,
    });
    if (result.status === "blocked") {
      throw new Error(formatArchiveWarningsSummary(result.warnings));
    }
    return result;
  };
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  const hubAgentLifecycle = new CreateAgentLifecycleDispatch({
    paseoHome: config.paseoHome,
    worktreesRoot: config.worktreesRoot,
    agentManager,
    workspaceArchive: createDaemonWorkspaceArchive(),
    createPaseoWorktreeWorkflow: createPaseoWorktreeForTools,
    archiveAgentForClose: (agentId) =>
      archiveAgentCommand({ agentManager, agentStorage, logger }, agentId),
    emit: emitExternalSessionMessage,
    emitAgentRemove: async () => undefined,
    logger,
  });
  const hubRelationships = new HubRelationshipController({
    paseoHome: config.paseoHome,
    hostname: getHostName(),
    serverId,
    daemonKeyFingerprint: daemonKeyFingerprint(daemonKeyPair.publicKeyB64),
    logger,
    remote: dependencies.hubRelationshipRemote ?? new DirectHubRelationshipRemote(),
    clock: dependencies.hubRelationshipClock,
    retryPolicy: dependencies.hubRelationshipRetryPolicy,
    createDaemonId: dependencies.createHubDaemonId,
    attachSocket: async (socket, options) => {
      if (!wsServer) throw new Error("WebSocket server is not running");
      await wsServer.attachExternalSocket(
        socket,
        { transport: "hub", hubDaemonId: options.daemonId },
        {
          principalId: options.principalId,
          permissions: options.permissions,
          authMethod: "hub",
          hubExecutionAgents: options.agents,
        },
        options.sessionProtocol === "legacy"
          ? {
              type: "hello",
              clientId: `hub:${options.daemonId}`,
              clientType: "hub",
              protocolVersion: 1,
            }
          : undefined,
      );
    },
    updateAttachedPermissions: (principalId, permissions) => {
      if (!wsServer) throw new Error("WebSocket server is not running");
      wsServer.updatePrincipalPermissions(principalId, permissions);
    },
    createExecutionAgents: (daemonId) =>
      new DaemonExecutions({
        daemonId,
        agentManager,
        agentStorage,
        createAgent,
        interruptAgent: (agentId) =>
          cancelAgentRunCommand({ agentManager, agentStorage, logger }, agentId),
        archiveWorkspace: archiveWorkspaceByIdExternal,
        cleanupFailedCreate: (input) =>
          hubAgentLifecycle.cleanupCreatedWorktreeAfterFailedAgentCreate(input),
      }),
  });

  const createScheduleLocalWorkspaceExternal = async (input: {
    cwd: string;
    firstAgentContext: FirstAgentContext;
  }) => {
    const workspace = await workspaceProvisioning.createWorkspaceForDirectory(
      input.cwd,
      resolveFirstAgentPromptTitle(input.firstAgentContext),
      undefined,
      { inheritWorktreeProject: true },
    );
    workspaceAutoName.scheduleForDirectory({
      workspaceId: workspace.workspaceId,
      cwd: workspace.cwd,
      firstAgentContext: input.firstAgentContext,
    });
    await emitWorkspaceUpdatesExternal([workspace.workspaceId]);
    return workspace;
  };
  const createSchedulePaseoWorktreeExternal = async (input: {
    cwd: string;
    firstAgentContext: FirstAgentContext;
  }) => {
    const result = await createPaseoWorktreeForTools({
      cwd: input.cwd,
      firstAgentContext: input.firstAgentContext,
    });
    await emitWorkspaceUpdatesExternal([result.workspace.workspaceId]);
    return result;
  };
  const archiveScheduleWorkspaceExternal = async (workspaceId: string) => {
    const result = await createDaemonWorkspaceArchive().archive({
      scope: { kind: "workspace", workspaceId },
      requestId: "schedule-run-finish",
    });
    if (result.status === "blocked") {
      logger.warn(
        { workspaceId, warnings: result.warnings },
        "Scheduled run workspace stayed active because archive checks returned warnings",
      );
    }
  };
  const scheduleService = new ScheduleService({
    paseoHome: config.paseoHome,
    logger,
    agentManager,
    agentStorage,
    createAgent,
    createDirectoryWorkspace: createScheduleLocalWorkspaceExternal,
    createPaseoWorktreeWorkspace: createSchedulePaseoWorktreeExternal,
    archiveWorkspace: archiveScheduleWorkspaceExternal,
  });
  // Only occurrences before recovery count as downtime. Later slots wait for plugin startup.
  await scheduleService.recover();

  const changeRequestWatches = createChangeRequestWatches({
    router: createChangeRequestRouter({ forgeResolver }),
    backgroundWork: agentManager,
    paseoHome: config.paseoHome,
    logger,
    isActive: async (agentId) => {
      const record = await agentStorage.get(agentId);
      return record ? !record.archivedAt : Boolean(agentManager.getAgent(agentId));
    },
    messages: () => {
      if (!wsServer) throw new Error("Daemon is not accepting agent messages");
      return wsServer.agentMessages;
    },
    receipts: () => {
      if (!wsServer) throw new Error("Daemon is not accepting agent messages");
      return wsServer.messageReceipts;
    },
  });
<<<<<<< HEAD
  logger.info({ elapsed: elapsed() }, "Schedule service initialized");
  // Insights (blocked time, usage-limit stops): listens to agent events and appends to a small log; never acts.
  await startInsightsRecorder({
    paseoHome: config.paseoHome,
    subscribe: (listener) => agentManager.subscribe(listener),
    onError: (error) => logger.warn({ err: error }, "Insights recorder could not start"),
  });
  // Resumes sessions that stopped on a usage limit once it resets (durable queue; Settings toggle).
  const limitResume = startLimitResume({
    hooks: pluginRuntime,
    paseoHome: config.paseoHome,
    agentManager,
    agentStorage,
    daemonConfigStore,
    logger,
  });
  // FULCRA(orchestration): one held-send queue per target for this daemon (held-sends.ts).
  const heldSends = heldSendsFor(agentManager, logger);
  const queuedAgentMessages = queuedAgentMessagesFor({
    agentManager,
    agentStorage,
    logger,
    deferStart: true,
  });
  // FU-362: an idle session stops its provider process after this many minutes; a held or queued message wakes it.
  agentManager.configureIdleSleep({
    minutes: () => config.idleSleepMinutes ?? 20,
    // config.ts sets the default provider list; a config built without it sleeps nothing.
    providers: () => config.idleSleepProviders ?? [],
    deliveryPending: (agentId) =>
      heldSends.pending(agentId) > 0 || queuedAgentMessages.pending(agentId) > 0,
  });
  // FU-462: closed and finished-and-idle sessions that nobody needs are archived, one at a time (auto-archive-idle.ts).
  const stopAutoArchiveIdle = startAutoArchiveIdle({
    logger,
    loadedRecords: () => agentStorage.listLoadedSync(),
    lifecycleOf: (id) => agentManager.getAgent(id)?.lifecycle ?? null,
    lastMessageOf: (id) => {
      const timeline = agentManager.getTimeline(id);
      return timeline.findLast((item) => item.type === "assistant_message")?.text ?? null;
    },
    readOpenLedgerRows: () => readOpenLedgerRows(defaultLedgerDir(), true),
    closedAfterHours: () => config.autoArchiveClosedAfterHours ?? 24,
    scheduledAgentIds: async () =>
      new Set(
        (await scheduleService.list()).flatMap((schedule) =>
          schedule.target.type === "agent" && schedule.status === "active"
            ? [schedule.target.agentId]
            : [],
        ),
      ),
    protectedIds: () =>
      new Set([
        ...hostLinkRuntime.service.pendingNoticeWorkers().map((worker) => worker.agentId),
        ...hostLinkRuntime.service.remoteWorkerSenders(),
      ]),
    archive: async ({ id, lastUserMessageAt }) => {
      const agent = agentManager.getAgent(id);
      if (
        agentManager.hasInFlightRun(id) ||
        (agent && agent.pendingPermissions.size > 0) ||
        (await agentManager.hasLiveBackgroundWork(id))
      )
        return "skipped";
      try {
        await agentManager.archiveAgent(id, undefined, { ifQuiet: { lastUserMessageAt } });
        return "archived";
      } catch (error) {
        if (error instanceof ArchiveNotQuietError) return "skipped";
        throw error;
      }
    },
  });
  // FULCRA(orchestration): a worker's finished turn reaches its lead as one notice (report-up.ts).
  const stopReportUp = startReportUp({
    createAgent,
    ensureRoutingWorkspace: (cwd) => ensureWorkspaceForCreateAndBroadcastExternal(cwd),
    hooks: pluginRuntime,
    paseoHome: config.paseoHome,
    agentManager,
    agentStorage,
    daemonConfigStore,
    localServerId: serverId,
    logger,
    remoteNotice: (id, text, kind) => hostLinkRuntime.service.remoteNotice(id, text, kind),
  });
  // Automations ("when X, do Y") drive the Schedule service above; see automations/automation-service.ts.
  const automationService = await startHostAutomations({
    paseoHome: config.paseoHome,
    schedules: scheduleService,
    projects: projectRegistry,
    workspaces: workspaceRegistry,
    agents: agentStorage,
    subscribe: (listener) => agentManager.subscribe(listener),
    templates: () => daemonConfigStore.get().agentProfiles,
    runGh: (args, options) => runGitHubCli(args, options),
    onError: (error) => logger.warn({ err: error }, "Automations: an automation step failed"),
  });
  logger.info({ elapsed: elapsed() }, "Loading persisted agent registry");
  const persistedRecords = await agentStorage.listLoaded();
  logger.info(
    { elapsed: elapsed() },
    `Agent registry loaded (${persistedRecords.length} record${persistedRecords.length === 1 ? "" : "s"}, ${agentStorage.bootstrapRecordsSkipped} archived left on disk); agents will initialize on demand`,
  );
  // Orca R3a. Nothing runs a stored `running` turn after a restart, so it is normalised to idle with a durable
  // interruption marker before any client reads it. No agent is loaded, resumed or prompted here.
  const interruptionBootId = randomUUID();
  const interrupted = await agentStorage.normalizeInterruptedTurns(
    { detectedAt: new Date().toISOString(), bootId: interruptionBootId },
    (agentId) => agentManager.getAgent(agentId) !== null,
  );
  // FULCRA: sessions whose turn was cut off by the previous daemon's stop (restart or crash) are queued once for a
  // later, staggered resume. Only those with a recorded binding that still matches when loaded are resumed
  // (limit-resume/service.ts).
  void limitResume
    .enqueueInterrupted(interruptionBootId)
    .catch((err) => logger.warn({ err }, "Could not queue interrupted sessions for auto-resume"));
  if (interrupted.length > 0) {
    logger.info(
      { agentIds: interrupted },
      `Marked ${interrupted.length} interrupted turn(s) idle at boot`,
    );
  }
  logger.info(
    "Voice mode configured for agent-scoped resume flow (no dedicated voice assistant provider)",
  );
  logger.info({ elapsed: elapsed() }, "Preparing voice and MCP runtime");
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4

  agentManager.setArchivedQueueBoundary({
    pendingIds: (agentId) => wsServer?.agentMessages.pendingMessageIds(agentId) ?? [],
    pendingSources: (agentId) => wsServer?.agentMessages.pendingMessageSources(agentId) ?? [],
    clearArchived: async (agentId, options) => {
      if (!wsServer) return { cleared: false, unclearedIds: [] };
      try {
        await wsServer.agentMessages.clearRecipient(agentId, "archived", options);
        return { cleared: true };
      } catch (err) {
        logger.warn({ err, agentId }, "Could not clear archived agent's queue");
        return {
          cleared: false,
          unclearedIds: wsServer.agentMessages.unclearedMessageIds(agentId),
        };
      }
    },
  });

  const agentSubscriptions = createAgentSubscriptions({
    store: createSqliteAgentSubscriptionStore(database),
    serverId,
    paseoHome: config.paseoHome,
    logger,
    messages: () => {
      if (!wsServer) throw new Error("Daemon is not accepting agent messages");
      return wsServer.agentMessages;
    },
    callerIsActive: async (agentId) => {
      const record = await agentStorage.get(agentId);
      return record ? !record.archivedAt : Boolean(agentManager.getAgent(agentId));
    },
    ...createSubscriptionObservation({
      agentManager,
      agentStorage,
      waitForResume: restartRecovery.waitForResume,
      serverId,
      logger,
      holdPermissionNotices: () => pluginRuntime.hasHook("agent.permission.before"),
      messages: () => {
        if (!wsServer) throw new Error("Daemon is not accepting agent messages");
        return wsServer.agentMessages;
      },
      hosts: () => {
        if (!wsServer) throw new Error("Daemon is not accepting host operations");
        return wsServer.toolHosts(OWNER_PERMISSIONS);
      },
    }),
  });

  agentManager.setAwaitedAgents(agentSubscriptions);
  agentManager.setAgentDetachedCallback(async (agentId) => {
    await agentSubscriptions
      .onAgentDetached(agentId)
      .catch((err) =>
        logger.warn({ err, agentId }, "Could not remove parent-bound subscriptions on detach"),
      );
  });

  agentManager.setAgentArchivedCallback(async (agentId, context) => {
    wsServer?.agentQueue.evict({ agentId });
    wsServer?.evictAgentNotificationState(agentId);
    await agentSubscriptions
      .onAgentClosed({
        agentId,
        reason: "archived",
        actorAgentId: context?.actorAgentId,
        title: context?.title,
        wasActive: context?.wasActive ?? false,
        hasQueuedMessageFrom: context?.hasQueuedMessageFrom,
      })
      .catch((err) =>
        logger.warn({ err, agentId }, "Could not update agent subscriptions on archive"),
      );
    await changeRequestWatches
      .archive(agentId)
      .catch((err) =>
        logger.warn({ err, agentId }, "Could not remove archived agent's change request watches"),
      );
    try {
      await scheduleService.completeForAgent(agentId);
    } catch (error) {
      logger.warn({ err: error, agentId }, "Failed to complete schedules for archived agent");
    }
  });
  logger.info({ elapsed: elapsed() }, "Schedule service recovered");
  logger.info({ elapsed: elapsed() }, "Loading persisted agent registry");
  // Startup loads persisted agent history once before restoring the registry.
  const persistedRecords = await agentStorage.listAll();
  logger.info(
    { elapsed: elapsed() },
    `Agent registry loaded (${persistedRecords.length} record${persistedRecords.length === 1 ? "" : "s"}); agents will initialize on demand`,
  );
  logger.info(
    "Voice mode configured for agent-scoped resume flow (no dedicated voice assistant provider)",
  );
  logger.info({ elapsed: elapsed() }, "Preparing voice and MCP runtime");

  /** A deleted agent's queue and subscriptions go with it, awaited before delete teardown releases its guard. */
  function connectAgentMessageLifecycle(
    agentMessages: AgentMessageDelivery,
    agentQueue: AgentQueueBackend,
    onAgentRemoved?: (agentId: string) => void,
  ): void {
    agentManager.setAgentRemovedCallback(async (agentId, context) => {
      await agentMessages
        .clearRecipient(
          agentId,
          "deleted",
          context?.title !== undefined ? { recipientTitle: context.title } : undefined,
        )
        .catch((err) => logger.warn({ err, agentId }, "Could not clear deleted agent's queue"));
      await agentSubscriptions
        .onAgentClosed({
          agentId,
          reason: "deleted",
          title: context?.title,
          wasActive: context?.wasActive ?? false,
          hasQueuedMessageFrom: context?.hasQueuedMessageFrom,
        })
        .catch((err) =>
          logger.warn({ err, agentId }, "Could not update agent subscriptions on delete"),
        );
      agentQueue.evict({ agentId });
      onAgentRemoved?.(agentId);
    });
    agentMessages.onWithdrawn(
      ({ recipientId, recipientTitle, id, reason, source, actorAgentId, alreadyAnnounced }) => {
        if (reason === "withdrawn" || alreadyAnnounced) return;
        return agentSubscriptions.onQueuedMessageDropped({
          recipientId,
          ...(recipientTitle !== undefined ? { title: recipientTitle } : {}),
          messageId: id,
          reason,
          source,
          actorAgentId,
        });
      },
    );
  }

  const idleRuntimeCleanup = createIdleRuntimeCleanup({
    enabled: daemonConfigStore.get().idleRuntimeCleanup === true,
    runtimes: () => agentManager.getRuntimeCleanupCandidates(),
    isProtected: (agentId) =>
      agentSubscriptions.hasPendingForCaller(agentId) ||
      (wsServer?.agentMessages.hasPending(agentId) ?? false),
    logger,
  });

  const unsubscribeIdleRuntimeCleanup = connectIdleRuntimeCleanupConfig(
    daemonConfigStore,
    idleRuntimeCleanup,
  );

  const createAgentToolHostDependencies = (
    runtime: PaseoToolRuntimeContext,
  ): PaseoToolHostDependencies => ({
    changeRequestWatches,
    agentSubscriptions: () => agentSubscriptions,
    agentMessages: () => {
      if (!wsServer) throw new Error("Daemon is not accepting agent messages");
      return wsServer.agentMessages;
    },
    serverId,
    hostLinks: hostLinkRuntime.service,
    hosts: () => {
      if (!wsServer) throw new Error("Daemon is not accepting host operations");
      return wsServer.toolHosts(OWNER_PERMISSIONS);
    },
    agentManager,
    agentStorage,
    terminalManager,
    getDaemonTcpPort: () => (boundListenTarget?.type === "tcp" ? boundListenTarget.port : null),
    scheduleService,
    providerSnapshotManager,
    daemonConfigStore,
    resolveTargetUsageReports: async (targets) => {
      if (daemonConfigStore.get().usage?.enabled === false) return targets.map(() => []);
      const scopes = targets.map((target) =>
        providerSnapshotManager.resolveTargetUsageScope(target).catch((err) => {
          logger.warn({ err, provider: target.provider }, "Failed to resolve target usage scope");
          return null;
        }),
      );
      return pluginRuntime.resolveTargetUsageReports(scopes, { maxWaitMs: 1500 });
    },
    github,
    workspaceGitService,
    projectConfigStore,
    worktreeManagers: pluginRuntime,
    workspaceArchiveOperations,
    createWorkspaceArchive: createDaemonWorkspaceArchive,
    assertWorkspaceAutomationAllowed: (guardedWorkspaceId) =>
      assertWorkspaceAutomationAllowedForWorkspace(workspaceRegistry, guardedWorkspaceId),
    isCheckoutUntrusted: (checkoutPath) => isCheckoutUntrusted(workspaceRegistry, checkoutPath),
    findWorkspaceIdForCwd: findWorkspaceIdForCwdExternal,
    listActiveWorkspaces: listActiveWorkspacesExternal,
    archiveWorkspaceRecord: (workspaceId, archivedAt) =>
      archiveWorkspaceRecordExternal(workspaceId, undefined, archivedAt),
    lifecycle: pluginRuntime,
    emitWorkspaceUpdatesForWorkspaceIds: emitWorkspaceUpdatesExternal,
    workspaceRegistry,
    projectRegistry,
    workspaceRuntimeStore,
    getArchivingAt: (workspaceId) => workspaceArchiveOperations.getArchivingAt(workspaceId),
    createDirectoryWorkspace: async (cwd, title, projectId, context) => {
      const workspace = await workspaceProvisioning.createWorkspaceForDirectory(
        cwd,
        title,
        projectId,
        context,
      );
      await emitWorkspaceUpdatesExternal([workspace.workspaceId]);
      return workspace;
    },
    createManagedDirectoryWorkspace: async (input) => {
      const workspace = await workspaceProvisioning.createWorkspaceForManagedDirectory(input);
      await emitWorkspaceUpdatesExternal([workspace.workspaceId]);
      return workspace;
    },
    workspaceScripts: createWorkspaceScriptsService({
      scriptRuntimeStore,
      terminalManager,
      tunnelManager,
      projectConfigStore,
      workspaceRegistry,
      workspaceRuntimeStore,
      getDaemonTcpHost: () => (boundListenTarget?.type === "tcp" ? boundListenTarget.host : null),
      resolveScriptHealth: (workspaceId, scriptName) =>
        scriptHealthMonitor.getHealthForScript(workspaceId, scriptName),
      logger,
      emit: (message) => wsServer?.broadcast(wrapSessionMessage(message)),
      publishStatusUpdate: (message) => wsServer?.publishScriptStatusUpdate(message),
      spawnWorkspaceScript,
      assertAutomationAllowed: (workspaceId) =>
        assertWorkspaceAutomationAllowedForWorkspace(workspaceRegistry, workspaceId),
      getGlobalServicePorts: () => daemonConfigStore.readServicePorts(),
      lifecycle: pluginRuntime,
    }),
    markWorkspaceArchiving,
    clearWorkspaceArchiving,
    ensureWorkspaceForCreate: createAgentCommandDependencies.ensureWorkspaceForCreate,
    createPaseoWorktree: createAgentCommandDependencies.createPaseoWorktree,
    toolsConfig: getCurrentToolsConfig(),
    browserToolsEnabled: browserToolsPolicy.isEnabled(),
    browserToolsBroker,
    paseoToolPolicy:
      runtime.paseoToolPolicy ??
      (runtime.callerAgentId ? agentManager.getPaseoToolPolicy(runtime.callerAgentId) : undefined),
    paseoHome: config.paseoHome,
    worktreesRoot: config.worktreesRoot,
    callerAgentId: runtime.callerAgentId,
    callerVerified: runtime.callerVerified ?? true,
    nativeReportOrigin: runtime.nativeReportOrigin,
    enableVoiceTools: runtime.enableVoiceTools,
    voiceOnly: runtime.voiceOnly,
    resolveSpeakHandler: (agentId) => wsServer?.resolveVoiceSpeakHandler(agentId) ?? null,
    resolveCallerContext: (agentId) => wsServer?.resolveVoiceCallerContext(agentId) ?? null,
    logger,
  });
  const createAgentToolCatalog = (runtime: PaseoToolRuntimeContext) =>
    createPaseoToolCatalog(createAgentToolHostDependencies(runtime));
  const getCurrentToolsConfig = () => resolveDaemonToolsFromMutableConfig(daemonConfigStore.get());
  const mcpServer = new PaseoMcpServer({
    database,
    config: {
      read: () => daemonConfigStore.readMcpServer(),
      update: (change) => daemonConfigStore.updateMcpServer(change),
    },
    getDaemonAddress: () =>
      boundListenTarget?.type === "tcp"
        ? { host: boundListenTarget.host, port: boundListenTarget.port }
        : null,
    tunnels: tunnelManager,
    createMcpServer: (permissions) =>
      createPaseoMcpServer(
        createPaseoToolCatalog({
          ...createAgentToolHostDependencies({}),
          toolsConfig: undefined,
          allowedPermissions: new Set(permissions),
          hosts: () => {
            if (!wsServer) throw new Error("Daemon is not accepting host operations");
            return wsServer.toolHosts(permissions);
          },
        }),
        { name: "paseo", version: daemonVersion },
      ),
    logger: logger.child({ module: "mcp-server" }),
  });
  mcpServerRoutes = mcpServer.routes;
  let mcpEnabled = config.mcpEnabled ?? true;
  const setAgentProviderToolsEnabled = (enabled: boolean) => {
    agentProviderRuntime.setPaseoToolCatalogFactory(
      enabled ? () => createPaseoAgentToolManifest(createAgentToolHostDependencies({})) : null,
    );
  };
  agentManager.setPaseoToolCatalogFactory(createAgentToolCatalog);
<<<<<<< HEAD
  agentManager.setPaseoToolsEnabled(config.mcpInjectIntoAgents !== false);
  agentManager.setMcpInjectLabels(config.mcpInjectLabels ?? {});
  setAgentProviderToolsEnabled(config.mcpEnabled !== false && config.mcpInjectIntoAgents !== false);
=======
  const initialTools = getCurrentToolsConfig();
  const initialInject = mcpEnabled && initialTools.enabled;
  agentManager.setPaseoToolsEnabled(initialInject);
  setAgentProviderToolsEnabled(initialInject);
>>>>>>> refs/remotes/upstream/tags/v0.22.4

  {
    const agentMcpRoute = "/_internal/mcp/agents";

<<<<<<< HEAD
    const createAgentMcpSession = async (
      callerAgentId?: string,
      nativeReportOrigin?: NativeReportOrigin,
      callerVerified = false,
    ) => {
=======
    // Stateless serving: createMcpHandler builds a fresh server per request and
    // serves both protocol eras — modern 2026-07-28 (per-request envelope) and
    // 2025-era clients through its stateless legacy fallback. No per-session
    // state is retained between requests, matching the previous
    // `sessionIdGenerator: undefined` transport.
    const createAgentMcpSession = async (
      callerAgentId?: string,
      options?: { voiceOnly?: boolean },
    ) => {
      if (callerAgentId && !options?.voiceOnly) {
        await agentManager.refreshPluginTools(callerAgentId);
      }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      const agentMcpServer = await createAgentMcpServer(
        createAgentToolHostDependencies({
          callerAgentId,
          callerVerified,
          nativeReportOrigin,
          paseoToolPolicy: callerAgentId
            ? agentManager.getPaseoToolPolicy(callerAgentId)
            : undefined,
          voiceOnly: options?.voiceOnly,
        }),
      );

      const handler = createMcpHandler(() => agentMcpServer, {
        legacy: "stateless",
        onerror: (err: Error) => {
          logger.error({ err }, "Agent MCP transport error");
        },
      });
      return { handler };
    };

    const parseQueryCallerAgentId = (raw: unknown): string | undefined => {
      if (typeof raw === "string") return raw;
      if (Array.isArray(raw)) {
        const strings = raw.filter((value): value is string => typeof value === "string");
        if (strings.length === 0) return undefined;
        return new Set(strings).size === 1 ? strings[0] : strings.join(",");
      }
      return undefined;
    };

    const runAgentMcpRequest = async (
      req: express.Request,
      res: express.Response,
    ): Promise<void> => {
      // Authenticate before inspecting endpoint enablement or voice state so
      // unauthenticated requests cannot probe daemon state or drop credentials
      // to become owner callers.
      const caller = await resolveAgentMcpCaller({
        authorizationHeader: req.header("authorization"),
        queryCallerAgentId: parseQueryCallerAgentId(req.query.callerAgentId),
        resolveAgentToken: (token) => agentMcpTokens.resolve(token),
        localIpc: isOwnerSocket(req.socket),
        passwordHash: passwordStore.getPasswordHash(),
        verifyPassword: (token) => passwordStore.verify(token),
      });
      if (caller.kind === "unauthorized") {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
<<<<<<< HEAD
      // This route is exempt from the global daemon-password middleware, so it
      // authenticates here using the injected capability token (or a valid
      // daemon password). Without this, a password-protected daemon would be
      // wide open on its agent control plane.
      const callerAgentIdRaw = req.query.callerAgentId;
      let callerAgentId: string | undefined;
      if (typeof callerAgentIdRaw === "string") {
        callerAgentId = callerAgentIdRaw;
      } else if (Array.isArray(callerAgentIdRaw) && typeof callerAgentIdRaw[0] === "string") {
        callerAgentId = callerAgentIdRaw[0];
      }
      // FU-349: the caller id in the URL is only a claim. It is verified when the request carries the token
      // derived for that exact agent id. A daemon-wide token or password proves no agent identity.
      const callerVerified = isAgentMcpToken(
        agentMcpAuthToken,
        callerAgentId,
        extractHttpBearerToken(req.header("authorization")),
      );
      if (
        !callerVerified &&
        !(await isAgentMcpRequestAuthorized({
          password: config.auth?.password,
          capabilityToken: agentMcpAuthToken,
          authorizationHeader: req.header("authorization"),
        }))
      ) {
=======
      if (caller.kind === "forbidden") {
        res.status(403).json({ error: caller.reason });
        return;
      }
      if (caller.kind === "throttled") {
        res.status(429).json({ error: "Too many authentication attempts" });
        return;
      }
      if (caller.kind === "agent" && !agentManager.isAgentMcpCallerActive(caller.agentId)) {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const callerAgentId = caller.kind === "agent" ? caller.agentId : caller.callerAgentId;
      const voiceActive = Boolean(callerAgentId && hasActiveVoiceTools(callerAgentId));
      const isActiveLoopbackVoiceRequest =
        voiceActive && isLoopbackRemoteAddress(req.socket.remoteAddress);
      if (!mcpEnabled && !isActiveLoopbackVoiceRequest) {
        res.status(404).json({ error: "Agent MCP endpoint disabled" });
        return;
      }
      if (config.mcpDebug) {
        logger.debug(
          {
            method: req.method,
            url: req.originalUrl,
            sessionId: req.header("mcp-session-id"),
            authorization: req.header("authorization") ? MCP_DEBUG_SECRET : undefined,
            body: describeMcpDebugPayload(req.body),
          },
          "Agent MCP request",
        );
      }
      try {
        // Stateless: GET (standalone SSE) and DELETE (session termination) have no
        // meaning without sessions. The MCP client tolerates 405 on the GET stream
        // and never issues a DELETE because it is never handed a session id.
        if (req.method !== "POST") {
          res.status(405).json({
            jsonrpc: "2.0",
            error: {
              code: -32000,
              message: "Method not allowed",
            },
            id: null,
          });
          return;
        }
<<<<<<< HEAD
        const nativeReportOrigin = agentManager.nativeReportMcpOrigin(
          callerAgentId,
          req.header("x-paseo-report-origin"),
        );
        const requests = Array.isArray(req.body) ? req.body : [req.body];
        if (nativeReportOrigin && requests.some((request) => request?.method === "tools/call")) {
          requireNativeReportOrigin(nativeReportOrigin);
          // SDK preparation/serialization may await. Fence inside the actual synchronous HTTP write, not before SDK send.
          const write = res.write.bind(res),
            end = res.end.bind(res);
          res.write = ((...args: Parameters<typeof res.write>) => {
            checkNativeReportOriginPublication(nativeReportOrigin);
            return write(...args);
          }) as typeof res.write;
          res.end = ((...args: Parameters<typeof res.end>) => {
            checkNativeReportOriginPublication(nativeReportOrigin);
            return end(...args);
          }) as typeof res.end;
        }
        // COMPAT(mcp-protocol-2026-07-28): added in v0.2.26, remove after 2027-01-19 when the SDK supports it.
        // Keep the negotiated SDK version while accepting this known client header.
        if (req.header("mcp-protocol-version") === "2026-07-28") {
          req.headers["mcp-protocol-version"] = LATEST_PROTOCOL_VERSION;
          // The Node transport builds Fetch headers from rawHeaders.
          for (let index = 0; index < req.rawHeaders.length; index += 2) {
            if (req.rawHeaders[index]!.toLowerCase() === "mcp-protocol-version")
              req.rawHeaders[index + 1] = LATEST_PROTOCOL_VERSION;
          }
        }
        const { server, transport } = await createAgentMcpSession(
          callerAgentId,
          nativeReportOrigin,
          callerVerified,
        );
        res.on("close", () => {
          void transport.close();
          void server.close();
        });

        await transport.handleRequest(
          req as unknown as IncomingMessage,
          res as unknown as ServerResponse,
          req.body,
        );
=======
        const policy = callerAgentId ? agentManager.getPaseoToolPolicy(callerAgentId) : undefined;
        const generalPaseoToolsEnabled =
          mcpEnabled && agentManager.isPaseoToolsEnabled() && isPaseoToolPolicyEnabled(policy);
        const voiceOnly = voiceActive && !generalPaseoToolsEnabled;
        const { handler } = await createAgentMcpSession(callerAgentId, { voiceOnly });
        try {
          // express.json() already consumed the stream, so hand the parsed body over.
          await toNodeHandler(handler)(
            req as unknown as IncomingMessage,
            res as unknown as ServerResponse,
            req.body,
          );
        } finally {
          await handler.close();
        }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      } catch (err) {
        logger.error({ err }, "Failed to handle Agent MCP request");
        if (!res.headersSent) {
          res.status(500).json({
            jsonrpc: "2.0",
            error: {
              code: -32603,
              message: "Internal MCP server error",
            },
            id: null,
          });
        }
      }
    };

    const handleAgentMcpRequest: express.RequestHandler = (req, res) => {
      void runAgentMcpRequest(req, res);
    };

    app.post(agentMcpRoute, handleAgentMcpRequest);
    app.get(agentMcpRoute, handleAgentMcpRequest);
    app.delete(agentMcpRoute, handleAgentMcpRequest);
    logger.info({ route: agentMcpRoute, enabled: mcpEnabled }, "Agent MCP route mounted");

    loopbackAgentEndpoint = createLoopbackAgentEndpoint({
      handleAgentMcpRequest,
      handleTerminalActivityRequest,
    });
  }

  logger.info({ elapsed: elapsed() }, "Bootstrap complete, ready to start listening");

  let liveRecorder: ReturnType<typeof startLiveRecorder> | undefined;
  const reviveCarry = new ReviveCarry();
  const start = async () => {
    let mainStarted = false;
    try {
      let machineKindTimeout: ReturnType<typeof setTimeout> | null = null;
      await Promise.race([
        hostMachineKindReady,
        new Promise<void>((resolve) => {
          machineKindTimeout = setTimeout(resolve, 150);
          machineKindTimeout.unref();
        }),
      ]).finally(() => {
        if (machineKindTimeout) clearTimeout(machineKindTimeout);
      });
      const startOwner = dependencies.startOwnerListener ?? startOwnerListener;
      const ownerIsSoleListener =
        listenTarget.type === "socket" && isUnixOwnerEndpoint(config.paseoHome, listenTarget.path);
      try {
        ownerListener = await startOwner(config.paseoHome, httpServer);
      } catch (error) {
        if (ownerIsSoleListener) {
          throw error;
        }
        logger.warn(
          { err: error },
          "Failed to start local owner IPC listener; continuing without local owner IPC",
        );
        ownerListener = null;
      }
      if (!ownerListener && ownerIsSoleListener) {
        throw new Error(
          "Local owner IPC listener is unavailable and no network listener is configured",
        );
      }

      const sharedEndpoint =
        listenTarget.type === "socket" &&
        ownerListener !== null &&
        path.resolve(listenTarget.path) === path.resolve(ownerListener.endpoint);
      if (listenTarget.type === "socket" && !sharedEndpoint) {
        await removeStaleUnixSocket(listenTarget.path);
      }
      // Start main HTTP server
      await new Promise<void>((resolve, reject) => {
        const onError = (err: Error) => {
          httpServer.off("listening", onListening);
          reject(err);
        };
        const onListening = () => {
          httpServer.off("error", onError);
          mainStarted = true;
          const logAndResolve = async () => {
            boundListenTarget = resolveBoundListenTarget(listenTarget, httpServer);
            if (!loopbackAgentEndpoint) {
              throw new Error("Loopback agent endpoint was not initialized");
            }
            const startedAgentEndpoint = await loopbackAgentEndpoint.start(boundListenTarget);
            if (startedAgentEndpoint.dedicated) {
              logger.info(
                {
                  host: startedAgentEndpoint.target.host,
                  port: startedAgentEndpoint.target.port,
                  elapsed: elapsed(),
                },
                `Internal loopback agent endpoint listening on http://${startedAgentEndpoint.target.host}:${startedAgentEndpoint.target.port}`,
              );
            }
            const mcpBaseUrl = loopbackAgentEndpoint.getMcpBaseUrl();
            agentManager.setMcpBaseUrl(mcpBaseUrl);
            const syncAgentToolsState = () => {
              const currentTools = getCurrentToolsConfig();
              const inject = mcpEnabled && currentTools.enabled;
              agentManager.setPaseoToolsEnabled(inject);
              setAgentProviderToolsEnabled(inject);
            };
            syncAgentToolsState();
            daemonConfigStore.onFieldChange("mcp.enabled", (value) => {
              mcpEnabled = value !== false;
              syncAgentToolsState();
            });
            daemonConfigStore.onFieldChange("tools", () => {
              syncAgentToolsState();
            });
            // COMPAT(legacyToolsConfig): added in v0.18.2, keep older config watchers in sync.
            daemonConfigStore.onFieldChange("mcp.injectIntoAgents", () => {
              syncAgentToolsState();
            });
            daemonConfigStore.onFieldChange("browserTools.enabled", () => {
              syncAgentToolsState();
            });
            daemonConfigStore.onFieldChange("mcp.injectLabels", () => {
              agentManager.setMcpInjectLabels(daemonConfigStore.get().mcp.injectLabels ?? {});
            });
            daemonConfigStore.onFieldChange("appendSystemPrompt", (value) => {
              agentManager.setAppendSystemPrompt(typeof value === "string" ? value : "");
            });
            const relayEnabled = config.relayEnabled ?? true;
            const relayEndpoint = config.relayEndpoint ?? DEFAULT_RELAY_ENDPOINT;
            const relayPublicEndpoint = config.relayPublicEndpoint ?? relayEndpoint;
            const relayUseTls = config.relayUseTls ?? true;
            const relayPublicUseTls = config.relayPublicUseTls ?? relayUseTls;
            if (boundListenTarget.type === "tcp") {
              logger.info(
                {
                  host: boundListenTarget.host,
                  port: boundListenTarget.port,
                  authRequired: !!config.auth?.password,
                  elapsed: elapsed(),
                },
                `Server listening on http://${boundListenTarget.host}:${boundListenTarget.port}`,
              );
            } else {
              logger.info(
                {
                  path: boundListenTarget.path,
                  authRequired: !!config.auth?.password,
                  elapsed: elapsed(),
                },
                `Server listening on ${boundListenTarget.path}`,
              );
            }
            if (config.auth?.password) {
              logger.info("Daemon password authentication enabled");
            }

            wsServer = new VoiceAssistantWebSocketServer(
              httpServer,
              logger,
              serverId,
              agentManager,
              agentStorage,
              downloadTokenStore,
              config.paseoHome,
              daemonConfigStore,
              mcpBaseUrl,
              {
                getAllowedOrigins: () => allowedOrigins,
                getHostnames: () => configuredHostnames,
                daemonStatusRpc: dependencies.serverFeatureOverrides?.daemonStatusRpc,
                relayConfig: dependencies.serverFeatureOverrides?.relayConfig,
                startPaused: true,
<<<<<<< HEAD
                receiptRetentionMs: config.receiptRetentionMs,
=======
                workspaceFileObserver,
                projectConfigStore,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
              },
              workspaceAutoName,
              workspaceRuntimeStore,
              daemonAuth,
              speechService,
              terminalManager,
              {
                finalTimeoutMs: config.dictationFinalTimeoutMs,
              },
              daemonVersion,
              (intent) => {
                try {
                  config.onLifecycleIntent?.(intent);
                } catch (error) {
                  logger.error({ err: error, intent }, "Failed to handle daemon lifecycle intent");
                }
              },
              projectRegistry,
              workspaceRegistry,
              scheduleService,
              checkoutDiffManager,
              scriptRuntimeStore,
              undefined,
              () => (boundListenTarget?.type === "tcp" ? boundListenTarget.port : null),
              () => (boundListenTarget?.type === "tcp" ? boundListenTarget.host : null),
              (workspaceId, scriptName) =>
                scriptHealthMonitor.getHealthForScript(workspaceId, scriptName),
              workspaceGitService,
              github,
              config.pushNotificationSender,
              providerSnapshotManager,
              {
                listen: formatListenTarget(boundListenTarget ?? listenTarget),
                getListenStatus: listeners.refreshStatus,
                isTailscaleEndpoint: listeners.isTailscaleEndpoint,
                setTailscaleEnabled: (enabled, localEndpoint, confirmed) =>
                  daemonConfigStore.setTailscaleEnabled(enabled, localEndpoint, confirmed),
                worktreesRoot: config.worktreesRoot,
                get appBaseUrl() {
                  return appBaseUrl;
                },
                desktopManaged: config.desktopManaged === true,
                getRelayConfig: () => ({
                  ...(relayRuntime?.getConfig() ?? {
                    enabled: daemonConfigStore.get().relay?.enabled ?? relayEnabled,
                    endpoint: relayEndpoint,
                    publicEndpoint: relayPublicEndpoint,
                    useTls: relayUseTls,
                    publicUseTls: relayPublicUseTls,
                  }),
                  requireProtectedSecurity:
                    daemonConfigStore.get().relay?.requireProtectedSecurity !== false,
                }),
              },
              browserToolsBroker,
              hubRelationships,
              workspaceSetupRuntime,
              pluginRuntime,
              orchestrationSkills,
              workspaceLabelService,
<<<<<<< HEAD
              hostIntegrations.services,
            );
            pluginRuntime.bindPaseoSessionHost(wsServer);
            await pluginRuntime.start();
            if (distribution && config.bundledPluginsDirectory) {
              await pluginRuntime.enableBundledPlugin(
                trustedPlugins.controllerPluginId,
                path.join(config.bundledPluginsDirectory, trustedPlugins.controllerPluginId),
              );
              distribution.start({
                automaticResumeEnabled: () => daemonConfigStore.get().autoResumeOnLimit !== false,
                nodeFlags: packagedInspectorFlags(),
                intercomRateSettingsFile: path.join(
                  config.paseoHome,
                  "agent-requests",
                  "report-authority.json.rates.json",
                ),
                boot: trustedPlugins.boot,
                previousBoot,
                consumeManagement: consumeManagementDispatch,
                createChannel(child, send, emit, issue) {
                  let service: ReturnType<typeof createControllerService> | undefined;
                  const channel = new ControllerChannel({
                    child,
                    issue,
                    send,
                    reports: (request) => agentManager.reportInboxRequest(request),
                    rpc: (frame) => {
                      if (!service) throw Error("Controller service not attached");
                      return service.then((value) => value.dispatch(frame));
                    },
                    revoke: () =>
                      trustedPlugins.revokeProvenance(trustedPlugins.controllerPluginId),
                    closeTransport: () => {
                      void service?.then(
                        (value) => value.close(),
                        () => {},
                      );
                    },
                  });
                  service = createControllerService(wsServer!, {
                    pluginId: trustedPlugins.controllerPluginId,
                    epoch: channel.epoch,
                    emit,
                    revoke: () => channel.close(),
                    log: (reason) => logger.warn({ reason }, "Controller service closed"),
                  });
                  void service.catch(() => channel.close());
                  return Object.assign(channel, {
                    serviceReady() {
                      void service?.then(
                        (value) => value.ready(),
                        () => channel.close(),
                      );
                    },
                  });
                },
              });
            }
            providerSnapshotManager.settlePluginProviders();
            void providerSnapshotManager.warmUpGlobalSnapshot();
=======
              workspaceArchiveOperations,
              config.pushNotifications,
              tunnelManager,
              agentMessageQueueStore,
              mcpServer,
              workspaceArchiveFactory,
              projectIconStore,
            );
            pluginRuntime.bindPaseoSessionHost(wsServer);
            await pluginRuntime.start();
            // Scheduled runs open agents, so dispatch waits until plugins have started.
            await scheduleService.start();
            providerSnapshotManager.settlePluginProviders();
            connectAgentMessageLifecycle(wsServer.agentMessages, wsServer.agentQueue, (agentId) =>
              wsServer?.evictAgentNotificationState(agentId),
            );
            // Queues are restored before anything can prompt an agent or observe it as finished.
            await wsServer.agentMessages.start({
              waitForResume: (agentId) =>
                restartRecovery.waitForResume(agentId, new AbortController().signal),
            });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
            restartRecovery.resumePending();
            // Restore PR watches before subscriptions evaluate whether targets have settled.
            await changeRequestWatches.start();
            await agentSubscriptions.start();
            await mcpServer.start().catch((error) => {
              logger.error({ err: error }, "MCP Server failed to start");
            });
            await listeners.apply(config.listen);
            wsServer.beginAcceptingConnections();
            const directDeviceLogin = {
              daemonKeyPair: daemonKeyPair.keyPair,
              deviceGate: new RelayDeviceGate(
                new OfferStore(config.paseoHome),
                new DeviceRegistry(config.paseoHome),
              ),
            };
            // L4: default follows relay.enabled (a host with the relay off pairs nobody and offers no device login).
            // PASEO_DIRECT_DEVICE_LOGIN overrides it.
            const applyDirectDeviceLogin = (relayOn: boolean) =>
              wsServer?.enableDirectDeviceLogin(
                (config.directDeviceLogin ?? relayOn) ? directDeviceLogin : null,
              );
            applyDirectDeviceLogin(relayEnabled);
            wsServer.setAdvertisedDirectRoutes(
              resolveAdvertisedDirectRoutes(config.directRoutesAdvertise, (message, dropped) =>
                logger.warn({ dropped }, message),
              ),
            );
            relayRuntime = createRelayRuntime({
              config: {
                enabled: relayEnabled,
                pairingOfferTtlSeconds: config.relayPairingOfferTtlSeconds,
                endpoint: relayEndpoint,
                publicEndpoint: relayPublicEndpoint,
                useTls: relayUseTls,
                publicUseTls: relayPublicUseTls,
              },
              logger,
<<<<<<< HEAD
              // FULCRA(relay): FU-657 keeps the Fulcra v3 relay channel. relay-transport.ts already ran the
              // E2EE handshake and the device gate, so the socket here is decrypted. The upstream protected
              // ingress (admitSecuredRelaySocket) would wait for a second handshake and time out.
              attachSocket: async (ws, metadata) => {
                if (!wsServer) throw new Error("WebSocket server is not ready");
                await wsServer.attachExternalSocket(ws, metadata);
              },
=======
              attachSocket: (ws, metadata) =>
                admitSecuredRelaySocket(
                  ws,
                  {
                    daemonKeyPair: daemonKeyPair.keyPair,
                    logger: relaySecurityLogger,
                    requireProtectedMode: () =>
                      daemonConfigStore.get().relay?.requireProtectedSecurity !== false,
                  },
                  async (secured) => {
                    if (!wsServer) throw new Error("WebSocket server is not ready");
                    await wsServer.attachExternalSocket(secured.socket, {
                      ...metadata,
                      transport: "relay",
                      securityMode: secured.securityMode,
                    });
                  },
                ),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
              serverId,
              daemonKeyPair: daemonKeyPair.keyPair,
              paseoHome: config.paseoHome,
            });
            daemonConfigStore.onFieldChange("relay.enabled", (value) => {
              applyDirectDeviceLogin(value === true);
              relayRuntime?.setEnabled(value === true);
            });
            daemonConfigStore.onFieldChange("relay.endpoint", (value) => {
              const next = value as { endpoint: string | null; useTls: boolean };
              void relayRuntime
                ?.setEndpoint(next.endpoint, next.useTls)
                .catch((error) => logger.error({ err: error }, "Relay endpoint change failed"));
            });
            await hubRelationships.start();
          };

          logAndResolve().then(resolve, reject);
        };
        if (sharedEndpoint) {
          onListening();
          return;
        }
        httpServer.once("error", onError);
        httpServer.once("listening", onListening);

        if (listenTarget.type === "tcp") {
          httpServer.listen(listenTarget.port, listenTarget.host);
        } else {
          httpServer.listen(listenTarget.path);
        }
      });

      // Start speech service after listening so synchronous Sherpa native
      // model loading doesn't block the server from accepting connections.
      speechService.start();
      scriptHealthMonitor.start();
      let queuedMessagesStart: Promise<void> | undefined;
      const startQueuedMessages = () => (queuedMessagesStart ??= queuedAgentMessages.start());
      // FULCRA(orchestration): sessions open before this restart read open again; cut-off turns continue; leads hear
      // which did not. Runs after listening, so providers, plugins and clients are ready (revive-on-restart.ts).
      void reviveAfterRestart(
        {
          agentManager,
          agentStorage,
          paseoHome: config.paseoHome,
          localServerId: serverId,
          logger,
          isEnabled: () => daemonConfigStore.get().reviveOnRestart !== false,
          carry: reviveCarry,
          onSessionsReady: () => {
            // The boot has read and removed the previous records: keep a crash-safe copy from now on.
            liveRecorder ??= startLiveRecorder({
              paseoHome: config.paseoHome,
              listAgents: async () =>
                reviveCarry.withUnloaded(await agentManager.listAgentsForRevive(), agentStorage),
              logger,
            });
            // The final recovery chain below owns error reporting.
            void startQueuedMessages().catch(() => undefined);
          },
        },
        { records: persistedRecords, crashInterrupted: interrupted },
      )
        .catch((err) => logger.warn({ err }, "Revive on restart failed"))
        // A storage failure before readiness keeps the previous recovery fallback.
        .then(startQueuedMessages)
        .then(() => stopReportUp.recover())
        .catch((err) => logger.warn({ err }, "Queued messages could not resume"))
        .then(() => hostLinkRuntime.start())
        .catch((err) => logger.warn({ err }, "Host-link messages could not resume"));
    } catch (error) {
      await scheduleService.stop().catch(() => undefined);
      agentMcpTokens.clear();
      await ownerListener?.close().catch(() => undefined);
      ownerListener = null;
      unsubscribePluginProviders();
<<<<<<< HEAD
      await distribution?.stop().catch(() => undefined);
      unsubscribePluginSessionChanges();
=======
      unsubscribeServiceTunnelStatus();
      await mcpServer.stop().catch(() => undefined);
      await tunnelManager.closeAll().catch(() => undefined);
      unsubscribeObservedUsage();
      unsubscribeRunningAgentInvalidation();
      runningAgentCwdById.clear();
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      await pluginRuntime.stopAllPlugins().catch(() => undefined);
      await agentProviderRuntime.shutdown().catch(() => undefined);
<<<<<<< HEAD
      trustedPlugins.close();
=======
      await listeners.stop();
      await loopbackAgentEndpoint?.stop().catch(() => undefined);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      if (mainStarted) {
        httpServer.closeAllConnections();
        await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      }
      await wsServer?.agentMessages.close().catch(() => undefined);
      projectConfigStore.dispose();
      workspaceFileObserver.dispose();
      try {
        await timeline.close();
        database.close();
      } finally {
        await releaseProcessLauncher().catch(() => undefined);
      }
      throw error;
    }
  };

  const stop = async (options?: { keepTerminals?: boolean }) => {
<<<<<<< HEAD
    const keepTerminals = options?.keepTerminals === true;
    let terminalShutdownError: unknown = null;
    // FU-362: first, before heldSends.close() and the queue close drop the messages that count as pending work.
    const backgroundIds = await backgroundIdsForStop({
      paseoHome: config.paseoHome,
      list: () => agentManager.listAgentsForRevive(),
      logger,
    });
    stopSyncIoMeter();
    limitResume.stop();
    stopReportUp();
    stopAutoArchiveIdle();
    hostLinkRuntime.close();
    heldSends.close();
    await queuedAgentMessages.close();
    await distribution?.stop();
    hostIntegrations.dispose();
    localCredential = null;
    await deleteLocalCredential(config.paseoHome);
    // Keep registrations stable until the provider sessions close; stop plugins below.
    unsubscribePluginProviders();
    unsubscribePluginSessionChanges();
    await hubRelationships.stop();
    workspaceReconciliation.dispose();
    scriptHealthMonitor.stop();
    unsubscribeIdleRuntimeCleanup();
    await idleRuntimeCleanup.close();
    // Freeze both ingress and registration before taking the agent closure snapshot.
    wsServer?.prepareForShutdown();
    await finishSubscriptions.close();
    await wsServer?.agentMessages.close();
    agentManager.prepareForShutdown();
    // FULCRA(orchestration): the next boot loads these sessions again (revive-on-restart.ts).
    await recordOpenSessions({
      paseoHome: config.paseoHome,
      agents: await reviveCarry.withUnloaded(agentManager.listAgents(), agentStorage),
      backgroundIds: new Set([...backgroundIds, ...reviveCarry.pendingBackgroundIds()]),
    }).catch((err) => logger.warn({ err }, "Could not record the open sessions for the next boot"));
    // The clean record is on disk: now remove the crash-safe copy. A crash between the two writes still leaves a
    // record, and boot prefers the clean one.
    await liveRecorder
      ?.stop()
      .catch((err) => logger.warn({ err }, "Could not stop the live record"));
    if (upstreamRestartRecovery()) await restartRecovery.captureRunningAgents();
    await withDetachedJobsPreserved(() =>
      trustedPlugins.shutdownClosure(() => closeAllAgents(logger, agentManager, agentStorage)),
    );
    await withTimeout({
      promise: pluginRuntime.drainEvents(),
      timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
      label: "drain plugin lifecycle events",
    }).catch((error) => logger.warn({ err: error }, "Plugin lifecycle events did not finish"));
    await agentManager.flushForShutdown().catch(() => undefined);
    detachAgentStoragePersistence();
    await agentStorage.flush().catch(() => undefined);
    // The closes above wrote the session records: seal the stop time after them (revive-on-restart.ts).
    await sealStopRecord({ paseoHome: config.paseoHome }).catch((err) =>
      logger.warn({ err }, "Could not seal the stop record"),
    );
    await withDetachedJobsPreserved(() => agentProviderRuntime.shutdown());
    // W1 row 9: seal this boot at the end of the orderly shutdown, synchronously before the host closes, so no
    // input can be admitted after the counters are captured. A boot that never gets here has no seal.
    try {
      distribution?.sealBoot?.({
        boot: trustedPlugins.boot,
        humanAt: trustedPlugins.humanInputSnapshot(),
      });
    } catch (err) {
      logger.warn({ err }, "Failed to seal the daemon boot record");
    }
    trustedPlugins.close();
    await pluginRuntime.stopAllPlugins();
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    try {
      const keepTerminals = options?.keepTerminals === true;
      let terminalShutdownError: unknown = null;
      agentMcpTokens.clear();
      // Stop tracking plugin provider registrations before anything tears plugins
      // down, so plugin shutdown cannot withdraw a provider from under an agent
      // that is still open. Plugins themselves are stopped once every session
      // they serve has been closed, further down.
      unsubscribePluginProviders();
      unsubscribeObservedUsage();
      unsubscribeRunningAgentInvalidation();
      runningAgentCwdById.clear();
      unsubscribeServiceTunnelStatus();
      // Stop outside apps before agents close, so no tool call starts work mid-shutdown.
      await mcpServer
        .stop()
        .catch((error) => logger.warn({ err: error }, "Failed to stop MCP Server"));
      await hubRelationships.stop();
      workspaceReconciliation.dispose();
      scriptHealthMonitor.stop();
      unsubscribeIdleRuntimeCleanup();
      await idleRuntimeCleanup.close();
      // Freeze both ingress and registration before taking the agent closure snapshot.
      wsServer?.prepareForShutdown();
      await changeRequestWatches.close();
      await agentSubscriptions.close();
      // Queued messages stay saved. Only a dispatch already in flight is given time to commit.
      await withTimeout({
        promise: wsServer?.agentMessages.close() ?? Promise.resolve(),
        timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
        label: "finish agent message dispatches",
      }).catch((error) =>
        logger.warn({ err: error }, "Agent message dispatches did not finish before shutdown"),
      );
      agentManager.prepareForShutdown();
      await restartRecovery.captureRunningAgents();
      await closeAllAgents(logger, agentManager);
      await withTimeout({
        promise: pluginRuntime.drainEvents(),
        timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
        label: "drain plugin lifecycle events",
      }).catch((error) => logger.warn({ err: error }, "Plugin lifecycle events did not finish"));
      let shutdownFlushTimedOut = false;
      await withTimeout({
        promise: agentManager.flushForShutdown(),
        timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
        label: "flush agent shutdown tasks",
      }).catch((error) => {
        shutdownFlushTimedOut = true;
        logger.warn({ err: error }, "Agent shutdown tasks did not finish before provider shutdown");
      });
      detachAgentStoragePersistence();
      await agentStorage.flush().catch(() => undefined);
      await agentProviderRuntime.shutdown();
      if (shutdownFlushTimedOut) {
        await withTimeout({
          promise: agentManager.flushForShutdown(),
          timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
          label: "flush agent shutdown tasks after provider shutdown",
        }).catch((error) =>
          logger.warn(
            { err: error },
            "Agent shutdown tasks did not finish after provider shutdown",
          ),
        );
        await agentStorage.flush().catch(() => undefined);
      }
      await withTimeout({
        promise: tunnelManager.closeAll(),
        timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
        label: "close active tunnels",
      }).catch((error) => logger.warn({ err: error }, "Failed to close active tunnels"));
      await pluginRuntime.stopAllPlugins();
      try {
        if (keepTerminals) {
          await terminalManager.detach();
          logger.info("Terminals left running for the next daemon");
        } else {
          await terminalManager.closeTerminals();
        }
      } catch (error) {
        // Finish the rest of the shutdown, then report it: the supervisor and `daemon stop`
        // retry the cleanup from the record the reaper kept.
        terminalShutdownError = error;
        logger.error({ err: error }, "Terminal shutdown failed");
      }
      await speechService.stop();
      await scheduleService.stop().catch(() => undefined);
      await relayRuntime?.stop().catch(() => undefined);
      await listeners.stop();
      if (wsServer) {
        await wsServer.close();
      }
      forgeResolver.dispose();
      await loopbackAgentEndpoint?.stop();
      // Force-drop remaining sockets so httpServer.close() resolves promptly.
      // We've already closed wsServer (which sent ws-layer close frames) and
      // stopped every other service, so anything still attached is a TCP
      // socket whose higher-level shutdown hasn't fully released it (e.g.
      // upgraded WS sockets in the closing handshake, or HTTP keep-alive
      // sockets in CLOSE_WAIT). closeIdleConnections() does not catch
      // upgraded sockets, so we use closeAllConnections() here.
      httpServer.closeAllConnections();
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
      await ownerListener?.close();
      ownerListener = null;
      if (terminalShutdownError) {
        throw terminalShutdownError;
      }
    } finally {
      await ownerListener?.close().catch(() => undefined);
      ownerListener = null;
      projectConfigStore.dispose();
      workspaceFileObserver.dispose();
      // A failed shutdown step must not leave paseo.db open or leak the launcher lease.
      try {
        await timeline.close();
        database.close();
      } finally {
        await releaseProcessLauncher().catch(() => undefined);
      }
<<<<<<< HEAD
    } catch (error) {
      // Finish the rest of the shutdown, then report it: the supervisor and `daemon stop`
      // retry the cleanup from the record the reaper kept.
      terminalShutdownError = error;
      logger.error({ err: error }, "Terminal shutdown failed");
    }
    await speechService.stop();
    automationService?.stop();
    setHostAutomations(null);
    await scheduleService.stop().catch(() => undefined);
    await relayRuntime?.stop().catch(() => undefined);
    if (wsServer) {
      await wsServer.close();
    }
    await serviceProxy.stopStandalone();
    // Force-drop remaining sockets so httpServer.close() resolves promptly.
    // We've already closed wsServer (which sent ws-layer close frames) and
    // stopped every other service, so anything still attached is a TCP
    // socket whose higher-level shutdown hasn't fully released it (e.g.
    // upgraded WS sockets in the closing handshake, or HTTP keep-alive
    // sockets in CLOSE_WAIT). closeIdleConnections() does not catch
    // upgraded sockets, so we use closeAllConnections() here.
    httpServer.closeAllConnections();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
    // Clean up socket files
    if (listenTarget.type === "socket" && existsSync(listenTarget.path)) {
      unlinkSync(listenTarget.path);
    }
    if (terminalShutdownError) {
      throw terminalShutdownError;
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  };

  return {
    config,
    agentManager,
    agentStorage,
    terminalManager,
    tunnelManager,
    scriptRuntimeStore,
    browserToolsBroker,
    start,
    stop,
    getListenTarget: () => boundListenTarget,
    getOwnerEndpoint: () => ownerListener?.endpoint,
    getServerId: () => serverId,
  };
}

/**
 * Closing an agent asks its provider to close the session and waits for the
 * answer. A provider that never answers must not hold the daemon open, so a
 * close that outlives this deadline is abandoned; `agentProviderRuntime`
 * shutdown runs next and rejects the request that was still pending.
 */
const AGENT_CLOSE_TIMEOUT_MS = 5_000;

async function closeAllAgents(
  logger: Logger,
  agentManager: AgentManager,
  agentStorage: AgentStorage,
): Promise<void> {
  const agents = agentManager.listAgents({ includeInternal: true });
  const detectedAt = new Date().toISOString();
  const bootId = randomUUID();
  await Promise.all(
    agents.map(async (agent) => {
      try {
        if (agent.lifecycle === "running" || agent.lifecycle === "initializing")
          await agentStorage.markShutdownInterruption(agent.id, {
            previousStatus: agent.lifecycle,
            detectedAt,
            bootId,
            lastUserMessageAt: agent.lastUserMessageAt?.toISOString() ?? null,
          });
      } catch (err) {
        logger.error(
          { err, agentId: agent.id },
          "Failed to record an interrupted turn at shutdown",
        );
      }
      try {
        await withTimeout({
          promise: agentManager.closeAgent(agent.id),
          timeoutMs: AGENT_CLOSE_TIMEOUT_MS,
          label: `close agent ${agent.id}`,
        });
      } catch (err) {
        logger.error({ err, agentId: agent.id }, "Failed to close agent");
      }
    }),
  );
}

export function connectIdleRuntimeCleanupConfig(
  store: DaemonConfigStore,
  cleanup: Pick<ReturnType<typeof createIdleRuntimeCleanup>, "setEnabled">,
): () => void {
  // FU-657 row 12: off unless explicitly turned on (agents.idleRuntimeCleanup: true).
  cleanup.setEnabled(store.get().idleRuntimeCleanup === true);
  return store.onFieldChange("idleRuntimeCleanup", (value) => cleanup.setEnabled(value === true));
}
