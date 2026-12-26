<<<<<<< HEAD
import { withWorktreeUse } from "../../utils/worktree-path-lock.js";
import { testFixtureInUse } from "./test-fixture-ownership.js";
import { withCleanupAdmission } from "../../utils/cleanup-admission.js";
import {
  assertComputerUseLabels,
  computerUseFromLabels,
  restoreComputerUseDecisions,
} from "./providers/codex/computer-use.js";
import {
  pendingCostKey,
  SessionCostOutbox,
  type PendingSessionCost,
} from "./session-cost-outbox.js";
import {
  dropFoldedReplays,
  isFoldedTurn,
  recordSessionCost,
  ROLLUP_PREFIX,
  sessionCost,
  type SessionCostRecords,
} from "./session-cost.js";
import { queuedAgentMessagesFor } from "../queued-agent-messages.js";
import { heldSendsFor } from "../held-sends.js";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  WorkAcceptanceError,
  isStopHookPrompt,
  type Approver,
  type WorkAcceptanceStore,
} from "./work-acceptance.js";
import { isArchiveLead, isArchiveChild, reportsToArchiveParent } from "./archive-policy.js";
import {
  defaultLedgerDir,
  readOpenLedgerRows,
  readOpenLedgerRowsShared,
  rowsOwnedBy,
  isSoleLedgerOwner,
  type LedgerRow,
} from "../ledger-items.js";
import { ledgerTransaction } from "../ledger-routing/ledger.js";
import { archiveReportCount } from "../archive-observation.js";
import { currentLeadEvent, recordAcceptedLeadTurn } from "../lead-events.js";
import {
  readHostPublicCodexBaseline,
  cloneHostPublicBaseline,
  publicBaselineLaunchAllowed,
} from "./host-public-baseline.js";
import type { SessionInboundMessage } from "@getpaseo/protocol/messages";
import { PermissionAttentionError } from "./permission-attention-error.js";
import { permissionAudit } from "./permission-audit.js";
import { retainRecordedUsage } from "./usage-recording.js";
import { fingerprintLimitResumeBinding } from "../limit-resume/binding.js";
import { registerOwnerArtifactContent } from "../owner-report-read.js";
import {
  NativeArtifactProduceInputSchema,
  NativeArtifactProduceOutputSchema,
  ManagedArtifactClaimSchema,
} from "@getpaseo/protocol/native-evidence";
import {
  createNativeArtifactInvocation,
  consumeNativeArtifactInvocation,
  type NativeArtifactInvocation,
} from "../native-artifact-origin.js";
import { bindReportPublication } from "../report-publication.js";
import {
  registerNativeEvidenceSink,
  nativeEvidenceDigest,
  type NativeCompletion,
} from "../native-evidence-origin.js";
import {
  NativeEvidenceFactSchema,
  NativeEvidenceJournalSchema,
  NativeEvidenceClaimSchema,
} from "@getpaseo/protocol/native-evidence";
import {
  registerOwnerReportRead,
  registerOwnerEvidenceRead,
  registerOwnerManagedArtifactRead,
} from "../owner-report-read.js";
import {
  assertFinalInputCheck,
  failFinalInputHandoff,
  FinalInputWithdrawnError,
  hasFinalInputHandoff,
  recordManagerInputHandoff,
  requiresProviderInputHandoff,
} from "./final-input-check.js";
import { checkReportPublication } from "../report-publication.js";
import {
  createNativeReportOrigin,
  forkNativeReportOrigin,
  rememberNativeReportPublication,
  requireNativeReportOrigin,
  enrollNativeReportCreation,
  type NativeReportOrigin,
  type NativeReportCreation,
} from "../report-origin.js";
import { NativeReportInbox } from "../report-inbox.js";
import { IntercomRates } from "../intercom-rates.js";
import { requireNativeReportBatch, type NativeReportBatch } from "../report-batch.js";
import {
  registerNativeReceiptMaintenance,
  registerNativeReportRegistry,
  registerNativeIntercomRates,
} from "../plugins/native-intercom-owner.js";
import { NativeReportRegistry } from "../report-registry.js";
import {
  IntercomStatusInputSchema,
  IntercomStatusSchema,
  type NativeReportIdentity,
} from "@getpaseo/protocol/native-intercom";
import { sessionQuotaUsage } from "./session-quota-usage.js";
import {
  snapshotParentAdoption,
  validateParentAdoption,
  type ParentAdoptionInput,
} from "./parent-adoption.js";
import { nativeDispatch } from "../plugins/admission-outcome.js";
import type {
  AccountCredential,
  LiveAccountSession,
} from "../../services/quota-fetcher/account-usage-types.js";
import { AdmissionDeniedError } from "../plugins/trusted.js";
import { normalizeTrustedPermissionResponse } from "@getpaseo/protocol/trusted-input";
import type { TrustedOperationHandle } from "../plugins/trusted.js";
import {
  deferredPromptPayload as promptPayload,
  deferredCommandPayload as commandPayload,
  snapshotRunOptions,
} from "./trusted-operation.js";
import type { TrustedPayloadV11 } from "@getpaseo/protocol/trusted-input";
import type { MessageReceipts, NativeMessageReceipt } from "../message-receipts/index.js";
import {
  createNativeQueuedDispatch,
  nativeQueuedAcceptance,
  supportsNativeQueuedProvider,
  validateNativeQueuedDispatch,
  nativeQueuedFailure,
} from "./native-queued-dispatch.js";
import { TRUSTED_OPERATION, NATIVE_QUEUED_FINAL, FINAL_INPUT_CHECK } from "./agent-sdk-types.js";
import type { AgentBackgroundWork } from "@getpaseo/protocol/agent-background-work";
import { SessionResources } from "./session-resources.js";
import { protectedSessionDirectory } from "./windows-resource-processes.js";
import {
  BackgroundWorkSampler,
  type BackgroundWorkSamplerOptions,
} from "./background-work/sampler.js";
import { TrustedPlugins } from "../plugins/trusted.js";
import type { InputSequence, TrustedInputKind } from "@getpaseo/plugin/server";
import type { AttachedAgentTool, PluginAgentToolsRuntime } from "../plugins/agent-tools.js";
import type { AgentToolResult } from "@getpaseo/plugin/server";
import type { RuntimeCleanupCandidate } from "./idle-runtime-cleanup/index.js";
import { ensureAgentLoaded } from "./agent-loading.js";
import { projectTimelineRows } from "./timeline-projection.js";
import { buildTimelinePromptIndex, type TimelinePromptIndex } from "./timeline-prompt-index.js";
import type { PluginLifecycle } from "../plugins/lifecycle/index.js";
import { describeHookAgent, publishAgentStream } from "../plugins/lifecycle/index.js";
import { AutomaticInputLimits } from "../limit-resume/automatic-input.js";
import type { PluginSessionOpenRequest } from "@getpaseo/plugin/server";
import { createHash, createHmac, randomUUID } from "node:crypto";
import {
  AgentMcpRefreshInputSchema,
  AgentContextRotateInputSchema,
  type AgentContextRotateInput,
  type AgentContextRotateResult,
  AgentQuotaSnapshotSchema,
  type AgentMcpRefreshInput,
  type AgentMcpRefreshResult,
  type AgentMcpRefreshState,
} from "@getpaseo/protocol/messages";
import { basename, dirname, join, resolve } from "node:path";
=======
import { setImmediate } from "node:timers/promises";
import type {
  AttachedAgentTool,
  PluginSessionsRuntime,
  SessionOpenAgentFacts,
  SessionOpenWireRequest,
} from "../plugins/agent-tools.js";
import { LaunchWrapUnsupportedError, ProviderOptionsValidationError } from "./provider-options.js";
import type { AgentToolResult } from "@getpaseo/plugin/server";
import type { RuntimeCleanupCandidate } from "./idle-runtime-cleanup/index.js";
import { AgentNotFoundError, ensureAgentLoaded } from "./agent-loading.js";
import {
  AgentModeUnavailableError,
  AgentTurnBusyError,
  AgentTurnChangedError,
} from "./agent-prompt.js";
import { TimelineProjection } from "./timeline-projection.js";
import { lastAssistantMessageText } from "./assistant-message.js";
import type { PluginLifecycle } from "../plugins/lifecycle/index.js";
import { describeHookAgent, publishAgentStream } from "../plugins/lifecycle/index.js";
import { applyRecordPatch } from "../record-patch.js";
import type {
  PluginSessionOpenCapabilities,
  PluginSessionOpenRequest,
} from "@getpaseo/plugin/server";
import { randomUUID } from "node:crypto";
import { basename, resolve } from "node:path";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { stat } from "node:fs/promises";
import {
  AGENT_LIFECYCLE_STATUSES,
  type AgentLifecycleStatus,
} from "@getpaseo/protocol/agent-lifecycle";
import {
  getParentAgentIdFromLabels,
  hasOpenAgentTab,
  isDelegatedAgent,
  isOpenAgentTabLabel,
  PARENT_AGENT_ID_LABEL,
<<<<<<< HEAD
  REPORTS_TO_LABEL,
  REPORTS_TO_OWNER,
  SEAT_LABEL,
} from "@getpaseo/protocol/agent-labels";
import type { Logger } from "pino";
import { childModeClass, type ChildModeClass } from "./create-agent-mode.js";
import type { ToolPolicy } from "@getpaseo/protocol/agent-types";
=======
  PARENT_SERVER_ID_LABEL,
} from "@getpaseo/protocol/agent-labels";
import type { Logger } from "pino";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import type { ProviderPaseoToolsPolicy } from "@getpaseo/protocol/provider-config";
import { z } from "zod";
import type { TerminalManager } from "../../terminal/terminal-manager.js";

import {
<<<<<<< HEAD
  CODEX_TURN_ADMISSION,
=======
  AgentTurnStartCanceledError,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  getAgentStreamEventTurnId,
  type AgentCapabilityFlags,
  type AgentClient,
  type AgentCreateSessionOptions,
  type AgentResumePurpose,
  type AgentResumeSessionOptions,
  type AgentDraftControls,
  type AgentOptionControl,
  type AgentLaunchContext,
  type AgentSlashCommand,
  type AgentMode,
  type AgentPermissionRequest,
  type AgentPermissionResponse,
  type AgentPermissionResult,
  type AgentPersistenceHandle,
  type AgentProviderNotice,
  type AgentPromptInput,
  type AgentProvider,
  type AgentRunOptions,
  type AgentSteerOptions,
  type AgentRunResult,
  type AgentSession,
  type AgentSessionConfig,
  type SteerResult,
  type AgentStreamEvent,
  type AgentTimelineItem,
  type TimelineDelivery,
  type AgentMetric,
  type AgentUsage,
  type AgentRuntimeInfo,
<<<<<<< HEAD
  type AgentQuotaSnapshot,
  type ImportedTimelineEntry,
  type ImportableProviderSession,
  type ListImportableSessionsOptions,
  normalizeAgentModelDefinition,
=======
  type ConversationRewindResult,
  type ImportedTimelineEntry,
  type ImportableProviderSession,
  type ListImportableSessionsOptions,
  type ProviderSwitchContextSummary,
  type ProviderSwitchTimelineItem,
  RewindAppliedError,
  RewindNotAppliedError,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
} from "./agent-sdk-types.js";
import { buildArchivedAgentRecord, type ArchivedStoredAgentRecord } from "./agent-archive.js";
import type { JsonValue, ProviderOptions, UploadedImage } from "@getpaseo/protocol/agent-types";
import { toStoredAgentRecord } from "./agent-projections.js";
<<<<<<< HEAD
import type { StoredAgentRecord, AgentStorage, FinishNotice } from "./agent-storage.js";
import type { AgentOwner } from "./agent-owner.js";
import {
  InMemoryAgentTimelineStore,
  submittedToolMessageId,
  type SeedAgentTimelineOptions,
} from "./agent-timeline-store.js";
=======
import { sanitizeAgentMetrics, withModelMetric } from "./agent-metrics.js";
import {
  applyProviderOptionsPatch,
  exposeFeatureValuesToHook,
  convertLegacyOptions,
  convertLegacyClaudeUltracode,
  MalformedLegacyOptionError,
  resolveAdapter,
  foldHookFeatureValues,
  type ProviderOptionsPatch,
} from "./option-controls.js";
import { answerFromToolPolicy, inheritToolPolicy, preapprovedMcpTools } from "./tool-policy.js";
import { startAgentRun } from "./agent-prompt.js";
import {
  appendUniquePreviousSession,
  type SerializableAgentConfig,
  type StoredAgentRecord,
  type AgentStorage,
} from "./agent-storage.js";
import {
  buildProviderSwitchHandoff,
  HANDOFF_TAIL_LIMIT,
  prependHandoffAttachment,
  promptHasChatHistoryAttachment,
  renderProviderPromptText,
} from "./provider-switch/index.js";
import type { AgentOwner } from "./agent-owner.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import type {
  AgentTimelineFetchOptions,
  AgentTimelineFetchResult,
  AgentTimelineIndexSnapshot,
  AgentTimelinePlacement,
  AgentTimelineRow,
} from "./agent-timeline-store-types.js";
import { TimelineIndexBuilder, findTimelineTurn } from "./timeline-turn-index.js";
import {
  AgentTimeline,
  type TimelineAppendResult,
  type TimelineCommit,
  type TimelineHead,
  type TimelinePrompts,
  type TimelineEntry,
  type TimelineIngestResult,
  type TimelineProviderSwitchIntent,
  type TimelineRetirementCommit,
  type TimelineRewindIntent,
  type TimelineScope,
} from "./timeline/index.js";
import {
  AGENT_STREAM_COALESCE_DEFAULT_WINDOW_MS,
  AgentStreamCoalescer,
} from "./agent-stream-coalescer.js";
import { limitAgentTimelineItemContent } from "./agent-timeline-content.js";
import {
  AgentRunState,
  type ForegroundPromptStart,
  type ForegroundTurnWaiter,
  type PendingForegroundRun,
  type SessionEvent,
} from "./agent-run-state.js";
<<<<<<< HEAD
import { invokeRewindCapability, type RewindMode } from "./rewind/rewind.js";
import { AgentTurnChangedError } from "./agent-turn-changed-error.js";
import { FINISH_NOTIFICATION_MESSAGE_PREFIX } from "./agent-prompt.js";
import { parseAgentMessage, projectAgentMessages } from "./agent-messages/index.js";
import { isStaleProviderSessionError } from "./stale-provider-session-error.js";

/** A start that ends with no turn to fail: a stale provider session, or an input a final check withdrew (FU-422). */
function endsWithoutFailedTurn(error: unknown): error is Error {
  return error instanceof FinalInputWithdrawnError || isStaleProviderSessionError(error);
}
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import {
  invokeRewindCapability,
  RewindOutcomeUnknownError,
  type RewindMode,
} from "./rewind/rewind.js";
import {
  getNotificationOnlySourceAgentIds,
  parseAgentMessage,
  projectAgentMessages,
  type AgentPromptSource,
} from "./agent-messages/index.js";
import { isStaleProviderSessionError } from "./stale-provider-session-error.js";
import { DefaultProviderExecutableNotFoundError } from "./provider-launch-config.js";
import { AgentMcpTokenRegistry } from "./mcp-token-registry.js";
import {
  hasInternalPaseoMcpServer,
  PASEO_MCP_SERVER_NAME,
  stripInternalPaseoMcpServer,
  withRuntimePaseoMcpServer,
  matchesPaseoInjectLabels,
  assertPaseoInjectionLabelWrite,
  isPaseoPolicyLabelWrite,
} from "./runtime-mcp-config.js";
import { resolveCreateAgentTitles } from "./create-agent-title.js";
import type { PaseoToolCatalogFactory } from "./tools/types.js";
import { isPaseoToolPolicyEnabled, sessionPaseoToolPolicy } from "./paseo-tool-policy.js";
import {
  ProviderSubagentStore,
  type ProviderSubagentDescriptor,
  type ProviderSubagentStoreEvent,
} from "./provider-subagents/store.js";
import {
  AgentBackgroundWorkStore,
  isDaemonBackgroundWorkItem,
  type AgentBackgroundWorkItem,
  type DaemonBackgroundWorkInput,
  type DaemonBackgroundWorkKey,
} from "./background-work/index.js";
import { countedBackgroundWork } from "@getpaseo/protocol/agent-state-bucket";
import { withTimeout } from "../../utils/promise-timeout.js";
<<<<<<< HEAD
import { extractAttention } from "../persistence-hooks.js";
import { readOwnedProcessTable, type OwnedProcessIdentity } from "../../utils/tree-kill.js";
import { IdleSleep } from "./agent-idle-sleep.js";
=======
import { buildSessionConfig, extractAttention } from "../persistence-hooks.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4

const RELOAD_SESSION_CLOSE_TIMEOUT_MS = 3_000;
const INTERRUPT_SESSION_TIMEOUT_MS = 30_000;
const FORCE_INTERRUPT_MIN_ELAPSED_MS = 2_000;
const FORCE_INTERRUPT_RESCUE_TIMEOUT_MS = 10_000;
const INTERRUPT_SETTLEMENT_TIMEOUT_MS = 2_000;
const IMPORTABLE_SESSION_LIST_TIMEOUT_MS = 90_000;
const FAILED_MCP_CLOSE_ERROR = "MCP refresh failed; explicit close recovery required";
/** Pending cost rows per checkpoint: one outbox write and one snapshot write per owner (FU-595). */
const COST_RECOVERY_BATCH = 25;
const STORED_AGENT_CAPABILITIES: AgentCapabilityFlags = {
  supportsStreaming: false,
  supportsSessionPersistence: true,
  supportsDynamicModes: false,
  supportsMcpServers: false,
  supportsReasoningStream: false,
  supportsToolInvocations: true,
  supportsRewindConversation: false,
  supportsRewindFiles: false,
  supportsRewindBoth: false,
};

type TimeoutResult = "completed" | "timed_out";

/** How settling an open rewind ended: nothing open, retired, abandoned unchanged, or still open. */
type RewindSettlement = "none" | "retired" | "abandoned" | "open";

interface ActiveStopCancellation {
  canForce: boolean;
  startedAt: number;
  forceRequested: boolean;
  forcePromise: Promise<void> | null;
  forceStarted: Promise<void>;
  notifyForceStarted: () => void;
  startForce: (() => Promise<void> | null) | null;
  resultPromise: Promise<AgentRunCancellationResult>;
}

function submittedPromptText(prompt: AgentPromptInput): string {
  if (typeof prompt === "string") {
    return prompt;
  }
  if (!Array.isArray(prompt)) {
    return "";
  }
  return prompt
    .flatMap((block) => (block.type === "text" && !("mimeType" in block) ? [block.text] : []))
    .join("\n")
    .trim();
}

<<<<<<< HEAD
/** The daemon's own archive found the session busy again; nothing was changed. */
export class ArchiveNotQuietError extends Error {
  constructor() {
    super("Archive skipped: the session is no longer quiet.");
  }
}

/** What the daemon saw when it picked a session to archive (auto-archive-idle.ts). */
export interface QuietArchiveExpectation {
  lastUserMessageAt: string | null;
}

// FU-479: a create's CLAUDE_CONFIG_DIR is kept in the stored config, so a revive launches with the same Claude account.
function applyLaunchEnv(
  config: AgentSessionConfig,
  options: CreateAgentOptions,
): { config: AgentSessionConfig; options: CreateAgentOptions } {
  const dir = options.env?.CLAUDE_CONFIG_DIR ?? config.launchEnv?.CLAUDE_CONFIG_DIR;
  if (!dir) return { config, options };
  return {
    config: { ...config, launchEnv: { CLAUDE_CONFIG_DIR: dir } },
    options: { ...options, env: { CLAUDE_CONFIG_DIR: dir, ...options.env } },
  };
}

function persistedLaunchEnv(config: AgentSessionConfig): Record<string, string> | undefined {
  const dir = config.launchEnv?.CLAUDE_CONFIG_DIR;
  return dir ? { CLAUDE_CONFIG_DIR: dir } : undefined;
=======
function toSerializableAgentConfig(config: AgentSessionConfig): SerializableAgentConfig {
  return {
    ...(config.modeId ? { modeId: config.modeId } : {}),
    ...(config.model ? { model: config.model } : {}),
    ...(config.thinkingOptionId ? { thinkingOptionId: config.thinkingOptionId } : {}),
    ...(config.providerOptions !== undefined ? { providerOptions: config.providerOptions } : {}),
    ...(config.toolPolicy ? { toolPolicy: structuredClone(config.toolPolicy) } : {}),
    ...(config.systemPrompt ? { systemPrompt: config.systemPrompt } : {}),
    ...(config.mcpServers ? { mcpServers: config.mcpServers } : {}),
  };
}

/** The session lists the modes it accepts. A mode it does not list can never succeed. */
function assertModeListed(
  agent: Pick<ManagedAgent, "provider" | "availableModes">,
  modeId: string,
): void {
  if (agent.availableModes.length === 0) return;
  if (agent.availableModes.some((mode) => mode.id === modeId)) return;
  const valid = agent.availableModes.map((mode) => mode.id).join(", ");
  throw new AgentModeUnavailableError(
    `Invalid mode "${modeId}" for ${agent.provider}. Valid modes are: ${valid}`,
  );
>>>>>>> refs/remotes/upstream/tags/v0.22.4
}

export class AgentManagerShuttingDownError extends Error {
  constructor() {
    super("Agent manager is shutting down");
    this.name = "AgentManagerShuttingDownError";
  }
}

<<<<<<< HEAD
class QuietMcpRefreshRefusal extends Error {
  constructor(
    readonly reason: "busy" | "stale",
    readonly busyDetail?: string,
  ) {
    super(reason);
    this.name = "QuietMcpRefreshRefusal";
  }
}

=======
/**
 * Thrown when a provider switch committed (the live agent is now on the target provider)
 * but starting the first turn on the new provider failed.
 */
export class AgentProviderSwitchStartError extends Error {
  constructor(
    readonly agent: ManagedAgent,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = "AgentProviderSwitchStartError";
  }
}

/** A provider switch named the provider the agent is already on. */
export class AgentAlreadyOnProviderError extends Error {
  constructor(agentId: string, provider: AgentProvider) {
    super(`Agent ${agentId} is already using provider '${provider}'`);
    this.name = "AgentAlreadyOnProviderError";
  }
}

export interface SwitchAgentProviderInput {
  toProvider: AgentProvider;
  model?: string | null;
  modeId?: string | null;
  thinkingOptionId?: string | null;
  providerOptions?: ProviderOptions | null;
  prompt: AgentPromptInput;
  messageId: string;
  /**
   * Cut a running turn for the switch instead of rejecting it. The cut is not a Stop. A target
   * that is disabled or unavailable leaves the turn running.
   */
  interruptRunning?: boolean;
  /**
   * Optional hook invoked while the switch still holds exclusive admission on `agentId`,
   * after the target session is registered. Callers pass `switchReservationToken` into
   * `startAgentRun` / `streamAgent` so the first turn atomically swaps the switch reservation
   * for its foreground run without waking `waitForAgentEvent` mid-handoff. Must not invoke
   * lifecycle-mutating `AgentManager` methods on `agentId`.
   */
  admitFirstTurn?: (
    switched: SwitchAgentProviderResult,
    switchReservationToken: string,
  ) => Promise<void>;
}

export interface SwitchAgentProviderResult {
  agent: ManagedAgent;
  handoffPrompt: AgentPromptInput;
  markerSeq: number;
  context: ProviderSwitchContextSummary;
}

type RunCancellationCause = "reload" | "replace" | "rewind" | "stop" | "switch";

>>>>>>> refs/remotes/upstream/tags/v0.22.4
export class AgentRunCancellationError extends Error {
  constructor(agentId: string, action: RunCancellationCause) {
    super(
      `Cannot ${action} agent ${agentId} because its active run cancellation was not acknowledged`,
    );
    this.name = "AgentRunCancellationError";
  }
}

export type AgentRunCancellationResult =
  | { status: "not_running" }
  | { status: "settled" }
  | { status: "refused" };

/** A session that will run in a directory needs that directory to be there. */
async function assertUsableWorkingDirectory(cwd: string): Promise<void> {
  try {
    const stats = await stat(cwd);
    if (!stats.isDirectory()) {
      throw new Error(`Working directory is not a directory: ${cwd}`);
    }
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      throw new Error(`Working directory does not exist: ${cwd}`, { cause: error });
    }
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`Failed to access working directory: ${cwd}`, { cause: error });
  }
}

interface ResumeAgentOptions {
  createdAt?: Date;
  updatedAt?: Date;
  lastUserMessageAt?: Date | null;
  labels?: Record<string, string>;
  metadata?: AgentMetadata;
  workspaceId?: string;
  owner?: AgentOwner;
  background?: boolean;
  attention?: AttentionState;
  internal?: boolean;
  approveProjectResources?: boolean;
}

interface PluginToolCall {
  pluginId: string;
  toolName: string;
  agentId: string;
  input: unknown;
  signal?: AbortSignal;
}

interface StopAgentBackgroundWorkOptions {
  agentId: string;
  itemId: string;
  stopToken: string;
  canManageAutomation?: boolean;
}

async function resolveResumePurpose(
  record: StoredAgentRecord | null,
  requested: AgentResumePurpose | undefined,
  cwd: string,
): Promise<AgentResumePurpose> {
  if (!record) return requested ?? "interactive";
  if (record.archivedAt) return "history";
  if (requested !== "history") return "interactive";
  try {
    await stat(cwd);
    return "interactive";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "history";
    throw error;
  }
}

interface PreparedSessionConfig {
  storedConfig: AgentSessionConfig;
  launchConfig: AgentSessionConfig;
  paseoToolPolicy: ProviderPaseoToolsPolicy | undefined;
}

// An absent mode. Deliberately NOT "default": for Claude that is a real, user-choosable mode (Always Ask).
function isUnsetModeId(modeId: string | null | undefined): boolean {
  return modeId === undefined || modeId === null || modeId.trim().length === 0;
}

function isUnsetThinkingOptionId(thinkingOptionId: string | null | undefined): boolean {
  return (
    thinkingOptionId === undefined ||
    thinkingOptionId === null ||
    thinkingOptionId.trim().length === 0
  );
}

/**
 * FULCRA(default-model): true when a chat started this session (a CLI run, an MCP create or a Command Centre spawn
 * from a chat): its labels name a parent or a chat it reports to. A session the owner starts has neither.
 */
function isCreatedByChat(labels: Record<string, string> | undefined): boolean {
  if (!labels) return false;
  const reportsTo = labels[REPORTS_TO_LABEL]?.trim();
  return Boolean(
    labels[PARENT_AGENT_ID_LABEL]?.trim() ||
    labels["fulcra.parent-session"]?.trim() ||
    (reportsTo && reportsTo !== REPORTS_TO_OWNER),
  );
}

interface NormalizeConfigOptions {
  /** Prefer the provider's worker default when no model is named (a chat started this session). */
  workerDefault?: boolean;
  resolveDefaultModel?: boolean;
  /**
   * Fill a missing mode from the provider default. OFF unless asked, unlike resolveDefaultModel: only the
   * create path sets it. Resume, reload and import must keep a stored record's mode exactly as it is --
   * filling there would silently move sessions nobody chose a mode for into a more permissive one.
   */
  resolveDefaultMode?: boolean;
  /** Fill a missing thinking option from the model's default. OFF unless asked, for the same reason. */
  resolveDefaultThinking?: boolean;
  env?: Record<string, string>;
  /** Defaults to interactive. A history load reads persisted state and runs nothing. */
  purpose?: AgentResumePurpose;
}

interface TimeoutOptions {
  operation: Promise<void>;
  timeoutMs: number;
  onLateError?: (error: unknown) => void;
}

function formatProviderList(providers: readonly string[]): string {
  return providers.length > 0 ? providers.join(", ") : "none";
}

function buildStoredAgentConfig(record: StoredAgentRecord): AgentSessionConfig {
  const config: AgentSessionConfig = {
    provider: record.provider,
    cwd: record.cwd,
  };
  // lastModeId is the last live mode — it also covers provider-side switches
  // that never reach record.config.modeId.
  const modeId = record.lastModeId ?? record.config?.modeId;
  if (modeId != null) config.modeId = modeId;
  if (!record.config) {
    return config;
  }
  if (record.config.model != null) config.model = record.config.model;
  if (record.config.thinkingOptionId != null) {
    config.thinkingOptionId = record.config.thinkingOptionId;
  }
  if (record.config.providerOptions != null) {
    config.providerOptions = record.config.providerOptions;
  }
  if (record.config.toolPolicy != null) config.toolPolicy = record.config.toolPolicy;
  if (record.config.systemPrompt != null) {
    config.systemPrompt = record.config.systemPrompt;
  }
  if (record.config.mcpServers != null) config.mcpServers = record.config.mcpServers;
  return stripInternalPaseoMcpServer(config);
}

export { AGENT_LIFECYCLE_STATUSES, type AgentLifecycleStatus };
export type {
  AgentTimelineCursor,
  AgentTimelineFetchDirection,
  AgentTimelineFetchOptions,
  AgentTimelineFetchResult,
  AgentTimelineRow,
  AgentTimelineWindow,
} from "./agent-timeline-store-types.js";

export type UsageObservedListener = (
  agentId: string,
  observation: Extract<AgentStreamEvent, { type: "usage_observed" }>,
) => void;

export type AgentManagerEvent =
  | { type: "agent_state"; agent: ManagedAgent }
  | {
      type: "agent_removed";
      agentId: string;
      workspaceId?: string;
      internal: boolean;
      title?: string | null;
      wasActive?: boolean;
      hasQueuedMessageFrom?: (subscriberAgentId: string) => boolean;
    }
  | { type: "provider_subagent"; event: ProviderSubagentStoreEvent }
  | {
      /** Active rows anchored in `[retireFromSeq, seq)` left the conversation; they stay stored. */
      type: "timeline_retirement";
      agentId: string;
      epoch: string;
      seq: number;
      retireFromSeq: number;
      /** Retirements of this history so far, including this one. */
      retirementCount: number;
    }
  | { type: "background_work"; agentId: string; items: AgentBackgroundWorkItem[] }
  /** The agents `agentId` awaits a finish notification from changed in number. */
  | { type: "waiting_on"; agentId: string }
  | {
      type: "agent_stream";
      agentId: string;
      event: AgentStreamEvent;
      seq?: number;
      epoch?: string;
      /** Retirements of the history when this row committed; present with `seq`. */
      retirementCount?: number;
      timestamp?: string;
    };

export type AgentSubscriber = (event: AgentManagerEvent) => void;

export interface SubscribeOptions {
  agentId?: string;
  replayState?: boolean;
  /** Receive events for internal agents too. Off by default for global subscribers. */
  includeInternal?: boolean;
}

<<<<<<< HEAD
interface TimelineReplayItem {
  item: AgentTimelineItem;
  timestamp?: string;
}

interface HydrateTimelineOptions {
  force?: boolean;
  broadcast?: boolean | (() => boolean);
  broadcastTimeline?: boolean;
=======
type ProviderSubagentStreamEvent = Extract<AgentStreamEvent, { type: "provider_subagent" }>;

interface ProviderHistory {
  entries: TimelineEntry[];
  subagents: ProviderSubagentStreamEvent[];
  sessionMetrics?: AgentMetric[];
>>>>>>> refs/remotes/upstream/tags/v0.22.4
}

/** What Reload agent found in the provider's history; see `reconcileProviderHistory`. */
export type ProviderHistoryReconcile =
  | { kind: "unchanged" }
  | { kind: "appended" }
  | { kind: "diverged"; reason: string }
  | { kind: "rewind_open" };

export type ImportablePersistedAgentQueryOptions = Omit<ListImportableSessionsOptions, "signal"> & {
  /**
   * When set, only providers in this set are scanned, in addition to the
   * built-in importable allowlist + enabled + non-derived rules.
   */
  providerFilter?: Set<string>;
};

export interface ManagedImportableProviderSession extends ImportableProviderSession {
  provider: AgentProvider;
}

export interface ImportableSessionProviderError {
  provider: AgentProvider;
  message: string;
}

export interface ManagedImportableSessionsResult {
  sessions: ManagedImportableProviderSession[];
  providerErrors: ImportableSessionProviderError[];
}

export interface AgentAttentionEvent {
  agentId: string;
  provider: AgentProvider;
  reason: "finished" | "error" | "permission";
  finishedTurnId?: string;
  /** When the agent's current unread attention started; null when the agent is read. */
  attentionTimestamp: Date | null;
}

export type AgentAttentionCallback = (event: AgentAttentionEvent) => void;

/** Which agents each agent awaits updates from. Agent subscriptions own the answer. */
export interface AwaitedAgents {
  awaitedCount(agentId: string): number;
  localAwaitedCount?(agentId: string): number;
  onAwaitedChange(listener: (agentId: string) => void): () => void;
  beginAgentArchive?(agentId: string): () => void;
}

export interface AgentArchivedContext {
  actorAgentId?: string;
  title?: string | null;
  wasActive: boolean;
  hasQueuedMessageFrom?: (subscriberAgentId: string) => boolean;
}

export type AgentArchivedCallback = (
  agentId: string,
  context?: AgentArchivedContext,
) => Promise<void> | void;

export interface AgentRemovedContext {
  title?: string | null;
  wasActive: boolean;
  hasQueuedMessageFrom?: (subscriberAgentId: string) => boolean;
}

export type AgentRemovedCallback = (
  agentId: string,
  context?: AgentRemovedContext,
) => Promise<void> | void;

export type AgentDetachedCallback = (agentId: string) => Promise<void> | void;

export interface ArchivedQueueBoundary {
  /** Message IDs currently queued or awaiting startup purge for `agentId`. */
  pendingIds(agentId: string): readonly string[];
  /** Sources of messages currently queued in memory for `agentId`, captured before clearing. */
  pendingSources?(agentId: string): ReadonlyArray<AgentPromptSource | null>;
  /** Clears the recipient's durable queue on archive and reports whether storage succeeded. */
  clearArchived(
    agentId: string,
    options?: { actorAgentId?: string; recipientTitle?: string | null },
  ): Promise<{ cleared: true } | { cleared: false; unclearedIds: readonly string[] }>;
}

interface LifecycleMutationTail {
  settled: Promise<void>;
  archive?: { requestedArchivedAt?: string; result: Promise<{ archivedAt: string }> };
}

export interface ProviderAvailability {
  provider: AgentProvider;
  available: boolean;
  error: string | null;
}

interface AgentManagerRescueTimeouts {
  reloadSessionCloseMs?: number;
  interruptSessionMs?: number;
}

interface ProviderEnabledFlag {
  nativeSessionStoreKey?: AgentClient["nativeSessionStoreKey"];
  enabled: boolean;
  derivedFromProviderId?: string | null;
}
type ProviderEnabledMap = Partial<Record<AgentProvider, ProviderEnabledFlag>>;
type ProviderClientMap = Partial<Record<AgentProvider, AgentClient>>;

export interface CreateAgentOptions {
<<<<<<< HEAD
  /** Host-only fence after plugin/config preparation, at the provider creation handoff. Never a wire field. */
  creationAdmission?: (config: AgentSessionConfig) => void;
  reportCreation?: NativeReportCreation;
=======
  /** Runtime-only intent from an interactive user-session boundary. */
  approveProjectResources?: boolean;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  labels?: Record<string, string>;
  metadata?: AgentMetadata;
  initialPrompt?: string;
  env?: Record<string, string>;
  persistSession?: boolean;
  initialTitle?: string | null;
  // undefined is an explicit decision: the agent never appears in the sidebar.
  workspaceId: string | undefined;
  owner?: AgentOwner;
<<<<<<< HEAD
  /**
   * Starting an EXISTING stored record (one with no provider handle yet) sets this true. Its config is kept
   * exactly as stored -- including a missing mode -- because filling it would silently move a session nobody
   * chose a mode for into a more permissive one. Every genuinely new session leaves it unset.
   */
  fromStoredRecord?: boolean;
=======
  /** Background agents stay out of discovery, tabs, tracks and attention. Fixed at creation. */
  background?: boolean;
}

interface CreateAgentRegistrationOptions {
  history: "discard" | "keep";
  publishWhenReady?: boolean;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
}

export interface AgentManagerOptions {
  sessionResourcesFile?: string;
  sessionResourceMode?: () => import("./session-resources.js").ResourceCleanupMode;
  costOutboxFile?: string;
  archiveServerId?: string;
  archiveLedgerDirectory?: string;
  /** FU-349: approve-before-close store. Absent means no assignment is enforced. */
  workAcceptance?: WorkAcceptanceStore;
  automaticInputNow?: () => number;
  /** Host-private registration journal, derived from the existing private home. Not a shared config key. */
  reportRegistryFile?: string;
  reportGrantDirectory?: string;
  trustedPlugins?: TrustedPlugins;
  pluginLifecycle?: PluginLifecycle;
  /**
   * FU-362: runs before every genuinely new, non-internal agent start on this host. It throws a plain-words
   * refusal when the host is under memory pressure. Restores of stored records and internal helpers skip it.
   */
  startAdmission?: () => Promise<void>;
  /** Trusted synchronous host ownership/grant fence. Never supplied by an RPC caller. */
  mcpRefreshAdmission?: (agent: ManagedAgent) => {
    revision: string;
    allowed: boolean;
    contextRotationAllowed?: boolean;
  };
  clients?: ProviderClientMap;
  providerDefinitions?: ProviderEnabledMap;
  idFactory?: () => string;
  registry?: AgentStorage;
  onAgentAttention?: AgentAttentionCallback;
  onWorkspaceStateMayHaveChanged?: (params: { cwd: string }) => void;
<<<<<<< HEAD
  timelineStore?: InMemoryAgentTimelineStore;
  durableTimelineStore?: AgentTimelineStore;
  /** What deleting an agent does to its timeline history. Defaults to keeping it. */
  timelineRetention?: "keep" | "purge";
  terminalManager?: TerminalManager | null;
  mcpBaseUrl?: string;
  mcpInjectLabels?: Record<string, string>;
  mcpAuthToken?: string;
  pluginAgentTools?: PluginAgentToolsRuntime;
=======
  timeline?: AgentTimeline;
  terminalManager?: TerminalManager | null;
  mcpBaseUrl?: string;
  mcpTokenRegistry?: AgentMcpTokenRegistry;
  pluginSessions?: PluginSessionsRuntime;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  paseoToolsEnabled?: boolean;
  paseoToolCatalogFactory?: PaseoToolCatalogFactory;
  hasActiveVoiceTools?: (agentId: string) => boolean;
  resolvePaseoToolPolicy?: (provider: AgentProvider) => ProviderPaseoToolsPolicy | undefined;
  /** Resolve project-resource trust by opaque workspace ID. Missing/error is untrusted. */
  resolveWorkspaceProjectResourceApproval?: (workspaceId: string, cwd: string) => Promise<boolean>;
  appendSystemPrompt?: string;
  agentStreamCoalesceWindowMs?: number;
  rescueTimeouts?: AgentManagerRescueTimeouts;
  beforeSteerUnavailableFallback?: (input: {
    agentId: string;
    expectedTurnId: string;
  }) => Promise<void>;
  logger: Logger;
}

export type ActiveTurnSteerDispatchResult =
<<<<<<< HEAD
  | { status: "inactive" | "steered" | "unavailable" }
=======
  | { status: "inactive" | "steered" | "busy" }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  | { status: "replaced"; iterator: AsyncGenerator<AgentStreamEvent> };

export interface AgentPromptSubmissionOptions extends AgentRunOptions {
  /** Daemon timeline metadata for uploaded image attachments; never forwarded to providers. */
  uploadedImages?: readonly UploadedImage[];
  /** Per-message uploaded images for multi-row queued batches so images never leak across rows. */
  uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>;
}

export interface AgentPromptSteerOptions extends AgentSteerOptions {
  /** Daemon timeline metadata for uploaded image attachments; never forwarded to providers. */
  uploadedImages?: readonly UploadedImage[];
  /** Per-message uploaded images for multi-row queued batches so images never leak across rows. */
  uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>;
  /** Whether unavailable/rejected mid-turn steering may cancel and replace the running turn. */
  allowReplace?: boolean;
}

function stripSteerOptions(
  options?: AgentPromptSteerOptions,
): AgentPromptSubmissionOptions | undefined {
  if (!options) return undefined;
  const { clearPendingPermissions: _, allowReplace: _allowReplace, ...runOptions } = options;
  return runOptions;
}

function formatSubmittedTimelineItem(input: {
  item: AgentTimelineItem;
  clientMessageId: string;
  messageId: string | undefined;
  perMessageImages: ReadonlyMap<string, readonly UploadedImage[]> | undefined;
}): AgentTimelineItem {
  const { item, clientMessageId, messageId, perMessageImages } = input;
  if (item.type !== "user_message") return item;
  const rowClientMessageId = item.clientMessageId ?? messageId ?? clientMessageId;
  const rowImages = perMessageImages ? [...(perMessageImages.get(rowClientMessageId) ?? [])] : null;
  return {
    ...item,
    ...(messageId ? { messageId: item.clientMessageId ?? messageId } : {}),
    ...(rowImages && rowImages.length > 0 ? { images: rowImages } : {}),
  };
}

function toProviderRunOptions(options?: AgentPromptSubmissionOptions): AgentRunOptions | undefined {
  if (!options) return undefined;
  const { uploadedImages: _, uploadedImagesByMessageId: _byMsg, ...providerOptions } = options;
  return providerOptions;
}

function toProviderSteerOptions(options?: AgentPromptSteerOptions): AgentSteerOptions | undefined {
  if (!options) return undefined;
  const {
    uploadedImages: _,
    uploadedImagesByMessageId: _byMsg,
    allowReplace: _allowReplace,
    ...providerOptions
  } = options;
  return providerOptions;
}

export interface WaitForAgentOptions {
  signal?: AbortSignal;
  waitForActive?: boolean;
}

export interface WaitForAgentResult {
  /** Exact message-turn errors remain separate from the receiver's later state. */
  error?: string;
  status: AgentLifecycleStatus;
  permission: AgentPermissionRequest | null;
  lastMessage: string | null;
}

export interface WaitForAgentStartOptions {
  signal?: AbortSignal;
}

export type AttentionState =
  | { requiresAttention: false }
  | {
      requiresAttention: true;
      attentionReason: "finished" | "error" | "permission";
      attentionTimestamp: Date;
    };

/** Private helpers and background agents report to their creator, never to the user. */
function raisesAttention(agent: Pick<ManagedAgent, "internal" | "background">): boolean {
  return !agent.internal && !agent.background;
}

/** The attention a read agent gets back when marked unread; null while it is still working. */
function unreadAttentionReason(status: AgentLifecycleStatus): "finished" | "error" | null {
  if (status === "idle" || status === "closed") return "finished";
  if (status === "error") return "error";
  return null;
}

function resolveInitialAttention(input: AttentionState | undefined): AttentionState {
  if (input == null || !input.requiresAttention) {
    return { requiresAttention: false };
  }
  return {
    requiresAttention: true,
    attentionReason: input.attentionReason,
    attentionTimestamp: new Date(input.attentionTimestamp),
  };
}

interface StreamEventFlags {
  shouldDispatchEvent: boolean;
  shouldNotifyWaiters: boolean;
}

type ActiveTurnTerminalDisposition = "closed_current" | "stale" | "untracked";

interface HandleStreamEventOptions {
  delivery?: TimelineDelivery;
  fromHistory?: boolean;
}

interface StreamEventDispatch {
  agent: ActiveManagedAgent;
  event: AgentStreamEvent;
  options: HandleStreamEventOptions | undefined;
  isForegroundEvent: boolean;
  eventTurnId: string | undefined;
  terminalDisposition: ActiveTurnTerminalDisposition;
  flags: StreamEventFlags;
}

interface ManagedAgentBase {
  costRecords?: SessionCostRecords;
  archivedAt: string | null;
  instanceId?: string;
  inputSequence?: InputSequence;
  id: string;
  provider: AgentProvider;
  cwd: string;
  /**
   * Workspace this agent belongs to, stamped at creation. Independent of cwd:
   * cwd answers "where does it run", workspaceId answers "which workspace owns it".
   * Null/undefined for legacy agents created before ownership stamping.
   */
  workspaceId?: string;
  owner?: AgentOwner;
  capabilities: AgentCapabilityFlags;
  config: AgentSessionConfig;
  /** Explicit launch overrides, before per-opening hooks and daemon-owned variables. */
  launchEnv?: Record<string, string>;
  runtimeInfo?: AgentRuntimeInfo;
  createdAt: Date;
  updatedAt: Date;
  availableModes: AgentMode[];
  controls?: AgentOptionControl[];
  /** `config.json` defaults deep-merged with `config.providerOptions`; refreshed on every state emit. */
  effectiveOptions?: ProviderOptions;
  currentModeId: string | null;
  pendingPermissions: Map<string, AgentPermissionRequest>;
  bufferedPermissionResolutions: Map<
    string,
    Extract<AgentStreamEvent, { type: "permission_resolved" }>
  >;
  inFlightPermissionResponses: Set<string>;
  /** Requests the tool policy answered, whose resolution no client has to hear about. */
  policyAnsweredPermissions: Set<string>;
  /** Claims the next turn across a replacement or ready queued follow-up without falsifying raw lifecycle. */
  pendingTurnClaim: "replacement" | "queued_follow_up" | null;
  persistence: AgentPersistenceHandle | null;
  lastUserMessageAt: Date | null;
  activeTurnId: string | null;
  activeTurnStartedAt: Date | null;
  lastUsage?: AgentUsage;
  /** Provider-owned session metrics, replaced whole on every provider update. */
  sessionMetrics?: AgentMetric[];
  lastError?: string;
<<<<<<< HEAD
  /**
   * Display only (MULTIHOST-DESIGN §6): background jobs the session left running. Live, never
   * persisted, and never read by lifecycle, turns, waiters, admission or any policy.
   */
  backgroundWork?: AgentBackgroundWork | null;
=======
  lastSettledTurnId?: string | null;
  /**
   * Set when a timeline write the run did not wait for failed, so the history is missing items.
   * Kept as `lastError` and an error lifecycle through the turn's end; the next run clears it.
   */
  historySaveError?: string;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  attention: AttentionState;
  foregroundTurnWaiters: Set<ForegroundTurnWaiter>;
  finalizedForegroundTurnIds: Set<string>;
  unsubscribeSession: (() => void) | null;
  /**
   * Internal agents are hidden from listings and don't trigger notifications.
   */
  internal?: boolean;
  /**
   * Background agents are durable but hidden from default discovery and never raise attention.
   * Fixed at creation.
   */
  background?: boolean;
  /**
   * User-defined labels for categorizing agents (e.g., { surface: "workspace" }).
   */
  labels: Record<string, string>;
  /** Plugin-owned data. Paseo persists and forwards it and never reads a key. */
  metadata: AgentMetadata;
}

type ManagedAgentWithSession = ManagedAgentBase & {
  session: AgentSession;
};

type ManagedAgentInitializing = ManagedAgentWithSession & {
  lifecycle: "initializing";
  activeForegroundTurnId: null;
};

type ManagedAgentIdle = ManagedAgentWithSession & {
  lifecycle: "idle";
  activeForegroundTurnId: null;
};

type ManagedAgentRunning = ManagedAgentWithSession & {
  lifecycle: "running";
  activeForegroundTurnId: string | null;
};

type ManagedAgentError = ManagedAgentWithSession & {
  lifecycle: "error";
  activeForegroundTurnId: null;
  lastError: string;
};

type ManagedAgentClosed = ManagedAgentBase & {
  lifecycle: "closed";
  session: null;
  activeForegroundTurnId: null;
};

export type ManagedAgent =
  | ManagedAgentInitializing
  | ManagedAgentIdle
  | ManagedAgentRunning
  | ManagedAgentError
  | ManagedAgentClosed;

export interface AgentMetricsSnapshot {
  total: number;
  subscriptionCount: number;
  byLifecycle: Record<string, number>;
  withActiveForegroundTurn: number;
  timelineStats: {
    totalItems: number;
    maxItemsPerAgent: number;
  };
}

type ActiveManagedAgent =
  | ManagedAgentInitializing
  | ManagedAgentIdle
  | ManagedAgentRunning
  | ManagedAgentError;

type LiveManagedAgent = ActiveManagedAgent;
type AgentLabelPatch = Record<string, string | null>;
type AgentMetadata = Record<string, JsonValue>;

function attachManagedTurnIdentity(
  agent: ActiveManagedAgent,
  event: AgentStreamEvent,
  fromHistory: boolean,
): { event: AgentStreamEvent; turnId: string | undefined } {
  const existingTurnId = getAgentStreamEventTurnId(event);
  if (fromHistory || existingTurnId !== undefined) {
    return { event, turnId: existingTurnId };
  }
  switch (event.type) {
    case "turn_started": {
      const turnId =
        agent.activeForegroundTurnId ?? agent.activeTurnId ?? `autonomous-${randomUUID()}`;
      return { event: { ...event, turnId }, turnId };
    }
    case "turn_completed":
    case "turn_failed":
    case "turn_canceled": {
      const turnId = agent.activeForegroundTurnId ?? agent.activeTurnId ?? undefined;
      return turnId ? { event: { ...event, turnId }, turnId } : { event, turnId };
    }
    case "timeline": {
      // A notice with no open run is a display turn of its own.
      const turnId =
        agent.activeForegroundTurnId ??
        agent.activeTurnId ??
        (event.item.type === "notification" ? randomUUID() : undefined);
      return turnId ? { event: { ...event, turnId }, turnId } : { event, turnId };
    }
    default:
      return { event, turnId: undefined };
  }
}

function streamEventRecordsActivity({
  event,
  lifecycle,
}: {
  event: AgentStreamEvent;
  lifecycle: ActiveManagedAgent["lifecycle"];
}): boolean {
  // A reopened runtime can announce its thread and replay its token count without a turn.
  return (
    event.type !== "thread_started" && (event.type !== "usage_updated" || lifecycle === "running")
  );
}

function limitAgentStreamEventContent(event: AgentStreamEvent): AgentStreamEvent {
  return event.type === "timeline"
    ? { ...event, item: limitAgentTimelineItemContent(event.item) }
    : event;
}

interface WriteLabelsResult {
  record: StoredAgentRecord | null;
  live: boolean;
}

interface AgentMetadataPatch {
  title?: string;
  labels?: AgentLabelPatch;
  metadata?: Record<string, JsonValue | null>;
}

type SessionEventQueueItem =
  | ({ kind: "event" } & SessionEvent)
  | { kind: "barrier"; wait: Promise<unknown> };

const MAX_PROVIDER_SUBAGENT_TIMELINE_BATCH = 256;

const SYSTEM_ERROR_PREFIX = "[System Error]";
const HISTORY_SAVE_ERROR_PREFIX = "Conversation history could not be saved";

function normalizePersistenceForConfig(
  handle: AgentPersistenceHandle | null,
  config: AgentSessionConfig,
): AgentPersistenceHandle | null {
  if (!handle) {
    return null;
  }
  const {
    mcpServers: _launchMcpServers,
    pluginAppendSystemPrompt: _pluginAppendSystemPrompt,
    daemonAppendSystemPrompt: _daemonAppendSystemPrompt,
    ...metadata
  } = handle.metadata ?? {};
  return {
    ...handle,
    metadata: {
      ...metadata,
      cwd: config.cwd,
      ...(config.mcpServers ? { mcpServers: config.mcpServers } : {}),
    },
  };
}

interface SubscriptionRecord {
  callback: AgentSubscriber;
  agentId: string | null;
  includeInternal: boolean;
}

interface SteerEventBarrier {
  events: SessionEvent[];
}

const STARTING_OR_RUNNING: Set<AgentLifecycleStatus> = new Set(["initializing", "running"]);
const AgentIdSchema = z.guid();

// Not the protocol's isAgentBusy, which also counts what the agent waits on after its turn.
function isStartingOrRunning(status: AgentLifecycleStatus): boolean {
  return STARTING_OR_RUNNING.has(status);
}

function isTurnTerminalEvent(event: AgentStreamEvent): boolean {
  return (
    event.type === "turn_completed" ||
    event.type === "turn_failed" ||
    event.type === "turn_canceled"
  );
}

function abortMessage(reason: unknown, fallbackMessage: string): string {
  if (typeof reason === "string") return reason;
  if (reason instanceof Error) return reason.message;
  return fallbackMessage;
}

function createAbortError(signal: AbortSignal | undefined, fallbackMessage: string): Error {
  const message = abortMessage(signal?.reason, fallbackMessage);
  return Object.assign(new Error(message), { name: "AbortError" });
}

/** The user labels and plugin metadata an agent carries; both default to empty. */
function agentEntityData(source?: { labels?: Record<string, string>; metadata?: AgentMetadata }) {
  return { labels: source?.labels ?? {}, metadata: source?.metadata ?? {} };
}

// PASEO_WORKSPACE_ID lets an agent rename or archive its own workspace; several workspaces can
// share one cwd, so the agent can't work it out from PASEO_AGENT_CWD.
function agentIdentityEnv({
  agentId,
  cwd,
  opening,
}: {
  agentId: string;
  cwd: string;
  opening: { workspaceId?: string | null } | undefined;
}): Record<string, string> {
  const workspaceId = opening?.workspaceId;
  return {
    PASEO_AGENT_ID: agentId,
    PASEO_AGENT_CWD: cwd,
    ...(workspaceId ? { PASEO_WORKSPACE_ID: workspaceId } : {}),
  };
}

// Launch env and the registered agent must agree, or the next snapshot erases the stored workspace.
function resolveResumeWorkspaceId({
  options,
  record,
}: {
  options: { workspaceId?: string } | undefined;
  record: Pick<StoredAgentRecord, "workspaceId"> | null;
}): string | undefined {
  return options?.workspaceId ?? record?.workspaceId;
}

function validateAgentId(agentId: string, source: string): string {
  const result = AgentIdSchema.safeParse(agentId);
  if (!result.success) {
    throw new Error(`${source}: agentId must be a UUID`);
  }
  return result.data;
}

<<<<<<< HEAD
function applyLabelPatch(
  labels: Record<string, string>,
  patch: AgentLabelPatch,
  provider: AgentProvider,
): Record<string, string> {
  assertComputerUseLabels({ stored: { provider, labels }, updates: { labels: patch } });
  const nextLabels = { ...labels };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) {
      delete nextLabels[key];
    } else {
      nextLabels[key] = value;
    }
  }
  return nextLabels;
}

function buildExplicitTimelineSeedForRegister(
  now: Date,
  options:
    | {
        timeline?: AgentTimelineItem[];
        timelineRows?: AgentTimelineRow[];
        timelineNextSeq?: number;
        createdAt?: Date;
        updatedAt?: Date;
      }
    | undefined,
): SeedAgentTimelineOptions | null {
  const hasTimeline = Boolean(options?.timeline?.length);
  const hasTimelineRows = Boolean(options?.timelineRows?.length);
  const hasTimelineNextSeq = options?.timelineNextSeq !== undefined;
  if (!hasTimeline && !hasTimelineRows && !hasTimelineNextSeq) {
    return null;
  }
=======
function toTimelineEntry(event: Extract<AgentStreamEvent, { type: "timeline" }>): TimelineEntry {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  return {
    item: event.item,
    provider: event.provider,
    ...(event.timestamp ? { timestamp: event.timestamp } : {}),
  };
}

/** The live event that publishes a row committed from provider history. */
function historyEvent(provider: AgentProvider, commit: TimelineCommit): AgentStreamEvent {
  return {
    type: "timeline",
    provider,
    item: commit.row.item,
    ...(commit.row.turnMetrics ? { turnMetrics: commit.row.turnMetrics } : {}),
  };
}

function projectImportedTimelineEntries(
  provider: AgentProvider,
  entries: readonly ImportedTimelineEntry[],
): TimelineEntry[] {
  const projected: TimelineEntry[] = [];
  // Finds the footer row a turn's stats belong on, by the same rule live turns use.
  const projection = new TimelineProjection();
  for (const entry of entries) {
    for (const item of projectAgentMessages(entry.item)) {
      const timelineEntry: TimelineEntry = {
        item,
        provider,
        ...(entry.timestamp ? { timestamp: entry.timestamp } : {}),
      };
      projected.push(timelineEntry);
      projection.append({
        seq: projected.length,
        timestamp: entry.timestamp ?? "",
        item,
      });
    }
    if (entry.turnMetrics) {
      const metrics = sanitizeAgentMetrics(entry.turnMetrics);
      if (metrics.length > 0) {
        const footer = projection.stampTurnMetrics(metrics);
        if (footer) {
          projected[footer.seqEnd - 1] = {
            ...projected[footer.seqEnd - 1],
            turnMetrics: metrics,
          };
        }
      }
    }
  }
  return projected;
}

function resolveImportedAgentTitle(
  config: AgentSessionConfig,
  entries: readonly Pick<TimelineEntry, "item">[],
): string | null {
  const initialPrompt = getFirstUserMessageTextFromEntries(entries);
  if (!initialPrompt) {
    return null;
  }
  const { explicitTitle, provisionalTitle } = resolveCreateAgentTitles({
    configTitle: config.title,
    initialPrompt,
  });
  return explicitTitle ?? provisionalTitle ?? null;
}

function getFirstUserMessageTextFromEntries(
  entries: readonly Pick<TimelineEntry, "item">[],
): string | null {
  for (const entry of entries) {
    const item = entry.item;
    if (item.type !== "user_message") {
      continue;
    }
    const text = item.text.trim();
    if (text) {
      return text;
    }
  }
  return null;
}

function shouldDetachFromArchivedParent(
  parent: Pick<StoredAgentRecord, "workspaceId">,
  child: StoredAgentRecord,
): boolean {
  const isCrossWorkspace =
    parent.workspaceId !== undefined &&
    child.workspaceId !== undefined &&
    parent.workspaceId !== child.workspaceId;
  return isCrossWorkspace || hasOpenAgentTab(child.labels);
}

function detachedAgentLabelPatch(labels: Record<string, string>): AgentLabelPatch {
  const patch: AgentLabelPatch = {
    [PARENT_AGENT_ID_LABEL]: null,
    [PARENT_SERVER_ID_LABEL]: null,
  };
  for (const label of Object.keys(labels)) {
    if (isOpenAgentTabLabel(label)) {
      patch[label] = null;
    }
  }
  return patch;
}

/**
 * The configuration a quiet MCP refresh would apply, or null when the changes name a key outside
 * this API's authority (daemon-injected tools and prototype keys).
 */
function mcpRefreshConfig(
  config: AgentSessionConfig,
  changes: AgentMcpRefreshInput["changes"],
  toolPolicy: AgentMcpRefreshInput["toolPolicy"],
): AgentSessionConfig | null {
  if (
    Object.keys(changes).some((key) =>
      ["paseo", "__proto__", "constructor", "prototype"].includes(key),
    )
  ) {
    return null;
  }
  const mcpServers = { ...config.mcpServers };
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) delete mcpServers[name];
    else mcpServers[name] = value;
  }
  // Omitted preserves the saved policy; null clears it. Adopting a capability on a
  // retained session needs both halves — the server entry and the preapproval —
  // applied together, or the resumed session sees a policy it cannot honour.
  const nextConfig: AgentSessionConfig = { ...config, mcpServers };
  if (toolPolicy === null) delete nextConfig.toolPolicy;
  else if (toolPolicy !== undefined) nextConfig.toolPolicy = toolPolicy;
  return nextConfig;
}

// An unexpected rotation failure is otherwise reported only as "rotation_failed"; keep the first frames.
function logRotationFailure(error: unknown): void {
  if (error instanceof QuietMcpRefreshRefusal) return;
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.warn(`[context-rotation] failed: ${detail.split("\n").slice(0, 4).join(" | ")}`);
}

function matchesContextPersistence(
  session: AgentSession,
  original: AgentPersistenceHandle,
  fresh: boolean,
): boolean {
  const next = session.describePersistence();
  return (
    session.provider === original.provider &&
    next?.provider === original.provider &&
    Boolean(next?.sessionId) &&
    (fresh ? next?.sessionId !== original.sessionId : next?.sessionId === original.sessionId)
  );
}

function resolveTrustedPlugins(plugins: TrustedPlugins | undefined): TrustedPlugins {
  return plugins ?? new TrustedPlugins();
}

interface CascadeArchiveAdmission {
  parentId: string;
  detach: boolean;
  handle?: TrustedOperationHandle;
}
type CascadeArchivePlan = Map<string, CascadeArchiveAdmission>;

// FULCRA(orchestration): the main assistant label follows the controller's seat bindings; a new chat (a fork, a
// `paseo run --label`) never starts with it. The controller sets it on the seat holder after the seat is held.
function withoutSeatLabel(options: CreateAgentOptions): CreateAgentOptions {
  if (!options.labels || !Object.hasOwn(options.labels, SEAT_LABEL)) return options;
  const { [SEAT_LABEL]: _dropped, ...labels } = options.labels;
  return { ...options, labels };
}

function chooseObservedWake(
  nativeOwner: FinishNotice | null,
  ownedPermission: FinishNotice | null,
  parentId: string,
  index: number,
  directWakeUsed: boolean,
): { direct: boolean; suppressWake: boolean; wakeMessageId?: string } {
  if (ownedPermission?.parentId === parentId)
    return {
      direct: false,
      suppressWake: true,
      wakeMessageId: `${ownedPermission.messageId}:permission:${index}`,
    };
  const direct = nativeOwner?.parentId === parentId;
  if (!direct || !nativeOwner) return { direct: false, suppressWake: false };
  return {
    direct: true,
    suppressWake: directWakeUsed,
    wakeMessageId: directWakeUsed ? `${nativeOwner.messageId}:${index}` : nativeOwner.messageId,
  };
}

/**
 * How long an archived internal agent stays readable by id. Storage plays this
 * role for public agents; internal agents never reach it, and a one-shot helper
 * can finish and auto-archive before its creator's `waitForFinish` arrives.
 */
const RETIRED_INTERNAL_AGENT_TTL_MS = 10 * 60 * 1000;
const RETIRED_INTERNAL_AGENT_LIMIT = 500;

export interface RetiredInternalAgent {
  record: ArchivedStoredAgentRecord;
  lastMessage: string | null;
}

function toPersistenceHandle(
  stored: NonNullable<StoredAgentRecord["persistence"]>,
): AgentPersistenceHandle {
  return {
    provider: stored.provider,
    sessionId: stored.sessionId,
    ...(stored.nativeHandle !== undefined ? { nativeHandle: stored.nativeHandle } : {}),
    ...(stored.metadata ? { metadata: stored.metadata } : {}),
  };
}

function toResumeConfigFromStored(storedRecord: StoredAgentRecord): AgentSessionConfig {
  return {
    provider: storedRecord.provider,
    cwd: storedRecord.cwd,
    modeId: storedRecord.lastModeId ?? storedRecord.config?.modeId ?? undefined,
    model: storedRecord.config?.model ?? undefined,
    thinkingOptionId: storedRecord.config?.thinkingOptionId ?? undefined,
    providerOptions: storedRecord.config?.providerOptions ?? undefined,
    toolPolicy: storedRecord.config?.toolPolicy ?? undefined,
    systemPrompt: storedRecord.config?.systemPrompt ?? undefined,
    mcpServers: storedRecord.config?.mcpServers ?? undefined,
  };
}

function toResumeOptionsFromStored(storedRecord: StoredAgentRecord) {
  return {
    createdAt: new Date(storedRecord.createdAt),
    updatedAt: new Date(storedRecord.updatedAt),
    lastUserMessageAt: storedRecord.lastUserMessageAt
      ? new Date(storedRecord.lastUserMessageAt)
      : null,
    labels: storedRecord.labels,
    metadata: storedRecord.metadata,
    workspaceId: storedRecord.workspaceId,
    owner: storedRecord.owner,
    background: storedRecord.background,
    attention: extractAttention(storedRecord),
    lastSettledTurnId: storedRecord.lastSettledTurnId ?? null,
    approveProjectResources: !storedRecord.archivedAt,
  };
}

function buildSwitchTargetSessionConfig(
  input: SwitchAgentProviderInput,
  source: {
    cwd: string;
    baseConfig: Partial<AgentSessionConfig> | StoredAgentRecord["config"] | undefined;
    internal: boolean;
    persistedTitle: string | null;
  },
): AgentSessionConfig {
  return stripInternalPaseoMcpServer({
    provider: input.toProvider,
    cwd: source.cwd,
    ...(input.model ? { model: input.model } : {}),
    ...(input.modeId ? { modeId: input.modeId } : {}),
    ...(input.thinkingOptionId ? { thinkingOptionId: input.thinkingOptionId } : {}),
    ...(input.providerOptions ? { providerOptions: input.providerOptions } : {}),
    ...(source.baseConfig?.toolPolicy ? { toolPolicy: source.baseConfig.toolPolicy } : {}),
    ...(source.baseConfig?.systemPrompt ? { systemPrompt: source.baseConfig.systemPrompt } : {}),
    ...(source.baseConfig?.mcpServers ? { mcpServers: source.baseConfig.mcpServers } : {}),
    ...(source.internal ? { internal: true } : {}),
    ...(source.persistedTitle ? { title: source.persistedTitle } : {}),
  });
}

function buildInitialRegisterPersistOptions(
  title: string | null,
  previousSessions: AgentPersistenceHandle[] | undefined,
): { title: string | null; previousSessions?: AgentPersistenceHandle[] } {
  return previousSessions !== undefined ? { title, previousSessions } : { title };
}

function extractSwitchSourceFromLive(
  live: ActiveManagedAgent,
  storedRecord: StoredAgentRecord | null,
) {
  return {
    fromProvider: live.provider,
    fromPersistence: live.persistence ?? null,
    fromModel: live.runtimeInfo?.model ?? live.config.model ?? null,
    cwd: live.cwd,
    workspaceId: live.workspaceId,
    labels: live.labels,
    metadata: live.metadata,
    owner: live.owner,
    background: live.background,
    launchEnv: live.launchEnv,
    createdAt: live.createdAt,
    lastUserMessageAt: live.lastUserMessageAt,
    baseConfig: live.config as Partial<AgentSessionConfig>,
    internal: Boolean(live.internal || storedRecord?.internal),
    titleCandidate: live.config.title ?? storedRecord?.title ?? undefined,
    storedTitle: storedRecord?.title ?? null,
  };
}

function extractSwitchSourceFromStored(storedRecord: StoredAgentRecord) {
  return {
    fromProvider: storedRecord.provider,
    fromPersistence: storedRecord.persistence
      ? toPersistenceHandle(storedRecord.persistence)
      : null,
    fromModel: storedRecord.runtimeInfo?.model ?? storedRecord.config?.model ?? null,
    cwd: storedRecord.cwd,
    workspaceId: storedRecord.workspaceId,
    labels: storedRecord.labels ?? {},
    metadata: storedRecord.metadata ?? {},
    owner: storedRecord.owner,
    background: storedRecord.background ?? false,
    launchEnv: storedRecord.launchEnv,
    createdAt: new Date(storedRecord.createdAt),
    lastUserMessageAt: storedRecord.lastUserMessageAt
      ? new Date(storedRecord.lastUserMessageAt)
      : null,
    baseConfig: storedRecord.config ?? undefined,
    internal: Boolean(storedRecord.internal),
    titleCandidate: storedRecord.title ?? undefined,
    storedTitle: storedRecord.title ?? null,
  };
}

const PROVIDER_AVAILABILITY_TTL_MS = 60_000;
const PROVIDER_AVAILABILITY_ERROR_TTL_MS = 10_000;

export class AgentManager {
  readonly trustedPlugins: TrustedPlugins;
  private readonly reportRegistry?: NativeReportRegistry;
  private readonly reportLaunches = new Map<
    string,
    {
      origin: NativeReportOrigin;
      identity: NativeReportIdentity | null;
      instanceId: string | null;
      witness: string;
    }
  >();
  private readonly nativeFinishWaiters = new Map<
    string,
    { remaining: number | null; resolve: (outcome: "delivered" | "refused" | "uncertain") => void }
  >();
  private readonly nativeFinishOutcomes = new Map<string, "delivered" | "refused" | "uncertain">();

  waitForNativeFinishOutcome(
    childId: string,
    parentId: string,
  ): Promise<"delivered" | "refused" | "uncertain"> {
    const key = JSON.stringify([childId, parentId]);
    const outcome = this.nativeFinishOutcomes.get(key);
    if (outcome) return Promise.resolve(outcome);
    return new Promise((complete) => {
      this.nativeFinishWaiters.set(key, { remaining: null, resolve: complete });
    });
  }

  private finishNativeWake(
    childId: string,
    parentId: string,
    outcome: "delivered" | "refused" | "uncertain",
  ): void {
    const key = JSON.stringify([childId, parentId]);
    const waiter = this.nativeFinishWaiters.get(key);
    if (outcome === "refused" && waiter?.remaining !== null && waiter?.remaining !== undefined) {
      if (--waiter.remaining > 0) return;
    }
    if (!this.nativeFinishOutcomes.has(key)) {
      if (this.nativeFinishOutcomes.size >= 256)
        this.nativeFinishOutcomes.delete(this.nativeFinishOutcomes.keys().next().value!);
      this.nativeFinishOutcomes.set(key, outcome);
    }
    if (!waiter) return;
    this.nativeFinishWaiters.delete(key);
    waiter.resolve(outcome);
  }

  private prepareNativeReportLaunch(agentId: string) {
    if (!this.reportRegistry) return undefined;
    if (!this.reportLaunches.has(agentId) && this.reportLaunches.size >= 256)
      throw new Error("Native report launch resource limit");
    const launch: {
      origin: NativeReportOrigin;
      identity: NativeReportIdentity | null;
      instanceId: string | null;
      witness: string;
    } = {
      origin: createNativeReportOrigin(() => {
        // FULCRA(FU-657): a closed agent leaves the live map; it gets the upstream "not live" error.
        if (!this.agents.has(agentId)) throw new Error(`Agent is not live: ${agentId}`);
        const current = this.currentReportIdentity(agentId);
        if (
          this.reportLaunches.get(agentId) !== launch ||
          !current ||
          current.instanceId !== launch.instanceId
        )
          throw new Error("Native report launch replaced or unavailable");
        // Claude supplies its first native id during the first turn, after registration.
        // Bind once to the registered runtime; never adopt a different launch or native id.
        launch.identity ??= current;
        if (JSON.stringify(current) !== JSON.stringify(launch.identity))
          throw new Error("Native report launch replaced or unavailable");
        return launch.identity;
      }),
      identity: null,
      instanceId: null,
      witness: randomUUID(),
    };
    this.reportLaunches.set(agentId, launch);
    return launch;
  }

  /** HTTP authentication must already have passed; this extra witness binds the particular native launch only. */
  nativeReportMcpOrigin(agentId: string | undefined, witness: string | undefined) {
    if (!witness) return undefined;
    const launch = agentId ? this.reportLaunches.get(agentId) : undefined;
    if (!launch || launch.witness !== witness) throw new Error("Native MCP launch witness refused");
    // Providers discover MCP tools before registration supplies the native identity.
    // The witness binds discovery to this launch. Tool calls validate the current native identity.
    return forkNativeReportOrigin(launch.origin);
  }

  captureManagedArtifactInvocation(
    origin: NativeReportOrigin,
    raw: unknown,
    signal?: AbortSignal,
  ): NativeArtifactInvocation {
    const input = NativeArtifactProduceInputSchema.parse(structuredClone(raw));
    const source = requireNativeReportOrigin(origin);
    const agent = this.requireSessionAgent(source.agentId),
      provider = agent.session;
    const turn = agent.activeForegroundTurnId;
    const registry = this.reportRegistry;
    if (!turn || !registry || !this.nativeReceipts)
      throw new Error("Active registered native artifact invocation required");
    const relation = registry.requireParent(source, input.scope);
    const permit = registry.captureArtifactTool(source, input.scope);
    const sequence = this.trustedPlugins.requireSequence(source.agentId);
    const guard = () => {
      signal?.throwIfAborted();
      permit();
      const current = this.trustedPlugins.requireSequence(source.agentId);
      if (
        !this.acceptingAgentRegistrations ||
        this.agents.get(source.agentId) !== agent ||
        agent.session !== provider ||
        agent.activeForegroundTurnId !== turn ||
        agent.archivedAt ||
        current.boot !== sequence.boot ||
        current.humanAt !== sequence.humanAt ||
        nativeEvidenceDigest(requireNativeReportOrigin(origin)) !== nativeEvidenceDigest(source) ||
        nativeEvidenceDigest(this.currentReportIdentity(source.agentId)) !==
          nativeEvidenceDigest(source) ||
        nativeEvidenceDigest(registry.requireParent(source, input.scope)) !==
          nativeEvidenceDigest(relation)
      )
        throw new Error("Original artifact invocation changed");
    };
    guard();
    const bytes = Buffer.from(input.text, "utf8");
    if (bytes.length < 1 || bytes.length > 128 * 1024)
      throw new Error("Managed output byte limit exceeded");
    const operationDigest = nativeEvidenceDigest({
      purpose: "declared-output",
      agentId: source.agentId,
      native: source.sessionId,
      turn,
      operationId: input.operationId,
    });
    const id = `${operationDigest.slice(0, 8)}-${operationDigest.slice(8, 12)}-4${operationDigest.slice(13, 16)}-8${operationDigest.slice(17, 20)}-${operationDigest.slice(20, 32)}`;
    const at = Date.now();
    const body = {
      version: 4 as const,
      recordType: "native_managed_artifact_attempt" as const,
      source,
      sourceEpoch: relation.sourceEpoch,
      recipient: relation.parent,
      recipientEpoch: relation.parentEpoch,
      completionBodyDigest: nativeEvidenceDigest(input),
      artifactReservation: {
        size: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      },
      entry: { id, operationDigest, scope: input.scope, at, expiresAt: at + 6 * 60 * 60 * 1000 },
    };
    const claim = ManagedArtifactClaimSchema.parse({
      ...body,
      bytes: 4096,
      fingerprint: nativeEvidenceDigest(body),
    });
    return createNativeArtifactInvocation({
      input,
      claim,
      requireCurrent: guard,
      origin,
      identity: source,
    });
  }

  async produceManagedArtifact(handle: NativeArtifactInvocation) {
    const captured = consumeNativeArtifactInvocation(handle);
    if (!this.nativeReceipts) throw new Error("Native artifact ledger unavailable");
    const record = await this.nativeReceipts.produceDeclaredArtifact(
      captured.claim,
      Buffer.from(captured.input.text, "utf8"),
      captured.requireCurrent,
    );
    captured.requireCurrent();
    const result = bindReportPublication(
      NativeArtifactProduceOutputSchema.parse({
        id: record.entry.id,
        scope: record.entry.scope,
        metadataCommitted: true,
        basis: "host_materialized_declared_output",
        contentReadAvailable: false,
      }),
      captured.requireCurrent,
    );
    rememberNativeReportPublication(captured.origin, result);
    return result;
  }

  async captureNativeReportCreation(origin: NativeReportOrigin): Promise<NativeReportCreation> {
    if (!this.reportRegistry) throw new Error("Native report registration unavailable");
    const parent = requireNativeReportOrigin(origin);
    return this.reportRegistry.captureHostCreation(parent, () => {
      if (JSON.stringify(requireNativeReportOrigin(origin)) !== JSON.stringify(parent))
        throw new Error("Native report creator changed");
    });
  }

  /** A native finish link is useful only when its parent can accept the queued wake. */
  async captureNativeReportCreationForFinish(
    origin: NativeReportOrigin,
  ): Promise<NativeReportCreation | undefined> {
    const parent = requireNativeReportOrigin(origin);
    const agent = this.agents.get(parent.agentId);
    if (!agent?.session || !supportsNativeQueuedProvider(agent.session)) return undefined;
    const rates = this.intercomRates;
    if (!rates) return undefined;
    const current = () => {
      if (JSON.stringify(requireNativeReportOrigin(origin)) !== JSON.stringify(parent))
        throw new Error("Native report creator changed");
    };
    const settings = await rates.snapshot(current);
    current();
    if (!settings.initialized || !settings.settings?.report) return undefined;
    return this.captureNativeReportCreation(origin);
  }

  private intercomRates?: IntercomRates;
  private readonly nativeReportTurns = new Set<string>();
  private readonly nativeQuotaLimitEpisodes = new WeakMap<ActiveManagedAgent, string>();

  private createReportRegistry(
    file: string | undefined,
    grantDirectory: string | undefined,
  ): NativeReportRegistry | undefined {
    if (!file) return undefined;
    const rates = new IntercomRates(`${file}.rates.json`);
    registerNativeIntercomRates(this.trustedPlugins.management, rates);
    this.intercomRates = rates;
    const registry = new NativeReportRegistry(
      file,
      (agentId) =>
        this.currentReportIdentity(agentId, this.labelReportCapture.getStore() === agentId),
      10000,
      grantDirectory,
    );
    registerNativeReportRegistry(this.trustedPlugins.management, registry);
    registerOwnerReportRead(
      this.trustedPlugins.management,
      registry,
      (id) => this.currentReportIdentity(id),
      () => this.nativeReceipts,
    );
    registerOwnerEvidenceRead(
      this.trustedPlugins.management,
      registry,
      (id) => this.currentReportIdentity(id),
      () => this.nativeReceipts,
    );
    registerOwnerArtifactContent(
      this.trustedPlugins.management,
      registry,
      (id) => this.currentReportIdentity(id),
      () => this.nativeReceipts,
    );
    registerOwnerManagedArtifactRead(
      this.trustedPlugins.management,
      registry,
      (id) => this.currentReportIdentity(id),
      () => this.nativeReceipts,
    );
    this.trustedPlugins.management.registerOwnerHandler(
      "intercom-status",
      async (command, owner) => {
        const { agentId } = IntercomStatusInputSchema.parse(command.input);
        owner.requireOwner();
        const identity = this.currentReportIdentity(agentId);
        const guard = () => {
          owner.requireOwner();
          if (JSON.stringify(this.currentReportIdentity(agentId)) !== JSON.stringify(identity))
            throw new Error("Native intercom status identity changed");
        };
        const snapshot = await rates.snapshot(guard);
        guard();
        const registration = identity ? await registry.ownerStatus(identity, guard) : null;
        guard();
        const agent = this.agents.get(agentId);
        return IntercomStatusSchema.parse({
          version: 1,
          identity,
          registration,
          settingsInitialized: snapshot.initialized,
          queueAvailable:
            !!identity &&
            snapshot.initialized &&
            !!agent?.session &&
            supportsNativeQueuedProvider(agent.session),
          reportLinked:
            !!identity &&
            !!registration?.parent &&
            registry.ownsFinish(identity, registration.parent.agentId),
          supportedProviders: ["codex"],
        });
      },
    );
    this.trustedPlugins.management.registerHandoffObserver((sourceId, operationId) => {
      const source = this.currentReportIdentity(sourceId);
      if (!source || !this.nativeReceipts) return undefined;
      try {
        const batches = registry.captureLifecycleReports(
          source,
          "handoff",
          operationId,
          Date.now(),
        );
        return () => {
          if (JSON.stringify(this.currentReportIdentity(sourceId)) !== JSON.stringify(source))
            return;
          for (const batch of batches)
            void this.collectNativeReport(batch).catch(() => {
              this.logger.warn({ kind: "handoff" }, "Native handoff metadata admission refused");
            });
        };
      } catch {
        return undefined;
      }
    });
    return registry;
  }

  private reportLifecycleBusy(agentId: string, allowLabelMutation: boolean): boolean {
    return (
      this.inFlightAgentCloses.has(agentId) ||
      (this.lifecycleMutationTails.has(agentId) && !allowLabelMutation) ||
      this.mcpRefreshes.has(agentId)
    );
  }

  /** Host-private identity fence. No caller labels, credentials, mode or human cursor affect reports. */
  private currentReportIdentity(
    agentId: string,
    allowLabelMutation = false,
  ): NativeReportIdentity | null {
    const agent = this.agents.get(agentId);
    if (
      !this.acceptingAgentRegistrations ||
      !agent?.session ||
      !agent.instanceId ||
      agent.archivedAt ||
      agent.lifecycle === "initializing" ||
      agent.pendingReplacement ||
      this.reportLifecycleBusy(agentId, allowLabelMutation)
    )
      return null;
    try {
      // Provider id is synchronous and current; persisted/runtime projections may lag a replacement.
      // All three handles must agree. Never transfer a registered old identity to a new native id.
      const nativeId = agent.session.id;
      const handle = agent.session.describePersistence();
      // FULCRA(FU-657): since upstream #8393 a new Codex thread has no persistence handle and no
      // runtime session id until Codex announces its first turn. An absent id is not another id:
      // a handle that exists must still name this native id, and a stale one still refuses.
      if (
        !nativeId ||
        (handle !== null &&
          (handle.provider !== agent.provider || handle.sessionId !== nativeId)) ||
        (agent.persistence?.sessionId ?? nativeId) !== nativeId ||
        (agent.runtimeInfo?.sessionId ?? nativeId) !== nativeId
      )
        return null;
      const sequence = this.trustedPlugins.requireSequence(agentId);
      return {
        agentId,
        instanceId: agent.instanceId,
        sessionId: nativeId,
        boot: sequence.boot,
      };
    } catch {
      return null;
    }
  }
  private captureReportRelaunch(agentId: string, contextRotation = false, labelMutation = false) {
    const source = this.currentReportIdentity(agentId, labelMutation);
    const original = this.agents.get(agentId);
    if (!source || !original?.session || !this.reportRegistry) return undefined;
    const admission = this.readMcpRefreshAdmission(original);
    if (!admission.allowed || ["unmanaged", "unavailable"].includes(admission.revision))
      return undefined;
    let commit: ReturnType<NativeReportRegistry["captureRelaunch"]>;
    try {
      if (contextRotation)
        commit = this.reportRegistry.captureContextRotation(source, admission.revision);
      else if (labelMutation)
        commit = this.labelReportCapture.run(agentId, () =>
          this.reportRegistry!.captureRelaunch(source, admission.revision),
        );
      else commit = this.reportRegistry.captureRelaunch(source, admission.revision);
    } catch {
      return undefined;
    } // Unknown legacy registrations cannot be adopted by refresh.
    const sequence = this.trustedPlugins.requireSequence(agentId);
    const cursor = { boot: sequence.boot, humanAt: sequence.humanAt };
    const requireAdmission = (agent: ActiveManagedAgent) => {
      const current = this.trustedPlugins.requireSequence(agentId);
      const fresh = this.readMcpRefreshAdmission(agent);
      if (
        current.boot !== cursor.boot ||
        current.humanAt !== cursor.humanAt ||
        !fresh.allowed ||
        fresh.revision !== admission.revision
      )
        throw new Error("Exact native relaunch intent changed");
    };
    return {
      beforeClose: () => {
        if (
          this.agents.get(agentId) !== original ||
          original.session.id !== source.sessionId ||
          original.session.describePersistence()?.sessionId !== source.sessionId ||
          original.persistence?.sessionId !== source.sessionId ||
          original.runtimeInfo?.sessionId !== source.sessionId
        )
          throw new Error("Captured native relaunch source changed");
        requireAdmission(original);
      },
      finish: async () => {
        await this.lifecycleMutationTails.get(agentId);
        const next = this.requireSessionAgent(agentId);
        const identity = this.currentReportIdentity(agentId);
        if (!identity) throw new Error("Native relaunch identity unavailable");
        const guard = () => {
          const fresh = this.currentReportIdentity(agentId);
          if (
            this.agents.get(agentId) !== next ||
            JSON.stringify(fresh) !== JSON.stringify(identity)
          )
            throw new Error("Native relaunch replacement changed");
          requireAdmission(next);
        };
        guard();
        await commit(identity, guard);
        guard();
        const launch = this.reportLaunches.get(agentId);
        if (launch) launch.identity = identity;
      },
    };
  }

  private nativeReceipts?: MessageReceipts;
  private readonly drainingMessages = new Set<string>();

  /** Attach the existing websocket ledger once; there is no second queue owner. */
  setNativeMessageReceipts(receipts: MessageReceipts): void {
    if (this.nativeReceipts && this.nativeReceipts !== receipts)
      throw new Error("Native receipt owner changed");
    if (!this.nativeReceipts)
      registerNativeReceiptMaintenance(this.trustedPlugins.management, receipts);
    this.nativeReceipts = receipts;
  }

  async prepareNativeArchiveObservation(): Promise<void> {
    await this.nativeReceipts?.prepareArchiveObservation();
  }

  nativeArchivePending(agentId: string): number | null {
    return this.nativeReceipts ? this.nativeReceipts.archivePending(agentId) : 0;
  }

  async nativeFinishReceiptStatus(messageId: string) {
    return this.nativeReceipts?.reportWakeStatus(messageId) ?? "missing";
  }

  hasSubmittedFinishMessageNow(parentId: string, messageId: string): boolean {
    if (!this.agents.has(parentId)) return false;
    return this.timelineStore.getSubmittedUserMessage(parentId, messageId) !== null;
  }

  /** Queue recovery reads prompt identities without loading tool payloads or assistant text. */
  async getSubmittedMessageIds(agentId: string): Promise<Set<string>> {
    this.requireAgent(agentId);
    const store = this.durableTimelineStore;
    const rows = store
      ? await (store.getCommittedPromptRows?.(agentId) ?? store.getCommittedRows(agentId))
      : this.timelineStore.getRows(agentId);
    return new Set(
      rows.flatMap((row) => {
        if (row.item.type === "user_message")
          return [row.item.clientMessageId, row.item.messageId].filter((id): id is string =>
            Boolean(id),
          );
        const agentMessageId = submittedToolMessageId(row.item);
        return agentMessageId ? [agentMessageId] : [];
      }),
    );
  }

  /** Native catalog read/consume domain only. The launch witness is not an action credential. */
  async nativeReportInbox(origin: NativeReportOrigin, eventId?: string) {
    if (!this.reportRegistry || !this.nativeReceipts)
      throw new Error("Native report inbox unavailable");
    const identity = requireNativeReportOrigin(origin);
    const reader = this.reportRegistry.readerForNativeIdentity(identity);
    const result =
      eventId === undefined
        ? await this.nativeReceipts.reportInbox(reader)
        : await this.nativeReceipts.consumeReport(reader, eventId);
    requireNativeReportOrigin(origin);
    checkReportPublication(result);
    rememberNativeReportPublication(origin, result);
    return result;
  }

  /** Owned controller pipe only; reports never enter management or action dispatch. */
  reportInboxRequest(input: unknown) {
    if (!this.reportRegistry || !this.nativeReceipts || !this.acceptingAgentRegistrations)
      throw new Error("Native report inbox unavailable");
    return new NativeReportInbox(this.reportRegistry, this.nativeReceipts).request(input);
  }

  /** Registry-branded host events only. Action provenance cannot mint this report purpose. */
  private collectNativeReport(
    batch: NativeReportBatch,
    onWake?: (outcome: "delivered" | "refused" | "cancelled" | "uncertain") => void,
    wakeMessageId?: string,
    suppressWake = false,
  ) {
    const receipts = this.nativeReceipts;
    const rates = this.intercomRates;
    if (!receipts || !rates) throw new Error("Native report delivery unavailable");
    return receipts.collectReport(
      batch,
      (currentBatch, messageId) => {
        const snapshot = requireNativeReportBatch(currentBatch).data;
        const target = this.requireSessionAgent(snapshot.parent.agentId);
        const provider = target.session;
        const notice = "Native report metadata is available in supervisor_inbox.";
        let rateCheck: (() => void) | undefined;
        const authorize = () => {
          requireNativeReportBatch(currentBatch);
          if (wakeMessageId) {
            const sourceId = snapshot.members[0]?.source.agentId;
            const owned = sourceId ? this.registry?.getCached(sourceId)?.finishNotice : undefined;
            if (owned?.messageId === wakeMessageId && owned.deliveredBy === "report-up")
              throw new Error("Ordinary finish notice already delivered");
          }
          const identity = this.currentReportIdentity(snapshot.parent.agentId);
          if (
            !identity ||
            this.agents.get(snapshot.parent.agentId) !== target ||
            target.session !== provider ||
            identity.instanceId !== snapshot.parent.instanceId ||
            identity.sessionId !== snapshot.parent.sessionId ||
            identity.boot !== snapshot.parent.boot
          )
            throw new Error("Native report recipient identity changed");
          rateCheck?.();
        };
        const principal = {
          parent: snapshot.parent,
          parentEpoch: snapshot.parentEpoch,
          digest: snapshot.digest,
        };
        return {
          agentId: snapshot.parent.agentId,
          messageId,
          request: notice,
          principal,
          boot: snapshot.parent.boot,
          attachmentBytes: 0,
          reportBatch: currentBatch,
          ...(onWake
            ? {
                observe: (receipt: NativeMessageReceipt) => {
                  if (
                    receipt.state === "delivered" ||
                    receipt.state === "refused" ||
                    receipt.state === "cancelled" ||
                    receipt.state === "uncertain"
                  )
                    onWake(receipt.state);
                },
              }
            : {}),
          authorize,
          canDispatch: () => {
            authorize();
            return !suppressWake && supportsNativeQueuedProvider(provider);
          },
          prepareDispatch: async () => {
            rateCheck = await rates.reserve(
              messageId,
              "report",
              snapshot.parent.agentId,
              principal,
              () => {
                requireNativeReportBatch(currentBatch);
                const identity = this.currentReportIdentity(snapshot.parent.agentId);
                if (
                  !identity ||
                  identity.sessionId !== snapshot.parent.sessionId ||
                  identity.instanceId !== snapshot.parent.instanceId ||
                  identity.boot !== snapshot.parent.boot ||
                  this.agents.get(snapshot.parent.agentId) !== target ||
                  target.session !== provider
                )
                  throw new Error("Native report rate identity changed");
              },
            );
            authorize();
          },
          start: async (finalCheck: () => void) =>
            this.trustedPlugins.daemon(async () => {
              authorize();
              const capability = createNativeQueuedDispatch(() => {
                if (target.pendingPermissions.size > 0 || !supportsNativeQueuedProvider(provider))
                  throw new Error("Native report dispatch boundary changed");
                authorize();
                finalCheck();
              });
              const iterator = this.streamAgent(snapshot.parent.agentId, notice, {
                clientMessageId: messageId.startsWith(FINISH_NOTIFICATION_MESSAGE_PREFIX)
                  ? messageId
                  : `${FINISH_NOTIFICATION_MESSAGE_PREFIX}${messageId}`,
                [NATIVE_QUEUED_FINAL]: capability,
              });
              this.nativeReportTurns.add(snapshot.parent.agentId);
              try {
                await iterator.next();
              } catch (error) {
                this.nativeReportTurns.delete(snapshot.parent.agentId);
                const accepted = nativeQueuedAcceptance(capability);
                if (accepted) return accepted;
                throw error;
              }
              const accepted = nativeQueuedAcceptance(capability);
              void (async () => {
                for await (const event of iterator) void event;
              })()
                .catch(() => {})
                .finally(() => {
                  this.nativeReportTurns.delete(snapshot.parent.agentId);
                });
              if (!accepted) throw new Error("Native report provider acceptance unavailable");
              return accepted;
            }),
        };
      },
      (agentId) => this.scheduleNativeMessages(agentId),
      wakeMessageId,
    );
  }

  /** Native verified links alone suppress legacy transcript-bearing finish delivery. */
  nativeReportOwnsFinish(childId: string, parentId: string): boolean {
    const source = this.currentReportIdentity(childId);
    return !!source && this.reportRegistry?.ownsFinish(source, parentId) === true;
  }

  /** A refusal-only guard for legacy notice admission; it creates no authority or report handle. */
  captureFinishNotificationCheck(childId: string, parentId: string): () => void {
    const child = this.agents.get(childId),
      parent = this.agents.get(parentId);
    const childSession = child?.session,
      parentSession = parent?.session;
    const childInstance = child?.instanceId,
      parentInstance = parent?.instanceId;
    const childNative = childSession?.id,
      parentNative = parentSession?.id;
    return () => {
      if (
        !child ||
        !parent ||
        !childSession ||
        !parentSession ||
        !childNative ||
        !parentNative ||
        this.agents.get(childId) !== child ||
        this.agents.get(parentId) !== parent ||
        child.session !== childSession ||
        parent.session !== parentSession ||
        child.instanceId !== childInstance ||
        parent.instanceId !== parentInstance ||
        childSession.id !== childNative ||
        parentSession.id !== parentNative ||
        child.pendingReplacement ||
        parent.pendingReplacement ||
        this.inFlightAgentCloses.has(parentId) ||
        this.mcpRefreshes.has(parentId) ||
        this.lifecycleMutationTails.has(parentId)
      )
        throw new Error("Finish notification native identity changed");
    };
  }

  private reportObservedQuotaLimit(
    agent: ActiveManagedAgent,
    quota: AgentQuotaSnapshot,
    operationId: string,
  ): void {
    const parsed = AgentQuotaSnapshotSchema.safeParse(quota);
    if (!parsed.success) return;
    quota = parsed.data;
    const source = this.currentReportIdentity(agent.id);
    const at = Date.parse(quota.observedAt),
      now = Date.now();
    if (
      !source ||
      quota.provider !== "codex" ||
      quota.sessionId !== source.sessionId ||
      !Number.isFinite(at) ||
      at > now ||
      now - at > 30000 ||
      this.nativeReportTurns.has(agent.id)
    )
      return;
    const denied =
      quota.ordinaryUsageAllowed === false ||
      quota.limits.some(
        (limit) =>
          limit.model === quota.model &&
          limit.model !== null &&
          (limit.spendControlReached === true || !!limit.rateLimitReachedType),
      );
    if (!denied) {
      this.nativeQuotaLimitEpisodes.delete(agent);
      return;
    }
    if (!this.reportRegistry || !this.nativeReceipts) return;
    try {
      const batches = this.reportRegistry.captureLifecycleReports(
        source,
        "usage-limit",
        operationId,
        now,
      );
      const key = JSON.stringify({
        source,
        model: quota.model,
        tier: quota.serviceTier,
        account: quota.accountScope,
        epochs: batches.map((batch) => {
          const data = requireNativeReportBatch(batch).data;
          return [data.parentEpoch, data.members[0]?.sourceEpoch];
        }),
      });
      if (this.nativeQuotaLimitEpisodes.get(agent) === key) return;
      this.nativeQuotaLimitEpisodes.set(agent, key);
      for (const batch of batches)
        void this.collectNativeReport(batch).catch(() => {
          this.logger.warn({ kind: "usage-limit" }, "Native quota metadata admission refused");
        });
    } catch {
      /* Unknown/stale registrations confer no report authority. */
    }
  }

  private failNativeFinishForChild(childId: string): void {
    const owned = this.registry?.getCached(childId)?.finishNotice;
    if (owned?.owner === "native" && owned.status === "pending")
      this.finishNativeWake(childId, owned.parentId, "refused");
    for (const key of this.nativeFinishWaiters.keys()) {
      const [waitingChild, parentId] = JSON.parse(key) as [string, string];
      if (waitingChild === childId) this.finishNativeWake(childId, parentId, "refused");
    }
  }

  private prepareNativeFinishForBatches(childId: string, batches: NativeReportBatch[]): void {
    const owned = this.registry?.getCached(childId)?.finishNotice;
    const counts = new Map<string, number>();
    for (const batch of batches) {
      const parentId = requireNativeReportBatch(batch).data.parent.agentId;
      counts.set(parentId, (counts.get(parentId) ?? 0) + 1);
    }
    for (const [key, waiter] of this.nativeFinishWaiters) {
      const [waitingChild, parentId] = JSON.parse(key) as [string, string];
      if (waitingChild !== childId) continue;
      const count =
        owned?.owner === "native" && owned.status === "pending" && owned.parentId === parentId
          ? Math.min(counts.get(parentId) ?? 0, 1)
          : (counts.get(parentId) ?? 0);
      if (count) waiter.remaining = count;
      else this.finishNativeWake(childId, parentId, "refused");
    }
  }

  private collectObservedNativeReport(
    childId: string,
    kind: "ended" | "needs-you" | "blocked" | "usage-limit",
    batch: NativeReportBatch,
    finish: boolean,
    wakeMessageId?: string,
    suppressWake = false,
  ): void {
    const report = requireNativeReportBatch(batch).data;
    const parentId = report.parent.agentId;
    const eventId = report.members[0]?.id;
    void this.collectNativeReport(
      batch,
      finish
        ? (outcome) =>
            this.finishNativeWake(childId, parentId, outcome === "cancelled" ? "refused" : outcome)
        : undefined,
      wakeMessageId,
      suppressWake,
    ).catch(async () => {
      this.logger.warn({ kind }, "Native report metadata admission refused");
      if (!finish) return;
      const outcome = eventId
        ? await this.nativeReceipts!.settleFailedReportCollection(eventId)
        : "refused";
      this.finishNativeWake(childId, parentId, outcome);
    });
  }

  private dispatchObservedReportBatches(
    agentId: string,
    kind: "ended" | "needs-you" | "blocked" | "usage-limit",
    lifecycleId: string,
    finish: boolean,
    batches: NativeReportBatch[],
  ): void {
    if (finish) this.prepareNativeFinishForBatches(agentId, batches);
    const owned = this.registry?.getCached(agentId)?.finishNotice;
    const nativeOwner =
      finish &&
      owned?.owner === "native" &&
      owned.status === "pending" &&
      owned.turnId === lifecycleId
        ? owned
        : null;
    const ownedPermission = kind === "needs-you" ? (owned ?? null) : null;
    let directWakeUsed = false;
    for (const [index, batch] of batches.entries()) {
      const parentId = requireNativeReportBatch(batch).data.parent.agentId;
      const { direct, suppressWake, wakeMessageId } = chooseObservedWake(
        nativeOwner,
        ownedPermission,
        parentId,
        index,
        directWakeUsed,
      );
      if (direct) directWakeUsed = true;
      this.collectObservedNativeReport(
        agentId,
        kind,
        batch,
        finish && !suppressWake,
        wakeMessageId,
        suppressWake,
      );
    }
    if (nativeOwner && !directWakeUsed)
      this.finishNativeWake(agentId, nativeOwner.parentId, "refused");
  }

  private reportObservedLifecycle(
    agent: ActiveManagedAgent,
    kind: "ended" | "needs-you" | "blocked" | "usage-limit",
    lifecycleId: string | undefined,
    isForegroundEvent: boolean,
  ): void {
    const finish = kind === "ended" || kind === "blocked";
    if (!isForegroundEvent || this.nativeReportTurns.has(agent.id)) return;
    if (!this.reportRegistry || !this.nativeReceipts || !lifecycleId) {
      if (finish) this.failNativeFinishForChild(agent.id);
      return;
    }
    const source = this.currentReportIdentity(agent.id);
    if (!source || this.agents.get(agent.id) !== agent) {
      if (finish) this.failNativeFinishForChild(agent.id);
      return;
    }
    try {
      const batches = this.reportRegistry.captureLifecycleReports(
        source,
        kind,
        lifecycleId,
        Date.now(),
        finish ? sessionCost(agent.costRecords)?.totalUsd : undefined,
      );
      this.dispatchObservedReportBatches(agent.id, kind, lifecycleId, finish, batches);
    } catch {
      // Unknown/legacy/root sessions do not infer report rights from labels or ownership.
      if (finish) this.failNativeFinishForChild(agent.id);
    }
  }

  private readonly nativeReceiptPublication = new WeakMap<NativeMessageReceipt, () => void>();

  /** Host-only protected publication: a wire object cannot supply an admission witness. */
  assertNativeQueuedReceiptCurrent(receipt: NativeMessageReceipt): void {
    const requireCurrent = this.nativeReceiptPublication.get(receipt);
    if (!requireCurrent) throw new Error("Native queued receipt publication unavailable");
    requireCurrent();
  }

  async queueNativePrompt(
    agentId: string,
    prompt: AgentPromptInput,
    messageId: string,
    payload: TrustedPayloadV11,
    requireSource?: () => void,
  ): Promise<NativeMessageReceipt> {
    const checkSource = () => {
      const result: unknown = requireSource?.();
      if (result && typeof result === "object" && "then" in result) {
        void Promise.resolve(result).catch(() => {});
        throw new Error("Native queue source check must be synchronous");
      }
    };
    checkSource();
    payload = structuredClone(payload);
    const receipts = this.nativeReceipts;
    if (!receipts || !this.acceptingAgentRegistrations)
      throw new Error("Native boundary queue unavailable");
    // Retained content is native normalized text only until resource ownership for attachments is proven.
    if (typeof prompt !== "string") throw new Error("Native queued attachments unavailable");
    const agent = this.requireSessionAgent(agentId);
    const provider = agent.session;
    // Production adapters register only after their concrete submission/acknowledgement seam is proved.
    if (!supportsNativeQueuedProvider(provider))
      throw new Error("Native queued provider unavailable");
    if (prompt.trimStart().startsWith("/")) throw new Error("Native queued commands unavailable");
    const identity = this.currentReportIdentity(agentId);
    if (!identity) throw new Error("Native queued current identity unavailable");
    const instanceId = agent.instanceId;
    const nativeSessionId = identity.sessionId;
    let handle: TrustedOperationHandle | undefined;
    this.withInput(
      agentId,
      "prompt",
      messageId,
      (captured) => {
        handle = captured;
      },
      payload,
      undefined,
      "enqueue",
    );
    if (!handle) throw new Error("Native queue operation unavailable");
    const sequence = this.trustedPlugins.requireSequence(agentId);
    const original = handle;
    if (requireSource && !original.operation.pluginId)
      throw new Error("Native queue requires authenticated delegated input provenance");
    const options = { clientMessageId: messageId, [TRUSTED_OPERATION]: original };
    let ratePermit: (() => void) | undefined;
    const authorizeIdentity = () => {
      checkSource();
      const current = this.trustedPlugins.requireSequence(agentId);
      if (
        !this.acceptingAgentRegistrations ||
        this.agents.get(agentId) !== agent ||
        agent.instanceId !== instanceId ||
        agent.session !== provider ||
        !supportsNativeQueuedProvider(provider) ||
        this.currentReportIdentity(agentId)?.sessionId !== nativeSessionId ||
        agent.archivedAt ||
        current.boot !== sequence.boot ||
        current.humanAt !== sequence.humanAt
      )
        throw new Error("Native queued identity revoked");
      this.withInput(agentId, "prompt", messageId, () => {}, payload, original, "enqueue");
    };
    const authorize = () => (ratePermit ? ratePermit() : authorizeIdentity());
    if (requireSource) {
      if (!this.intercomRates) throw new Error("Native queue owner Settings unavailable");
      ratePermit = await this.intercomRates.reserve(
        `native-message:${createHash("sha256").update(messageId).digest("hex")}`,
        "channel",
        agentId,
        { agentId, messageId, payload },
        authorizeIdentity,
      );
      authorize();
    }
    const receipt = await receipts.enqueue({
      agentId,
      messageId,
      request: payload,
      principal: {
        agentId,
        messageId,
        payloadDigest: original.operation.payloadDigest,
        pluginId: original.operation.pluginId,
        attemptId: original.operation.attemptId,
        instanceId,
        nativeSessionId,
        sequence,
      },
      boot: sequence.boot,
      attachmentBytes: 0,
      observe: (outcome) => {
        try {
          this.trustedPlugins.nativeQueuedReceipt(agent, original, outcome);
        } catch {
          this.logger.error(
            { agentId },
            "Native receipt observation refused; ledger fact retained",
          );
        }
      },
      authorize,
      start: async (finalCheck) => {
        const capability = createNativeQueuedDispatch(() => {
          if (agent.pendingPermissions.size > 0)
            throw new Error("Native queued permission boundary changed");
          finalCheck();
        });
        const iterator = this.streamAgent(agentId, prompt, {
          ...options,
          [NATIVE_QUEUED_FINAL]: capability,
        });
        try {
          await iterator.next();
        } catch (error) {
          const accepted = nativeQueuedAcceptance(capability);
          if (accepted) return accepted; // A later close cannot undo an already observed native fact.
          throw error;
        }
        const accepted = nativeQueuedAcceptance(capability);
        void (async () => {
          for await (const event of iterator) {
            void event; // Manager already broadcasts each event.
          }
        })().catch(() => {});
        if (!accepted) throw new Error("Native provider acceptance unavailable");
        return accepted;
      },
    });
    authorize();
    this.nativeReceiptPublication.set(receipt, authorize);
    this.scheduleNativeMessages(agentId);
    return receipt;
  }

  private scheduleNativeMessages(agentId: string): void {
    if (
      !this.nativeReceipts ||
      this.drainingMessages.has(agentId) ||
      !this.acceptingAgentRegistrations
    )
      return;
    const agent = this.agents.get(agentId);
    if (
      !agent ||
      agent.activeForegroundTurnId ||
      this.runs.hasRun(agentId) ||
      agent.pendingPermissions.size > 0
    )
      return;
    this.drainingMessages.add(agentId);
    let more = false;
    void this.runForegroundMutation(agentId, async () => {
      const result = await this.nativeReceipts!.dispatchNext(
        agentId,
        () =>
          this.agents.get(agentId) === agent &&
          !agent.activeForegroundTurnId &&
          !this.runs.hasRun(agentId) &&
          agent.pendingPermissions.size === 0,
        async (ticket, finalCheck) => {
          if (!ticket.start) throw new Error("Native queued operation unavailable");
          return ticket.start(finalCheck);
        },
      );
      more = Boolean(result?.pendingCount);
    })
      .catch((error) =>
        this.logger.error({ err: error, agentId }, "Native message boundary refused"),
      )
      .finally(() => {
        this.drainingMessages.delete(agentId);
        if (more) this.scheduleNativeMessages(agentId);
      });
  }

  private readonly idleCleanup = new Map<string, TrustedOperationHandle | undefined>();

  withInput<T>(
    agentId: string,
    kind: TrustedInputKind,
    messageId: string | undefined,
    operation: (handle?: TrustedOperationHandle) => T,
    payload?: TrustedPayloadV11 | (() => TrustedPayloadV11),
    handle?: TrustedOperationHandle,
    phase?: "enqueue",
  ): T {
    if (this.idleCleanup.has(agentId) && (!handle || handle !== this.idleCleanup.get(agentId)))
      throw new Error("Idle cleanup is in progress; retry the input");
    const agent = this.getAgent(agentId) ?? { id: agentId };
    return this.trustedPlugins.input(
      agent,
      kind,
      messageId,
      () => operation(this.trustedPlugins.captureOperation()),
      payload,
      handle,
      phase,
    );
  }

  private async withStoredInput<T>(
    agentId: string,
    kind: TrustedInputKind,
    messageId: string | undefined,
    operation: (handle?: TrustedOperationHandle) => T,
    payload?: TrustedPayloadV11 | (() => TrustedPayloadV11),
    handle?: TrustedOperationHandle,
  ): Promise<Awaited<T>> {
    if (this.idleCleanup.has(agentId) && (!handle || handle !== this.idleCleanup.get(agentId)))
      throw new Error("Idle cleanup is in progress; retry the input");
    const agent = this.getAgent(agentId) ?? (await this.registry?.get(agentId)) ?? { id: agentId };
    return await this.trustedPlugins.input(
      agent,
      kind,
      messageId,
      () => operation(this.trustedPlugins.captureOperation()),
      payload,
      handle,
    );
  }

  private readonly pluginLifecycle: PluginLifecycle | undefined;
  private readonly startAdmission: (() => Promise<void>) | undefined;
  private readonly retiredInternalAgents = new Map<
    string,
    RetiredInternalAgent & { expiresAt: number }
  >();
  private readonly sessionStoreProviders = new Map<AgentProvider, readonly AgentProvider[]>();
  private readonly clients = new Map<AgentProvider, AgentClient>();
  private readonly providerAvailabilityCache = new Map<
    AgentProvider,
    { result: ProviderAvailability; expiresAtMs: number }
  >();
  private readonly providerAvailabilityInFlight = new Map<
    AgentProvider,
    { generation: number; promise: Promise<ProviderAvailability> }
  >();
  private readonly providerAvailabilityGeneration = new Map<AgentProvider, number>();
  private readonly draftCommandsInFlight = new Map<string, Promise<AgentSlashCommand[]>>();
  private readonly draftControlsInFlight = new Map<string, Promise<AgentDraftControls>>();
  private readonly providerEnabled = new Map<AgentProvider, boolean>();
  private readonly providerDefinitions = new Map<AgentProvider, ProviderEnabledFlag>();
  private readonly messageTurnResults = new Map<string, WaitForAgentResult>();
  private readonly agents = new Map<string, LiveManagedAgent>();
<<<<<<< HEAD
  // FIX-8 W3: permission requests a trusted plugin answered before they were surfaced, per agent.
  private readonly automaticPermissions = new Map<
    string,
    Map<string, { current: () => boolean; completed: boolean }>
  >();
  private readonly automaticResolutionOrigins = new WeakMap<
    object,
    { current: () => boolean; completed: boolean }
  >();
  private readonly timelineStore: InMemoryAgentTimelineStore;
  private readonly timelineJournalPins = new Map<string, () => void>();
  private readonly providerSubagents = new ProviderSubagentStore();
  // FU-362: idle sessions release their provider process. Off until the host sets a delay (configureIdleSleep).
  private idleSleepMinutes: () => number = () => 0;
  private idleSleepProviders: () => readonly string[] = () => ["claude"];
  private idleSleepDeliveryPending: (agentId: string) => boolean = () => false;
  private readonly idleSleep: IdleSleep;
  // FU-362: the sessions with background work at the last good process table read (listAgentsForRevive).
  private lastBackgroundWorkIds = new Set<string>();
=======
  private readonly timeline: AgentTimeline;
  private readonly providerSubagents: ProviderSubagentStore;
  /**
   * Provider children each parent's current runtime reported running. A stored descriptor's status
   * is only the last report, possibly from provider history or an earlier runtime, so workspace
   * activity and idle cleanup read this instead.
   */
  private readonly pendingProviderStarts = new Set<Promise<unknown>>();
  private readonly runningProviderSubagents = new Map<string, Set<string>>();
  private readonly backgroundWork = new AgentBackgroundWorkStore();
  private awaitedAgents?: AwaitedAgents;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private readonly agentsAwaitingInitialSnapshotPersist = new Set<string>();
  private readonly sessionEventTails = new Map<string, Promise<void>>();
  private readonly sessionEventQueues = new Map<string, SessionEventQueueItem[]>();
  private readonly steerEventBarriers = new Map<string, SteerEventBarrier>();
  private readonly foregroundMutationTails = new Map<string, Promise<void>>();
  private readonly replacementMutationTails = new Map<string, Promise<void>>();
  private readonly runs = new AgentRunState();
  private backgroundWorkSampler: BackgroundWorkSampler | null = null;
  private readonly sessionResources?: SessionResources;
  private readonly subscribers = new Set<SubscriptionRecord>();
  private readonly stopListeners = new Set<(agentId: string) => void>();
  private queuedFollowUpHook: {
    hasReadyFollowUp: (agentId: string) => boolean;
    onForegroundTurnFinalized: (agentId: string) => void;
  } | null = null;
  private readonly usageListeners = new Set<UsageObservedListener>();
  private readonly idFactory: () => string;
  private readonly registry?: AgentStorage;
<<<<<<< HEAD
  private readonly durableTimelineStore?: AgentTimelineStore;
  private readonly timelineRetention: "keep" | "purge" | undefined;
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private readonly previousStatuses = new Map<string, AgentLifecycleStatus>();
  private readonly backgroundTasks = new Set<Promise<void>>();
  private readonly agentRegistrationTasks = new Set<Promise<void>>();
  private readonly inFlightAgentCloses = new Map<string, Promise<void>>();
  private readonly historySessions = new WeakSet<AgentSession>();
  private readonly reloadedSessionCloses = new WeakMap<AgentSession, Promise<void>>();
<<<<<<< HEAD
  private readonly mcpRefreshes = new Set<string>();
  private readonly failedMcpRefreshCloses = new WeakSet<AgentSession>();
  private readonly mcpRevisionKey = randomUUID();
  private readonly mcpRuntimeRevisions = new WeakMap<AgentSession, string>();
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private readonly runtimeCleanupIdentities = new WeakMap<
    AgentSession,
    { readonly openedAt: number }
  >();
  private readonly collectingRuntimes = new Set<string>();
  private readonly activeProviderSwitches = new Map<
    string,
    Set<{ handedOff: boolean; waitPromise: Promise<void>; resolveWait: () => void }>
  >();
  private readonly providerSwitchReservations = new Map<
    string,
    { token: string; promise: Promise<void>; resolve: () => void; onRelease?: () => void }
  >();
  private readonly lifecycleMutationTails = new Map<string, LifecycleMutationTail>();
  private readonly pendingCancellations = new Map<string, Promise<unknown>>();
  private readonly activeStopCancellations = new Map<string, ActiveStopCancellation>();
  private readonly timedOutStopRuns = new WeakSet<object>();
  private readonly pendingSubmittedPrompts = new Map<
    string,
    { displayText: string; providerPromptText: string }
  >();
  private readonly agentStreamCoalescer: AgentStreamCoalescer;
  private readonly timelineWrites = new Map<string, Promise<void>>();
  private readonly timelineFailures = new Map<string, unknown>();
  private readonly coalescedTimelineWrites = new Map<string, Promise<void>>();
  private mcpBaseUrl: string | null;
  private readonly mcpTokenRegistry: AgentMcpTokenRegistry;
  private readonly launchingAgents = new Set<string>();
  private readonly pluginSessions: PluginSessionsRuntime | undefined;
  private paseoToolsEnabled = true;
  private mcpInjectLabels: Record<string, string> = {};
  private readonly labelMutations = new AsyncLocalStorage<string>();
  private readonly labelReportCapture = new AsyncLocalStorage<string>();
  private readonly labelRelaunch = new AsyncLocalStorage<{
    relaunch?: { beforeClose(): void; finish(): Promise<void> };
    refreshed: boolean;
  }>();
  private readonly agentCallers = new AsyncLocalStorage<{
    agentId?: string;
    validate?: () => void;
  }>();
  private paseoToolCatalogFactory: PaseoToolCatalogFactory | null = null;
  private hasActiveVoiceTools: (agentId: string) => boolean = () => false;
  private readonly paseoToolPolicies = new Map<string, ProviderPaseoToolsPolicy | undefined>();
  private readonly resolvePaseoToolPolicy: (
    provider: AgentProvider,
  ) => ProviderPaseoToolsPolicy | undefined;
  private appendSystemPrompt: string;
  private onAgentAttention?: AgentAttentionCallback;
  private onAgentArchived?: AgentArchivedCallback;
  private onAgentRemoved?: AgentRemovedCallback;
  private onAgentDetached?: AgentDetachedCallback;
  private archivedQueueBoundary?: ArchivedQueueBoundary;
  private onWorkspaceStateMayHaveChanged?: (params: { cwd: string }) => void;
  private logger: Logger;
  private readonly rescueTimeouts: Required<AgentManagerRescueTimeouts>;
  private readonly beforeSteerUnavailableFallback?: AgentManagerOptions["beforeSteerUnavailableFallback"];
<<<<<<< HEAD
  private readonly mcpRefreshAdmission?: AgentManagerOptions["mcpRefreshAdmission"];
  private readonly persistenceRestoreContext = new AsyncLocalStorage<string>();
  private readonly persistenceRestores = new Map<string, Promise<unknown>>();
  private readonly archiveLedgerTransfers = new AsyncLocalStorage<{
    agentId: string;
    leadId: string;
    transferring: boolean;
  }>();
  private readonly archiveConfirmations = new AsyncLocalStorage<string>();
  private readonly restoreConfirmations = new AsyncLocalStorage<string>();
  private readonly archiveServerId?: string;
  private readonly archiveLedgerDirectory?: string;
  readonly workAcceptance?: WorkAcceptanceStore;
  /** Text of the last prompt the host sent per agent. Read once when that turn ends (FU-349 loop guard). */
  private readonly hostPromptText = new Map<string, string>();
=======
  private readonly resolveWorkspaceProjectResourceApproval:
    | AgentManagerOptions["resolveWorkspaceProjectResourceApproval"]
    | undefined;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private acceptingAgentRegistrations = true;
  private readonly automaticInputLimits: AutomaticInputLimits;
  private readonly costOutbox: SessionCostOutbox;
  private readonly costScopes = new WeakMap<AgentSession, string>();
  /** Sessions whose turn start recovers their own cost rows (FU-595). */
  private readonly ownCostRecoveries = new Map<string, Promise<void>>();
  /** Sessions with a cost result between its record and its outbox and billing writes. */
  private readonly costResultsInFlight = new Map<string, number>();
  /** Counts each billing warning per session. A row list covers only warnings set before it. */
  private readonly costWarningCounts = new Map<string, number>();
  private readonly costRecoveryDrains = new Map<string, Promise<void>>();

  constructor(options: AgentManagerOptions) {
    this.costOutbox = new SessionCostOutbox(options.costOutboxFile);
    this.archiveServerId = options.archiveServerId;
    this.archiveLedgerDirectory = options.archiveLedgerDirectory;
    this.workAcceptance = options.workAcceptance;
    this.automaticInputLimits = new AutomaticInputLimits(options.automaticInputNow);
    this.trustedPlugins = resolveTrustedPlugins(options.trustedPlugins);
    this.trustedPlugins.setAutomaticInputGate((id) => {
      const agent = this.agents.get(id);
      const account = this.automaticLimitAccount(id);
      if (agent && !this.hasInFlightRun(id)) {
        // Restored sessions retain their terminal error and timeline. Anchor unknown resets to that stop.
        this.automaticInputLimits.observe(id, {
          ...(agent.lastError
            ? { failed: agent.lastError }
            : {
                assistant:
                  this.timelineStore.getLastItem(id)?.type === "assistant_message"
                    ? (
                        this.timelineStore.getLastItem(id) as Extract<
                          AgentTimelineItem,
                          { type: "assistant_message" }
                        >
                      ).text
                    : null,
              }),
          stoppedAt: agent.updatedAt.getTime(),
          account,
        });
      }
      this.automaticInputLimits.assertAllowed(id, account);
    });
    this.trustedPlugins.setNativeIdentityReader((id) => {
      const identity = this.currentReportIdentity(id);
      return identity
        ? { instanceId: identity.instanceId, nativeSessionId: identity.sessionId }
        : null;
    });
    this.reportRegistry = this.createReportRegistry(
      options.reportRegistryFile,
      options.reportGrantDirectory,
    );
    this.pluginLifecycle = options.pluginLifecycle;
<<<<<<< HEAD
    this.startAdmission = options.startAdmission;
    this.mcpRefreshAdmission = options.mcpRefreshAdmission;
    this.pluginAgentTools = options.pluginAgentTools;
    this.timelineStore = options.timelineStore ?? new InMemoryAgentTimelineStore();
    this.idFactory = options.idFactory ?? (() => randomUUID());
    this.registry = options?.registry;
    this.durableTimelineStore = options?.durableTimelineStore;
    this.timelineRetention = options.timelineRetention;
=======
    this.pluginSessions = options.pluginSessions;
    this.timeline = options.timeline ?? new AgentTimeline();
    this.providerSubagents = new ProviderSubagentStore(this.timeline);
    this.idFactory = options.idFactory ?? (() => randomUUID());
    this.registry = options?.registry;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.onAgentAttention = options?.onAgentAttention;
    this.onWorkspaceStateMayHaveChanged = options?.onWorkspaceStateMayHaveChanged;
    this.mcpBaseUrl = options?.mcpBaseUrl ?? null;
    this.mcpTokenRegistry = options?.mcpTokenRegistry ?? new AgentMcpTokenRegistry();
    this.configurePaseoTools(options);
    this.resolvePaseoToolPolicy = options.resolvePaseoToolPolicy ?? (() => undefined);
    this.resolveWorkspaceProjectResourceApproval = options.resolveWorkspaceProjectResourceApproval;
    this.appendSystemPrompt = options.appendSystemPrompt ?? "";
    this.logger = options.logger.child({ module: "agent", component: "agent-manager" });
    this.sessionResources = this.createSessionResources(
      options.sessionResourcesFile,
      options.sessionResourceMode,
    );
    this.idleSleep = new IdleSleep({
      logger: this.logger,
      minutes: () => this.idleSleepMinutes(),
      trySleep: (agentId, idleMinutes) => this.trySleepAgent(agentId, idleMinutes),
    });
    this.rescueTimeouts = {
      reloadSessionCloseMs:
        options.rescueTimeouts?.reloadSessionCloseMs ?? RELOAD_SESSION_CLOSE_TIMEOUT_MS,
      interruptSessionMs:
        options.rescueTimeouts?.interruptSessionMs ?? INTERRUPT_SESSION_TIMEOUT_MS,
    };
    this.beforeSteerUnavailableFallback = options.beforeSteerUnavailableFallback;
    this.agentStreamCoalescer = new AgentStreamCoalescer({
      windowMs: options.agentStreamCoalesceWindowMs ?? AGENT_STREAM_COALESCE_DEFAULT_WINDOW_MS,
      timers: { setTimeout, clearTimeout },
      onFlush: ({ agentId, item, provider, turnId }) => {
<<<<<<< HEAD
        const task = this.recordAndDispatchTimelineItem(agentId, item, provider, turnId)
          .then((event) => {
            this.notifyForegroundTurnWaiters(agentId, event);
            return undefined;
          })
          .catch((error) => {
            this.timelineFailures.set(agentId, error);
            this.logger.error({ err: error, agentId }, "Failed to commit coalesced timeline");
          });
        this.coalescedTimelineWrites.set(agentId, task);
        void task.then(() => {
          if (this.coalescedTimelineWrites.get(agentId) === task)
            this.coalescedTimelineWrites.delete(agentId);
          return undefined;
        });
        this.trackBackgroundTask(task);
        return task;
=======
        this.trackTimelineWrite(
          agentId,
          this.recordAndDispatchTimelineItem(agentId, item, provider, turnId, {
            notifyWaiters: true,
          }),
        );
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      },
    });
    this.updateProviderRegistry({
      providerDefinitions: options.providerDefinitions ?? {},
      clients: options.clients ?? {},
    });
  }

  private createSessionResources(
    file?: string,
    mode?: () => import("./session-resources.js").ResourceCleanupMode,
  ): SessionResources | undefined {
    if (!file) return undefined;
    return new SessionResources({
      file,
      logger: this.logger,
      mode,
      windowsPolicyFile: join(dirname(file), "session-resource-policy.json"),
      roots: () =>
        [...this.agents.values()].flatMap((agent) => {
          if (
            protectedSessionDirectory(
              agent.cwd,
              this.registry?.getCached(agent.id)?.title ?? agent.config.title,
            )
          )
            return [];
          const pid = agent.session.getProcessId?.();
          return pid && agent.instanceId
            ? [{ agentId: agent.id, instanceId: agent.instanceId, pid }]
            : [];
        }),
      fixtureInUse: async (cwd, pid, birth) => {
        if (!this.acceptingAgentRegistrations || !this.registry) return true;
        const canonical = (value: string) => value.replace(/^\/private\/tmp\//, "/tmp/");
        const matches = (value: string) => canonical(value) === canonical(cwd);
        if ([...this.agents.values()].some((agent) => matches(agent.cwd))) return true;
        if (
          (await this.registry.listLoaded()).some(
            (record) => matches(record.cwd) && !record.archivedAt && record.lastStatus !== "closed",
          )
        )
          return true;
        return testFixtureInUse(cwd, pid, birth);
      },
      ownerState: (id) => {
        if (!this.acceptingAgentRegistrations) return "unknown";
        if (this.agents.has(id)) return "live";
        const record = this.registry?.getCached(id);
        if (!record) return "unknown";
        if (protectedSessionDirectory(record.cwd, record.title)) return "unknown";
        return record.archivedAt || record.lastStatus === "closed" ? "inactive" : "live";
      },
    });
  }

  private configurePaseoTools(options: AgentManagerOptions): void {
    this.mcpInjectLabels = { ...options.mcpInjectLabels };
    this.paseoToolsEnabled = options.paseoToolsEnabled ?? true;
    this.paseoToolCatalogFactory = options.paseoToolCatalogFactory ?? null;
    this.hasActiveVoiceTools = options.hasActiveVoiceTools ?? (() => false);
  }

  registerClient(provider: AgentProvider, client: AgentClient): void {
    this.clients.set(provider, client);
    this.invalidateProviderAvailability(provider);
  }

  invalidateProviderAvailability(provider?: AgentProvider): void {
    if (provider !== undefined) {
      this.providerAvailabilityGeneration.set(
        provider,
        (this.providerAvailabilityGeneration.get(provider) ?? 0) + 1,
      );
      this.providerAvailabilityCache.delete(provider);
      this.providerAvailabilityInFlight.delete(provider);
      return;
    }

    const keys = new Set<AgentProvider>([
      ...this.clients.keys(),
      ...this.providerAvailabilityCache.keys(),
      ...this.providerAvailabilityInFlight.keys(),
      ...this.providerAvailabilityGeneration.keys(),
    ]);
    for (const key of keys) {
      this.providerAvailabilityGeneration.set(
        key,
        (this.providerAvailabilityGeneration.get(key) ?? 0) + 1,
      );
    }
    this.providerAvailabilityCache.clear();
    this.providerAvailabilityInFlight.clear();
  }

  updateProviderRegistry(input: {
    providerDefinitions: ProviderEnabledMap;
    clients: ProviderClientMap;
    retiredProviders?: readonly AgentProvider[];
  }): void {
    this.providerEnabled.clear();
    this.providerDefinitions.clear();
    for (const [provider, definition] of Object.entries(input.providerDefinitions)) {
      if (definition) {
        this.providerEnabled.set(provider, definition.enabled);
        this.providerDefinitions.set(provider, definition);
      }
    }

    this.clients.clear();
    this.sessionStoreProviders.clear();
    for (const [provider, client] of Object.entries(input.clients)) {
      if (client) this.clients.set(provider, client);
    }
    // Disabling a profile removes its client, but its unarchived agents still own threads.
    const stores = new Map<string, AgentProvider[]>();
    for (const provider of this.getConfiguredProviderIds()) {
      const key =
        this.clients.get(provider)?.nativeSessionStoreKey?.() ??
        this.providerDefinitions.get(provider)?.nativeSessionStoreKey?.();
      if (!key) continue;
      const group = stores.get(key) ?? [];
      group.push(provider);
      stores.set(key, group);
    }
    for (const group of stores.values()) {
      // The first id represents this store for import filtering and serialization.
      group.sort();
      for (const provider of group) this.sessionStoreProviders.set(provider, group);
    }
    this.invalidateProviderAvailability();

    for (const provider of input.retiredProviders ?? []) {
      for (const agent of this.agents.values()) {
        if (agent.provider !== provider) continue;
        void this.trustedPlugins
          .daemon(() => this.closeAgent(agent.id))
          .catch((error) => {
            this.logger.warn(
              { err: error, agentId: agent.id, provider },
              "Failed to close agent after provider retirement",
            );
          });
      }
    }
  }

  getSessionStoreProviders(provider: AgentProvider): readonly AgentProvider[] {
    return this.sessionStoreProviders.get(provider) ?? [provider];
  }

  getRegisteredProviderIds(): AgentProvider[] {
    return Array.from(this.clients.keys());
  }

  setAgentAttentionCallback(callback: AgentAttentionCallback): void {
    this.onAgentAttention = callback;
  }

  setAgentArchivedCallback(callback: AgentArchivedCallback): void {
    this.onAgentArchived = callback;
  }

  setAgentRemovedCallback(callback: AgentRemovedCallback): void {
    this.onAgentRemoved = callback;
  }

  setAgentDetachedCallback(callback: AgentDetachedCallback): void {
    this.onAgentDetached = callback;
  }

  setArchivedQueueBoundary(boundary: ArchivedQueueBoundary): void {
    this.archivedQueueBoundary = boundary;
  }

  /** Removes archived queue IDs whose durable queue rows were confirmed purged at startup. */
  async removeArchivedQueueIds(agentId: string, ids: readonly string[]): Promise<void> {
    if (!this.registry || !ids.length) return;
    try {
      await this.runLifecycleMutation(agentId, () =>
        this.registry!.setArchivedQueueIds(agentId, ids, { mode: "remove" }),
      );
    } catch (error) {
      this.logger.warn({ err: error, agentId }, "Could not remove purged archived queue ids");
    }
  }

  setMcpBaseUrl(url: string | null): void {
    this.mcpBaseUrl = url;
  }

  prepareForShutdown(): void {
    this.acceptingAgentRegistrations = false;
    this.idleSleep.dispose();
  }

  /**
   * FU-362 idle sleep. `minutes` is read each time a timer starts or fires, so a config change applies at once;
   * 0 turns sleeping off. `deliveryPending` says a held or queued message waits for the session.
   */
  configureIdleSleep(input: {
    minutes: () => number;
    /** Providers whose sessions may sleep. Default ["claude"]. */
    providers?: () => readonly string[];
    deliveryPending?: (agentId: string) => boolean;
  }) {
    this.idleSleepMinutes = input.minutes;
    this.idleSleepProviders = input.providers ?? (() => ["claude"]);
    this.idleSleepDeliveryPending = input.deliveryPending ?? (() => false);
  }

  /** True while the session keeps its record but its provider process is stopped. Its lifecycle is still "idle". */
  isAgentSleeping(agentId: string): boolean {
    const agent = this.agents.get(agentId);
    return Boolean(agent?.session?.isSleeping?.());
  }

  private hasPendingDeliveryOrSubagent(agentId: string): boolean {
    return (
      this.idleSleepDeliveryPending(agentId) ||
      this.providerSubagents.list(agentId).some((subagent) => subagent.status === "running")
    );
  }

  /**
   * FU-362: an idle session that waits for background work a restart would stop. The signals are the ones that refuse
   * idle sleep: a held or queued message, running subagents, and the provider's own check (tracked shells, workflows,
   * agents and tasks, or a process born well after the provider process). Any other session is not waiting.
   */
  async hasLiveBackgroundWork(
    agentId: string,
    readProcessTable?: () => Promise<OwnedProcessIdentity[]>,
  ): Promise<boolean> {
    const agent = this.agents.get(agentId);
    if (!agent || agent.internal || agent.lifecycle !== "idle") return false;
    if (this.hasPendingDeliveryOrSubagent(agentId)) return true;
    return (await agent.session?.hasBackgroundWork?.(readProcessTable)) ?? false;
  }

  /**
   * Every session as the restart record needs it, with `hasBackgroundWork` set. One process table read serves all.
   * When that read fails, the process-tree signal is unknown: a session that had background work at the last good
   * read keeps it, and no other session gets it from the tree. The failure is logged.
   */
  async listAgentsForRevive(): Promise<
    Array<{ id: string; lifecycle: string; internal?: boolean; hasBackgroundWork: boolean }>
  > {
    let table: Promise<OwnedProcessIdentity[]> | null = null;
    let tableFailed = false;
    const read = () =>
      (table ??= readOwnedProcessTable().catch((error: unknown) => {
        tableFailed = true;
        throw error;
      }));
    const listed = await Promise.all(
      this.listAgents().map(async (agent) => ({
        id: agent.id,
        lifecycle: agent.lifecycle,
        internal: agent.internal,
        hasBackgroundWork: await this.hasLiveBackgroundWork(agent.id, read).catch(() => false),
      })),
    );
    if (tableFailed) {
      this.logger.warn(
        "Process table unreadable: the restart record keeps the previous background work for the process-tree signal",
      );
      for (const entry of listed)
        entry.hasBackgroundWork ||= this.lastBackgroundWorkIds.has(entry.id);
    } else {
      this.lastBackgroundWorkIds = new Set(
        listed.filter((entry) => entry.hasBackgroundWork).map((entry) => entry.id),
      );
    }
    return listed;
  }

  private async trySleepAgent(
    agentId: string,
    idleMinutes: number,
  ): Promise<"slept" | "busy" | "gone"> {
    const agent = this.agents.get(agentId);
    if (!agent?.session || agent.lifecycle !== "idle") return "gone";
    const session = agent.session;
    if (!session.sleep) return "gone";
    if (!this.idleSleepProviders().includes(agent.provider)) {
      this.logger.debug(
        { agentId, provider: agent.provider, reason: "provider not enabled" },
        "agent.sleep.skipped",
      );
      return "gone";
    }
    if (session.isSleeping?.()) return "gone";
    if (
      this.hasInFlightRun(agentId) ||
      agent.pendingPermissions.size > 0 ||
      agent.activeTurnId !== null ||
      this.lifecycleMutationTails.has(agentId) ||
      this.hasPendingDeliveryOrSubagent(agentId)
    ) {
      return "busy";
    }
    const slept = await nativeDispatch(() => session.sleep!());
    if (!slept) return "busy";
    this.logger.info({ agentId, provider: agent.provider, idleMinutes }, "agent.sleep");
    return "slept";
  }

  /** Host entry points bind the caller independently of target and parent labels. */
  withAgentCaller<T>(agentId: string | undefined, operation: () => T, validate?: () => void): T {
    return this.agentCallers.run({ agentId, validate }, operation);
  }

  /** Label writes retain the launch identity while their own metadata lane is active. */
  injectionLabelCallerValidator(
    agentId: string,
    origin?: NativeReportOrigin,
    witness?: string,
  ): () => void {
    let identity: NativeReportIdentity | undefined;
    const launch = this.reportLaunches.get(agentId);
    return () => {
      if (!identity) {
        const source = origin ?? this.nativeReportMcpOrigin(agentId, witness);
        if (!source)
          throw new Error("MCP injection labels require a current agent caller identity");
        identity = requireNativeReportOrigin(source);
      }
      const current = this.currentReportIdentity(
        agentId,
        this.labelMutations.getStore() === agentId,
      );
      if (
        !launch ||
        this.reportLaunches.get(agentId) !== launch ||
        identity.agentId !== agentId ||
        !current ||
        JSON.stringify(current) !== JSON.stringify(identity)
      )
        throw new Error("MCP injection labels require a current agent caller identity");
    };
  }

  assertInjectionLabelWrite(labels: Record<string, unknown> | undefined): void {
    if (!isPaseoPolicyLabelWrite(labels, this.mcpInjectLabels)) return;
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    const source = this.trustedPlugins.currentInputSource();
    assertPaseoInjectionLabelWrite({
      labels,
      required: this.mcpInjectLabels,
      callerAgentId: caller?.agentId,
      callerLabels: caller?.agentId ? this.getAgent(caller.agentId)?.labels : undefined,
      agentInput:
        (caller === undefined && source === "agent") ||
        (caller?.agentId === undefined && source === "plugin"),
    });
  }

  private assertArchiveLeadLabelWrite(
    patch: AgentLabelPatch | undefined,
    labels: Record<string, string> | undefined,
  ): void {
    if (
      !patch ||
      !isArchiveLead({ labels: labels ?? {} }) ||
      !["fulcra.role", SEAT_LABEL].some(
        (key) => Object.hasOwn(patch, key) && patch[key] !== labels?.[key],
      )
    )
      return;
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    const source = this.trustedPlugins.currentInputSource();
    if (caller?.agentId || source === "agent" || source === "plugin")
      throw new Error("Lead role and seat labels require changes from the app.");
  }

  private assertChangedInjectionLabels(
    labels: Record<string, string> | undefined,
    stored: Record<string, string> | undefined,
  ): void {
    if (labels === undefined) return;
    const changed = Object.fromEntries(
      [...new Set([...Object.keys(labels), ...Object.keys(stored ?? {})])]
        .filter((key) => stored?.[key] !== labels[key])
        .map((key) => [key, labels[key] ?? null]),
    );
    this.assertInjectionLabelWrite(changed);
    this.assertArchiveLeadLabelWrite(changed, stored);
  }

  setMcpInjectLabels(labels: Record<string, string>): void {
    this.mcpInjectLabels = { ...labels };
  }

  setPaseoToolsEnabled(enabled: boolean): void {
    this.paseoToolsEnabled = enabled;
  }

  isPaseoToolsEnabled(): boolean {
    return this.paseoToolsEnabled;
  }

  setPaseoToolCatalogFactory(factory: PaseoToolCatalogFactory | null): void {
    this.paseoToolCatalogFactory = factory;
  }

  /**
   * Reopens an idle agent whose plugin attachment changed in a way the running provider session cannot pick up:
   * env, instructions, MCP servers, or tool definitions. A plugin change that leaves the agent's launch as it was
   * keeps the session, with its background work and subagents. A changed launch waits until that work ends.
   */
  async reloadStalePluginSession(agentId: string): Promise<void> {
    if (!(await this.needsPluginSessionReload(agentId))) return;
    await this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(agentId, async () => {
        if (!(await this.needsPluginSessionReload(agentId))) return;
        const session = this.getAgent(agentId)?.session;
        if (!session || !(await this.canStopPluginSession(agentId, session))) return;
        if (this.getAgent(agentId)?.session !== session || !this.isPluginSessionIdle(agentId)) {
          return;
        }
        await this.reloadSession(agentId);
      }),
    );
  }

  private async canStopPluginSession(agentId: string, session: AgentSession): Promise<boolean> {
    if (!session.canStopRuntime) return true;
    try {
      return await withTimeout(
        session.canStopRuntime(),
        10_000,
        `Runtime safety probe timed out for ${agentId}`,
      );
    } catch (error) {
      this.logger.debug(
        { agentId, err: error },
        "Could not confirm runtime safety for plugin reopen",
      );
      return false;
    }
  }

  private async needsPluginSessionReload(agentId: string): Promise<boolean> {
    const agent = this.getAgent(agentId);
    if (!agent || agent.lifecycle === "closed" || this.hasInFlightRun(agentId)) return false;
    return (await this.refreshPluginTools(agentId)).stale && this.isPluginSessionIdle(agentId);
  }

  private isPluginSessionIdle(agentId: string): boolean {
    const agent = this.getAgent(agentId);
    if (!agent || agent.lifecycle === "closed" || this.hasInFlightRun(agentId)) return false;
    const backgroundWorkItemCount = this.backgroundWork
      .list(agentId)
      .filter((item) => !isDaemonBackgroundWorkItem(item)).length;
    const runningSubagentCount = this.runningProviderSubagents.get(agentId)?.size ?? 0;
    if (backgroundWorkItemCount === 0 && runningSubagentCount === 0) return true;
    // Reopening closes the provider process, and its shells, monitors and subagents with it. The session stays stale,
    // so the first idle prompt after that work ends reopens it. Daemon-owned items (heartbeats) outlive the session.
    this.logger.info(
      { agentId, backgroundWorkItemCount, runningSubagentCount },
      "Deferring stale plugin session reopen while background work is active",
    );
    return false;
  }

  getPluginTools(agentId: string): readonly AttachedAgentTool[] {
    return this.pluginSessions?.sessionTools(agentId) ?? [];
  }

  /**
   * Brings a live session's plugin tools up to date with the running plugins. A plugin restart gives it a new
   * instance; only that plugin's open is rerun for the session, without reopening it or interrupting its turn.
   */
  async refreshPluginTools(agentId: string): Promise<{ stale: boolean }> {
    if (!this.pluginSessions) return { stale: false };
    return this.pluginSessions.refreshSession(agentId, {
      reservedToolNames: () => this.reservedAgentToolNames(agentId),
      agentFacts: () => this.pluginOpenAgentFacts(agentId),
    });
  }

  /** The agent fields a reopen would put in its plugin open request. */
  private async pluginOpenAgentFacts(agentId: string): Promise<SessionOpenAgentFacts> {
    const agent = this.requireAgent(agentId);
    return {
      workspaceId: agent.workspaceId ?? null,
      title: await this.resolveInitialPersistedTitle(agentId, agent.config, null),
      background: agent.background === true,
      ...agentEntityData(agent),
    };
  }

  /**
   * Resolves the plugin's current instance of the tool at call time, so a launch-time catalog reaches a restarted
   * plugin and never a different plugin that took the name.
   */
  async executePluginTool({
    pluginId,
    toolName,
    agentId,
    input,
    signal,
  }: PluginToolCall): Promise<AgentToolResult> {
    const agent = this.getAgent(agentId);
    if (!agent || agent.lifecycle === "closed") throw new Error(`Agent is not live: ${agentId}`);
    if (!this.pluginSessions) throw new Error("Plugin tools are unavailable");
    await this.refreshPluginTools(agentId);
    const tool = this.getPluginTools(agentId).find(
      (entry) => entry.pluginId === pluginId && entry.name === toolName,
    );
    if (!tool) return { isError: true, text: `Plugin tool is not available: ${toolName}` };
    const record = await this.registry?.get(agentId);
    return this.pluginSessions.callTool(
      tool.pluginId,
      tool.pluginInstanceId,
      describeHookAgent({ ...agent, title: record?.title ?? agent.config.title }),
      tool.name,
      input,
      signal,
    );
  }

  /**
   * Paseo's own tool names for the agent, including the ones its provider disables. The catalog also lists the
   * agent's plugin tools; the plugin session owner settles those names between plugins itself.
   */
  private async reservedAgentToolNames(agentId: string): Promise<ReadonlySet<string>> {
    if (!this.paseoToolCatalogFactory) return new Set();
    const pluginToolNames = new Set(this.getPluginTools(agentId).map((tool) => tool.name));
    const catalog = await this.paseoToolCatalogFactory({
      callerAgentId: agentId,
      paseoToolPolicy: {},
    });
    return new Set([...catalog.tools.keys()].filter((name) => !pluginToolNames.has(name)));
  }

  private detachPluginTools(agentId: string): void {
    this.pluginSessions?.closeSession(agentId);
  }

  getPaseoToolPolicy(agentId: string): ProviderPaseoToolsPolicy | undefined {
    return this.paseoToolPolicies.get(agentId);
  }

  private syncAgentMcpTokenAfterLaunch(agentId: string, launchConfig: AgentSessionConfig): void {
    if (!hasInternalPaseoMcpServer(launchConfig)) {
      this.mcpTokenRegistry.revoke(agentId);
    }
  }

  /**
   * Returns the active per-agent MCP capability token if one is issued for the
   * agent, without minting a new token.
   */
  getAgentMcpToken(agentId: string): string | null {
    return this.mcpTokenRegistry.get(agentId);
  }

  /**
   * Returns whether `agentId` is currently launching or running as a live,
   * non-closed agent eligible to use a per-agent MCP capability token.
   */
  isAgentMcpCallerActive(agentId: string): boolean {
    return this.launchingAgents.has(agentId) || this.agents.has(agentId);
  }

  setAppendSystemPrompt(prompt: string | null | undefined): void {
    this.appendSystemPrompt = prompt ?? "";
  }

  public getMetricsSnapshot(): AgentMetricsSnapshot {
    const byLifecycle: Record<string, number> = {};
    let withActiveForegroundTurn = 0;
    let totalItems = 0;
    let maxItemsPerAgent = 0;

    for (const agent of this.agents.values()) {
      byLifecycle[agent.lifecycle] = (byLifecycle[agent.lifecycle] ?? 0) + 1;

      if (agent.activeForegroundTurnId !== null) {
        withActiveForegroundTurn++;
      }

      const len = this.timeline.residentSize({ agentId: agent.id });
      if (len === null) {
        continue;
      }

      totalItems += len;
      if (len > maxItemsPerAgent) {
        maxItemsPerAgent = len;
      }
    }

    return {
      total: this.agents.size,
      subscriptionCount: this.subscribers.size,
      byLifecycle,
      withActiveForegroundTurn,
      timelineStats: {
        totalItems,
        maxItemsPerAgent,
      },
    };
  }

  private touchUpdatedAt(agent: ManagedAgent): Date {
    const nowMs = Date.now();
    const previousMs = agent.updatedAt.getTime();
    const nextMs = nowMs > previousMs ? nowMs : previousMs + 1;
    const next = new Date(nextMs);
    agent.updatedAt = next;
    return next;
  }

  private nextStoredUpdatedAt(record: StoredAgentRecord): string {
    const previousMs = Date.parse(record.updatedAt);
    const nowMs = Date.now();
    const nextMs = nowMs > previousMs ? nowMs : previousMs + 1;
    return new Date(nextMs).toISOString();
  }

<<<<<<< HEAD
  private inputDeliveryProbe: ((agentId: string) => boolean) | null = null;

  /** FU-694: the queued input delivery reports when it writes input to, or reads a receipt from, an agent. */
  setInputDeliveryProbe(probe: ((agentId: string) => boolean) | null): () => void {
    this.inputDeliveryProbe = probe;
    return () => {
      if (this.inputDeliveryProbe === probe) this.inputDeliveryProbe = null;
    };
  }

  private inputBeingDelivered(agentId: string): boolean {
    return this.inputDeliveryProbe?.(agentId) === true;
  }

  hasInFlightRun(agentId: string): boolean {
=======
  hasPendingPermissions(agentId: string): boolean {
    return (this.agents.get(agentId)?.pendingPermissions.size ?? 0) > 0;
  }

  /**
   * The agent's session can take a prompt into a running turn. A session declares it by offering
   * steerActiveTurn. A provider can still refuse one steer; the prompt then replaces the turn.
   */
  canSteer(agentId: string): boolean {
    return Boolean(this.agents.get(agentId)?.session?.steerActiveTurn);
  }

  private reserveProviderSwitch(
    agentId: string,
    onRelease?: () => void,
  ): { token: string; release: () => void } {
    let resolveReservation!: () => void;
    const promise = new Promise<void>((res) => {
      resolveReservation = res;
    });
    const token = randomUUID();
    const reservation = { token, promise, resolve: resolveReservation, onRelease };
    this.providerSwitchReservations.set(agentId, reservation);
    return {
      token,
      release: () => this.releaseProviderSwitchReservation(agentId, token),
    };
  }

  private releaseProviderSwitchReservation(agentId: string, token: string): void {
    const current = this.providerSwitchReservations.get(agentId);
    if (!current || current.token !== token) return;
    this.providerSwitchReservations.delete(agentId);
    current.onRelease?.();
    current.resolve();
  }

  private hasActiveProviderSwitch(agentId: string): boolean {
    return (this.activeProviderSwitches.get(agentId)?.size ?? 0) > 0;
  }

  private findPendingProviderSwitchWait(agentId: string): Promise<void> | null {
    const entries = this.activeProviderSwitches.get(agentId);
    if (!entries) return null;
    for (const entry of entries) {
      if (!entry.handedOff) return entry.waitPromise;
    }
    return null;
  }

  private hasOtherProviderSwitchReservation(agentId: string, ignoreToken?: string): boolean {
    const current = this.providerSwitchReservations.get(agentId);
    return current !== undefined && current.token !== ignoreToken;
  }

  hasPendingTurnWork(agentId: string): boolean {
    const agent = this.agents.get(agentId);
    if (!agent || agent.lifecycle !== "running") {
      return false;
    }
    return !this.runs.isNotificationOnlyRun(agentId);
  }

  wasTurnNotificationOnly(agentId: string, turnId: string): boolean {
    return this.runs.wasTurnNotificationOnly(agentId, turnId);
  }

  isRunTriggeredOnlyByNotificationFrom(
    agentId: string,
    excludedSourceIds: ReadonlySet<string>,
  ): boolean {
    return this.runs.isRunTriggeredOnlyByNotificationFrom(agentId, excludedSourceIds);
  }

  wasTurnTriggeredOnlyByNotificationFrom(
    agentId: string,
    turnId: string,
    subscriberAgentId: string,
  ): boolean {
    return this.runs.wasTurnTriggeredOnlyByNotificationFrom(agentId, turnId, subscriberAgentId);
  }

  hasInFlightRun(agentId: string, options?: { ignoreSwitchReservationToken?: string }): boolean {
    if (this.hasOtherProviderSwitchReservation(agentId, options?.ignoreSwitchReservationToken)) {
      return true;
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const agent = this.agents.get(agentId);
    if (!agent) {
      return false;
    }

    return (
      agent.lifecycle === "running" ||
      Boolean(agent.activeForegroundTurnId) ||
      this.runs.hasRun(agentId)
    );
  }

<<<<<<< HEAD
  /** A failed startup emits its terminal event before its pending foreground run settles. */
  async waitForFailedRunSettlement(agentId: string): Promise<void> {
    const pending = this.runs.getPendingRun(agentId);
    if (pending?.start.status === "failed") await pending.settledPromise;
=======
  /**
   * Notify before a running turn is stopped with no prompt replacing it: Stop and `cancel_agent`,
   * not a replacing prompt, a reload, or a rewind. Listeners run before the agent settles.
   */
  onStop(listener: (agentId: string) => void): () => void {
    this.stopListeners.add(listener);
    return () => this.stopListeners.delete(listener);
  }

  /**
   * Coordinates foreground turn end with the message delivery queue so a ready queued follow-up
   * claims the next turn seamlessly without flashing idle to clients.
   */
  setQueuedFollowUpHook(
    hook: {
      hasReadyFollowUp: (agentId: string) => boolean;
      onForegroundTurnFinalized: (agentId: string) => void;
    } | null,
  ): void {
    this.queuedFollowUpHook = hook;
  }

  /** Releases a queued follow-up turn claim when no ready follow-up remains and emits idle state. */
  releasePendingTurnClaim(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (!agent || agent.pendingTurnClaim !== "queued_follow_up") return;
    if (this.hasInFlightRun(agentId)) return;
    if (this.queuedFollowUpHook?.hasReadyFollowUp(agentId)) return;
    agent.pendingTurnClaim = null;
    this.touchUpdatedAt(agent);
    this.emitState(agent);
  }

  /** Account usage an agent's provider observed while working (see `usage_observed`). */
  onUsageObserved(listener: UsageObservedListener): () => void {
    this.usageListeners.add(listener);
    return () => this.usageListeners.delete(listener);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  subscribe(callback: AgentSubscriber, options?: SubscribeOptions): () => void {
    const targetAgentId =
      options?.agentId == null ? null : validateAgentId(options.agentId, "subscribe");
    const record: SubscriptionRecord = {
      callback,
      agentId: targetAgentId,
      includeInternal: options?.includeInternal === true,
    };
    this.subscribers.add(record);

    if (options?.replayState !== false) {
      if (record.agentId) {
        const agent = this.agents.get(record.agentId);
        if (agent) {
          callback({
            type: "agent_state",
            agent: { ...agent },
          });
        }
      } else {
        // Global subscribers skip internal agents unless they opted in.
        for (const agent of this.agents.values()) {
          if (agent.internal && !record.includeInternal) {
            continue;
          }
          callback({
            type: "agent_state",
            agent: { ...agent },
          });
        }
      }
    }

    return () => {
      this.subscribers.delete(record);
    };
  }

  subscriptionCount(): number {
    return this.subscribers.size;
  }

  listAgents(options?: { includeInternal?: boolean }): ManagedAgent[] {
    return Array.from(this.agents.values())
      .filter((agent) => options?.includeInternal === true || !agent.internal)
      .map((agent) => Object.assign({}, agent));
  }

  /** Archived internal agents still readable by id; see getRetiredInternalAgent. */
  listRetiredInternalAgents(): RetiredInternalAgent[] {
    const now = Date.now();
    const retired: RetiredInternalAgent[] = [];
    for (const [agentId, entry] of this.retiredInternalAgents) {
      if (entry.expiresAt <= now) {
        this.retiredInternalAgents.delete(agentId);
        continue;
      }
      retired.push({ record: entry.record, lastMessage: entry.lastMessage });
    }
    return retired;
  }

  async listImportableSessions(
    options?: ImportablePersistedAgentQueryOptions,
  ): Promise<ManagedImportableSessionsResult> {
    const providerEntries = Array.from(this.clients.entries()).filter(
      ([provider, client]) =>
        client.capabilities.supportsSessionListing &&
        !!client.listImportableSessions &&
        this.isProviderImportable(provider, options?.providerFilter),
    );
    const providerResults = await Promise.all(
      providerEntries.map(async ([provider, client]) => {
        const cancellation = new AbortController();
        try {
          const sessions = await withTimeout(
            client.listImportableSessions!({
              signal: cancellation.signal,
              limit: options?.limit,
              query: options?.query,
              scanLimit: options?.scanLimit,
              cwd: options?.cwd,
            }),
            IMPORTABLE_SESSION_LIST_TIMEOUT_MS,
            `Timed out listing importable sessions for provider '${provider}' after ${IMPORTABLE_SESSION_LIST_TIMEOUT_MS}ms`,
          );
          return {
            sessions: sessions
              .filter((session) => matchesImportableSessionQuery(session, options?.query))
              .map((session) => Object.assign(session, { provider })),
            error: null,
          };
        } catch (error) {
          cancellation.abort(error);
          // Some providers read history without a CLI, so only skip when listing needs one.
          if (error instanceof DefaultProviderExecutableNotFoundError) {
            return { sessions: [], error: null };
          }
          this.logger.warn(
            { err: error, provider },
            "Failed to list importable sessions for provider",
          );
          return {
            sessions: [],
            error: {
              provider,
              message: error instanceof Error ? error.message : String(error),
            },
          };
        }
      }),
    );
    const sessions = providerResults.flatMap((result) => result.sessions);

    const limit = options?.limit ?? 20;
    return {
      sessions: sessions
        .sort((a, b) => b.lastActivityAt.getTime() - a.lastActivityAt.getTime())
        .slice(0, limit),
      providerErrors: providerResults.flatMap((result) => (result.error ? [result.error] : [])),
    };
  }

  private isProviderImportable(
    provider: AgentProvider,
    providerFilter: Set<string> | undefined,
  ): boolean {
    if (this.providerEnabled.get(provider) === false) {
      return false;
    }
    if (providerFilter && !providerFilter.has(provider)) {
      return false;
    }
    return true;
  }

  async listProviderAvailability(options?: {
    forceRefresh?: boolean;
  }): Promise<ProviderAvailability[]> {
    return Promise.all(
      Array.from(this.clients.keys()).map((provider) =>
        this.getProviderAvailability(provider, options),
      ),
    );
  }

  async getProviderAvailability(
    provider: AgentProvider,
    options?: { forceRefresh?: boolean },
  ): Promise<ProviderAvailability> {
    const client = this.clients.get(provider);
    if (!client) {
      return {
        provider,
        available: false,
        error: `No client registered for provider '${provider}'`,
      };
    }

    const forceRefresh = options?.forceRefresh === true;
    if (!forceRefresh) {
      const cached = this.providerAvailabilityCache.get(provider);
      if (cached && Date.now() < cached.expiresAtMs) {
        return cached.result;
      }
      const inFlight = this.providerAvailabilityInFlight.get(provider);
      if (inFlight) {
        return inFlight.promise;
      }
    } else {
      this.invalidateProviderAvailability(provider);
    }

    const generation = this.providerAvailabilityGeneration.get(provider) ?? 0;
    const probe = (async (): Promise<ProviderAvailability> => {
      let result: ProviderAvailability;
      let ttlMs = PROVIDER_AVAILABILITY_TTL_MS;
      try {
        const available = await client.isAvailable();
        result = {
          provider,
          available,
          error: null,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn({ err: error, provider }, "Failed to check provider availability");
        result = {
          provider,
          available: false,
          error: message,
        };
        ttlMs = PROVIDER_AVAILABILITY_ERROR_TTL_MS;
      }
      if ((this.providerAvailabilityGeneration.get(provider) ?? 0) === generation) {
        this.providerAvailabilityCache.set(provider, {
          result,
          expiresAtMs: Date.now() + ttlMs,
        });
      }
      return result;
    })().finally(() => {
      const current = this.providerAvailabilityInFlight.get(provider);
      if (current && current.generation === generation && current.promise === probe) {
        this.providerAvailabilityInFlight.delete(provider);
      }
    });

    this.providerAvailabilityInFlight.set(provider, { generation, promise: probe });
    return probe;
  }

  private async requireProviderAvailableForSession(
    provider: AgentProvider,
    options?: { recheckIfUnavailable?: boolean },
  ): Promise<void> {
    let availability = await this.getProviderAvailability(provider);
    if (!availability.available && options?.recheckIfUnavailable) {
      availability = await this.getProviderAvailability(provider, { forceRefresh: true });
    }
    if (!availability.available) {
      throw new Error(
        `Provider '${provider}' is not available. Please ensure the CLI is installed.`,
      );
    }
  }

  private draftRequestKey(config: AgentSessionConfig): string {
    return JSON.stringify([
      config.provider,
      config.cwd,
      config.model ?? null,
      config.modeId ?? null,
      config.thinkingOptionId ?? null,
      config.providerOptions ?? null,
    ]);
  }

  async listDraftCommands(config: AgentSessionConfig): Promise<AgentSlashCommand[]> {
<<<<<<< HEAD
    return withCleanupAdmission(async () => {
      const normalizedConfig = await this.normalizeConfig(config, {
        resolveDefaultModel: false,
      });
      const client = this.requireClient(normalizedConfig.provider);
      if (!normalizedConfig.model) {
        return [];
      }
      const available = await client.isAvailable();
      if (!available) {
        throw new Error(
          `Provider '${normalizedConfig.provider}' is not available. Please ensure the CLI is installed.`,
        );
      }

      if (client.listCommands) {
        return await client.listCommands(normalizedConfig);
      }

      const session = await nativeDispatch(() => client.createSession(normalizedConfig));
=======
    const normalizedConfig = await this.normalizeConfig(config, { resolveDefaultModel: false });
    const client = this.requireClient(normalizedConfig.provider);
    if (!normalizedConfig.model) {
      return [];
    }
    await this.requireProviderAvailableForSession(normalizedConfig.provider);

    const requestKey = this.draftRequestKey(normalizedConfig);
    const existing = this.draftCommandsInFlight.get(requestKey);
    if (existing) {
      return existing;
    }

    const pending = (async (): Promise<AgentSlashCommand[]> => {
      if (client.listCommands) {
        return await client.listCommands(normalizedConfig);
      }

      const session = await client.createSession(normalizedConfig);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      try {
        if (!session.listCommands) {
          throw new Error(
            `Provider '${normalizedConfig.provider}' does not support listing commands`,
          );
        }
        return await session.listCommands();
      } finally {
        try {
<<<<<<< HEAD
          await nativeDispatch(() => session.close());
=======
          await session.close();
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        } catch (error) {
          this.logger.warn(
            { err: error, provider: normalizedConfig.provider },
            "Failed to close draft command listing session",
          );
        }
      }
<<<<<<< HEAD
    });
  }

  async listDraftFeatures(config: AgentSessionConfig): Promise<AgentFeature[]> {
    return withCleanupAdmission(async () => {
      const normalizedConfig = await this.normalizeConfig(config, {
        resolveDefaultModel: false,
      });
      const client = this.requireClient(normalizedConfig.provider);
      if (!normalizedConfig.model && !client.listFeatures) {
        return [];
      }
      const available = await client.isAvailable();
      if (!available) {
        throw new Error(
          `Provider '${normalizedConfig.provider}' is not available. Please ensure the CLI is installed.`,
        );
      }

      if (client.listFeatures) {
        return await client.listFeatures(normalizedConfig);
      }

      const session = await nativeDispatch(() => client.createSession(normalizedConfig));
      try {
        return session.features ?? [];
      } finally {
        try {
          await nativeDispatch(() => session.close());
=======
    })().finally(() => {
      if (this.draftCommandsInFlight.get(requestKey) === pending) {
        this.draftCommandsInFlight.delete(requestKey);
      }
    });

    this.draftCommandsInFlight.set(requestKey, pending);
    return pending;
  }

  async listDraftControls(config: AgentSessionConfig): Promise<AgentDraftControls> {
    const normalizedConfig = await this.normalizeConfig(config, { resolveDefaultModel: false });
    const client = this.requireClient(normalizedConfig.provider);
    const options = this.effectiveOptionsFor(
      normalizedConfig.provider,
      normalizedConfig.providerOptions,
    );
    if (!normalizedConfig.model && !client.listControls) {
      return { controls: [], options };
    }
    await this.requireProviderAvailableForSession(normalizedConfig.provider);

    const requestKey = this.draftRequestKey(normalizedConfig);
    const existing = this.draftControlsInFlight.get(requestKey);
    if (existing) {
      return existing;
    }

    const pending = (async (): Promise<AgentDraftControls> => {
      if (client.listControls) {
        return await client.listControls(normalizedConfig);
      }

      const session = await client.createSession(normalizedConfig);
      try {
        // The options a session opens with, as create would report them, so the controls'
        // selection matches what the first turn runs with.
        return {
          controls: session.controls ?? [],
          options: this.openedEffectiveOptions({ session, launchedOptions: options }),
        };
      } finally {
        try {
          await session.close();
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        } catch (error) {
          this.logger.warn(
            { err: error, provider: normalizedConfig.provider },
            "Failed to close draft feature listing session",
          );
        }
      }
<<<<<<< HEAD
    });
=======
    })().finally(() => {
      if (this.draftControlsInFlight.get(requestKey) === pending) {
        this.draftControlsInFlight.delete(requestKey);
      }
    });

    this.draftControlsInFlight.set(requestKey, pending);
    return pending;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  usageSession(id: string) {
    const agent = this.agents.get(id);
    return agent?.session?.usageSession?.() ?? null;
  }

  getAgent(id: string): ManagedAgent | null {
    const agent = this.agents.get(id);
    return agent ? { ...agent } : null;
  }

  /** The account credential a pooled session was launched with (for its usage), or null. Never sent to a client. */
  getAgentUsageCredential(id: string): {
    provider: string;
    credential: AccountCredential;
    label: string | null;
    accountId?: string | null;
    isCurrent: () => boolean;
  } | null {
    let agent: LiveManagedAgent;
    try {
      agent = this.requirePublicAgent(id);
    } catch {
      return null;
    }
    const credential = agent.session?.usageCredential?.() ?? null;
    if (!credential) return null;
    const { observation: _observation, ...launch } = credential;
    const session = agent.session;
    return {
      provider: agent.provider,
      ...launch,
      isCurrent: () => {
        const current = this.agents.get(id);
        return (
          !!current &&
          !current.internal &&
          current.session === session &&
          !current.pendingReplacement
        );
      },
    };
  }

  /** update-7c: every running session on a pooled account, with the last reading its own traffic produced. */
  listPooledUsageSessions(): LiveAccountSession[] {
    const sessions: LiveAccountSession[] = [];
    for (const agent of this.agents.values()) {
      if (
        agent.internal ||
        agent.archivedAt ||
        agent.pendingReplacement ||
        (agent.lifecycle !== "idle" && agent.lifecycle !== "running") ||
        !agent.instanceId ||
        !agent.session
      )
        continue;
      const credential = agent.session.usageCredential?.() ?? null;
      if (!credential || (agent.provider !== "claude" && agent.provider !== "codex")) continue;
      sessions.push({
        agentId: agent.id,
        runtimeInstanceId: agent.instanceId,
        account: {
          id: credential.accountId ?? null,
          provider: agent.provider,
          name: credential.label ?? "Pooled account",
          credential: credential.credential,
        },
        observation: credential.observation ?? null,
      });
    }
    return sessions;
  }

  async getAgentSessionUsage(id: string) {
    const agent = this.requirePublicAgent(id);
    const session = agent.session;
    if (agent.provider !== "codex") return null;
    const label = session?.usageSourceLabel?.();
    if (!session || !label) return null;
    return sessionQuotaUsage(
      label,
      () => this.getAgentQuota(id),
      () => {
        const current = this.agents.get(id);
        return (
          !!current &&
          !current.internal &&
          current.session === session &&
          !current.pendingReplacement
        );
      },
    );
  }

  async getAgentQuota(id: string): Promise<AgentQuotaSnapshot> {
    const agent = this.requirePublicAgent(id);
    const session = agent.session;
    if (!session?.getQuota || agent.pendingReplacement) {
      throw new Error("Agent quota is unavailable for this session");
    }
    const quota = await session.getQuota();
    const current = this.agents.get(agent.id);
    if (
      !current ||
      current.internal ||
      current.session !== session ||
      current.pendingReplacement ||
      quota.sessionId !== session.id
    ) {
      throw new Error("Agent session changed during quota read");
    }
    this.reportObservedQuotaLimit(current, quota, `quota:${quota.observedAt}`);
    return quota;
  }

  async waitForAgentClose(agentId: string): Promise<void> {
    // Loading during reload must wait for the replacement, not resume another writer.
    await this.lifecycleMutationTails.get(agentId)?.settled;
    await this.inFlightAgentCloses?.get(agentId)?.catch(() => undefined);
  }

  async getTimeline(id: string): Promise<AgentTimelineItem[]> {
    await this.requireHistory(id);
    const rows = await this.timeline.readRows({ agentId: id });
    return rows.map((row) => row.item);
  }

  async getTimelineRows(id: string): Promise<AgentTimelineRow[]> {
<<<<<<< HEAD
    this.requireAgent(id);
    if (this.durableTimelineStore) {
      return projectCommittedRows(await this.durableTimelineStore.getCommittedRows(id));
=======
    await this.requireHistory(id);
    return await this.timeline.readRows({ agentId: id });
  }

  /** The agent's active prompt rows and timeline head, without its replies or tool output. */
  async getTimelinePrompts(id: string): Promise<TimelinePrompts> {
    await this.requireHistory(id);
    return await this.timeline.readPrompts({ agentId: id });
  }

  /** The timeline head of a loaded agent, or null when this agent is not loaded. Never loads. */
  async getLoadedTimelineHead(id: string): Promise<TimelineHead | null> {
    if (!this.getAgent(id)) return null;
    return await this.timeline.describe({ agentId: id });
  }

  async fetchTimeline(
    id: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult> {
    await this.requireHistory(id);
    return await this.timeline.fetch({ agentId: id }, options);
  }

  async listProviderSubagents(
    parentAgentId: string,
    options?: { includeArchived?: boolean },
  ): Promise<ProviderSubagentDescriptor[]> {
    this.requirePublicParent(parentAgentId);
    return await this.providerSubagents.list(parentAgentId, options);
  }

  async archiveProviderSubagents(
    parentAgentId: string,
    options?: {
      subagentIds?: readonly string[];
      parentSubagentId?: string | null;
      archivedAt?: string;
    },
  ): Promise<{
    archived: Array<{ subagentId: string; archivedAt: string }>;
    skippedIds: string[];
  }> {
    this.requirePublicParent(parentAgentId);
    const result = await this.providerSubagents.archiveFinished(parentAgentId, options);
    for (const event of result.events) {
      this.publishProviderSubagent(event);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
    return {
      archived: result.archived,
      skippedIds: result.skippedIds,
    };
  }

<<<<<<< HEAD
  /** The prompt list of a loaded agent. A journal reads user messages only, not every payload. */
  async getTimelinePromptIndex(id: string): Promise<TimelinePromptIndex> {
    this.requireAgent(id);
    const store = this.durableTimelineStore;
    const rows = store
      ? projectCommittedRows(
          await (store.getCommittedPromptRows?.(id) ?? store.getCommittedRows(id)),
        )
      : this.timelineStore.getRows(id);
    return buildTimelinePromptIndex(this.timelineStore.getEpoch(id), rows);
  }

  /** The prompt list of an unloaded journal-backed agent, read without restoring its provider. */
  async fetchStoredTimelinePromptIndex(agentId: string): Promise<TimelinePromptIndex | null> {
    const store = this.durableTimelineStore;
    if (this.agents.has(agentId) || !store?.fetchExistingCommitted) return null;
    const page = await store.fetchExistingCommitted(agentId, { limit: 1 });
    if (!page || this.agents.has(agentId)) return null;
    const rows = await (store.getCommittedPromptRows?.(agentId) ?? store.getCommittedRows(agentId));
    if (this.agents.has(agentId)) return null;
    return buildTimelinePromptIndex(page.epoch, projectCommittedRows(rows));
  }

  fetchTimeline(id: string, options?: AgentTimelineFetchOptions): AgentTimelineFetchResult {
    this.requireAgent(id);
    return this.timelineStore.fetch(id, options);
=======
  listAgentBackgroundWork(agentId: string): AgentBackgroundWorkItem[] {
    const agent = this.agents.get(agentId);
    if (agent?.internal || (!agent && !this.backgroundWork.summary(agentId))) {
      throw new Error(`Unknown agent '${agentId}'`);
    }
    return this.backgroundWork.list(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  setDaemonBackgroundWork(input: DaemonBackgroundWorkInput): void {
    this.publishBackgroundWork(input.agentId, this.backgroundWork.setDaemonBackgroundWork(input));
  }

  removeDaemonBackgroundWork(key: DaemonBackgroundWorkKey): void {
    this.publishBackgroundWork(key.agentId, this.backgroundWork.removeDaemonBackgroundWork(key));
  }

  async stopAgentBackgroundWork({
    agentId,
    itemId,
    stopToken,
    canManageAutomation,
  }: StopAgentBackgroundWorkOptions): Promise<void> {
    if (isDaemonBackgroundWorkItem({ id: itemId })) {
      if (this.agents.get(agentId)?.internal) throw new Error(`Unknown agent '${agentId}'`);
      if (!canManageAutomation)
        throw new Error("Managing automation is required to stop daemon background work");
      await this.backgroundWork.stopDaemon(agentId, itemId, stopToken);
      return;
    }
    this.requirePublicAgent(agentId);
    // Inventory events share the session queue; drain events already received before
    // authorizing the token, including a reconnect's ownership revocation.
    await this.sessionEventTails.get(agentId)?.catch(() => undefined);
    const { session } = this.requirePublicAgent(agentId);
    if (!session?.stopBackgroundWork) throw new Error("Background work cannot be stopped");
    const providerItemId = this.backgroundWork.authorizeProviderStop(agentId, itemId, stopToken);
    await session.stopBackgroundWork(providerItemId);
  }

  getAgentBackgroundWorkSummary(agentId: string) {
    return this.backgroundWork.summary(agentId);
  }

  /**
   * Whatever the agent started and still waits to hear from: its counted background work plus the
   * agents it awaits a finish notification from. Clients read this one number.
   */
  getAgentWaitingOn(agentId: string): number {
    return (
      countedBackgroundWork(this.backgroundWork.summary(agentId)) +
      (this.awaitedAgents?.awaitedCount(agentId) ?? 0)
    );
  }

  /**
   * Subset of `getAgentWaitingOn` backed by work on this host (counted background work plus local
   * awaited agents, excluding remote-host subscriptions). Used by cross-host subscribers to prevent
   * mutual cross-host cycles from latching at `waitingOn > 0`.
   */
  getAgentLocalWaitingOn(agentId: string): number {
    return (
      countedBackgroundWork(this.backgroundWork.summary(agentId)) +
      (this.awaitedAgents?.localAwaitedCount?.(agentId) ??
        this.awaitedAgents?.awaitedCount(agentId) ??
        0)
    );
  }

  /** Counts the agents each agent awaits, and announces a change in that count. */
  setAwaitedAgents(awaited: AwaitedAgents): void {
    this.awaitedAgents = awaited;
    awaited.onAwaitedChange((agentId) => this.dispatch({ type: "waiting_on", agentId }));
  }

  /** The live session started work that will start another turn by itself. */
  hasPendingWakeup(agentId: string): boolean {
    return this.agents.get(agentId)?.session.hasPendingWakeup?.() ?? false;
  }

  private publishBackgroundWork(agentId: string, items: AgentBackgroundWorkItem[] | null): void {
    if (items) this.dispatch({ type: "background_work", agentId, items });
  }

  private clearProviderBackgroundWork(agentId: string): void {
    this.publishBackgroundWork(agentId, this.backgroundWork.clear(agentId));
  }

  /** The children each loaded public agent's current runtime reports running. */
  async listProviderSubagentActivity(): Promise<ProviderSubagentDescriptor[]> {
    // A provider can already be persisting a start before it enters the live set.
    if (this.pendingProviderStarts.size) await Promise.allSettled(this.pendingProviderStarts);
    if (!this.runningProviderSubagents.size) return [];
    interface ParentActivity {
      ids: ReadonlySet<string>;
      children: ProviderSubagentDescriptor[];
    }
    const reads: ParentActivity[] = [];
    const batch: Promise<ParentActivity>[] = [];
    for (const parent of this.agents.values()) {
      if (parent.internal) continue;
      const ids = this.runningProviderSubagents.get(parent.id);
      if (!ids?.size) continue;
      batch.push(
        this.providerSubagents.list(parent.id, { ids }).then((children) => ({ ids, children })),
      );
      if (batch.length === 128) {
        reads.push(...(await Promise.all(batch)));
        batch.length = 0;
        await setImmediate();
      }
    }
    reads.push(...(await Promise.all(batch)));
    // Closing a runtime detaches its set, even if a replacement reports the same child IDs.
    return reads.flatMap(({ ids, children }) =>
      children.filter(
        (child) =>
          this.runningProviderSubagents.get(child.parentAgentId) === ids && ids.has(child.id),
      ),
    );
  }

  async getProviderSubagent(
    parentAgentId: string,
    subagentId: string,
  ): Promise<ProviderSubagentDescriptor | null> {
    this.requirePublicParent(parentAgentId);
    return await this.providerSubagents.get(parentAgentId, subagentId);
  }

  async fetchProviderSubagentTimeline(
    parentAgentId: string,
    subagentId: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult> {
    this.requirePublicParent(parentAgentId);
    await this.requireHistory(parentAgentId);
    return this.providerSubagents.fetchTimeline(parentAgentId, subagentId, options);
  }

  async createAgent(
    config: AgentSessionConfig,
    agentId: string | undefined,
    options: CreateAgentOptions,
  ): Promise<ManagedAgent> {
<<<<<<< HEAD
    return this.trackAgentRegistrationOperation(
      withCleanupAdmission(() =>
        withWorktreeUse(config.cwd, () => this.createAgentInternal(config, agentId, options)),
      ),
    );
  }

  private async admitNewStart(
    config: AgentSessionConfig,
    options: CreateAgentOptions,
  ): Promise<void> {
    if (options.fromStoredRecord || config.internal) return;
    await this.startAdmission?.();
=======
    const resolvedAgentId = validateAgentId(agentId ?? this.idFactory(), "createAgent");
    return this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(resolvedAgentId, () =>
        this.createAgentInternal(config, resolvedAgentId, options),
      ),
    );
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  /**
   * Opens a stored agent whose provider left no session to resume: its first session, created
   * from the record as it is when the lane reaches it. A write queued ahead (`setMetadata`,
   * `setLabels`) is in that record; one queued behind applies to the live agent.
   */
  createAgentFromRecord(agentId: string, purpose?: AgentResumePurpose): Promise<ManagedAgent> {
    const resolvedAgentId = validateAgentId(agentId, "createAgentFromRecord");
    return this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(resolvedAgentId, async () => {
        const record = await this.requireRegistry().get(resolvedAgentId);
        if (!record) throw new AgentNotFoundError(resolvedAgentId);
        const config = buildSessionConfig(record, {
          validProviders: this.getRegisteredProviderIds(),
        });
        if (!config) {
          throw new Error(
            `Agent ${resolvedAgentId} references unavailable provider '${record.provider}'`,
          );
        }
        return this.createAgentInternal(
          config,
          resolvedAgentId,
          {
            approveProjectResources: !record.archivedAt,
            labels: record.labels,
            metadata: record.metadata,
            workspaceId: record.workspaceId,
            owner: record.owner,
            background: record.background,
            env: record.launchEnv,
          },
          // The stored agent's history is still its own; registration keeps it.
          { history: "keep", publishWhenReady: purpose === "history" },
        );
      }),
    );
  }

  private createAgentInternal(
    config: AgentSessionConfig,
    resolvedAgentId: string,
    options: CreateAgentOptions,
    registration: CreateAgentRegistrationOptions = { history: "discard" },
  ): Promise<ManagedAgent> {
    return this.launchAgent(resolvedAgentId, () =>
      this.createAgentSession(config, resolvedAgentId, options, registration),
    );
  }

  private async createAgentSession(
    config: AgentSessionConfig,
    resolvedAgentId: string,
    options: CreateAgentOptions,
    { history, publishWhenReady }: CreateAgentRegistrationOptions,
  ): Promise<ManagedAgent> {
    this.assertAcceptingAgentRegistrations();
<<<<<<< HEAD
    await this.admitNewStart(config, options);
    const resolvedAgentId = validateAgentId(agentId ?? this.idFactory(), "createAgent");
    this.assertInjectionLabelWrite(options.labels);
    this.validateComputerUseCreate(config, options);
    options = withoutSeatLabel(options);
    if (this.pluginLifecycle && !config.internal) {
      // Update-7 W3 (R1 P-3 seam): a create with a caller shows the hook the caller's provider, mode and mode class,
      // so a host policy for children can be applied there. Context only: a hook's changes to it are not applied.
      const caller = this.describeCreateCaller(options.labels?.[PARENT_AGENT_ID_LABEL]);
=======
    config = this.withConvertedOptions(config);
    if (this.pluginLifecycle && !config.internal) {
      const sent = exposeFeatureValuesToHook(config);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      const request = await this.pluginLifecycle.before("agent.create.before", {
        config: sent,
        env: options.env,
<<<<<<< HEAD
        labels: options.labels ?? {},
        ...(caller ? { caller } : {}),
=======
        metadata: options.metadata ?? {},
        workspaceId: options.workspaceId ?? null,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      });
      // COMPAT(featureValues): added in v0.15.0, remove after 2027-05-01. A plugin written
      // against the previous SDK edits `config.featureValues`.
      config = {
        ...foldHookFeatureValues({
          returned: request.config,
          sent,
          convert: (values) => this.convertLegacyOptions(request.config.provider, values),
        }),
        internal: config.internal,
      };
      options = { ...options, env: request.env, metadata: request.metadata ?? options.metadata };
    }
<<<<<<< HEAD
    ({ config, options } = applyLaunchEnv(config, options));
    // Update-7 W3 (R1 P-1): an internal helper agent (branch names, commit and PR text -- fed untrusted repository
    // text) skips plugin hooks, so it never gets a host's owner default; with no mode of its own it runs in its
    // provider's conservative internal mode, explicitly, never in the daemon's general default.
    if (config.internal && isUnsetModeId(config.modeId)) {
      const internalModeId = this.clients.get(config.provider)?.internalModeId;
      if (internalModeId) config = { ...config, modeId: internalModeId };
    }
    await this.deleteAgentState(resolvedAgentId);
    const { storedConfig, launchConfig, paseoToolPolicy } = await this.prepareSessionConfig(
      config,
      resolvedAgentId,
      {
        env: options?.env,
        resolveDefaultMode: !options.fromStoredRecord,
        resolveDefaultThinking: !options.fromStoredRecord,
        workerDefault: isCreatedByChat(options.labels),
        labels: options.labels,
      },
=======
    config = await this.withInheritedToolPolicy(config, options.labels);
    if (history === "keep") this.discardRuntimeState(resolvedAgentId);
    else await this.deleteAgentState(resolvedAgentId);
    const { storedConfig, launchConfig, paseoToolPolicy } = await this.prepareSessionConfig(
      config,
      { env: options?.env },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    );
    this.requireEnabledProvider(storedConfig.provider);
    const client = await this.requireAvailableClient({
      provider: storedConfig.provider,
    });
    this.paseoToolPolicies.set(resolvedAgentId, paseoToolPolicy);
    const { launchContext, paseoToolsDelivery } = await this.buildLaunchContext(
      resolvedAgentId,
      client,
      storedConfig,
      paseoToolPolicy,
      options?.env,
      {
        reason: "create",
        purpose: "interactive",
        workspaceId: options.workspaceId ?? null,
        internal: storedConfig.internal,
        title: options.initialTitle ?? storedConfig.title ?? null,
        background: options.background,
        labels: options.labels ?? {},
        metadata: options.metadata ?? {},
        approveProjectResources: options.approveProjectResources === true,
        internal: storedConfig.internal === true,
      },
    );
<<<<<<< HEAD
    const providerLaunchConfig = this.resolveProviderLaunchConfig(launchConfig, launchContext);
    const createOptions = this.buildCreateSessionOptions(options, storedConfig.provider);
    const session = await nativeDispatch(() => {
      this.assertInjectionLabelWrite(options.labels);
      options.creationAdmission?.(providerLaunchConfig);
      return client.createSession(providerLaunchConfig, launchContext, createOptions);
    });
=======
    const providerLaunchConfig = this.resolveProviderLaunchConfig(
      launchConfig,
      launchContext,
      paseoToolsDelivery,
    );
    const createOptions = this.buildCreateSessionOptions(options);
    const launchedOptions = this.launchOptionsFor({ client, own: storedConfig.providerOptions });
    const session = await client.createSession(providerLaunchConfig, launchContext, createOptions);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    await this.requireExternalMcpSupport(session, providerLaunchConfig, launchContext);
    const agent = await this.registerSession(session, storedConfig, resolvedAgentId, {
      launchedOptions,
      labels: options.labels,
      metadata: options.metadata,
      initialTitle: options.initialTitle,
      workspaceId: options.workspaceId,
      owner: options.owner,
      background: options.background,
      launchEnv: options.env ? { ...options.env } : undefined,
      publishWhenReady,
    });
<<<<<<< HEAD
    if (options.reportCreation) {
      const launchedNative = session.id;
      try {
        const child = this.currentReportIdentity(agent.id);
        if (!child) throw new Error("Native report child identity unavailable");
        await enrollNativeReportCreation(options.reportCreation, child);
      } catch (error) {
        // An unacknowledged creation must not leave an active unlinked child. Close
        // only the captured launch; never retarget cleanup to a replacement.
        await this.runLifecycleMutation(agent.id, () =>
          this.closeAgentRuntime(agent.id, () => {
            const current = this.agents.get(agent.id);
            if (
              current?.session !== session ||
              current.instanceId !== agent.instanceId ||
              // FULCRA(FU-657): before its first Codex turn (#8393) the child has no handle yet. An
              // absent handle is not a replacement; a different id still refuses the cleanup.
              !launchedNative ||
              session.id !== launchedNative ||
              (agent.persistence?.sessionId ?? launchedNative) !== launchedNative ||
              (session.describePersistence()?.sessionId ?? launchedNative) !== launchedNative
            )
              throw new Error("Unlinked native child replacement prevents cleanup", {
                cause: error,
              });
          }),
        );
        throw new Error("Native report child enrollment refused", { cause: error });
      }
    }
=======
    this.syncAgentMcpTokenAfterLaunch(resolvedAgentId, providerLaunchConfig);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    if (!agent.internal) {
      this.pluginLifecycle?.emit("agent.create.after", {
        agent: describeHookAgent({ ...agent, title: agent.config.title }),
      });
    }
    return agent;
  }

  private buildCreateSessionOptions(
    options?: { persistSession?: boolean },
    provider?: AgentProvider,
  ): AgentCreateSessionOptions | undefined {
    const persistence =
      options?.persistSession === undefined
        ? undefined
        : { persistSession: options.persistSession };
    // Claude can start a named fresh session. Bind the host launch before its first MCP call or child enrollment.
    return this.reportRegistry && provider === "claude"
      ? { ...persistence, freshSessionId: randomUUID() }
      : persistence;
  }

  // Reconstruct an agent from provider persistence. Callers should explicitly
  // hydrate timeline history after resume.
  resumeAgentFromPersistence(
    handle: AgentPersistenceHandle,
    overrides?: Partial<AgentSessionConfig>,
    agentId?: string,
    options?: ResumeAgentOptions,
    resumeOptions?: AgentResumeSessionOptions,
    requireRecord?: (record: StoredAgentRecord | null) => void,
  ): Promise<ManagedAgent> {
    const resolvedAgentId = validateAgentId(
      agentId ?? this.idFactory(),
      "resumeAgentFromPersistence",
    );
    return this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(resolvedAgentId, () =>
        this.resumeAgentFromPersistenceInternal(
          handle,
          overrides,
          resolvedAgentId,
          options,
          resumeOptions,
          requireRecord,
        ),
      ),
    );
  }

<<<<<<< HEAD
  // FU-679: a worktree removal of the agent's cwd waits for the resume, or runs first.
  private resumeAgentFromPersistenceInternal(
=======
  private resumeAgentFromPersistenceInternal(
    handle: AgentPersistenceHandle,
    overrides: Partial<AgentSessionConfig> | undefined,
    agentId: string,
    options?: ResumeAgentOptions,
    resumeOptions?: AgentResumeSessionOptions,
  ): Promise<ManagedAgent> {
    return this.launchAgent(agentId, () =>
      this.resumeAgentSession(handle, overrides, agentId, options, resumeOptions),
    );
  }

  private async resumeAgentSession(
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    handle: AgentPersistenceHandle,
    overrides?: Partial<AgentSessionConfig>,
    agentId?: string,
    options?: ResumeAgentOptions,
    resumeOptions?: AgentResumeSessionOptions,
    requireRecord?: (record: StoredAgentRecord | null) => void,
    beforeResume?: () => void,
  ): Promise<ManagedAgent> {
    const cwd = overrides?.cwd ?? (handle.metadata as Partial<AgentSessionConfig> | undefined)?.cwd;
    const resume = () =>
      this.resumeAgentFromPersistenceUnlocked(
        handle,
        overrides,
        agentId,
        options,
        resumeOptions,
        requireRecord,
        beforeResume,
      );
    return typeof cwd === "string" && cwd ? withWorktreeUse(cwd, resume) : resume();
  }

  private async resumeAgentFromPersistenceUnlocked(
    handle: AgentPersistenceHandle,
    overrides?: Partial<AgentSessionConfig>,
    agentId?: string,
    options?: {
      createdAt?: Date;
      updatedAt?: Date;
      lastUserMessageAt?: Date | null;
      labels?: Record<string, string>;
      workspaceId?: string;
      owner?: AgentOwner;
      attention?: AttentionState;
    },
    resumeOptions?: AgentResumeSessionOptions,
    requireRecord?: (record: StoredAgentRecord | null) => void,
    beforeResume?: () => void,
  ): Promise<ManagedAgent> {
    this.assertAcceptingAgentRegistrations();
    const resolvedAgentId = validateAgentId(
      agentId ?? this.idFactory(),
      "resumeAgentFromPersistence",
    );
    const metadata = (handle.metadata ?? {}) as Partial<AgentSessionConfig>;
    const mergedConfig = {
      ...metadata,
      ...overrides,
      provider: handle.provider,
    } as AgentSessionConfig;
    // Decide residency from durable state inside the lifecycle lane. A loader may
    // have read the record before a queued archive or restore completed. Residency is
    // settled before the config is prepared, because a history load reads an archived
    // agent whose working directory may be gone.
    const record = this.registry ? await this.registry.get(resolvedAgentId) : null;
<<<<<<< HEAD
    requireRecord?.(record);
    this.assertChangedInjectionLabels(options?.labels, record?.labels);
    assertComputerUseLabels({ stored: record, updates: options, replace: true });
    const labels = options?.labels ?? record?.labels;
    const currentResumeOptions = record
      ? { purpose: record.archivedAt ? ("history" as const) : ("interactive" as const) }
      : resumeOptions;
    const purpose = currentResumeOptions?.purpose ?? "interactive";
=======
    const requestedPurpose = resumeOptions?.purpose;
    const purpose = await resolveResumePurpose(record, requestedPurpose, mergedConfig.cwd);
    const currentResumeOptions = { purpose } satisfies AgentResumeSessionOptions;
>>>>>>> refs/remotes/upstream/tags/v0.22.4

    const launchEnv = record?.launchEnv;
    const workspaceId = resolveResumeWorkspaceId({ options, record });
    const { storedConfig, launchConfig, paseoToolPolicy } = await this.prepareSessionConfig(
      mergedConfig,
<<<<<<< HEAD
      resolvedAgentId,
      { purpose, labels, env: launchEnv ?? persistedLaunchEnv(mergedConfig) },
=======
      { purpose, env: launchEnv },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    );
    const client = this.requireClient(handle.provider);
    await this.requireProviderAvailableForSession(handle.provider, {
      recheckIfUnavailable: true,
    });
    this.paseoToolPolicies.set(resolvedAgentId, paseoToolPolicy);
    const { launchContext, paseoToolsDelivery } = await this.buildLaunchContext(
      resolvedAgentId,
      client,
      storedConfig,
      paseoToolPolicy,
      launchEnv ?? persistedLaunchEnv(mergedConfig),
      {
        reason: "resume",
        purpose,
<<<<<<< HEAD
        suppressPublicBaseline: resumeOptions?.purpose === "history",
        internal: storedConfig.internal,
        workspaceId: options?.workspaceId ?? null,
=======
        workspaceId,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        title: record?.title ?? mergedConfig.title ?? null,
        background: options?.background,
        ...agentEntityData(record ?? options),
        approveProjectResources: options?.approveProjectResources === true,
        internal: isInternalResume(storedConfig, record, options),
      },
    );
<<<<<<< HEAD
    const providerLaunchConfig = this.resolveProviderLaunchConfig(launchConfig, launchContext);
    beforeResume?.();
    const session = await nativeDispatch(() =>
      client.resumeSession(handle, providerLaunchConfig, launchContext, currentResumeOptions),
    );
    await this.checkDormantResumeIdentity(session, handle, beforeResume);
=======
    const providerLaunchConfig = this.resolveProviderLaunchConfig(
      launchConfig,
      launchContext,
      paseoToolsDelivery,
    );
    const launchedOptions = this.launchOptionsFor({ client, own: storedConfig.providerOptions });
    const session = await client.resumeSession(
      handle,
      providerLaunchConfig,
      launchContext,
      currentResumeOptions,
    );
    if (purpose === "history") this.historySessions.add(session);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    await this.requireExternalMcpSupport(session, providerLaunchConfig, launchContext);
    const registered = await this.registerSession(session, storedConfig, resolvedAgentId, {
      launchedOptions,
      ...options,
<<<<<<< HEAD
      labels,
=======
      // The caller read its metadata and attention before this turn in the lane; a setMetadata
      // or attention clear queued ahead of it has saved a newer record, the one the open hooks saw.
      ...(record
        ? {
            metadata: record.metadata,
            attention: extractAttention(record),
            // Shown until the reopened session reports its own.
            sessionMetrics: record.sessionMetrics,
            storedRuntimeInfo: record.runtimeInfo,
          }
        : {}),
      workspaceId,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      launchEnv,
      persistence:
        purpose === "interactive" && session.persistenceUpdatedOnResume
          ? (session.describePersistence() ?? handle)
          : handle,
      restoring: true,
      importMissingHistory: true,
      // A history read can need an interactive runtime when the working directory still exists.
      // Its status must still reflect the read, which does not start a turn.
      publishWhenReady: requestedPurpose === "history",
    });
    this.syncAgentMcpTokenAfterLaunch(resolvedAgentId, providerLaunchConfig);
    return await this.settleStoredRewind(registered);
  }

  private async checkDormantResumeIdentity(
    session: AgentSession,
    handle: AgentPersistenceHandle,
    guard?: () => void,
  ): Promise<void> {
    if (guard && !matchesContextPersistence(session, handle, false)) {
      await this.closeUnregisteredSession(session);
      throw new Error("Provider resumed a different dormant session");
    }
  }

  importProviderSession(input: {
    provider: AgentProvider;
    providerHandleId: string;
    cwd: string;
    workspaceId: string;
    labels?: Record<string, string>;
  }): Promise<ManagedAgent> {
<<<<<<< HEAD
    return this.trackAgentRegistrationOperation(
      withCleanupAdmission(() => this.importProviderSessionInternal(input)),
=======
    const resolvedAgentId = validateAgentId(this.idFactory(), "importProviderSession");
    return this.trackAgentRegistrationOperation(
      this.launchAgent(resolvedAgentId, () => this.importAgentSession(input, resolvedAgentId)),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    );
  }

  private async importAgentSession(
    input: {
      provider: AgentProvider;
      providerHandleId: string;
      cwd: string;
      workspaceId: string;
      labels?: Record<string, string>;
    },
    resolvedAgentId: string,
  ): Promise<ManagedAgent> {
    this.assertAcceptingAgentRegistrations();
<<<<<<< HEAD
    const resolvedAgentId = validateAgentId(this.idFactory(), "importProviderSession");
    this.assertInjectionLabelWrite(input.labels);
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.requireEnabledProvider(input.provider);

    const client = await this.requireAvailableClient({ provider: input.provider });
    if (!client.importSession) {
      throw new Error(`Provider '${input.provider}' does not support importing sessions`);
    }

    const { storedConfig, launchConfig, paseoToolPolicy } = await this.prepareSessionConfig(
      {
        provider: input.provider,
        cwd: input.cwd,
      },
<<<<<<< HEAD
      resolvedAgentId,
      { labels: input.labels },
=======
      { resolveDefaultModel: false },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    );
    this.paseoToolPolicies.set(resolvedAgentId, paseoToolPolicy);
    const { launchContext, paseoToolsDelivery } = await this.buildLaunchContext(
      resolvedAgentId,
      client,
      storedConfig,
      paseoToolPolicy,
      undefined,
      {
        reason: "import",
        purpose: "interactive",
        workspaceId: input.workspaceId,
        internal: storedConfig.internal,
        labels: input.labels ?? {},
        approveProjectResources: true,
      },
    );
<<<<<<< HEAD
    const providerLaunchConfig = this.resolveProviderLaunchConfig(launchConfig, launchContext);
    this.assertInjectionLabelWrite(input.labels);
=======
    const providerLaunchConfig = this.resolveProviderLaunchConfig(
      launchConfig,
      launchContext,
      paseoToolsDelivery,
    );
    const launchedOptions = this.launchOptionsFor({ client, own: storedConfig.providerOptions });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const imported = await client.importSession(
      {
        providerHandleId: input.providerHandleId,
        cwd: input.cwd,
      },
      { config: providerLaunchConfig, storedConfig, launchContext },
    );
    await this.requireExternalMcpSupport(imported.session, providerLaunchConfig, launchContext);
    let handedToRegistration = false;
    try {
      const runtimeInfo = await imported.session.getRuntimeInfo();
      const importedConfig = await this.normalizeConfig(
        stripInternalPaseoMcpServer({
          ...imported.config,
          model: runtimeInfo.model ?? imported.config.model,
        }),
        { resolveDefaultModel: false },
      );
      const importedEntries = projectImportedTimelineEntries(input.provider, imported.timeline);
      const initialTitle = resolveImportedAgentTitle(importedConfig, importedEntries);

      handedToRegistration = true;
      const agent = await this.registerSession(imported.session, importedConfig, resolvedAgentId, {
        launchedOptions,
        labels: input.labels,
        workspaceId: input.workspaceId,
        providerHistory: importedEntries,
        sessionMetrics: imported.sessionMetrics,
        persistence: imported.persistence,
        initialTitle,
        publishWhenReady: true,
      });
      this.syncAgentMcpTokenAfterLaunch(resolvedAgentId, providerLaunchConfig);
      for (const update of await this.providerSubagents.applyBatch(
        agent.id,
        imported.providerSubagentEvents ?? [],
      )) {
        this.publishProviderSubagent(update);
      }
      return agent;
    } finally {
      if (!handedToRegistration) {
        await this.closeUnregisteredSession(imported.session);
      }
    }
  }

<<<<<<< HEAD
  /** Inspect without loading, unarchiving, or exposing MCP credentials. */
  getAgentMcpRefreshState(agentId: string): Promise<AgentMcpRefreshState | null> {
    return this.runLifecycleMutation(agentId, () => this.readAgentMcpRefreshState(agentId));
  }

  private async isAgentArchived(agentId: string): Promise<boolean> {
    if (this.agents.get(agentId)?.archivedAt) return true;
    return Boolean((await this.registry?.get(agentId))?.archivedAt);
  }

  private async assertAgentUnarchived(agentId: string): Promise<void> {
    if (await this.isAgentArchived(agentId)) throw new Error(`Agent is archived: ${agentId}`);
  }

  private mcpConfigRevision(value: unknown): string {
    return createHmac("sha256", this.mcpRevisionKey).update(JSON.stringify(value)).digest("hex");
  }

  private supportsQuietMcpRefresh(agent: ActiveManagedAgent, closeRecovery = false): boolean {
    return Boolean(
      agent.persistence?.sessionId &&
      agent.persistence.provider === agent.provider &&
      ["claude", "codex"].includes(agent.provider) &&
      (closeRecovery || !this.failedMcpRefreshCloses.has(agent.session)) &&
      agent.session.capabilities.supportsMcpServers &&
      agent.session.capabilities.supportsSessionPersistence,
    );
  }

  private async readAgentMcpRefreshState(agentId: string): Promise<AgentMcpRefreshState | null> {
    const live = this.agents.get(agentId);
    if (live) {
      if (live.internal) return null;
      return this.liveMcpRefreshState(live, this.readMcpRefreshAdmission(live));
    }
    const record = await this.registry?.get(agentId);
    if (!record || record.internal) return null;
    return {
      provider: record.provider,
      sessionId: record.persistence?.sessionId ?? null,
      configRevision: this.mcpConfigRevision(record),
      lifecycle: "closed",
      supported: false,
      mcpServerNames: Object.keys(record.config?.mcpServers ?? {}).sort(),
    };
  }

  private readMcpRefreshAdmission(agent: ManagedAgent): {
    revision: string;
    allowed: boolean;
    contextRotationAllowed?: boolean;
  } {
    if (!this.mcpRefreshAdmission) return { revision: "unmanaged", allowed: true };
    try {
      const value = this.mcpRefreshAdmission(agent);
      if (
        typeof value?.revision === "string" &&
        value.revision.length > 0 &&
        typeof value.allowed === "boolean"
      ) {
        return {
          revision: value.revision,
          allowed: value.allowed,
          ...(value.contextRotationAllowed !== undefined
            ? { contextRotationAllowed: value.contextRotationAllowed === true }
            : {}),
        };
      }
    } catch {
      // Missing/unreadable authority and accidental async hooks fail closed without leaking diagnostics.
    }
    return { revision: "unavailable", allowed: false };
  }

  private liveMcpRefreshState(
    live: ActiveManagedAgent,
    admission: { revision: string; allowed: boolean },
  ): AgentMcpRefreshState {
    const runtimeRevision = this.mcpRuntimeRevisions.get(live.session) ?? randomUUID();
    this.mcpRuntimeRevisions.set(live.session, runtimeRevision);
    return {
      provider: live.provider,
      sessionId: live.persistence?.sessionId ?? null,
      configRevision: this.mcpConfigRevision({
        config: live.config,
        persistence: live.persistence,
        owner: live.owner,
        runtimeRevision,
        admission,
      }),
      lifecycle: live.lifecycle,
      supported: this.supportsQuietMcpRefresh(live),
      mcpServerNames: Object.keys(live.config.mcpServers ?? {}).sort(),
    };
  }

  /** The resumed runtime keeps the old lastError; after a close recovery it no longer applies. */
  private async clearRecoveredCloseError(agentId: string): Promise<void> {
    const recovered = this.agents.get(agentId);
    if (!recovered || recovered.lastError !== FAILED_MCP_CLOSE_ERROR) return;
    recovered.lastError = undefined;
    await this.persistSnapshot(recovered);
    this.emitState(recovered);
  }

  /** FU-230: a fenced reconnect on a retained failed-close runtime; `moved` is true once that exact runtime changed. */
  private captureCloseRecovery(
    reconnect: boolean,
    existing: ActiveManagedAgent,
  ): { moved(): boolean } | null {
    const retainedSession = existing.session;
    if (
      !reconnect ||
      existing.lifecycle !== "error" ||
      !this.failedMcpRefreshCloses.has(retainedSession) ||
      !this.supportsQuietMcpRefresh(existing, true)
    )
      return null;
    return {
      moved: () =>
        this.agents.get(existing.id) !== existing || existing.session !== retainedSession,
    };
  }

  private mcpRefreshFailureReason(
    agentId: string,
    original: AgentSession,
    closeStarted: boolean,
  ): AgentMcpRefreshResult["reason"] {
    if (!closeStarted) return "prepare_failed";
    if (this.agents.get(agentId)?.session === original) return "close_failed";
    return "resume_failed";
  }

  private dormantMcpAdmission(record: StoredAgentRecord) {
    return this.readMcpRefreshAdmission({
      ...record,
      config: buildStoredAgentConfig(record),
      session: null,
      lifecycle: "closed",
    } as unknown as ManagedAgent);
  }

  private async reconnectDormantAgent(
    request: AgentMcpRefreshInput,
    initialState: AgentMcpRefreshState | null,
    guard?: () => void,
  ): Promise<AgentMcpRefreshResult> {
    if (!initialState || initialState.lifecycle !== "closed" || request.reconnect !== true)
      return { outcome: "refused", reason: "not_resident", state: initialState };
    const { agentId, expected, changes } = request;
    let state: AgentMcpRefreshState | null = initialState;
    const refused = (reason: AgentMcpRefreshResult["reason"]): AgentMcpRefreshResult => ({
      outcome: "refused",
      reason,
      state,
    });
    // Quietly restore the same durable session. Do not run the owner's reload path:
    // it revokes delegation and can restore archived workspaces.
    if (
      state.provider !== expected.provider ||
      state.sessionId !== expected.sessionId ||
      state.configRevision !== expected.configRevision
    )
      return refused("stale");
    if (Object.keys(changes).length || request.toolPolicy !== undefined)
      return refused("invalid_changes");
    const record = await this.registry?.get(agentId);
    if (!record || record.archivedAt || record.internal || !record.persistence?.sessionId)
      return refused("not_resident");
    const authority = (value: StoredAgentRecord) => this.dormantMcpAdmission(value);
    const admission = authority(record);
    if (!admission.allowed) return refused("stale");
    try {
      this.invokeReportRelaunchGuard(guard);
      await this.resumeAgentFromPersistenceInternal(
        record.persistence,
        buildStoredAgentConfig(record),
        agentId,
        {
          createdAt: new Date(record.createdAt),
          updatedAt: new Date(record.updatedAt ?? record.createdAt),
          lastUserMessageAt: record.lastUserMessageAt ? new Date(record.lastUserMessageAt) : null,
          labels: record.labels,
          workspaceId: record.workspaceId,
          owner: record.owner,
          attention: extractAttention(record),
        },
        { purpose: "interactive" },
        (fresh) => {
          if (
            !fresh ||
            fresh.archivedAt ||
            this.mcpConfigRevision(fresh) !== this.mcpConfigRevision(record) ||
            authority(fresh).revision !== admission.revision ||
            !authority(fresh).allowed
          )
            throw new Error("Dormant session changed before account switch");
          this.invokeReportRelaunchGuard(guard);
        },
        () => {
          if (authority(record).revision !== admission.revision || !authority(record).allowed)
            throw new Error("Dormant session authority changed before resume");
          this.invokeReportRelaunchGuard(guard);
        },
      );
      state = await this.readAgentMcpRefreshState(agentId);
      return { outcome: "refreshed", reason: null, state };
    } catch {
      state = await this.readAgentMcpRefreshState(agentId);
      return { outcome: "failed", reason: "resume_failed", state };
    }
  }

  /** Patch an already owned, quiet runtime; never import or replay a provider session. */
  refreshAgentMcp(input: AgentMcpRefreshInput): Promise<AgentMcpRefreshResult> {
    // Copy and validate before queuing so a caller cannot mutate the admitted request.
    const request = AgentMcpRefreshInputSchema.parse(input);
    const reportRelaunch = this.captureReportRelaunch(request.agentId);
    const quietGuard = reportRelaunch?.beforeClose;
    return this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(request.agentId, async (): Promise<AgentMcpRefreshResult> => {
        const { agentId, expected, changes } = request;
        let state = await this.readAgentMcpRefreshState(agentId);
        const refused = (
          reason: AgentMcpRefreshResult["reason"],
          busyDetail?: string,
        ): AgentMcpRefreshResult => ({
          outcome: "refused",
          reason,
          ...(busyDetail ? { busyDetail } : {}),
          state,
        });
        const existing = this.agents.get(agentId);
        // A history runtime can be resident for an archived record.
        if (await this.isAgentArchived(agentId)) return refused("not_resident");
        if (!existing?.session) return this.reconnectDormantAgent(request, state, quietGuard);
        // FU-230: native close recovery. A failed close retains its writer in "error" and refuses every operation. Only
        // a fenced reconnect may close that exact runtime again and resume the same session with its history, so the
        // controller can finish the original account-switch receipt and keep the chat.
        const closeRecovery = this.captureCloseRecovery(request.reconnect === true, existing);
        if (!state?.supported && !closeRecovery) return refused("unsupported");
        const stale = () =>
          !state ||
          state.provider !== expected.provider ||
          state.sessionId !== expected.sessionId ||
          state.configRevision !== expected.configRevision ||
          closeRecovery?.moved() === true;
        if (stale()) return refused("stale");
        // Update-7 (and H7's provider recovery): a RECONNECT may restart a session whose provider turn failed (lifecycle
        // "error": a usage limit, a lost login), which is exactly what it is for -- the runtime is replaced and the
        // same session resumed with its history. A runtime that could not be closed takes the close recovery above, and
        // nothing else changes: every other busy condition still refuses.
        const restartable = () =>
          request.reconnect === true &&
          existing.lifecycle === "error" &&
          (closeRecovery !== null || !this.failedMcpRefreshCloses.has(existing.session));
        // FU-790: the first busy condition that holds, as a short safe code (never text from the session).
        const busyCode = (): string | null => {
          if (existing.lifecycle !== "idle" && !restartable())
            return existing.lifecycle === "running" ? "active_turn" : "not_idle";
          if (this.hasInFlightRun(agentId)) return "in_flight_run";
          // FU-694: an account switch during an input write or receipt read aborts it. Wait until it ends.
          if (this.inputBeingDelivered(agentId)) return "input_delivery";
          if (existing.activeTurnId !== null) return "active_turn";
          if (existing.pendingReplacement) return "pending_replacement";
          if (existing.pendingPermissions.size > 0 || existing.inFlightPermissionResponses.size > 0)
            return "pending_permission";
          if (this.foregroundMutationTails.has(agentId)) return "foreground_mutation";
          if (this.providerSubagents.list(agentId).some((child) => child.status === "running"))
            return "subagent_running";
          // FU-496: an idle turn can still own background work (an async subagent, a background shell). A switch or
          // reconnect replaces the runtime and would end it, so it waits like a running turn.
          const background = existing.backgroundWork?.count ?? 0;
          return background > 0 ? `async_work:${Math.min(background, 999)}` : null;
        };
        const busyNow = busyCode();
        if (busyNow) return refused("busy", busyNow);
        const nextConfig = mcpRefreshConfig(existing.config, changes, request.toolPolicy);
        if (!nextConfig) return refused("invalid_changes");
        const { mcpServers } = nextConfig;
        try {
          this.validateToolPolicyServers(nextConfig);
        } catch {
          return refused("invalid_changes");
        }
        if (
          !request.reconnect &&
          JSON.stringify(mcpServers) === JSON.stringify(existing.config.mcpServers ?? {}) &&
          JSON.stringify(nextConfig.toolPolicy ?? null) ===
            JSON.stringify(existing.config.toolPolicy ?? null)
        ) {
          return { outcome: "unchanged", reason: null, state };
        }
        let closeStarted = false;
        this.mcpRefreshes.add(agentId);
        try {
          await this.reloadQuietMcpSession(existing, nextConfig, async () => {
            // Launch hooks may await. Return a synchronous commit fence after draining their events.
            await this.drainSessionEvents(agentId);
            return () => {
              const admission = this.readMcpRefreshAdmission(existing);
              state = this.liveMcpRefreshState(existing, admission);
              if (!admission.allowed || stale()) throw new QuietMcpRefreshRefusal("stale");
              const busyLate = busyCode();
              if (busyLate) throw new QuietMcpRefreshRefusal("busy", busyLate);
              reportRelaunch?.beforeClose();
              closeStarted = true;
            };
          });
          if (closeRecovery) await this.clearRecoveredCloseError(agentId);
          return {
            outcome: "refreshed",
            reason: null,
            state: await this.readAgentMcpRefreshState(agentId),
          };
        } catch (error) {
          if (error instanceof QuietMcpRefreshRefusal)
            return refused(error.reason, error.busyDetail);
          // Do not return provider exception text: it can include MCP environment/header secrets.
          return {
            outcome: "failed",
            reason: this.mcpRefreshFailureReason(agentId, existing.session, closeStarted),
            state: await this.readAgentMcpRefreshState(agentId),
          };
        } finally {
          this.mcpRefreshes.delete(agentId);
        }
      }).then(async (result) => {
        if (result.outcome === "refreshed" && reportRelaunch) await reportRelaunch.finish();
        return result;
      }),
    );
  }

  /** Only the original private controller channel may initiate a rotation. No new ownership is inferred. */
  rotateAgentContext(
    input: AgentContextRotateInput,
    channelGuard: () => void,
  ): Promise<AgentContextRotateResult> {
    const request = AgentContextRotateInputSchema.parse(structuredClone(input));
    const reportRelaunch = request.pauseOnly
      ? undefined
      : this.captureReportRelaunch(request.agentId, true);
    return this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(request.agentId, async () => {
        const existing = this.agents.get(request.agentId);
        const result = (
          outcome: AgentContextRotateResult["outcome"],
          reason: string | null,
          sessionId: string | null = null,
        ): AgentContextRotateResult => ({
          outcome,
          reason,
          rotationId: request.rotationId,
          previousSessionId: request.expected.sessionId,
          sessionId,
        });
        // A host-owned admission hook is mandatory. Its unmanaged refresh fallback grants no rotation authority.
        if (
          !existing?.session ||
          !this.registry ||
          !this.mcpRefreshAdmission ||
          !this.supportsQuietMcpRefresh(existing)
        )
          return result("refused", "unsupported");
        // A registered report identity must move with the context. A session that never registered one has
        // nothing to move; an unreadable registry refuses.
        if (
          this.reportRegistry &&
          !request.pauseOnly &&
          !reportRelaunch &&
          (await this.reportRegistry.registrationOf(request.agentId)) !== "unregistered"
        )
          return result("refused", "ownership_rebind_unavailable");
        const admission = this.readMcpRefreshAdmission(existing);
        const assertAuthority = () => {
          channelGuard();
          this.assertAcceptingAgentRegistrations();
          const current = this.readMcpRefreshAdmission(existing);
          const state = this.liveMcpRefreshState(existing, current);
          const changed = Object.entries({
            admissionRotation: admission.contextRotationAllowed !== true,
            currentRotation: current.contextRotationAllowed !== true,
            admissionAllowed: !admission.allowed,
            currentAllowed: !current.allowed,
            admissionRevision: current.revision !== admission.revision,
            configRevision: state.configRevision !== request.expected.configRevision,
            provider: state.provider !== request.expected.provider,
            sessionId: state.sessionId !== request.expected.sessionId,
            archived: Boolean(existing.archivedAt),
          })
            .filter(([, failed]) => failed)
            .map(([name]) => name);
          if (changed.length) {
            // Names only; the operator needs to know which fence moved, never the values.
            console.warn(`[context-rotation] refused stale: ${changed.join(", ")}`);
            throw new QuietMcpRefreshRefusal("stale");
          }
        };
        const busy = () =>
          existing.pendingReplacement ||
          existing.pendingPermissions.size > 0 ||
          existing.inFlightPermissionResponses.size > 0 ||
          this.foregroundMutationTails.has(existing.id) ||
          this.providerSubagents.list(existing.id).some((child) => child.status === "running");
        let started = false;
        this.mcpRefreshes.add(existing.id);
        const previous = structuredClone(existing.persistence!);
        const receipt = {
          rotationId: request.rotationId,
          agentId: existing.id,
          expected: request.expected,
          previous,
          cwd: existing.cwd,
          at: new Date().toISOString(),
        };
        try {
          assertAuthority();
          if (busy()) return result("refused", "busy");
          // The old resume handle reaches durable storage before any interrupt or close.
          await this.registry.writeContextRotation(
            existing.id,
            request.rotationId,
            { ...receipt, phase: "prepared" },
            assertAuthority,
          );
          assertAuthority();
          started = true;
          const canceled = await this.cancelAgentRunNow(existing.id, { rotating: true });
          if (canceled.status === "refused") return result("failed", "interrupt_refused");
          await this.drainSessionEvents(existing.id);
          assertAuthority();
          if (busy()) return result("refused", "busy");
          if (request.pauseOnly) {
            await this.registry.writeContextRotation(
              existing.id,
              request.rotationId,
              { ...receipt, phase: "paused" },
              assertAuthority,
            );
            return result("paused", null, previous.sessionId);
          }
          await this.reloadQuietMcpSession(
            existing,
            existing.config,
            async () => {
              await this.drainSessionEvents(existing.id);
              return () => {
                assertAuthority();
                if (busy()) throw new QuietMcpRefreshRefusal("busy");
                reportRelaunch?.beforeClose();
              };
            },
            {
              check: assertAuthority,
              record: async (handle) => {
                await this.registry!.writeContextRotation(
                  existing.id,
                  request.rotationId,
                  { ...receipt, phase: "created", current: handle },
                  assertAuthority,
                );
              },
            },
          );
          const current = this.agents.get(existing.id)?.persistence;
          if (!current) throw new Error("Rotation persistence unavailable");
          await this.registry.writeContextRotation(
            existing.id,
            request.rotationId,
            { ...receipt, phase: "rotated", current },
            assertAuthority,
          );
          return result("rotated", null, current.sessionId);
        } catch (error) {
          logRotationFailure(error);
          return result(
            error instanceof QuietMcpRefreshRefusal && !started ? "refused" : "failed",
            error instanceof QuietMcpRefreshRefusal ? error.reason : "rotation_failed",
          );
        } finally {
          this.mcpRefreshes.delete(existing.id);
        }
      }).then(async (result) => {
        if (result.outcome === "rotated" && reportRelaunch) {
          try {
            channelGuard();
            await reportRelaunch.finish();
            channelGuard();
          } catch {
            return { ...result, outcome: "failed" as const, reason: "ownership_rebind_failed" };
          }
        }
        return result;
      }),
    );
  }

  private retainFailedMcpRuntime(existing: ActiveManagedAgent, session: AgentSession): void {
    const retained: ActiveManagedAgent = {
      ...existing,
      session,
      lifecycle: "error",
      activeForegroundTurnId: null,
      lastError: FAILED_MCP_CLOSE_ERROR,
    };
    this.failedMcpRefreshCloses.add(session);
    this.agents.set(existing.id, retained);
    this.emitState(retained);
  }

  private async closeFailedMcpReplacement(
    existing: ActiveManagedAgent,
    session: AgentSession,
  ): Promise<void> {
    try {
      await this.closeReloadedSession(session, existing.id);
    } catch {
      // Cleanup must retain an unacknowledged writer, including a mismatched native identity.
      this.retainFailedMcpRuntime(existing, session);
    }
  }

  private async prepareQuietMcpLaunch(
    existing: ActiveManagedAgent,
    storedConfig: AgentSessionConfig,
    client: AgentClient,
    paseoToolPolicy: ProviderPaseoToolsPolicy | undefined,
    beforeClose: () => Promise<() => void>,
    selection?: { labels: Record<string, string>; policy: ProviderPaseoToolsPolicy | undefined },
  ) {
    const agentId = existing.id;
    const previousLaunch = this.reportLaunches.get(agentId);
    const reportLaunch = this.prepareNativeReportLaunch(agentId);
    const launchConfig = this.applyDaemonAppendSystemPrompt(
      withRuntimePaseoMcpServer({
        config: storedConfig,
        agentId,
        mcpAuthToken: this.mcpAuthToken,
        nativeReportWitness: reportLaunch?.witness,
        mcpBaseUrl:
          this.paseoToolsEnabled && isPaseoToolPolicyEnabled(paseoToolPolicy)
            ? this.mcpBaseUrl
            : null,
      }),
    );
    if (storedConfig.provider === "codex") {
      launchConfig.computerUse = this.computerUseForLaunch(
        selection?.labels ?? existing.labels,
        existing.persistence,
      );
    }
    let context: AgentLaunchContext;
    let commitClose: () => void;
    try {
      context = await this.buildLaunchContext(
        agentId,
        client,
        storedConfig.cwd,
        paseoToolPolicy,
        undefined,
        {
          reason: "refresh",
          purpose: "interactive",
          workspaceId: existing.workspaceId,
          internal: existing.internal,
        },
      );
      commitClose = await beforeClose();
    } catch (error) {
      if (selection && this.reportLaunches.get(agentId) === reportLaunch) {
        if (previousLaunch) this.reportLaunches.set(agentId, previousLaunch);
        else this.reportLaunches.delete(agentId);
      }
      throw error;
    }
    const providerConfig = this.resolveProviderLaunchConfig(launchConfig, context);
    return {
      context,
      providerConfig,
      commitClose: () => {
        try {
          commitClose();
        } catch (error) {
          if (selection && this.reportLaunches.get(agentId) === reportLaunch) {
            if (previousLaunch) this.reportLaunches.set(agentId, previousLaunch);
            else this.reportLaunches.delete(agentId);
          }
          throw error;
        }
      },
    };
  }

  private async reloadQuietMcpSession(
    existing: ActiveManagedAgent,
    storedConfig: AgentSessionConfig,
    beforeClose: () => Promise<() => void>,
    rotation?: { check(): void; record(handle: AgentPersistenceHandle): Promise<void> },
    selection?: { labels: Record<string, string>; policy: ProviderPaseoToolsPolicy | undefined },
  ): Promise<void> {
    this.assertAcceptingAgentRegistrations();
    const agentId = existing.id;
    const handle = existing.persistence!; // Admission requires a persisted native session.
    const client = this.requireClient(existing.provider);
    // Preserve the captured tool policy and saved config; do not re-resolve provider defaults.
    const paseoToolPolicy = selection ? selection.policy : this.paseoToolPolicies.get(agentId);
    const { context, providerConfig, commitClose } = await this.prepareQuietMcpLaunch(
      existing,
      storedConfig,
      client,
      paseoToolPolicy,
      beforeClose,
      selection,
    );
    let closed: ManagedAgentClosed | undefined;
    let session: AgentSession | undefined;
    let registered = false;
    // No await between host authority validation and the old provider's close invocation.
    // Refusal remains outside cleanup: the original runtime has not been touched.
    commitClose();
    try {
      await this.closeReloadedSession(existing.session, agentId);
      await this.drainSessionEvents(agentId);
      closed = await this.prepareAgentForClosure(existing, "MCP configuration refreshed");
      await this.persistSnapshot(closed);
      this.assertAcceptingAgentRegistrations();
      rotation?.check();
      this.paseoToolPolicies.set(agentId, paseoToolPolicy);
      session = await nativeDispatch(() =>
        rotation
          ? client.createSession(providerConfig, context, { freshSessionId: randomUUID() })
          : client.resumeSession(handle, providerConfig, context),
      );
      await this.requireExternalMcpSupport(session, providerConfig, context);
      const resumed = session.describePersistence();
      if (!matchesContextPersistence(session, handle, Boolean(rotation))) {
        throw new Error("Provider resumed a different session during MCP refresh");
      }
      if (rotation) {
        rotation.check();
        if (!resumed?.sessionId) throw new Error("Fresh context persistence unavailable");
        await rotation.record(resumed);
        rotation.check();
      }
      await this.registerSession(session, storedConfig, agentId, {
        labels: selection?.labels ?? existing.labels,
        workspaceId: existing.workspaceId,
        owner: existing.owner,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
        lastUserMessageAt: existing.lastUserMessageAt,
        historyPrimed: existing.historyPrimed,
        lastUsage: existing.lastUsage,
        lastError: existing.lastError,
        attention: existing.attention,
        deferFailureCleanup: true,
      });
      registered = true;
    } catch (error) {
      const replacement = this.agents.get(agentId);
      if (session && replacement?.session === session) {
        registered = true; // A partial registration still owns the writer.
        this.retainFailedMcpRuntime(replacement, session);
      } else if (closed) {
        this.emitClosedAgent(closed, { persist: false });
      } else {
        this.retainFailedMcpRuntime(existing, existing.session);
      }
      throw error;
    } finally {
      if (session && !registered) await this.closeFailedMcpReplacement(existing, session);
    }
  }

  // Hot-reload an active agent session with config overrides. By default the
  // in-memory timeline is preserved (used for voice-mode toggles and similar
  // config swaps). When `rehydrateFromDisk` is set, a complete provider replay
  // replaces the timeline and mints a new epoch. A failed replay keeps the old rows.
  // This is what the
  // user-facing "Reload agent" action wants when the on-disk session was
  // mutated outside Paseo.
  reloadAgentSession(
    agentId: string,
    overrides?: Partial<AgentSessionConfig>,
    options?: { rehydrateFromDisk?: boolean },
    handle?: TrustedOperationHandle,
=======
  /**
   * Hot-reloads an active agent session, optionally with config overrides (voice-mode toggles and
   * similar config swaps). The timeline is kept as it is. Reload agent then brings in what the
   * provider's history adds with `reconcileProviderHistory`.
   */
  reloadAgentSession(
    agentId: string,
    overrides?: Partial<AgentSessionConfig>,
    options?: { rehydrateFromDisk?: boolean; requireVoiceSpeak?: boolean },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  ): Promise<ManagedAgent> {
    const reportRelaunch = this.captureReportRelaunch(agentId);
    return this.trackAgentRegistrationOperation(
<<<<<<< HEAD
      this.runLifecycleMutation(agentId, () =>
        this.withStoredInput(
          agentId,
          "configure",
          undefined,
          (operationHandle) =>
            this.reloadAgentSessionInternal(
              agentId,
              overrides,
              options,
              operationHandle,
              reportRelaunch?.beforeClose,
            ),
          commandPayload("reload", { overrides, options }),
          handle,
        ),
      ).then(async (result) => {
        if (reportRelaunch) await reportRelaunch.finish();
        return result;
=======
      this.runLifecycleMutation(agentId, async () => {
        await this.reconcilePendingProviderSwitchUnlocked(agentId);
        return (await this.reloadSession(agentId, overrides, options)).agent;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      }),
    );
  }

<<<<<<< HEAD
  private invokeReportRelaunchGuard(guard?: () => void): void {
    guard?.();
  }

  private async reloadAgentSessionInternal(
    agentId: string,
    overrides?: Partial<AgentSessionConfig>,
    options?: { rehydrateFromDisk?: boolean },
    operationHandle?: TrustedOperationHandle,
    reportRelaunchBeforeClose?: () => void,
  ): Promise<ManagedAgent> {
    this.assertAcceptingAgentRegistrations();
    let existing = this.requireSessionAgent(agentId);
    await this.assertAgentUnarchived(agentId);
    await this.cancelRunForReload(agentId, operationHandle);
    existing = this.requireSessionAgent(agentId);
    const rehydrateFromDisk = options?.rehydrateFromDisk ?? false;
    const preservedHistoryPrimed = existing.historyPrimed;
=======
  /**
   * Reconciles any open durable provider-switch intent left behind by a crash or partial failure.
   * Safe to call before loading a stored agent or inspecting its history.
   */
  async reconcilePendingProviderSwitch(agentId: string): Promise<void> {
    const scope: TimelineScope = { agentId };
    const head = await this.timeline.describe(scope);
    if (!head?.providerSwitch) return;
    await this.runLifecycleMutation(agentId, () =>
      this.reconcilePendingProviderSwitchUnlocked(agentId),
    );
  }

  private async reconcilePendingProviderSwitchUnlocked(agentId: string): Promise<void> {
    const scope: TimelineScope = { agentId };
    const head = await this.timeline.describe(scope);
    const intent = head?.providerSwitch;
    if (!intent) return;
    if (intent.phase === "preparing") {
      await this.timeline.abandonProviderSwitch(scope, intent.id);
      return;
    }
    if (this.registry) {
      const record = await this.registry.get(agentId);
      if (record) {
        const previousSessions = appendUniquePreviousSession(
          record.previousSessions,
          intent.fromPersistence,
        );
        const repaired: StoredAgentRecord = {
          ...record,
          provider: intent.toProvider,
          config: intent.toConfig ?? null,
          lastModeId: intent.toConfig?.modeId ?? null,
          persistence: intent.targetPersistence ?? null,
          ...(previousSessions ? { previousSessions } : {}),
          controls: undefined,
          runtimeInfo: undefined,
          sessionMetrics: undefined,
          lastStatus: "closed",
          updatedAt: new Date().toISOString(),
        };
        await this.registry.upsert(repaired);
      }
    }
    await this.timeline.completeProviderSwitch(scope, intent.id);
  }

  /**
   * Switches an existing Paseo agent to a fresh session on a different provider under the same
   * `agentId`, preserving visible history, recording a durable `provider_switch` marker, and
   * returning the handoff-enriched prompt for turn 1 on the new provider.
   */
  switchAgentProvider(
    agentId: string,
    input: SwitchAgentProviderInput,
  ): Promise<SwitchAgentProviderResult> {
    const resolvedAgentId = validateAgentId(agentId, "switchAgentProvider");
    let resolveWait!: () => void;
    const waitPromise = new Promise<void>((res) => {
      resolveWait = res;
    });
    const activeSwitch = { handedOff: false, waitPromise, resolveWait };
    const markHandedOff = () => {
      if (activeSwitch.handedOff) return;
      activeSwitch.handedOff = true;
      activeSwitch.resolveWait();
    };
    let entries = this.activeProviderSwitches.get(resolvedAgentId);
    if (!entries) {
      entries = new Set();
      this.activeProviderSwitches.set(resolvedAgentId, entries);
    }
    entries.add(activeSwitch);
    return this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(resolvedAgentId, () =>
        this.launchAgent(resolvedAgentId, () =>
          this.switchAgentProviderUnlocked(resolvedAgentId, input, markHandedOff),
        ),
      ).finally(() => {
        markHandedOff();
        entries.delete(activeSwitch);
        if (entries.size === 0 && this.activeProviderSwitches.get(resolvedAgentId) === entries) {
          this.activeProviderSwitches.delete(resolvedAgentId);
        }
      }),
    );
  }

  private assertSourceAgentIdleForSwitch(
    agentId: string,
    existingLive: ActiveManagedAgent | null,
  ): void {
    if (!existingLive) return;
    if (this.hasInFlightRun(agentId) || existingLive.activeForegroundTurnId) {
      throw new AgentTurnBusyError(`Cannot switch provider while agent ${agentId} is running`);
    }
    if (existingLive.pendingPermissions.size > 0) {
      throw new Error(
        `Cannot switch provider while agent ${agentId} has pending permission requests`,
      );
    }
  }

  /** Cut a running turn for a switch, once the target is known to be usable. */
  private async interruptRunForSwitch(agentId: string, toProvider: AgentProvider): Promise<void> {
    if (!this.hasInFlightRun(agentId)) return;
    this.requireEnabledProvider(toProvider);
    await this.requireAvailableClient({ provider: toProvider });
    await this.cancelAgentRunBefore(agentId, "switch");
  }

  private async ensureSourceAgentReadyForSwitch(
    agentId: string,
    scope: TimelineScope,
    storedRecord: StoredAgentRecord | null,
  ): Promise<ActiveManagedAgent | null> {
    if (storedRecord?.archivedAt) {
      throw new Error(`Agent is archived: ${agentId}`);
    }
    const existingLive = this.agents.get(agentId) ?? null;
    if (existingLive) {
      this.assertSourceAgentIdleForSwitch(agentId, existingLive);
      await this.settleOpenRewind(existingLive, { judge: false });
      return existingLive;
    }
    if (!storedRecord) {
      throw new AgentNotFoundError(agentId);
    }
    return await this.prepareDormantAgentForSwitch(agentId, scope, storedRecord);
  }

  private async prepareDormantAgentForSwitch(
    agentId: string,
    scope: TimelineScope,
    storedRecord: StoredAgentRecord,
  ): Promise<ActiveManagedAgent | null> {
    const existingHead = await this.timeline.describe(scope);
    if (existingHead?.rewind) {
      if (!existingHead.rewind.cut) {
        throw new RewindOutcomeUnknownError();
      }
      const completion = await this.timeline.completeRewind(scope, existingHead.rewind.id, {
        publish: (commit) => this.publishRetirement(agentId, commit),
      });
      if (completion.kind === "unpublished") {
        this.logger.error(
          { err: completion.error, agentId },
          "Failed to publish committed rewind before provider switch",
        );
      }
      return null;
    }
    if (existingHead) {
      return null;
    }
    if (!storedRecord.persistence) {
      await this.timeline.open(scope);
      return null;
    }
    const handle = toPersistenceHandle(storedRecord.persistence);
    await this.resumeAgentFromPersistenceInternal(
      handle,
      toResumeConfigFromStored(storedRecord),
      agentId,
      toResumeOptionsFromStored(storedRecord),
    );
    return this.requireSessionAgent(agentId);
  }

  private async extractSwitchSourceContext(
    agentId: string,
    existingLive: ActiveManagedAgent | null,
    storedRecord: StoredAgentRecord | null,
  ) {
    const raw = existingLive
      ? extractSwitchSourceFromLive(existingLive, storedRecord)
      : extractSwitchSourceFromStored(storedRecord!);
    const persistedTitle = await this.resolveInitialPersistedTitle(
      agentId,
      {
        provider: raw.fromProvider,
        cwd: raw.cwd,
        title: raw.titleCandidate,
      },
      raw.storedTitle,
    );
    return {
      ...raw,
      persistedTitle,
    };
  }

  private async closeLiveSessionForSwitch(
    existingLive: ActiveManagedAgent | null,
    agentId: string,
  ): Promise<void> {
    if (!existingLive) return;
    await this.closeReloadedSession(existingLive.session, agentId);
    await this.drainSessionEvents(agentId);
    await this.cancelRunningProviderSubagents(agentId);
    this.clearProviderBackgroundWork(agentId);
    await this.prepareAgentForClosure(existingLive, "provider switched");
  }

  private async ensureSwitchedAgentLiveForRetry(
    agentId: string,
    existingLive: ActiveManagedAgent | null,
    storedRecord: StoredAgentRecord | null,
  ): Promise<ManagedAgent> {
    if (existingLive) {
      return { ...existingLive };
    }
    if (!storedRecord) {
      throw new AgentNotFoundError(agentId);
    }
    if (storedRecord.persistence) {
      return await this.resumeAgentFromPersistenceInternal(
        toPersistenceHandle(storedRecord.persistence),
        toResumeConfigFromStored(storedRecord),
        agentId,
        toResumeOptionsFromStored(storedRecord),
      );
    }
    return await this.createAgentInternal(
      toResumeConfigFromStored(storedRecord),
      agentId,
      {
        approveProjectResources: !storedRecord.archivedAt,
        labels: storedRecord.labels,
        metadata: storedRecord.metadata,
        workspaceId: storedRecord.workspaceId,
        owner: storedRecord.owner,
        background: storedRecord.background,
        env: storedRecord.launchEnv,
      },
      { history: "keep" },
    );
  }

  private async tryResumeCommittedEmptySegmentSwitch(
    agentId: string,
    scope: TimelineScope,
    input: SwitchAgentProviderInput,
    existingLive: ActiveManagedAgent | null,
    storedRecord: StoredAgentRecord | null,
    source: { fromProvider: AgentProvider; persistedTitle: string | null; cwd: string },
    markHandedOff: () => void,
  ): Promise<SwitchAgentProviderResult | null> {
    const activeHead = await this.timeline.describe(scope);
    if (!activeHead || activeHead.activeSegmentStartSeq <= 0) {
      return null;
    }
    const activeTail = await this.timeline.fetch(scope, {
      direction: "tail",
      limit: HANDOFF_TAIL_LIMIT,
      wholeTurns: true,
    });
    const hasPromptInSegment = activeTail.rows.some(
      (row) => row.seq > activeHead.activeSegmentStartSeq && row.item.type === "user_message",
    );
    if (hasPromptInSegment) {
      return null;
    }
    const agent = await this.ensureSwitchedAgentLiveForRetry(agentId, existingLive, storedRecord);
    const markerRow = activeTail.rows.find(
      (row) => row.seq === activeHead.activeSegmentStartSeq && row.item.type === "provider_switch",
    );
    const fromProvider =
      markerRow?.item.type === "provider_switch"
        ? markerRow.item.fromProvider
        : source.fromProvider;
    const handoff = buildProviderSwitchHandoff({
      rows: activeTail.rows.filter((row) => row.seq < activeHead.activeSegmentStartSeq),
      hasOlder: activeTail.hasOlder,
      fromProvider,
      toProvider: input.toProvider,
      agentTitle: source.persistedTitle,
      cwd: source.cwd,
    });
    const result: SwitchAgentProviderResult = {
      agent,
      handoffPrompt: prependHandoffAttachment(input.prompt, handoff.attachment),
      markerSeq: activeHead.activeSegmentStartSeq,
      context: handoff.summary,
    };
    if (input.admitFirstTurn) {
      await this.runWithSwitchAdmissionLock(
        agentId,
        (token) => input.admitFirstTurn!(result, token),
        markHandedOff,
      );
    }
    return result;
  }

  private async runWithSwitchAdmissionLock<T>(
    agentId: string,
    fn: (switchReservationToken: string) => Promise<T>,
    onRelease?: () => void,
  ): Promise<T> {
    const reservation = this.reserveProviderSwitch(agentId, onRelease);
    try {
      return await fn(reservation.token);
    } finally {
      reservation.release();
    }
  }

  private async commitProviderSwitchMarker(
    agentId: string,
    scope: TimelineScope,
    intentId: string,
    markerItem: ProviderSwitchTimelineItem,
    targetPersistence: AgentPersistenceHandle | null,
  ): Promise<number> {
    const commitResult = await this.timeline.commitProviderSwitch(scope, intentId, {
      markerEntry: { provider: markerItem.toProvider, item: markerItem },
      targetPersistence,
      publish: (commit) =>
        this.publishTimelineEvent(
          agentId,
          { type: "timeline", item: markerItem, provider: markerItem.toProvider },
          commit,
        ),
    });
    if (commitResult.kind === "absent") {
      throw new Error(`Provider switch intent '${intentId}' disappeared before commit`);
    }
    if (commitResult.kind === "unpublished") {
      this.logger.error(
        { err: commitResult.error, agentId },
        "Failed to publish committed provider switch marker",
      );
    }
    return commitResult.row.seq;
  }

  private async buildActiveSwitchHandoff(
    scope: TimelineScope,
    existingLive: ActiveManagedAgent | null,
    source: { fromProvider: AgentProvider; persistedTitle: string | null; cwd: string },
    toProvider: AgentProvider,
  ) {
    if (existingLive) {
      await this.settleOpenRewind(existingLive, { judge: false });
    }
    const tail = await this.timeline.fetch(scope, {
      direction: "tail",
      limit: HANDOFF_TAIL_LIMIT,
      wholeTurns: true,
    });
    return buildProviderSwitchHandoff({
      rows: tail.rows,
      hasOlder: tail.hasOlder,
      fromProvider: source.fromProvider,
      toProvider,
      agentTitle: source.persistedTitle,
      cwd: source.cwd,
    });
  }

  private async switchAgentProviderUnlocked(
    agentId: string,
    input: SwitchAgentProviderInput,
    markHandedOff: () => void,
  ): Promise<SwitchAgentProviderResult> {
    this.assertAcceptingAgentRegistrations();
    await this.reconcilePendingProviderSwitchUnlocked(agentId);

    const scope: TimelineScope = { agentId };
    const storedRecord = this.registry ? await this.registry.get(agentId) : null;
    if (input.interruptRunning) await this.interruptRunForSwitch(agentId, input.toProvider);
    const existingLive = await this.ensureSourceAgentReadyForSwitch(agentId, scope, storedRecord);
    const source = await this.extractSwitchSourceContext(agentId, existingLive, storedRecord);
    if (input.toProvider === source.fromProvider) {
      const resumed = await this.tryResumeCommittedEmptySegmentSwitch(
        agentId,
        scope,
        input,
        existingLive,
        storedRecord,
        source,
        markHandedOff,
      );
      if (resumed) {
        return resumed;
      }
      throw new AgentAlreadyOnProviderError(agentId, input.toProvider);
    }

    this.requireEnabledProvider(input.toProvider);
    const targetClient = await this.requireAvailableClient({ provider: input.toProvider });

    const targetConfig = buildSwitchTargetSessionConfig(input, source);
    const hadPreviousPaseoToolPolicy = this.paseoToolPolicies.has(agentId);
    const previousPaseoToolPolicy = this.paseoToolPolicies.get(agentId);
    const { storedConfig, launchConfig, paseoToolPolicy } = await this.prepareSessionConfig(
      targetConfig,
      { env: source.launchEnv },
    );

    let targetSession: AgentSession | undefined;
    let intent: TimelineProviderSwitchIntent | null = null;
    let closedExisting = false;
    let committed = false;
    let handedToRegistration = false;
    let switchReservation: { token: string; release: () => void } | null = null;

    try {
      this.paseoToolPolicies.set(agentId, paseoToolPolicy);
      const { launchContext, paseoToolsDelivery } = await this.buildLaunchContext(
        agentId,
        targetClient,
        storedConfig,
        paseoToolPolicy,
        source.launchEnv,
        {
          reason: "create",
          purpose: "interactive",
          workspaceId: source.workspaceId ?? null,
          title: source.persistedTitle,
          background: source.background,
          labels: source.labels,
          metadata: source.metadata,
          approveProjectResources: true,
          internal: source.internal === true,
        },
      );
      const providerLaunchConfig = this.resolveProviderLaunchConfig(
        launchConfig,
        launchContext,
        paseoToolsDelivery,
      );
      const launchedOptions = this.launchOptionsFor({
        client: targetClient,
        own: storedConfig.providerOptions,
      });

      targetSession = await targetClient.createSession(providerLaunchConfig, launchContext);
      await this.requireExternalMcpSupport(targetSession, providerLaunchConfig, launchContext);
      const targetRuntimeInfo = await targetSession.getRuntimeInfo().catch(() => undefined);
      const targetPersistence = normalizePersistenceForConfig(
        targetSession.describePersistence(),
        storedConfig,
      );

      // Re-verify idle right before committing/closing the source session, then immediately
      // reserve exclusive switch admission without yielding so no turn or rewind can sneak in
      // and waitForAgentEvent follows this chat seamlessly through session replacement.
      this.assertSourceAgentIdleForSwitch(agentId, existingLive);
      switchReservation = this.reserveProviderSwitch(agentId, markHandedOff);

      // Read handoff AFTER reserving switch admission and settling any open rewind so
      // the marker context and first prompt reflect the exact active history.
      const handoff = await this.buildActiveSwitchHandoff(
        scope,
        existingLive,
        source,
        input.toProvider,
      );

      intent = await this.timeline.beginProviderSwitch(scope, {
        messageId: input.messageId,
        fromProvider: source.fromProvider,
        fromPersistence: source.fromPersistence,
        fromModel: source.fromModel,
        toProvider: input.toProvider,
        toConfig: toSerializableAgentConfig(storedConfig),
        targetPersistence,
        context: handoff.summary,
      });

      await this.closeLiveSessionForSwitch(existingLive, agentId);
      closedExisting = existingLive !== null;
      this.assertAcceptingAgentRegistrations();

      const markerItem: ProviderSwitchTimelineItem = {
        type: "provider_switch",
        fromProvider: source.fromProvider,
        toProvider: input.toProvider,
        fromModel: source.fromModel,
        toModel: targetRuntimeInfo?.model ?? storedConfig.model ?? null,
        fromSessionId: source.fromPersistence?.sessionId ?? null,
        toSessionId: targetPersistence?.sessionId ?? null,
        context: handoff.summary,
      };
      const markerSeq = await this.commitProviderSwitchMarker(
        agentId,
        scope,
        intent.id,
        markerItem,
        targetPersistence,
      );
      committed = true;

      const previousSessions = appendUniquePreviousSession(
        storedRecord?.previousSessions,
        source.fromPersistence,
      );
      handedToRegistration = true;
      const switchedAgent = await this.registerSession(targetSession, storedConfig, agentId, {
        launchedOptions,
        labels: source.labels,
        metadata: source.metadata,
        workspaceId: source.workspaceId,
        owner: source.owner,
        background: source.background,
        launchEnv: source.launchEnv,
        createdAt: source.createdAt,
        updatedAt: new Date(),
        lastUserMessageAt: source.lastUserMessageAt,
        initialTitle: source.persistedTitle,
        previousSessions,
        restoring: true,
      });
      this.syncAgentMcpTokenAfterLaunch(agentId, providerLaunchConfig);

      await this.timeline.completeProviderSwitch(scope, intent.id);

      const result: SwitchAgentProviderResult = {
        agent: switchedAgent,
        handoffPrompt: prependHandoffAttachment(input.prompt, handoff.attachment),
        markerSeq,
        context: handoff.summary,
      };
      if (input.admitFirstTurn) {
        await input.admitFirstTurn(result, switchReservation.token);
      }
      return result;
    } catch (error) {
      if (!committed && intent) {
        await this.timeline.abandonProviderSwitch(scope, intent.id).catch(() => undefined);
      }
      throw error;
    } finally {
      switchReservation?.release();
      if (!handedToRegistration) {
        await this.cleanupFailedProviderSwitch({
          agentId,
          closedExisting,
          hadPreviousPaseoToolPolicy,
          previousPaseoToolPolicy,
          targetSession,
        });
      }
    }
  }

  private async cleanupFailedProviderSwitch(params: {
    agentId: string;
    closedExisting: boolean;
    hadPreviousPaseoToolPolicy: boolean;
    previousPaseoToolPolicy: ProviderPaseoToolsPolicy | undefined;
    targetSession: AgentSession | undefined;
  }): Promise<void> {
    // The closed agent drops its plugin record; a launch that never closed it leaves the rollback to launchAgent.
    if (params.closedExisting) {
      this.detachPluginTools(params.agentId);
      this.mcpTokenRegistry.revoke(params.agentId);
    }
    this.restoreToolPolicyOnSwitchFailure(
      params.agentId,
      params.hadPreviousPaseoToolPolicy,
      params.previousPaseoToolPolicy,
    );
    if (params.targetSession) {
      await this.closeUnregisteredSession(params.targetSession);
    }
  }

  private restoreToolPolicyOnSwitchFailure(
    agentId: string,
    hadPrevious: boolean,
    previous: ProviderPaseoToolsPolicy | undefined,
  ): void {
    if (hadPrevious) {
      this.paseoToolPolicies.set(agentId, previous);
    } else {
      this.paseoToolPolicies.delete(agentId);
    }
  }

  private reloadSession(
    agentId: string,
    overrides?: Partial<AgentSessionConfig>,
    options?: { rehydrateFromDisk?: boolean; requireVoiceSpeak?: boolean },
  ): Promise<{ agent: ManagedAgent; rewind: RewindSettlement }> {
    return this.launchAgent(agentId, () => this.reopenAgentSession(agentId, overrides, options));
  }

  /**
   * Runs one provider launch: create, resume, import, or reopen. Its plugin open takes over the session once
   * `registerSession` admits the agent. A launch that fails before then discards that open, so a session still
   * running keeps its plugin tools.
   */
  private async launchAgent<T>(agentId: string, launch: () => Promise<T>): Promise<T> {
    this.launchingAgents.add(agentId);
    try {
      return await launch();
    } catch (error) {
      this.pluginSessions?.sessionLaunchFailed(agentId);
      if (!this.agents.has(agentId)) {
        this.mcpTokenRegistry.revoke(agentId);
      }
      throw error;
    } finally {
      this.launchingAgents.delete(agentId);
    }
  }

  private async reopenAgentSession(
    agentId: string,
    overrides?: Partial<AgentSessionConfig>,
    options?: { rehydrateFromDisk?: boolean; requireVoiceSpeak?: boolean },
  ): Promise<{ agent: ManagedAgent; rewind: RewindSettlement }> {
    this.assertAcceptingAgentRegistrations();
    let existing = this.requireSessionAgent(agentId);
    if (this.hasInFlightRun(agentId)) {
      await this.cancelAgentRunBefore(agentId, "reload");
      existing = this.requireSessionAgent(agentId);
    }
    // An open rewind is judged from the resumed session's history.
    const settleRewind = ((await this.timeline.describe({ agentId }))?.rewind ?? null) !== null;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const preservedLastUsage = existing.lastUsage;
    const preservedSessionMetrics = existing.sessionMetrics;
    const preservedLastError = existing.lastError;
    const preservedAttention = existing.attention;
    const handle = existing.persistence;
    const provider = handle?.provider ?? existing.provider;
    const client = this.requireClient(provider);
    const refreshConfig = {
      ...existing.config,
      ...overrides,
      provider,
    } as AgentSessionConfig;
    const { storedConfig, launchConfig, paseoToolPolicy } = await this.prepareSessionConfig(
      refreshConfig,
      { env: existing.launchEnv },
    );
    const hadPreviousPaseoToolPolicy = this.paseoToolPolicies.has(agentId);
    const previousPaseoToolPolicy = this.paseoToolPolicies.get(agentId);
    const { launchContext, paseoToolsDelivery } = await this.buildLaunchContext(
      agentId,
      client,
      storedConfig,
      paseoToolPolicy,
      existing.launchEnv,
      {
        reason: "refresh",
        purpose: "interactive",
        workspaceId: existing.workspaceId,
        internal: existing.internal,
        title: await this.resolveInitialPersistedTitle(agentId, existing.config, null),
        background: existing.background,
        labels: existing.labels,
        metadata: existing.metadata,
        approveProjectResources: !existing.internal,
        internal: existing.internal === true,
      },
    );
    const providerLaunchConfig = this.resolveReloadLaunchConfig(
      existing,
      launchConfig,
      launchContext,
      paseoToolsDelivery,
      options,
    );

    let session: AgentSession | undefined;
    let closedExisting: ManagedAgentClosed | undefined;
    let handedToRegistration = false;
    try {
      // A persisted thread can have only one writer, even when its turn is idle.
      this.invokeReportRelaunchGuard(reportRelaunchBeforeClose);
      await this.closeReloadedSession(existing.session, agentId);
      await this.drainSessionEvents(agentId);
<<<<<<< HEAD
      if (rehydrateFromDisk) {
        for (const event of this.providerSubagents.deleteParent(agentId)) {
          this.dispatch({ type: "provider_subagent", event });
        }
      } else {
        this.cancelRunningProviderSubagents(agentId);
      }
=======
      await this.cancelRunningProviderSubagents(agentId);
      this.clearProviderBackgroundWork(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      closedExisting = await this.prepareAgentForClosure(existing, "agent reloaded");
      await this.persistSnapshot(closedExisting);
      this.assertAcceptingAgentRegistrations();

      this.paseoToolPolicies.set(agentId, paseoToolPolicy);
      const launchedOptions = this.launchOptionsFor({ client, own: storedConfig.providerOptions });
      session = handle
        ? await nativeDispatch(() =>
            client.resumeSession(handle, providerLaunchConfig, launchContext),
          )
        : await nativeDispatch(() => client.createSession(providerLaunchConfig, launchContext));
      await this.requireExternalMcpSupport(session, providerLaunchConfig, launchContext);
      this.assertVoiceSpeakSupportIfRequired(session, providerLaunchConfig, launchContext, options);
      this.assertAcceptingAgentRegistrations();

      // Preserve existing labels and timeline during reload.
      handedToRegistration = true;
      const registered = this.registerSession(session, storedConfig, agentId, {
        launchedOptions,
        labels: existing.labels,
        metadata: existing.metadata,
        workspaceId: existing.workspaceId,
        owner: existing.owner,
        background: existing.background,
        launchEnv: existing.launchEnv,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
        lastUserMessageAt: existing.lastUserMessageAt,
        lastUsage: preservedLastUsage,
        sessionMetrics: preservedSessionMetrics,
        lastError: preservedLastError,
        lastSettledTurnId: existing.lastSettledTurnId ?? null,
        attention: preservedAttention,
        restoring: true,
      }).then((snapshot) => {
        this.syncAgentMcpTokenAfterLaunch(agentId, providerLaunchConfig);
        return snapshot;
      });
      return settleRewind
        ? registered.then((snapshot) => this.settleRewindAfterResume(snapshot))
        : registered.then((agent) => ({ agent, rewind: "none" as const }));
    } catch (error) {
      if (closedExisting) {
        this.emitClosedAgent(closedExisting, { persist: false });
      } else if (this.agents.get(agentId) === existing) {
        existing.lifecycle = "error";
        existing.lastError = error instanceof Error ? error.message : String(error);
        existing.lastSettledTurnId = randomUUID();
        this.raiseErrorAttention(existing);
        this.emitState(existing);
      }
      throw error;
    } finally {
      if (!handedToRegistration) {
        // The closed agent drops its plugin record; a launch that never closed it leaves the rollback to launchAgent.
        if (closedExisting) {
          this.detachPluginTools(agentId);
          this.mcpTokenRegistry.revoke(agentId);
        }
        if (hadPreviousPaseoToolPolicy) {
          this.paseoToolPolicies.set(agentId, previousPaseoToolPolicy);
        } else {
          this.paseoToolPolicies.delete(agentId);
        }
        if (session) {
          await this.closeUnregisteredSession(session);
        }
      }
    }
  }

<<<<<<< HEAD
  private async cancelRunForReload(
    agentId: string,
    handle?: TrustedOperationHandle,
  ): Promise<void> {
    const agent = this.requireSessionAgent(agentId);
    // Close the writer before clearing a start whose transport never returned a turn.
    const pendingStart = this.runs.getPendingRun(agentId)?.start.status === "pending";
    if (pendingStart && !agent.activeForegroundTurnId) return;
    if (this.hasInFlightRun(agentId)) await this.cancelAgentRunBefore(agentId, "reload", handle);
=======
  /**
   * Brings in what the provider's own history adds to the agent's owned history, which is never
   * changed: rows the provider has after the owned conversation are appended as ordinary live rows.
   * A mismatch in the prompt sequence is reported as `diverged` and changes nothing.
   */
  reconcileProviderHistory(agentId: string): Promise<ProviderHistoryReconcile> {
    return this.runLifecycleMutation(agentId, async () => {
      const agent = this.requireSessionAgent(agentId);
      const history = await this.readProviderHistory(agent.session.streamHistory());
      const result = await this.timeline.reconcileProviderHistory({ agentId }, history.entries, {
        publish: (commits) => {
          for (const commit of commits) {
            this.publishTimelineEvent(agentId, historyEvent(agent.provider, commit), commit);
          }
        },
      });
      this.logger.info({ agentId, result: result.kind }, "agent.provider_history.reconciled");
      if (result.kind === "diverged" || result.kind === "rewind_open") {
        if (result.kind === "diverged") {
          this.logger.warn({ agentId, reason: result.reason }, "agent.provider_history.diverged");
        }
        return result;
      }
      if (result.kind === "unchanged") {
        if (history.sessionMetrics !== undefined) {
          agent.sessionMetrics = history.sessionMetrics;
          this.emitState(agent);
        }
        return result;
      }
      if (result.kind === "unpublished") {
        this.logger.error({ err: result.error, agentId }, "Failed to publish provider history");
      }
      await this.applyProviderSubagentHistory(agentId, history.subagents, { dispatch: true });
      if (history.sessionMetrics !== undefined) {
        agent.sessionMetrics = history.sessionMetrics;
      }
      this.touchUpdatedAt(agent);
      this.emitState(agent);
      return { kind: "appended" };
    });
  }

  /** Whether the timeline holds the agent's history, so reads need no provider session. */
  async hasStoredHistory(agentId: string): Promise<boolean> {
    return (await this.timeline.describe({ agentId })) !== null;
  }

  /** Validates a reload's launch before it closes the running session. */
  private resolveReloadLaunchConfig(
    existing: ActiveManagedAgent,
    launchConfig: AgentSessionConfig,
    launchContext: AgentLaunchContext,
    paseoToolsDelivery: PaseoToolsDelivery,
    options?: { requireVoiceSpeak?: boolean },
  ): AgentSessionConfig {
    const providerLaunchConfig = this.resolveProviderLaunchConfig(
      launchConfig,
      launchContext,
      paseoToolsDelivery,
    );
    const mcpServers = stripInternalPaseoMcpServer(providerLaunchConfig).mcpServers ?? {};
    if (
      Object.keys(mcpServers).length > 0 &&
      existing.session.capabilities.supportsMcpServers !== true
    ) {
      throw this.unsupportedMcpError(providerLaunchConfig, launchContext);
    }
    this.assertVoiceSpeakSupportIfRequired(
      existing.session,
      providerLaunchConfig,
      launchContext,
      options,
    );
    return providerLaunchConfig;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private async closeReloadedSession(session: AgentSession, agentId: string): Promise<void> {
    let operation = this.reloadedSessionCloses.get(session);
    if (!operation) {
      operation = nativeDispatch(() => session.close());
      this.reloadedSessionCloses.set(session, operation);
      // Keep pending closes across request timeouts; a retry must await the same release.
      void operation.catch(() => this.reloadedSessionCloses.delete(session));
    }
    const result = await this.waitWithTimeout({
      operation,
      timeoutMs: this.rescueTimeouts.reloadSessionCloseMs,
      onLateError: (error) => {
        this.logger.warn(
          { err: error, agentId },
          "Previous session close failed after refresh timeout",
        );
      },
    });
    if (result === "timed_out") {
      throw new Error("Timed out closing previous session during refresh");
    }
  }

  private async waitWithTimeout(options: TimeoutOptions): Promise<TimeoutResult> {
    let didTimeOut = false;
    let timer: NodeJS.Timeout | null = null;
    const operation = options.operation
      .then((): TimeoutResult => "completed")
      .catch((error) => {
        if (didTimeOut) {
          options.onLateError?.(error);
          return "timed_out" as const;
        }
        throw error;
      });

    try {
      return await Promise.race([
        operation,
        new Promise<TimeoutResult>((resolvePromise) => {
          timer = setTimeout(() => {
            didTimeOut = true;
            resolvePromise("timed_out");
          }, options.timeoutMs);
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  cleanupIdleAgent(
    request: Omit<
      Extract<SessionInboundMessage, { type: "agent.lifecycle.cleanup_idle.request" }>,
      "type" | "requestId"
    >,
  ): Promise<void> {
    // The caller's observation is only a compare-and-set fence, never cleanup authority.
    const input = { ...request };
    const id = input.agentId;
    return this.runLifecycleMutation(id, async () => {
      const agent = this.requireSessionAgent(id);
      const requireIdle = () => {
        const current = this.agents.get(id);
        if (
          current !== agent ||
          current.instanceId !== input.runtimeInstanceId ||
          current.updatedAt.toISOString() !== input.updatedAt ||
          (current.lastUserMessageAt?.toISOString() ?? null) !== input.lastUserMessageAt ||
          current.labels.owner !== "orca-control" ||
          current.archivedAt ||
          current.lifecycle !== "idle" ||
          current.activeTurnId ||
          current.activeForegroundTurnId ||
          current.pendingReplacement ||
          current.pendingPermissions.size ||
          this.runs.hasRun(id) ||
          this.providerSubagents.list(id).some((child) => child.status === "running") ||
          this.listAgents().some((child) => getParentAgentIdFromLabels(child.labels) === id)
        )
          throw new Error("Idle session changed or has owned work; refresh before cleanup");
      };
      const storedChildren = await this.registry?.list();
      if (
        storedChildren?.some(
          (child) => !child.archivedAt && getParentAgentIdFromLabels(child.labels) === id,
        )
      )
        throw new Error("Owned child sessions must be retained");
      requireIdle();
      if (this.nativeReceipts?.hasPendingForAgent(id))
        throw new Error("Queued native work must be retained");
      const sequence = this.trustedPlugins.sequence(id);
      if (sequence.boot !== input.boot || sequence.humanAt !== input.humanAt)
        throw new Error("Native input changed; refresh before cleanup");
      // FU-349: idle cleanup archives or closes a session, so it needs the same acceptance as every other route.
      // A close without archive only retires the runtime; it checks but does not start the close transaction.
      const acceptedItems = input.archive
        ? await this.beginAcceptedClose(id)
        : (await this.workAcceptance?.assertCanClose(id), []);
      const kind = input.archive ? "archive" : "close";
      let admissionHandle: TrustedOperationHandle | undefined;
      const requireCurrent = () => {
        requireIdle();
        if (admissionHandle)
          this.withInput(
            id,
            kind,
            input.messageId,
            () => undefined,
            commandPayload(kind),
            admissionHandle,
          );
      };
      return this.withInput(
        id,
        kind,
        input.messageId,
        async (handle) => {
          admissionHandle = handle;
          this.idleCleanup.set(id, handle);
          try {
            await this.nativeReceipts?.closeAgent(id);
            requireIdle();
            await this.closeAgentRuntime(id, requireCurrent);
            if (input.archive) {
              // Archive only this retired leaf. The ordinary archive command cascades to descendants.
              const registry = this.requireRegistry();
              const record = await registry.get(id);
              if (!record || this.agents.get(id)?.session)
                throw new Error("Retired session changed before archive");
              const archivedAt = new Date().toISOString();
              const archived = await this.persistArchivedRecord(record, { archivedAt });
              await this.syncNativeArchiveState(record.provider, record.persistence, "archive");
              this.discardRetainedAgentState(id);
              if (!archived.internal) this.dispatchStoredAgentState(archived);
              await this.fireAgentArchived(id);
              await this.finishAcceptedClose(acceptedItems);
            }
          } finally {
            this.idleCleanup.delete(id);
          }
        },
        commandPayload(kind),
      );
    });
  }

  /**
   * The archived snapshot of an internal agent, for a while after archive.
   * Null once it has expired or was never an internal agent.
   */
  getRetiredInternalAgent(agentId: string): RetiredInternalAgent | null {
    const entry = this.retiredInternalAgents.get(agentId);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt <= Date.now()) {
      this.retiredInternalAgents.delete(agentId);
      return null;
    }
    return { record: entry.record, lastMessage: entry.lastMessage };
  }

  private retireInternalAgent(entry: RetiredInternalAgent): void {
    const now = Date.now();
    for (const [agentId, retired] of this.retiredInternalAgents) {
      if (retired.expiresAt <= now) {
        this.retiredInternalAgents.delete(agentId);
      }
    }
    while (this.retiredInternalAgents.size >= RETIRED_INTERNAL_AGENT_LIMIT) {
      const oldest = this.retiredInternalAgents.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      this.retiredInternalAgents.delete(oldest);
    }
    this.retiredInternalAgents.set(entry.record.id, {
      ...entry,
      expiresAt: now + RETIRED_INTERNAL_AGENT_TTL_MS,
    });
  }

  /** Capture runtime capabilities without handing lifecycle ownership to the collector. */
  getRuntimeCleanupCandidates(): RuntimeCleanupCandidate[] {
    if (!this.registry) return [];
    const candidates: RuntimeCleanupCandidate[] = [];
    for (const agent of this.agents.values()) {
      const updatedAt = agent.updatedAt;
      let identity = this.runtimeCleanupIdentities.get(agent.session);
      if (!identity) {
        identity = Object.freeze({ openedAt: Date.now() });
        this.runtimeCleanupIdentities.set(agent.session, identity);
      }
      const isEligible = () =>
        this.agents.get(agent.id) === agent &&
        agent.updatedAt === updatedAt &&
        this.runtimeHasNoPendingWork(agent);
      candidates.push({
        identity,
        agentId: agent.id,
        parentAgentId: getParentAgentIdFromLabels(agent.labels) ?? undefined,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? null,
        lastActivityAt: Math.max(updatedAt.getTime(), identity.openedAt),
        isEligible,
        canStopRuntime: agent.session.canStopRuntime?.bind(agent.session),
        closeIfEligible: async (revalidate) => {
          if (!agent.persistence?.sessionId) return false;
          // Block prompt admission before entering the close lane. A skipped close also
          // releases this barrier, so the waiting prompt keeps the existing runtime.
          this.collectingRuntimes.add(agent.id);
          try {
<<<<<<< HEAD
            return await this.runLifecycleMutation(agent.id, () =>
              this.closeAgentRuntime(agent.id, undefined, () => isEligible() && revalidate()),
=======
            return Boolean(
              await this.runLifecycleMutation(agent.id, () =>
                this.closeAgentRuntime(agent.id, () => isEligible() && revalidate()),
              ),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
            );
          } finally {
            this.collectingRuntimes.delete(agent.id);
          }
        },
      });
    }
    return candidates;
  }

  private runtimeHasNoPendingWork(agent: LiveManagedAgent): boolean {
    return (
      (agent.lifecycle === "idle" || agent.lifecycle === "error") &&
      !agent.internal &&
      agent.activeForegroundTurnId === null &&
      !this.runs.hasRun(agent.id) &&
      !this.providerSwitchReservations.has(agent.id) &&
      !agent.pendingTurnClaim &&
      agent.pendingPermissions.size === 0 &&
      agent.inFlightPermissionResponses.size === 0 &&
      (this.collectingRuntimes.has(agent.id) || !this.lifecycleMutationTails.has(agent.id)) &&
      !this.foregroundMutationTails.has(agent.id) &&
      !this.replacementMutationTails.has(agent.id) &&
      !this.sessionEventTails.has(agent.id) &&
      !this.runningProviderSubagents.has(agent.id)
    );
  }

  closeAgent(agentId: string, handle?: TrustedOperationHandle): Promise<void> {
    const source = this.currentReportIdentity(agentId);
    const sourceSession = this.agents.get(agentId)?.session;
    let retirement: ReturnType<NativeReportRegistry["captureRetirement"]> | undefined;
    try {
      if (source && this.reportRegistry) retirement = this.reportRegistry.captureRetirement(source);
    } catch {
      /* Unknown/legacy sessions do not acquire a report link on close. */
    }
    return this.withInput(
      agentId,
      "close",
      undefined,
      (operationHandle) => {
        const existing = this.inFlightAgentCloses.get(agentId);
        if (existing) {
          return existing;
        }

        const close = this.runLifecycleMutation(agentId, async () => {
          // A preceding reload or archive may already have closed the durable agent.
          this.withInput(
            agentId,
            "close",
            undefined,
            () => undefined,
            commandPayload("close"),
            operationHandle,
          );
          const owned = await this.registry?.getFinishNotice(agentId);
          if (owned?.status === "armed")
            await this.registry?.recordFinishNotice(agentId, `closed:${agentId}`, "closed");
          await this.nativeReceipts?.closeAgent(agentId);
          if (this.agents.has(agentId))
            await this.closeAgentRuntime(
              agentId,
              retirement && source && sourceSession
                ? () => {
                    const current = this.agents.get(agentId);
                    if (
                      current?.session !== sourceSession ||
                      current.instanceId !== source.instanceId ||
                      sourceSession.id !== source.sessionId ||
                      // FULCRA(FU-657): as in currentReportIdentity, an id that is absent before the
                      // first Codex turn (#8393) is not another id; a different id still refuses.
                      (sourceSession.describePersistence()?.sessionId ?? source.sessionId) !==
                        source.sessionId ||
                      (current.persistence?.sessionId ?? source.sessionId) !== source.sessionId ||
                      (current.runtimeInfo?.sessionId ?? source.sessionId) !== source.sessionId
                    )
                      throw new Error("Retiring native identity changed before close");
                  }
                : undefined,
            );
          if (retirement && source && sourceSession) {
            try {
              const batches = await retirement(() => {
                if (!this.acceptingAgentRegistrations || this.agents.has(agentId))
                  throw new Error("Retired native identity replaced or unavailable");
              });
              for (const [index, batch] of batches.entries()) {
                const parentId = requireNativeReportBatch(batch).data.parent.agentId;
                const ownedClose = owned?.parentId === parentId;
                await this.collectNativeReport(
                  batch,
                  undefined,
                  ownedClose && owned ? `${owned.messageId}:closed:${index}` : undefined,
                  ownedClose,
                );
              }
            } catch {
              this.logger.warn("Native final report unavailable after close");
            }
          }
        });
        this.inFlightAgentCloses.set(agentId, close);
        const clearClose = () => {
          if (this.inFlightAgentCloses.get(agentId) === close) {
            this.inFlightAgentCloses.delete(agentId);
          }
        };
        void close.then(clearClose, clearClose);
        return close;
      },
      commandPayload("close"),
      handle,
    );
  }

<<<<<<< HEAD
  private async captureResources(agentId: string): Promise<void> {
    if (!this.acceptingAgentRegistrations) return;
    try {
      await this.sessionResources?.sample();
    } catch {
      this.logger.warn({ agentId }, "Resource capture failed; close will continue");
    }
  }
  private async cleanupResources(agentId: string, agent: LiveManagedAgent): Promise<void> {
    if (!this.acceptingAgentRegistrations || !agent.instanceId) return;
    const instanceId = agent.instanceId;
    try {
      await this.sessionResources?.closeOwner(
        agentId,
        instanceId,
        () => this.agents.get(agentId) === agent && agent.instanceId === instanceId,
      );
    } catch {
      this.logger.warn({ agentId }, "Resource cleanup failed; close will continue");
    }
  }

  // Fulcra passes a throwing identity check; upstream idle cleanup passes canClose.
  private async closeAgentRuntime(
    agentId: string,
    requireRetiringIdentity?: () => void,
    canClose?: () => boolean,
  ): Promise<boolean> {
=======
  private async closeAgentRuntime(
    agentId: string,
    canClose?: () => boolean,
    options?: { emitState?: boolean },
  ): Promise<ManagedAgentClosed | null> {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const agent = this.requireAgent(agentId);
    this.logger.trace(
      {
        agentId,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId: agent.activeForegroundTurnId ?? undefined,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
        pendingPermissions: agent.pendingPermissions.size,
      },
      "agent.manager.close.start",
    );
<<<<<<< HEAD
    await this.drainQueuedSessionEvents(agentId);
    if (canClose && !canClose()) return false;
    // Retain ownership until shutdown succeeds. A failed close may still own a
    // native writer, so publishing a resumable closed snapshot would orphan it.
    this.invokeReportRelaunchGuard(requireRetiringIdentity);
    // Capture before the provider closes stdin or releases its root process.
    await this.captureResources(agentId);
    this.invokeReportRelaunchGuard(requireRetiringIdentity);
    // Windows retains stale parent numbers after exit. Use the verified root first.
    if (process.platform === "win32") await this.cleanupResources(agentId, agent);
    await nativeDispatch(() => agent.session.close());
    await this.cleanupResources(agentId, agent);
    this.cancelRunningProviderSubagents(agentId);
=======
    await this.drainSessionEvents(agentId);
    if (canClose && !canClose()) return null;
    // Retain ownership until shutdown succeeds. A failed close may still own a
    // native writer, so publishing a resumable closed snapshot would orphan it.
    await agent.session.close();
    await this.drainSessionEvents(agentId);
    await this.cancelRunningProviderSubagents(agentId);
    // close() drops the session's subscribers before the provider could report an empty list.
    this.clearProviderBackgroundWork(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const closedAgent = await this.prepareAgentForClosure(agent, "agent closed");

    let persistError: unknown;
    try {
      await this.persistSnapshot(closedAgent);
    } catch (error) {
      persistError = error;
    }
    this.detachPluginTools(agentId);
<<<<<<< HEAD
    this.emitClosedAgent(closedAgent, { persist: false });
    // Closed history reads use the journal. Keep child facts, but release duplicate parent payloads.
    if (this.durableTimelineStore) this.timelineStore.delete(agentId);
    // A write that raced the close fails with "Unknown agent". That failure must not outlive the runtime.
    this.timelineFailures.delete(agentId);
=======
    this.mcpTokenRegistry.revoke(agentId);
    this.emitClosedAgent(closedAgent, {
      persist: false,
      emitState: persistError !== undefined ? true : options?.emitState,
    });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.logger.trace(
      {
        agentId,
        provider: closedAgent.provider,
        sessionId: closedAgent.persistence?.sessionId ?? undefined,
      },
      "agent.manager.close.complete",
    );

    if (persistError !== undefined) {
      throw persistError;
    }
    return closedAgent;
  }

  /**
   * Closing a runtime stops the children it reported running. A child it never reported keeps its
   * last reported status: nothing this daemon observed says how it ended.
   */
  private async cancelRunningProviderSubagents(parentAgentId: string): Promise<void> {
    const running = this.runningProviderSubagents.get(parentAgentId);
    this.runningProviderSubagents.delete(parentAgentId);
    if (!running?.size) return;
    for (const subagent of await this.providerSubagents.list(parentAgentId, {
      ids: running,
    })) {
      const event = await this.providerSubagents.apply(parentAgentId, subagent.provider, {
        type: "upsert",
        id: subagent.id,
        status: "canceled",
      });
      if (event) this.publishProviderSubagent(event);
    }
  }

<<<<<<< HEAD
  // Serialize handle-based recovery across app connections before selecting the durable ID.
  withPersistenceRestore<T>(
    handle: AgentPersistenceHandle,
    operation: () => Promise<T>,
  ): Promise<T> {
    const key = `${handle.provider}:${handle.sessionId}`;
    if (this.persistenceRestoreContext.getStore() === key) return operation();
    const previous = this.persistenceRestores.get(key) ?? Promise.resolve();
    const result = previous
      .catch(() => undefined)
      .then(() => this.persistenceRestoreContext.run(key, operation));
    this.persistenceRestores.set(key, result);
    const clear = () => {
      if (this.persistenceRestores.get(key) === result) this.persistenceRestores.delete(key);
    };
    void result.then(clear, clear);
    return result;
  }

  /**
   * FU-349: persist CLOSING before any archive effect. Returns the items to finish, or none when the
   * session has no open assignment. Refuses (throws) when the result is not approved for its live candidate.
   */
  private async beginAcceptedClose(agentId: string): Promise<string[]> {
    const store = this.workAcceptance;
    if (!store) return [];
    const assignments = await store.assertCanClose(agentId);
    for (const assignment of assignments) await store.beginClose(assignment.item);
    return assignments.map((assignment) => assignment.item);
  }

  private async finishAcceptedClose(items: string[]): Promise<void> {
    for (const item of items) await this.workAcceptance?.finishClose(item);
  }

  /**
   * FU-349: a finished turn that answered a Stop hook or goal prompt with no tool action is a repeat. Three in a row
   * stop the loop: the worker goes to WAITING with its job id and the host cancels any turn the provider starts
   * next. The job's completion event resumes it.
   */
  private observeStopRepeat(agentId: string): void {
    const store = this.workAcceptance;
    const hostPrompt = this.hostPromptText.get(agentId);
    this.hostPromptText.delete(agentId);
    if (!store?.forWorker(agentId)) return;
    const items = this.timelineStore.getItems(agentId);
    const promptIndex = items.findLastIndex((item) => item.type === "user_message");
    const prompt = promptIndex >= 0 ? items[promptIndex] : undefined;
    // Two signals: the prompt the host sent, and the user message the provider put in the timeline.
    const stopHook =
      (hostPrompt !== undefined && isStopHookPrompt(hostPrompt)) ||
      (prompt?.type === "user_message" && isStopHookPrompt(prompt.text));
    const toolAction = items.slice(promptIndex + 1).some((item) => item.type === "tool_call");
    if (!store.recordStopRepeat(agentId, { stopHook, toolAction })) return;
    const waiting = store.forWorker(agentId)?.waitingFor;
    this.logger.warn(
      { agentId, jobId: waiting?.jobId },
      "Work acceptance stopped a Stop-hook loop with no tool action",
    );
    void this.trustedPlugins.daemon(() => this.cancelAgentRun(agentId)).catch(() => undefined);
  }

  /** FU-349: the job's completion event resumes the workers that wait for it. */
  resumeWorkFromJob(jobId: string): string[] {
    return this.workAcceptance?.resumeFromJob(jobId) ?? [];
  }

  /** FU-349: the host, not the model, stops a turn past the round limit or started while review is pending. */
  private enforceWorkTurnLimit(agentId: string): void {
    const refusal = this.workAcceptance?.recordTurn(agentId);
    if (!refusal) return;
    this.logger.warn({ agentId, code: refusal.code }, "Work acceptance cancelled a turn");
    void this.trustedPlugins
      .daemon(() => this.cancelAgentRun(agentId))
      .catch((error) =>
        this.logger.warn({ err: error, agentId }, "Failed to cancel a turn past its limit"),
      );
  }

  /** FU-349: the session close route (kill_agent, app close) refuses unaccepted work. Runtime shutdown does not use it. */
  async assertWorkCloseAllowed(agentId: string): Promise<void> {
    await this.workAcceptance?.assertCanClose(agentId);
  }

  /** Who is asking: the owner (human input) or a lead session. A worker's own id is passed through for the self check. */
  currentReviewer(callerAgentId?: string): Approver {
    // The caller id is bound to the authenticated MCP connection; work_assign and work_submit trust it the same way.
    const id = callerAgentId ?? this.agentCallers.getStore()?.agentId;
    if (id) return { kind: "lead", id };
    if (this.trustedPlugins.currentInputSource() === "human") return { kind: "owner" };
    throw new WorkAcceptanceError("unauthorised", "Review needs a lead session or the owner.");
  }

  private async archiveLedgerRows(record: StoredAgentRecord, shared = false) {
    const dir = this.archiveLedgerDirectory ?? defaultLedgerDir();
    const rows = shared
      ? await readOpenLedgerRowsShared(dir, true)
      : await readOpenLedgerRows(dir, true);
    return rowsOwnedBy(rows, {
      id: record.id,
      title: record.title ?? "",
      labels: isArchiveLead(record) ? record.labels : undefined,
    });
  }

  private ownsProjectLedger(record: StoredAgentRecord, rows: readonly LedgerRow[]): boolean {
    return rows.some(
      (row) =>
        row.owner.trim().toLowerCase() === row.project.toLowerCase() ||
        [record.labels?.["fulcra.project"], record.labels?.project].some(
          (label) => label?.trim().toLowerCase() === row.owner.trim().toLowerCase(),
        ),
    );
  }

  // FU-423: `forSnapshot` is the display copy in a session snapshot; it shares one recent ledger read. The archive and
  // restore gates call this without it and always read the ledgers fresh.
  async getArchiveProtection(
    agentId: string,
    { forSnapshot = false }: { forSnapshot?: boolean } = {},
  ): Promise<{ confirmationRequired: boolean; reasons: string[] }> {
    const record = await this.requireRegistry().get(agentId);
    if (!record) throw new Error(`Agent not found: ${agentId}`);
    const reasons: string[] = [];
    if (isArchiveLead(record)) reasons.push("This session is a lead or owner.");
    const ownedRows = await this.archiveLedgerRows(record, forSnapshot);
    for (const row of ownedRows)
      reasons.push(
        `This session owns open ledger item ${row.id} in ${row.project}. Close it: ledger close ${row.project} ${row.id} --evidence <result>. Or transfer it: ledger set ${row.project} ${row.id} --owner <lead>. Open ledger ownership must be transferred before archive.`,
      );
    return { confirmationRequired: reasons.length > 0, reasons };
  }

  async archiveLedgerTransferOffer(agentId: string): Promise<string> {
    const record = await this.requireRegistry().get(agentId);
    if (!record || record.archivedAt || isArchiveLead(record)) return "";
    const rows = await this.archiveLedgerRows(record);
    if (!rows.length || this.ownsProjectLedger(record, rows)) return "";
    return `Open ledger items remain: ${rows.map((row) => `${row.project}/${row.id}`).join(", ")}. Transfer and archive: fulcra archive ${agentId} --force. Normal archive stays blocked.`;
  }

  private async assertArchiveTransferLead(
    agentId: string,
    leadId: string,
  ): Promise<StoredAgentRecord> {
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    const registry = this.requireRegistry();
    const [worker, lead] = await Promise.all([registry.get(agentId), registry.get(leadId)]);
    if (worker && isArchiveLead(worker))
      throw new Error("A lead or owner session cannot be force-archived.");
    if (
      caller?.agentId !== leadId ||
      !worker ||
      worker.archivedAt ||
      !lead ||
      lead.archivedAt ||
      !isArchiveLead(lead) ||
      !reportsToArchiveParent(lead, worker, this.archiveServerId)
    )
      throw new Error("Archive transfer requires this worker's current lead.");
    const rows = await this.archiveLedgerRows(worker);
    if (this.ownsProjectLedger(worker, rows))
      throw new Error("Archive refused: this session owns a whole project's ledger.");
    const records = await registry.list();
    const shared = rows.filter(
      (row) => !isSoleLedgerOwner(row, { id: worker.id, title: worker.title ?? "" }, records),
    );
    if (shared.length) {
      const owner = `${lead.title?.trim() || "Lead"} (${lead.id.slice(0, 8)})`;
      const ownerArg = `'${owner.replaceAll("'", "'\\''")}'`;
      throw new Error(
        `Archive refused: co-owned or ambiguous ledger items cannot transfer automatically. Review all owners before using these commands: ${shared.map((row) => `${row.project}/${row.id} (${row.owner}): ledger set ${row.project} ${row.id} --owner ${ownerArg}`).join("; ")}.`,
      );
    }
    return worker;
  }

  async withArchiveLedgerTransfer<T>(
    agentId: string,
    operation: () => Promise<T>,
  ): Promise<{ result: T; transferredLedgerItems: string[] }> {
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    const leadId = caller?.agentId;
    if (!leadId) return { result: await operation(), transferredLedgerItems: [] };
    const record = await this.requireRegistry().get(agentId);
    if (record && isArchiveLead(record))
      throw new Error("A lead or owner session cannot be force-archived.");
    // Only an agent lead can transfer owned rows. Human force uses the ordinary archive guards.
    if (record && !(await this.archiveLedgerRows(record)).length) {
      const blockers = await this.archivePendingBlockers(agentId, record, true);
      if (blockers.length) throw new Error(`Archive refused: ${blockers.join(" ")}`);
      return { result: await operation(), transferredLedgerItems: [] };
    }
    return this.withInput(
      agentId,
      "archive",
      undefined,
      () =>
        this.archiveLedgerTransfers.run({ agentId, leadId, transferring: true }, async () => {
          const worker = await this.assertArchiveTransferLead(agentId, leadId);
          await this.assertArchiveSafe(agentId, []);
          const root = this.archiveLedgerDirectory ?? defaultLedgerDir();
          const rows = await this.archiveLedgerRows(worker);
          const lead = (await this.requireRegistry().get(leadId))!;
          const owner = `${lead.title?.trim() || "Lead"} (${lead.id.slice(0, 8)})`;
          const movedAt = new Date().toISOString();
          const transferredLedgerItems: string[] = [];
          for (const row of rows) {
            try {
              await this.assertArchiveTransferLead(agentId, leadId);
              const transfer = await ledgerTransaction({
                action: "archive-transfer",
                root,
                project: row.project,
                item: row.id,
                expectedOwner: row.owner,
                expectedStatus: row.status,
                owner,
                note: `${movedAt} moved from '${row.owner}' at archive`,
              });
              if (!transfer.ok) throw new Error(transfer.reason ?? "ledger refused the transfer");
              transferredLedgerItems.push(`${row.project}/${row.id}`);
            } catch (error) {
              const reason = error instanceof Error ? error.message : String(error);
              throw new Error(
                `Archive refused: transfer failed for ${row.project}/${row.id}: ${reason}. Transferred items: ${transferredLedgerItems.join(", ") || "none"}.`,
                { cause: error },
              );
            }
          }
          this.archiveLedgerTransfers.getStore()!.transferring = false;
          await this.assertArchiveSafe(agentId, []);
          this.logger.info(
            { agentId, leadId, transferredLedgerItems },
            "Ledger ownership transferred before archive",
          );
          const result = await operation();
          return { result, transferredLedgerItems };
        }),
      commandPayload("archive"),
    );
  }

  assertDispatchOwner(): void {
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    if (caller?.agentId || this.trustedPlugins.currentInputSource() !== "human")
      throw new Error("Only the owner can change ledger dispatch settings");
  }

  withArchiveConfirmation<T>(agentId: string, operation: () => T): T {
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    if (caller?.agentId || this.trustedPlugins.currentInputSource() !== "human")
      throw new Error("Protected archive requires confirmation from the app.");
    return this.archiveConfirmations.run(agentId, operation);
  }

  withRestoreConfirmation<T>(agentId: string, operation: () => T): T {
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    if (caller?.agentId || this.trustedPlugins.currentInputSource() !== "human")
      throw new Error("Protected restore requires confirmation from the app.");
    return this.restoreConfirmations.run(agentId, operation);
  }

  async preflightRestore(agentId: string): Promise<void> {
    const record = await this.requireRegistry().get(agentId);
    if (record?.archivedAt) await this.assertRestoreSafe(agentId);
  }

  private async assertRestoreSafe(agentId: string): Promise<void> {
    const caller = this.agentCallers.getStore();
    caller?.validate?.();
    const protection = await this.getArchiveProtection(agentId);
    if (!protection.confirmationRequired) return;
    if (
      caller?.agentId ||
      this.restoreConfirmations.getStore() !== agentId ||
      this.trustedPlugins.currentInputSource() !== "human"
    )
      throw new Error(`Restore refused: ${protection.reasons.join(" ")} Confirm in the app.`);
  }

  private async archivePendingBlockers(
    agentId: string,
    record: StoredAgentRecord,
    forced: boolean,
  ): Promise<string[]> {
    await this.prepareNativeArchiveObservation();
    const reports = archiveReportCount(this, agentId);
    const queue = queuedAgentMessagesFor({
      agentManager: this,
      agentStorage: this.requireRegistry(),
      logger: this.logger,
    });
    await queue.prepareArchiveObservation();
    const native = this.nativeArchivePending(agentId);
    const queued = queue.archivePending(agentId);
    const held = heldSendsFor(this, this.logger).archivePending(agentId);
    const messages = native === null || queued === null ? null : native + queued + held;
    if (reports === null || messages === null)
      throw new Error("Archive refused: report or message state is unavailable.");
    const blockers: string[] = [];
    if (reports > 0)
      blockers.push(`This session has ${reports} unread reports. Read and acknowledge them first.`);
    if (messages > 0)
      blockers.push(`This session has ${messages} pending messages. Resolve them before archive.`);
    if (record.requiresAttention && (!forced || record.attentionReason !== "finished"))
      blockers.push(
        `This session needs attention (${record.attentionReason ?? "unspecified"}). Read its result or resolve its permission request.`,
      );
    const runningProviderChildren = this.listProviderSubagentActivity().filter(
      (child) => child.parentAgentId === agentId && child.status === "running",
    );
    if (runningProviderChildren.length)
      blockers.push("This session has running provider subagents. Wait for them to finish.");
    return blockers;
  }

  private async assertArchiveSafe(agentId: string, records: StoredAgentRecord[]): Promise<void> {
    const transfer = this.archiveLedgerTransfers.getStore();
    const forced = transfer?.agentId === agentId ? transfer : undefined;
    if (forced) await this.assertArchiveTransferLead(agentId, forced.leadId);
    const protection = await this.getArchiveProtection(agentId);
    if (forced?.transferring) {
      protection.confirmationRequired = false;
      protection.reasons = [];
    }
    // Live sessions only: an archived record is never a live worker. Listing them would read every archived file.
    records = await this.requireRegistry().listLoaded();
    const record = records.find((candidate) => candidate.id === agentId);
    if (!record || record.archivedAt) return;
    // App confirmation protects lead seats. It never abandons open ledger ownership.
    if (!forced?.transferring) {
      const rows = await this.archiveLedgerRows(record);
      if (rows.length) throw new Error(`Archive refused: ${protection.reasons.join(" ")}`);
    }
    // FU-349: no route archives a worker whose result is not approved. Cancel records CANCELLED instead.
    await this.workAcceptance?.assertCanClose(agentId);
    const workers = records.filter(
      (child) => !child.archivedAt && reportsToArchiveParent(record, child, this.archiveServerId),
    );
    if (workers.length)
      throw new Error("Archive refused: this session has live workers. Archive the workers first.");
    if (protection.confirmationRequired || forced) {
      const blockers = await this.archivePendingBlockers(agentId, record, Boolean(forced));
      if (blockers.length)
        throw new Error(`Archive refused: ${[...protection.reasons, ...blockers].join(" ")}`);
      if (
        protection.confirmationRequired &&
        (this.archiveConfirmations.getStore() !== agentId ||
          this.trustedPlugins.currentInputSource() !== "human")
      )
        throw new Error(`Archive refused: ${protection.reasons.join(" ")} Confirm in the app.`);
    }
=======
  beginAgentArchive(agentId: string): () => void {
    return this.awaitedAgents?.beginAgentArchive?.(agentId) ?? (() => undefined);
  }

  /** Captures whether an agent currently has active work before archive/delete tears it down. */
  capturePreClosureActiveState(agentId: string): {
    wasActive: boolean;
    hasQueuedMessageFrom: (subscriberAgentId: string) => boolean;
  } {
    const hasOwnNonQueueWork =
      this.hasInFlightRun(agentId) ||
      this.getAgentWaitingOn(agentId) > 0 ||
      this.hasPendingWakeup(agentId) ||
      this.hasPendingPermissions(agentId);
    const pendingSources = this.archivedQueueBoundary?.pendingSources?.(agentId) ?? [];
    const pendingIdCount = this.archivedQueueBoundary?.pendingIds(agentId).length ?? 0;
    const hasAnyQueue = pendingSources.length > 0 || pendingIdCount > 0;
    const queuedMessageSenders = new Set<string>();
    for (const source of pendingSources) {
      if (source?.kind === "agent-message") {
        queuedMessageSenders.add(source.agentId);
      }
    }
    return {
      wasActive: hasOwnNonQueueWork || hasAnyQueue,
      hasQueuedMessageFrom: (subscriberAgentId: string) =>
        queuedMessageSenders.has(subscriberAgentId),
    };
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  async archiveAgent(
    agentId: string,
<<<<<<< HEAD
    handle?: TrustedOperationHandle,
    options?: { ifQuiet?: QuietArchiveExpectation },
  ): Promise<{ archivedAt: string }> {
    return this.withInput(
      agentId,
      "archive",
      undefined,
      async (operationHandle) => {
        return this.runLifecycleMutation(agentId, () =>
          this.withInput(
            agentId,
            "archive",
            undefined,
            (lockedHandle) => {
              if (options?.ifQuiet) this.assertQuietForAutoArchive(agentId, options.ifQuiet);
              return this.agents.has(agentId)
                ? this.archiveAgentUnlocked(agentId)
                : this.archiveRetiredAgentUnlocked(agentId, lockedHandle);
            },
            commandPayload("archive"),
            operationHandle,
          ),
        );
      },
      commandPayload("archive"),
      handle,
    );
  }

  /**
   * FU-462: the daemon's own archive picks a session from a list read earlier. Inside the lifecycle lane it checks
   * again that the session is still quiet, so a turn started since then is never closed.
   */
  private assertQuietForAutoArchive(agentId: string, expected: QuietArchiveExpectation): void {
    const agent = this.agents.get(agentId);
    if (!agent) return;
    const lastUser = agent.lastUserMessageAt?.toISOString() ?? null;
    if (
      agent.lifecycle !== "idle" ||
      this.hasInFlightRun(agentId) ||
      agent.pendingPermissions.size > 0 ||
      lastUser !== expected.lastUserMessageAt
    )
      throw new ArchiveNotQuietError();
  }

  // FU-425: callers cancel the run before this lane. A concurrent archive or reload can retire the runtime
  // meanwhile; archive the stored record then, instead of failing with "Unknown agent".
  private async archiveRetiredAgentUnlocked(
    agentId: string,
    handle?: TrustedOperationHandle,
  ): Promise<{ archivedAt: string }> {
    const record = await this.requireRegistry().get(agentId);
    if (!record) throw new Error(`Unknown agent '${agentId}'`);
    if (record.archivedAt) return { archivedAt: record.archivedAt };
    const archived = await this.archiveSnapshotUnlocked(agentId, new Date().toISOString(), handle);
    if (!archived.archivedAt) throw new Error(`Agent missing archivedAt after archive: ${agentId}`);
    return { archivedAt: archived.archivedAt };
=======
    archivedAt?: string,
    options?: { actorAgentId?: string },
  ): Promise<{ archivedAt: string }> {
    return this.runAgentArchive(agentId, archivedAt, () =>
      this.archiveAgentUnlocked(agentId, archivedAt, options),
    );
  }

  async archiveAgentForClient(
    agentId: string,
    options?: { actorAgentId?: string },
  ): Promise<{ archivedAt: string }> {
    return this.runAgentArchive(agentId, undefined, async () => {
      const preClosure = this.capturePreClosureActiveState(agentId);
      const releaseArchiveGuard = this.awaitedAgents?.beginAgentArchive?.(agentId);
      try {
        if (this.getAgent(agentId)) {
          if (this.hasInFlightRun(agentId)) await this.cancelAgentRun(agentId);
          await this.clearAgentAttentionUnlocked(agentId).catch(() => undefined);
        }
        return await this.archiveAgentUnlocked(agentId, undefined, {
          ...options,
          preClosure,
        });
      } finally {
        releaseArchiveGuard?.();
      }
    });
  }

  private async runAgentArchive(
    agentId: string,
    requestedArchivedAt: string | undefined,
    archive: () => Promise<{ archivedAt: string }>,
  ): Promise<{ archivedAt: string }> {
    const current = this.lifecycleMutationTails.get(agentId)?.archive;
    if (current && current.requestedArchivedAt === requestedArchivedAt) return current.result;

    // Only consecutive archives share a result. The timestamp is visible before
    // the child cascade finishes, so duplicates must also wait for that outcome.
    const { result, tail } = this.enqueueLifecycleMutation(agentId, archive);
    tail.archive = { requestedArchivedAt, result };
    return result;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private async archiveAgentUnlocked(
    agentId: string,
    requestedArchivedAt?: string,
<<<<<<< HEAD
    admittedPlan?: CascadeArchivePlan,
=======
    options?: {
      actorAgentId?: string;
      preClosure?: {
        wasActive: boolean;
        hasQueuedMessageFrom: (subscriberAgentId: string) => boolean;
      };
    },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  ): Promise<{ archivedAt: string }> {
    const preClosure = options?.preClosure ?? this.capturePreClosureActiveState(agentId);
    const agent = this.agents.get(agentId);
    if (!agent) {
      // A concurrent archive or runtime close may have retired or unloaded the live entry
      // while this call waited behind it in the agent's lifecycle lane.
      const retiredInternal = this.getRetiredInternalAgent(agentId);
      if (retiredInternal) {
        return { archivedAt: retiredInternal.record.archivedAt };
      }
      if (this.registry) {
        const stored = await this.registry.get(agentId);
        if (stored) {
          if (stored.archivedAt) {
            return { archivedAt: stored.archivedAt };
          }
          const archived = await this.archiveSnapshotUnlocked(
            agentId,
            requestedArchivedAt ?? new Date().toISOString(),
            { actorAgentId: options?.actorAgentId, preClosure },
          );
          if (!archived.archivedAt) {
            throw new Error(`Agent missing archivedAt after archive: ${agentId}`);
          }
          return { archivedAt: archived.archivedAt };
        }
      }
      validateAgentId(agentId, "archiveAgent");
      throw new Error(`Unknown agent '${agentId}'`);
    }
    if (agent.internal) {
      // Nothing about an internal agent is on disk, and archiving must not put
      // it there. Its final snapshot is kept in memory for a while (see
      // getRetiredInternalAgent); the runtime is closed and the committed
      // timeline dropped, so `getAgent` returns null from here on.
      const archivedAt = requestedArchivedAt ?? new Date().toISOString();
      const lastMessage = await this.getLastAssistantMessage(agentId);
      const record = buildArchivedAgentRecord(
        toStoredAgentRecord(agent, { title: agent.config.title ?? null, internal: true }),
        { archivedAt, updatedAt: archivedAt },
      );
      await this.closeAgentRuntime(agentId);
      await this.deleteAgentState(agentId);
      this.retireInternalAgent({ record, lastMessage });
      // An internal parent has no stored record, so its archived snapshot stands in for it (upstream) and its
      // stored children follow it too, as well as its internal children.
      await this.cascadeArchiveChildren(agentId, admittedPlan ?? new Map(), record);
      return { archivedAt };
    }
    if (!this.registry) {
      throw new Error("Agent storage is not configured");
    }

    const cascadePlan = admittedPlan ?? (await this.admitArchiveDescendants(agentId));
    const accepted = await this.beginAcceptedClose(agentId);
    await this.registry.applySnapshot(agent, {
      internal: agent.internal,
    });
    const stored = await this.registry.get(agentId);
    if (!stored) {
      throw new Error(`Agent ${agentId} not found in storage after snapshot`);
    }

    const archivedRecord = await this.markRecordArchived(stored, requestedArchivedAt, {
      actorAgentId: options?.actorAgentId,
      preClosure,
    });
    const { archivedAt } = archivedRecord;
    agent.updatedAt = new Date(archivedRecord.updatedAt);
    await this.closeAgentRuntime(agentId);
<<<<<<< HEAD
    await this.syncNativeArchiveState(stored.provider, stored.persistence, "archive");
    this.discardRetainedAgentState(agentId);
    await this.finishAcceptedClose(accepted);

    await this.cascadeArchiveChildren(agentId, cascadePlan);
=======
    await this.syncNativeArchiveState(stored, "archive");
    // The history and provider children stay: an archived chat reads them without its provider.
    this.paseoToolPolicies.delete(agentId);

    await this.cascadeArchiveChildren(archivedRecord);
    this.runs.discardAgentHistory(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4

    return { archivedAt };
  }

<<<<<<< HEAD
  /** Preflight before command cancellation or any workspace sibling effect.
   * Execution still rechecks the graph; this grants no reusable archive authority.
   */
  async preflightArchiveDescendants(agentId: string): Promise<void> {
    await this.admitArchiveDescendants(agentId);
  }

  /** Freeze and admit the entire cascade before any parent storage/provider effect. */
  private async admitArchiveDescendants(parentAgentId: string): Promise<CascadeArchivePlan> {
    const registry = this.requireRegistry();
    const records = await registry.listLoaded();
    await this.assertArchiveSafe(parentAgentId, records);
    const plan: CascadeArchivePlan = new Map();
    const visited = new Set([parentAgentId]);
    const visit = async (parentId: string): Promise<void> => {
      const parent = await registry.get(parentId);
      if (!parent) throw new Error(`Archive parent ${parentId} not found`);
      for (const child of records) {
=======
  // Children created via the MCP `create_agent` tool carry the parent-agent-id
  // label pointing back at the caller. Archiving the parent cascades to those
  // children so subagent fleets don't outlive their orchestrator. Detached
  // handoff agents omit this label, so they stand outside the cascade.
  private async cascadeArchiveChildren(
    parent: Pick<ArchivedStoredAgentRecord, "id" | "workspaceId" | "archivedAt">,
  ): Promise<void> {
    const registry = this.registry;
    if (!registry) {
      return;
    }
    const parentAgentId = parent.id;
    const records = await registry.listActive();
    for (const record of records) {
      if (record.archivedAt) {
        continue;
      }
      if (record.labels?.[PARENT_AGENT_ID_LABEL] !== parentAgentId) {
        continue;
      }
      const child = await registry.get(record.id);
      if (!child || child.archivedAt || child.labels?.[PARENT_AGENT_ID_LABEL] !== parentAgentId) {
        continue;
      }
      await this.runLifecycleMutation(child.id, async () => {
        const currentChild = await registry.get(child.id);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        if (
          child.archivedAt ||
          !isArchiveChild(parent, child, this.archiveServerId) ||
          visited.has(child.id)
        )
          continue;
        visited.add(child.id);
        const admitted = await this.runLifecycleMutation(child.id, async () => {
          const fresh = await this.requireRegistry().get(child.id);
          if (!fresh || fresh.archivedAt || !isArchiveChild(parent, fresh, this.archiveServerId))
            return null;
          await this.assertArchiveSafe(fresh.id, records);
          const detach = shouldDetachFromArchivedParent(parent, fresh);
          const handle = await this.trustedPlugins.followup(() =>
            this.withStoredInput(
              child.id,
              detach ? "configure" : "archive",
              undefined,
              (operation) => operation,
              commandPayload(detach ? "detach" : "archive"),
            ),
          );
          return { parentId, detach, handle };
        });
        if (!admitted) continue;
        plan.set(child.id, admitted);
        if (!admitted.detach) await visit(child.id);
      }
    };
    await visit(parentAgentId);
    return plan;
  }

  // Execute only the admitted graph. New/reparented descendants never inherit a parent's grant.
  private async cascadeArchiveChildren(
    parentAgentId: string,
    plan: CascadeArchivePlan,
    internalParent?: StoredAgentRecord,
  ): Promise<void> {
    const registry = this.requireRegistry();
    const parent = internalParent ?? (await registry.get(parentAgentId));
    if (!parent) throw new Error(`Archived parent ${parentAgentId} not found in storage`);
    // V1 has no payload-bound plan: preserve its dynamic child/open-tab reconciliation.
    if (!this.trustedPlugins.hasV11Authority()) {
      for (const child of await registry.listLoaded()) {
        if (!child.archivedAt && isArchiveChild(parent, child, this.archiveServerId))
          plan.set(child.id, {
            parentId: parentAgentId,
            detach: shouldDetachFromArchivedParent(parent, child),
          });
      }
    }
    for (const [childId, admitted] of plan) {
      if (admitted.parentId !== parentAgentId) continue;
      await this.runLifecycleMutation(childId, async () => {
        const child = await registry.get(childId);
        if (!child || child.archivedAt || !isArchiveChild(parent, child, this.archiveServerId))
          return;
<<<<<<< HEAD
        const detach = shouldDetachFromArchivedParent(parent, child);
        if (detach !== admitted.detach && this.trustedPlugins.hasV11Authority())
          throw new AdmissionDeniedError("Archive descendant relationship changed");
        if (!admitted.handle) admitted.detach = detach;
        const execute = () =>
          this.withStoredInput(
            childId,
            admitted.detach ? "configure" : "archive",
            undefined,
            async () => {
              if (admitted.detach) await this.detachAgentUnlocked(childId);
              else if (this.agents.has(childId))
                await this.archiveAgentUnlocked(childId, undefined, plan);
              else
                await this.archiveSnapshotUnlocked(
                  childId,
                  new Date().toISOString(),
                  admitted.handle,
                  plan,
                );
            },
            commandPayload(admitted.detach ? "detach" : "archive"),
            admitted.handle,
          );
        await (admitted.handle ? execute() : this.trustedPlugins.daemon(execute));
=======
        }
        if (shouldDetachFromArchivedParent(parent, currentChild)) {
          const detached = await this.detachAgentUnlocked(currentChild.id);
          if (!detached.live) {
            this.dispatchStoredAgentState(detached.record);
          }
        } else if (this.agents.has(currentChild.id)) {
          await this.archiveAgentUnlocked(currentChild.id, parent.archivedAt);
        } else {
          await this.archiveSnapshotUnlocked(currentChild.id, parent.archivedAt);
        }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      });
    }
    await this.cascadeArchiveInternalChildren(parentAgentId, plan);
  }

  // Internal children never reach storage, so the stored-record scan cannot see them.
  // They have no tab to keep open and no listing to detach into, so they
  // always archive with the parent.
  private async cascadeArchiveInternalChildren(
    parentAgentId: string,
    plan: CascadeArchivePlan,
  ): Promise<void> {
    for (const child of Array.from(this.agents.values())) {
      if (!child.internal || getParentAgentIdFromLabels(child.labels) !== parentAgentId) {
        continue;
      }
      await this.runLifecycleMutation(child.id, async () => {
        const current = this.agents.get(child.id);
        if (!current || getParentAgentIdFromLabels(current.labels) !== parentAgentId) {
          return;
        }
<<<<<<< HEAD
        await this.archiveAgentUnlocked(current.id, undefined, plan);
=======
        await this.archiveAgentUnlocked(current.id, parent.archivedAt);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      });
    }
  }

  private async markRecordArchived(
    record: StoredAgentRecord,
    archivedAt = new Date().toISOString(),
    options?: {
      actorAgentId?: string;
      preClosure?: {
        wasActive: boolean;
        hasQueuedMessageFrom: (subscriberAgentId: string) => boolean;
      };
    },
  ): Promise<ArchivedStoredAgentRecord> {
    const preClosure = options?.preClosure ?? this.capturePreClosureActiveState(record.id);
    const archivedRecord = await this.persistArchivedRecord(record, {
      archivedAt: record.archivedAt ?? archivedAt,
      updatedAt: archivedAt,
    });

    if (this.agents.has(record.id)) {
      this.notifyAgentState(record.id);
    } else if (!archivedRecord.internal) {
      this.dispatchStoredAgentState(archivedRecord);
    }

    await this.fireAgentArchived(record.id, {
      actorAgentId: options?.actorAgentId,
      title: archivedRecord.title,
      wasActive: preClosure.wasActive,
      hasQueuedMessageFrom: preClosure.hasQueuedMessageFrom,
    });

    return archivedRecord;
  }

  private async persistArchivedRecord(
    record: StoredAgentRecord,
    options: { archivedAt: string; updatedAt: string },
  ): Promise<ArchivedStoredAgentRecord> {
    const pendingIds = this.archivedQueueBoundary?.pendingIds(record.id);
    const archivedRecord = buildArchivedAgentRecord(record, {
      ...options,
      ...(pendingIds?.length ? { archivedQueueIds: pendingIds } : {}),
    });
    await this.requireRegistry().upsert(archivedRecord);
    // Queue callbacks can run while native close awaits. Publish the durable archive fence first.
    const live = this.agents.get(record.id);
    if (live) live.archivedAt = archivedRecord.archivedAt;
    if (!record.archivedAt && !record.internal) {
      this.pluginLifecycle?.emit("agent.archive.after", {
        agent: describeHookAgent(archivedRecord),
        archivedAt: archivedRecord.archivedAt,
      });
    }
    return archivedRecord;
  }

  private async fireAgentArchived(agentId: string, context?: AgentArchivedContext): Promise<void> {
    const boundary = this.archivedQueueBoundary;
    if (boundary) {
      let cleared = false;
      let unclearedIds: readonly string[] = [];
      try {
        const result = await boundary.clearArchived(
          agentId,
          context?.actorAgentId || context?.title !== undefined
            ? {
                ...(context?.actorAgentId ? { actorAgentId: context.actorAgentId } : {}),
                ...(context?.title !== undefined ? { recipientTitle: context.title } : {}),
              }
            : undefined,
        );
        cleared = result.cleared;
        if (!result.cleared) unclearedIds = result.unclearedIds;
      } catch (error) {
        this.logger.warn({ err: error, agentId }, "Could not clear archived agent's queue");
      }
      if (this.registry) {
        try {
          if (cleared) {
            await this.registry.setArchivedQueueIds(agentId, undefined);
          } else if (unclearedIds.length) {
            await this.registry.setArchivedQueueIds(agentId, unclearedIds, { mode: "merge" });
          }
        } catch (error) {
          this.logger.warn({ err: error, agentId }, "Could not persist archived queue ids");
        }
      }
    }
    const callback = this.onAgentArchived;
    if (!callback) {
      return;
    }
    try {
      await callback(agentId, context);
    } catch (error) {
      this.logger.warn({ err: error, agentId }, "onAgentArchived callback failed");
    }
  }

  private dispatchStoredAgentState(record: StoredAgentRecord): void {
    const updatedAt = new Date(record.updatedAt);
    const attention = extractAttention(record);
    this.dispatch({
      type: "agent_state",
      agent: {
        id: record.id,
        archivedAt: record.archivedAt ?? null,
        provider: record.provider,
        cwd: record.cwd,
        workspaceId: record.workspaceId,
        owner: record.owner,
        session: null,
        capabilities: STORED_AGENT_CAPABILITIES,
        config: buildStoredAgentConfig(record),
        runtimeInfo: record.runtimeInfo,
        lifecycle: "closed",
        createdAt: new Date(record.createdAt),
        updatedAt,
        availableModes: [],
        controls: record.controls,
        effectiveOptions: this.effectiveOptionsFor(
          record.provider,
          record.config?.providerOptions ?? undefined,
        ),
        currentModeId: record.lastModeId ?? null,
        pendingPermissions: new Map(),
        bufferedPermissionResolutions: new Map(),
        inFlightPermissionResponses: new Set(),
        policyAnsweredPermissions: new Set(),
        pendingTurnClaim: null,
        activeForegroundTurnId: null,
        activeTurnId: null,
        activeTurnStartedAt: null,
        foregroundTurnWaiters: new Set(),
        finalizedForegroundTurnIds: new Set(),
        unsubscribeSession: null,
        persistence: record.persistence ?? null,
        lastUserMessageAt: record.lastUserMessageAt ? new Date(record.lastUserMessageAt) : null,
        costRecords: record.costRecords,
        lastUsage: undefined,
        sessionMetrics: record.sessionMetrics,
        lastError: record.lastError ?? undefined,
        attention,
        internal: record.internal,
        background: record.background,
        labels: record.labels,
        metadata: record.metadata,
      },
    });
  }

<<<<<<< HEAD
  setAgentMode(
    agentId: string,
    modeId: string,
    operationHandle?: TrustedOperationHandle,
  ): Promise<AgentProviderNotice | null> {
    return this.runLifecycleMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () => this.setAgentModeUnlocked(agentId, modeId),
        commandPayload("set-mode", { modeId }),
        operationHandle,
      ),
    );
  }

  private async setAgentModeUnlocked(
    agentId: string,
    modeId: string,
  ): Promise<AgentProviderNotice | null> {
    const agent = this.requireSessionAgent(agentId);
    const notice = (await nativeDispatch(() => agent.session.setMode(modeId))) ?? null;
    await this.drainSessionEvents(agentId);
    const currentMode = (await agent.session.getCurrentMode()) ?? modeId;
    agent.config.modeId = currentMode ?? undefined;
    agent.currentModeId = currentMode;
    // Update runtimeInfo to reflect the new mode
    if (agent.runtimeInfo) {
      agent.runtimeInfo = { ...agent.runtimeInfo, modeId: currentMode };
=======
  // Mode, model, thinking and options change inside the agent's lifecycle lane, like every other
  // mutation of one agent. A provider session therefore never has two of `setMode`, `setModel`,
  // `setThinkingOption` and `applyOptions` in flight at once, and none of them overlaps an open,
  // reload or close; providers do no sequencing of their own.

  /**
   * Rejects a legacy settings mutation (no `expectedProvider`) that arrives while a provider
   * switch is in flight so edits for the departing provider cannot land on the target session.
   */
  assertSettingsMutationAllowedDuringSwitch(
    agentId: string,
    options?: { expectedProvider?: AgentProvider },
  ): void {
    if (!options?.expectedProvider && this.hasActiveProviderSwitch(agentId)) {
      throw new Error(
        `Cannot update settings while agent ${agentId} is switching providers without specifying expectedProvider`,
      );
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

<<<<<<< HEAD
  setAgentModel(agentId: string, modelId: string | null): Promise<void> {
    return this.runLifecycleMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () => this.setAgentModelUnlocked(agentId, modelId),
        commandPayload("set-model", { modelId }),
      ),
    );
  }

  private async setAgentModelUnlocked(agentId: string, modelId: string | null): Promise<void> {
    const agent = this.requireSessionAgent(agentId);
    const normalizedModelId =
      typeof modelId === "string" && modelId.trim().length > 0 ? modelId : null;

    if (agent.session.setModel) {
      await nativeDispatch(() => agent.session.setModel!(normalizedModelId));
    }
    await this.drainSessionEvents(agentId);
=======
  /** Throws AgentModeUnavailableError when the loaded agent's session does not list the mode. */
  assertModeAvailable(agentId: string, modeId: string): void {
    const agent = this.getAgent(agentId);
    if (agent) assertModeListed(agent, modeId);
  }

  async setAgentMode(
    agentId: string,
    modeId: string,
    options?: { expectedProvider?: AgentProvider },
  ): Promise<AgentProviderNotice | null> {
    this.assertSettingsMutationAllowedDuringSwitch(agentId, options);
    return this.runLifecycleMutation(agentId, () =>
      this.withLiveInteractiveSessionUnlocked(
        agentId,
        async (agent) => {
          const notice = (await agent.session.setMode(modeId)) ?? null;
          await this.drainSessionEvents(agentId);
          const currentMode = (await agent.session.getCurrentMode()) ?? modeId;
          agent.config.modeId = currentMode ?? undefined;
          agent.currentModeId = currentMode;
          // Update runtimeInfo to reflect the new mode
          if (agent.runtimeInfo) {
            agent.runtimeInfo = { ...agent.runtimeInfo, modeId: currentMode };
          }
          this.refreshSessionPersistence(agent);
          this.touchUpdatedAt(agent);
          this.emitState(agent);
          return notice;
        },
        options,
      ),
    );
  }
>>>>>>> refs/remotes/upstream/tags/v0.22.4

  async setAgentModel(
    agentId: string,
    modelId: string | null,
    options?: { expectedProvider?: AgentProvider },
  ): Promise<void> {
    this.assertSettingsMutationAllowedDuringSwitch(agentId, options);
    return this.runLifecycleMutation(agentId, () =>
      this.withLiveInteractiveSessionUnlocked(
        agentId,
        async (agent) => {
          const normalizedModelId =
            typeof modelId === "string" && modelId.trim().length > 0 ? modelId : null;

          const selection = await agent.session.setModel?.(normalizedModelId);
          await this.drainSessionEvents(agentId);

          // A reset clears the preference even when the provider retains its active model.
          let effectiveModelId = normalizedModelId;
          if (normalizedModelId !== null && selection) effectiveModelId = selection.model;

          agent.config.model = effectiveModelId ?? undefined;
          if (agent.runtimeInfo) {
            agent.runtimeInfo = { ...agent.runtimeInfo, model: effectiveModelId };
          }
          this.refreshSessionPersistence(agent);
          this.touchUpdatedAt(agent);
          this.emitState(agent);
        },
        options,
      ),
    );
  }

  setAgentThinkingOption(
    agentId: string,
    thinkingOptionId: string | null,
  ): Promise<AgentProviderNotice | null> {
    return this.runLifecycleMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () => this.setAgentThinkingOptionUnlocked(agentId, thinkingOptionId),
        commandPayload("set-thinking", { thinkingOptionId }),
      ),
    );
  }

  private async setAgentThinkingOptionUnlocked(
    agentId: string,
    thinkingOptionId: string | null,
    options?: { expectedProvider?: AgentProvider },
  ): Promise<AgentProviderNotice | null> {
    this.assertSettingsMutationAllowedDuringSwitch(agentId, options);
    return this.runLifecycleMutation(agentId, () =>
      this.withLiveInteractiveSessionUnlocked(
        agentId,
        async (agent) => {
          const normalizedThinkingOptionId =
            typeof thinkingOptionId === "string" && thinkingOptionId.trim().length > 0
              ? thinkingOptionId
              : null;

<<<<<<< HEAD
    let notice: AgentProviderNotice | null = null;
    if (agent.session.setThinkingOption) {
      notice =
        (await nativeDispatch(() =>
          agent.session.setThinkingOption!(normalizedThinkingOptionId),
        )) ?? null;
    }
    await this.drainSessionEvents(agentId);
=======
          let notice: AgentProviderNotice | null = null;
          if (agent.session.setThinkingOption) {
            notice = (await agent.session.setThinkingOption(normalizedThinkingOptionId)) ?? null;
          }
          await this.drainSessionEvents(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4

          let effectiveThinkingOptionId = normalizedThinkingOptionId;
          const runtimeInfo = await agent.session.getRuntimeInfo();
          if (runtimeInfo.thinkingOptionId !== undefined) {
            effectiveThinkingOptionId = runtimeInfo.thinkingOptionId;
          }

          agent.config.thinkingOptionId = effectiveThinkingOptionId ?? undefined;
          if (agent.runtimeInfo) {
            agent.runtimeInfo = {
              ...agent.runtimeInfo,
              thinkingOptionId: effectiveThinkingOptionId,
            };
          }
          this.touchUpdatedAt(agent);
          this.emitState(agent);
          return notice;
        },
        options,
      ),
    );
  }

<<<<<<< HEAD
  setAgentFeature(agentId: string, featureId: string, value: unknown): Promise<void> {
    return this.runLifecycleMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () => this.setAgentFeatureUnlocked(agentId, featureId, value),
        commandPayload("set-feature", { featureId, value }),
      ),
    );
  }

  private async setAgentFeatureUnlocked(
    agentId: string,
    featureId: string,
    value: unknown,
  ): Promise<void> {
    const agent = this.requireSessionAgent(agentId);
=======
  /**
   * Applies an options patch to a running agent (see `AgentSession.applyOptions`). The provider
   * gets each key the patch touches, resolved against the `config.json` defaults, with `null`
   * where nothing is set. The patch and whatever the provider says it ended up with are stored in
   * one step once the provider accepts. Patches to one agent run one at a time, in arrival order.
   */
  async setAgentOptions(
    agentId: string,
    requested: ProviderOptionsPatch,
    options?: { expectedProvider?: AgentProvider },
  ): Promise<void> {
    this.assertSettingsMutationAllowedDuringSwitch(agentId, options);
    return this.runLifecycleMutation(agentId, () =>
      this.withLiveInteractiveSessionUnlocked(
        agentId,
        async (agent) => {
          const patch = this.convertLegacyOptions(agent.provider, requested);
          let ended: ProviderOptionsPatch = {};
          let sent: ProviderOptionsPatch = {};
          if (Object.keys(patch).length > 0) {
            // A provider that cannot apply options to a running agent must not store them either.
            if (!agent.session.applyOptions) {
              throw new ProviderOptionsValidationError(
                agent.provider,
                Object.keys(patch).map((key) => ({
                  path: [key],
                  message:
                    "cannot change on a running session; it applies when the agent is opened",
                })),
              );
            }
            const set = Object.fromEntries(
              Object.entries(patch).filter(([, value]) => value != null),
            );
            const resolved = this.effectiveOptionsFor(agent.provider, set);
            sent = Object.fromEntries(
              Object.keys(patch).map((key) => [key, resolved[key] ?? null]),
            );
            const modelBefore = agent.runtimeInfo?.model;
            ended = (await agent.session.applyOptions(sent)) ?? {};
            // Changes the provider made on its own while applying are older than its final answer.
            await this.drainSessionEvents(agentId);
            await this.refreshRuntimeInfo(agent, { emit: false });
            // An option can choose the model too, as an fx connection does. Reopening the agent on
            // the earlier preference would send that model to the new connection.
            const modelAfter = agent.runtimeInfo?.model;
            if (agent.config.model && modelAfter && modelAfter !== modelBefore) {
              agent.config.model = modelAfter;
            }
          }
          this.storeOptionsPatch({ agent, patch: { ...patch, ...ended } });
          this.updateEffectiveOptions({ agent, sent, reported: ended });
          this.touchUpdatedAt(agent);
          this.emitState(agent);
        },
        options,
      ),
    );
  }
>>>>>>> refs/remotes/upstream/tags/v0.22.4

  /** The config as the opened session left it: its own difference from the options it was given. */
  private withOpenedOptions(input: {
    config: AgentSessionConfig;
    session: AgentSession;
  }): AgentSessionConfig {
    const { config } = input;
    const opened = input.session.openOptionsPatch;
    if (!opened || Object.keys(opened).length === 0) return config;
    const own = applyProviderOptionsPatch({ options: config.providerOptions, patch: opened });
    return { ...config, providerOptions: Object.keys(own).length > 0 ? own : undefined };
  }

  private storeOptionsPatch(input: { agent: ManagedAgent; patch: ProviderOptionsPatch }): void {
    const { agent } = input;
    const own = applyProviderOptionsPatch({
      options: agent.config.providerOptions,
      patch: input.patch,
    });
    agent.config.providerOptions = Object.keys(own).length > 0 ? own : undefined;
  }

  /**
   * What the running session has: the options it opened with, moved only by what an apply sent
   * it (defaults merged in, `null` where a removal left nothing) and by what the provider reports
   * back. The agent's own stored options keep only the raw patch.
   */
  private updateEffectiveOptions(input: {
    agent: ManagedAgent;
    sent: ProviderOptionsPatch;
    reported: ProviderOptionsPatch;
  }): void {
    input.agent.effectiveOptions = applyProviderOptionsPatch({
      options: input.agent.effectiveOptions,
      patch: { ...input.sent, ...input.reported },
    });
  }

  /**
   * Defaults merge into what the session was given; what it reports it ended up with comes
   * after, so an option it dropped does not come back from a default.
   */
  private openedEffectiveOptions(input: {
    session: AgentSession;
    launchedOptions: ProviderOptions;
  }): ProviderOptions {
    return applyProviderOptionsPatch({
      options: input.launchedOptions,
      patch: input.session.openOptionsPatch ?? {},
    });
  }

  /** The options a client opens with: its own defaults merged under the agent's. */
  private launchOptionsFor(input: {
    client: AgentClient;
    own: ProviderOptions | undefined;
  }): ProviderOptions {
    return input.client.effectiveOptions?.(input.own) ?? input.own ?? {};
  }

  /**
   * What an agent of this provider runs with, given its own options: the defaults under them.
   * Stored records are read through here before they are reopened, so the legacy conversion
   * runs here too; a record converted on open passes through unchanged. A legacy value the
   * conversion cannot read stays as stored: this describes the record, and opening or changing
   * the agent is what rejects the value.
   */
  effectiveOptionsFor(provider: AgentProvider, own: ProviderOptions | undefined): ProviderOptions {
    const client = this.clients.get(provider);
    const converted = this.convertStoredOptions(provider, own);
    return client ? this.launchOptionsFor({ client, own: converted }) : (converted ?? {});
  }

  private convertStoredOptions(
    provider: AgentProvider,
    own: ProviderOptions | undefined,
  ): ProviderOptions | undefined {
    try {
      return this.convertLegacyOptions(provider, own);
    } catch (error) {
      if (error instanceof MalformedLegacyOptionError) return own;
      throw error;
    }
<<<<<<< HEAD

    await nativeDispatch(() => agent.session.setFeature!(featureId, value));
    await this.drainSessionEvents(agentId);
    agent.config.featureValues = { ...agent.config.featureValues, [featureId]: value };
    this.touchUpdatedAt(agent);
    this.emitState(agent);
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  async setTitle(agentId: string, title: string): Promise<void> {
    const agent = this.requireAgent(agentId);
    const normalizedTitle = title.trim();
    if (!normalizedTitle) {
      return;
    }
    if (
      this.agentsAwaitingInitialSnapshotPersist.has(agent.id) &&
      this.registry &&
      (await this.registry.get(agent.id)) === null
    ) {
      return;
    }
    this.touchUpdatedAt(agent);
    await this.persistSnapshot(agent, { title: normalizedTitle });
    this.emitState(agent, { persist: false });
  }

  async setLabels(agentId: string, labels: Record<string, string>): Promise<void> {
    this.assertInjectionLabelWrite(labels);
    if (Object.hasOwn(labels, PARENT_AGENT_ID_LABEL))
      throw new Error("Use native owner parent adoption to change parent metadata");
    return this.runLabelMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () =>
          this.withLabelRelaunch(agentId, async () => {
            await this.writeLabels(this.requireAgent(agentId).id, labels);
          }),
        commandPayload("set-labels", { labels }),
      ),
    );
  }

  /** Applies a plugin-metadata patch (null removes a key) and returns the stored result. */
  async setMetadata(
    agentId: string,
    patch: Record<string, JsonValue | null>,
  ): Promise<AgentMetadata> {
    return this.runLifecycleMutation(agentId, async () => {
      const liveAgent = this.agents.get(agentId);
      if (liveAgent) {
        liveAgent.metadata = applyRecordPatch<JsonValue>(liveAgent.metadata, patch);
        this.touchUpdatedAt(liveAgent);
        await this.persistSnapshot(liveAgent);
        this.emitState(liveAgent, { persist: false });
        return liveAgent.metadata;
      }
      const record = await this.writeStoredMetadata(agentId, { metadata: patch });
      if (!record.internal) this.dispatchStoredAgentState(record);
      return record.metadata;
    });
  }

  private async writeLabels(agentId: string, patch: AgentLabelPatch): Promise<WriteLabelsResult> {
    this.assertInjectionLabelWrite(patch);
    const liveAgent = this.agents.get(agentId);
    if (liveAgent) {
<<<<<<< HEAD
      this.assertArchiveLeadLabelWrite(patch, liveAgent.labels);
      const labels = applyLabelPatch(liveAgent.labels, patch, liveAgent.provider);
      sessionPaseoToolPolicy(undefined, labels);
      const changed = [
        "fulcra.mcp",
        "fulcra.mcp.groups",
        ...Object.keys(this.mcpInjectLabels),
      ].some((key) => labels[key] !== liveAgent.labels[key]);
      const nextPolicy =
        this.paseoToolsEnabled && matchesPaseoInjectLabels(labels, this.mcpInjectLabels)
          ? sessionPaseoToolPolicy(this.resolvePaseoToolPolicy(liveAgent.provider), labels)
          : { enabled: false };
      const policyChanged =
        JSON.stringify(nextPolicy) !== JSON.stringify(this.paseoToolPolicies.get(agentId));
      if (changed && policyChanged && this.agents.get(agentId)?.session) {
        await this.refreshSessionPaseoSelection(this.requireSessionAgent(agentId), labels);
        return { record: this.registry ? await this.registry.get(agentId) : null, live: true };
      }
      liveAgent.labels = labels;
=======
      liveAgent.labels = applyRecordPatch(liveAgent.labels, patch);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      this.touchUpdatedAt(liveAgent);
      await this.persistSnapshot(liveAgent);
      this.emitState(liveAgent, { persist: false });
      const record = this.registry ? await this.registry.get(agentId) : null;
      return { record, live: true };
    }

    const nextRecord = await this.writeStoredMetadata(agentId, { labels: patch });
    return { record: nextRecord, live: false };
  }

  private async writeStoredMetadata(
    agentId: string,
    patch: AgentMetadataPatch,
  ): Promise<StoredAgentRecord> {
    const registry = this.requireRegistry();
    const record = await registry.get(agentId);
    if (!record) {
      throw new Error(`Agent not found: ${agentId}`);
    }
    this.assertInjectionLabelWrite(patch.labels);
    this.assertArchiveLeadLabelWrite(patch.labels, record.labels);

    const nextRecord = {
      ...record,
      ...(patch.title ? { title: patch.title } : {}),
<<<<<<< HEAD
      ...(patch.labels
        ? { labels: applyLabelPatch(record.labels, patch.labels, record.provider) }
        : {}),
=======
      ...(patch.labels ? { labels: applyRecordPatch(record.labels, patch.labels) } : {}),
      ...(patch.metadata ? { metadata: applyRecordPatch(record.metadata, patch.metadata) } : {}),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      updatedAt: this.nextStoredUpdatedAt(record),
    };
    sessionPaseoToolPolicy(undefined, nextRecord.labels);
    await registry.upsert(nextRecord);
    return nextRecord;
  }

  private runLabelMutation<T>(agentId: string, operation: () => Promise<T>): Promise<T> {
    const context: {
      relaunch?: { beforeClose(): void; finish(): Promise<void> };
      refreshed: boolean;
    } = { refreshed: false };
    return this.runLifecycleMutation(agentId, () =>
      this.labelRelaunch.run(context, operation),
    ).then(async (result) => {
      if (context.refreshed && context.relaunch) await context.relaunch.finish();
      return result;
    });
  }

  private withLabelRelaunch<T>(agentId: string, operation: () => Promise<T>): Promise<T> {
    return this.labelMutations.run(agentId, () => {
      const context = this.labelRelaunch.getStore();
      if (context) context.relaunch = this.captureReportRelaunch(agentId, false, true);
      return operation();
    });
  }

  /** Label selection changes use the quiet native resume contract, without replaying work. */
  private async refreshSessionPaseoSelection(
    existing: ActiveManagedAgent,
    labels: Record<string, string>,
  ): Promise<void> {
    const agentId = existing.id;
    const admission = this.readMcpRefreshAdmission(existing);
    const revision = this.liveMcpRefreshState(existing, admission).configRevision;
    const relaunch = this.labelRelaunch.getStore();
    if (
      !relaunch?.relaunch?.beforeClose &&
      this.reportRegistry &&
      (await this.reportRegistry.registrationOf(agentId)) !== "unregistered"
    )
      throw new Error("MCP preset change requires native ownership rebind");
    const check = () => {
      this.assertInjectionLabelWrite(labels);
      if (
        !this.supportsQuietMcpRefresh(existing) ||
        !this.readMcpRefreshAdmission(existing).allowed
      )
        throw new Error("MCP preset change requires a supported, owned session");
      if (
        existing.lifecycle !== "idle" ||
        this.hasInFlightRun(agentId) ||
        existing.activeTurnId !== null ||
        existing.pendingReplacement ||
        existing.pendingPermissions.size > 0 ||
        existing.inFlightPermissionResponses.size > 0 ||
        this.foregroundMutationTails.has(agentId) ||
        this.providerSubagents.list(agentId).some((child) => child.status === "running")
      )
        throw new Error("MCP preset change requires a quiet session");
      const current = this.liveMcpRefreshState(existing, this.readMcpRefreshAdmission(existing));
      if (this.agents.get(agentId) !== existing || current.configRevision !== revision)
        throw new Error("MCP preset changed before refresh");
    };
    check();
    const policy =
      this.paseoToolsEnabled && matchesPaseoInjectLabels(labels, this.mcpInjectLabels)
        ? sessionPaseoToolPolicy(this.resolvePaseoToolPolicy(existing.provider), labels)
        : { enabled: false };
    this.mcpRefreshes.add(agentId);
    try {
      await this.reloadQuietMcpSession(
        existing,
        existing.config,
        async () => {
          await this.drainSessionEvents(agentId);
          return () => {
            check();
            relaunch?.relaunch?.beforeClose();
          };
        },
        undefined,
        { labels, policy },
      );
      if (relaunch) relaunch.refreshed = true;
    } finally {
      this.mcpRefreshes.delete(agentId);
    }
  }

  private parentAdoptionTail: Promise<void> = Promise.resolve();

  async adoptAgentParent(input: ParentAdoptionInput, ownerIsCurrent: () => boolean): Promise<void> {
    const request = snapshotParentAdoption(input);
    const admitted = validateParentAdoption(request, this.agents, ownerIsCurrent);
    const childInstance = admitted.child.instanceId;
    const parentInstance = admitted.parent.instanceId;
    const childSession = admitted.child.session;
    const parentSession = admitted.parent.session;
    const validate = () => {
      const current = validateParentAdoption(request, this.agents, ownerIsCurrent);
      for (const agent of [current.child, current.parent]) {
        if (this.inFlightAgentCloses.has(agent.id) || this.mcpRefreshes.has(agent.id))
          throw new Error("Parent adoption lifecycle fence active");
      }
      if (
        current.child !== admitted.child ||
        current.parent !== admitted.parent ||
        current.child.instanceId !== childInstance ||
        current.parent.instanceId !== parentInstance ||
        current.child.session !== childSession ||
        current.parent.session !== parentSession
      )
        throw new Error("Native instance replaced before parent adoption");
    };
    validate();
    const payload = commandPayload("adopt-parent", {
      parentAgentId: request.parentAgentId,
      expectedParentAgentId: request.expectedParentAgentId,
      childNativeSessionId: request.childNativeSessionId,
      parentNativeSessionId: request.parentNativeSessionId,
    });
    const operation = this.parentAdoptionTail
      .catch(() => undefined)
      .then(() =>
        this.runLifecycleMutation(request.agentId, () =>
          this.trustedPlugins.parentAdoption(admitted.child, payload(), validate, async () => {
            await this.writeLabels(request.agentId, {
              [PARENT_AGENT_ID_LABEL]: request.parentAgentId,
            });
          }),
        ),
      );
    this.parentAdoptionTail = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  async detachAgent(agentId: string): Promise<{
    record: StoredAgentRecord;
    live: boolean;
    previousParentAgentId: string | null;
  }> {
    return this.runLifecycleMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () => this.detachAgentUnlocked(agentId),
        commandPayload("detach"),
      ),
    );
  }

  private async detachAgentUnlocked(agentId: string): Promise<{
    record: StoredAgentRecord;
    live: boolean;
    previousParentAgentId: string | null;
  }> {
    const registry = this.requireRegistry();
    const liveAgent = this.agents.get(agentId);
    if (liveAgent) {
      const previousParentAgentId = getParentAgentIdFromLabels(liveAgent.labels);
      const hasParentServer = Boolean(liveAgent.labels[PARENT_SERVER_ID_LABEL]);
      if (!previousParentAgentId && !hasParentServer) {
        await this.persistSnapshot(liveAgent);
        const record = await registry.get(agentId);
        if (!record) {
          throw new Error(`Agent not found in storage after detach: ${agentId}`);
        }
        return { record, live: true, previousParentAgentId: null };
      }

      const { record } = await this.writeLabels(agentId, detachedAgentLabelPatch(liveAgent.labels));
      if (!record) {
        throw new Error(`Agent not found in storage after detach: ${agentId}`);
      }
      await this.fireAgentDetached(agentId);
      return { record, live: true, previousParentAgentId };
    }

    const record = await registry.get(agentId);
    if (!record) {
      throw new Error(`Agent not found: ${agentId}`);
    }
    const previousParentAgentId = getParentAgentIdFromLabels(record.labels);
    const hasParentServer = Boolean(record.labels?.[PARENT_SERVER_ID_LABEL]);
    if (!previousParentAgentId && !hasParentServer) {
      return { record, live: false, previousParentAgentId: null };
    }

    const result = await this.writeLabels(agentId, detachedAgentLabelPatch(record.labels));
    if (!result.record) {
      throw new Error(`Agent not found in storage after detach: ${agentId}`);
    }
    await this.fireAgentDetached(agentId);
    return { record: result.record, live: false, previousParentAgentId };
  }

  private async fireAgentDetached(agentId: string): Promise<void> {
    if (!this.onAgentDetached) return;
    try {
      await this.onAgentDetached(agentId);
    } catch (error) {
      this.logger.warn({ err: error, agentId }, "onAgentDetached callback failed");
    }
  }

  notifyAgentState(agentId: string): void {
    const agent = this.agents.get(agentId);
    if (!agent || agent.internal) {
      return;
    }
    this.touchUpdatedAt(agent);
    this.emitState(agent);
  }

  async clearAgentAttention(agentId: string): Promise<void> {
    return this.runLifecycleMutation(agentId, () => this.clearAgentAttentionUnlocked(agentId));
  }

  private async clearAgentAttentionUnlocked(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (agent) {
      if (agent.attention.requiresAttention) {
        if ((await this.registry?.get(agentId))?.archivedAt) {
          return;
        }
        agent.attention = { requiresAttention: false };
        await this.persistSnapshot(agent);
        this.emitState(agent, { persist: false });
      }
      return;
    }

    const registry = this.requireRegistry();
    const record = await registry.get(agentId);
    if (!record || record.internal || record.archivedAt || record.requiresAttention !== true) {
      return;
    }
    const nextRecord: StoredAgentRecord = {
      ...record,
      updatedAt: this.nextStoredUpdatedAt(record),
      requiresAttention: false,
      attentionReason: null,
      attentionTimestamp: null,
    };
    await registry.upsert(nextRecord);
    this.dispatchStoredAgentState(nextRecord);
  }

  async markAgentUnread(agentId: string): Promise<void> {
    const liveAgent = this.agents.get(agentId);
    if (liveAgent) {
      const attentionReason = unreadAttentionReason(liveAgent.lifecycle);
      const hasPendingPermissions = liveAgent.pendingPermissions.size > 0;
      const canMarkUnread =
        attentionReason && !liveAgent.attention.requiresAttention && !hasPendingPermissions;
      if (!canMarkUnread) {
        throw new Error(`Agent is no longer settled and read: ${agentId}`);
      }
      liveAgent.attention = {
        requiresAttention: true,
        attentionReason,
        attentionTimestamp: new Date(),
      };
      await this.persistSnapshot(liveAgent);
      this.emitState(liveAgent, { persist: false });
      return;
    }

    const registry = this.requireRegistry();
    const record = await registry.get(agentId);
    const attentionReason = record?.lastStatus ? unreadAttentionReason(record.lastStatus) : null;
    const canMarkUnread =
      record && !record.internal && !record.archivedAt && !record.requiresAttention;
    if (!canMarkUnread || !attentionReason) {
      throw new Error(`Agent is no longer settled and read: ${agentId}`);
    }
    const updatedAt = this.nextStoredUpdatedAt(record);
    const nextRecord: StoredAgentRecord = {
      ...record,
      updatedAt,
      requiresAttention: true,
      attentionReason,
      attentionTimestamp: updatedAt,
    };
    await registry.upsert(nextRecord);
    this.dispatchStoredAgentState(nextRecord);
  }

  async archiveSnapshot(
    agentId: string,
    archivedAt: string,
<<<<<<< HEAD
    handle?: TrustedOperationHandle,
  ): Promise<StoredAgentRecord> {
    return this.withInput(
      agentId,
      "archive",
      undefined,
      async (operationHandle) => {
        return this.runLifecycleMutation(agentId, () =>
          this.archiveSnapshotUnlocked(agentId, archivedAt, operationHandle),
        );
      },
      commandPayload("archive", { archivedAt }),
      handle,
=======
    options?: { actorAgentId?: string },
  ): Promise<StoredAgentRecord> {
    return this.runLifecycleMutation(agentId, () =>
      this.archiveSnapshotUnlocked(agentId, archivedAt, options),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    );
  }

  private async archiveSnapshotUnlocked(
    agentId: string,
    archivedAt: string,
<<<<<<< HEAD
    operationHandle?: TrustedOperationHandle,
    admittedPlan?: CascadeArchivePlan,
=======
    options?: {
      actorAgentId?: string;
      preClosure?: {
        wasActive: boolean;
        hasQueuedMessageFrom: (subscriberAgentId: string) => boolean;
      };
    },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  ): Promise<StoredAgentRecord> {
    this.withInput(
      agentId,
      "archive",
      undefined,
      () => undefined,
      commandPayload("archive", { archivedAt }),
      operationHandle,
    );
    const registry = this.requireRegistry();
    const cascadePlan = admittedPlan ?? (await this.admitArchiveDescendants(agentId));
    // A stored-only archive can have waited behind a persisted resume. Reuse the
    // live archive transition so its newly acquired runtime is closed as well.
    if (this.agents.has(agentId)) {
<<<<<<< HEAD
      await this.archiveAgentUnlocked(agentId, archivedAt, cascadePlan);
=======
      await this.archiveAgentUnlocked(agentId, archivedAt, options);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      const archivedRecord = await registry.get(agentId);
      if (!archivedRecord) throw new Error(`Agent not found: ${agentId}`);
      return archivedRecord;
    }

    const record = await registry.get(agentId);
    if (!record) {
      throw new Error(`Agent not found: ${agentId}`);
    }
    const preClosure = options?.preClosure ?? this.capturePreClosureActiveState(agentId);

<<<<<<< HEAD
    this.trustedPlugins.input(
      record,
      "archive",
      undefined,
      () => undefined,
      commandPayload("archive", { archivedAt }),
      operationHandle,
    );
    const accepted = await this.beginAcceptedClose(agentId);
    const nextRecord = await this.persistArchivedRecord(record, { archivedAt });
=======
    // Archiving is the agent's latest change, as markRecordArchived records it for a loaded agent.
    const nextRecord = await this.persistArchivedRecord(record, {
      archivedAt,
      updatedAt: archivedAt,
    });
>>>>>>> refs/remotes/upstream/tags/v0.22.4

    await this.syncNativeArchiveState(record, "archive");

<<<<<<< HEAD
    this.discardRetainedAgentState(agentId);
    await this.finishAcceptedClose(accepted);
    if (!nextRecord.internal) this.dispatchStoredAgentState(nextRecord);

    await this.fireAgentArchived(agentId);
    await this.cascadeArchiveChildren(agentId, cascadePlan);
=======
    this.paseoToolPolicies.delete(agentId);
    this.detachPluginTools(agentId);
    this.mcpTokenRegistry.revoke(agentId);
    if (!nextRecord.internal) this.dispatchStoredAgentState(nextRecord);

    await this.fireAgentArchived(agentId, {
      actorAgentId: options?.actorAgentId,
      title: nextRecord.title,
      wasActive: preClosure.wasActive,
      hasQueuedMessageFrom: preClosure.hasQueuedMessageFrom,
    });
    await this.cascadeArchiveChildren(nextRecord);
>>>>>>> refs/remotes/upstream/tags/v0.22.4

    return nextRecord;
  }

  async unarchiveSnapshot(
    agentId: string,
    updates?: { workspaceId?: string; labels?: AgentLabelPatch },
    operationHandle?: TrustedOperationHandle,
  ): Promise<boolean> {
    this.assertInjectionLabelWrite(updates?.labels);
    return this.withStoredInput(
      agentId,
      "unarchive",
      undefined,
      async (admittedHandle) => {
        const captured = await this.requireRegistry().get(agentId);
        const execute = () =>
          this.runLifecycleMutation(agentId, async () => {
            const current = await this.requireRegistry().get(agentId);
            if (
              current?.persistence?.provider !== captured?.persistence?.provider ||
              current?.persistence?.sessionId !== captured?.persistence?.sessionId
            )
              throw new Error("Restore refused: provider session changed.");
            return this.withStoredInput(
              agentId,
              "unarchive",
              undefined,
              () => this.unarchiveSnapshotUnlocked(agentId, updates),
              commandPayload("unarchive", updates),
              admittedHandle,
            );
          });
        const restore = () =>
          captured?.persistence
            ? this.withPersistenceRestore(captured.persistence, execute)
            : execute();
        // FU-679: a worktree removal of the agent's cwd waits for the unarchive, or runs first.
        return captured?.cwd ? withWorktreeUse(captured.cwd, restore) : restore();
      },
      commandPayload("unarchive", updates),
      operationHandle,
    );
  }

  private async unarchiveSnapshotUnlocked(
    agentId: string,
    updates?: { workspaceId?: string; labels?: AgentLabelPatch },
  ): Promise<boolean> {
    const registry = this.requireRegistry();
    const record = await registry.get(agentId);
    if (!record || !record.archivedAt) {
      return false;
    }

    this.assertArchiveLeadLabelWrite(updates?.labels, record.labels);
    const restoredLabels = updates?.labels
      ? applyLabelPatch(record.labels, updates.labels, record.provider)
      : record.labels;
    sessionPaseoToolPolicy(undefined, restoredLabels);
    await this.assertRestoreSafe(agentId);

    if (record.persistence) {
      const matches = await registry.listByProviderSession(
        record.persistence.provider,
        record.persistence.sessionId,
      );
      if (matches.some((other) => other.id !== agentId && !other.archivedAt))
        throw new Error(
          "Restore refused: another live record owns this provider session. Archive the duplicate record first.",
        );
    }

    // Close and native restore share the lifecycle lane with persisted resume.
    // No new history or interactive runtime can acquire the writer between them.
<<<<<<< HEAD
    if (this.agents.has(agentId)) await this.closeAgentRuntime(agentId);
    await nativeDispatch(() =>
      this.syncNativeArchiveState(record.provider, record.persistence, "restore"),
    );

    this.assertInjectionLabelWrite(updates?.labels);
    const restored: StoredAgentRecord = {
      ...record,
      ...(updates?.workspaceId ? { workspaceId: updates.workspaceId } : {}),
      ...(updates?.labels ? { labels: restoredLabels } : {}),
      archivedAt: null,
      updatedAt: this.nextStoredUpdatedAt(record),
    };
    await registry.upsert(restored);
    if (!restored.internal) this.dispatchStoredAgentState(restored);
=======
    // Defer state emission across the close so closing an archived history runtime
    // does not broadcast a spurious archived removal before the unarchived snapshot lands.
    const closedAgent = this.agents.has(agentId)
      ? await this.closeAgentRuntime(agentId, undefined, { emitState: false })
      : null;

    let nextRecord: StoredAgentRecord;
    try {
      await this.syncNativeArchiveState(record, "restore");

      nextRecord = {
        ...record,
        ...(updates?.workspaceId ? { workspaceId: updates.workspaceId } : {}),
        ...(updates?.labels ? { labels: applyRecordPatch(record.labels, updates.labels) } : {}),
        archivedAt: null,
        updatedAt: new Date().toISOString(),
      };
      await registry.upsert(nextRecord);
    } catch (error) {
      if (closedAgent) {
        this.emitState(closedAgent, { persist: false });
      }
      throw error;
    }

    if (this.getAgent(agentId)) {
      this.notifyAgentState(agentId);
    } else if (!nextRecord.internal) {
      // Same publication archiveSnapshot makes, so a stored-only agent reappears for every client.
      this.dispatchStoredAgentState(nextRecord);
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    return true;
  }

  async withUnarchivedSnapshot<T>(agentId: string, load: () => Promise<T>): Promise<T> {
    const captured = await this.requireRegistry().get(agentId);
    const restore = async () => {
      const original = await this.requireRegistry().get(agentId);
      const changed = await this.unarchiveSnapshot(agentId);
      if (changed) this.notifyAgentState(agentId);
      try {
        return await load();
      } catch (error) {
        if (changed && original?.archivedAt) {
          await this.runLifecycleMutation(agentId, async () => {
            const current = await this.requireRegistry().get(agentId);
            if (
              !current ||
              current.archivedAt ||
              current.persistence?.provider !== original.persistence?.provider ||
              current.persistence?.sessionId !== original.persistence?.sessionId
            )
              return;
            // Restore this operation's old archive fence. A new archive admission
            // could refuse the rollback of a protected lead after its load failed.
            const archived = await this.persistArchivedRecord(current, {
              archivedAt: original.archivedAt!,
            });
            if (this.agents.has(agentId)) await this.closeAgentRuntime(agentId);
            await this.syncNativeArchiveState(current.provider, current.persistence, "archive");
            this.discardRetainedAgentState(agentId);
            if (!archived.internal) this.dispatchStoredAgentState(archived);
          });
        }
        throw error;
      }
    };
    return captured?.persistence
      ? this.withPersistenceRestore(captured.persistence, restore)
      : restore();
  }

  async unarchiveSnapshotByHandle(handle: AgentPersistenceHandle): Promise<void> {
    const registry = this.requireRegistry();
    // Restoring an archived provider session is an explicit recovery operation.
    const records = await registry.listAll();
    const matched = records.find(
      (record) =>
        record.persistence?.provider === handle.provider &&
        record.persistence?.sessionId === handle.sessionId,
    );
    if (!matched) {
      return;
    }

    await this.unarchiveSnapshot(matched.id);
  }

<<<<<<< HEAD
  /** Host-generated status only. No wire route, caller-selected label or input authority. */
  async updateLimitResumeMarker(
    agentId: string,
    resumeAtIso: string | null,
    reason: "network" | "usage" | "interrupted" = "usage",
  ): Promise<void> {
    if (resumeAtIso !== null && !Number.isFinite(Date.parse(resumeAtIso)))
      throw new Error("Invalid limit resume status time");
    await this.runLifecycleMutation(agentId, () =>
      this.writeLabels(agentId, {
        "fulcra.limit-resume-at": resumeAtIso ?? "",
        "fulcra.resume-reason": resumeAtIso ? reason : "",
      }).then(() => undefined),
    );
  }

  /** Synchronous stop fingerprint. Unknown/credential-bearing configuration is refusal, not authority. */
  getLimitResumeBinding(agentId: string): string | null {
    const agent = this.agents.get(agentId);
    if (
      !agent?.session ||
      !agent.config.model ||
      !agent.config.modeId ||
      this.lifecycleMutationTails.has(agentId) ||
      agent.pendingReplacement
    )
      return null;
    try {
      const account = agent.session.limitResumeAccountBinding?.();
      if (typeof account !== "string" || !account) return null;
      const sessionId = agent.persistence?.sessionId ?? agent.session.id;
      if (!sessionId) return null;
      return fingerprintLimitResumeBinding(agent.config, {
        provider: agent.provider,
        cwd: agent.cwd,
        sessionId,
        account,
        appendSystemPrompt: this.appendSystemPrompt,
        lastUserMessageAt: agent.lastUserMessageAt?.toISOString() ?? null,
      });
    } catch {
      return null;
    }
  }

  /** Trusted input authorities must each disown the session; unknown ownership refuses fallback. */
  canRunUnscopedLimitResume(agentId: string): boolean {
    const agent = this.agents.get(agentId);
    if (!agent || agent.internal || agent.owner || !["codex", "claude"].includes(agent.provider))
      return false;
    try {
      return this.trustedPlugins.mayResumeUnscoped(agentId);
    } catch {
      return false;
    }
=======
  /**
   * Replaces the prompt and tool policy kept for a closed agent, so its next open starts from them.
   * A reload that fails after closing the old session leaves the agent closed with the config it had
   * before the reload. A live agent is left alone: its config is the one its session runs with.
   */
  async rewriteClosedAgentConfig(options: {
    agentId: string;
    config: Pick<AgentSessionConfig, "systemPrompt" | "toolPolicy">;
  }): Promise<void> {
    const { agentId, config } = options;
    await this.runLifecycleMutation(agentId, async () => {
      if (this.agents.has(agentId)) return;
      const registry = this.requireRegistry();
      const record = await registry.get(agentId);
      if (!record) return;
      const { systemPrompt: _systemPrompt, toolPolicy: _toolPolicy, ...rest } = record.config ?? {};
      await registry.upsert({
        ...record,
        config: {
          ...rest,
          ...(config.systemPrompt ? { systemPrompt: config.systemPrompt } : {}),
          ...(config.toolPolicy ? { toolPolicy: structuredClone(config.toolPolicy) } : {}),
        },
      });
    });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  async updateAgentMetadata(
    agentId: string,
    updates: {
      title?: string;
      labels?: Record<string, string>;
    },
  ): Promise<void> {
    this.assertInjectionLabelWrite(updates.labels);
    if (updates.labels && Object.hasOwn(updates.labels, PARENT_AGENT_ID_LABEL))
      throw new Error("Use native owner parent adoption to change parent metadata");
    return this.runLabelMutation(agentId, () =>
      this.withStoredInput(
        agentId,
        "configure",
        undefined,
        () =>
          this.withLabelRelaunch(agentId, () => this.updateAgentMetadataUnlocked(agentId, updates)),
        commandPayload("set-metadata", { metadata: updates }),
      ),
    );
  }

  private async updateAgentMetadataUnlocked(
    agentId: string,
    updates: {
      title?: string;
      labels?: Record<string, string>;
    },
  ): Promise<void> {
    this.assertInjectionLabelWrite(updates.labels);
    const existing = this.getAgent(agentId) ?? (await this.registry?.get(agentId));
    if (existing?.labels?.["fulcra.dispatch-id"] && updates.labels) {
      for (const key of [
        "fulcra.item",
        "fulcra.item-generation",
        "fulcra.dispatch-id",
        "fulcra.project",
      ])
        if (Object.hasOwn(updates.labels, key) && updates.labels[key] !== existing.labels[key])
          throw new Error(
            "A dispatched session keeps its approved item identity; start a new item in a new session",
          );
    }
    const liveAgent = this.getAgent(agentId);
    if (liveAgent) {
      this.assertArchiveLeadLabelWrite(updates.labels, liveAgent.labels);
      if (updates.title) {
        await this.setTitle(agentId, updates.title);
      }
      if (updates.labels) {
        await this.writeLabels(agentId, updates.labels);
      }
      return;
    }

    const record = await this.writeStoredMetadata(agentId, updates);
    if (!record.internal) this.dispatchStoredAgentState(record);
  }

  private async runLifecycleMutation<T>(agentId: string, mutation: () => Promise<T>): Promise<T> {
    return this.enqueueLifecycleMutation(agentId, mutation).result;
  }

  private enqueueLifecycleMutation<T>(
    agentId: string,
    mutation: () => Promise<T>,
  ): { result: Promise<T>; tail: LifecycleMutationTail } {
    // Parent cascade classifies a child inside the same lane used by open-tab
    // label writes, so a received ownership update cannot be overtaken.
<<<<<<< HEAD
    const previous = this.lifecycleMutationTails.get(agentId) ?? Promise.resolve();
    const result = previous.catch(() => undefined).then(() => withCleanupAdmission(mutation));
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
=======
    const previous = this.lifecycleMutationTails.get(agentId)?.settled ?? Promise.resolve();
    const result = previous.then(mutation);
    const tail: LifecycleMutationTail = {
      settled: result.then(
        () => undefined,
        () => undefined,
      ),
    };
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.lifecycleMutationTails.set(agentId, tail);
    void tail.settled.finally(() => {
      if (this.lifecycleMutationTails.get(agentId) === tail) {
        this.lifecycleMutationTails.delete(agentId);
      }
    });
    return { result, tail };
  }

  async runAgent(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
  ): Promise<AgentRunResult> {
    try {
      return await this.runAgentOnce(agentId, prompt, options);
    } catch (error) {
      if (!isStaleProviderSessionError(error)) {
        throw error;
      }
      this.logger.info(
        { agentId, err: error },
        "Provider session went stale during runAgent; reopening from persistence",
      );
      await this.reloadAgentSession(agentId);
      return await this.runAgentOnce(agentId, prompt, options);
    }
  }

  private async runAgentOnce(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
  ): Promise<AgentRunResult> {
    const events = this.streamAgent(agentId, prompt, options);
    const timeline: AgentTimelineItem[] = [];
    let finalText = "";
    let usage: AgentUsage | undefined;
    let canceled = false;

    for await (const event of events) {
      if (event.type === "timeline") {
        timeline.push(event.item);
      } else if (event.type === "turn_completed") {
        usage = event.usage;
      } else if (event.type === "turn_failed") {
        throw new Error(this.formatTurnFailedMessage(event));
      } else if (event.type === "turn_canceled") {
        canceled = true;
      }
    }

    finalText = this.getLastAssistantMessageFromTimeline(timeline) ?? "";

    const agent = this.requireAgent(agentId);
    const sessionId = agent.persistence?.sessionId;
    if (!sessionId) {
      throw new Error(`Agent ${agentId} has no persistence.sessionId after run completed`);
    }
    return {
      sessionId,
      finalText,
      usage,
      timeline,
      canceled,
    };
  }

  /**
   * Try to run a prompt out-of-band — i.e. without allocating a foreground turn
   * and without canceling any active turn. Returns true when the session
   * accepted the prompt as a side-effect command (e.g. /goal pause). Events
   * emitted by the handler flow through dispatchStream so they persist and
   * broadcast like normal timeline events.
   */
  async tryRunOutOfBand(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
    onAccepted?: () => boolean | void | Promise<boolean | void>,
  ): Promise<boolean> {
<<<<<<< HEAD
    // Upstream: a runtime the idle collector is closing loads again first.
    if (this.collectingRuntimes.has(agentId)) {
      await this.waitForAgentClose(agentId);
      await ensureAgentLoaded(agentId, {
        agentManager: this,
        agentStorage: this.requireRegistry(),
        logger: this.logger,
      });
    }
    return this.withInput(
      agentId,
      "prompt",
      options?.clientMessageId,
      (handle) => {
        if (handle) {
          prompt = this.trustedPlugins.dispatchPrompt(handle);
          options = snapshotRunOptions({
            ...options,
            [TRUSTED_OPERATION]: handle,
          });
        }
        // #10611: an archived or unloaded recipient is not probed. Declining lets normal dispatch
        // restore the agent and deliver the prompt.
        const loaded = this.agents.get(agentId);
        if (!loaded?.session || loaded.archivedAt) {
          return false;
        }
        const agent = this.requireSessionAgent(agentId);
        // Providers parse slash commands from the raw text, so a command another agent sent
        // must reach them without its sender envelope.
        const agentMessage = typeof prompt === "string" ? parseAgentMessage(prompt) : null;
        const handler = agent.session.tryHandleOutOfBand?.(
          agentMessage?.source ? agentMessage.text : prompt,
        );
        if (!handler) {
          return false;
        }
        let emitted = Promise.resolve();
        const dispatch = (event: AgentStreamEvent): void => {
          emitted = emitted.then(async () => {
            if (event.type === "timeline") {
              this.touchUpdatedAt(agent);
              const row = await this.recordTimeline(agent.id, event.item);
              this.dispatchStream(agent.id, event, {
                seq: row.seq,
                epoch: this.timelineStore.getEpoch(agent.id),
                timestamp: row.timestamp,
              });
            } else {
              await this.drainTimelineWrites(agent.id);
              this.assertTimelineHealthy(agent.id);
              this.dispatchStream(agent.id, event, { timestamp: new Date().toISOString() });
            }
            return undefined;
          });
          void emitted.catch(() => undefined);
        };
        const task = (async () => {
          try {
            if (options?.clientMessageId) {
              await this.recordSubmittedPrompt(agent, prompt, options.clientMessageId, "accepted");
              this.emitState(agent);
            }
            try {
              await handler.run({ emit: dispatch });
            } catch (error) {
              const text = error instanceof Error ? error.message : "Out-of-band command failed";
              dispatch({
                type: "timeline",
                provider: agent.provider,
                item: { type: "assistant_message", text: `[Error] ${text}` },
              });
            }
            await emitted;
          } catch (error) {
            this.logger.error({ err: error, agentId }, "Failed to persist out-of-band command");
          }
        })();
        this.trackBackgroundTask(task);
        return true;
      },
      promptPayload(prompt, options),
      options?.[TRUSTED_OPERATION],
    );
=======
    const agent = await this.findOutOfBandRecipient(agentId);
    if (!agent) return false;
    // Providers parse slash commands from the raw text, so a command another agent sent
    // must reach them without its sender envelope.
    const agentMessage = typeof prompt === "string" ? parseAgentMessage(prompt) : null;
    const handler = agent.session.tryHandleOutOfBand?.(
      agentMessage?.source ? agentMessage.text : prompt,
    );
    if (!handler) {
      return false;
    }
    if (onAccepted) {
      const admitted = await onAccepted();
      if (admitted === false) {
        return false;
      }
    }
    this.touchUpdatedAt(agent);
    if (options?.clientMessageId) {
      await this.recordSubmittedPrompt(agent, prompt, options.clientMessageId, "accepted", {
        uploadedImages: options.uploadedImages,
        uploadedImagesByMessageId: options.uploadedImagesByMessageId,
      });
      this.emitState(agent);
    }
    const scope: TimelineScope = { agentId: agent.id };
    const dispatch = (event: AgentStreamEvent): void => {
      // Persist timeline items so they show up in fetchAgentTimeline; broadcast
      // for live subscribers. Other event types are broadcast only, after the
      // timeline items emitted before them.
      if (event.type === "timeline") {
        this.touchUpdatedAt(agent);
        const write = this.timeline
          .ingest(
            scope,
            { item: event.item, provider: event.provider },
            { publish: (commit) => this.publishTimelineEvent(agent.id, event, commit) },
          )
          .then((result) => this.reportUnpublished(agent.id, result));
        this.trackTimelineWrite(agent.id, write);
        return;
      }
      const timestamp = new Date().toISOString();
      const publish = (async () => {
        await this.timeline.settled(scope);
        this.dispatchStream(agent.id, event, { timestamp });
      })();
      this.trackTimelineWrite(agent.id, publish);
    };
    void this.runForegroundMutation(agentId, async () => {
      try {
        await handler.run({ emit: dispatch });
      } catch (error) {
        const text = error instanceof Error ? error.message : "Out-of-band command failed";
        dispatch({
          type: "timeline",
          provider: agent.provider,
          item: { type: "assistant_message", text: `[Error] ${text}` },
        });
      }
    });
    return true;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private async findOutOfBandRecipient(agentId: string): Promise<ActiveManagedAgent | null> {
    const live = this.agents.get(agentId);
    const collecting = this.collectingRuntimes.has(agentId);
    if (live?.session && !collecting && !this.historySessions.has(live.session)) {
      return live;
    }
    if (collecting || !live) {
      await this.waitForAgentClose(agentId);
      const storage = this.requireRegistry();
      // Normal dispatch owns unarchiving. Decline without loading archived history.
      if ((await storage.get(agentId))?.archivedAt) return null;
      await ensureAgentLoaded(agentId, {
        agentManager: this,
        agentStorage: storage,
        logger: this.logger,
      });
    }
    return this.runLifecycleMutation(agentId, async () => {
      const record = await this.registry?.get(agentId);
      // Restore closes any history session. Normal dispatch can reopen the stored agent.
      if (record && (record.archivedAt || !this.agents.get(agentId)?.session)) return null;
      return this.upgradeHistorySessionUnlocked(this.requireSessionAgent(agentId));
    });
  }

  async appendTimelineItem(
    agentId: string,
    item: AgentTimelineItem,
  ): Promise<{ seq: number; epoch: string; retirementCount: number }> {
    const id = validateAgentId(agentId, "appendTimelineItem");
    return this.runLifecycleMutation(id, () => this.appendTimelineItemUnlocked(id, item));
  }

  private async appendTimelineItemUnlocked(agentId: string, item: AgentTimelineItem) {
    const agent = this.agents.get(agentId);
    const stored = !agent && item.type === "plugin" ? await this.registry?.get(agentId) : null;
    const provider = agent?.provider ?? stored?.provider;
    if (!provider || stored?.archivedAt || stored?.internal) {
      throw new Error(`Unknown agent '${agentId}'`);
    }
    item = limitAgentTimelineItemContent(item);
<<<<<<< HEAD
    this.touchUpdatedAt(agent);
    const row = await this.recordTimeline(agentId, item);
    this.dispatchStream(
      agentId,
      {
        type: "timeline",
        item,
        provider: agent.provider,
      },
      {
        seq: row.seq,
        epoch: this.timelineStore.getEpoch(agentId),
        timestamp: row.timestamp,
      },
=======
    if (agent) this.touchUpdatedAt(agent);
    const event: AgentStreamEvent = { type: "timeline", item, provider };
    const result = await this.timeline.ingest(
      { agentId },
      { item, provider },
      { publish: (commit) => this.publishTimelineEvent(agentId, event, commit) },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    );
    if (result.kind === "dropped") {
      throw new Error("Timeline item belongs to a rewound turn");
    }
    this.reportUnpublished(agentId, result);
    if (agent) {
      await this.persistSnapshot(agent);
    } else if (stored) {
      const updated = await this.writeStoredMetadata(agentId, {});
      this.dispatchStoredAgentState(updated);
    }
    return { seq: result.row.seq, epoch: result.epoch, retirementCount: result.retirementCount };
  }

  async emitLiveTimelineItem(agentId: string, item: AgentTimelineItem): Promise<void> {
    const agent = this.requireAgent(agentId);
    this.touchUpdatedAt(agent);
    this.dispatchStream(agentId, {
      type: "timeline",
      item,
      provider: agent.provider,
    });
  }

<<<<<<< HEAD
  async refreshSessionCost(id: string) {
    const live = this.agents.get(id);
    const target = live ?? this.registry?.getCached(id);
    if (!target) return undefined;
    const beforeRecords = target.costRecords;
    if (!this.pluginLifecycle) return sessionCost(beforeRecords);
    const result = await this.pluginLifecycle.before("agent.cost_read.before", {
      agentId: id,
      provider: target.provider,
      runtimeSessionId: target.persistence?.sessionId ?? null,
      records: beforeRecords,
    });
    // FU-772: billing holds every turn, but folded turns are in a rollup. Never import them again.
    const records = result.records && dropFoldedReplays(beforeRecords, result.records);
    if (!live) return sessionCost(records);
    const current = this.agents.get(id);
    if (current !== live || live.costRecords !== beforeRecords)
      return sessionCost(current?.costRecords);
    // Normal snapshot writes retain imported billing facts.
    live.costRecords = records;
    return sessionCost(records);
  }

  private sessionCostAccount(agent: ActiveManagedAgent): string | null {
    const binding = agent.session.limitResumeAccountBinding?.();
    if (binding?.startsWith("pool:")) return binding.slice(5);
    return agent.session.usageCredential?.()?.accountId ?? null;
  }

  /**
   * FU-595: commit rows, then write one checkpoint: owner snapshots first, then one outbox write.
   * A crash before the outbox write replays committed rows; the billing hook skips a known cost ID.
   * A failed row stops only the later rows of its own session. Returns the sessions with a failed row.
   */
  private async recoverPendingCosts(
    entries: readonly PendingSessionCost[],
    warnings: ReadonlyMap<string, number>,
    skip?: (entry: PendingSessionCost) => boolean,
  ): Promise<Set<string>> {
    const failed = new Set<string>();
    if (entries.length === 0) return failed;
    if (!this.pluginLifecycle) throw new Error("Cost billing is unavailable");
    const done: PendingSessionCost[] = [];
    for (const entry of entries) {
      if (failed.has(entry.agentId)) continue;
      // A row in a stale list may already be recovered.
      if (!(await this.costOutbox.has(entry)) || skip?.(entry)) continue;
      try {
        const committed = await this.pluginLifecycle.before("agent.cost_commit.before", entry);
        if (committed.costCommitted !== true) throw new Error("API cost billing is unavailable");
        done.push(entry);
      } catch (error) {
        failed.add(entry.agentId);
        this.logger.warn(
          { agentId: entry.agentId, turnId: entry.turnId, err: error },
          "Pending cost commit failed; retained for recovery",
        );
      }
    }
    await this.checkpointRecoveredCosts(done, failed, warnings);
    return failed;
  }

  /** True while a cost of this session may still be unbilled, so its warning must stay. */
  private costWarningPending(
    agentId: string,
    failed: ReadonlySet<string>,
    unrecovered: ReadonlySet<string>,
    warnings: ReadonlyMap<string, number>,
  ): boolean {
    return (
      failed.has(agentId) ||
      unrecovered.has(agentId) ||
      this.costResultsInFlight.has(agentId) ||
      // FU-596: a warning set after the row list was built marks a turn this list does not hold.
      (this.costWarningCounts.get(agentId) ?? 0) !== (warnings.get(agentId) ?? 0)
    );
  }

  /** Owner snapshots first, then one outbox write. Rows leave the outbox only after both commits. */
  private async checkpointRecoveredCosts(
    done: readonly PendingSessionCost[],
    failed: ReadonlySet<string>,
    warnings: ReadonlyMap<string, number>,
  ): Promise<void> {
    if (done.length === 0) return;
    const doneKeys = new Set(done.map(pendingCostKey));
    // The warning is the only record of a cost whose outbox and billing writes both failed.
    const unrecovered = new Set(
      (await this.costOutbox.pending())
        .filter((entry) => !doneKeys.has(pendingCostKey(entry)))
        .map((entry) => entry.agentId),
    );
    const byAgent = new Map<string, PendingSessionCost[]>();
    for (const entry of done)
      byAgent.set(entry.agentId, [...(byAgent.get(entry.agentId) ?? []), entry]);
    for (const [agentId, rows] of byAgent) {
      const live = this.agents.get(agentId);
      const stored = this.registry?.getCached(agentId);
      const records = structuredClone(
        live?.costRecords ?? stored?.costRecords ?? { cursors: {}, turns: {} },
      );
      for (const entry of rows) {
        // FU-772: a recovered row of a folded turn is in a rollup already.
        if (!isFoldedTurn(records, entry.turnId, entry.at))
          records.turns[entry.turnId] ??= {
            accountId: entry.accountId,
            amountUsd: entry.costUsd,
            at: entry.at,
          };
        if (entry.revision >= (records.revision ?? 0)) {
          records.cursors = { ...records.cursors, ...entry.cursors };
          records.revision = entry.revision;
        }
      }
      if (!this.costWarningPending(agentId, failed, unrecovered, warnings))
        delete records.billingWarning;
      if (live) {
        live.costRecords = records;
        await this.persistSnapshot(live);
      } else if (stored) await this.registry!.upsert({ ...stored, costRecords: records });
    }
    await this.costOutbox.removeMany(done);
  }

  /** Outbox rows of one account, or of one session on that account. */
  private async pendingApiCosts(accountId: string, agentId?: string) {
    const entries = await this.costOutbox.pending();
    const seen = new Set(entries.map(pendingCostKey));
    const records = new Map(
      this.registry?.listCached().map((row) => [row.id, row.costRecords]) ?? [],
    );
    for (const live of this.agents.values()) records.set(live.id, live.costRecords);
    const missing: PendingSessionCost[] = [];
    for (const [id, cost] of records) {
      if (!cost?.billingWarning || (agentId !== undefined && id !== agentId)) continue;
      for (const [turnId, row] of Object.entries(cost.turns)) {
        const key = pendingCostKey({ agentId: id, turnId });
        if (turnId.startsWith(ROLLUP_PREFIX) || row.accountId !== accountId || seen.has(key))
          continue;
        missing.push({
          agentId: id,
          provider: "claude",
          accountId,
          turnId,
          costUsd: row.amountUsd,
          at: row.at,
          cursors: cost.cursors,
          revision: cost.revision ?? Object.keys(cost.turns).length,
        });
        seen.add(key);
      }
    }
    await this.costOutbox.putMany(missing);
    entries.push(...missing);
    return entries.filter(
      (entry) =>
        entry.accountId === accountId && (agentId === undefined || entry.agentId === agentId),
    );
  }

  /**
   * A turn start recovers its own rows itself; concurrent starts of one session share the run.
   * It never waits for a background batch: a row that a background run already committed is
   * committed again, and the billing hook skips the known cost ID.
   */
  private recoverOwnCosts(agentId: string, accountId: string): Promise<void> {
    const running = this.ownCostRecoveries.get(agentId);
    if (running) return running;
    const run = (async () => {
      try {
        const warnings = new Map(this.costWarningCounts);
        const entries = await this.pendingApiCosts(accountId, agentId);
        for (let start = 0; start < entries.length; start += COST_RECOVERY_BATCH) {
          const failed = await this.recoverPendingCosts(
            entries.slice(start, start + COST_RECOVERY_BATCH),
            warnings,
          );
          if (failed.size > 0) throw new Error("Cost recovery remains pending");
        }
      } finally {
        this.ownCostRecoveries.delete(agentId);
      }
    })();
    this.ownCostRecoveries.set(agentId, run);
    return run;
  }

  /** One background run per account. Concurrent callers share it. */
  private drainAccountCosts(accountId: string): Promise<void> {
    const running = this.costRecoveryDrains.get(accountId);
    if (running) return running;
    const drain = (async () => {
      try {
        const warnings = new Map(this.costWarningCounts);
        const entries = await this.pendingApiCosts(accountId);
        const failed = new Set<string>();
        // A session with a turn start in progress recovers its own rows.
        const skip = (entry: PendingSessionCost) =>
          failed.has(entry.agentId) || this.ownCostRecoveries.has(entry.agentId);
        for (let start = 0; start < entries.length; start += COST_RECOVERY_BATCH) {
          const batch = entries.slice(start, start + COST_RECOVERY_BATCH);
          for (const agentId of await this.recoverPendingCosts(batch, warnings, skip))
            failed.add(agentId);
        }
      } catch (error) {
        this.logger.warn({ accountId, err: error }, "Account cost recovery remains pending");
      } finally {
        this.costRecoveryDrains.delete(accountId);
      }
    })();
    this.costRecoveryDrains.set(accountId, drain);
    this.trackBackgroundTask(drain);
    return drain;
  }

  /**
   * FU-595: a turn waits only for rows of its own session. Rows of other sessions on the account
   * drain in the background, so old costs of one session cannot hold every chat on the account.
   */
  private async recoverCostAccounting(agent: ActiveManagedAgent): Promise<void> {
    try {
      const accountId = this.sessionCostAccount(agent);
      if (accountId && this.pluginLifecycle) {
        const own = this.recoverOwnCosts(agent.id, accountId);
        void this.drainAccountCosts(accountId);
        await own;
      }
      await this.refreshSessionCost(agent.id);
    } catch {
      this.setCostWarning(agent, "Cost reporting is incomplete. Recovery will retry.");
      this.logger.warn({ agentId: agent.id }, "Cost accounting recovery remains pending");
=======
  private async maybeAttachEmptySegmentHandoff(
    agent: ActiveManagedAgent,
    prompt: AgentPromptInput,
  ): Promise<AgentPromptInput> {
    if (promptHasChatHistoryAttachment(prompt)) return prompt;
    const scope: TimelineScope = { agentId: agent.id };
    const head = await this.timeline.describe(scope);
    if (!head || head.activeSegmentStartSeq <= 0) return prompt;
    const { rows: promptRows } = await this.timeline.readPrompts(scope);
    const hasAcceptedSegmentPrompt = promptRows.some(
      (row) =>
        row.seqStart > head.activeSegmentStartSeq &&
        (!row.rejected || row.providerMessageId !== undefined),
    );
    if (hasAcceptedSegmentPrompt) return prompt;

    const beforePage = await this.timeline.fetch(scope, {
      direction: "before",
      cursor: { epoch: head.epoch, seq: head.activeSegmentStartSeq },
      limit: HANDOFF_TAIL_LIMIT,
      wholeTurns: true,
    });
    const markerPage = await this.timeline.fetch(scope, {
      direction: "before",
      cursor: { epoch: head.epoch, seq: head.activeSegmentStartSeq + 1 },
      limit: 1,
    });
    const markerRow = markerPage.rows.find((r) => r.seqStart === head.activeSegmentStartSeq);
    const fromProvider =
      markerRow?.item.type === "provider_switch" ? markerRow.item.fromProvider : agent.provider;
    const stored = this.registry ? await this.registry.get(agent.id) : null;
    const handoff = buildProviderSwitchHandoff({
      rows: beforePage.rows,
      hasOlder: beforePage.hasOlder,
      fromProvider,
      toProvider: agent.provider,
      agentTitle: stored?.title ?? agent.config.title ?? null,
      cwd: agent.cwd,
    });
    return prependHandoffAttachment(prompt, handoff.attachment);
  }

  private trackPendingSubmittedPrompt(
    options: AgentRunOptions | undefined,
    effectivePrompt: AgentPromptInput,
  ): void {
    if (!options?.clientMessageId) return;
    this.pendingSubmittedPrompts.set(options.clientMessageId, {
      displayText: submittedPromptText(effectivePrompt),
      providerPromptText: renderProviderPromptText(effectivePrompt),
    });
  }

  private clearPendingSubmittedPrompt(options: AgentRunOptions | undefined): void {
    if (options?.clientMessageId) {
      this.pendingSubmittedPrompts.delete(options.clientMessageId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  private async startPendingForegroundTurn(params: {
    agent: ActiveManagedAgent;
    agentId: string;
    pendingRun: PendingForegroundRun;
    prompt: AgentPromptInput;
<<<<<<< HEAD
    options?: AgentRunOptions;
  }): Promise<string> {
    const { agent, agentId, pendingRun, prompt, options } = params;
    // FULCRA(FU-657): set when the provider call begins; decides if a rejected prompt row is kept.
    let providerInvoked = false;
    try {
      const previousAdmission = options?.[CODEX_TURN_ADMISSION];
      const handle = options?.[TRUSTED_OPERATION];
      const instanceId = agent.instanceId;
      if (!instanceId) throw new Error("Live instance identity unavailable");
      const validate = () => {
        if (
          this.agents.get(agentId) !== agent ||
          agent.instanceId !== instanceId ||
          pendingRun.settled
        )
          throw new Error("Codex live instance or pending turn changed");
        if (handle) this.trustedPlugins.resumeOperation(handle, () => undefined);
        if (options?.[NATIVE_QUEUED_FINAL]) {
          if (agent.pendingPermissions.size > 0)
            throw new Error("Native queued permission boundary changed");
          validateNativeQueuedDispatch(options[NATIVE_QUEUED_FINAL]);
        }
      };
      const legacyAdmission = (quota: AgentQuotaSnapshot): true => {
        validate();
        if (handle) this.reportObservedQuotaLimit(agent, quota, handle.operation.operationId);
        if (typeof previousAdmission === "function" && previousAdmission(quota) !== true)
          throw new Error("Codex turn denied");
        return this.trustedPlugins.codexTurn(agent, quota);
      };
      let turnOptions = options;
      if (this.trustedPlugins.hasCodexTurnHooks()) {
        let admission: NonNullable<AgentRunOptions[typeof CODEX_TURN_ADMISSION]>;
        if (!this.trustedPlugins.hasV11CodexTurnHooks() && typeof previousAdmission !== "object") {
          admission = legacyAdmission;
        } else if (handle) {
          admission = {
            operation: handle.operation,
            instanceId,
            validate,
            check: (
              turn: import("@getpaseo/plugin/server").TrustedCodexTurnV11,
              quota: AgentQuotaSnapshot,
            ): true => {
              validate();
              this.reportObservedQuotaLimit(agent, quota, turn.operation.operationId);
              if (previousAdmission) {
                if (typeof previousAdmission === "function") {
                  if (previousAdmission(quota) !== true) throw new Error("Codex turn denied");
                } else {
                  previousAdmission.validate();
                  if (previousAdmission.check(turn, quota) !== true)
                    throw new Error("Codex turn denied");
                }
              }
              return this.trustedPlugins.codexTurnV11(agent, turn, quota);
            },
            onQuotaReadFailure: (
              turn: import("@getpaseo/plugin/server").TrustedCodexTurnV11,
              failure: import("@getpaseo/plugin/server").QuotaReadFailureV11,
            ): void => {
              validate();
              if (previousAdmission && typeof previousAdmission !== "function")
                previousAdmission.onQuotaReadFailure(turn, failure);
              this.trustedPlugins.quotaReadFailure(agent, turn, failure);
            },
          };
        } else {
          admission = () => {
            throw new Error("Codex operation unavailable");
          };
        }
        turnOptions = { ...options, [CODEX_TURN_ADMISSION]: admission };
      }
      await this.recoverCostAccounting(agent);
      validate();
      const result = await this.withInput(
        agentId,
        "prompt",
        options?.clientMessageId,
        () => {
          validate();
          assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]);
          if (
            requiresProviderInputHandoff(options?.[FINAL_INPUT_CHECK]) &&
            !["codex", "claude"].includes(agent.provider)
          )
            throw new Error("Final-checked notification provider unavailable");
          providerInvoked = true;
          return nativeDispatch(() => agent.session.startTurn(prompt, turnOptions));
        },
        promptPayload(prompt, options),
        handle,
      );
=======
    options?: AgentPromptSubmissionOptions;
    promptStart?: ForegroundPromptStart;
  }): Promise<{ turnId: string; effectivePrompt: AgentPromptInput } | null> {
    const { agent, agentId, pendingRun, prompt, options, promptStart } = params;
    if (promptStart?.admit?.() === false) {
      this.runs.settleForegroundRun(agentId, pendingRun.token);
      return null;
    }
    let effectivePrompt = prompt;
    try {
      // A rewind still open from an earlier failure must settle before the conversation moves on.
      await this.settleOpenRewind(agent, { judge: false });
      effectivePrompt = await this.maybeAttachEmptySegmentHandoff(agent, prompt);
      this.trackPendingSubmittedPrompt(options, effectivePrompt);
      const result = await agent.session.startTurn(effectivePrompt, toProviderRunOptions(options));
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      if (pendingRun.settled) {
        this.clearPendingSubmittedPrompt(options);
        throw new Error(`Agent ${agentId} run was canceled before its turn started`);
      }
<<<<<<< HEAD
      recordManagerInputHandoff(options?.[FINAL_INPUT_CHECK]);
      return result.turnId;
    } catch (caught) {
      failFinalInputHandoff(options?.[FINAL_INPUT_CHECK], caught);
      const queued = options?.[NATIVE_QUEUED_FINAL];
      const error = queued ? nativeQueuedFailure(queued, caught) : caught;
      if (pendingRun.settled) {
        throw error;
      }
      // A withdrawn input (FU-422) never started a turn, like a stale session: idle, no failed turn.
      if (endsWithoutFailedTurn(error)) {
        this.runs.settleForegroundStart(pendingRun, { status: "failed", error: error.message });
        agent.pendingReplacement = false;
=======
      return { turnId: result.turnId, effectivePrompt };
    } catch (error) {
      this.clearPendingSubmittedPrompt(options);
      if (error instanceof AgentTurnStartCanceledError) {
        if (!pendingRun.settled) {
          if (options?.clientMessageId) {
            await this.recordSubmittedPrompt(
              agent,
              effectivePrompt,
              options.clientMessageId,
              "rejected",
              {
                messageId: options.clientMessageId,
                uploadedImages: options.uploadedImages,
                uploadedImagesByMessageId: options.uploadedImagesByMessageId,
              },
            );
          }
          await this.handleStreamEvent(agent, {
            type: "turn_canceled",
            provider: agent.provider,
            reason: "interrupted",
          });
          const wakeFollowUp = this.finalizeForegroundTurn(agent);
          this.runs.settleForegroundRun(agentId, pendingRun.token);
          if (wakeFollowUp) this.queuedFollowUpHook?.onForegroundTurnFinalized(agent.id);
        }
        return null;
      }
      if (pendingRun.settled) {
        throw error;
      }
      if (isStaleProviderSessionError(error)) {
        this.runs.settleForegroundStart(pendingRun, {
          status: "failed",
          error: error.message,
          stale: true,
        });
        agent.pendingTurnClaim = null;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        if (!agent.activeForegroundTurnId) agent.lifecycle = "idle";
        this.runs.settleForegroundRun(agentId, pendingRun.token);
        throw error;
      }
      agent.pendingTurnClaim = null;
      const errorMsg = error instanceof Error ? error.message : "Failed to start turn";
      this.runs.settleForegroundStart(pendingRun, { status: "failed", error: errorMsg });
      try {
        // A terminal rejection belongs after the submitted prompt even though no provider turn exists.
<<<<<<< HEAD
        // FULCRA(FU-657): queued sends and notices read a submitted row as "delivered" (hasSubmittedFinishMessageNow),
        // so a final-checked input keeps the upstream rejected row only when it really reached the provider: after
        // the provider handoff for native checks, or after the provider call began for manager-only checks. Any
        // refusal before that point (the check, validate(), provider prepare checks, a closed transport) leaves none.
        const finalCheck = options?.[FINAL_INPUT_CHECK];
        const reachedProvider =
          !finalCheck ||
          (requiresProviderInputHandoff(finalCheck)
            ? hasFinalInputHandoff(finalCheck)
            : providerInvoked);
        if (options?.clientMessageId && reachedProvider) {
          await this.recordSubmittedPrompt(agent, prompt, options.clientMessageId, "rejected", {
            messageId: options.clientMessageId,
          });
=======
        if (options?.clientMessageId) {
          await this.recordSubmittedPrompt(
            agent,
            effectivePrompt,
            options.clientMessageId,
            "rejected",
            {
              messageId: options.clientMessageId,
              uploadedImages: options.uploadedImages,
              uploadedImagesByMessageId: options.uploadedImagesByMessageId,
            },
          );
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        }
        await this.handleStreamEvent(agent, {
          type: "turn_failed",
          provider: agent.provider,
          error: errorMsg,
          ...(error instanceof PermissionAttentionError
            ? { code: error.code, diagnostic: error.diagnostic }
            : {}),
        });
        const wakeFollowUp = this.finalizeForegroundTurn(agent);
        if (wakeFollowUp) this.queuedFollowUpHook?.onForegroundTurnFinalized(agent.id);
      } finally {
        // A steer waiting on this start is released only once the run is cleared.
        this.runs.settleForegroundRun(agentId, pendingRun.token);
      }
      throw error;
    }
  }

  private async ensureInteractiveSession(agentId: string): Promise<ActiveManagedAgent> {
    const agent = this.requireSessionAgent(agentId);
    if (this.historySessions.has(agent.session)) {
      await this.runLifecycleMutation(agentId, () =>
        this.ensureInteractiveSessionUnlocked(agentId),
      );
    }
    return this.requireSessionAgent(agentId);
  }

  /** Inside the agent's lane: a history session is upgraded before anything is applied to it. */
  private async ensureInteractiveSessionUnlocked(agentId: string): Promise<ActiveManagedAgent> {
    const agent = this.requireSessionAgent(agentId);
    if (
      this.historySessions.has(agent.session) &&
      (await this.registry?.get(agentId))?.archivedAt
    ) {
      throw new Error(`Agent is archived: ${agentId}`);
    }
    return this.upgradeHistorySessionUnlocked(agent);
  }

  private async upgradeHistorySessionUnlocked(
    agent: ActiveManagedAgent,
  ): Promise<ActiveManagedAgent> {
    if (!this.historySessions.has(agent.session)) return agent;
    // Reload validates the directory before releasing readable history.
    await this.trackAgentRegistrationOperation(this.reloadSession(agent.id));
    return this.requireSessionAgent(agent.id);
  }

  /** Inside the agent's lane: transparently reopens a retired plugin session before applying config. */
  private async withLiveInteractiveSessionUnlocked<T>(
    agentId: string,
    operation: (agent: ActiveManagedAgent) => Promise<T>,
    options?: { expectedProvider?: AgentProvider },
  ): Promise<T> {
    const pendingCancellation = this.pendingCancellations.get(agentId);
    if (pendingCancellation) {
      await this.waitWithTimeout({
        operation: pendingCancellation.then(
          () => undefined,
          () => undefined,
        ),
        timeoutMs: this.rescueTimeouts.interruptSessionMs,
      });
    }
    const agent = await this.ensureInteractiveSessionUnlocked(agentId);
    if (options?.expectedProvider && agent.provider !== options.expectedProvider) {
      throw new Error(
        `Cannot update settings for provider '${options.expectedProvider}' because agent ${agentId} is now using '${agent.provider}'`,
      );
    }
    try {
      return await operation(agent);
    } catch (error) {
      if (!isStaleProviderSessionError(error)) throw error;
      await this.runs.getPendingRun(agentId)?.settledPromise.catch(() => undefined);
      if (this.hasInFlightRun(agentId)) throw error;
      await this.trackAgentRegistrationOperation(this.reloadSession(agentId));
      return await operation(this.requireSessionAgent(agentId));
    }
  }

  private async *streamAfterHistoryLoad(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
    promptStart?: ForegroundPromptStart,
  ): AsyncGenerator<AgentStreamEvent> {
    await this.ensureInteractiveSession(agentId);
    yield* this.streamAgent(agentId, prompt, options, promptStart);
  }

  private async *streamAfterRuntimeCollection(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
    promptStart?: ForegroundPromptStart,
  ): AsyncGenerator<AgentStreamEvent> {
    await this.waitForAgentClose(agentId);
    await ensureAgentLoaded(agentId, {
      agentManager: this,
      agentStorage: this.requireRegistry(),
      logger: this.logger,
    });
    yield* this.streamAgent(agentId, prompt, options, promptStart);
  }

  streamAgent(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
    promptStart?: ForegroundPromptStart,
  ): AsyncGenerator<AgentStreamEvent> {
<<<<<<< HEAD
    // Upstream: a runtime the idle collector is closing loads again first.
    if (this.collectingRuntimes.has(agentId))
      return this.streamAfterRuntimeCollection(agentId, prompt, options);
    return this.withInput(
      agentId,
      "prompt",
      options?.clientMessageId,
      (handle) => {
        if (handle) {
          prompt = this.trustedPlugins.dispatchPrompt(handle);
          options = snapshotRunOptions({
            ...options,
            [TRUSTED_OPERATION]: handle,
          });
        }
        this.workAcceptance?.assertTurnAllowed(agentId);
        this.hostPromptText.set(agentId, typeof prompt === "string" ? prompt : "");
        const existingAgent = this.requireSessionAgent(agentId);
        const eventCause = currentLeadEvent(
          this.trustedPlugins.currentInputSource(),
          options?.[NATIVE_QUEUED_FINAL],
        );
        this.logger.trace(
          {
            agentId,
            provider: existingAgent.provider,
            sessionId: existingAgent.persistence?.sessionId ?? undefined,
            turnId: existingAgent.activeForegroundTurnId ?? undefined,
            lifecycle: existingAgent.lifecycle,
            activeForegroundTurnId: existingAgent.activeForegroundTurnId,
            hasTrackedRun: this.runs.hasRun(agentId),
            promptType: typeof prompt === "string" ? "string" : "structured",
            hasRunOptions: Boolean(options),
          },
          "agent.manager.stream.request",
        );
        if (existingAgent.activeForegroundTurnId || this.runs.hasRun(agentId)) {
          this.logger.trace(
            {
              agentId,
              provider: existingAgent.provider,
              sessionId: existingAgent.persistence?.sessionId ?? undefined,
              turnId: existingAgent.activeForegroundTurnId ?? undefined,
              lifecycle: existingAgent.lifecycle,
              hasTrackedRun: this.runs.hasRun(agentId),
            },
            "agent.manager.stream.reject",
          );
          throw new Error(`Agent ${agentId} already has an active run`);
        }

        const agent = existingAgent;
        const isReplacement = agent.pendingReplacement;
        agent.lastError = undefined;

        const pendingRun = this.runs.createPendingRun(agentId);

        const streamForwarder = async function* streamForwarder(this: AgentManager) {
          let turnId: string;
          let turnStream: ReturnType<AgentRunState["createTurnStream"]> | null = null;
          turnId = await this.startPendingForegroundTurn({
            agent,
            agentId,
            pendingRun,
            prompt,
            options,
          });

          if (isReplacement) {
            agent.pendingReplacement = false;
          }
          const turnStartedAt = new Date();
          agent.activeForegroundTurnId = turnId;
          this.openActiveTurn(agent, turnId, turnStartedAt);
          recordAcceptedLeadTurn(this, agent.id, eventCause, agent.internal);
          agent.lifecycle = "running";
          this.touchUpdatedAt(agent);
          // AgentManager owns the accepted-turn boundary. Publish liveness before the canonical
          // prompt so clients can retire optimistic activity without painting an idle frame.
          // The provider's duplicate start for this turn is suppressed at the ingestion boundary.
          this.dispatchStream(
            agent.id,
            { type: "turn_started", provider: agent.provider, turnId },
            { timestamp: turnStartedAt.toISOString() },
          );
          const stagedSubmittedPromptEcho = options?.clientMessageId
            ? pendingRun.stagedEvents.find(
                (event): event is Extract<AgentStreamEvent, { type: "timeline" }> =>
                  event.type === "timeline" &&
                  event.item.type === "user_message" &&
                  event.item.clientMessageId === options?.clientMessageId,
              )
            : undefined;
          try {
            if (options?.clientMessageId) {
              await this.recordSubmittedPrompt(agent, prompt, options.clientMessageId, "accepted", {
                messageId: options.clientMessageId,
                turnId,
                providerMessageId:
                  stagedSubmittedPromptEcho?.item.type === "user_message"
                    ? stagedSubmittedPromptEcho.item.messageId
                    : undefined,
              });
            }
          } catch (error) {
            this.assertCurrentPendingRun(agentId, agent, pendingRun);
            const commitError = error instanceof Error ? error.message : "Timeline commit failed";
            this.runs.settleForegroundStart(pendingRun, { status: "failed", error: commitError });
            agent.lifecycle = "error";
            agent.lastError = commitError;
            this.runs.settleForegroundRun(agentId, pendingRun.token);
            this.emitState(agent);
            throw error;
          }
          this.assertCurrentPendingRun(agentId, agent, pendingRun);
          this.runs.settleForegroundStart(pendingRun, { status: "started", turnId });
          for (const stagedEvent of pendingRun.stagedEvents.splice(0)) {
            const isAcceptedTurnStart =
              stagedEvent.type === "turn_started" &&
              getAgentStreamEventTurnId(stagedEvent) === turnId;
            if (isAcceptedTurnStart || stagedEvent === stagedSubmittedPromptEcho) {
              continue;
            }
            this.enqueueSessionEvent(agent.id, stagedEvent);
          }
          this.emitState(agent);
          this.logger.trace(
            {
              agentId,
              provider: agent.provider,
              sessionId: agent.persistence?.sessionId ?? undefined,
              turnId,
              lifecycle: agent.lifecycle,
              activeForegroundTurnId: agent.activeForegroundTurnId,
            },
            "agent.manager.stream.start",
          );

          turnStream = this.runs.createTurnStream(turnId);
          this.runs.addWaiter(agent, turnStream.waiter);

          try {
            const acceptedTurnStartedEvent: AgentStreamEvent = {
              type: "turn_started",
              provider: agent.provider,
              turnId,
            };
            yield acceptedTurnStartedEvent;
            for await (const event of turnStream.events(isTurnTerminalEvent)) {
              yield event;
            }
          } finally {
            if (turnStream) {
              this.runs.deleteWaiter(agent, turnStream.waiter);
            }
            this.runs.settleForegroundRun(agentId, pendingRun.token);
            this.scheduleNativeMessages(agentId);
            if (!agent.activeForegroundTurnId) {
              await this.refreshRuntimeInfo(agent);
            }
          }
        }.call(this);

        return streamForwarder;
=======
    if (this.collectingRuntimes.has(agentId) || (!this.agents.has(agentId) && this.registry))
      return this.streamAfterRuntimeCollection(agentId, prompt, options, promptStart);
    const existingAgent = this.requireSessionAgent(agentId);
    if (this.historySessions.has(existingAgent.session))
      return this.streamAfterHistoryLoad(agentId, prompt, options, promptStart);
    this.logger.trace(
      {
        agentId,
        provider: existingAgent.provider,
        sessionId: existingAgent.persistence?.sessionId ?? undefined,
        turnId: existingAgent.activeForegroundTurnId ?? undefined,
        lifecycle: existingAgent.lifecycle,
        activeForegroundTurnId: existingAgent.activeForegroundTurnId,
        hasTrackedRun: this.runs.hasRun(agentId),
        promptType: typeof prompt === "string" ? "string" : "structured",
        hasRunOptions: Boolean(options),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      },
      promptPayload(prompt, options),
      options?.[TRUSTED_OPERATION],
    );
<<<<<<< HEAD
  }

  private assertCurrentPendingRun(
    agentId: string,
    agent: ActiveManagedAgent,
    pendingRun: PendingForegroundRun,
  ): void {
    if (this.agents.get(agentId) !== agent || pendingRun.settled)
      throw new Error("Agent runtime changed while committing its prompt");
=======
    const switchReservationToken = promptStart?.switchReservationToken;
    if (
      existingAgent.activeForegroundTurnId ||
      this.runs.hasRun(agentId) ||
      this.hasOtherProviderSwitchReservation(agentId, switchReservationToken)
    ) {
      this.logger.trace(
        {
          agentId,
          provider: existingAgent.provider,
          sessionId: existingAgent.persistence?.sessionId ?? undefined,
          turnId: existingAgent.activeForegroundTurnId ?? undefined,
          lifecycle: existingAgent.lifecycle,
          hasTrackedRun: this.runs.hasRun(agentId),
        },
        "agent.manager.stream.reject",
      );
      throw new AgentTurnBusyError(`Agent ${agentId} already has an active run`);
    }

    const agent = existingAgent;
    agent.lastError = undefined;
    agent.historySaveError = undefined;

    const notificationSources = getNotificationOnlySourceAgentIds(prompt);
    const pendingRun = this.runs.createPendingRun(agentId, {
      notificationOnly: notificationSources !== null,
      notificationOnlySources: notificationSources,
    });
    promptStart?.bind(pendingRun);
    if (switchReservationToken) {
      this.releaseProviderSwitchReservation(agentId, switchReservationToken);
    }

    const streamForwarder = async function* streamForwarder(this: AgentManager) {
      let turnStream: ReturnType<AgentRunState["createTurnStream"]> | null = null;
      const startedTurn = await this.startPendingForegroundTurn({
        agent,
        agentId,
        pendingRun,
        prompt,
        options,
        promptStart,
      });
      if (startedTurn === null) {
        const canceledEvent: AgentStreamEvent = {
          type: "turn_canceled",
          provider: agent.provider,
          reason: "interrupted",
        };
        yield canceledEvent;
        return;
      }
      const { turnId, effectivePrompt } = startedTurn;

      agent.pendingTurnClaim = null;
      const turnStartedAt = new Date();
      agent.activeForegroundTurnId = turnId;
      this.openActiveTurn(agent, turnId, turnStartedAt);
      agent.attention = { requiresAttention: false };
      agent.lifecycle = "running";
      this.touchUpdatedAt(agent);
      const submittedPromptReady = this.publishAcceptedForegroundStart({
        agent,
        pendingRun,
        effectivePrompt,
        turnId,
        turnStartedAt,
        options,
        promptStart,
      });
      this.logger.trace(
        {
          agentId,
          provider: agent.provider,
          sessionId: agent.persistence?.sessionId ?? undefined,
          turnId,
          lifecycle: agent.lifecycle,
          activeForegroundTurnId: agent.activeForegroundTurnId,
        },
        "agent.manager.stream.start",
      );

      turnStream = this.runs.createTurnStream(turnId);
      this.runs.addWaiter(agent, turnStream.waiter);

      try {
        if (submittedPromptReady) {
          await submittedPromptReady;
        }
        const acceptedTurnStartedEvent: AgentStreamEvent = {
          type: "turn_started",
          provider: agent.provider,
          turnId,
        };
        yield acceptedTurnStartedEvent;
        for await (const event of turnStream.events(isTurnTerminalEvent)) {
          yield event;
        }
      } finally {
        if (turnStream) {
          this.runs.deleteWaiter(agent, turnStream.waiter);
        }
        this.runs.settleForegroundRun(agentId, pendingRun.token);
        if (!agent.activeForegroundTurnId) {
          await this.refreshRuntimeInfo(agent);
        }
      }
    }.call(this);

    return streamForwarder;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private publishAcceptedForegroundStart(params: {
    agent: ActiveManagedAgent;
    pendingRun: PendingForegroundRun;
    effectivePrompt: AgentPromptInput;
    turnId: string;
    turnStartedAt: Date;
    options: AgentPromptSubmissionOptions | undefined;
    promptStart: ForegroundPromptStart | undefined;
  }): Promise<void> | undefined {
    const { agent, pendingRun, effectivePrompt, turnId, turnStartedAt, options, promptStart } =
      params;
    const stagedSubmittedPromptEcho = options?.clientMessageId
      ? pendingRun.stagedEvents
          .map(({ event }) => event)
          .find(
            (event): event is Extract<AgentStreamEvent, { type: "timeline" }> =>
              event.type === "timeline" &&
              event.item.type === "user_message" &&
              event.item.clientMessageId === options.clientMessageId,
          )
      : undefined;
    let submittedPromptReady: Promise<void> | undefined;
    if (options?.clientMessageId) {
      // Every accepted prompt (direct or queued) publishes canonical user_message(s) before
      // turn_started and holds staged/live turn output and start settlement behind that boundary.
      submittedPromptReady = this.publishAcceptedPromptAndTurnStart({
        agent,
        effectivePrompt,
        clientMessageId: options.clientMessageId,
        turnId,
        turnStartedAt,
        options,
        stagedSubmittedPromptEcho,
      });
      promptStart?.holdStartUntil(submittedPromptReady);
    } else {
      this.dispatchStream(
        agent.id,
        { type: "turn_started", provider: agent.provider, turnId },
        { timestamp: turnStartedAt.toISOString() },
      );
    }
    this.runs.settleForegroundStart(pendingRun, { status: "started", turnId });
    for (const { event: stagedEvent, delivery } of pendingRun.stagedEvents.splice(0)) {
      const isAcceptedTurnStart =
        stagedEvent.type === "turn_started" && getAgentStreamEventTurnId(stagedEvent) === turnId;
      if (isAcceptedTurnStart || stagedEvent === stagedSubmittedPromptEcho) {
        continue;
      }
      this.enqueueSessionEvent(agent.id, stagedEvent, delivery);
    }
    if (!submittedPromptReady) {
      this.emitState(agent);
    }
    return submittedPromptReady;
  }

  private publishAcceptedPromptAndTurnStart(params: {
    agent: ActiveManagedAgent;
    effectivePrompt: AgentPromptInput;
    clientMessageId: string;
    turnId: string;
    turnStartedAt: Date;
    options: AgentPromptSubmissionOptions;
    stagedSubmittedPromptEcho: Extract<AgentStreamEvent, { type: "timeline" }> | undefined;
  }): Promise<void> {
    const {
      agent,
      effectivePrompt,
      clientMessageId,
      turnId,
      turnStartedAt,
      options,
      stagedSubmittedPromptEcho,
    } = params;
    const echoItem =
      stagedSubmittedPromptEcho?.item.type === "user_message"
        ? stagedSubmittedPromptEcho.item
        : undefined;
    const recordWrite = this.recordSubmittedPrompt(
      agent,
      effectivePrompt,
      clientMessageId,
      "accepted",
      {
        messageId: clientMessageId,
        turnId,
        uploadedImages: options.uploadedImages,
        uploadedImagesByMessageId: options.uploadedImagesByMessageId,
        providerMessageId: echoItem?.messageId,
        providerPromptText: echoItem ? echoItem.text : renderProviderPromptText(effectivePrompt),
      },
    );
    this.trackTimelineWrite(agent.id, recordWrite);
    const promptReady = recordWrite
      .catch(() => undefined)
      .then(() => {
        this.dispatchStream(
          agent.id,
          { type: "turn_started", provider: agent.provider, turnId },
          { timestamp: turnStartedAt.toISOString() },
        );
        this.emitState(agent);
        return undefined;
      })
      .finally(() => {
        this.pendingSubmittedPrompts.delete(clientMessageId);
      });
    this.trackBackgroundTask(promptReady);
    // Hold staged and live session events behind the canonical prompt + turn_started boundary.
    this.enqueueSessionQueueItem(agent.id, { kind: "barrier", wait: promptReady });
    return promptReady;
  }

  /** Returns true when a ready queued follow-up should be woken after `turn_completed` broadcasts. */
  private finalizeForegroundTurn(agent: ActiveManagedAgent, turnId?: string): boolean {
    const mutableAgent = agent;
    if (turnId) {
      this.runs.rememberFinalizedTurn(mutableAgent, turnId);
    }
    mutableAgent.activeForegroundTurnId = null;
    this.applyActiveTurnTerminal(mutableAgent, turnId);
    const terminalError = mutableAgent.lastError;
    const hasReplacementClaim = mutableAgent.pendingTurnClaim === "replacement" && !terminalError;
    const hasQueuedFollowUpClaim =
      !hasReplacementClaim &&
      !terminalError &&
      Boolean(this.queuedFollowUpHook?.hasReadyFollowUp(agent.id));
    if (hasReplacementClaim) {
      mutableAgent.pendingTurnClaim = "replacement";
    } else if (hasQueuedFollowUpClaim) {
      mutableAgent.pendingTurnClaim = "queued_follow_up";
    } else {
      mutableAgent.pendingTurnClaim = null;
    }
    // Keep raw lifecycle truthful: only an active replacement holds lifecycle "running".
    // A queued follow-up claim leaves lifecycle "idle" so in-flight run / Stop / wait checks see
    // no phantom turn, while wire snapshots and turn_completed carry nextTurnPending continuity.
    let nextLifecycle: "running" | "error" | "idle";
    if (hasReplacementClaim) {
      nextLifecycle = "running";
    } else if (terminalError) {
      nextLifecycle = "error";
    } else {
      nextLifecycle = "idle";
    }
    mutableAgent.lifecycle = nextLifecycle;
    const persistenceHandle =
      mutableAgent.session.describePersistence() ??
      (mutableAgent.runtimeInfo?.sessionId
        ? { provider: mutableAgent.provider, sessionId: mutableAgent.runtimeInfo.sessionId }
        : null);
    if (persistenceHandle) {
      mutableAgent.persistence = normalizePersistenceForConfig(
        persistenceHandle,
        mutableAgent.config,
      );
    }
    this.logger.trace(
      {
        agentId: agent.id,
        provider: agent.provider,
        sessionId: mutableAgent.persistence?.sessionId ?? undefined,
        turnId,
        lifecycle: mutableAgent.lifecycle,
        terminalError,
        pendingTurnClaim: mutableAgent.pendingTurnClaim,
      },
      "agent.manager.finalize",
    );
    if (!mutableAgent.pendingTurnClaim) {
      this.touchUpdatedAt(mutableAgent);
      this.emitState(mutableAgent, { finishedTurnId: turnId });
      return false;
    }
    return hasQueuedFollowUpClaim;
  }

  private openActiveTurn(agent: ActiveManagedAgent, turnId: string, startedAt: Date): void {
    agent.activeTurnId = turnId;
    agent.activeTurnStartedAt = startedAt;
  }

  private applyActiveTurnTerminal(
    agent: ActiveManagedAgent,
    turnId?: string,
    fromHistory = false,
  ): ActiveTurnTerminalDisposition {
    if (fromHistory) return "stale";
    if (!agent.activeTurnId) return "untracked";
    if (turnId && agent.activeTurnId !== turnId) return "stale";
    agent.activeTurnId = null;
    agent.activeTurnStartedAt = null;
    return "closed_current";
  }

  async replaceAgentRun(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
    promptStart?: ForegroundPromptStart,
  ): Promise<AsyncGenerator<AgentStreamEvent>> {
<<<<<<< HEAD
    assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]);
    return this.withInput(
      agentId,
      "replace",
      options?.clientMessageId,
      async (handle) => {
        if (handle) {
          prompt = this.trustedPlugins.dispatchPrompt(handle);
          options = snapshotRunOptions({
            ...options,
            [TRUSTED_OPERATION]: handle,
          });
        }
        this.workAcceptance?.assertTurnAllowed(agentId);
        const snapshot = this.requireAgent(agentId);
        if (
          snapshot.lifecycle !== "running" &&
          !snapshot.activeForegroundTurnId &&
          !this.runs.hasRun(agentId)
        ) {
          return this.streamAgent(agentId, prompt, options);
        }

        const agent = this.requireSessionAgent(agentId);
        agent.pendingReplacement = true;
        agent.lifecycle = "running";
        this.touchUpdatedAt(agent);
        this.emitState(agent);

        try {
          await this.cancelAgentRunBefore(agentId, "replace", options?.[TRUSTED_OPERATION]);
          assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]);
          return this.streamAgent(agentId, prompt, options);
        } catch (error) {
          const latest = this.agents.get(agentId);
          if (latest) {
            latest.pendingReplacement = false;
          }
          throw error;
        }
      },
      promptPayload(prompt, options, { replaceRunning: true }),
      options?.[TRUSTED_OPERATION],
    );
=======
    this.requireSessionAgent(agentId);
    return this.replaceRunInForegroundLane(agentId, prompt, options, promptStart);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  async steerAgentRun(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSteerOptions,
  ): Promise<SteerResult> {
<<<<<<< HEAD
    assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]);
    return this.withInput(
      agentId,
      "steer",
      options?.clientMessageId,
      async (handle) => {
        if (handle) {
          prompt = this.trustedPlugins.dispatchPrompt(handle);
          options = snapshotRunOptions({
            ...options,
            [TRUSTED_OPERATION]: handle,
=======
    const agent = this.requireSessionAgent(agentId);
    const expectedTurnId = agent.activeForegroundTurnId ?? agent.activeTurnId;
    if (!expectedTurnId || !agent.session.steerActiveTurn) {
      return { status: "unavailable" };
    }
    const result = await this.runSteerAdmission(agent, expectedTurnId, async () => {
      const admission = await agent.session.steerActiveTurn!(prompt, {
        ...toProviderSteerOptions(options),
        expectedTurnId,
      });
      if (admission.status === "accepted") {
        this.runs.noteSteeredNotificationSources(
          agent.id,
          getNotificationOnlySourceAgentIds(prompt),
        );
        await this.recordAcceptedSteer(
          agent,
          prompt,
          options?.clientMessageId,
          expectedTurnId,
          admission.providerMessageId,
          options?.uploadedImages,
          options?.uploadedImagesByMessageId,
        );
      }
      return admission;
    });
    // An unavailable answer is only safe to fall back from while this admission
    // still owns the active turn. Never let an A admission replace a later B.
    if (result.status === "unavailable" && agent.activeTurnId !== expectedTurnId) {
      throw new AgentTurnChangedError("Active turn changed before steering could be delivered");
    }
    return result;
  }

  async steerOrReplaceActiveTurn(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSteerOptions,
    promptStart?: ForegroundPromptStart,
  ): Promise<ActiveTurnSteerDispatchResult> {
    const allowReplace = options?.allowReplace ?? true;
    // A turn that is still starting has no id to steer yet. Replacing it would drop its
    // prompt, so wait until it is accepted (or fails) and steer the turn it became.
    await this.runs.waitForForegroundStart(agentId);
    const agent = this.requireSessionAgent(agentId);
    const expectedTurnId = agent.activeForegroundTurnId ?? agent.activeTurnId;
    if (!expectedTurnId) {
      return { status: "inactive" };
    }

    const result = agent.session.steerActiveTurn
      ? await this.runSteerAdmission(agent, expectedTurnId, async () => {
          const admission = await agent.session.steerActiveTurn!(prompt, {
            ...toProviderSteerOptions(options),
            expectedTurnId,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
          });
        }
        const agent = this.requireSessionAgent(agentId);
        if (
          requiresProviderInputHandoff(options?.[FINAL_INPUT_CHECK]) &&
          !["codex", "claude"].includes(agent.provider)
        )
          throw new Error("Final-checked notification provider unavailable");
        const expectedTurnId = agent.activeForegroundTurnId ?? agent.activeTurnId;
        if (!expectedTurnId || !agent.session.steerActiveTurn) {
          return { status: "unavailable" };
        }
        const result = await this.runSteerAdmission(agent, expectedTurnId, async () => {
          const admission = await nativeDispatch(
            () => (
              assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]),
              agent.session.steerActiveTurn!(prompt, {
                ...options,
                expectedTurnId,
              })
            ),
          );
          if (admission.status === "accepted") {
            this.runs.noteSteeredNotificationSources(
              agent.id,
              getNotificationOnlySourceAgentIds(prompt),
            );
            await this.recordAcceptedSteer(
              agent,
              prompt,
              options?.clientMessageId,
              expectedTurnId,
              admission.providerMessageId,
              options?.uploadedImages,
              options?.uploadedImagesByMessageId,
            );
          }
          return admission;
        });
        // An unavailable answer is only safe to fall back from while this admission
        // still owns the active turn. Never let an A admission replace a later B.
        if (result.status === "unavailable" && agent.activeTurnId !== expectedTurnId) {
          throw new AgentTurnChangedError();
        }
        return result;
      },
      promptPayload(prompt, options),
      options?.[TRUSTED_OPERATION],
    );
  }

  async steerOrReplaceActiveTurn(
    agentId: string,
    prompt: AgentPromptInput,
    options?: AgentSteerOptions,
    /** FULCRA(orchestration): never replace the running turn; an unaccepted steer reports "unavailable". */
    steerOnly?: boolean,
  ): Promise<ActiveTurnSteerDispatchResult> {
    assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]);
    return this.withInput(
      agentId,
      "steer",
      options?.clientMessageId,
      async (handle) => {
        if (handle) {
          prompt = this.trustedPlugins.dispatchPrompt(handle);
          options = snapshotRunOptions({
            ...options,
            [TRUSTED_OPERATION]: handle,
          });
        }
        // A turn that is still starting has no id to steer yet. Replacing it would drop its
        // prompt, so wait until it is accepted (or fails) and steer the turn it became.
        await this.runs.waitForForegroundStart(agentId);
        const agent = this.requireSessionAgent(agentId);
        if (
          requiresProviderInputHandoff(options?.[FINAL_INPUT_CHECK]) &&
          !["codex", "claude"].includes(agent.provider)
        )
          throw new Error("Final-checked notification provider unavailable");
        const expectedTurnId = agent.activeForegroundTurnId ?? agent.activeTurnId;
        if (!expectedTurnId) {
          return { status: "inactive" };
        }

<<<<<<< HEAD
        const result = agent.session.steerActiveTurn
          ? await this.runSteerAdmission(agent, expectedTurnId, async () => {
              const admission = await nativeDispatch(
                () => (
                  assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]),
                  agent.session.steerActiveTurn!(prompt, {
                    ...options,
                    expectedTurnId,
                  })
                ),
              );
              if (admission.status === "accepted") {
                await this.recordAcceptedSteer(
                  agent,
                  prompt,
                  options?.clientMessageId,
                  expectedTurnId,
                  admission.providerMessageId,
                );
              }
              return admission;
            })
          : { status: "unavailable" as const };
        if (result.status === "accepted") {
          return { status: "steered" };
        }

        // Providers without autonomous steering keep their existing dispatch behavior. The shared
        // admission may recognize the turn, but only an accepted steer can own it without replacement.
        if (agent.activeForegroundTurnId === null && agent.activeTurnId === expectedTurnId) {
          return { status: "inactive" };
        }
        if (steerOnly) return { status: "unavailable" };

        await this.beforeSteerUnavailableFallback?.({ agentId, expectedTurnId });
        assertFinalInputCheck(options?.[FINAL_INPUT_CHECK]);
        this.assertSteerAdmissionOwnsTurn(agent, expectedTurnId);
        return {
          status: "replaced",
          iterator: await this.replaceAdmittedForegroundTurn(
            agent,
            expectedTurnId,
            prompt,
            stripSteerOptions(options),
          ),
        };
      },
      promptPayload(prompt, options),
      options?.[TRUSTED_OPERATION],
    );
=======
    this.assertSteerAdmissionOwnsTurn(agent, expectedTurnId);
    if (!allowReplace) {
      return { status: "busy" };
    }

    await this.beforeSteerUnavailableFallback?.({ agentId, expectedTurnId });
    this.assertSteerAdmissionOwnsTurn(agent, expectedTurnId);
    return {
      status: "replaced",
      iterator: await this.replaceAdmittedForegroundTurn(
        agent,
        expectedTurnId,
        prompt,
        stripSteerOptions(options),
        promptStart,
      ),
    };
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private assertSteerAdmissionOwnsTurn(agent: ActiveManagedAgent, expectedTurnId: string): void {
    if (agent.activeTurnId !== expectedTurnId) {
<<<<<<< HEAD
      throw new AgentTurnChangedError();
=======
      throw new AgentTurnChangedError("Active turn changed before steering could be delivered");
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  private async runSteerAdmission<T>(
    agent: ActiveManagedAgent,
    expectedTurnId: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    return this.runForegroundMutation(agent.id, async () => {
      await this.drainSessionEvents(agent.id);
      this.agentStreamCoalescer.flushFor(agent.id);
<<<<<<< HEAD
      await this.drainTimelineWrites(agent.id);
      this.assertTimelineHealthy(agent.id);
      await this.recoverCostAccounting(agent);
=======
      await this.timeline.settled({ agentId: agent.id });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      this.assertSteerAdmissionOwnsTurn(agent, expectedTurnId);
      const barrier: SteerEventBarrier = { events: [] };
      this.steerEventBarriers.set(agent.id, barrier);
      try {
        return await operation();
      } finally {
        if (this.steerEventBarriers.get(agent.id) === barrier) {
          this.steerEventBarriers.delete(agent.id);
        }
        for (const { event, delivery } of barrier.events) {
          this.enqueueSessionEvent(agent.id, event, delivery);
        }
        await this.drainSessionEvents(agent.id);
      }
    });
  }

  private async runForegroundMutation<T>(agentId: string, operation: () => Promise<T>): Promise<T> {
    return this.runQueuedMutation(this.foregroundMutationTails, agentId, operation);
  }

  private async runQueuedMutation<T>(
    tails: Map<string, Promise<void>>,
    agentId: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    const previous = tails.get(agentId) ?? Promise.resolve();
    const run = previous.catch(() => undefined).then(operation);
    const tail = run.then(
      () => undefined,
      () => undefined,
    );
    tails.set(agentId, tail);
    try {
      return await run;
    } finally {
      if (tails.get(agentId) === tail) {
        tails.delete(agentId);
      }
    }
  }

  private async replaceAdmittedForegroundTurn(
    agent: ActiveManagedAgent,
    expectedTurnId: string,
    prompt: AgentPromptInput,
    options?: AgentPromptSubmissionOptions,
    promptStart?: ForegroundPromptStart,
  ): Promise<AsyncGenerator<AgentStreamEvent>> {
    this.assertSteerAdmissionOwnsTurn(agent, expectedTurnId);
    return this.replaceRunInForegroundLane(agent.id, prompt, options, promptStart, (live) =>
      this.assertSteerAdmissionOwnsTurn(live, expectedTurnId),
    );
  }

<<<<<<< HEAD
    try {
      await this.cancelAgentRunBefore(agent.id, "replace", options?.[TRUSTED_OPERATION]);
      return this.streamAgent(agent.id, prompt, options);
    } catch (error) {
      const latest = this.agents.get(agent.id);
      if (latest) {
        latest.pendingReplacement = false;
=======
  /**
   * Cancels the current run and reserves its replacement in one foreground mutation, so a
   * concurrent replacement or Stop cannot land between the cancel and the new run's start.
   */
  private async replaceRunInForegroundLane(
    agentId: string,
    prompt: AgentPromptInput,
    options: AgentPromptSubmissionOptions | undefined,
    promptStart?: ForegroundPromptStart,
    assertAdmission?: (agent: ActiveManagedAgent) => void,
  ): Promise<AsyncGenerator<AgentStreamEvent>> {
    // Replacements queue in arrival order; each one holds the foreground lane only while
    // it cancels and reserves, so Stop is never stuck behind a replacement that is waiting.
    return this.runQueuedMutation(this.replacementMutationTails, agentId, () =>
      this.replaceRunWhenAdmitted(agentId, prompt, options, promptStart, assertAdmission),
    );
  }

  private async replaceRunWhenAdmitted(
    agentId: string,
    prompt: AgentPromptInput,
    options: AgentPromptSubmissionOptions | undefined,
    promptStart?: ForegroundPromptStart,
    assertAdmission?: (agent: ActiveManagedAgent) => void,
  ): Promise<AsyncGenerator<AgentStreamEvent>> {
    let stalledStart: PendingForegroundRun | null = null;
    for (;;) {
      const admission = await this.runForegroundMutation(agentId, async () => {
        // Resolve the agent inside the lane: a reload while this send waited replaces it.
        const agent = this.requireSessionAgent(agentId);
        // A run that is still starting has no turn to interrupt yet. Canceling it would drop
        // its prompt, so wait for it outside the lane, where Stop can still reach it. A start
        // that outlasts the rescue timeout is canceled like any other run.
        const starting = this.runs.getPendingRun(agent.id);
        if (starting && starting.start.status !== "started" && starting !== stalledStart) {
          return { status: "starting" as const, run: starting };
        }
        assertAdmission?.(agent);
        if (!this.hasInFlightRun(agent.id)) {
          return {
            status: "reserved" as const,
            iterator: this.streamAgent(agent.id, prompt, options, promptStart),
          };
        }
        agent.pendingTurnClaim = "replacement";
        agent.lifecycle = "running";
        this.touchUpdatedAt(agent);
        this.emitState(agent);
        try {
          const result = await this.cancelAgentRunNow({ agentId: agent.id, cause: "replace" });
          if (result.status === "refused") {
            throw new AgentRunCancellationError(agent.id, "replace");
          }
          return {
            status: "reserved" as const,
            iterator: this.streamAgent(agent.id, prompt, options, promptStart),
          };
        } catch (error) {
          agent.pendingTurnClaim = null;
          throw error;
        }
      });
      if (admission.status === "reserved") {
        return admission.iterator;
      }
      const started = await this.waitWithTimeout({
        operation: Promise.race([admission.run.turnStartedPromise, admission.run.settledPromise]),
        timeoutMs: Math.min(
          INTERRUPT_SETTLEMENT_TIMEOUT_MS,
          this.rescueTimeouts.interruptSessionMs,
        ),
      });
      if (started === "timed_out") {
        stalledStart = admission.run;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      }
    }
  }

  private async recordAcceptedSteer(
    agent: ActiveManagedAgent,
    prompt: AgentPromptInput,
    clientMessageId: string | undefined,
    expectedTurnId: string,
    providerMessageId: string | undefined,
    uploadedImages?: readonly UploadedImage[],
    uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>,
  ): Promise<void> {
    if (!clientMessageId) {
      return;
    }
    await this.recordSubmittedPrompt(agent, prompt, clientMessageId, "accepted", {
      messageId: clientMessageId,
      turnId: expectedTurnId,
      uploadedImages,
      uploadedImagesByMessageId,
      ...(providerMessageId ? { providerMessageId } : {}),
    });
    this.emitState(agent);
  }

  async waitForAgentRunStart(agentId: string, options?: WaitForAgentStartOptions): Promise<void> {
    const snapshot = this.getAgent(agentId);
    if (!snapshot) {
      throw new Error(`Agent ${agentId} not found`);
    }

    // A failed start is final even while its failure is still being recorded and the
    // lifecycle still reads "running".
    const pendingRun = this.runs.getPendingRun(agentId);
    if (pendingRun?.start.status === "failed") {
      throw new Error(pendingRun.start.error);
    }
    if (
<<<<<<< HEAD
      (pendingRun ? pendingRun.start.status === "started" : snapshot.lifecycle === "running") &&
      !snapshot.pendingReplacement
=======
      (snapshot.lifecycle === "running" || pendingRun?.start.status === "started") &&
      !snapshot.pendingTurnClaim
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    ) {
      return;
    }

    if (!snapshot.activeForegroundTurnId && !pendingRun && !snapshot.pendingTurnClaim) {
      throw new Error(`Agent ${agentId} has no pending run`);
    }

    if (options?.signal?.aborted) {
      throw createAbortError(options.signal, "wait_for_agent_start aborted");
    }

    await new Promise<void>((resolvePromise, reject) => {
      if (options?.signal?.aborted) {
        reject(createAbortError(options.signal, "wait_for_agent_start aborted"));
        return;
      }

      let unsubscribe: (() => void) | null = null;
      let abortHandler: (() => void) | null = null;

      const cleanup = () => {
        if (unsubscribe) {
          try {
            unsubscribe();
          } catch {
            // ignore cleanup errors
          }
          unsubscribe = null;
        }
        if (abortHandler && options?.signal) {
          try {
            options.signal.removeEventListener("abort", abortHandler);
          } catch {
            // ignore cleanup errors
          }
          abortHandler = null;
        }
      };

      const finishOk = () => {
        cleanup();
        resolvePromise();
      };

      const finishErr = (error: unknown) => {
        cleanup();
        reject(error);
      };

      if (options?.signal) {
        abortHandler = () =>
          finishErr(createAbortError(options.signal, "wait_for_agent_start aborted"));
        options.signal.addEventListener("abort", abortHandler, { once: true });
      }

      const checkCurrentState = () => {
        const current = this.getAgent(agentId);
        if (!current) {
          finishErr(new Error(`Agent ${agentId} not found`));
          return true;
        }

        const currentPendingRun = this.runs.getPendingRun(agentId);
<<<<<<< HEAD
        if (
          (currentPendingRun
            ? currentPendingRun.start.status === "started"
            : current.lifecycle === "running") &&
          !current.pendingReplacement
        ) {
          finishOk();
=======
        if (currentPendingRun?.start.status === "failed") {
          finishErr(new Error(currentPendingRun.start.error));
>>>>>>> refs/remotes/upstream/tags/v0.22.4
          return true;
        }

        if (
          (current.lifecycle === "running" || currentPendingRun?.start.status === "started") &&
          !current.pendingTurnClaim
        ) {
          finishOk();
          return true;
        }

        if (current.lifecycle === "error" && !currentPendingRun) {
          finishErr(new Error(current.lastError ?? `Agent ${agentId} failed to start`));
          return true;
        }

        if (!currentPendingRun && !current.activeForegroundTurnId && !current.pendingTurnClaim) {
          finishErr(new Error(`Agent ${agentId} run finished before starting`));
          return true;
        }

        return false;
      };

      unsubscribe = this.subscribe(
        (event) => {
          if (event.type !== "agent_state" || event.agent.id !== agentId) {
            return;
          }
          checkCurrentState();
        },
        { agentId, replayState: false },
      );

      checkCurrentState();
    });
  }

  private permissionAuditName(agent: ActiveManagedAgent): string | null {
    return this.registry?.getCached(agent.id)?.title ?? agent.config.title ?? null;
  }

  async respondToPermission(
    agentId: string,
    requestId: string,
    response: AgentPermissionResponse,
  ): Promise<AgentPermissionResult | void> {
    return this.withStoredInput(
      agentId,
      "permission",
      requestId,
      async () => {
        const agent = this.requireAgent(agentId);
        const originalRequestId = requestId;
        const auditRequest = agent.pendingPermissions.get(requestId);
        const auditSource =
          this.trustedPlugins.captureOperation()?.operation.pluginId ??
          this.trustedPlugins.currentInputSource() ??
          "unattributed";
        try {
          requestId = this.trustedPlugins.permission(agent, requestId, response);
        } catch (error) {
          this.logger.info(
            permissionAudit(
              agent,
              auditRequest,
              requestId,
              "deny",
              "trusted-permission-guard",
              auditSource,
              this.permissionAuditName(agent),
            ),
            "Permission response refused",
          );
          throw error;
        }
        if (requestId !== originalRequestId && !agent.pendingPermissions.has(requestId)) {
          throw new Error("Rewritten permission request is not pending on this agent");
        }
        if (agent.inFlightPermissionResponses.has(requestId)) {
          throw new Error("A response to this permission request is already being submitted");
        }
        agent.inFlightPermissionResponses.add(requestId);
        const deliveredRequest = agent.pendingPermissions.get(requestId) ?? auditRequest;

        try {
          const result = await nativeDispatch(() =>
            agent.session.respondToPermission(requestId, response),
          ).catch((error: unknown) => {
            this.logger.info(
              permissionAudit(
                agent,
                deliveredRequest,
                requestId,
                "failed",
                "permission-response",
                auditSource,
                this.permissionAuditName(agent),
              ),
              "Permission response failed",
            );
            throw error;
          });
          this.logger.info(
            permissionAudit(
              agent,
              deliveredRequest && response.behavior === "allow" && response.updatedInput
                ? { ...deliveredRequest, input: response.updatedInput }
                : deliveredRequest,
              requestId,
              response.behavior === "deny" ? "deny" : "allow",
              "permission-response",
              auditSource,
              this.permissionAuditName(agent),
            ),
            "Permission response delivered",
          );
          agent.pendingPermissions.delete(requestId);

<<<<<<< HEAD
          try {
            await this.refreshSessionState(agent);
          } catch {
            // Ignore refresh errors - state sync after permission approval is best effort.
          }
=======
      try {
        await this.refreshSessionState(agent);
      } catch {
        // Ignore refresh errors - state sync after permission approval is best effort.
      }
      agent.pendingPermissions.delete(requestId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4

          this.touchUpdatedAt(agent);
          await this.persistSnapshot(agent);
          this.emitState(agent);

          const bufferedResolution = agent.bufferedPermissionResolutions.get(requestId);
          if (bufferedResolution || this.trustedPlugins.hasPermissionGuards()) {
            agent.bufferedPermissionResolutions.delete(requestId);
            this.dispatchStream(
              agent.id,
              bufferedResolution ?? {
                type: "permission_resolved",
                provider: agent.provider,
                requestId,
                resolution: response,
              },
              { timestamp: new Date().toISOString() },
            );
          }

          return result;
        } finally {
          agent.inFlightPermissionResponses.delete(requestId);
          agent.bufferedPermissionResolutions.delete(requestId);
        }
      },
      () => {
        response = normalizeTrustedPermissionResponse(response);
        return { type: "permission", requestId, response };
      },
    );
  }

<<<<<<< HEAD
  async cancelAgentRun(
    agentId: string,
    handle?: TrustedOperationHandle,
  ): Promise<AgentRunCancellationResult> {
    return this.withInput(
      agentId,
      "cancel",
      undefined,
      async (operationHandle) => {
        return this.runForegroundMutation(agentId, () =>
          this.withInput(
            agentId,
            "cancel",
            undefined,
            () => this.cancelAgentRunNow(agentId),
            commandPayload("cancel"),
            operationHandle,
          ),
        );
      },
      commandPayload("cancel"),
      handle,
    );
  }

  // A context rotation holds the agent's refresh lock while it interrupts the run, so it skips that one check.
  private async cancelAgentRunNow(
    agentId: string,
    rotation?: { rotating: boolean },
  ): Promise<AgentRunCancellationResult> {
    const agent = this.requireCancellableAgent(agentId, rotation);
    const existingRun = this.runs.getRun(agentId);
=======
  /** Stop the running turn. Nothing replaces it, so `onStop` listeners hear about it first. */
  cancelAgentRun(agentId: string): Promise<AgentRunCancellationResult> {
    return this.cancelRun(agentId, "stop");
  }

  private async cancelRun(
    agentId: string,
    cause: RunCancellationCause,
  ): Promise<AgentRunCancellationResult> {
    if (cause === "stop") {
      const existingStop = this.activeStopCancellations.get(agentId);
      if (existingStop?.canForce) {
        const elapsedMs = Date.now() - existingStop.startedAt;
        if (!existingStop.forceRequested && elapsedMs < FORCE_INTERRUPT_MIN_ELAPSED_MS) {
          return existingStop.resultPromise;
        }
        existingStop.forceRequested = true;
        const forcePromise = existingStop.startForce?.();
        const [result] = await Promise.all([
          existingStop.resultPromise,
          forcePromise?.catch(() => undefined),
        ]);
        return result;
      }
    }

    let notifyForceStarted!: () => void;
    const forceStarted = new Promise<void>((resolveForce) => {
      notifyForceStarted = resolveForce;
    });
    const canForce =
      cause === "stop" && typeof this.agents.get(agentId)?.session.forceInterrupt === "function";
    const stopEntry: ActiveStopCancellation | undefined =
      cause === "stop"
        ? {
            canForce,
            startedAt: Date.now(),
            forceRequested: false,
            forcePromise: null,
            forceStarted,
            notifyForceStarted,
            startForce: null,
            resultPromise: Promise.resolve({ status: "settled" }),
          }
        : undefined;

    const cancellation = this.runForegroundMutation(agentId, () => {
      const target = this.requireSessionAgent(agentId);
      if (target.pendingTurnClaim === "replacement") {
        target.pendingTurnClaim = null;
      }
      return this.cancelAgentRunNow({ agentId, cause, stopEntry });
    });
    if (stopEntry) {
      stopEntry.resultPromise = cancellation;
      this.activeStopCancellations.set(agentId, stopEntry);
    }
    this.pendingCancellations.set(agentId, cancellation);
    try {
      return await cancellation;
    } finally {
      if (stopEntry && this.activeStopCancellations.get(agentId) === stopEntry) {
        this.activeStopCancellations.delete(agentId);
      }
      if (this.pendingCancellations.get(agentId) === cancellation) {
        this.pendingCancellations.delete(agentId);
      }
    }
  }

  private cancelPendingFollowUpClaim(
    agent: ActiveManagedAgent,
    cause: RunCancellationCause,
  ): AgentRunCancellationResult {
    if (cause === "stop") {
      for (const listener of this.stopListeners) listener(agent.id);
    }
    agent.pendingTurnClaim = null;
    this.touchUpdatedAt(agent);
    this.emitState(agent);
    return cause === "stop" ? { status: "settled" } : { status: "not_running" };
  }

  private async cancelAgentRunNow({
    agentId,
    cause,
    stopEntry,
  }: {
    agentId: string;
    cause: RunCancellationCause;
    stopEntry?: ActiveStopCancellation;
  }): Promise<AgentRunCancellationResult> {
    const agent = this.requireSessionAgent(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const run =
      existingRun ??
      (agent.lifecycle === "running" ? this.runs.trackAutonomousRun(agentId, null) : null);
    if (!run) {
      if (agent.pendingTurnClaim === "queued_follow_up") {
        return this.cancelPendingFollowUpClaim(agent, cause);
      }
      return this.providerSwitchReservations.has(agentId)
        ? { status: "refused" }
        : { status: "not_running" };
    }
    if (cause === "stop") {
      for (const listener of this.stopListeners) listener(agentId);
      if (stopEntry && typeof agent.session.forceInterrupt === "function") {
        stopEntry.canForce = true;
        if (this.timedOutStopRuns.has(run)) {
          stopEntry.forceRequested = true;
        }
      }
    }

    const interruptAcknowledged = await this.interruptSession({
      session: agent.session,
      agentId,
      stopEntry,
    });
    const settlement = await this.waitWithTimeout({
      operation: run.settledPromise,
      timeoutMs: Math.min(INTERRUPT_SETTLEMENT_TIMEOUT_MS, this.rescueTimeouts.interruptSessionMs),
    });

    if (!interruptAcknowledged) {
<<<<<<< HEAD
      // Orca R3b. `running` with nothing behind it: no tracked run existed (this call synthesized one), no
      // foreground or provider turn, no pending replacement, and the provider acknowledged no interrupt. Nothing
      // will ever settle it, so it is cleared. A real run -- any of those present -- keeps today's refusal.
      if (
        settlement !== "completed" &&
        !existingRun &&
        !agent.activeForegroundTurnId &&
        !agent.activeTurnId &&
        !agent.pendingReplacement
      ) {
        this.logger.warn(
          { agentId },
          "cancelAgentRun: running with no run or turn behind it; clearing stale state",
        );
        this.runs.clearAgentRun(agentId);
        agent.lifecycle = "idle";
        this.touchUpdatedAt(agent);
        this.emitState(agent);
        return { status: "not_running" };
=======
      if (settlement === "timed_out" && cause === "stop") {
        this.timedOutStopRuns.add(run);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      }
      return { status: settlement === "completed" ? "settled" : "refused" };
    }

    if (settlement === "timed_out") {
      await this.forceSettleTimedOutRun(agent, run);
    }

    if (agent.pendingPermissions.size > 0) {
      this.resolvePendingPermissionsForAgent(agent, agent.provider, undefined, "Interrupted");
      this.touchUpdatedAt(agent);
      this.emitState(agent);
    }
    return { status: "settled" };
  }

  private async forceSettleTimedOutRun(
    agent: ActiveManagedAgent,
    run: NonNullable<ReturnType<AgentRunState["getRun"]>>,
  ): Promise<void> {
    const runTurnId = this.runs.getTurnId(agent.id);
    if (runTurnId) {
      this.logger.warn(
        { agentId: agent.id, turnId: runTurnId, kind: run.kind },
        "cancelAgentRun: acknowledged turn still active after timeout, force-canceling",
      );
      await this.dispatchSessionEvent(agent, {
        type: "turn_canceled",
        provider: agent.provider,
        reason: "interrupted",
        turnId: runTurnId,
      });
      await run.settledPromise;
      return;
    }
    if (run.kind === "foreground") {
      this.logger.warn(
        { agentId: agent.id, kind: run.kind },
        "cancelAgentRun: acknowledged pending turn still active after timeout, clearing it",
      );
      this.runs.settleForegroundRun(agent.id, run.token);
      if (agent.pendingTurnClaim !== "replacement") {
        agent.lifecycle = "idle";
        this.touchUpdatedAt(agent);
        this.emitState(agent);
      }
      return;
    }
    this.logger.warn(
      { agentId: agent.id, kind: run.kind },
      "cancelAgentRun: acknowledged turn still active after timeout, force-canceling",
    );
    await this.dispatchSessionEvent(agent, {
      type: "turn_canceled",
      provider: agent.provider,
      reason: "interrupted",
    });
  }

  private async cancelAgentRunBefore(
    agentId: string,
<<<<<<< HEAD
    action: "reload" | "replace" | "rewind",
    handle?: TrustedOperationHandle,
  ): Promise<void> {
    const result = await this.cancelAgentRun(agentId, handle);
=======
    action: "reload" | "rewind" | "switch",
  ): Promise<void> {
    const result = await this.cancelRun(agentId, action);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    if (result.status === "refused") {
      throw new AgentRunCancellationError(agentId, action);
    }
  }

  private async interruptSession({
    session,
    agentId,
    stopEntry,
  }: {
    session: AgentSession;
    agentId: string;
    stopEntry?: ActiveStopCancellation;
  }): Promise<boolean> {
    const startForce = () => {
      if (!stopEntry || typeof session.forceInterrupt !== "function") return null;
      stopEntry.forcePromise ??= this.forceInterruptSession(session, agentId);
      stopEntry.notifyForceStarted();
      return stopEntry.forcePromise;
    };
    if (stopEntry) {
      stopEntry.startForce = startForce;
      if (stopEntry.forceRequested) {
        const forcePromise = startForce();
        if (forcePromise) {
          try {
            await forcePromise;
            return true;
          } catch {
            return false;
          } finally {
            stopEntry.startForce = null;
          }
        }
      }
    }

    try {
      const interruptPromise = session.interrupt();
      const result = await this.waitWithTimeout({
<<<<<<< HEAD
        operation: nativeDispatch(() => session.interrupt()),
=======
        operation: stopEntry
          ? Promise.race([interruptPromise, stopEntry.forceStarted])
          : interruptPromise,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        timeoutMs: this.rescueTimeouts.interruptSessionMs,
        onLateError: (error) => {
          this.logger.warn(
            { err: error, agentId },
            "Session interrupt failed after timeout during cancel",
          );
        },
      });

      if (stopEntry?.forcePromise) {
        void interruptPromise.catch(() => undefined);
        try {
          await stopEntry.forcePromise;
          return true;
        } catch {
          return false;
        }
      }

      if (result === "timed_out") {
        this.logger.warn(
          { agentId, timeoutMs: this.rescueTimeouts.interruptSessionMs },
          "Timed out interrupting session during cancel",
        );
        return false;
      }
      return true;
    } catch (error) {
      if (stopEntry?.forcePromise) {
        try {
          await stopEntry.forcePromise;
          return true;
        } catch {
          return false;
        }
      }
      this.logger.error({ err: error, agentId }, "Failed to interrupt session");
      return false;
    } finally {
      if (stopEntry) {
        stopEntry.startForce = null;
      }
    }
  }

  private async forceInterruptSession(session: AgentSession, agentId: string): Promise<void> {
    if (!session.forceInterrupt) return;
    const timeoutMs = Math.max(
      this.rescueTimeouts.interruptSessionMs,
      FORCE_INTERRUPT_RESCUE_TIMEOUT_MS,
    );
    const result = await this.waitWithTimeout({
      operation: session.forceInterrupt(),
      timeoutMs,
      onLateError: (error) => {
        this.logger.warn(
          { err: error, agentId },
          "Session force-interrupt failed after timeout during cancel",
        );
      },
    });
    if (result === "timed_out") {
      this.logger.warn(
        { agentId, timeoutMs },
        "Timed out force-interrupting session during cancel",
      );
      throw new Error(`Timed out force-interrupting agent ${agentId}`);
    }
  }

  getPendingPermissions(agentId: string): AgentPermissionRequest[] {
    const agent = this.requireSessionAgent(agentId);
    return Array.from(agent.pendingPermissions.values());
  }

  private peekPendingPermission(agent: ManagedAgent): AgentPermissionRequest | null {
    const iterator = agent.pendingPermissions.values().next();
    return iterator.done ? null : iterator.value;
  }

  async rewind(agentId: string, messageId: string, mode: RewindMode): Promise<void> {
<<<<<<< HEAD
    return this.withStoredInput(
      agentId,
      "rewind",
      messageId,
      async (operationHandle) => {
        const agent = this.requireSessionAgent(agentId);
        const submittedRow = this.timelineStore
          .getRows(agentId)
          .find(
            (row) =>
              row.item.type === "user_message" &&
              row.item.messageId === messageId &&
              row.item.clientMessageId === messageId,
          );
        if (submittedRow && !submittedRow.providerMessageId) {
          throw new Error("Cannot rewind before the provider acknowledges the submitted prompt");
        }
        const providerMessageId = submittedRow?.providerMessageId ?? messageId;

        if (this.hasInFlightRun(agentId)) {
          await this.cancelAgentRunBefore(agentId, "rewind", operationHandle);
        }

        const lock = this.runs.createPendingRun(agentId);
        try {
          this.logger.info(
            { agentId, provider: agent.provider, messageId, mode },
            "agent.rewind.start",
          );
          await nativeDispatch(() =>
            invokeRewindCapability(agent.session, { messageId: providerMessageId, mode }),
          );
          if (mode !== "files") {
            await this.hydrateTimelineFromProvider(agentId, {
              force: true,
              broadcast: true,
              broadcastTimeline: false,
            });
            this.dispatch({
              type: "timeline_replacement",
              agentId,
              epoch: this.timelineStore.getEpoch(agentId),
            });
          }
          // Rewind stages provider events under the run lock; publish its final state directly.
          this.refreshSessionPersistence(agent);
          await this.refreshSessionState(agent, { emit: false });
          await this.persistSnapshot(agent);
          this.emitState(agent, { persist: false });
          this.logger.info(
            { agentId, provider: agent.provider, messageId, mode },
            "agent.rewind.complete",
          );
        } catch (error) {
          // Native rewind can commit a fork before history refresh fails. Recovery
          // must resume that latest handle rather than the abandoned conversation.
          this.refreshSessionPersistence(agent);
          await this.persistSnapshot(agent);
          this.logger.warn(
            { err: error, agentId, provider: agent.provider, messageId, mode },
            "agent.rewind.failed",
          );
          throw error;
        } finally {
          this.runs.settleForegroundRun(agentId, lock.token);
        }
      },
      commandPayload("rewind", { messageId, mode }),
    );
=======
    let agent = this.requireSessionAgent(agentId);
    if (this.historySessions.has(agent.session)) {
      agent = await this.ensureInteractiveSession(agentId);
    }
    // An interactive session acquires its rewind lock without yielding: without an active run,
    // the rewind holds the run from its call, so no prompt starts while it reads the history.
    const heldFromCall = this.hasInFlightRun(agentId)
      ? null
      : this.runs.createPendingRun(agentId, { holdsRewind: true });
    const scope: TimelineScope = { agentId };
    let providerMessageId: string;
    // Opening the rewind checks its target is active, before a running turn is canceled for it.
    let intent: TimelineRewindIntent | null = null;
    try {
      await this.reconcilePendingProviderSwitch(agentId);
      agent = this.requireSessionAgent(agentId);
      if (mode !== "files") await this.settleOpenRewind(agent, { judge: false });
      else await this.timeline.assertRewindTargetInActiveSegment(scope, messageId);
      providerMessageId = await this.resolveRewindTarget(agentId, messageId);
      if (mode !== "files") intent = await this.timeline.beginRewind(scope, messageId);
      if (!heldFromCall) await this.cancelAgentRunBefore(agentId, "rewind");
    } catch (error) {
      if (intent) await this.timeline.abandonRewind(scope, intent.id);
      if (heldFromCall) this.runs.settleForegroundRun(agentId, heldFromCall.token);
      throw error;
    }

    const lock = heldFromCall ?? this.runs.createPendingRun(agentId, { holdsRewind: true });
    try {
      this.logger.info(
        { agentId, provider: agent.provider, messageId, mode },
        "agent.rewind.start",
      );
      let outcome: "retired" | "unreported" = "retired";
      try {
        if (intent) {
          outcome = await this.rewindConversation(agent, intent, { providerMessageId, mode });
        } else {
          await invokeRewindCapability(agent.session, { messageId: providerMessageId, mode });
          await this.persistRewoundSession(agent);
        }
      } finally {
        this.runs.settleForegroundRun(agentId, lock.token);
      }
      // Reloading takes the agent's lifecycle lane, so it runs after the rewind releases the run.
      if (outcome === "unreported") await this.settleUnreportedRewind(agent);
      this.logger.info(
        { agentId, provider: agent.provider, messageId, mode },
        "agent.rewind.complete",
      );
    } catch (error) {
      // Native rewind can commit a fork before history refresh fails. Recovery
      // must resume that latest handle rather than the abandoned conversation.
      this.refreshSessionPersistence(agent);
      await this.persistSnapshot(agent);
      this.logger.warn(
        { err: error, agentId, provider: agent.provider, messageId, mode },
        "agent.rewind.failed",
      );
      throw error;
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  /**
   * Provider outcome, then the persisted handle, then the retirement. A known failure abandons the
   * rewind; an unknown one leaves it open. An unreported one stays open for the resumed session's
   * history to settle. The provider call is never repeated for one rewind.
   */
  private async rewindConversation(
    agent: ActiveManagedAgent,
    intent: TimelineRewindIntent,
    target: { providerMessageId: string; mode: RewindMode },
  ): Promise<"retired" | "unreported"> {
    const scope: TimelineScope = { agentId: agent.id };
    let result: ConversationRewindResult;
    try {
      result = (await invokeRewindCapability(agent.session, {
        messageId: target.providerMessageId,
        mode: target.mode,
      })) ?? { kind: "at_target" };
    } catch (error) {
      if (error instanceof RewindNotAppliedError) {
        await this.timeline.abandonRewind(scope, intent.id);
        throw error;
      }
      if (error instanceof RewindAppliedError) {
        await this.timeline.recordRewindCut(scope, intent.id, error.cut);
        await this.completeRewind(agent, intent.id);
        throw error.cause ?? error;
      }
      throw new RewindOutcomeUnknownError({ cause: error });
    }
    if (result.kind === "unreported") {
      await this.persistRewoundSession(agent);
      return "unreported";
    }
    await this.timeline.recordRewindCut(scope, intent.id, result);
    await this.completeRewind(agent, intent.id);
    return "retired";
  }

  /**
<<<<<<< HEAD
   * A user deleting an agent keeps its history in the retained area unless the daemon is set to
   * purge or the caller asks for it. The other deleteAgentState callers rebuild or discard
   * throwaway state, and still remove it.
   */
  async removeDeletedAgentState(
    agentId: string,
    options?: { purgeHistory?: boolean; placement?: AgentTimelinePlacement },
  ): Promise<void> {
    this.discardRetainedAgentState(agentId);
    await this.drainTimelineWrites(agentId);
    const store = this.durableTimelineStore;
    if (options?.purgeHistory === true || this.timelineRetention === "purge") {
      if (store?.purgeAgent) await store.purgeAgent(agentId);
      else await store?.deleteAgent(agentId);
    } else if (store?.retainAgent) {
      await store.retainAgent(agentId, options?.placement);
    } else {
      await store?.deleteAgent(agentId);
    }
    this.timelineFailures.delete(agentId);
  }

  /** Finishes a delete once the registry record is gone; retained history stays readable. */
  async finishDeletedAgentState(agentId: string): Promise<void> {
    this.trustedPlugins.deleteKnownAgent(agentId);
    await this.durableTimelineStore?.commitRetention?.(agentId);
  }

  /** Removes the retained history of a deleted agent. */
  async purgeTimelineHistory(agentId: string): Promise<{ purged: boolean }> {
    if (this.agents.has(agentId)) throw new Error("Delete the agent before purging its history");
    return (await this.durableTimelineStore?.purgeAgent?.(agentId)) ?? { purged: false };
  }

  /**
   * The turn and file index for a live, archived or deleted agent. `cwd` places paths for an
   * agent that is not loaded; a loaded agent always uses its own. Retained history is read only
   * when the caller has established that the agent no longer exists.
   */
  async getTimelineIndex(
    agentId: string,
    options?: { cwd?: string; allowRetained?: boolean },
  ): Promise<(AgentTimelineIndexSnapshot & { retained: boolean }) | null> {
    const agent = this.agents.get(agentId);
    const store = this.durableTimelineStore;
    if (!store?.getTimelineIndex) {
      if (!agent || !this.timelineStore.has(agentId)) return null;
      const rows = this.timelineStore.getRows(agentId);
      for (const row of rows) row.seq = row.seqStart;
      return {
        epoch: this.timelineStore.getEpoch(agentId),
        cwd: agent.cwd,
        index: TimelineIndexBuilder.fromRows(rows, agent.cwd).toData(),
        retained: false,
      };
    }
    const cwd = agent?.cwd ?? options?.cwd;
    if (cwd) await store.setIndexCwd?.(agentId, cwd);
    if (agent) await this.drainTimelineWrites(agentId);
    const live = await store.getTimelineIndex(agentId);
    if (live) return { ...live, retained: false };
    // A known agent never reads a retained copy left by an earlier agent with the same id.
    if (agent || options?.allowRetained !== true) return null;
    const retained = await store.getTimelineIndex(agentId, { retained: true });
    return retained ? { ...retained, retained: true } : null;
  }

  async fetchTimelineTurn(
    agentId: string,
    turnId: string,
    options?: AgentTimelineFetchOptions,
  ): Promise<AgentTimelineFetchResult> {
    this.requireAgent(agentId);
    const snapshot = await this.getTimelineIndex(agentId);
    const turn = snapshot ? findTimelineTurn(snapshot.index, turnId) : null;
    if (!turn) throw new Error(`Turn ${turnId} not found`);
    return this.timelineStore.fetch(agentId, { ...options, turn });
  }

  /** Read unloaded journal-backed history without restoring a provider runtime. */
  async fetchStoredTimeline(
    agentId: string,
    options: AgentTimelineFetchOptions & { turnId?: string },
  ): Promise<AgentTimelineFetchResult | null> {
    const store = this.durableTimelineStore;
    if (this.agents.has(agentId) || !store?.fetchExistingCommitted) return null;
    const { turnId, ...fetchOptions } = options;
    const page = await store.fetchExistingCommitted(agentId, fetchOptions);
    if (!page || this.agents.has(agentId)) return null;
    if (!turnId) return page;
    const snapshot = await store.getTimelineIndex?.(agentId);
    const turn = snapshot ? findTimelineTurn(snapshot.index, turnId) : null;
    if (!turn) throw new Error(`Turn ${turnId} not found`);
    return store.fetchExistingCommitted(agentId, { ...fetchOptions, turn });
  }

  /**
   * A page of a deleted agent's retained history, optionally one turn of it, with the placement
   * recorded when it was retained. Null when nothing was retained.
   */
  async fetchRetainedTimeline(
    agentId: string,
    options: AgentTimelineFetchOptions & { turnId?: string },
  ): Promise<{ result: AgentTimelineFetchResult; placement: AgentTimelinePlacement } | null> {
    const store = this.durableTimelineStore;
    if (this.agents.has(agentId) || !store?.fetchRetained) return null;
    const { turnId, ...fetchOptions } = options;
    let turn: AgentTimelineFetchOptions["turn"];
    if (turnId) {
      const snapshot = await store.getTimelineIndex?.(agentId, { retained: true });
      if (!snapshot) return null;
      turn = findTimelineTurn(snapshot.index, turnId) ?? undefined;
      if (!turn) throw new Error(`Turn ${turnId} not found`);
    }
    const result = await store.fetchRetained(agentId, {
      ...fetchOptions,
      ...(turn ? { turn } : {}),
    });
    if (!result) return null;
    return { result, placement: (await store.getRetainedPlacement?.(agentId)) ?? {} };
  }

  notifyAgentRemoved(agent: Pick<StoredAgentRecord, "id" | "workspaceId" | "internal">): void {
=======
   * The provider finished the rewind without saying what it removed. Reloading resumes its
   * persisted session, whose replayed prompts settle the open rewind. A session without a
   * persisted handle would resume as a new, empty conversation, which proves nothing.
   */
  private async settleUnreportedRewind(agent: ActiveManagedAgent): Promise<void> {
    if (!agent.persistence) throw new RewindOutcomeUnknownError();
    const { rewind } = await this.trackAgentRegistrationOperation(
      this.runLifecycleMutation(agent.id, () => this.reloadSession(agent.id)),
    );
    if (rewind === "retired") return;
    if (rewind === "abandoned") {
      throw new RewindNotAppliedError(
        "The provider finished the rewind, but its history still contains the message",
      );
    }
    throw new RewindOutcomeUnknownError();
  }

  /** Persists the session the provider now continues, then commits the retirement. */
  private async completeRewind(agent: ActiveManagedAgent, intentId: string): Promise<void> {
    await this.persistRewoundSession(agent);
    const completion = await this.timeline.completeRewind({ agentId: agent.id }, intentId, {
      publish: (commit) => this.publishRetirement(agent.id, commit),
    });
    if (completion.kind === "unpublished") {
      this.logger.error(
        { err: completion.error, agentId: agent.id },
        "Failed to publish committed rewind",
      );
    }
  }

  private async persistRewoundSession(agent: ActiveManagedAgent): Promise<void> {
    // Rewind stages provider events under the run lock; publish its final state directly.
    this.refreshSessionPersistence(agent);
    await this.refreshSessionState(agent, { emit: false });
    await this.persistSnapshot(agent);
    this.emitState(agent, { persist: false });
  }

  /**
   * Settles a rewind left open by an earlier failure. A recorded provider outcome is committed
   * without calling the provider again. An unknown one is judged from the prompts the provider's
   * history replays when `judge` is set (a freshly resumed session); otherwise it stays open.
   */
  private async settleOpenRewind(
    agent: ActiveManagedAgent,
    options: { judge: boolean },
  ): Promise<RewindSettlement> {
    const scope: TimelineScope = { agentId: agent.id };
    const intent = (await this.timeline.describe(scope))?.rewind;
    if (!intent) return "none";
    if (intent.cut) {
      await this.completeRewind(agent, intent.id);
      return "retired";
    }
    if (!options.judge) throw new RewindOutcomeUnknownError();
    const verdict = await this.timeline.judgeRewind(
      scope,
      intent.id,
      await this.readProviderPromptIds(agent.session),
    );
    this.logger.info({ agentId: agent.id, intentId: intent.id, verdict }, "agent.rewind.judged");
    if (verdict.kind === "unchanged") {
      await this.timeline.abandonRewind(scope, intent.id);
      return "abandoned";
    }
    if (verdict.kind === "applied") {
      await this.timeline.recordRewindCut(scope, intent.id, verdict.cut);
      await this.completeRewind(agent, intent.id);
      return "retired";
    }
    return "open";
  }

  /** Stored history can hold a rewind an earlier runtime, or an earlier daemon, left open. */
  private async settleStoredRewind(agent: ManagedAgent): Promise<ManagedAgent> {
    if (!(await this.timeline.describe({ agentId: agent.id }))?.rewind) return agent;
    return (await this.settleRewindAfterResume(agent)).agent;
  }

  /**
   * Judges an open rewind from the history of a session that just resumed. The resume itself
   * succeeded; a rewind that still cannot settle stays open and is reported.
   */
  private async settleRewindAfterResume(
    snapshot: ManagedAgent,
  ): Promise<{ agent: ManagedAgent; rewind: RewindSettlement }> {
    let rewind: RewindSettlement = "open";
    try {
      rewind = await this.settleOpenRewind(this.requireSessionAgent(snapshot.id), { judge: true });
    } catch (error) {
      this.logger.warn({ err: error, agentId: snapshot.id }, "agent.rewind.settle_failed");
    }
    return { agent: this.getAgent(snapshot.id) ?? snapshot, rewind };
  }

  /** The prompt ids of the provider's current history, in order. Reads; records nothing. */
  private async readProviderPromptIds(session: AgentSession): Promise<string[]> {
    const ids: string[] = [];
    for await (const event of session.streamHistory()) {
      if (event.type !== "timeline" || event.item.type !== "user_message") continue;
      if (event.item.messageId && ids.at(-1) !== event.item.messageId)
        ids.push(event.item.messageId);
    }
    return ids;
  }

  /** The provider's id for the rewound prompt. Paseo-submitted prompts need its acknowledgement. */
  private async resolveRewindTarget(agentId: string, messageId: string): Promise<string> {
    const submittedRow = await this.timeline.findSubmittedPrompt({ agentId }, messageId);
    if (submittedRow?.item.type !== "user_message" || submittedRow.item.messageId !== messageId) {
      return messageId;
    }
    if (!submittedRow.providerMessageId) {
      throw new Error("Cannot rewind before the provider acknowledges the submitted prompt");
    }
    return submittedRow.providerMessageId;
  }

  async deleteAgentState(agentId: string): Promise<void> {
    await this.discardRetainedAgentState(agentId);
  }

  async notifyAgentRemoved(
    agent: Pick<StoredAgentRecord, "id" | "workspaceId" | "internal" | "title">,
    context?: {
      wasActive?: boolean;
      hasQueuedMessageFrom?: (subscriberAgentId: string) => boolean;
    },
  ): Promise<void> {
    this.runs.discardAgentHistory(agent.id);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.dispatch({
      type: "agent_removed",
      agentId: agent.id,
      workspaceId: agent.workspaceId,
      internal: agent.internal === true,
      ...(agent.title !== undefined ? { title: agent.title } : {}),
      ...(context?.wasActive !== undefined ? { wasActive: context.wasActive } : {}),
      ...(context?.hasQueuedMessageFrom
        ? { hasQueuedMessageFrom: context.hasQueuedMessageFrom }
        : {}),
    });
<<<<<<< HEAD
  }

  async deleteCommittedTimeline(agentId: string): Promise<void> {
    await this.drainTimelineWrites(agentId);
    await this.durableTimelineStore?.deleteAgent(agentId);
    this.timelineFailures.delete(agentId);
  }

  // FU-425: a turn that does not stop writes rows while the replay rebuilds the timeline. Rebuild it as one
  // queued write, so no live write sees the agent without a timeline and records "Unknown agent" for good.
  // FU-441: the history rows go in the same queued write (one bulk insert), so live rows come after the
  // replay. A failed rebuild is returned to the caller; it does not mark the timeline as failed.
  private async resetTimelineForReplay(
    agentId: string,
    history: readonly TimelineReplayItem[],
  ): Promise<AgentTimelineRow[]> {
    await this.drainTimelineWrites(agentId);
    this.timelineFailures.delete(agentId);
    const outcome = await this.queueTimelineWrite(
      agentId,
      async (): Promise<{ rows: AgentTimelineRow[] } | { error: unknown }> => {
        const previousRows = this.timelineStore.has(agentId)
          ? this.timelineStore.getRows(agentId)
          : [];
        let deleted = false;
        try {
          await this.durableTimelineStore?.deleteAgent(agentId);
          deleted = true;
          const seed = await this.loadCommittedTimelineSeed(agentId, new Date());
          this.timelineStore.delete(agentId);
          this.timelineStore.initialize(agentId, seed);
          const rows = history.map(({ item, timestamp }) =>
            this.timelineStore.append(
              agentId,
              structuredClone(limitAgentTimelineItemContent(item)),
              timestamp ? { timestamp } : undefined,
            ),
          );
          await this.durableTimelineStore?.bulkInsert(agentId, rows);
          return { rows };
        } catch (error) {
          // Put the old rows back, so the next write does not meet an empty durable timeline.
          if (deleted && previousRows.length > 0) {
            await this.durableTimelineStore
              ?.bulkInsert(agentId, previousRows)
              .catch(() => undefined);
          }
          return { error };
        }
      },
    );
    if ("error" in outcome) throw outcome.error;
    return outcome.rows;
  }

  async getLastAssistantMessage(agentId: string): Promise<string | null> {
    if (!this.timelineStore.has(agentId)) {
      return (await this.durableTimelineStore?.getLastAssistantMessage(agentId)) ?? null;
=======
    const callback = this.onAgentRemoved;
    if (!callback) return;
    try {
      await callback(agent.id, {
        ...(agent.title !== undefined ? { title: agent.title } : {}),
        wasActive: context?.wasActive ?? false,
        ...(context?.hasQueuedMessageFrom
          ? { hasQueuedMessageFrom: context.hasQueuedMessageFrom }
          : {}),
      });
    } catch (error) {
      this.logger.warn({ err: error, agentId: agent.id }, "onAgentRemoved callback failed");
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  async getLastAssistantMessage(agentId: string, turnId?: string): Promise<string | null> {
    const scope: TimelineScope = { agentId };
    if (!(await this.timeline.describe(scope))) {
      return null;
    }
    return await this.timeline.lastAssistantMessage(scope, turnId);
  }

  private getLastAssistantMessageFromTimeline(
    timeline: readonly AgentTimelineItem[],
  ): string | null {
    return lastAssistantMessageText(timeline.map((item) => ({ item })));
  }

<<<<<<< HEAD
  private getLastAssistantMessageSegmentFromTimeline(
    timeline: readonly AgentTimelineItem[],
  ): { text: string; startsAtBeginning: boolean } | null {
    // Collect the chunks of the last assistant message (Claude streams chunks). A turn the
    // provider starts on its own has no user message before its reply, so a different message id
    // also ends the reply. FULCRA(FU-810): live items carry no turn id; the message id decides.
    const chunks: string[] = [];
    let startsAtBeginning = false;
    for (let i = timeline.length - 1; i >= 0; i--) {
      const item = timeline[i];
      if (chunks.length > 0) {
        const next = timeline[i + 1];
        const continues =
          item.type === "assistant_message" &&
          next?.type === "assistant_message" &&
          (next.messageId === undefined || next.messageId === item.messageId);
        if (!continues) break;
      }
      if (item.type !== "assistant_message") continue;
      chunks.push(item.text);
      startsAtBeginning = i === 0;
=======
  /** Wait until any in-flight provider switch for `agentId` has handed off into turn 1 or failed. */
  async waitForProviderSwitchUnlessAborted(
    agentId: string,
    signal: AbortSignal | undefined,
  ): Promise<void> {
    const wait = async () => {
      while (true) {
        const reservation = this.providerSwitchReservations.get(agentId);
        if (reservation) {
          await reservation.promise;
          continue;
        }
        const pendingSwitchWait = this.findPendingProviderSwitchWait(agentId);
        if (pendingSwitchWait) {
          await pendingSwitchWait;
          continue;
        }
        return;
      }
    };
    if (!signal) return await wait();
    if (signal.aborted) throw createAbortError(signal, "wait_for_agent aborted");
    let onAbort: () => void = () => undefined;
    const aborted = new Promise<never>((_resolve, reject) => {
      onAbort = () => reject(createAbortError(signal, "wait_for_agent aborted"));
      signal.addEventListener("abort", onAbort, { once: true });
    });
    try {
      await Promise.race([wait(), aborted]);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  }

  /** Wait for an in-flight provider switch startup/reservation and/or starting foreground run. */
  private async waitForForegroundStart(agentId: string): Promise<void> {
    while (true) {
      const reservation = this.providerSwitchReservations.get(agentId);
      if (reservation) {
        await reservation.promise;
        continue;
      }
      const pendingSwitchWait = this.findPendingProviderSwitchWait(agentId);
      if (pendingSwitchWait) {
        await pendingSwitchWait;
        continue;
      }
      await this.runs.waitForForegroundStart(agentId);
      if (
        !this.providerSwitchReservations.has(agentId) &&
        !this.findPendingProviderSwitchWait(agentId)
      ) {
        return;
      }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  /** A provider start has no deadline of its own, so the caller's abort ends the wait for it. */
  private async waitForForegroundStartUnlessAborted(
    agentId: string,
    signal: AbortSignal | undefined,
  ): Promise<void> {
    if (!signal) return await this.waitForForegroundStart(agentId);
    if (signal.aborted) throw createAbortError(signal, "wait_for_agent aborted");
    let onAbort: () => void = () => undefined;
    const aborted = new Promise<never>((_resolve, reject) => {
      onAbort = () => reject(createAbortError(signal, "wait_for_agent aborted"));
      signal.addEventListener("abort", onAbort, { once: true });
    });
    try {
      await Promise.race([this.waitForForegroundStart(agentId), aborted]);
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
  }

  /** Wait for the submitted message's exact turn, including completion before the waiter attaches. */
  async waitForMessageTurn(
    agentId: string,
    messageId: string,
    signal: AbortSignal,
  ): Promise<WaitForAgentResult> {
    signal.throwIfAborted();
    return new Promise<WaitForAgentResult>((resolveResult, reject) => {
      let stop = () => {};
      const finish = (error?: Error, result?: WaitForAgentResult) => {
        stop();
        signal.removeEventListener("abort", aborted);
        if (error) reject(error);
        else resolveResult(result!);
      };
      const aborted = () => finish(new DOMException("Message turn wait aborted", "AbortError"));
      const check = () => {
        if (signal.aborted) return aborted();
        const agent = this.getAgent(agentId);
        if (!agent || agent.lifecycle === "closed")
          return finish(new Error("The message receiver is closed"));
        const submitted = this.timelineStore.getSubmittedUserMessage(agentId, messageId);
        if (!submitted?.turnId) return;
        const result = this.messageTurnResults.get(JSON.stringify([agentId, submitted.turnId]));
        if (result) return finish(undefined, result);
        if (
          agent.activeForegroundTurnId !== submitted.turnId &&
          agent.activeTurnId !== submitted.turnId
        )
          return finish(
            new Error("The message turn outcome is unavailable. Check the receiver history."),
          );
        const permission = this.peekPendingPermission(agent);
        if (permission)
          finish(undefined, {
            status: agent.lifecycle,
            permission,
            lastMessage: this.getLastAssistantMessageFromTimeline(
              this.timelineStore
                .getRows(agentId)
                .filter((row) => row.turnId === submitted.turnId)
                .map((row) => row.item),
            ),
          });
      };
      stop = this.subscribe(check, { agentId, replayState: false });
      signal.addEventListener("abort", aborted, { once: true });
      check();
    });
  }

  async waitForAgentEvent(
    agentId: string,
    options?: WaitForAgentOptions,
  ): Promise<WaitForAgentResult> {
    if (
      !this.getAgent(agentId) &&
      !this.providerSwitchReservations.has(agentId) &&
      !this.hasActiveProviderSwitch(agentId)
    ) {
      throw new Error(`Agent ${agentId} not found`);
    }
    // A provider switch or starting run publishes its running state only once the replacement
    // session is registered and its turn starts. Until then the replayed state below is either
    // absent or the idle state before the run, which would fail or end the wait early.
    await this.waitForForegroundStartUnlessAborted(agentId, options?.signal);
    const snapshot = this.getAgent(agentId);
    if (!snapshot) {
      throw new Error(`Agent ${agentId} not found`);
    }

    const pendingForegroundRun = this.runs.getPendingRun(agentId);
    const hasForegroundTurn =
      Boolean(snapshot.activeForegroundTurnId) || Boolean(pendingForegroundRun);

    const immediatePermission = this.peekPendingPermission(snapshot);
    if (immediatePermission) {
      return {
        status: snapshot.lifecycle,
        permission: immediatePermission,
        lastMessage: await this.getLastAssistantMessage(agentId),
      };
    }

    const initialStatus = snapshot.lifecycle;
    const initialBusy = isStartingOrRunning(initialStatus) || hasForegroundTurn;
    const waitForActive = options?.waitForActive ?? false;
    if (!waitForActive && !initialBusy) {
      return {
        status: initialStatus,
        permission: null,
        lastMessage: await this.getLastAssistantMessage(agentId),
      };
    }
    if (waitForActive && !initialBusy && !hasForegroundTurn) {
      return {
        status: initialStatus,
        permission: null,
        lastMessage: await this.getLastAssistantMessage(agentId),
      };
    }

    if (options?.signal?.aborted) {
      throw createAbortError(options.signal, "wait_for_agent aborted");
    }

    return await new Promise<WaitForAgentResult>((resolvePromise, reject) => {
      // Bug #1 Fix: Check abort signal AGAIN inside Promise constructor
      // to avoid race condition between pre-Promise check and abort listener registration
      if (options?.signal?.aborted) {
        reject(createAbortError(options.signal, "wait_for_agent aborted"));
        return;
      }

      let currentStatus: AgentLifecycleStatus = initialStatus;
      let hasStarted =
        isStartingOrRunning(initialStatus) ||
        Boolean(snapshot.activeForegroundTurnId) ||
        pendingForegroundRun?.start.status === "started";
      let terminalStatusOverride: AgentLifecycleStatus | null = null;
      let finished = false;

      // Bug #3 Fix: Declare unsubscribe and abortHandler upfront so cleanup can reference them
      let unsubscribe: (() => void) | null = null;
      let abortHandler: (() => void) | null = null;

      const cleanup = () => {
        // Clean up subscription
        if (unsubscribe) {
          try {
            unsubscribe();
          } catch {
            // ignore cleanup errors
          }
          unsubscribe = null;
        }

        // Clean up abort listener
        if (abortHandler && options?.signal) {
          try {
            options.signal.removeEventListener("abort", abortHandler);
          } catch {
            // ignore cleanup errors
          }
          abortHandler = null;
        }
      };

      const finish = (permission: AgentPermissionRequest | null) => {
        if (finished) {
          return;
        }
        finished = true;
        cleanup();
<<<<<<< HEAD
        const completedStatus = currentStatus;
        void this.getLastAssistantMessage(agentId)
          .then((lastMessage) => {
            resolvePromise({
              status: completedStatus,
=======
        // The status is the one that finished the wait, not whatever arrives while the
        // last message is read.
        const status = currentStatus;
        void this.getLastAssistantMessage(agentId)
          .then((lastMessage) => {
            resolvePromise({
              status,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
              permission,
              lastMessage,
            });
            return;
          })
          .catch(reject);
      };

      // Bug #3 Fix: Set up abort handler BEFORE subscription
      // to ensure cleanup handlers exist before callback can fire
      if (options?.signal) {
        abortHandler = () => {
          cleanup();
          reject(createAbortError(options.signal, "wait_for_agent aborted"));
        };
        options.signal.addEventListener("abort", abortHandler, { once: true });
      }

      // Bug #3 Fix: Now subscribe with cleanup handlers already in place
      // This prevents race condition if callback fires synchronously with replayState: true
      unsubscribe = this.subscribe(
        (event) => {
          if (finished) return;
          if (event.type === "agent_state") {
            currentStatus = event.agent.lifecycle;
            const pending = this.peekPendingPermission(event.agent);
            if (pending) {
              finish(pending);
              return;
            }
<<<<<<< HEAD
            if (
              isAgentBusy(event.agent.lifecycle) ||
              this.runs.getPendingRun(agentId)?.start.status === "pending"
            ) {
=======
            if (isStartingOrRunning(event.agent.lifecycle)) {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
              hasStarted = true;
              return;
            }
            if (!waitForActive || hasStarted) {
              if (terminalStatusOverride) {
                currentStatus = terminalStatusOverride;
              }
              finish(null);
            }
            return;
          }

          if (event.type === "agent_stream") {
            if (event.event.type === "permission_requested") {
              finish(event.event.request);
              return;
            }
            if (event.event.type === "turn_failed") {
              hasStarted = true;
              terminalStatusOverride = "error";
              return;
            }
            if (event.event.type === "turn_completed") {
              hasStarted = true;
            }
            if (event.event.type === "turn_canceled") {
              hasStarted = true;
            }
          }
        },
        { agentId, replayState: true },
      );
<<<<<<< HEAD
      // State replay can finish inside subscribe, before its cleanup function is assigned.
=======
      // The replayed state can finish the wait before `subscribe` returns.
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      if (finished) cleanup();
    });
  }

  private async registerSession(
    session: AgentSession,
    openedConfig: AgentSessionConfig,
    agentId: string,
    options: {
      createdAt?: Date;
      updatedAt?: Date;
      lastUserMessageAt?: Date | null;
      labels?: Record<string, string>;
      metadata?: AgentMetadata;
      providerHistory?: readonly TimelineEntry[];
      persistence?: AgentPersistenceHandle;
      /**
       * Without history in the timeline, import the provider's own history into it before the
       * agent is registered. A failed read leaves the agent unregistered and the timeline absent.
       */
      importMissingHistory?: boolean;
      lastUsage?: AgentUsage;
      storedRuntimeInfo?: AgentRuntimeInfo;
      sessionMetrics?: AgentMetric[];
      lastError?: string;
      lastSettledTurnId?: string | null;
      attention?: AttentionState;
      /**
       * Bringing a known agent back, rather than starting a new one. Its timestamps and
       * attention come from what was already recorded, and installing the session is not
       * activity in it.
       */
      /**
       * The effective options the opening resolved before the session started. Registration
       * starts from these rather than reading the defaults again, which may have been edited
       * while the provider was opening.
       */
      launchedOptions: ProviderOptions;
      restoring?: boolean;
      initialTitle?: string | null;
      previousSessions?: AgentPersistenceHandle[];
      publishWhenReady?: boolean;
      deferFailureCleanup?: boolean;
      workspaceId?: string;
      owner?: AgentOwner;
      background?: boolean;
      launchEnv?: Record<string, string>;
    },
  ): Promise<ManagedAgent> {
    let registered = false;
    let releaseJournal: () => void = () => undefined;
    try {
      this.assertAcceptingAgentRegistrations();
      const config = this.withOpenedOptions({ config: openedConfig, session });
      const resolvedAgentId = validateAgentId(agentId, "registerSession");
      if (this.agents.has(resolvedAgentId)) {
        throw new Error(`Agent with id ${resolvedAgentId} already exists`);
      }
      const initialPersistedTitle = await this.resolveInitialPersistedTitle(
        resolvedAgentId,
        config,
        options?.initialTitle ?? null,
      );

      const now = new Date();
<<<<<<< HEAD
      releaseJournal = this.pinTimelineJournal(resolvedAgentId);
      await this.durableTimelineStore?.setIndexCwd?.(resolvedAgentId, config.cwd);
      const { durableTimelineHasRows } = await this.initializeAgentTimelineForRegister({
=======
      // Read history before publishing the agent: a provider failure must leave the
      // session unregistered so the registration catch closes it.
      const timelineInit = await this.initializeAgentTimelineForRegister({
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        agentId: resolvedAgentId,
        session,
        now,
        // Nothing about an internal agent is on disk, its history included.
        inMemory: config.internal === true,
        options,
      });

      const managed = this.buildManagedAgentForRegister({
        resolvedAgentId,
        session,
        config,
        effectiveOptions: this.openedEffectiveOptions({
          session,
          launchedOptions: options.launchedOptions,
        }),
        now,
        background: options?.background === true,
        options:
          timelineInit.kind === "imported" &&
          timelineInit.sessionMetrics !== undefined &&
          options.sessionMetrics === undefined
            ? { ...options, sessionMetrics: timelineInit.sessionMetrics }
            : options,
      });

<<<<<<< HEAD
      const registeredRecord = await this.registry?.get(resolvedAgentId);
      this.assertChangedInjectionLabels(managed.labels, registeredRecord?.labels);
      managed.archivedAt = registeredRecord?.archivedAt ?? null;
      // Read history before publishing the agent: a provider failure must leave the
      // session unregistered so the registration catch closes it.
      const startupHistory = await this.collectStartupHistory(managed);

=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      this.assertAcceptingAgentRegistrations();
      this.runtimeCleanupIdentities.set(session, Object.freeze({ openedAt: Date.now() }));
      this.agents.set(resolvedAgentId, managed);
      this.timelineJournalPins.set(resolvedAgentId, releaseJournal);
      registered = true;
      // The agent now runs this launch, so its plugin open describes the running session.
      this.pluginSessions?.sessionLaunched(resolvedAgentId);
      // Initialize previousStatus to track transitions
      this.previousStatuses.set(resolvedAgentId, managed.lifecycle);
<<<<<<< HEAD
      await this.recordStartupTimeline(managed, startupHistory);
=======
      await this.applyInitialRegisterTimeline(managed, session, timelineInit);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      await this.refreshRuntimeInfo(managed, { emit: false });
      this.assertAgentRegistrationActive(managed);
      await this.persistSnapshot(
        managed,
        buildInitialRegisterPersistOptions(initialPersistedTitle, options?.previousSessions),
      );
      this.assertAgentRegistrationActive(managed);
      if (!options?.publishWhenReady) {
        this.emitState(managed, { persist: false });
      }

      await this.refreshSessionState(managed, { emit: false });
      const heldRequests = this.holdToolPolicyRequests(managed);
      this.assertAgentRegistrationActive(managed);
      managed.lifecycle = "idle";
      // Stamping now over a restored timestamp rewrote the workspace's "last used" in the
      // sidebar every time a chat was reopened, because workspace `statusEnteredAt` is
      // re-derived from persisted agent `updatedAt` on every daemon start.
      if (!options?.restoring) {
        this.touchUpdatedAt(managed);
      }
      await this.persistSnapshot(managed);
      this.assertAgentRegistrationActive(managed);
      this.emitState(managed, { persist: false });
      this.subscribeToSession(managed);
<<<<<<< HEAD
      const launch = this.reportLaunches.get(resolvedAgentId);
      if (launch) {
        launch.instanceId = managed.instanceId ?? null;
        launch.identity = this.currentReportIdentity(resolvedAgentId);
=======
      for (const request of heldRequests) {
        const { provider } = request;
        this.enqueueSessionEvent(managed.id, { type: "permission_requested", provider, request });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      }
      await this.drainSessionEvents(managed.id);
      this.assertAgentRegistrationActive(managed);
      return { ...managed };
    } catch (error) {
      await this.cleanupSessionRegistration({
        registered,
        releaseJournal,
        session,
        deferFailureCleanup: options?.deferFailureCleanup,
      });
      throw error;
    }
  }

<<<<<<< HEAD
  private pinTimelineJournal(agentId: string): () => void {
    return this.durableTimelineStore?.pinAgent?.(agentId) ?? (() => undefined);
  }
  private async cleanupSessionRegistration(params: {
    registered: boolean;
    releaseJournal: () => void;
    session: AgentSession;
    deferFailureCleanup?: boolean;
  }): Promise<void> {
    if (params.registered) return;
    params.releaseJournal();
    if (!params.deferFailureCleanup) await this.closeUnregisteredSession(params.session);
=======
  private async applyInitialRegisterTimeline(
    managed: ActiveManagedAgent,
    session: AgentSession,
    timelineInit:
      | { kind: "created" }
      | { kind: "kept" }
      | {
          kind: "imported";
          subagents: ProviderSubagentStreamEvent[];
          sessionMetrics?: AgentMetric[];
        },
  ): Promise<void> {
    if (timelineInit.kind === "imported" && timelineInit.subagents.length > 0) {
      await this.applyProviderSubagentHistory(managed.id, timelineInit.subagents, {
        dispatch: false,
      });
    }
    if (session.initialTimeline?.length) {
      // Opening notices belong once on a newly created timeline; imported and kept histories
      // already carry them.
      if (timelineInit.kind === "created") {
        await this.timeline.append(
          { agentId: managed.id },
          projectImportedTimelineEntries(managed.provider, session.initialTimeline),
        );
      }
      this.refreshSessionPersistence(managed);
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private assertAcceptingAgentRegistrations(): void {
    if (!this.acceptingAgentRegistrations) {
      throw new AgentManagerShuttingDownError();
    }
  }

  private assertAgentRegistrationActive(agent: ActiveManagedAgent): void {
    if (!this.acceptingAgentRegistrations || this.agents.get(agent.id) !== agent) {
      throw new AgentManagerShuttingDownError();
    }
  }

  private async closeUnregisteredSession(session: AgentSession): Promise<void> {
    try {
      await nativeDispatch(() => session.close());
    } catch (error) {
      this.logger.warn({ err: error }, "Failed to close unregistered agent session");
    }
  }

  private async collectStartupHistory(agent: ActiveManagedAgent): Promise<AgentStreamEvent[]> {
    const history: AgentStreamEvent[] = [];
    if (!agent.session.initialTimeline?.length || agent.historyPrimed) return history;
    for await (const event of agent.session.streamHistory()) {
      history.push(limitAgentStreamEventContent(event));
    }
    return history;
  }

  private async recordStartupTimeline(
    agent: ActiveManagedAgent,
    history: AgentStreamEvent[],
  ): Promise<void> {
    if (!agent.session.initialTimeline?.length) return;
    if (!agent.historyPrimed) {
      await this.primeTimelineFromLegacyProviderHistory(agent, false, history);
    } else {
      for (const entry of buildImportedTimelineRows(agent.session.initialTimeline)) {
        await this.recordTimeline(agent.id, entry.item, { timestamp: entry.timestamp });
      }
    }
    this.refreshSessionPersistence(agent);
  }

  private async requireExternalMcpSupport(
    session: AgentSession,
    launchConfig: AgentSessionConfig,
    launchContext: AgentLaunchContext,
  ): Promise<void> {
    if (
      Object.keys(stripInternalPaseoMcpServer(launchConfig).mcpServers ?? {}).length === 0 ||
      session.capabilities.supportsMcpServers === true
    ) {
      return;
    }
    await this.closeUnregisteredSession(session);
    throw this.unsupportedMcpError(launchConfig, launchContext);
  }

  private unsupportedMcpError(config: AgentSessionConfig, context: AgentLaunchContext): Error {
    const owners = [...new Set(Object.values(context.mcpServerOwners ?? {}))];
    const source = owners.length ? ` (plugin ${owners.join(", ")})` : "";
    return new Error(`Provider '${config.provider}' does not support MCP servers${source}`);
  }

  private assertVoiceSpeakSupportIfRequired(
    session: AgentSession,
    launchConfig: AgentSessionConfig,
    launchContext: AgentLaunchContext,
    options?: { requireVoiceSpeak?: boolean },
  ): void {
    if (!options?.requireVoiceSpeak) {
      return;
    }
    const hasNativeSpeak = launchContext.paseoTools?.tools.has("speak") === true;
    const hasMcpSpeak =
      Boolean(launchConfig.mcpServers?.[PASEO_MCP_SERVER_NAME]) &&
      supportsHttpMcpServers(session.capabilities);
    if (hasNativeSpeak || hasMcpSpeak) {
      return;
    }
    throw new Error(
      `Voice mode is unavailable for provider '${launchConfig.provider}': the session does not expose Paseo's 'speak' tool (requires native Paseo tool support or HTTP MCP server support).`,
    );
  }

  /** Initializes or preserves the agent timeline before registration. */
  private async initializeAgentTimelineForRegister(params: {
    agentId: string;
    session: AgentSession;
    now: Date;
    inMemory: boolean;
    options:
      | {
          providerHistory?: readonly TimelineEntry[];
          persistence?: AgentPersistenceHandle;
          importMissingHistory?: boolean;
          createdAt?: Date;
          updatedAt?: Date;
        }
      | undefined;
<<<<<<< HEAD
  }): Promise<{ durableTimelineHasRows: boolean }> {
    const { agentId, now, options } = params;
    this.timelineFailures.delete(agentId);
    const timelineAlreadyPrimed = this.timelineStore.has(agentId);
    const explicitTimelineSeed = buildExplicitTimelineSeedForRegister(now, options);
    const shouldSeedFromDurable =
      !explicitTimelineSeed && !this.timelineStore.has(agentId) && this.durableTimelineStore;
    if (explicitTimelineSeed && this.durableTimelineStore) {
      await this.deleteCommittedTimeline(agentId);
      explicitTimelineSeed.epoch = (await this.loadCommittedTimelineSeed(agentId, now)).epoch;
    }
    const durableTimelineSeed = shouldSeedFromDurable
      ? await this.loadCommittedTimelineSeed(agentId, now)
      : null;
    const durableTimelineHasRows =
      timelineAlreadyPrimed ||
      (durableTimelineSeed != null && (durableTimelineSeed.nextSeq ?? 1) > 1);
    const timelineSeed = explicitTimelineSeed ?? durableTimelineSeed;
    if (timelineSeed || !this.timelineStore.has(agentId)) {
      this.timelineStore.initialize(agentId, timelineSeed ?? { timestamp: now.toISOString() });
    }
    if (explicitTimelineSeed) {
      await this.durableTimelineStore?.bulkInsert(agentId, this.timelineStore.getRows(agentId));
=======
  }): Promise<
    | { kind: "created" }
    | { kind: "kept" }
    | { kind: "imported"; subagents: ProviderSubagentStreamEvent[]; sessionMetrics?: AgentMetric[] }
  > {
    const { agentId, session, now, inMemory, options } = params;
    const scope: TimelineScope = { agentId };
    if (options?.providerHistory) {
      const result = await this.timeline.importHistory(scope, options.providerHistory, {
        timestamp: (options.updatedAt ?? options.createdAt ?? now).toISOString(),
        inMemory,
      });
      return result.kind === "imported" ? { kind: "imported", subagents: [] } : { kind: "kept" };
    }
    if (await this.timeline.describe(scope)) return { kind: "kept" };
    if (!options?.importMissingHistory) {
      await this.timeline.create(scope, { timestamp: now.toISOString() }, { inMemory });
      return { kind: "created" };
    }
    const history = await this.readProviderHistory(session.streamHistory());
    const result = await this.timeline.importHistory(scope, history.entries, {
      timestamp: now.toISOString(),
      inMemory,
    });
    return result.kind === "imported"
      ? {
          kind: "imported",
          subagents: history.subagents,
          ...(history.sessionMetrics !== undefined
            ? { sessionMetrics: history.sessionMetrics }
            : {}),
        }
      : { kind: "kept" };
  }

  /**
   * Reads a provider history to its end before anything is written, so a stream that fails
   * halfway changes nothing.
   */
  private async readProviderHistory(
    stream: AsyncIterable<AgentStreamEvent>,
  ): Promise<ProviderHistory> {
    const history: ProviderHistory = { entries: [], subagents: [] };
    // Finds the footer row a replayed turn's stats belong on, by the same rule live turns use.
    const projection = new TimelineProjection();
    for await (const rawEvent of stream) {
      const event = limitAgentStreamEventContent(rawEvent);
      if (event.type === "provider_subagent") {
        history.subagents.push(event);
      } else if (event.type === "timeline") {
        for (const item of projectAgentMessages(event.item)) {
          history.entries.push(toTimelineEntry({ ...event, item }));
          projection.append({
            seq: history.entries.length,
            timestamp: event.timestamp ?? "",
            item,
          });
        }
      } else if (event.type === "turn_completed") {
        const metrics = sanitizeAgentMetrics(event.metrics);
        if (metrics.length > 0) {
          const footer = projection.stampTurnMetrics(metrics);
          if (footer) {
            history.entries[footer.seqEnd - 1] = {
              ...history.entries[footer.seqEnd - 1],
              turnMetrics: metrics,
            };
          }
        }
      } else if (event.type === "session_metrics_updated") {
        history.sessionMetrics = sanitizeAgentMetrics(event.metrics);
      }
    }
    return history;
  }

  private async applyProviderSubagentHistory(
    agentId: string,
    events: readonly ProviderSubagentStreamEvent[],
    options: { dispatch: boolean },
  ): Promise<void> {
    for (const update of await this.providerSubagents.applyHistory(agentId, events)) {
      if (options.dispatch) this.dispatch({ type: "provider_subagent", event: update });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  private storedCostRecords(id: string) {
    return this.registry?.getCached(id)?.costRecords;
  }

  private buildManagedAgentForRegister(params: {
    resolvedAgentId: string;
    session: AgentSession;
    config: AgentSessionConfig;
    effectiveOptions: ProviderOptions;
    now: Date;
    background: boolean;
    options:
      | {
          createdAt?: Date;
          updatedAt?: Date;
          lastUserMessageAt?: Date | null;
          labels?: Record<string, string>;
          metadata?: AgentMetadata;
          lastUsage?: AgentUsage;
          storedRuntimeInfo?: AgentRuntimeInfo;
          sessionMetrics?: AgentMetric[];
          lastError?: string;
          lastSettledTurnId?: string | null;
          attention?: AttentionState;
          persistence?: AgentPersistenceHandle;
          workspaceId?: string;
          owner?: AgentOwner;
          launchEnv?: Record<string, string>;
        }
      | undefined;
  }): ActiveManagedAgent {
<<<<<<< HEAD
    const { resolvedAgentId, session, config, now, durableTimelineHasRows, options } = params;
    const trustedPlugins = this.trustedPlugins;
    trustedPlugins.addKnownAgent(resolvedAgentId);
=======
    const { resolvedAgentId, session, config, effectiveOptions, now, options = {} } = params;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    return {
      id: resolvedAgentId,
      instanceId: randomUUID(),
      archivedAt: null,
      get inputSequence() {
        return trustedPlugins.sequence(resolvedAgentId);
      },
      provider: config.provider,
      cwd: config.cwd,
      workspaceId: options.workspaceId,
      owner: options.owner,
      launchEnv: options.launchEnv,
      session,
      capabilities: { ...session.capabilities },
      config,
      // What the session opened with. Provider defaults edited later reach it when it next opens.
      effectiveOptions,
      runtimeInfo: this.historySessions.has(session) ? options.storedRuntimeInfo : undefined,
      lifecycle: "initializing",
      createdAt: options.createdAt ?? now,
      updatedAt: options.updatedAt ?? now,
      availableModes: [],
      currentModeId: null,
      pendingPermissions: new Map<string, AgentPermissionRequest>(),
      bufferedPermissionResolutions: new Map(),
      inFlightPermissionResponses: new Set(),
      policyAnsweredPermissions: new Set(),
      pendingTurnClaim: null,
      activeForegroundTurnId: null,
      activeTurnId: null,
      activeTurnStartedAt: null,
      foregroundTurnWaiters: new Set<ForegroundTurnWaiter>(),
      finalizedForegroundTurnIds: new Set<string>(),
      unsubscribeSession: null,
      persistence: normalizePersistenceForConfig(
        options.persistence ?? session.describePersistence(),
        config,
      ),
<<<<<<< HEAD
      historyPrimed: options?.historyPrimed ?? durableTimelineHasRows,
      lastUserMessageAt: options?.lastUserMessageAt ?? null,
      costRecords: this.storedCostRecords(resolvedAgentId),
      lastUsage: options?.lastUsage,
      lastError: options?.lastError,
      attention: resolveInitialAttention(options?.attention),
=======
      lastUserMessageAt: options.lastUserMessageAt ?? null,
      lastUsage: options.lastUsage,
      sessionMetrics: options.sessionMetrics,
      lastError: options.lastError,
      lastSettledTurnId: options.lastSettledTurnId ?? null,
      attention: resolveInitialAttention(options.attention),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      internal: config.internal ?? false,
      background: params.background,
      ...agentEntityData(options),
    } as ActiveManagedAgent;
  }

<<<<<<< HEAD
  private async loadCommittedTimelineSeed(
    agentId: string,
    now: Date,
  ): Promise<SeedAgentTimelineOptions> {
    if (!this.durableTimelineStore) {
      return { timestamp: now.toISOString() };
    }
    const page = await this.durableTimelineStore.fetchCommitted(agentId, { limit: 1 });
    return {
      rows: await this.durableTimelineStore.getCommittedRows(agentId),
      epoch: page.epoch,
      nextSeq: page.window.nextSeq,
      timestamp: now.toISOString(),
    };
  }

=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private async prepareAgentForClosure(
    agent: LiveManagedAgent,
    cancelReason: string,
  ): Promise<ManagedAgentClosed> {
    this.agentStreamCoalescer.flushAndDiscard(agent.id);
<<<<<<< HEAD
    await this.drainTimelineWrites(agent.id);
    this.agents.delete(agent.id);
    this.timelineJournalPins.get(agent.id)?.();
    this.timelineJournalPins.delete(agent.id);
=======
    // The flushed output belongs before the closed state.
    await this.timeline.settled({ agentId: agent.id });
    this.agents.delete(agent.id);
    this.timeline.forgetResidentSizes(agent.id);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.previousStatuses.delete(agent.id);
    if (agent.unsubscribeSession) {
      agent.unsubscribeSession();
      agent.unsubscribeSession = null;
      this.automaticPermissions.delete(agent.id);
    }
    this.runs.cancelWaiters(agent, (turnId) => ({
      type: "turn_canceled",
      provider: agent.provider,
      reason: cancelReason,
      turnId,
    }));
    this.runs.clearAgentRun(agent.id);
    return {
      ...agent,
      lifecycle: "closed",
      session: null,
      activeForegroundTurnId: null,
      activeTurnId: null,
      activeTurnStartedAt: null,
      pendingPermissions: new Map(),
      bufferedPermissionResolutions: new Map(),
      inFlightPermissionResponses: new Set(),
      policyAnsweredPermissions: new Set(),
      pendingTurnClaim: null,
      foregroundTurnWaiters: new Set(),
      finalizedForegroundTurnIds: new Set(),
      unsubscribeSession: null,
    };
  }

  private async discardRetainedAgentState(agentId: string): Promise<void> {
    const removed = await this.providerSubagents.deleteParent(agentId);
    this.discardRuntimeState(agentId);
    for (const event of removed) this.publishProviderSubagent(event);
  }

  /** What a previous session of the agent left in this process; its saved history stays. */
  private discardRuntimeState(agentId: string): void {
    this.paseoToolPolicies.delete(agentId);
    this.detachPluginTools(agentId);
    this.mcpTokenRegistry.revoke(agentId);
    this.clearProviderBackgroundWork(agentId);
    this.runs.discardAgentHistory(agentId);
  }

  private emitClosedAgent(
    agent: ManagedAgentClosed,
    options?: { persist?: boolean; emitState?: boolean },
  ): void {
    if (options?.emitState !== false) {
      this.emitState(agent, options);
    }
    if (!agent.internal) {
      this.pluginLifecycle?.emit("agent.close.after", {
        agent: describeHookAgent({ ...agent, title: agent.config.title }),
      });
    }
  }
  private readonly evidenceProviders = new WeakSet<object>();
  private registerEvidenceProvider(agent: ActiveManagedAgent): void {
    const provider = agent.session;
    if (!this.reportRegistry || !this.nativeReceipts) return;
    if (this.evidenceProviders.has(provider)) return;
    this.evidenceProviders.add(provider);
    registerNativeEvidenceSink(
      provider,
      (completion: Readonly<NativeCompletion>, requireProvider) => {
        const source = this.currentReportIdentity(agent.id);
        const registry = this.reportRegistry;
        const ledger = this.nativeReceipts;
        if (!source || !registry || !ledger)
          throw new Error("Registered native evidence source required");
        let scopes: ReturnType<NativeReportRegistry["captureEvidenceScope"]>;
        try {
          scopes = registry.captureEvidenceScope(source);
        } catch {
          return undefined;
        }
        if (scopes.length === 0) return undefined;
        if (scopes.length !== 1)
          throw new Error("One explicitly registered native evidence task scope required");
        const guard = () => {
          requireProvider();
          if (
            this.agents.get(agent.id) !== agent ||
            agent.session !== provider ||
            nativeEvidenceDigest(this.currentReportIdentity(agent.id)) !==
              nativeEvidenceDigest(source)
          )
            throw new Error("Native evidence source replaced");
          for (const capture of scopes) {
            const current = registry.requireParent(source, capture.scope);
            if (
              nativeEvidenceDigest(current) !==
              nativeEvidenceDigest({
                sourceEpoch: capture.sourceEpoch,
                parent: capture.parent,
                parentEpoch: capture.parentEpoch,
              })
            )
              throw new Error("Native evidence scope replaced");
          }
        };
        guard();
        const at = Date.now();
        const records = scopes.map((capture) => {
          const operationDigest = nativeEvidenceDigest({
            agentId: source.agentId,
            thread: completion.threadId,
            turn: completion.turnId,
            id: completion.id,
          });
          const id = `${operationDigest.slice(0, 8)}-${operationDigest.slice(8, 12)}-4${operationDigest.slice(13, 16)}-8${operationDigest.slice(17, 20)}-${operationDigest.slice(20, 32)}`;
          const body = {
            version: 3 as const,
            recordType: "native_evidence_attempt" as const,
            source,
            sourceEpoch: capture.sourceEpoch,
            recipient: capture.parent,
            recipientEpoch: capture.parentEpoch,
            completionBodyDigest: completion.bodyHash,
            entry: {
              id,
              operationDigest,
              scope: capture.scope,
              at,
              expiresAt: at + 6 * 60 * 60 * 1000,
            },
          };
          return NativeEvidenceClaimSchema.parse({
            ...body,
            fingerprint: nativeEvidenceDigest(body),
            bytes: 4096,
          });
        });
        return {
          requireCurrent: guard,
          prepare: async () => {
            // All scopes reserve their permanent attempt before materialization; partial reservation never replays.
            for (const record of records) {
              guard();
              if (!(await ledger.prepareEvidence(record, guard))) return false;
              guard();
            }
            return true;
          },
          publish: (raw: unknown) => {
            const fact = NativeEvidenceFactSchema.parse(raw);
            guard();
            const work = (async () => {
              for (const claim of records) {
                guard();
                const { fingerprint: _fingerprint, ...captured } = claim;
                const body = {
                  ...captured,
                  recordType: "native_evidence" as const,
                  entry: { ...claim.entry, fact, metadataCommitted: true as const },
                };
                const { bytes: _bytes, ...immutable } = body;
                const record = NativeEvidenceJournalSchema.parse({
                  ...body,
                  fingerprint: nativeEvidenceDigest(immutable),
                });
                await ledger.appendEvidence(record, guard);
                guard();
              }
            })();
            this.trackBackgroundTask(work);
            return work;
          },
        };
      },
    );
  }

  private subscribeToSession(agent: ActiveManagedAgent): void {
    if (agent.unsubscribeSession) {
      return;
    }
    this.registerEvidenceProvider(agent);
    const agentId = agent.id;
<<<<<<< HEAD
    const session = agent.session,
      instanceId = agent.instanceId;
    const unsubscribe = session.subscribe((event: AgentStreamEvent) => {
      if (
        event.type === "permission_resolved" &&
        (this.agents.get(agentId) !== agent ||
          agent.session !== session ||
          agent.instanceId !== instanceId)
      )
        return;
      this.enqueueSessionEvent(agentId, event);
    });
    agent.unsubscribeSession = unsubscribe;
  }

  private enqueueSessionEvent(agentId: string, event: AgentStreamEvent): void {
    if (event.type === "permission_resolved") {
      const automatic = this.automaticPermissions.get(agentId)?.get(event.requestId);
      if (automatic) this.automaticResolutionOrigins.set(event, automatic);
    }
=======
    const unsubscribe = agent.session.subscribe(
      (event, delivery) => this.enqueueSessionEvent(agentId, event, delivery),
      { timelineOwner: true },
    );
    agent.unsubscribeSession = unsubscribe;
  }

  private enqueueSessionEvent(
    agentId: string,
    event: AgentStreamEvent,
    delivery?: TimelineDelivery,
  ): void {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    this.logger.trace(
      {
        agentId,
        provider: event.provider,
        sessionId: this.agents.get(agentId)?.persistence?.sessionId ?? undefined,
        turnId: getAgentStreamEventTurnId(event),
        event,
      },
      "agent.manager.enqueue",
    );
    const steerBarrier = this.steerEventBarriers.get(agentId);
    if (steerBarrier) {
      steerBarrier.events.push({ event, delivery });
      return;
    }
    const pendingRun = this.runs.getPendingRun(agentId);
    if (pendingRun?.start.status === "pending") {
      // Rewinds never start a turn. Permission requests can block the rewind, and
      // subagent updates belong to children of turns that already started.
      if (
        pendingRun.holdsRewind &&
        (event.type === "permission_requested" || event.type === "provider_subagent")
      ) {
        this.enqueueSessionQueueItem(agentId, { kind: "event", event, delivery });
        return;
      }
      pendingRun.stagedEvents.push({ event, delivery });
      return;
    }
<<<<<<< HEAD
    const previous = this.sessionEventTails.get(agentId) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(async () => {
        const current = this.agents.get(agentId);
        if (!current) {
          return;
        }
        if (current.session == null) {
          return;
        }
        this.logger.trace(
          {
            agentId,
            provider: event.provider,
            sessionId: current.persistence?.sessionId ?? undefined,
            turnId: getAgentStreamEventTurnId(event),
            event,
          },
          "agent.manager.dequeue",
        );
        await this.dispatchSessionEvent(current, event);
        return;
      })
      .catch((err) => {
        // FU-425: a close or archive can retire the agent while its event waits; that is not a failure.
        if (!this.agents.has(agentId)) {
          this.logger.info(
            { err, agentId, eventType: event.type },
            "Dropped a session event for an agent that is no longer loaded",
          );
          return;
        }
        this.logger.error(
          { err, agentId, eventType: event.type },
          "Failed to process session event",
        );
      });
=======
    this.enqueueSessionQueueItem(agentId, { kind: "event", event, delivery });
  }
>>>>>>> refs/remotes/upstream/tags/v0.22.4

  private enqueueSessionQueueItem(agentId: string, item: SessionEventQueueItem): void {
    let queue = this.sessionEventQueues.get(agentId);
    if (!queue) {
      queue = [];
      this.sessionEventQueues.set(agentId, queue);
    }
    queue.push(item);
    if (this.sessionEventTails.has(agentId)) {
      return;
    }
    const pump = Promise.resolve().then(() => this.pumpSessionEventQueue(agentId));
    this.sessionEventTails.set(agentId, pump);
    this.trackBackgroundTask(pump);
  }

  private takeProviderSubagentTimelineBatch(
    queue: SessionEventQueueItem[],
    provider: AgentProvider,
    subagentId: string,
    first: { item: AgentTimelineItem; timestamp?: string },
  ): Array<{ item: AgentTimelineItem; timestamp?: string }> {
    const batch = [first];
    while (batch.length < MAX_PROVIDER_SUBAGENT_TIMELINE_BATCH && queue.length > 0) {
      const next = queue[0];
      if (
        next.kind !== "event" ||
        next.event.type !== "provider_subagent" ||
        next.event.provider !== provider ||
        next.event.event.type !== "timeline" ||
        next.event.event.id !== subagentId
      ) {
        break;
      }
      queue.shift();
      batch.push({ item: next.event.event.item, timestamp: next.event.event.timestamp });
    }
    return batch;
  }

  private async dispatchQueuedEvent(
    agentId: string,
    current: ActiveManagedAgent,
    { event, delivery }: SessionEvent,
    queue: SessionEventQueueItem[],
  ): Promise<void> {
    if (event.type === "provider_subagent" && event.event.type === "timeline") {
      const batch = this.takeProviderSubagentTimelineBatch(queue, event.provider, event.event.id, {
        item: event.event.item,
        timestamp: event.event.timestamp,
      });
      const updates = await this.providerSubagents.applyTimelineBatch(
        current.id,
        event.provider,
        event.event.id,
        batch,
      );
      for (const update of updates) {
        this.publishProviderSubagent(update);
      }
      return;
    }
    this.logger.trace(
      {
        agentId,
        provider: event.provider,
        sessionId: current.persistence?.sessionId ?? undefined,
        turnId: getAgentStreamEventTurnId(event),
        event,
      },
      "agent.manager.dequeue",
    );
    await this.dispatchSessionEvent(current, event, delivery);
  }

  private async pumpSessionEventQueue(agentId: string): Promise<void> {
    try {
      while (true) {
        const queue = this.sessionEventQueues.get(agentId);
        if (!queue || queue.length === 0) {
          this.sessionEventQueues.delete(agentId);
          return;
        }
        const head = queue.shift()!;
        if (head.kind === "barrier") {
          await head.wait.catch(() => undefined);
          continue;
        }
        const current = this.agents.get(agentId);
        if (!current || current.session == null) {
          continue;
        }
        try {
          await this.dispatchQueuedEvent(agentId, current, head, queue);
        } catch (err) {
          this.logger.error(
            { err, agentId, eventType: head.event.type },
            "Failed to process session event",
          );
        }
      }
    } finally {
      const remaining = this.sessionEventQueues.get(agentId);
      if (!remaining || remaining.length === 0) {
        this.sessionEventQueues.delete(agentId);
        this.sessionEventTails.delete(agentId);
      } else {
        const nextPump = Promise.resolve().then(() => this.pumpSessionEventQueue(agentId));
        this.sessionEventTails.set(agentId, nextPump);
        this.trackBackgroundTask(nextPump);
      }
    }
  }

  /**
   * Provider mutations may synchronously emit config events that are processed through the
   * asynchronous session queue. Apply those events before committing the mutation's explicit
   * manager state so call order remains authoritative.
   */
  // FU-425: a turn that does not stop keeps adding events, so close would wait for an empty queue for ever.
  // Close applies only the events queued before it; later ones stop when the runtime unsubscribes.
  private async drainQueuedSessionEvents(agentId: string): Promise<void> {
    await this.sessionEventTails.get(agentId);
  }

  private async drainSessionEvents(agentId: string): Promise<void> {
    while (true) {
      const tail = this.sessionEventTails.get(agentId);
      if (!tail) {
        return;
      }
      await tail;
      if (this.sessionEventTails.get(agentId) === tail) {
        return;
      }
    }
  }

  private async dispatchSessionEvent(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    delivery?: TimelineDelivery,
  ): Promise<void> {
    if (event.type === "timeline" && event.item.type === "tool_call" && agent.instanceId) {
      const pid = agent.session.getProcessId?.();
      if (pid) {
        try {
          await this.sessionResources?.observeTool(
            { agentId: agent.id, instanceId: agent.instanceId, pid },
            event.item,
          );
        } catch {
          this.logger.warn({ agentId: agent.id }, "Could not record session simulator ownership");
        }
      }
    }
    if (event.type === "provider_subagent") {
      const write = this.providerSubagents.apply(agent.id, event.provider, event.event);
      const starting = event.event.type === "upsert" && event.event.status === "running";
      if (starting) this.pendingProviderStarts.add(write);
      let update;
      try {
        update = await write;
        if (update && starting) this.markProviderSubagentRunning(agent.id, event.event.id);
      } finally {
        if (starting) this.pendingProviderStarts.delete(write);
      }
      if (!update) return;
      this.publishProviderSubagent(update);
      return;
    }
<<<<<<< HEAD
    if (event.type === "background_work_changed") {
      this.applyBackgroundWork(agent, event.backgroundWork);
      return;
    }
=======
    if (event.type === "usage_observed") {
      for (const listener of this.usageListeners) listener(agent.id, event);
      return;
    }
    if (event.type === "background_work") {
      const items =
        event.items === null
          ? this.backgroundWork.clear(agent.id)
          : this.backgroundWork.apply(agent.id, event.items);
      this.publishBackgroundWork(agent.id, items);
      return;
    }
    // Resolve notice membership before selecting the foreground run's waiters.
    if (event.type === "timeline" && event.item.type === "notification") {
      event = attachManagedTurnIdentity(agent, event, false).event;
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const turnId = getAgentStreamEventTurnId(event);
    const matchingWaiters = this.runs.getMatchingWaiters(agent, turnId);
    this.logger.trace(
      {
        agentId: agent.id,
        provider: event.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId,
        matchingWaiterCount: matchingWaiters.length,
        event,
      },
      "agent.manager.dispatch_session_event",
    );

    const shouldNotifyWaiters = await this.handleStreamEvent(agent, event, { delivery });

    if (!shouldNotifyWaiters) {
      return;
    }

    this.runs.notifyWaiters(matchingWaiters, event, {
      terminal: isTurnTerminalEvent(event),
    });
    this.logger.trace(
      {
        agentId: agent.id,
        provider: event.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId,
        notifiedWaiterCount: matchingWaiters.length,
        terminal: isTurnTerminalEvent(event),
        event,
      },
      "agent.manager.notify_waiters",
    );
  }

  private async resolveInitialPersistedTitle(
    agentId: string,
    config: AgentSessionConfig,
    fallbackTitle: string | null,
  ): Promise<string | null> {
    const existing = await this.registry?.get(agentId);
    if (existing) {
      return existing.title ?? null;
    }
    const explicitTitle =
      typeof config.title === "string" && config.title.trim().length > 0
        ? config.title.trim()
        : null;
    return explicitTitle ?? fallbackTitle;
  }

  private async persistSnapshot(
    agent: ManagedAgent,
    options?: {
      title?: string | null;
      internal?: boolean;
      previousSessions?: AgentPersistenceHandle[];
    },
  ): Promise<void> {
    if (!this.registry) {
      return;
    }
    // Don't persist internal agents - they're ephemeral system tasks
    if (agent.internal) {
      return;
    }
    await this.registry.applySnapshot(agent, options);
  }

  private requireRegistry(): AgentStorage {
    if (!this.registry) {
      throw new Error("Agent storage unavailable");
    }
    return this.registry;
  }

  /**
   * Provider-side mode switches (ACP current_mode_update, in-session
   * commands, permission-driven transitions) must land in config.modeId too —
   * reloadAgentSession and the persisted record derive the resumed session's
   * mode from it, so leaving it stale silently downgrades the mode on resume.
   */
  private applyObservedMode(agent: ActiveManagedAgent, modeId: string | null): void {
    agent.currentModeId = modeId;
    if (modeId != null) {
      agent.config.modeId = modeId;
    }
  }

  private async refreshSessionState(
    agent: ActiveManagedAgent,
    options?: { emit?: boolean },
  ): Promise<void> {
    try {
      const modes = await agent.session.getAvailableModes();
      agent.availableModes = modes;
    } catch {
      agent.availableModes = [];
    }

    try {
      this.applyObservedMode(agent, await agent.session.getCurrentMode());
    } catch {
      agent.currentModeId = null;
    }

    try {
      const pending = agent.session.getPendingPermissions();
      agent.pendingPermissions = new Map(pending.map((request) => [request.id, request]));
    } catch {
      agent.pendingPermissions.clear();
    }

    this.syncControls(agent);
    await this.refreshRuntimeInfo(agent, options);
  }

  private async refreshRuntimeInfo(
    agent: ActiveManagedAgent,
    options?: { emit?: boolean },
  ): Promise<void> {
    // A history reader has no new runtime settings to replace the saved snapshot.
    if (this.historySessions.has(agent.session) && agent.runtimeInfo) return;
    try {
      const newInfo = await agent.session.getRuntimeInfo();
      const changed =
        newInfo.model !== agent.runtimeInfo?.model ||
        newInfo.thinkingOptionId !== agent.runtimeInfo?.thinkingOptionId ||
        newInfo.sessionId !== agent.runtimeInfo?.sessionId ||
        newInfo.modeId !== agent.runtimeInfo?.modeId;
      agent.runtimeInfo = newInfo;
      if (!agent.persistence && newInfo.sessionId) {
        agent.persistence = normalizePersistenceForConfig(
          { provider: agent.provider, sessionId: newInfo.sessionId },
          agent.config,
        );
      }
      // Emit state if runtimeInfo changed so clients get the updated model
      if (changed && options?.emit !== false) {
        this.emitState(agent);
      }
    } catch {
      // Keep existing runtimeInfo if refresh fails.
    }
  }

<<<<<<< HEAD
  private async hydrateTimelineFromLegacyProviderHistory(
    agent: ActiveManagedAgent,
    options?: HydrateTimelineOptions,
  ): Promise<void> {
    if (agent.historyPrimed && !options?.force) {
      return;
    }

    const broadcast = options?.broadcast ?? false;
    const broadcastTimeline = options?.broadcastTimeline ?? broadcast;

    if (options?.force) {
      await this.forceHydrateTimelineFromLegacyProviderHistory(
        agent,
        typeof broadcast === "function" ? broadcast() : broadcast,
        typeof broadcastTimeline === "function" ? broadcastTimeline() : broadcastTimeline,
      );
      return;
    }

    await this.primeTimelineFromLegacyProviderHistory(agent, broadcast);
  }

  private async forceHydrateTimelineFromLegacyProviderHistory(
    agent: ActiveManagedAgent,
    broadcast: boolean,
    broadcastTimeline: boolean,
  ): Promise<void> {
    const historyEvents: Extract<AgentStreamEvent, { type: "timeline" }>[] = [];
    const providerSubagentEvents: Extract<AgentStreamEvent, { type: "provider_subagent" }>[] = [];
    for await (const rawEvent of agent.session.streamHistory()) {
      const event = limitAgentStreamEventContent(rawEvent);
      if (event.type === "timeline") {
        for (const item of projectAgentMessages(event.item)) {
          historyEvents.push({ ...event, item });
        }
      } else if (event.type === "provider_subagent") {
        providerSubagentEvents.push(event);
      }
    }

    this.agentStreamCoalescer.flushAndDiscard(agent.id);
    const historyRows = await this.resetTimelineForReplay(
      agent.id,
      historyEvents.map((event) => ({ item: event.item, timestamp: event.timestamp })),
    );
    agent.historyPrimed = true;

    for (const event of this.providerSubagents.deleteParent(agent.id)) {
      if (broadcast) {
        this.dispatch({ type: "provider_subagent", event });
      }
    }
    for (const event of providerSubagentEvents) {
      const update = this.providerSubagents.apply(agent.id, event.provider, event.event);
      if (broadcast) {
        this.dispatch({ type: "provider_subagent", event: update });
      }
    }
    for (const [index, event] of historyEvents.entries()) {
      const row = historyRows[index]!;
      if (broadcastTimeline) {
        this.dispatchStream(agent.id, event, {
          seq: row.seq,
          epoch: this.timelineStore.getEpoch(agent.id),
          timestamp: row.timestamp,
        });
      }
    }
    this.touchUpdatedAt(agent);
    this.emitState(agent);
  }

  private publishHistorySubagentEvent(
    event: AgentManagerEvent,
    broadcast: boolean | (() => boolean),
    pending: AgentManagerEvent[],
  ): void {
    if (typeof broadcast === "function") pending.push(event);
    else if (broadcast) this.dispatch(event);
  }

  private async primeTimelineFromLegacyProviderHistory(
    agent: ActiveManagedAgent,
    broadcast: boolean | (() => boolean),
    history:
      | AsyncIterable<AgentStreamEvent>
      | Iterable<AgentStreamEvent> = agent.session.streamHistory(),
  ): Promise<void> {
    const deferredBroadcast = typeof broadcast === "function";
    const historyEvents: Extract<AgentStreamEvent, { type: "timeline" }>[] = [];
    const historySubagentEvents: Extract<AgentStreamEvent, { type: "provider_subagent" }>[] = [];
    agent.historyPrimed = false;
    try {
      // Collect the whole replay before touching either store. A stream that fails
      // halfway then leaves the committed timeline as it was, instead of a partial
      // copy the next attempt would append to.
      for await (const rawEvent of history) {
        const event = limitAgentStreamEventContent(rawEvent);
        if (event.type === "provider_subagent") {
          historySubagentEvents.push(event);
          continue;
        }
        if (event.type !== "timeline") {
          continue;
        }
        for (const item of projectAgentMessages(event.item)) {
          historyEvents.push({ ...event, item });
        }
      }
    } catch (error) {
      this.logger.warn({ err: error, agentId: agent.id }, "Failed to hydrate provider history");
      throw error;
    }

    // The replay is the timeline, so drop the rows a previous hydration committed.
    // Keeping them would leave getTimelineRows reading one copy per hydration.
    const historyRows = await this.resetTimelineForReplay(
      agent.id,
      historyEvents.map((event) => ({ item: event.item, timestamp: event.timestamp })),
    );

    const timelineEvents: Array<{
      event: Extract<AgentStreamEvent, { type: "timeline" }>;
      row: AgentTimelineRow;
    }> = [];
    const providerSubagentEvents: AgentManagerEvent[] = [];
    for (const event of this.providerSubagents.deleteParent(agent.id)) {
      const managerEvent: AgentManagerEvent = { type: "provider_subagent", event };
      this.publishHistorySubagentEvent(managerEvent, broadcast, providerSubagentEvents);
    }
    for (const event of historySubagentEvents) {
      const update = this.providerSubagents.apply(agent.id, event.provider, event.event);
      const managerEvent: AgentManagerEvent = { type: "provider_subagent", event: update };
      this.publishHistorySubagentEvent(managerEvent, broadcast, providerSubagentEvents);
    }
    for (const [index, event] of historyEvents.entries()) {
      const row = historyRows[index]!;
      if (deferredBroadcast) {
        timelineEvents.push({ event, row });
      } else if (broadcast) {
        this.dispatchStream(agent.id, event, {
          seq: row.seq,
          epoch: this.timelineStore.getEpoch(agent.id),
          timestamp: row.timestamp,
        });
      }
    }
    agent.historyPrimed = true;

    if (typeof broadcast !== "function" || !broadcast()) {
      return;
    }
    for (const event of providerSubagentEvents) {
      this.dispatch(event);
    }
    for (const { event, row } of timelineEvents) {
      this.dispatchStream(agent.id, event, {
        seq: row.seq,
        epoch: this.timelineStore.getEpoch(agent.id),
        timestamp: row.timestamp,
      });
    }
  }

=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private notifyForegroundTurnWaiters(agentId: string, event: AgentStreamEvent): void {
    const turnId = getAgentStreamEventTurnId(event);
    if (turnId == null) {
      return;
    }

    const agent = this.agents.get(agentId);
    if (!agent) {
      return;
    }

    this.runs.notifyAgentWaiters(agent, event);
    this.logger.trace(
      {
        agentId,
        provider: event.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId,
        event,
      },
      "agent.manager.notify_waiters.coalesced",
    );
  }

  private async handleStreamEvent(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    options?: HandleStreamEventOptions,
  ): Promise<boolean> {
    const automaticOrigin = this.automaticResolutionOrigins.get(event);
    event = limitAgentStreamEventContent(event);
    const identified = attachManagedTurnIdentity(agent, event, options?.fromHistory === true);
    event = identified.event;
    if (automaticOrigin) this.automaticResolutionOrigins.set(event, automaticOrigin);
    const eventTurnId = identified.turnId;
    const isForegroundEvent = agent.activeForegroundTurnId === eventTurnId;
    this.traceHandleStreamEventStart(agent, event, eventTurnId, isForegroundEvent);
    if (
      eventTurnId &&
      isTurnTerminalEvent(event) &&
      this.runs.hasFinalizedTurn(agent, eventTurnId) &&
      this.runs.getTurnId(agent.id) !== eventTurnId
    ) {
      return false;
    }

    if (!options?.fromHistory) {
      if (streamEventRecordsActivity({ event, lifecycle: agent.lifecycle })) {
        this.touchUpdatedAt(agent);
      }
      if (this.agentStreamCoalescer.handle(agent.id, event)) {
        this.traceCoalescerBuffered(agent, event, eventTurnId);
        // A buffered chunk does not wait for this agent's commits. Waiting made every provider
        // delta its own commit and message whenever a slow journal read held the queue. Any
        // event that is not buffered flushes and drains below, so nothing overtakes the text.
        this.assertTimelineHealthy(agent.id);
        return false;
      }
      this.agentStreamCoalescer.flushFor(agent.id);
<<<<<<< HEAD
      await this.drainTimelineWrites(agent.id);
      this.assertTimelineHealthy(agent.id);
=======
      // A flushed chunk is committed and published before this event, e.g. a terminal status.
      await this.timeline.settled({ agentId: agent.id });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }

    let terminalDisposition: ActiveTurnTerminalDisposition = "untracked";
    if (isTurnTerminalEvent(event)) {
      terminalDisposition = this.applyActiveTurnTerminal(
        agent,
        eventTurnId,
        options?.fromHistory === true,
      );
    }

    await this.recordCostResult(agent, event, eventTurnId, options?.fromHistory);
    this.rememberMessageTurnResult(agent, event, eventTurnId, options?.fromHistory);
    const flags: StreamEventFlags = { shouldDispatchEvent: true, shouldNotifyWaiters: true };

    event = await this.recordStreamEvent({
      agent,
      event,
      options,
      isForegroundEvent,
      eventTurnId,
      terminalDisposition,
      flags,
    });

    let wakeQueuedFollowUp = false;
    if (isTurnTerminalEvent(event)) {
      wakeQueuedFollowUp = this.finalizeStreamTurn({
        agent,
        event,
        options,
        isForegroundEvent,
        eventTurnId,
        terminalDisposition,
      });
    }
    if (!options?.fromHistory && flags.shouldDispatchEvent) {
      this.dispatchStream(agent.id, this.withNextTurnPending(agent, event), {
        timestamp: new Date().toISOString(),
      });
    }
    if (wakeQueuedFollowUp) {
      this.queuedFollowUpHook?.onForegroundTurnFinalized(agent.id);
    }

    this.traceHandleStreamEventEnd(agent, event, eventTurnId, flags);

    return flags.shouldNotifyWaiters;
  }

<<<<<<< HEAD
  private costScope(agent: ActiveManagedAgent): string {
    if (agent.instanceId) return agent.instanceId;
    let scope = this.costScopes.get(agent.session);
    if (!scope) {
      scope = randomUUID();
      this.costScopes.set(agent.session, scope);
    }
    return scope;
  }

  private setCostWarning(agent: ActiveManagedAgent, warning?: string): void {
    if (warning)
      this.costWarningCounts.set(agent.id, (this.costWarningCounts.get(agent.id) ?? 0) + 1);
    if (!agent.costRecords) return;
    const records = { ...agent.costRecords };
    if (warning) records.billingWarning = warning;
    else delete records.billingWarning;
    // Invalidate an in-flight cost read before it can replace this warning.
    agent.costRecords = records;
  }

  private async saveCostSnapshot(agent: ActiveManagedAgent): Promise<boolean> {
    try {
      await this.persistSnapshot(agent);
      return true;
    } catch {
      this.setCostWarning(agent, "Cost storage failed. Accounting recovery is pending.");
      this.logger.warn({ agentId: agent.id }, "Session cost snapshot write failed");
      return false;
    }
  }

  private recordCostResult(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    eventTurnId: string | undefined,
    fromHistory: boolean | undefined,
  ): Promise<void> {
    // An event with no cost keeps its short path: extra awaits here delay the turn's idle state.
    if (!("usage" in event) || !event.usage)
      return this.writeCostResult(agent, event, eventTurnId, fromHistory);
    // A recovery checkpoint keeps the warning while this result is not yet written.
    this.costResultsInFlight.set(agent.id, (this.costResultsInFlight.get(agent.id) ?? 0) + 1);
    return this.writeCostResult(agent, event, eventTurnId, fromHistory).finally(() => {
      const left = (this.costResultsInFlight.get(agent.id) ?? 1) - 1;
      if (left > 0) this.costResultsInFlight.set(agent.id, left);
      else this.costResultsInFlight.delete(agent.id);
    });
  }

  private async writeCostResult(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    eventTurnId: string | undefined,
    fromHistory: boolean | undefined,
  ): Promise<void> {
    if (
      fromHistory ||
      !eventTurnId ||
      (event.type !== "turn_completed" && event.type !== "turn_failed") ||
      !event.usage
    )
      return;
    const scope = this.costScope(agent);
    const id = JSON.stringify([scope, eventTurnId]);
    const next = recordSessionCost(agent.costRecords, {
      provider: agent.provider,
      turnId: eventTurnId,
      instanceId: scope,
      accountId: this.sessionCostAccount(agent),
      usage: event.usage,
      at: new Date().toISOString(),
    });
    if (next === agent.costRecords || !next) return;
    agent.costRecords = next;
    const row = next.turns[id];
    event.usage.turnCostUsd = row.amountUsd;
    const entry: PendingSessionCost = {
      agentId: agent.id,
      provider: agent.provider,
      accountId: row.accountId,
      turnId: id,
      costUsd: row.amountUsd,
      at: row.at,
      cursors: next.cursors,
      revision: next.revision!,
    };
    let committed = !row.accountId;
    // Save the recovery entry before a snapshot can acknowledge the result.
    if (row.accountId) {
      try {
        await this.costOutbox.put(entry);
      } catch {
        this.setCostWarning(agent, "Cost recovery storage failed. Accounting recovery is pending.");
      }
    }
    if (row.accountId) {
      try {
        if (!this.pluginLifecycle) throw new Error("Cost billing is unavailable");
        const receipt = await this.pluginLifecycle.before("agent.cost_commit.before", entry);
        if (receipt.costCommitted !== true) throw new Error("API cost billing is unavailable");
        committed = true;
        this.setCostWarning(agent);
      } catch {
        this.setCostWarning(
          agent,
          "Billing write failed. Cost is saved; Accounting recovery is pending.",
        );
        this.logger.warn(
          { agentId: agent.id },
          "Account cost commit failed; retained for recovery",
        );
      }
    }
    const saved = await this.saveCostSnapshot(agent);
    if (committed && saved && row.accountId) {
      try {
        await this.costOutbox.remove(entry);
      } catch {
        this.setCostWarning(agent, "Cost recovery cleanup failed. Accounting recovery is pending.");
      }
    }
  }

  /** Retain the exact turn result before finalization publishes an idle state. */
  private rememberMessageTurnResult(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    turnId: string | undefined,
    fromHistory: boolean | undefined,
  ): void {
    if (fromHistory || !turnId || !isTurnTerminalEvent(event)) return;
    const result: WaitForAgentResult = {
      status: event.type === "turn_completed" ? "idle" : "error",
      permission: null,
      lastMessage: this.getLastAssistantMessageFromTimeline(
        this.timelineStore
          .getRows(agent.id)
          .filter((row) => row.turnId === turnId)
          .map((row) => row.item),
      ),
    };
    if (event.type === "turn_failed") result.error = event.error;
    else if (event.type === "turn_canceled") result.error = event.reason;
    this.messageTurnResults.set(JSON.stringify([agent.id, turnId]), result);
    if (this.messageTurnResults.size > 2000)
      this.messageTurnResults.delete(this.messageTurnResults.keys().next().value!);
=======
  private withNextTurnPending(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
  ): AgentStreamEvent {
    if (
      agent.pendingTurnClaim !== null &&
      (event.type === "turn_completed" || event.type === "turn_canceled")
    ) {
      return { ...event, nextTurnPending: true };
    }
    return event;
  }

  private finalizeStreamTurn(params: Omit<StreamEventDispatch, "flags">): boolean {
    const { agent, event, options, isForegroundEvent, eventTurnId, terminalDisposition } = params;
    // Keep the idle transition next to its state emission. A runtime refresh during the
    // timeline write must not publish the finish before we can supply its turn ID.
    if (
      event.type === "turn_completed" &&
      terminalDisposition !== "stale" &&
      !isForegroundEvent &&
      !agent.activeForegroundTurnId &&
      agent.lifecycle !== "idle" &&
      agent.pendingTurnClaim !== "replacement"
    ) {
      (agent as ActiveManagedAgent).lifecycle = agent.historySaveError ? "error" : "idle";
    }

    if (options?.fromHistory) return false;
    const settledTurnId =
      terminalDisposition !== "stale" ? (eventTurnId ?? randomUUID()) : undefined;
    if (settledTurnId) {
      agent.lastSettledTurnId = settledTurnId;
    }
    this.runs.settleTerminalRun(agent.id, eventTurnId, settledTurnId);
    if (isForegroundEvent) {
      return this.finalizeForegroundTurn(agent, eventTurnId);
    }
    if (terminalDisposition !== "stale" && !agent.activeForegroundTurnId) {
      // Publish autonomous readiness only after the tracked run has settled.
      this.emitState(agent, { finishedTurnId: eventTurnId });
    }
    return false;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private traceHandleStreamEventStart(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    turnId: string | undefined,
    isForegroundEvent: boolean,
  ): void {
    this.logger.trace(
      {
        agentId: agent.id,
        provider: event.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
        isForegroundEvent,
        event,
      },
      "agent.manager.handle_stream_event.start",
    );
  }

  private traceCoalescerBuffered(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    turnId: string | undefined,
  ): void {
    this.logger.trace(
      {
        agentId: agent.id,
        provider: event.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId,
        event,
      },
      "agent.manager.coalescer.buffer",
    );
  }

  private traceHandleStreamEventEnd(
    agent: ActiveManagedAgent,
    event: AgentStreamEvent,
    turnId: string | undefined,
    flags: StreamEventFlags,
  ): void {
    this.logger.trace(
      {
        agentId: agent.id,
        provider: event.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
        shouldDispatchEvent: flags.shouldDispatchEvent,
        shouldNotifyWaiters: flags.shouldNotifyWaiters,
        event,
      },
      "agent.manager.handle_stream_event.end",
    );
  }

<<<<<<< HEAD
  hasPendingSteer(agentId: string): boolean {
    return this.agents.get(agentId)?.session?.hasPendingSteer?.() ?? false;
  }

  // Claude can run an accepted steer as a separate autonomous turn.
  private readonly deferredSteerFinishes = new WeakMap<
    ActiveManagedAgent,
    { messageId: string; turnId: string }
  >();

  private recordOwnedFinish(
    agent: ActiveManagedAgent,
    turnId: string | undefined,
    reason: "finished" | "errored" | "stopped",
    foreground: boolean,
  ): Promise<void> | null {
    const deferred = this.deferredSteerFinishes.get(agent);
    // A provider can exit between turns, before the queued steer gets a turn ID.
    if (!turnId && reason !== "finished" && deferred) {
      turnId = deferred.turnId;
      foreground = false;
    }
    if (!turnId || !this.registry || (!foreground && !deferred)) return null;
    this.deferredSteerFinishes.delete(agent);
    let notice;
    try {
      notice = this.registry.getCached(agent.id)?.finishNotice;
    } catch {
      return null;
    }
    if (!notice || notice.status !== "armed") return null;
    if (!foreground && deferred?.messageId !== notice.messageId) return null;
    if (reason === "finished" && this.hasPendingSteer(agent.id)) {
      this.deferredSteerFinishes.set(agent, { messageId: notice.messageId, turnId });
      return null;
    }
    return this.registry
      .recordFinishNotice(
        agent.id,
        turnId,
        reason,
        sessionCost(agent.costRecords),
        this.getLastAssistantMessageFromTimeline(this.timelineStore.getItems(agent.id)),
      )
      .then(() => undefined);
  }

  private onCompletedWithOwnedFinish(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "turn_completed" }>;
    eventTurnId: string | undefined;
    isForegroundEvent: boolean;
    terminalDisposition: ActiveTurnTerminalDisposition;
  }): Promise<void> | undefined {
    const { agent, event, eventTurnId, isForegroundEvent, terminalDisposition } = params;
    const finish = () => {
      this.reportObservedLifecycle(agent, "ended", eventTurnId, isForegroundEvent);
      this.onStreamTurnCompleted({
        agent,
        event,
        eventTurnId,
        isForegroundEvent,
        terminalDisposition,
      });
    };
    const persist =
      terminalDisposition === "stale"
        ? null
        : this.recordOwnedFinish(agent, eventTurnId, "finished", isForegroundEvent);
    if (persist) return persist.then(finish);
    finish();
    return undefined;
  }

  private onFailedWithOwnedFinish(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "turn_failed" }>;
    eventTurnId: string | undefined;
    isForegroundEvent: boolean;
    terminalDisposition: ActiveTurnTerminalDisposition;
    options: HandleStreamEventOptions | undefined;
  }): Promise<void> {
    const { agent, event, eventTurnId, isForegroundEvent, terminalDisposition, options } = params;
    const finish = () => {
      this.reportObservedLifecycle(agent, "blocked", eventTurnId, isForegroundEvent);
      return this.onStreamTurnFailed({
        agent,
        event,
        eventTurnId,
        isForegroundEvent,
        terminalDisposition,
        options,
      });
    };
    const persist =
      terminalDisposition === "stale"
        ? null
        : this.recordOwnedFinish(agent, eventTurnId, "errored", isForegroundEvent);
    return persist ? persist.then(finish) : finish();
  }

  private dispatchStreamEventByType(params: {
=======
  private onStreamOptionsChanged(params: {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    agent: ActiveManagedAgent;
    patch: ProviderOptionsPatch;
    flags: StreamEventFlags;
  }): void {
    const { agent, patch, flags } = params;
    this.storeOptionsPatch({ agent, patch });
    this.updateEffectiveOptions({ agent, sent: {}, reported: patch });
    flags.shouldDispatchEvent = false;
    this.emitState(agent);
  }

  private onStreamThinkingOptionChanged(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "thinking_option_changed" }>;
    flags: StreamEventFlags;
  }): void {
    const { agent, event, flags } = params;
    agent.config.thinkingOptionId = event.thinkingOptionId ?? undefined;
    if (agent.runtimeInfo) {
      agent.runtimeInfo = {
        ...agent.runtimeInfo,
        thinkingOptionId: event.thinkingOptionId,
      };
    }
    flags.shouldDispatchEvent = false;
    this.emitState(agent);
  }

  /**
   * Applies the event by type, then stamps a completed turn's metrics, returning the event as
   * stamped. A live terminal event still ends the turn when its record fails to write.
   * In that case, the failure is logged.
   */
  private async recordStreamEvent(params: StreamEventDispatch): Promise<AgentStreamEvent> {
    const { agent, options, eventTurnId, terminalDisposition } = params;
    const event = withTurnMetrics(params);
    try {
      await this.dispatchStreamEventByType({ ...params, event });
      if (event.type === "turn_completed" && event.metrics && terminalDisposition !== "stale") {
        await this.timeline.stampTurnMetrics({ agentId: agent.id }, event.metrics, {
          turnId: event.turnId,
        });
      }
    } catch (error) {
      if (options?.fromHistory || !isTurnTerminalEvent(event)) throw error;
      this.logger.error(
        { err: error, agentId: agent.id, turnId: eventTurnId, eventType: event.type },
        "Failed to record how the turn ended",
      );
    }
    return event;
  }

  private dispatchStreamEventByType(params: StreamEventDispatch): Promise<void> | undefined {
    const { agent, event, options, isForegroundEvent, eventTurnId, terminalDisposition, flags } =
      params;
    switch (event.type) {
      case "host_public_baseline_transport":
        return this.onPublicBaselineTransport(agent, event, flags);
      case "thread_started":
        this.onStreamThreadStarted(agent);
        return undefined;
      case "usage_updated":
        agent.lastUsage = retainRecordedUsage(agent.lastUsage, event.usage);
        this.emitState(agent);
        return undefined;
      case "session_metrics_updated":
        // Clients read these from the agent snapshot; the event itself is not on the wire.
        agent.sessionMetrics = sanitizeAgentMetrics(event.metrics);
        flags.shouldDispatchEvent = false;
        this.emitState(agent);
        return undefined;
      case "mode_changed":
        this.applyObservedMode(agent, event.currentModeId);
        agent.availableModes = event.availableModes;
        if (agent.runtimeInfo) {
          agent.runtimeInfo = { ...agent.runtimeInfo, modeId: event.currentModeId };
        }
        this.refreshSessionPersistence(agent);
        flags.shouldDispatchEvent = false;
        this.emitState(agent);
        return undefined;
      case "model_changed":
        agent.runtimeInfo = event.runtimeInfo;
        agent.config.model = event.runtimeInfo.model ?? agent.config.model;
        if (!agent.persistence && event.runtimeInfo.sessionId) {
          agent.persistence = normalizePersistenceForConfig(
            { provider: agent.provider, sessionId: event.runtimeInfo.sessionId },
            agent.config,
          );
        }
        this.applyObservedMode(agent, event.runtimeInfo.modeId ?? agent.currentModeId);
        flags.shouldDispatchEvent = false;
        this.emitState(agent);
        return undefined;
      case "thinking_option_changed":
        this.onStreamThinkingOptionChanged({ agent, event, flags });
        return undefined;
      case "options_changed":
        this.onStreamOptionsChanged({ agent, patch: event.patch, flags });
        return undefined;
      case "timeline":
        return this.onStreamTimelineEvent({ agent, event, options, flags });
      case "turn_completed":
        return this.onCompletedWithOwnedFinish({
          agent,
          event,
          eventTurnId,
          terminalDisposition,
        });
      case "turn_failed":
        return this.onFailedWithOwnedFinish({
          agent,
          event,
          eventTurnId,
          isForegroundEvent,
          terminalDisposition,
          options,
        });
      case "turn_canceled":
        return this.onCanceledWithOwnedFinish({
          agent,
          event,
          eventTurnId,
          isForegroundEvent,
          terminalDisposition,
          options,
        });
      case "turn_started":
        this.onStreamTurnStarted({ agent, eventTurnId, isForegroundEvent, flags });
        return undefined;
      case "permission_requested":
<<<<<<< HEAD
        this.reportObservedLifecycle(agent, "needs-you", eventTurnId, isForegroundEvent);
        this.handlePermissionRequest(agent, event, flags, options);
        return undefined;
=======
        return this.onStreamPermissionRequested({ agent, event, options, flags });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      case "permission_resolved":
        this.onStreamPermissionResolved({ agent, event, options, flags });
        return undefined;
      default:
        return undefined;
    }
  }

  private onPublicBaselineTransport(
    agent: ActiveManagedAgent,
    event: Extract<AgentStreamEvent, { type: "host_public_baseline_transport" }>,
    flags: StreamEventFlags,
  ): undefined {
    flags.shouldDispatchEvent = false;
    flags.shouldNotifyWaiters = false;
    if (
      this.agents.get(agent.id) !== agent ||
      agent.session.id !== event.nativeSessionId ||
      !agent.runtimeInfo
    )
      return undefined;
    agent.runtimeInfo = {
      ...agent.runtimeInfo,
      extra: {
        ...agent.runtimeInfo.extra,
        hostPublicBaselineTransport: structuredClone(event.receipt),
      },
    };
    this.emitState(agent);
    return undefined;
  }

  private onStreamThreadStarted(agent: ActiveManagedAgent): void {
    const previousSessionId = agent.persistence?.sessionId ?? null;
    this.refreshSessionPersistence(agent);
    if (agent.persistence?.sessionId !== previousSessionId) {
      this.emitState(agent);
    }
    void this.refreshRuntimeInfo(agent);
  }

  private refreshSessionPersistence(agent: ActiveManagedAgent): void {
    const handle = agent.session.describePersistence();
    if (handle) {
      agent.persistence = normalizePersistenceForConfig(handle, agent.config);
    }
  }

  private async onStreamTimelineEvent(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "timeline" }>;
    options: HandleStreamEventOptions | undefined;
    flags: StreamEventFlags;
  }): Promise<void> {
    const { agent, event, options, flags } = params;

    flags.shouldDispatchEvent = false;
    flags.shouldNotifyWaiters = false;
    for (const item of projectAgentMessages(event.item)) {
      if (
        item.type === "user_message" &&
        item.clientMessageId &&
        (await this.reconcileSubmittedPromptEcho(agent, item, event.turnId))
      )
        continue;

      if (options?.fromHistory) {
<<<<<<< HEAD
        await this.recordTimeline(
          agent.id,
          item,
          event.timestamp ? { timestamp: event.timestamp } : undefined,
        );
        continue;
      }

      await this.recordAndDispatchTimelineItem(agent.id, item, event.provider, event.turnId);
      if (item.type === "user_message") {
        agent.lastUserMessageAt = new Date();
        this.emitState(agent);
      }
      flags.shouldNotifyWaiters = true;
=======
        await this.timeline.append({ agentId: agent.id }, [toTimelineEntry({ ...event, item })]);
        continue;
      }

      await this.recordAndDispatchTimelineItem(agent.id, item, event.provider, event.turnId, {
        delivery: options?.delivery,
        onRecorded: () => {
          flags.shouldNotifyWaiters = true;
        },
      });
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  /**
   * Decides what a completed turn shows and records it on the turn's footer row, so
   * the live event and a later timeline fetch agree.
   */
  private onStreamTurnCompleted(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "turn_completed" }>;
    eventTurnId: string | undefined;
    terminalDisposition: ActiveTurnTerminalDisposition;
  }): void {
    const { agent, event, eventTurnId, terminalDisposition } = params;
    this.logger.trace(
      {
        agentId: agent.id,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId: eventTurnId,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
      },
      "agent.manager.turn.completed",
    );
    if (terminalDisposition === "stale") return;
    if (event.usage) {
      agent.lastUsage = { ...agent.lastUsage, ...event.usage };
    }
    // If no usage on turn_completed, keep lastUsage as-is so context window
    // data accumulated during streaming isn't lost when the provider omits
    // it from the completion event.
    agent.lastError = agent.historySaveError;
    void this.refreshRuntimeInfo(agent);
  }

  private async onStreamTurnFailed(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "turn_failed" }>;
    eventTurnId: string | undefined;
    isForegroundEvent: boolean;
    terminalDisposition: ActiveTurnTerminalDisposition;
    options: { fromHistory?: boolean } | undefined;
  }): Promise<void> {
    const { agent, event, eventTurnId, isForegroundEvent, terminalDisposition, options } = params;
    this.logger.warn(
      {
        agentId: agent.id,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId: eventTurnId,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
        eventTurnId,
        error: event.error,
        code: event.code,
        diagnostic: event.diagnostic,
      },
      "handleStreamEvent: turn_failed",
    );
    if (terminalDisposition === "stale") return;
    if (!isForegroundEvent && !agent.activeForegroundTurnId) {
      agent.lifecycle = "error";
    }
    agent.lastError = event.error;
    this.resolvePendingPermissionsForAgent(agent, event.provider, options, "Turn failed");
    await this.appendSystemErrorTimelineMessage(
      agent,
      event.provider,
      this.formatTurnFailedMessage(event),
      options,
    );
<<<<<<< HEAD
    this.reconcilePermissionsAfterFailure(agent, event.provider, options);
    if (!isForegroundEvent && !agent.activeForegroundTurnId) {
      this.emitState(agent);
    }
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private onCanceledWithOwnedFinish(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "turn_canceled" }>;
    eventTurnId: string | undefined;
    isForegroundEvent: boolean;
    terminalDisposition: ActiveTurnTerminalDisposition;
    options: HandleStreamEventOptions | undefined;
  }): Promise<void> | undefined {
    const persist =
      params.terminalDisposition !== "stale" &&
      !params.agent.pendingReplacement &&
      params.event.reason !== "replace"
        ? this.recordOwnedFinish(
            params.agent,
            params.eventTurnId,
            "stopped",
            params.isForegroundEvent,
          )
        : null;
    if (persist) return persist.then(() => this.onStreamTurnCanceled(params));
    this.onStreamTurnCanceled(params);
    return undefined;
  }

  private onStreamTurnCanceled(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "turn_canceled" }>;
    eventTurnId: string | undefined;
    isForegroundEvent: boolean;
    terminalDisposition: ActiveTurnTerminalDisposition;
    options:
      | {
          fromHistory?: boolean;
        }
      | undefined;
  }): void {
    const { agent, event, eventTurnId, isForegroundEvent, terminalDisposition, options } = params;
    this.logger.trace(
      {
        agentId: agent.id,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId: eventTurnId,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
        eventTurnId,
      },
      "agent.manager.turn.canceled",
    );
    if (terminalDisposition === "stale") return;
    if (
      !isForegroundEvent &&
      !agent.activeForegroundTurnId &&
      agent.pendingTurnClaim !== "replacement"
    ) {
      agent.lifecycle = agent.historySaveError ? "error" : "idle";
    }
    agent.lastError = agent.historySaveError;
    this.resolvePendingPermissionsForAgent(agent, event.provider, options, "Interrupted");
  }

  private onStreamTurnStarted(params: {
    agent: ActiveManagedAgent;
    eventTurnId: string | undefined;
    isForegroundEvent: boolean;
    flags: StreamEventFlags;
  }): void {
    const { agent, eventTurnId, isForegroundEvent, flags } = params;
    this.logger.trace(
      {
        agentId: agent.id,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId: eventTurnId,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
      },
      "agent.manager.turn.started",
    );
    if (isForegroundEvent) {
      flags.shouldDispatchEvent = false;
      flags.shouldNotifyWaiters = false;
      return;
    }
    if (agent.activeForegroundTurnId) {
      flags.shouldDispatchEvent = false;
      flags.shouldNotifyWaiters = false;
      return;
    }
    this.runs.trackAutonomousRun(agent.id, eventTurnId ?? null);
    recordAcceptedLeadTurn(this, agent.id, "other", agent.internal);
    if (eventTurnId) {
      this.openActiveTurn(agent, eventTurnId, new Date());
    }
    agent.lastError = undefined;
    // Nobody read the agent, so an unread finish stays unread. Clearing it would make every
    // turn the agent starts on its own, such as a reaction to background output, notify again.
    if (agent.attention.requiresAttention && agent.attention.attentionReason === "error") {
      agent.attention = { requiresAttention: false };
    }
    agent.lifecycle = "running";
    this.emitState(agent);
  }

<<<<<<< HEAD
  /**
   * FIX-8 W3 (gate Z): a trusted plugin may answer a permission request before it is surfaced (Fulcra: an ordinary tool
   * call in an automatic mode -- Claude auto, Codex full-access -- on a session the controller does not own, with no
   * escalation reason). Answered that way it never becomes a pending permission: no attention, no client frame, no
   * waiter wake. If the answer cannot be delivered, the request is surfaced as usual.
   */
  private handlePermissionRequest(
    agent: ActiveManagedAgent,
    event: Extract<AgentStreamEvent, { type: "permission_requested" }>,
    flags: StreamEventFlags,
    options: { fromHistory?: boolean } | undefined,
  ): void {
    if (!options?.fromHistory && this.answerAutomatically(agent, event, flags)) return;
    this.onStreamPermissionRequested(agent, event);
  }

  private answerAutomatically(
    agent: ActiveManagedAgent,
    event: Extract<AgentStreamEvent, { type: "permission_requested" }>,
    flags: StreamEventFlags,
  ): boolean {
    const session = agent.session;
    const instanceId = agent.instanceId;
    const nativeSessionId = agent.runtimeInfo?.sessionId;
    const current = () =>
      this.agents.get(agent.id) === agent &&
      agent.session === session &&
      agent.instanceId === instanceId &&
      agent.runtimeInfo?.sessionId === nativeSessionId &&
      !agent.internal &&
      !agent.archivedAt &&
      !this.inFlightAgentCloses.has(agent.id) &&
      !this.mcpRefreshes.has(agent.id);
    if (agent.internal) return false;
    const audit = (decision: "allow" | "defer" | "failed") =>
      this.logger.info(
        permissionAudit(
          agent,
          event.request,
          event.request.id,
          decision,
          "trusted-automatic-permission",
          "daemon",
          this.permissionAuditName(agent),
        ),
        "Automatic permission decision",
      );
    if (!this.trustedPlugins.automaticPermission(agent, event.request)) {
      audit("defer");
      return false;
    }
    let pending = this.automaticPermissions.get(agent.id);
    if (!pending) this.automaticPermissions.set(agent.id, (pending = new Map()));
    const automatic = { current, completed: false };
    pending.set(event.request.id, automatic);
    flags.shouldDispatchEvent = false;
    flags.shouldNotifyWaiters = false;
    void Promise.resolve()
      .then(() => {
        // Revalidate after the async scheduling gap, with no await between the
        // final decision and dispatch to the captured provider session.
        if (!current()) {
          this.forgetAutomaticPermission(agent.id, event.request.id, automatic);
          return;
        }
        if (!this.trustedPlugins.automaticPermission(agent, event.request)) {
          audit("defer");
          this.forgetAutomaticPermission(agent.id, event.request.id, automatic);
          this.onStreamPermissionRequested(agent, event);
          return;
        }
        return Promise.resolve(
          session.respondToPermission(event.request.id, { behavior: "allow" }),
        ).then(() => {
          audit("allow");
          this.completeAutomaticPermission(agent, event.request.id, automatic, false);
          return undefined;
        });
      })
      .catch((error: unknown) => {
        audit("failed");
        const owns = this.forgetAutomaticPermission(agent.id, event.request.id, automatic);
        this.logger.warn(
          { err: error, agentId: agent.id },
          "Automatic permission answer failed; surfacing it",
        );
        if (owns && current()) this.onStreamPermissionRequested(agent, event);
      });
    return true;
  }

  private forgetAutomaticPermission(
    agentId: string,
    requestId: string,
    automatic: { current: () => boolean; completed: boolean },
  ): boolean {
    const pending = this.automaticPermissions.get(agentId);
    if (pending?.get(requestId) !== automatic) return false;
    pending.delete(requestId);
    if (pending.size === 0) this.automaticPermissions.delete(agentId);
    return true;
  }

  private completeAutomaticPermission(
    agent: ActiveManagedAgent,
    requestId: string,
    automatic: { current: () => boolean; completed: boolean },
    nativeResolution: boolean,
  ): void {
    const active = this.automaticPermissions.get(agent.id)?.get(requestId);
    if (active && active !== automatic) return;
    if (!automatic.current()) {
      // A late matching event still needs its original scope, even after the reply promise settled.
      if (nativeResolution) this.forgetAutomaticPermission(agent.id, requestId, automatic);
      return;
    }
    if (!nativeResolution) {
      try {
        if (agent.session.getPendingPermissions().some((request) => request.id === requestId))
          return;
      } catch {
        return;
      }
      if (automatic.completed) return;
    }
    automatic.completed = true;
    // Keep the completed token until a late native event, preserving automatic event suppression.
    if (nativeResolution) this.forgetAutomaticPermission(agent.id, requestId, automatic);
    agent.pendingPermissions.delete(requestId);
    this.refreshSessionPersistence(agent);
    this.emitState(agent);
  }

  private onStreamPermissionRequested(
    agent: ActiveManagedAgent,
    event: Extract<AgentStreamEvent, { type: "permission_requested" }>,
  ): void {
=======
  private async onStreamPermissionRequested(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "permission_requested" }>;
    options: HandleStreamEventOptions | undefined;
    flags: StreamEventFlags;
  }): Promise<void> {
    const { agent, event, options, flags } = params;
    if (!options?.fromHistory && (await this.answerWithToolPolicy(agent, event.request))) {
      flags.shouldDispatchEvent = false;
      flags.shouldNotifyWaiters = false;
      return;
    }

>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const hadPendingPermissions = agent.pendingPermissions.size > 0;
    agent.pendingPermissions.set(event.request.id, event.request);
    this.refreshSessionPersistence(agent);
    if (!hadPendingPermissions && raisesAttention(agent)) {
      this.broadcastAgentAttention(agent, "permission");
    }
    this.emitState(agent);
  }

  /**
   * Answers a request the agent's tool policy covers, before it becomes pending. Returns false when
   * a person has to decide, including when the provider rejects the policy's answer.
   */
  private async answerWithToolPolicy(
    agent: ActiveManagedAgent,
    request: AgentPermissionRequest,
  ): Promise<boolean> {
    const response = answerFromToolPolicy(agent.config.toolPolicy, request);
    if (!response) return false;
    const details = {
      agentId: agent.id,
      provider: agent.provider,
      requestId: request.id,
      kind: request.kind,
      name: request.name,
      mcp: request.mcp,
      behavior: response.behavior,
    };
    agent.policyAnsweredPermissions.add(request.id);
    try {
      // Not `respondToPermission`: it republishes the provider's pending requests, which would show
      // clients the other requests still queued behind this one.
      const result = await agent.session.respondToPermission(request.id, response);
      this.logger.info(details, "Answered permission request from tool policy");
      if (request.kind === "plan" || request.kind === "mode") {
        this.applyObservedMode(agent, await agent.session.getCurrentMode());
        this.emitState(agent);
      }
      if (result?.followUpPrompt) {
        void startAgentRun(this, agent.id, result.followUpPrompt, this.logger, {
          replaceRunning: true,
        }).catch((error) => this.logger.warn({ ...details, err: error }, "Follow-up failed"));
      }
      return true;
    } catch (error) {
      agent.policyAnsweredPermissions.delete(request.id);
      this.logger.warn(
        { ...details, err: error },
        "Failed to answer permission request from tool policy",
      );
      // A closed agent has nobody left to ask.
      return this.agents.get(agent.id) !== agent;
    }
  }

  /**
   * A request raised while the session opened never arrives as an event. Takes the ones the tool
   * policy covers off the pending list, to be delivered once the manager is listening: answering
   * earlier would let the turn ask again with nobody there to hear it.
   */
  private holdToolPolicyRequests(agent: ActiveManagedAgent): AgentPermissionRequest[] {
    if (this.historySessions.has(agent.session)) return [];
    const held = Array.from(agent.pendingPermissions.values()).filter(
      (request) => answerFromToolPolicy(agent.config.toolPolicy, request) !== null,
    );
    for (const request of held) agent.pendingPermissions.delete(request.id);
    return held;
  }

  private async withInheritedToolPolicy(
    config: AgentSessionConfig,
    labels: Record<string, string> | undefined,
  ): Promise<AgentSessionConfig> {
    const parentId = getParentAgentIdFromLabels(labels);
    if (!parentId) return config;
    const parent = this.agents.get(parentId) ?? (await this.registry?.get(parentId));
    const toolPolicy = inheritToolPolicy(
      config.toolPolicy,
      parent?.config?.toolPolicy ?? undefined,
    );
    return toolPolicy ? { ...config, toolPolicy } : config;
  }

  private onStreamPermissionResolved(params: {
    agent: ActiveManagedAgent;
    event: Extract<AgentStreamEvent, { type: "permission_resolved" }>;
    options: { fromHistory?: boolean } | undefined;
    flags: StreamEventFlags;
  }): void {
    const { agent, event, options, flags } = params;
    const automatic =
      this.automaticResolutionOrigins.get(event) ??
      this.automaticPermissions.get(agent.id)?.get(event.requestId);
    if (automatic) {
      this.completeAutomaticPermission(agent, event.requestId, automatic, true);
      flags.shouldDispatchEvent = false;
      flags.shouldNotifyWaiters = false;
      return;
    }
    agent.pendingPermissions.delete(event.requestId);
    this.refreshSessionPersistence(agent);
    if (agent.policyAnsweredPermissions.delete(event.requestId)) {
      flags.shouldDispatchEvent = false;
      flags.shouldNotifyWaiters = false;
      return;
    }
    if (!options?.fromHistory && agent.inFlightPermissionResponses.has(event.requestId)) {
      agent.bufferedPermissionResolutions.set(event.requestId, event);
      flags.shouldDispatchEvent = false;
      return;
    }
    this.emitState(agent);
  }

  private reconcilePermissionsAfterFailure(
    agent: ActiveManagedAgent,
    provider: AgentProvider,
    options: { fromHistory?: boolean } | undefined,
  ): void {
    let pending: AgentPermissionRequest[];
    try {
      pending = agent.session.getPendingPermissions();
    } catch {
      // Unknown provider state cannot authorize fake resolutions or hide an outstanding approval.
      this.logger.warn(
        { agentId: agent.id },
        "Provider pending permissions unavailable after failed turn; retaining projection",
      );
      return;
    }
    this.resolvePendingPermissionsForAgent(
      agent,
      provider,
      options,
      "Turn failed",
      new Set(pending.map((request) => request.id)),
    );
    for (const request of pending) {
      const automatic = this.automaticPermissions.get(agent.id)?.get(request.id);
      if (automatic && !automatic.completed && automatic.current()) continue;
      if (!agent.pendingPermissions.has(request.id))
        this.onStreamPermissionRequested(agent, {
          type: "permission_requested",
          provider,
          request,
        });
    }
    this.refreshSessionPersistence(agent);
  }

  private resolvePendingPermissionsForAgent(
    agent: ActiveManagedAgent,
    provider: AgentProvider,
    options: { fromHistory?: boolean } | undefined,
    message: string,
    retain?: ReadonlySet<string>,
  ): void {
    for (const [requestId] of agent.pendingPermissions) {
      if (retain?.has(requestId)) continue;
      agent.pendingPermissions.delete(requestId);
      if (!options?.fromHistory) {
        this.dispatchStream(agent.id, {
          type: "permission_resolved",
          provider,
          requestId,
          resolution: { behavior: "deny", message },
        });
      }
    }
  }

  private async recordAndDispatchTimelineItem(
    agentId: string,
    item: AgentTimelineItem,
    provider: AgentProvider,
    turnId?: string,
<<<<<<< HEAD
    options?: { providerMessageId?: string },
  ): Promise<AgentStreamEvent> {
    const row = await this.recordTimeline(agentId, item, { ...options, turnId });
=======
    options?: {
      providerMessageId?: string;
      providerPromptText?: string;
      rejected?: boolean;
      notifyWaiters?: boolean;
      onRecorded?: () => void;
      delivery?: TimelineDelivery;
    },
  ): Promise<void> {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const event: AgentStreamEvent = {
      type: "timeline",
      item,
      provider,
      ...(turnId !== undefined ? { turnId } : {}),
    };
    const result = await this.timeline.ingest(
      { agentId },
      {
        item,
        provider,
        ...(turnId !== undefined ? { turnId } : {}),
        ...(options?.providerMessageId ? { providerMessageId: options.providerMessageId } : {}),
        ...(options?.providerPromptText !== undefined
          ? { providerPromptText: options.providerPromptText }
          : {}),
        ...(options?.rejected ? { rejected: true } : {}),
      },
      {
        delivery: options?.delivery,
        publish: (commit) => {
          options?.onRecorded?.();
          this.publishTimelineEvent(agentId, event, commit);
          if (options?.notifyWaiters) this.notifyForegroundTurnWaiters(agentId, event);
          if (item.type === "user_message") {
            const agent = this.agents.get(agentId);
            if (agent) {
              agent.lastUserMessageAt = new Date();
              this.emitState(agent);
            }
          }
          if (
            item.type === "tool_call" &&
            item.status === "completed" &&
            item.detail?.type === "shell" &&
            commandMayHaveChangedExternalState(item.detail.command)
          ) {
            const agent = this.agents.get(agentId);
            if (agent) {
              this.onWorkspaceStateMayHaveChanged?.({ cwd: agent.cwd });
            }
          }
        },
      },
    );
    this.reportUnpublished(agentId, result);
  }

<<<<<<< HEAD
=======
  private publishTimelineEvent(agentId: string, event: AgentStreamEvent, commit: TimelineCommit) {
    this.dispatchStream(agentId, event, {
      seq: commit.row.seq,
      epoch: commit.epoch,
      retirementCount: commit.retirementCount,
      timestamp: commit.row.timestamp,
    });
  }

  /** Only the live session marks a child running; any report that ends or removes it unmarks it. */
  private publishProviderSubagent(event: ProviderSubagentStoreEvent): void {
    if (event.type === "remove") {
      this.unmarkProviderSubagentRunning(event.parentAgentId, event.subagentId);
    } else if (event.type === "upsert" && event.subagent.status !== "running") {
      this.unmarkProviderSubagentRunning(event.subagent.parentAgentId, event.subagent.id);
    }
    this.dispatch({ type: "provider_subagent", event });
  }

  private markProviderSubagentRunning(parentAgentId: string, subagentId: string): void {
    const running = this.runningProviderSubagents.get(parentAgentId) ?? new Set<string>();
    this.runningProviderSubagents.set(parentAgentId, running.add(subagentId));
  }

  private unmarkProviderSubagentRunning(parentAgentId: string, subagentId: string): void {
    const running = this.runningProviderSubagents.get(parentAgentId);
    if (!running?.delete(subagentId) || running.size > 0) return;
    this.runningProviderSubagents.delete(parentAgentId);
  }

  /** Children spawned by retired tool calls leave with them, before clients learn of the retirement. */
  private publishRetirement(agentId: string, commit: TimelineRetirementCommit): void {
    for (const subagentId of commit.retiredChildIds) {
      this.publishProviderSubagent({ type: "remove", parentAgentId: agentId, subagentId });
    }
    this.dispatch({
      type: "timeline_retirement",
      agentId,
      epoch: commit.epoch,
      seq: commit.retirement.seq,
      retireFromSeq: commit.retirement.retireFromSeq,
      retirementCount: commit.retirementCount,
    });
  }

  /** A commit whose publication threw stays committed; the failure is logged, not retried. */
  private reportUnpublished(
    agentId: string,
    result: TimelineIngestResult | TimelineAppendResult,
  ): void {
    if (result.kind === "unpublished") {
      this.logger.error(
        { err: result.error, agentId },
        "Failed to publish committed timeline item",
      );
    }
  }

  /** For writes that must not be awaited at the call site; `flush()` still drains them. */
  private trackTimelineWrite(agentId: string, write: Promise<unknown>): void {
    this.trackBackgroundTask(
      write.then(
        () => undefined,
        (err: unknown) => {
          this.logger.error({ err, agentId }, "Failed to record timeline item");
          this.reportHistorySaveFailure(agentId, err);
        },
      ),
    );
  }

  /**
   * Surfaces an unsaved history item as an agent error. A running turn ends in the error
   * lifecycle (see `historySaveError`); an idle agent enters it now.
   */
  private reportHistorySaveFailure(agentId: string, err: unknown): void {
    const agent = this.agents.get(agentId);
    if (!agent) return;
    const reason = err instanceof Error ? err.message : String(err);
    agent.historySaveError = `${HISTORY_SAVE_ERROR_PREFIX}: ${reason}`;
    agent.lastError = agent.historySaveError;
    if (agent.lifecycle === "idle") {
      (agent as ActiveManagedAgent).lifecycle = "error";
      agent.lastSettledTurnId = randomUUID();
    }
    this.emitState(agent);
  }

>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private async recordSubmittedPrompt(
    agent: ActiveManagedAgent,
    prompt: AgentPromptInput,
    clientMessageId: string,
    outcome: "accepted" | "rejected",
<<<<<<< HEAD
    options?: { messageId?: string; providerMessageId?: string; turnId?: string },
  ): Promise<void> {
=======
    options?: {
      messageId?: string;
      providerMessageId?: string;
      providerPromptText?: string;
      turnId?: string;
      uploadedImages?: readonly UploadedImage[];
      uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>;
    },
  ): Promise<void> {
    const images = options?.uploadedImages ? [...options.uploadedImages] : [];
    const perMessageImages = options?.uploadedImagesByMessageId;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    const items = projectAgentMessages({
      type: "user_message",
      text: submittedPromptText(prompt),
      clientMessageId,
      ...(images.length > 0 && !perMessageImages ? { images } : {}),
    });
    const providerPromptText = options?.providerPromptText ?? renderProviderPromptText(prompt);
    const writes: Promise<void>[] = [];
    for (const item of items) {
      // Human attempts stay in history on rejection; delivery notifications require acceptance.
      if (outcome === "rejected" && item.type !== "user_message") continue;
<<<<<<< HEAD
      await this.recordSubmittedPromptItem(agent, item, options);
=======
      const submittedItem = formatSubmittedTimelineItem({
        item,
        clientMessageId,
        messageId: options?.messageId,
        perMessageImages,
      });
      writes.push(
        this.recordSubmittedPromptItem(agent, submittedItem, {
          ...options,
          ...(submittedItem.type === "user_message" ? { providerPromptText } : {}),
          ...(outcome === "rejected" ? { rejected: true } : {}),
        }),
      );
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
    await Promise.all(writes);
  }

<<<<<<< HEAD
  private async recordSubmittedPromptItem(
    agent: ActiveManagedAgent,
    item: AgentTimelineItem,
    options?: { providerMessageId?: string; turnId?: string },
  ): Promise<void> {
    if (
      item.type === "user_message" &&
      item.clientMessageId &&
      this.timelineStore.getSubmittedUserMessage(agent.id, item.clientMessageId)
    )
      return;
    this.touchUpdatedAt(agent);
    if (item.type === "user_message") agent.lastUserMessageAt = new Date();
    await this.recordAndDispatchTimelineItem(
      agent.id,
      item,
      agent.provider,
      options?.turnId,
      options,
    );
  }

=======
  /** A prompt already recorded under its `clientMessageId` is not recorded again. */
  private recordSubmittedPromptItem(
    agent: ActiveManagedAgent,
    item: AgentTimelineItem,
    options?: {
      providerMessageId?: string;
      providerPromptText?: string;
      rejected?: boolean;
      turnId?: string;
    },
  ): Promise<void> {
    return this.recordAndDispatchTimelineItem(agent.id, item, agent.provider, options?.turnId, {
      ...(options?.providerMessageId ? { providerMessageId: options.providerMessageId } : {}),
      ...(options?.providerPromptText !== undefined
        ? { providerPromptText: options.providerPromptText }
        : {}),
      ...(options?.rejected ? { rejected: true } : {}),
      onRecorded: () => {
        this.touchUpdatedAt(agent);
      },
    });
  }

  /** Returns whether the echo belongs to a prompt Paseo submitted, which it records only once. */
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  private async reconcileSubmittedPromptEcho(
    agent: ActiveManagedAgent,
    item: Extract<AgentTimelineItem, { type: "user_message" }>,
    turnId?: string,
<<<<<<< HEAD
  ): Promise<AgentTimelineRow | null> {
    const { clientMessageId, messageId } = item;
    if (!clientMessageId) return null;
    let existing = this.timelineStore.getSubmittedUserMessage(agent.id, clientMessageId);
    if (!existing) {
=======
    providerMessageId = item.messageId,
  ): Promise<boolean> {
    const { clientMessageId } = item;
    if (!clientMessageId) return false;
    const scope: TimelineScope = { agentId: agent.id };
    const existing = await this.timeline.findSubmittedPrompt(scope, clientMessageId);
    if (!existing) {
      const pending = this.pendingSubmittedPrompts.get(clientMessageId);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      await this.recordSubmittedPromptItem(
        agent,
        {
          ...item,
          text: pending ? pending.displayText : item.text,
          messageId: clientMessageId,
        },
        {
          ...(providerMessageId ? { providerMessageId } : {}),
          providerPromptText: item.text,
          ...(turnId ? { turnId } : {}),
        },
      );
      return true;
    }
<<<<<<< HEAD
    if (!existing || existing.item.type !== "user_message") return null;
    if (messageId) {
      await this.queueTimelineWrite(agent.id, async () => {
        await this.durableTimelineStore?.updateCommittedRow(agent.id, {
          ...existing!,
          providerMessageId: messageId,
        });
        this.timelineStore.enrichSubmittedUserMessage(agent.id, clientMessageId, messageId);
=======
    if (existing.item.type !== "user_message") return false;
    if (providerMessageId) {
      await this.timeline.attachProviderMessageId(scope, clientMessageId, providerMessageId, {
        providerPromptText: item.text,
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      });
    }
    return true;
  }

  private async appendSystemErrorTimelineMessage(
    agent: ActiveManagedAgent,
    provider: AgentProvider,
    message: string,
    options?: { fromHistory?: boolean },
  ): Promise<void> {
    if (options?.fromHistory) {
      return;
    }

    const normalized = message.trim();
    if (!normalized) {
      return;
    }

    const text = `${SYSTEM_ERROR_PREFIX} ${normalized}`;
    const lastItem = await this.timeline.lastItem({ agentId: agent.id });
    if (lastItem?.type === "assistant_message" && lastItem.text === text) {
      return;
    }

    const item: AgentTimelineItem = { type: "assistant_message", text };
<<<<<<< HEAD
    const row = await this.recordTimeline(agent.id, item);
    this.dispatchStream(
      agent.id,
      {
        type: "timeline",
        item,
        provider,
      },
      {
        seq: row.seq,
        epoch: this.timelineStore.getEpoch(agent.id),
        timestamp: row.timestamp,
      },
    );
=======
    await this.recordAndDispatchTimelineItem(agent.id, item, provider);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private formatTurnFailedMessage(
    event: Extract<AgentStreamEvent, { type: "turn_failed" }>,
  ): string {
    const base = event.error.trim();
    const parts = [base.length > 0 ? base : "Provider run failed"];
    const code = event.code?.trim();
    if (code) {
      parts.push(`code: ${code}`);
    }
    const diagnostic = event.diagnostic?.trim();
    if (diagnostic && diagnostic !== base) {
      parts.push(diagnostic);
    }
    return parts.join("\n\n");
  }

<<<<<<< HEAD
  private recordTimeline(
    agentId: string,
    item: AgentTimelineItem,
    options?: { timestamp?: string; providerMessageId?: string; turnId?: string },
  ): Promise<AgentTimelineRow> {
    const input = structuredClone({ item: limitAgentTimelineItemContent(item), options });
    if (!this.durableTimelineStore) {
      return Promise.resolve(this.timelineStore.append(agentId, input.item, input.options));
    }
    return this.queueTimelineWrite(agentId, async () => {
      const row: AgentTimelineRow = {
        ...input.options,
        item: input.item,
        seq: this.timelineStore.getNextSeq(agentId),
        timestamp: input.options?.timestamp ?? new Date().toISOString(),
      };
      await this.durableTimelineStore?.bulkInsert(agentId, [row]);
      return this.timelineStore.append(agentId, input.item, {
        ...input.options,
        timestamp: row.timestamp,
      });
    });
  }

  private queueTimelineWrite<T>(agentId: string, operation: () => Promise<T>): Promise<T> {
    const task = (this.timelineWrites.get(agentId) ?? Promise.resolve()).then(() => {
      if (this.timelineFailures.has(agentId)) throw this.timelineFailures.get(agentId);
      return operation();
    });
    const settled = task.then(
      () => undefined,
      (error) => {
        this.timelineFailures.set(agentId, error);
        this.logger.error({ err: error, agentId }, "Failed to commit timeline");
        const agent = this.agents.get(agentId);
        if (agent) {
          agent.lifecycle = "error";
          agent.lastError = error instanceof Error ? error.message : "Timeline commit failed";
          this.emitState(agent);
        }
      },
    );
    this.timelineWrites.set(agentId, settled);
    void settled.then(() => {
      if (this.timelineWrites.get(agentId) === settled) this.timelineWrites.delete(agentId);
      return undefined;
    });
    this.trackBackgroundTask(settled);
    return task;
  }

  private async drainTimelineWrites(agentId: string): Promise<void> {
    while (this.timelineWrites.has(agentId) || this.coalescedTimelineWrites.has(agentId)) {
      await Promise.all([
        this.timelineWrites.get(agentId),
        this.coalescedTimelineWrites.get(agentId),
      ]);
    }
  }

  private assertTimelineHealthy(agentId: string): void {
    if (this.timelineFailures.has(agentId)) throw this.timelineFailures.get(agentId);
  }

  /**
   * Starts the display-only process sample for providers that expose a process and have no task
   * protocol of their own (Codex). Opt-in: the daemon starts it at boot; tests build managers
   * without it.
   */
  startBackgroundWorkSampling(options?: Partial<BackgroundWorkSamplerOptions>): void {
    this.sessionResources?.start();
    if (this.backgroundWorkSampler) return;
    this.backgroundWorkSampler = new BackgroundWorkSampler({
      listTargets: () =>
        [...this.agents.values()].flatMap((agent) => {
          // Claude publishes its own task protocol. Its PID is exposed for resource ownership only.
          if (agent.provider === "claude") return [];
          const pid = agent.session.getProcessId?.() ?? null;
          return pid === null ? [] : [{ agentId: agent.id, pid, idle: agent.lifecycle === "idle" }];
        }),
      onChange: (agentId, work) => {
        const agent = this.agents.get(agentId);
        if (agent) this.applyBackgroundWork(agent, work);
      },
      ...options,
    });
    this.backgroundWorkSampler.start();
  }

  stopBackgroundWorkSampling(): void {
    this.backgroundWorkSampler?.stop();
    this.backgroundWorkSampler = null;
  }

  /**
   * Records the session's display-only background-job count and re-publishes the snapshot. It
   * deliberately leaves lifecycle, turns and waiters alone (background-work/authority-fence.test.ts).
   */
  applyBackgroundWork(agent: ManagedAgent, next: AgentBackgroundWork | null): void {
    const current = agent.backgroundWork ?? null;
    const normalized = next && next.count > 0 ? next : null;
    if (isSameBackgroundWork(current, normalized)) return;
    agent.backgroundWork = normalized;
    this.emitState(agent, { persist: false });
  }

  private emitState(agent: ManagedAgent, options?: { persist?: boolean }): void {
=======
  private emitState(
    agent: ManagedAgent,
    options?: { persist?: boolean; finishedTurnId?: string },
  ): void {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    // Keep attention as an edge-triggered unread signal, not a level signal.
    this.checkAndSetAttention(agent, options?.finishedTurnId);
    if (options?.persist !== false) {
      this.enqueueBackgroundPersist(agent);
    }

<<<<<<< HEAD
    this.syncFeaturesFromSession(agent);
    this.scheduleNativeMessages(agent.id);
    this.idleSleep.observe(agent.id, agent.lifecycle === "idle" && !agent.internal);
=======
    this.syncControls(agent);
>>>>>>> refs/remotes/upstream/tags/v0.22.4

    this.logger.trace(
      {
        agentId: agent.id,
        provider: agent.provider,
        sessionId: agent.persistence?.sessionId ?? undefined,
        turnId: agent.activeForegroundTurnId ?? undefined,
        lifecycle: agent.lifecycle,
        activeForegroundTurnId: agent.activeForegroundTurnId,
        pendingPermissions: agent.pendingPermissions.size,
        persist: options?.persist !== false,
      },
      "agent.manager.emit_state",
    );

    this.dispatch({
      type: "agent_state",
      agent: { ...agent },
    });
  }

  private syncControls(agent: ManagedAgent): void {
    if ("session" in agent && agent.session?.controls) {
      agent.controls = agent.session.controls;
    }
  }

  private checkAndSetAttention(agent: ManagedAgent, finishedTurnId?: string): void {
    const previousStatus = this.previousStatuses.get(agent.id);
    const currentStatus = agent.lifecycle;

    // Track the new status
    this.previousStatuses.set(agent.id, currentStatus);

    if (!raisesAttention(agent)) {
      return;
    }

    if (previousStatus !== "error" && currentStatus === "error") {
      this.raiseErrorAttention(agent);
      return;
    }

    const finished = previousStatus === "running" && currentStatus === "idle";
    if (agent.attention.requiresAttention) {
      // The unread finish stays the same; the notifier knows whether the user was told about it.
      if (finished && agent.attention.attentionReason === "finished") {
        this.broadcastAgentAttention(agent, "finished", finishedTurnId);
      }
      return;
    }

    if (finished) {
      agent.attention = {
        requiresAttention: true,
        attentionReason: "finished",
        attentionTimestamp: new Date(),
      };
      this.broadcastAgentAttention(agent, "finished", finishedTurnId);
    }
  }

  // The failed state is only shown while error attention is unread, so every new failure raises
  // it, including one that keeps the lifecycle at "error". An error outranks an unread finish,
  // which would otherwise make the failure look green.
  private raiseErrorAttention(agent: ManagedAgent): void {
    if (!raisesAttention(agent)) {
      return;
    }
    if (agent.attention.requiresAttention && agent.attention.attentionReason !== "finished") {
      return;
    }
    agent.attention = {
      requiresAttention: true,
      attentionReason: "error",
      attentionTimestamp: new Date(),
    };
    this.broadcastAgentAttention(agent, "error");
  }

  private enqueueBackgroundPersist(agent: ManagedAgent): void {
    const task = this.persistSnapshot(agent).catch((err) => {
      this.logger.error({ err, agentId: agent.id }, "Failed to persist agent snapshot");
    });
    this.trackBackgroundTask(task);
  }

  private trackBackgroundTask(task: Promise<void>): void {
    this.backgroundTasks.add(task);
    void task.finally(() => {
      this.backgroundTasks.delete(task);
    });
  }

  private trackAgentRegistrationOperation<T>(result: Promise<T>): Promise<T> {
    const settled = result.then(
      () => undefined,
      () => undefined,
    );
    this.agentRegistrationTasks.add(settled);
    void settled.then(() => {
      this.agentRegistrationTasks.delete(settled);
      return undefined;
    });
    return result;
  }

  /**
   * Flush any background persistence work (best-effort).
   */
  async flush(): Promise<void> {
    await this.flushTasks({ includeAgentRegistrations: false });
  }

  /**
   * Flush persistence and agent registrations that crossed the synchronous
   * shutdown barrier. Those registrations own provider sessions until they
   * either install them or close them.
   */
  async flushForShutdown(): Promise<void> {
    this.stopBackgroundWorkSampling();
    await this.sessionResources?.stop();
    await this.flushTasks({ includeAgentRegistrations: true });
  }

  private async flushTasks(options: { includeAgentRegistrations: boolean }): Promise<void> {
    this.agentStreamCoalescer.flushAll();
    // Drain tasks, including tasks spawned while awaiting.
    while (
      this.backgroundTasks.size > 0 ||
      (options.includeAgentRegistrations && this.agentRegistrationTasks.size > 0)
    ) {
      const pending = options.includeAgentRegistrations
        ? [...this.backgroundTasks, ...this.agentRegistrationTasks]
        : [...this.backgroundTasks];
      await Promise.allSettled(pending);
    }
  }

  private broadcastAgentAttention(
    agent: ManagedAgent,
    reason: "finished" | "error" | "permission",
    finishedTurnId?: string,
  ): void {
    if (isDelegatedAgent(agent)) {
      return;
    }

    // A handoff and the final reply can share one unread timestamp. Save the
    // notification for the reply, without changing unread state or worker delivery.
    // Independent background tasks and PR watches stay outside #13128 suppression.
    if (reason === "finished" && (this.awaitedAgents?.awaitedCount(agent.id) ?? 0) > 0) {
      return;
    }

    this.onAgentAttention?.({
      agentId: agent.id,
      provider: agent.provider,
      reason,
      ...(finishedTurnId === undefined ? {} : { finishedTurnId }),
      attentionTimestamp: agent.attention.requiresAttention
        ? agent.attention.attentionTimestamp
        : null,
    });
  }

  private automaticLimitAccount(agentId: string): string | null {
    const agent = this.agents.get(agentId);
    try {
      const account = agent?.session?.limitResumeAccountBinding?.();
      return typeof account === "string" && account ? `${agent!.provider}:${account}` : null;
    } catch {
      return null;
    }
  }

  private dispatchStream(
    agentId: string,
    event: AgentStreamEvent,
    metadata?: {
      seq?: number;
      epoch?: string;
      retirementCount?: number;
      timestamp?: string;
    },
  ): void {
    if (event.type === "timeline") {
      event = {
        ...event,
        item: limitAgentTimelineItemContent(event.item),
      };
    }
    const agent = this.agents.get(agentId);
    if (event.type === "turn_started") {
      this.automaticInputLimits.clear(agentId);
      this.enforceWorkTurnLimit(agentId);
    } else if (event.type === "turn_failed")
      this.automaticInputLimits.observe(agentId, {
        failed: [event.error, event.code, event.diagnostic].filter(Boolean).join(" "),
        account: this.automaticLimitAccount(agentId),
      });
    else if (event.type === "turn_completed") {
      this.automaticInputLimits.observe(agentId, {
        assistant: this.getLastAssistantMessageFromTimeline(this.timelineStore.getItems(agentId)),
        account: this.automaticLimitAccount(agentId),
      });
      this.observeStopRepeat(agentId);
    }
    this.logger.trace(
      {
        agentId,
        provider: event.provider,
        sessionId: agent?.persistence?.sessionId ?? undefined,
        turnId: getAgentStreamEventTurnId(event),
        metadata,
        event,
      },
      "agent.manager.dispatch_stream",
    );
    this.dispatch({ type: "agent_stream", agentId, event, ...metadata });
    if (this.pluginLifecycle && agent && !agent.internal && event.type !== "timeline") {
      publishAgentStream(
        this.pluginLifecycle,
        describeHookAgent({
          ...agent,
          title: agent.config.title,
          accountId: agent.session?.limitResumeAccountBinding?.()?.replace(/^pool:/, ""),
        }),
        event,
        // FULCRA: only a turn end carries the timeline (report-up reads the last answer); other events read none.
        event.type === "turn_completed" ||
          event.type === "turn_failed" ||
          event.type === "turn_canceled"
          ? this.timelineStore.getItems(agentId)
          : [],
        metadata?.epoch && metadata.seq !== undefined
          ? {
              id: `${metadata.epoch}:${metadata.seq}`,
              at: metadata.timestamp ?? new Date().toISOString(),
            }
          : undefined,
      );
    }
  }

  private dispatch(event: AgentManagerEvent): void {
    for (const subscriber of this.subscribers) {
      if (
        subscriber.agentId &&
        (event.type === "agent_stream" || event.type === "agent_removed") &&
        subscriber.agentId !== event.agentId
      ) {
        continue;
      }
      if (
        subscriber.agentId &&
        (event.type === "background_work" || event.type === "waiting_on") &&
        subscriber.agentId !== event.agentId
      ) {
        continue;
      }
      if (
        subscriber.agentId &&
        event.type === "agent_state" &&
        subscriber.agentId !== event.agent.id
      ) {
        continue;
      }
      if (
        subscriber.agentId &&
        event.type === "provider_subagent" &&
        subscriber.agentId !==
          (event.event.type === "upsert"
            ? event.event.subagent.parentAgentId
            : event.event.parentAgentId)
      ) {
        continue;
      }
      // Global subscribers (no agentId) skip internal agents unless they opted in.
      if (
        !subscriber.agentId &&
        !subscriber.includeInternal &&
        this.eventBelongsToInternalAgent(event)
      ) {
        continue;
      }
      this.trustedPlugins.daemon(() => subscriber.callback(event));
    }
  }

  private eventBelongsToInternalAgent(event: AgentManagerEvent): boolean {
    if (event.type === "agent_state") return event.agent.internal === true;
    if (event.type === "agent_removed") return event.internal;
    if (event.type === "agent_stream") return this.agents.get(event.agentId)?.internal === true;
    if (event.type === "background_work" || event.type === "waiting_on")
      return this.agents.get(event.agentId)?.internal === true;
    if (event.type !== "provider_subagent") return false;
    const parentAgentId =
      event.event.type === "upsert"
        ? event.event.subagent.parentAgentId
        : event.event.parentAgentId;
    return this.agents.get(parentAgentId)?.internal === true;
  }

  private async normalizeConfig(
    config: AgentSessionConfig,
    options: NormalizeConfigOptions = {},
  ): Promise<AgentSessionConfig> {
    const normalized: AgentSessionConfig = { ...this.withConvertedOptions(config) };

    // Always resolve cwd to absolute path for consistent history file lookup
    if (normalized.cwd) {
      normalized.cwd = resolve(normalized.cwd);
      // Only a session that will run in the directory needs it to still be there. Reading
      // an archived agent's history runs nothing, and must survive the worktree it ran in
      // being removed when its workspace was archived.
      if (options.purpose !== "history") {
        await assertUsableWorkingDirectory(normalized.cwd);
      }
    }

    if (typeof normalized.model === "string") {
      const trimmed = normalized.model.trim();
      normalized.model = trimmed.length > 0 && trimmed !== "default" ? trimmed : undefined;
    }

    const shouldResolveDefaultModel = options.resolveDefaultModel ?? true;
    if (shouldResolveDefaultModel && !normalized.model) {
      const defaultModelId = await this.resolveDefaultModelId(
        normalized,
        options.workerDefault === true,
      );
      if (defaultModelId) {
        normalized.model = defaultModelId;
      }
    }

<<<<<<< HEAD
    await this.fillCreateDefaults(normalized, options);
    return this.applyProviderConfiguration(normalized);
  }

  private async fillCreateDefaults(
    normalized: AgentSessionConfig,
    options: NormalizeConfigOptions,
  ): Promise<void> {
    // Unlike a model, "default" is a real mode (Claude's Always Ask), so only an absent mode counts as unset.
    // An explicit mode -- from the caller or from a plugin's agent.create hook, which ran before this -- wins.
    if (options.resolveDefaultMode && isUnsetModeId(normalized.modeId)) {
      const defaultModeId = await this.resolveDefaultModeIdForCreate(normalized, options.env);
      if (defaultModeId) {
        normalized.modeId = defaultModeId;
      }
    }

    // Same rules for the thinking option. Resolved against the final model, so an explicit model's own
    // default is used; a model without thinking options leaves it unset.
    if (options.resolveDefaultThinking && isUnsetThinkingOptionId(normalized.thinkingOptionId)) {
      const defaultThinkingOptionId =
        await this.resolveDefaultThinkingOptionIdForCreate(normalized);
      if (defaultThinkingOptionId) {
        normalized.thinkingOptionId = defaultThinkingOptionId;
      }
    }
  }

  private applyProviderConfiguration(config: AgentSessionConfig): AgentSessionConfig {
    const definition = this.providerDefinitions.get(config.provider);
    this.validateToolPolicyServers(config);
    if (config.toolPolicy && !definition?.applyToolPolicy) {
      throw new Error(
        `Provider '${config.provider}' cannot preapprove exact MCP tools for unattended execution`,
      );
    }
    return definition?.applyToolPolicy
      ? definition.applyToolPolicy(config, config.toolPolicy)
      : config;
=======
    this.validateToolPolicyServers(normalized);
    return normalized;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  }

  private validateToolPolicyServers(config: AgentSessionConfig): void {
    // The daemon adds its own server at launch, so a request never carries it.
    const serverNames = new Set([PASEO_MCP_SERVER_NAME, ...Object.keys(config.mcpServers ?? {})]);
    for (const grant of preapprovedMcpTools(config.toolPolicy)) {
      if (!serverNames.has(grant.server)) {
        throw new Error(
          `toolPolicy preapproval '${grant.server}.${grant.tool}' requires MCP server '${grant.server}' in the same agent request`,
        );
      }
    }
  }

  private describeCreateCaller(
    parentId: string | undefined,
  ): { provider: string; modeId: string | null; modeClass: ChildModeClass } | null {
    const parent = parentId ? this.agents.get(parentId) : undefined;
    if (!parent) return null;
    const modeId = parent.currentModeId ?? parent.config.modeId ?? null;
    return {
      provider: parent.provider,
      modeId,
      modeClass: childModeClass(parent.provider, modeId),
    };
  }

  private async resolveDefaultModeIdForCreate(
    config: AgentSessionConfig,
    env: Record<string, string> | undefined,
  ): Promise<string | undefined> {
    const client = this.clients.get(config.provider);
    if (!client?.persistsDefaultModeOnCreate || !client.resolveDefaultModeId) {
      return undefined;
    }
    try {
      const modeId = await client.resolveDefaultModeId({ config, env });
      return typeof modeId === "string" && modeId.trim().length > 0 ? modeId : undefined;
    } catch {
      return undefined;
    }
  }

  private async resolveDefaultThinkingOptionIdForCreate(
    config: AgentSessionConfig,
  ): Promise<string | undefined> {
    const client = this.clients.get(config.provider);
    const modelId = config.model;
    if (!client?.persistsDefaultThinkingOnCreate || !modelId) {
      return undefined;
    }
    try {
      const catalog = await client.fetchCatalog({
        scope: "workspace",
        cwd: config.cwd,
        force: false,
      });
      const model = catalog.models.find(
        (candidate) => candidate.id === modelId || candidate.aliases?.includes(modelId),
      );
      const thinkingOptionId = model
        ? normalizeAgentModelDefinition(model).defaultThinkingOptionId
        : undefined;
      return thinkingOptionId &&
        model?.thinkingOptions?.some((option) => option.id === thinkingOptionId)
        ? thinkingOptionId
        : undefined;
    } catch {
      return undefined;
    }
  }

  private async resolveDefaultModelId(
    config: AgentSessionConfig,
    preferWorkerDefault = false,
  ): Promise<string | undefined> {
    const client = this.clients.get(config.provider);
    if (!client) {
      return undefined;
    }
    try {
      const catalog = await client.fetchCatalog({
        scope: "workspace",
        cwd: config.cwd,
        force: false,
      });
      // FULCRA(default-model): a worker a chat starts without a model gets the provider's worker default (Sonnet 5.5
      // for Claude, when this Claude Code offers it); otherwise the provider's default.
      const worker = preferWorkerDefault
        ? catalog.models.find(
            (model) => model.isSelectable !== false && model.metadata?.workerDefault === true,
          )
        : undefined;
      return (worker ?? catalog.models.find((model) => model.isDefault) ?? catalog.models[0])?.id;
    } catch {
      // Provider may not support model listing — leave model undefined.
      return undefined;
    }
  }

  /** The adapter a provider id runs on: a custom provider is named by the one it extends. */
  private adapterOf(provider: AgentProvider): AgentProvider {
    return resolveAdapter({
      provider,
      extendsOf: (id) => this.providerDefinitions.get(id)?.derivedFromProviderId,
    });
  }

  /**
   * Options older data carries are converted for the adapter the provider runs on, before
   * defaults merge and before anything is stored; nothing past the manager sees the old keys.
   */
  private convertLegacyOptions<T extends ProviderOptions | undefined>(
    provider: AgentProvider,
    options: T,
  ): T {
    return convertLegacyOptions({ provider: this.adapterOf(provider), options }) as T;
  }

  private withConvertedOptions(config: AgentSessionConfig): AgentSessionConfig {
    const providerOptions = this.convertLegacyOptions(config.provider, config.providerOptions);
    return this.convertLegacySessionConfig(
      providerOptions === config.providerOptions ? config : { ...config, providerOptions },
    );
  }

  convertLegacySessionConfig<T extends Parameters<typeof convertLegacyClaudeUltracode>[0]>(
    config: T,
  ): T {
    return convertLegacyClaudeUltracode(config, this.adapterOf(config.provider));
  }

  private async prepareSessionConfig(
    config: AgentSessionConfig,
<<<<<<< HEAD
    agentId: string,
    options: {
      env?: Record<string, string>;
      purpose?: AgentResumePurpose;
      resolveDefaultMode?: boolean;
      resolveDefaultThinking?: boolean;
      workerDefault?: boolean;
      labels?: Record<string, string>;
    } = {},
=======
    options: NormalizeConfigOptions = {},
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  ): Promise<PreparedSessionConfig> {
    const storedConfig = await this.normalizeConfig(stripInternalPaseoMcpServer(config), {
      env: options.env,
      purpose: options.purpose,
<<<<<<< HEAD
      workerDefault: options.workerDefault,
      resolveDefaultMode: options.resolveDefaultMode,
      resolveDefaultThinking: options.resolveDefaultThinking,
    });
    sessionPaseoToolPolicy(undefined, options.labels ?? this.agents.get(agentId)?.labels);
    const paseoToolPolicy =
      this.paseoToolsEnabled &&
      matchesPaseoInjectLabels(
        options.labels ?? this.agents.get(agentId)?.labels,
        this.mcpInjectLabels,
      )
        ? sessionPaseoToolPolicy(
            this.resolvePaseoToolPolicy(storedConfig.provider),
            options.labels ?? this.agents.get(agentId)?.labels,
          )
        : { enabled: false };
    const reportLaunch = this.prepareNativeReportLaunch(agentId);
    const launchConfig = this.applyDaemonAppendSystemPrompt(
      withRuntimePaseoMcpServer({
        config: storedConfig,
        agentId,
        mcpBaseUrl:
          this.paseoToolsEnabled && isPaseoToolPolicyEnabled(paseoToolPolicy)
            ? this.mcpBaseUrl
            : null,
        mcpAuthToken: this.mcpAuthToken,
        nativeReportWitness: reportLaunch?.witness,
      }),
    );
    if (storedConfig.provider === "codex") {
      launchConfig.computerUse = this.computerUseForLaunch(
        options.labels ?? this.agents.get(agentId)?.labels,
        this.agents.get(agentId)?.persistence,
      );
    }
=======
      resolveDefaultModel: options.resolveDefaultModel,
    });
    const paseoToolPolicy = this.paseoToolsEnabled
      ? this.resolvePaseoToolPolicy(storedConfig.provider)
      : { enabled: false };
    const launchConfig = this.applyDaemonAppendSystemPrompt(storedConfig);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    return { storedConfig, launchConfig, paseoToolPolicy };
  }

  private isGeneralPaseoToolsEnabled(
    paseoToolPolicy: ProviderPaseoToolsPolicy | undefined,
  ): boolean {
    return this.paseoToolsEnabled && isPaseoToolPolicyEnabled(paseoToolPolicy);
  }

  private resolveSessionToolSupport(options: {
    clientCapabilities: AgentCapabilityFlags;
    paseoToolPolicy: ProviderPaseoToolsPolicy | undefined;
    voiceActive: boolean;
    purpose: PluginSessionOpenRequest["purpose"];
    internal?: boolean;
    hasCustomPaseoMcpServer?: boolean;
  }): {
    isInteractive: boolean;
    generalEnabled: boolean;
    voiceActive: boolean;
    delivery: PaseoToolsDelivery;
    capabilities: PluginSessionOpenCapabilities;
  } {
    const {
      clientCapabilities,
      paseoToolPolicy,
      voiceActive,
      purpose,
      internal,
      hasCustomPaseoMcpServer,
    } = options;
    const isInteractive = purpose === "interactive";
    const isInternal = internal === true;
    const generalEnabled = this.isGeneralPaseoToolsEnabled(paseoToolPolicy);
    const supportsNativeTools = clientCapabilities.supportsNativePaseoTools === true;
    const deliversViaNative = supportsNativeTools && this.paseoToolCatalogFactory !== null;
    const deliversViaHttpMcp =
      supportsHttpMcpServers(clientCapabilities) && this.mcpBaseUrl !== null;
    const wantsPaseoTools =
      !isInternal && hasCustomPaseoMcpServer !== true && (generalEnabled || voiceActive);
    let delivery: PaseoToolsDelivery = "none";
    if (wantsPaseoTools) {
      if (deliversViaNative) {
        delivery = "native";
      } else if (this.mcpBaseUrl !== null) {
        delivery = "http";
      }
    }
    return {
      isInteractive,
      generalEnabled,
      voiceActive,
      delivery,
      capabilities: {
        tools:
          isInteractive &&
          !isInternal &&
          generalEnabled &&
          (deliversViaNative || deliversViaHttpMcp),
        disabledTools: Object.freeze([...(paseoToolPolicy?.disabledTools ?? [])]),
        appendSystemPrompt:
          isInteractive && clientCapabilities.supportsAppendSystemPrompt !== false,
        mcpServers: isInteractive && clientCapabilities.supportsMcpServers === true,
      },
    };
  }

  private applyDaemonAppendSystemPrompt(config: AgentSessionConfig): AgentSessionConfig {
    const daemonAppendSystemPrompt = this.appendSystemPrompt.trim();
    const next = { ...config };
    delete next.daemonAppendSystemPrompt;

    return daemonAppendSystemPrompt
      ? {
          ...next,
          daemonAppendSystemPrompt,
        }
      : next;
  }

  private validateComputerUseCreate(config: AgentSessionConfig, options: CreateAgentOptions): void {
    if (config.provider === "codex" && !options.fromStoredRecord)
      computerUseFromLabels(options.labels);
  }

  private computerUseForLaunch(
    labels: Record<string, string> | undefined,
    handle?: AgentPersistenceHandle | null,
  ): AgentSessionConfig["computerUse"] {
    let allowed: { allowApps: string[] } | undefined;
    try {
      allowed = computerUseFromLabels(labels);
    } catch {
      this.logger.warn("Invalid stored computerUse.allowApps; no apps were granted");
    }
    const decisions = restoreComputerUseDecisions(handle?.metadata?.computerUseDecisions);
    if (!allowed && decisions.size === 0) return undefined;
    return {
      allowApps: allowed?.allowApps ?? [],
      decisions: Object.fromEntries(
        [...decisions].map(([key, decision]) => [key, decision.action]),
      ),
    };
  }

  private currentComputerUseSession(
    agentId: string,
    session: AgentSession,
  ): ActiveManagedAgent | undefined {
    const agent = this.agents.get(agentId);
    if (
      !agent ||
      agent.session !== session ||
      agent.provider !== "codex" ||
      agent.internal ||
      agent.archivedAt ||
      this.inFlightAgentCloses.has(agentId) ||
      this.mcpRefreshes.has(agentId)
    )
      return undefined;
    return agent;
  }

  private async buildLaunchContext(
    agentId: string,
    client: AgentClient,
    storedConfig: AgentSessionConfig,
    paseoToolPolicy: ProviderPaseoToolsPolicy | undefined,
    env?: Record<string, string>,
    opening?: {
      reason: PluginSessionOpenRequest["reason"];
      purpose: PluginSessionOpenRequest["purpose"];
      workspaceId?: string | null;
      internal?: boolean;
      suppressPublicBaseline?: boolean;
      title?: string | null;
      background?: boolean;
      labels?: Record<string, string>;
      metadata?: AgentMetadata;
      approveProjectResources?: boolean;
      internal?: boolean;
    },
  ): Promise<{ launchContext: AgentLaunchContext; paseoToolsDelivery: PaseoToolsDelivery }> {
    const { cwd } = storedConfig;
    let appendSystemPrompt: string[] | undefined;
    let mcpServers: AgentSessionConfig["mcpServers"];
    let mcpServerOwners: Record<string, string> | undefined;
    let wrap: AgentLaunchContext["wrap"];
    const purpose = opening?.purpose ?? "interactive";
    const effectiveOptions = this.launchOptionsFor({
      client,
      own: storedConfig.providerOptions,
    });
    const clientCapabilities =
      client.resolveCapabilities?.(effectiveOptions) ?? client.capabilities;
    const toolSupport = this.resolveSessionToolSupport({
      clientCapabilities,
      paseoToolPolicy,
      voiceActive: this.hasActiveVoiceTools(agentId),
      purpose,
      internal: opening?.internal,
      hasCustomPaseoMcpServer: Boolean(storedConfig.mcpServers?.[PASEO_MCP_SERVER_NAME]),
    });
    if (this.pluginSessions) {
      const request: SessionOpenWireRequest = {
        agentId,
        provider: client.provider,
        cwd,
        workspaceId: opening?.workspaceId ?? null,
        reason: opening?.reason ?? "resume",
        purpose,
        env: { ...env },
        title: opening?.title ?? null,
        background: opening?.background === true,
        ...agentEntityData(opening),
        capabilities: toolSupport.capabilities,
        tools: [],
        mcpServers: {},
      };
      const transformed = await this.pluginSessions.openSession(request);
      env = transformed.env;
      wrap = transformed.wrap;
      if (toolSupport.isInteractive) {
        appendSystemPrompt = transformed.appendSystemPrompt;
        mcpServers = transformed.mcpServers;
        mcpServerOwners = transformed.mcpServerOwners;
      }
      // launchAgent discards this open when the wrap is refused, so a running session keeps its tools.
      if (wrap) await requireLaunchWrap(client);
    }
    const launchContext: AgentLaunchContext = {
      agentId,
<<<<<<< HEAD
      computerUsePolicy: {
        decision: (session, request, decision) => {
          const agent = this.currentComputerUseSession(agentId, session);
          if (!agent || request.metadata?.threadId !== session.id) return;
          const record = permissionAudit(
            agent,
            request,
            request.id,
            decision.action === "accept" ? "allow" : "deny",
            "computer-use-" + decision.source,
            "daemon",
            this.permissionAuditName(agent),
          );
          this.logger.info(
            {
              ...record,
              target: {
                ...record.target,
                app: decision.app,
                bundleId: decision.bundleId,
                serverName: decision.serverName,
              },
            },
            "Computer Use consent decision",
          );
        },
        approve: (session, request) => {
          const agent = this.currentComputerUseSession(agentId, session);
          if (!agent || request.metadata?.threadId !== session.id) return false;
          const allowed = this.trustedPlugins.automaticPermission(agent, request, true);
          const eligible = allowed && this.currentComputerUseSession(agentId, session) === agent;
          if (!eligible)
            this.logger.info(
              permissionAudit(
                agent,
                request,
                request.id,
                "defer",
                "computer-use-policy",
                "daemon",
                this.permissionAuditName(agent),
              ),
              "Computer Use automatic approval refused",
            );
          return eligible;
        },
        changed: (session) => {
          const agent = this.currentComputerUseSession(agentId, session);
          if (!agent) return;
          this.refreshSessionPersistence(agent);
          this.emitState(agent);
        },
      },
=======
      wrap,
      ...pluginPromptContext(appendSystemPrompt),
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      mcpServers,
      mcpServerOwners,
      env: {
        ...env,
<<<<<<< HEAD
        PASEO_AGENT_ID: agentId,
        PASEO_AGENT_CWD: cwd,
        ...(this.reportLaunches.get(agentId)?.witness
          ? { PASEO_AGENT_CALLER_WITNESS: this.reportLaunches.get(agentId)!.witness }
          : {}),
      },
    };
    if (publicBaselineLaunchAllowed(client.provider, opening)) {
      const baseline = await readHostPublicCodexBaseline();
      if (baseline) context.publicBaseline = cloneHostPublicBaseline(baseline);
    }
    const useNativeTools =
      this.paseoToolsEnabled &&
      isPaseoToolPolicyEnabled(paseoToolPolicy) &&
      client.capabilities.supportsNativePaseoTools;
=======
        ...agentIdentityEnv({ agentId, cwd, opening }),
      },
    };
    await this.attachLaunchPaseoTools({
      context: launchContext,
      agentId,
      paseoToolPolicy,
      toolSupport,
    });
    await this.attachProjectResourceApproval(launchContext, cwd, opening);
    return { launchContext, paseoToolsDelivery: toolSupport.delivery };
  }

  private async attachProjectResourceApproval(
    context: AgentLaunchContext,
    cwd: string,
    opening?: {
      purpose: PluginSessionOpenRequest["purpose"];
      workspaceId?: string | null;
      approveProjectResources?: boolean;
      internal?: boolean;
    },
  ): Promise<void> {
    if (
      opening?.purpose === "interactive" &&
      opening.approveProjectResources === true &&
      opening.internal !== true &&
      opening.workspaceId &&
      (await this.resolveWorkspaceProjectResourceApproval?.(opening.workspaceId, cwd))
    ) {
      context.approveProjectResources = true;
    }
  }

  private async attachLaunchPaseoTools(options: {
    context: AgentLaunchContext;
    agentId: string;
    paseoToolPolicy: ProviderPaseoToolsPolicy | undefined;
    toolSupport: ReturnType<AgentManager["resolveSessionToolSupport"]>;
  }): Promise<void> {
    const { context, agentId, paseoToolPolicy, toolSupport } = options;
    const { voiceActive, generalEnabled, delivery } = toolSupport;
    const useNativeTools = delivery === "native";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    if (
      this.paseoToolCatalogFactory &&
      (useNativeTools || this.getPluginTools(agentId).length > 0)
    ) {
<<<<<<< HEAD
      const launch = this.reportLaunches.get(agentId);
      try {
        const catalog = await this.paseoToolCatalogFactory({
          nativeReportOrigin: launch?.origin,
          callerAgentId: agentId,
          paseoToolPolicy,
        });
        if (useNativeTools) context.paseoTools = catalog;
      } catch (error) {
        this.detachPluginTools(agentId);
        throw error;
      }
=======
      // Building the catalog checks the plugin tools against Paseo's own names.
      const catalog = await this.paseoToolCatalogFactory({
        callerAgentId: agentId,
        paseoToolPolicy,
        ...(useNativeTools && voiceActive && !generalEnabled ? { voiceOnly: true } : {}),
      });
      if (useNativeTools) context.paseoTools = catalog;
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    }
  }

  private resolveProviderLaunchConfig(
    launchConfig: AgentSessionConfig,
    launchContext: AgentLaunchContext,
    paseoToolsDelivery: PaseoToolsDelivery,
  ): AgentSessionConfig {
    const savedServerNames = new Set(
      Object.keys(stripInternalPaseoMcpServer(launchConfig).mcpServers ?? {}),
    );
    for (const name of Object.keys(launchContext.mcpServers ?? {})) {
      const owner = launchContext.mcpServerOwners?.[name];
      if (name === PASEO_MCP_SERVER_NAME || savedServerNames.has(name)) {
        const existingOwner = savedServerNames.has(name)
          ? "agent saved configuration"
          : "Paseo internal MCP server";
        throw new Error(`MCP server '${name}' from plugin ${owner} collides with ${existingOwner}`);
      }
    }
    launchConfig = { ...launchConfig, pluginAppendSystemPrompt: launchContext.appendSystemPrompt };
    const merged =
      Object.keys(launchContext.mcpServers ?? {}).length > 0
        ? {
            ...launchConfig,
            mcpServers: { ...launchConfig.mcpServers, ...launchContext.mcpServers },
          }
        : launchConfig;
    if (paseoToolsDelivery === "http" && this.mcpBaseUrl && launchContext.agentId) {
      const mcpAuthToken = this.mcpTokenRegistry.issue(launchContext.agentId);
      return withRuntimePaseoMcpServer({
        config: merged,
        mcpBaseUrl: this.mcpBaseUrl,
        mcpAuthToken,
      });
    }
    return stripInternalPaseoMcpServer(merged);
  }

  private async requireAvailableClient(options: { provider: AgentProvider }): Promise<AgentClient> {
    const client = this.clients.get(options.provider);
    if (!client) {
      const configuredProviders = this.getConfiguredProviderIds();
      throw new Error(
        `Unknown provider '${options.provider}'. Configured providers: ${formatProviderList(
          configuredProviders,
        )}.`,
      );
    }

    let availability = await this.getProviderAvailability(options.provider);
    if (!availability.available) {
      availability = await this.getProviderAvailability(options.provider, { forceRefresh: true });
    }
    if (availability.available) {
      return client;
    }
    const unavailableReason = availability.error;

    const availableProviders = (await this.listProviderAvailability())
      .filter((entry) => entry.available)
      .map((entry) => entry.provider);
    const providerList = formatProviderList(availableProviders);
    const reason = unavailableReason ? ` Reason: ${unavailableReason}.` : "";
    throw new Error(
      `Provider '${options.provider}' is not available.${reason} Available providers: ${providerList}. Use one of those providers, or install/configure '${options.provider}'.`,
    );
  }

  private requireEnabledProvider(provider: AgentProvider): void {
    if (this.providerEnabled.get(provider) === false) {
      throw new Error(`Provider '${provider}' is disabled`);
    }
  }

  private getConfiguredProviderIds(): AgentProvider[] {
    return Array.from(new Set([...this.providerEnabled.keys(), ...this.clients.keys()]));
  }

  private requireClient(provider: AgentProvider): AgentClient {
    const client = this.clients.get(provider);
    if (!client) {
      throw new Error(`No client registered for provider '${provider}'`);
    }
    return client;
  }

  /** Archives or restores every native session the chat used, including those from before provider switches. */
  private async syncNativeArchiveState(
    record: Pick<StoredAgentRecord, "provider" | "persistence" | "previousSessions">,
    state: "archive" | "restore",
  ): Promise<void> {
    await this.syncNativeSessionArchiveState(record.provider, record.persistence, state);
    for (const previous of record.previousSessions ?? []) {
      // The current session decides whether the chat restores. An old session whose
      // native files are gone must not keep the whole chat archived.
      try {
        await this.syncNativeSessionArchiveState(previous.provider, previous, state);
      } catch (error) {
        this.logger.warn(
          { error, provider: previous.provider, sessionId: previous.sessionId },
          `Failed to ${state} previous native session (best-effort)`,
        );
      }
    }
  }

  private async syncNativeSessionArchiveState(
    provider: AgentProvider,
    persistence: AgentPersistenceHandle | null | undefined,
    state: "archive" | "restore",
  ): Promise<void> {
    if (!persistence) return;
    const client = this.clients.get(provider);
    const sync =
      state === "archive" ? client?.archiveNativeSession : client?.unarchiveNativeSession;
    if (!sync) return;
    if (state === "restore") {
      await sync.call(client, persistence);
      return;
    }
    try {
      // Both archive paths have already marked this owner archived. Older imports
      // may still reference the same native thread through another profile.
      const providers = this.getSessionStoreProviders(provider);
      if (providers.length > 1 && this.registry) {
        const owners = await this.registry.listByProviderSession(
          providers,
          persistence.nativeHandle ?? persistence.sessionId,
        );
        if (owners.some((owner) => !owner.archivedAt)) return;
      }
      await sync.call(client, persistence);
    } catch (error) {
      this.logger.warn(
        { error, provider, sessionId: persistence.sessionId },
        "Failed to archive native session (best-effort)",
      );
    }
  }

  private requireAgent(id: string): LiveManagedAgent {
    const normalizedId = validateAgentId(id, "requireAgent");
    const agent = this.agents.get(normalizedId);
    if (!agent) {
      throw new Error(`Unknown agent '${normalizedId}'`);
    }
    return agent;
  }

  /** A loaded agent, or one whose history the timeline holds without a runtime. */
  private async requireHistory(id: string): Promise<void> {
    const normalizedId = validateAgentId(id, "requireHistory");
    if (this.agents.has(normalizedId)) return;
    if (!(await this.timeline.describe({ agentId: normalizedId }))) {
      throw new Error(`Unknown agent '${normalizedId}'`);
    }
  }

  private requireSessionAgent(id: string): ActiveManagedAgent {
    if (this.mcpRefreshes.has(id)) {
      throw new Error(
        `Agent '${id}' is refreshing MCP configuration; retry after inspecting its state`,
      );
    }
    const agent = this.requireAgent(id);
    if (agent.session === null) {
      throw new Error(`Agent '${agent.id}' has no managed session`);
    }
    if (this.failedMcpRefreshCloses.has(agent.session)) {
      throw new Error(`Agent '${id}' requires explicit close recovery after failed MCP refresh`);
    }
    return agent;
  }

  private requireCancellableAgent(
    id: string,
    rotation: { rotating: boolean } | undefined,
  ): ActiveManagedAgent {
    return rotation?.rotating ? this.requireRotatingSessionAgent(id) : this.requireSessionAgent(id);
  }

  private requireRotatingSessionAgent(id: string): ActiveManagedAgent {
    if (!this.mcpRefreshes.has(id)) throw new Error(`Agent '${id}' is not being rotated`);
    const agent = this.requireAgent(id);
    if (agent.session === null) throw new Error(`Agent '${agent.id}' has no managed session`);
    if (this.failedMcpRefreshCloses.has(agent.session))
      throw new Error(`Agent '${id}' requires explicit close recovery after failed MCP refresh`);
    return agent;
  }

  /**
   * Provider children are read with their parent's history, so a parent that is not loaded is
   * read from what is stored. A loaded parent must be public.
   */
  private requirePublicParent(id: string): void {
    if (this.agents.has(id)) this.requirePublicAgent(id);
  }

  private requirePublicAgent(id: string): LiveManagedAgent {
    const agent = this.requireAgent(id);
    if (agent.internal) {
      throw new Error(`Unknown agent '${agent.id}'`);
    }
    return agent;
  }
}

function matchesImportableSessionQuery(
  session: ImportableProviderSession,
  rawQuery: string | undefined,
): boolean {
  const query = rawQuery?.trim().toLowerCase();
  if (!query) return true;
  const cwdBasename = basename(session.cwd.replaceAll("\\", "/"));
  return [session.title, session.firstPromptPreview, session.lastPromptPreview, cwdBasename].some(
    (value) => value?.toLowerCase().includes(query),
  );
}

export function commandMayHaveChangedExternalState(command: string): boolean {
  const normalized = command.toLowerCase();
  // Commands that operate on remote state and do NOT trigger local file
  // watchers. Local git mutations (commit, checkout, merge, rebase, reset,
  // pull) are already caught by watchers on .git/HEAD and refs/heads/.
  return (
    // Forge PR/MR operations across supported CLIs (GitHub `gh pr`, GitLab `glab mr`, Gitea `tea pr`, Forgejo `fj pr`)
    /\b(?:gh\s+pr\s+(?:merge|close|create|edit|comment|review)|glab\s+mr\s+(?:merge|close|create|update|note|approve)|(?:tea|fj)\s+pr\s+(?:merge|close|create|edit|comment|review))\b/.test(
      normalized,
    ) ||
    // Pushes to remote — local refs unchanged, but remote state (PR checks,
    // mergeable status) may shift immediately after.
    /\bgit\s+push\b/.test(normalized) ||
    // Fetches update refs/remotes/ which our watchers do not watch, so
    // ahead/behind counts can drift stale until the next refresh.
    /\bgit\s+fetch\b/.test(normalized)
  );
}

<<<<<<< HEAD
function isSameBackgroundWork(
  left: AgentBackgroundWork | null,
  right: AgentBackgroundWork | null,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    left.count === right.count &&
    left.source === right.source &&
    left.since === right.since &&
    left.kinds.join(",") === right.kinds.join(",")
  );
}

function projectCommittedRows(rows: readonly AgentTimelineRow[]): AgentTimelineRow[] {
  return projectTimelineRows({ rows, mode: "projected" }).map((entry) =>
    Object.assign({ seq: entry.seqEnd }, entry),
  );
=======
type PaseoToolsDelivery = "native" | "http" | "none";

function supportsHttpMcpServers(capabilities: AgentCapabilityFlags): boolean {
  return capabilities.supportsMcpServers === true && capabilities.supportsHttpMcpServers !== false;
}

function isInternalResume(
  storedConfig: AgentSessionConfig,
  record: { internal?: boolean } | null,
  options: { internal?: boolean } | undefined,
): boolean {
  return storedConfig.internal === true || record?.internal === true || options?.internal === true;
}

function pluginPromptContext(
  appendSystemPrompt: string[] | undefined,
): Pick<AgentLaunchContext, "appendSystemPrompt"> {
  return appendSystemPrompt?.length ? { appendSystemPrompt } : {};
}

async function requireLaunchWrap(client: AgentClient): Promise<void> {
  if (client.supportsLaunchWrap !== true) throw new LaunchWrapUnsupportedError(client.provider);
  await client.requireLaunchWrap?.();
}

/**
 * A completed turn with its metrics sanitized and the model added; a replayed turn may have run
 * on another model than the agent has now, so it gets none.
 */
function withTurnMetrics(params: {
  agent: ActiveManagedAgent;
  event: AgentStreamEvent;
  options: HandleStreamEventOptions | undefined;
}): AgentStreamEvent {
  if (params.event.type !== "turn_completed") return params.event;
  const { agent } = params;
  const { metrics: reported, ...event } = params.event;
  const model = params.options?.fromHistory
    ? null
    : (agent.runtimeInfo?.model ?? agent.config.model);
  const metrics = withModelMetric(sanitizeAgentMetrics(reported), model);
  return metrics.length === 0 ? event : { ...event, metrics };
>>>>>>> refs/remotes/upstream/tags/v0.22.4
}
