<<<<<<< HEAD
import { sessionCost } from "./session-cost.js";
import { finishNotificationWanted } from "../finish-notice-filter.js";
import { lastAgentMessageDeliveredAt } from "../agent-message-log.js";
import { loadAgentPolicy } from "../limit-resume/policy.js";
import { noticePaused, NoticePausedError } from "../notice-pause.js";
import { leadEventsFor, withLeadEvent } from "../lead-events.js";
import {
  assertFinalInputCheck,
  createFinalInputCheck,
  waitForFinalInputHandoff,
} from "./final-input-check.js";
import { randomUUID } from "node:crypto";
import { deferredPromptPayload as promptPayload } from "./trusted-operation.js";
import { TRUSTED_OPERATION, FINAL_INPUT_CHECK } from "./agent-sdk-types.js";
import type { TrustedOperationHandle } from "../plugins/trusted.js";
import {
  formatSystemNotificationPrompt,
  prepareAgentMessage,
  type AgentPromptSource,
} from "./agent-messages/index.js";
import type { Logger } from "pino";

import type {
  AgentPermissionRequest,
  AgentPromptInput,
  AgentRunOptions,
} from "./agent-sdk-types.js";
import type { AgentManager, ManagedAgent } from "./agent-manager.js";
=======
import {
  prepareAgentMessage,
  type AgentMessageDelivery,
  type AgentPromptSource,
} from "./agent-messages/index.js";
import type { DirectSendResult } from "./agent-messages/delivery.js";
import type { Logger } from "pino";

import type { UploadedImage } from "@getpaseo/protocol/agent-types";
import type { ActiveTurnBehavior, AgentAttachment } from "@getpaseo/protocol/messages";
import type { AgentPromptInput, AgentRunOptions } from "./agent-sdk-types.js";
import type { AgentManager, AgentPromptSubmissionOptions, ManagedAgent } from "./agent-manager.js";
import { ForegroundPromptStart } from "./agent-run-state.js";
>>>>>>> refs/remotes/upstream/tags/v0.21.6
import type { AgentStorage } from "./agent-storage.js";
import { ensureUnarchivedAgentLoaded } from "./agent-loading.js";
import { heldSendsFor } from "../held-sends.js";
import { isStaleProviderSessionError } from "./stale-provider-session-error.js";
<<<<<<< HEAD
import { getParentAgentIdFromLabels } from "@getpaseo/protocol/agent-labels";
import type { ActiveTurnBehavior } from "@getpaseo/protocol/messages";
=======
>>>>>>> refs/remotes/upstream/tags/v0.21.6

export type AgentUnarchiveController = Pick<AgentManager, "notifyAgentState" | "unarchiveSnapshot">;

// Refusal-only legacy notice checks; never wire flags or authority substitutes.
const finishDispatchChecks = new WeakMap<object, () => void>();

export type AgentRunController = Pick<
  AgentManager,
  | "withInput"
  | "trustedPlugins"
  | "getAgent"
  | "tryRunOutOfBand"
  | "hasInFlightRun"
  | "reloadStalePluginSession"
  | "replaceAgentRun"
  | "steerOrReplaceActiveTurn"
  | "streamAgent"
> & {
  reloadAgentSession(...args: Parameters<AgentManager["reloadAgentSession"]>): Promise<unknown>;
};

export class AgentTurnBusyError extends Error {}

/** The turn a steer targeted ended or changed before the provider took the steer. */
export class AgentTurnChangedError extends Error {}

/** The provider took a queued prompt and then refused to start a turn with it. */
export class AgentTurnStartRejectedError extends Error {}

export interface StartAgentRunOptions {
  idleOnly?: boolean;
  /** Skip plugin-reload lifecycle checks when caller already holds the agent lifecycle lock. */
  skipPluginReload?: boolean;
  admit?: () => boolean;
  /** Called after selecting the run, before consuming its events. */
  onDispatch?: (disposition: PromptDispatchDisposition) => void;
  replaceRunning?: boolean;
  activeTurnBehavior?: ActiveTurnBehavior;
  runOptions?: AgentRunOptions;
  /** Daemon timeline metadata for uploaded image attachments; never forwarded to providers. */
  uploadedImages?: readonly UploadedImage[];
  /** Per-message uploaded images for multi-row queued batches so images never leak across rows. */
  uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>;
  /** Publish canonical prompt before turn_started and gate start settlement on prompt publication. */
  publishPromptBeforeTurnStart?: boolean;
  /** Ask the provider to deny permissions blocking this steer. */
  clearPendingPermissions?: boolean;
<<<<<<< HEAD
  /** FULCRA(orchestration): steer into a running turn or throw SteerUnavailableError; never replace it. */
  steerOnly?: boolean;
}

/** FULCRA(orchestration): a steer-only prompt found a running turn it could not steer into. Hold it and retry. */
export class SteerUnavailableError extends Error {
  readonly code = "STEER_UNAVAILABLE";
  constructor(readonly agentId: string) {
    super(`Agent ${agentId} is busy and cannot take this message into its running turn`);
    this.name = "SteerUnavailableError";
  }
=======
  /** Exclusive switch reservation token handed off from `switchAgentProvider` into `streamAgent`. */
  switchReservationToken?: string;
}

function toSubmissionOptions(
  runOptions: AgentRunOptions | undefined,
  uploadedImages: readonly UploadedImage[] | undefined,
  uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>,
  publishPromptBeforeTurnStart?: boolean,
): AgentPromptSubmissionOptions | undefined {
  const hasImages = Boolean(uploadedImages && uploadedImages.length > 0);
  const hasPerMessageImages = Boolean(
    uploadedImagesByMessageId && uploadedImagesByMessageId.size > 0,
  );
  if (!hasImages && !hasPerMessageImages && !publishPromptBeforeTurnStart) {
    return runOptions;
  }
  return {
    ...runOptions,
    ...(hasImages ? { uploadedImages } : {}),
    ...(hasPerMessageImages ? { uploadedImagesByMessageId } : {}),
    ...(publishPromptBeforeTurnStart ? { publishPromptBeforeTurnStart: true } : {}),
  };
>>>>>>> refs/remotes/upstream/tags/v0.21.6
}

export type PromptDispatchDisposition = "out_of_band" | "steered" | "turn_started";

/** A dispatched prompt. A started turn carries its sender's start outcome. */
export type PromptDispatchResult =
  | { disposition: "turn_started"; started: Promise<void> }
  | { disposition: Exclude<PromptDispatchDisposition, "turn_started"> };

async function steerOrReplaceActiveRun(
  agentManager: AgentRunController,
  agentId: string,
  prompt: AgentPromptInput,
  options: StartAgentRunOptions | undefined,
  promptStart: ForegroundPromptStart,
): Promise<
  | { disposition: "steered" }
  | {
      disposition: "turn_started";
      iterator: AsyncGenerator<import("./agent-sdk-types.js").AgentStreamEvent>;
    }
  | null
> {
  if (options?.activeTurnBehavior !== "steer") {
    return null;
  }
<<<<<<< HEAD
  const steerOptions = options.clearPendingPermissions
    ? { ...options.runOptions, clearPendingPermissions: true }
    : options.runOptions;
  // Steer-only is a dispatch rule, not a run option: trusted admission accepts only known run options.
  const result = options.steerOnly
    ? await agentManager.steerOrReplaceActiveTurn(agentId, prompt, steerOptions, true)
    : await agentManager.steerOrReplaceActiveTurn(agentId, prompt, steerOptions);
=======
  const submissionOptions = toSubmissionOptions(
    options.runOptions,
    options.uploadedImages,
    options.uploadedImagesByMessageId,
    options.publishPromptBeforeTurnStart,
  );
  const steerOptions =
    submissionOptions || options.clearPendingPermissions || options.replaceRunning === false
      ? {
          ...submissionOptions,
          ...(options.clearPendingPermissions ? { clearPendingPermissions: true } : {}),
          ...(options.replaceRunning === false ? { allowReplace: false } : {}),
        }
      : undefined;
  const result = await agentManager.steerOrReplaceActiveTurn(
    agentId,
    prompt,
    steerOptions,
    promptStart,
  );
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  if (result.status === "steered") {
    return { disposition: "steered" };
  }
  if (result.status === "busy") {
    throw new AgentTurnBusyError(`Agent ${agentId} is running`);
  }
  if (result.status === "replaced") {
    return { disposition: "turn_started", iterator: result.iterator };
  }
  // A turn still in flight without a steerable foreground turn would be replaced below.
  if (
    options.steerOnly &&
    (result.status === "unavailable" || agentManager.hasInFlightRun(agentId))
  )
    throw new SteerUnavailableError(agentId);
  return null;
}

async function startOrReplaceRun(
  agentManager: AgentRunController,
  agentId: string,
  prompt: AgentPromptInput,
  options: StartAgentRunOptions | undefined,
  promptStart: ForegroundPromptStart,
): Promise<{
  iterator: AsyncGenerator<import("./agent-sdk-types.js").AgentStreamEvent>;
  replaced: boolean;
}> {
<<<<<<< HEAD
  const runOptions = options?.clearPendingPermissions
    ? { ...options.runOptions, clearPendingQuestions: true }
    : options?.runOptions;
=======
  const submissionOptions = toSubmissionOptions(
    options?.runOptions,
    options?.uploadedImages,
    options?.uploadedImagesByMessageId,
    options?.publishPromptBeforeTurnStart,
  );
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  const replaced = Boolean(options?.replaceRunning && agentManager.hasInFlightRun(agentId));
  if (options?.replaceRunning === false && agentManager.hasInFlightRun(agentId))
    throw new SteerUnavailableError(agentId);
  const iterator = replaced
<<<<<<< HEAD
    ? await agentManager.replaceAgentRun(agentId, prompt, runOptions)
    : agentManager.streamAgent(agentId, prompt, runOptions);
=======
    ? await agentManager.replaceAgentRun(agentId, prompt, submissionOptions, promptStart)
    : agentManager.streamAgent(agentId, prompt, submissionOptions, promptStart);
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  return { iterator, replaced };
}

async function drainAgentRunIterator(
  iterator: AsyncGenerator<import("./agent-sdk-types.js").AgentStreamEvent>,
): Promise<void> {
  for await (const _ of iterator) {
    // Events are broadcast via AgentManager subscribers.
  }
}

async function startAgentRunWithPluginRecovery(
  agentManager: AgentRunController,
  agentId: string,
  prompt: AgentPromptInput,
  logger: Logger,
  options: StartAgentRunOptions | undefined,
  promptStart: ForegroundPromptStart,
): Promise<PromptDispatchResult> {
  if (options?.skipPluginReload) {
    return await startAgentRunInner(agentManager, agentId, prompt, logger, options, promptStart);
  }
  try {
    await agentManager.reloadStalePluginSession(agentId);
    return await startAgentRunInner(agentManager, agentId, prompt, logger, options, promptStart);
  } catch (error) {
    if (!isStaleProviderSessionError(error)) throw error;
    logger.info({ agentId, err: error }, "Provider session went stale; reopening from persistence");
    // The live session belongs to a retired plugin runtime. Reload swaps in a
    // fresh session on the current runtime while preserving history and labels.
    await agentManager.reloadAgentSession(agentId);
    return await startAgentRunInner(agentManager, agentId, prompt, logger, options, promptStart);
  }
}

export async function startAgentRun(
  agentManager: AgentRunController,
  agentId: string,
  prompt: AgentPromptInput,
  logger: Logger,
  options?: StartAgentRunOptions,
<<<<<<< HEAD
): Promise<{ disposition: PromptDispatchDisposition }> {
  const finishCheck = options && finishDispatchChecks.get(options);
  finishCheck?.();
  return agentManager.withInput(
    agentId,
    "prompt",
    options?.runOptions?.clientMessageId,
    async (handle) => {
      if (handle)
        options = {
          ...options,
          runOptions: { ...options?.runOptions, [TRUSTED_OPERATION]: handle },
        };
      if (options && finishCheck) finishDispatchChecks.set(options, finishCheck);
      finishCheck?.();
      const snapshot = agentManager.getAgent(agentId);
      logger.trace(
        {
          agentId,
          provider: snapshot?.provider,
          providerSessionId: snapshot?.persistence?.sessionId ?? undefined,
          turnId: snapshot?.activeForegroundTurnId ?? undefined,
          promptType: typeof prompt === "string" ? "string" : "structured",
          hasRunOptions: Boolean(options?.runOptions),
          replaceRunning: Boolean(options?.replaceRunning),
        },
        "agent.session.start_stream.request",
      );
      // Out-of-band commands (e.g. /goal pause) must run WITHOUT canceling an
      // in-flight turn — replaceAgentRun would interrupt the running turn. The
      // intercept lives at this layer so it covers every prompt entrypoint.
      if (await agentManager.tryRunOutOfBand(agentId, prompt, options?.runOptions)) {
        options?.onDispatch?.("out_of_band");
        return { disposition: "out_of_band" };
      }
      try {
        await agentManager.reloadStalePluginSession(agentId);
        return await startAgentRunInner(agentManager, agentId, prompt, logger, options);
      } catch (error) {
        if (finishCheck || !isStaleProviderSessionError(error)) throw error;
        logger.info(
          { agentId, err: error },
          "Provider session went stale; reopening from persistence",
        );
        // The live session belongs to a retired plugin runtime. Reload swaps in a
        // fresh session on the current runtime while preserving history and labels.
        await agentManager.trustedPlugins.daemon(() =>
          agentManager.reloadAgentSession(
            agentId,
            undefined,
            undefined,
            options?.runOptions?.[TRUSTED_OPERATION],
          ),
        );
        return await startAgentRunInner(agentManager, agentId, prompt, logger, options);
      }
=======
): Promise<PromptDispatchResult> {
  const snapshot = agentManager.getAgent(agentId);
  logger.trace(
    {
      agentId,
      provider: snapshot?.provider,
      providerSessionId: snapshot?.persistence?.sessionId ?? undefined,
      turnId: snapshot?.activeForegroundTurnId ?? undefined,
      promptType: typeof prompt === "string" ? "string" : "structured",
      hasRunOptions: Boolean(options?.runOptions),
      replaceRunning: Boolean(options?.replaceRunning),
>>>>>>> refs/remotes/upstream/tags/v0.21.6
    },
    promptPayload(prompt, options?.runOptions, {
      replaceRunning: options?.replaceRunning ?? false,
      activeTurnBehavior: options?.activeTurnBehavior,
      clearPendingPermissions: options?.clearPendingPermissions ?? false,
    }),
    options?.runOptions?.[TRUSTED_OPERATION],
  );
<<<<<<< HEAD
=======
  // Out-of-band commands (e.g. /goal pause) must run WITHOUT canceling an
  // in-flight turn — replaceAgentRun would interrupt the running turn. The
  // intercept lives at this layer so it covers every prompt entrypoint.
  const admit = options?.admit;
  const admitCommand = admit
    ? () => {
        if (!admit()) throw new Error("Queued agent message was withdrawn");
      }
    : undefined;
  if (
    await agentManager.tryRunOutOfBand(
      agentId,
      prompt,
      toSubmissionOptions(options?.runOptions, options?.uploadedImages),
      admitCommand,
    )
  ) {
    options?.onDispatch?.("out_of_band");
    return { disposition: "out_of_band" };
  }
  const promptStart = new ForegroundPromptStart(agentId, admit, options?.switchReservationToken);
  try {
    return await startAgentRunWithPluginRecovery(
      agentManager,
      agentId,
      prompt,
      logger,
      options,
      promptStart,
    );
  } catch (error) {
    promptStart.end();
    throw error;
  }
>>>>>>> refs/remotes/upstream/tags/v0.21.6
}

async function startAgentRunInner(
  agentManager: AgentRunController,
  agentId: string,
  prompt: AgentPromptInput,
  logger: Logger,
<<<<<<< HEAD
  options?: StartAgentRunOptions,
): Promise<{ disposition: PromptDispatchDisposition }> {
  const finishCheck = options && finishDispatchChecks.get(options);
  finishCheck?.();
=======
  options: StartAgentRunOptions | undefined,
  promptStart: ForegroundPromptStart,
): Promise<PromptDispatchResult> {
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  const snapshot = agentManager.getAgent(agentId);
  const steered = options?.idleOnly
    ? null
    : await steerOrReplaceActiveRun(agentManager, agentId, prompt, options, promptStart);
  if (
    options?.idleOnly &&
    agentManager.hasInFlightRun(agentId, {
      ignoreSwitchReservationToken: options.switchReservationToken,
    })
  ) {
    throw new AgentTurnBusyError(`Agent ${agentId} is running`);
  }
  if (steered?.disposition === "steered") {
    options?.onDispatch?.("steered");
    return steered;
  }
  finishCheck?.();
  const { iterator, replaced } = steered
    ? { iterator: steered.iterator, replaced: true }
    : await startOrReplaceRun(agentManager, agentId, prompt, options, promptStart);
  logger.trace(
    {
      agentId,
      provider: snapshot?.provider,
      providerSessionId: snapshot?.persistence?.sessionId ?? undefined,
      shouldReplace: replaced,
    },
    "agent.session.start_stream.iterator_returned",
  );
  options?.onDispatch?.("turn_started");
  void (async () => {
    try {
      try {
        await drainAgentRunIterator(iterator);
      } catch (error) {
        if (!isStaleProviderSessionError(error)) throw error;
        logger.info(
          { agentId, err: error },
          "Provider session went stale; reopening from persistence",
        );
<<<<<<< HEAD
        await agentManager.trustedPlugins.daemon(() =>
          agentManager.reloadAgentSession(
            agentId,
            undefined,
            undefined,
            options?.runOptions?.[TRUSTED_OPERATION],
          ),
        );
        const retry = await startOrReplaceRun(agentManager, agentId, prompt, options);
=======
        await agentManager.reloadAgentSession(agentId);
        const retry = await startOrReplaceRun(agentManager, agentId, prompt, options, promptStart);
>>>>>>> refs/remotes/upstream/tags/v0.21.6
        await drainAgentRunIterator(retry.iterator);
      }
      logger.trace(
        {
          agentId,
          provider: snapshot?.provider,
          providerSessionId: snapshot?.persistence?.sessionId ?? undefined,
        },
        "agent.session.iterator.drained",
      );
    } catch (error) {
      logger.trace(
        {
          agentId,
          provider: snapshot?.provider,
          providerSessionId: snapshot?.persistence?.sessionId ?? undefined,
          err: error,
        },
        "agent.session.iterator.error",
      );
      logger.error({ err: error, agentId }, "Agent stream failed");
    } finally {
      promptStart.end();
    }
  })();
  return { disposition: "turn_started", started: promptStart.started };
}

/**
 * Clear the archived flag from a stored agent record.
 * Shared across Session (app/WS), MCP, and CLI so every surface that acts on
 * an archived agent unarchives it the same way.
 */
export async function unarchiveAgentState(
  _agentStorage: AgentStorage,
  agentManager: AgentUnarchiveController,
  agentId: string,
  updates?: { workspaceId?: string; labels?: Record<string, string | null> },
  operationHandle?: TrustedOperationHandle,
): Promise<boolean> {
  const unarchived = await agentManager.unarchiveSnapshot(agentId, updates, operationHandle);
  if (!unarchived) return false;
  agentManager.notifyAgentState(agentId);
  return true;
}

// Fulcra callers import these from here. Upstream moved them to agent-messages.
export {
  formatSystemNotificationPrompt,
  isSystemInjectedEnvelope,
} from "./agent-messages/index.js";

export interface SendPromptToAgentParams {
<<<<<<< HEAD
=======
  idleOnly?: boolean;
  admit?: StartAgentRunOptions["admit"];
  /** Awaited after the agent is loaded and its mode is set, before the prompt is handed to a run. */
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  beforeDispatch?: () => Promise<void>;
  onDispatch?: StartAgentRunOptions["onDispatch"];
  agentManager: AgentManager;
  agentStorage: AgentStorage;
  agentId: string;
  /** Prompt to dispatch to the provider (may include image blocks or wrapped text). */
  prompt: AgentPromptInput;
  /** Daemon timeline metadata for uploaded image attachments; never forwarded to providers. */
  uploadedImages?: readonly UploadedImage[];
  /** Per-message uploaded images for multi-row queued batches so images never leak across rows. */
  uploadedImagesByMessageId?: ReadonlyMap<string, readonly UploadedImage[]>;
  /** Publish canonical prompt before turn_started and gate start settlement on prompt publication. */
  publishPromptBeforeTurnStart?: boolean;
  source?: AgentPromptSource;
  messageId?: string;
  /**
   * FULCRA: the prompt is a daemon notice built with formatSystemNotificationPrompt (report-up,
   * host-link, revive, undelivered notices). Daemon callers only; human sends never set it, so a
   * human-typed envelope is still quoted.
   */
  systemNotice?: true;
  activeTurnBehavior?: ActiveTurnBehavior;
<<<<<<< HEAD
  /** With "steer": never replace a running turn; throws SteerUnavailableError instead. */
  steerOnly?: boolean;
  /** Queue delivery starts a fresh turn. It never steers or replaces a racing turn. */
  queuedOnly?: boolean;
=======
  /** Override whether an active turn that cannot steer may be interrupted/replaced. */
  replaceRunning?: boolean;
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  runOptions?: AgentRunOptions;
  /** Optional mode to set on the agent before the run starts. */
  sessionMode?: string;
  /**
   * Kept for call compatibility. A prompt always refuses an archived receiver.
   * Only an explicit restore action can clear archive state.
   */
  unarchive?: boolean;
  /** See {@link StartAgentRunOptions.clearPendingPermissions}. */
  clearPendingPermissions?: boolean;
  logger: Logger;
}

/** A prompt that does not wait its turn. */
export interface SendDirectPromptParams extends SendPromptToAgentParams {
  agentMessages: Pick<AgentMessageDelivery, "sendDirect">;
  /** Raw message text when the caller has it, used if queueing behind a boundary. */
  text?: string;
  /** Raw message attachments when the caller has them, used if queueing behind a boundary. */
  attachments?: readonly AgentAttachment[];
  /** Lazy attachment persistence invoked only when a direct prompt is queued behind a boundary. */
  resolveAttachments?: () => Promise<AgentAttachment[]>;
  /** The sender's identity for retries of `messageId` when queued behind a boundary. */
  fingerprint?: string;
  /** Resumes a turn the daemon's restart cut off, so queued messages stay behind it. */
  resumesTurn?: boolean;
}

export type SendDirectPromptResult = DirectSendResult<PromptDispatchResult>;

export interface StartCreatedAgentInitialPromptParams {
  agentStorage: AgentStorage;
  agentManager: AgentManager;
  agentId: string;
  snapshot?: ManagedAgent;
  prompt: AgentPromptInput | null;
  uploadedImages?: readonly UploadedImage[];
  source?: AgentPromptSource;
  runOptions?: AgentRunOptions;
  logger: Logger;
}

/**
 * Outer bound on a run reaching "started" after dispatch.
 * Leave time for preparation and Codex's 90-second turn/start request.
 * DaemonClient.sendAgentMessage waits longer so it can receive this error.
 */
const AGENT_RUN_START_TIMEOUT_MS = 120_000;

export async function waitForAgentRunStartWithTimeout(
  agentManager: Pick<AgentManager, "getAgent">,
  agentId: string,
  started: Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  const provider = agentManager.getAgent(agentId)?.provider ?? "provider";
  const startAbort = new AbortController();
  const startTimeout = setTimeout(
    () =>
      startAbort.abort(
        new Error(
          `${provider} run did not start within ${AGENT_RUN_START_TIMEOUT_MS / 1000} seconds (phase: run start)`,
        ),
      ),
    AGENT_RUN_START_TIMEOUT_MS,
  );

  const abortSignal = signal ? AbortSignal.any([startAbort.signal, signal]) : startAbort.signal;
  let onAbort: (() => void) | null = null;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(createStartAbortError(abortSignal.reason));
    if (abortSignal.aborted) onAbort();
    else abortSignal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    await Promise.race([started, aborted]);
  } finally {
    clearTimeout(startTimeout);
    if (onAbort) abortSignal.removeEventListener("abort", onAbort);
  }
}

/**
 * The start wait for a queued prompt. A refused start means the prompt was not delivered; a
 * timed out one stays an abort, since the provider may still run it.
 */
export async function waitForQueuedRunStart(
  agentManager: Pick<AgentManager, "getAgent">,
  agentId: string,
  started: Promise<void>,
): Promise<void> {
  try {
    await waitForAgentRunStartWithTimeout(agentManager, agentId, started);
  } catch (error) {
    if (!(error instanceof Error) || error.name === "AbortError") throw error;
    throw new AgentTurnStartRejectedError(error.message, { cause: error });
  }
}

function createStartAbortError(reason: unknown): Error {
  let message = "wait_for_agent_start aborted";
  if (typeof reason === "string") message = reason;
  else if (reason instanceof Error) message = reason.message;
  return Object.assign(new Error(message), { name: "AbortError" });
}

async function resolvePromptSource(
  source: AgentPromptSource | undefined,
  manager: Pick<AgentManager, "getAgent">,
  storage: AgentStorage,
): Promise<AgentPromptSource | undefined> {
  if (!source || source.kind === "change-request-update" || source.title) return source;
  const title = (
    manager.getAgent(source.agentId)?.config.title ?? (await storage.get(source.agentId))?.title
  )?.trim();
  return title ? { ...source, title } : source;
}

/**
<<<<<<< HEAD
 * Load, optionally change mode, and start a prompt. A prompt never restores an
 * archived receiver. All prompt surfaces share this refusal.
 */
export async function sendPromptToAgent(
  params: SendPromptToAgentParams,
): Promise<{ disposition: PromptDispatchDisposition }> {
  const finishCheck = finishDispatchChecks.get(params);
  finishCheck?.();
  if (params.systemNotice) {
    const { source: _s, messageId, systemNotice: _n, ...rest } = params;
    const notice: PreparedPromptParams = messageId
      ? { ...rest, runOptions: { ...params.runOptions, clientMessageId: messageId } }
      : rest;
    if (finishCheck) finishDispatchChecks.set(notice, finishCheck);
    return sendPreparedPromptToAgent(notice);
  }
  const source = await resolvePromptSource(params.source, params.agentManager, params.agentStorage);
  const delivery = prepareAgentMessage(params.prompt, source, params.messageId);
  const { source: _source, messageId: _messageId, systemNotice: _notice, ...rest } = params;
  const prepared: PreparedPromptParams = {
    ...rest,
    prompt: delivery.prompt,
    runOptions: delivery.messageId
      ? { ...params.runOptions, clientMessageId: delivery.messageId }
      : params.runOptions,
  };
  if (finishCheck) finishDispatchChecks.set(prepared, finishCheck);
  return sendPreparedPromptToAgent(prepared);
=======
 * Full send-prompt orchestration: (optional unarchive) → load → (optional
 * mode change) → start run.
 *
 * Every surface that sends a prompt to an agent (Session/WS, MCP, CLI-through-MCP,
 * chat mentions, notify-on-finish) MUST go through this so behavior can never
 * drift between them.
 *
 * The prompt does not wait in the agent's message queue and does not sweep queued messages:
 * existing queued items stay in the queue until the turn settles or are explicitly promoted.
 *
 * When `unarchive` is false and the agent is archived, the call is a silent
 * no-op (returns the normal turn-start disposition) — the agent is not run.
 */
export async function sendPromptToAgent(
  params: SendDirectPromptParams,
): Promise<SendDirectPromptResult> {
  const {
    agentMessages,
    source,
    messageId,
    text,
    attachments,
    resolveAttachments,
    fingerprint,
    resumesTurn,
    ...send
  } = params;
  return agentMessages.sendDirect(
    {
      recipientId: params.agentId,
      prompt: params.prompt,
      text,
      attachments,
      resolveAttachments,
      uploadedImages: params.uploadedImages,
      source: await resolvePromptSource(source, params.agentManager, params.agentStorage),
      messageId,
      sessionMode: params.sessionMode,
      activeTurnBehavior: params.activeTurnBehavior === "steer" ? "steer" : "interrupt",
      clearPendingPermissions: params.clearPendingPermissions,
      fingerprint,
      unarchive: params.unarchive,
      onDispatch: params.onDispatch,
      resumesTurn,
    },
    (joined) =>
      sendPreparedPromptToAgent({
        ...send,
        prompt: joined.prompt,
        uploadedImages: joined.uploadedImages,
        sessionMode: joined.sessionMode,
        unarchive: joined.unarchive,
        runOptions: joined.messageId
          ? { ...send.runOptions, clientMessageId: joined.messageId }
          : send.runOptions,
      }),
  );
>>>>>>> refs/remotes/upstream/tags/v0.21.6
}

type PreparedPromptParams = Omit<SendPromptToAgentParams, "source" | "messageId" | "systemNotice">;

/**
 * Dispatch daemon-prepared context without reclassifying it as human input.
 * Fulcra daemon notices (finish notices, report-up, host-link sends) built with
 * formatSystemNotificationPrompt must use this path, or the send path quotes them as user text.
 */
export async function sendPreparedPromptToAgent(
<<<<<<< HEAD
  params: PreparedPromptParams,
): Promise<{ disposition: PromptDispatchDisposition }> {
  const finishCheck = finishDispatchChecks.get(params);
  finishCheck?.();
  assertFinalInputCheck(params.runOptions?.[FINAL_INPUT_CHECK]);
  return params.agentManager.withInput(
    params.agentId,
    "prompt",
    params.runOptions?.clientMessageId,
    async (handle) => {
      if (handle)
        params = {
          ...params,
          runOptions: { ...params.runOptions, [TRUSTED_OPERATION]: handle },
        };
      const requireActive = (record: { archivedAt?: string | null } | null) => {
        if (record?.archivedAt)
          throw Object.assign(new Error("The receiver is archived. Restore it first."), {
            code: "QUEUED_RECEIVER_CLOSED",
          });
      };
      requireActive(await params.agentStorage.get(params.agentId));
      finishCheck?.();
      assertFinalInputCheck(params.runOptions?.[FINAL_INPUT_CHECK]);
      try {
        await ensureUnarchivedAgentLoaded(params.agentId, {
          agentManager: params.agentManager,
          agentStorage: params.agentStorage,
          logger: params.logger,
        });
      } catch (error) {
        requireActive(await params.agentStorage.get(params.agentId));
        throw error;
      }

      finishCheck?.();
      if (params.sessionMode) {
        await params.agentManager.setAgentMode(params.agentId, params.sessionMode, handle);
      }
=======
  params: Omit<SendPromptToAgentParams, "source" | "messageId">,
): Promise<PromptDispatchResult> {
  const unarchive = params.unarchive ?? true;

  const record = await params.agentStorage.get(params.agentId);
  let archivedAtToRestore: string | null = null;
  if (record?.archivedAt) {
    if (!unarchive) {
      return { disposition: "turn_started", started: Promise.resolve() };
    }
    if (await unarchiveAgentState(params.agentStorage, params.agentManager, params.agentId)) {
      archivedAtToRestore = record.archivedAt;
    }
  }
>>>>>>> refs/remotes/upstream/tags/v0.21.6

      const runOptions = params.runOptions;

      finishCheck?.();
      assertFinalInputCheck(params.runOptions?.[FINAL_INPUT_CHECK]);
      await params.beforeDispatch?.();
      const startOptions: StartAgentRunOptions = {
        onDispatch: params.onDispatch,
        replaceRunning: !params.queuedOnly,
        activeTurnBehavior: params.activeTurnBehavior,
        clearPendingPermissions: params.clearPendingPermissions,
        steerOnly: params.steerOnly,
        runOptions,
      };
      if (finishCheck) finishDispatchChecks.set(startOptions, finishCheck);
      return await startAgentRun(
        params.agentManager,
        params.agentId,
        params.prompt,
        params.logger,
        startOptions,
      );
    },
    promptPayload(params.prompt, params.runOptions, {
      sessionMode: params.sessionMode,
      unarchive: false,
      replaceRunning: !params.queuedOnly,
      activeTurnBehavior: params.activeTurnBehavior,
      clearPendingPermissions: params.clearPendingPermissions ?? false,
    }),
    params.runOptions?.[TRUSTED_OPERATION],
  );
}

/** Observe startup before dispatch so an immediately completed turn still counts as an accepted start. */
export async function sendPromptToAgentAndWaitForStart(
  params: SendPromptToAgentParams,
): Promise<{ disposition: PromptDispatchDisposition }> {
  let started = false;
  const stop = params.agentManager.subscribe(
    (event) => {
      if (
        event.type === "agent_stream" &&
        event.agentId === params.agentId &&
        event.event.type === "turn_started"
      )
        started = true;
    },
    { replayState: false },
  );
  try {
    const result = await sendPromptToAgent(params);
    if (result.disposition === "turn_started") {
      const check = params.runOptions?.[FINAL_INPUT_CHECK];
      if (check) await waitForFinalInputHandoff(check);
      if (!started) await waitForAgentRunStartWithTimeout(params.agentManager, params.agentId);
    }
    return result;
  } finally {
    stop();
  }
<<<<<<< HEAD
=======

  if (params.idleOnly && params.agentManager.hasInFlightRun(params.agentId)) {
    throw new AgentTurnBusyError(`Agent ${params.agentId} is running`);
  }
  if (params.sessionMode) {
    await params.agentManager.setAgentMode(params.agentId, params.sessionMode);
  }

  await params.beforeDispatch?.();
  if (!params.idleOnly && params.admit?.() === false) {
    throw new Error("Queued agent message was withdrawn");
  }
  return await startAgentRun(params.agentManager, params.agentId, params.prompt, params.logger, {
    replaceRunning: params.replaceRunning ?? !params.idleOnly,
    idleOnly: params.idleOnly,
    admit: params.admit,
    onDispatch: params.onDispatch,
    activeTurnBehavior: params.activeTurnBehavior,
    clearPendingPermissions: params.clearPendingPermissions,
    runOptions: params.runOptions,
    uploadedImages: params.uploadedImages,
    uploadedImagesByMessageId: params.uploadedImagesByMessageId,
    publishPromptBeforeTurnStart: params.publishPromptBeforeTurnStart,
  });
>>>>>>> refs/remotes/upstream/tags/v0.21.6
}

export async function startCreatedAgentInitialPrompt(
  params: StartCreatedAgentInitialPromptParams,
): Promise<ManagedAgent> {
  const currentSnapshot = params.agentManager.getAgent(params.agentId) ?? params.snapshot ?? null;
  if (!currentSnapshot) {
    throw new Error(`Agent ${params.agentId} not found`);
  }

  if (params.prompt === null) {
    return currentSnapshot;
  }

  const delivery = prepareAgentMessage(
    params.prompt,
    await resolvePromptSource(params.source, params.agentManager, params.agentStorage),
    params.runOptions?.clientMessageId,
  );
  const dispatchResult = await startAgentRun(
    params.agentManager,
    params.agentId,
    delivery.prompt,
    params.logger,
    {
      runOptions: { ...params.runOptions, clientMessageId: delivery.messageId },
      uploadedImages: params.uploadedImages,
    },
  );

  if (dispatchResult.disposition === "turn_started") {
    await waitForAgentRunStartWithTimeout(
      params.agentManager,
      params.agentId,
      dispatchResult.started,
    );
  }

  const refreshedSnapshot = params.agentManager.getAgent(params.agentId) ?? params.snapshot ?? null;
  if (!refreshedSnapshot) {
    throw new Error(`Agent ${params.agentId} not found`);
  }
  return refreshedSnapshot;
}

export interface SetupFinishNotificationParams {
  agentManager: AgentManager;
  agentStorage: AgentStorage;
  childAgentId: string;
  callerAgentId: string;
  requireParentOwnership?: boolean;
  /** Arm before dispatch without reporting the previous turn's current outcome. */
  forNextTurn?: boolean;
  logger: Logger;
}

type FinishNotificationReason = "finished" | "errored" | "needs permission" | "was closed";

// The whole result goes to the caller; only runaway output is cut.
const FINISH_NOTIFICATION_MESSAGE_LIMIT = 20_000;

interface FinishNotificationBodyInput {
  childAgentId: string;
  title: string;
  reason: FinishNotificationReason;
  lastAssistantMessage: string | null;
  permissionRequest?: AgentPermissionRequest;
}

function formatFinishNotificationBody(params: FinishNotificationBodyInput): string {
  const statusLine = `Agent ${params.childAgentId} (${params.title}) ${params.reason}.`;
  const sections = [statusLine];
  if (params.reason === "needs permission" && params.permissionRequest) {
    sections.push(
      "Respond with `respond_to_permission` using the `agentId` and `requestId` below.",
      `<permission-request>\n${JSON.stringify(
        {
          agentId: params.childAgentId,
          requestId: params.permissionRequest.id,
          request: params.permissionRequest,
        },
        null,
        2,
      )}\n</permission-request>`,
    );
  }
  let lastAssistantMessage = params.lastAssistantMessage?.trim();
  if (lastAssistantMessage) {
    if (lastAssistantMessage.length > FINISH_NOTIFICATION_MESSAGE_LIMIT) {
      const omitted = lastAssistantMessage.length - FINISH_NOTIFICATION_MESSAGE_LIMIT;
      lastAssistantMessage = `${lastAssistantMessage.slice(0, FINISH_NOTIFICATION_MESSAGE_LIMIT)}\n[truncated ${omitted} chars; use get_agent_activity for the full response]`;
    }
    sections.push(`<agent-response>\n${lastAssistantMessage}\n</agent-response>`);
  }
  return sections.join("\n\n");
}

interface NotifySafelyOptions {
  terminal?: boolean;
  permissionRequest?: AgentPermissionRequest;
}

/**
 * FIX-8 W3: the message id prefix of the daemon's finish notice to a caller. The notice is admitted with source
 * "daemon" (it has no ambient human or agent context), and a trusted plugin (Fulcra's controller) can tell it from a
 * person typing into the caller: a delegated lead keeps its delegation when a child reports back. The prefix alone
 * proves nothing; only the daemon source does.
 */
export const FINISH_NOTIFICATION_MESSAGE_PREFIX = "paseo-notify:";
// A caller waits on a child through one armed notification. Arming again, such as a
// follow-up prompt while the child still runs, replaces the earlier one so the child's
// next finish reaches the caller once.
const armedFinishNotifications = new WeakMap<AgentManager, Map<string, () => void>>();

/** A queued follow-up replaces the earlier finish notice before that turn can finish. */
export function disarmFinishNotification(
  agentManager: AgentManager,
  childId: string,
  callerId: string,
): void {
  const arms = armedFinishNotifications.get(agentManager);
  const key = JSON.stringify([childId, callerId]);
  arms?.get(key)?.();
  arms?.delete(key);
}

/** FULCRA(orchestration): a caller already waits on this child's finish, so report-up stays quiet for it. */
export function hasArmedFinishNotification(
  agentManager: AgentManager,
  childAgentId: string,
  callerAgentId: string,
): boolean {
  return (
    armedFinishNotifications
      .get(agentManager)
      ?.has(JSON.stringify([childAgentId, callerAgentId])) ?? false
  );
}

/** Use the saved owner when present. Repeated inputs in one turn keep the same notice. */
export async function armPromptFinishNotification(
  params: SetupFinishNotificationParams,
): Promise<string | null> {
  const target =
    params.agentManager.getAgent(params.childAgentId) ??
    (await params.agentStorage.get(params.childAgentId));
  if (
    noticePaused(
      params.agentStorage.noticePausePath,
      target,
      (id) => params.agentManager.getAgent(id) ?? params.agentStorage.getCached(id),
    )
  )
    throw new NoticePausedError();
  let notice;
  try {
    notice = await params.agentStorage.rearmFinishNotice(
      params.childAgentId,
      params.callerAgentId,
      true,
    );
  } catch (error) {
    if ((error as { code?: string })?.code === "FINISH_NOTICE_PENDING")
      throw new SteerUnavailableError(params.childAgentId);
    throw error;
  }
  if (notice) return notice.messageId;
  setupFinishNotification(params);
  return null;
}

export function setupFinishNotification(params: SetupFinishNotificationParams): void {
  const {
    agentManager,
    agentStorage,
    childAgentId,
    callerAgentId,
    requireParentOwnership = false,
    logger,
  } = params;
  const finishEventId = `${childAgentId}:${randomUUID()}`;
  const armedAt = Date.now();
  let hasSeenRunning = agentManager.getAgent(childAgentId)?.lifecycle === "running";
  let waitingForTurn = params.forNextTurn === true;
  let stopped = false;
  let superseded = false;
  const checkIdentity = agentManager.captureFinishNotificationCheck(childAgentId, callerAgentId);
  const checkCurrent = () => {
    if (superseded || agentManager.nativeReportOwnsFinish(childAgentId, callerAgentId))
      throw new Error("Finish notification superseded by current wake ownership");
    checkIdentity();
  };
  const notifiedPermissionRequestIds = new Set<string>();
  let unsubscribe: (() => void) | null = null;
  let notificationQueue = Promise.resolve();

  const armedByManager = armedFinishNotifications.get(agentManager) ?? new Map();
  armedFinishNotifications.set(agentManager, armedByManager);
  const armedKey = JSON.stringify([childAgentId, callerAgentId]);
  armedByManager.get(armedKey)?.();
  const cancel = () => {
    superseded = true;
    stop();
  };
  armedByManager.set(armedKey, cancel);
  if (agentManager.nativeReportOwnsFinish(childAgentId, callerAgentId)) {
    cancel();
    armedByManager.delete(armedKey);
    return;
  }

  function stop(): void {
    if (stopped) return;
    stopped = true;
    unsubscribe?.();
  }

  async function notify(
    reason: FinishNotificationReason,
    permissionRequest?: AgentPermissionRequest,
  ): Promise<void> {
    checkCurrent();
    const callerRecord = await agentStorage.get(callerAgentId);
    checkCurrent();
    if (callerRecord?.archivedAt) {
      return;
    }

    const record = await agentStorage.get(childAgentId);
    checkCurrent();
    if (requireParentOwnership && getParentAgentIdFromLabels(record?.labels) !== callerAgentId) {
      return;
    }
    const title = record?.title ?? childAgentId;
    const lastAssistantMessage = await agentManager.getLastAssistantMessage(childAgentId);
    checkCurrent();
    if (!finishNotificationWanted(reason, lastAssistantMessage)) {
      return;
    }
    // FU-495: the child already reported to the caller by a direct message since this notice was armed, so a plain
    // finished notice would repeat it and wake the caller twice. Errors, permission requests and closed chats still go.
    const repliedAt = lastAgentMessageDeliveredAt(childAgentId, callerAgentId);
    if (reason === "finished" && repliedAt !== null && repliedAt >= armedAt) {
      return;
    }
    const body = formatFinishNotificationBody({
      childAgentId,
      title,
      reason,
      lastAssistantMessage,
      permissionRequest,
    });

    const cost = sessionCost(
      agentManager.getAgent(childAgentId)?.costRecords ?? record?.costRecords,
    );
    const prompt = formatSystemNotificationPrompt(
      cost && reason !== "needs permission"
        ? loadAgentPolicy("report-notices").formatWorkerFinish(body, cost)
        : body,
    );
    const messageId = `${FINISH_NOTIFICATION_MESSAGE_PREFIX}${randomUUID()}`;
    // FULCRA(orchestration): only the owner steers. The notice comes from the daemon, so like a chat's message it
    // waits until the caller's turn ends (held-sends.ts) and is then sent with the daemon source.
    const deliver = () =>
      withLeadEvent(permissionRequest ? "permission" : "finished_turn", () =>
        agentManager.trustedPlugins.daemon(async () => {
          checkCurrent();
          const dispatcher = leadEventsFor(agentManager);
          const finalCheck = createFinalInputCheck(checkCurrent);
          // Daemon-prepared notice: sendPreparedPromptToAgent keeps the plain system envelope and the notice id.
          const dispatch: PreparedPromptParams = {
            agentManager,
            agentStorage,
            agentId: callerAgentId,
            prompt,
            runOptions: { clientMessageId: messageId, [FINAL_INPUT_CHECK]: finalCheck },
            activeTurnBehavior: "steer",
            steerOnly: true,
            unarchive: false,
            logger,
          };
          finishDispatchChecks.set(dispatch, checkCurrent);
          checkCurrent();
          await sendPreparedPromptToAgent(dispatch);
          await waitForFinalInputHandoff(finalCheck);
          if (reason === "finished")
            dispatcher?.noteDelivered(callerAgentId, {
              eventId: finishEventId,
              sourceId: childAgentId,
              kind: "finished_turn",
            });
        }),
      );
    // Wait for the delivery: the notice stays armed until it is sent, so a newer arm still supersedes it.
    await heldSendsFor(agentManager, logger).holdAndWait(callerAgentId, deliver);
  }

  function notifySafely(reason: FinishNotificationReason, options: NotifySafelyOptions = {}): void {
    if (stopped) return;
    if (options.terminal ?? true) stop();
    notificationQueue = notificationQueue
      .then(() =>
        agentManager.trustedPlugins.daemon(() => notify(reason, options.permissionRequest)),
      )
      .catch((error) => {
        superseded = true;
        logger.error(
          { err: error, childAgentId, callerAgentId, reason },
          "Failed to notify caller agent",
        );
      })
      .finally(() => {
        if (stopped && armedByManager.get(armedKey) === cancel) armedByManager.delete(armedKey);
      });
  }

  unsubscribe = agentManager.subscribe(
    (event) => {
      if (stopped) {
        return;
      }

      if (event.type === "agent_state") {
        for (const requestId of notifiedPermissionRequestIds) {
          if (!event.agent.pendingPermissions.has(requestId)) {
            notifiedPermissionRequestIds.delete(requestId);
          }
        }
        if (event.agent.lifecycle === "running") {
          waitingForTurn = false;
          if (event.agent.pendingPermissions.size === 0) {
            hasSeenRunning = true;
          }
          return;
        }
        if (event.agent.lifecycle === "error") {
          if (waitingForTurn) return;
          notifySafely("errored");
          return;
        }
        if (event.agent.lifecycle === "idle" && hasSeenRunning) {
          if (agentManager.hasPendingSteer(childAgentId)) return;
          notifySafely("finished");
          return;
        }
        if (event.agent.lifecycle === "closed") {
          notifySafely("was closed");
          return;
        }
        return;
      }

      if (event.type !== "agent_stream") {
        return;
      }

      if (event.event.type === "permission_requested") {
        // A permission pause is an intermediate checkpoint. Forget the run
        // observed before it so an idle state during follow-up startup cannot
        // masquerade as the final completion.
        hasSeenRunning = false;
        if (!notifiedPermissionRequestIds.has(event.event.request.id)) {
          notifiedPermissionRequestIds.add(event.event.request.id);
          notifySafely("needs permission", {
            terminal: false,
            permissionRequest: event.event.request,
          });
        }
        return;
      }

      if (event.event.type === "permission_resolved") {
        notifiedPermissionRequestIds.delete(event.event.requestId);
        const childAgent = agentManager.getAgent(childAgentId);
        if (childAgent?.pendingPermissions.size === 0) {
          hasSeenRunning = childAgent.lifecycle === "running";
        }
      }
    },
    { agentId: childAgentId, replayState: false },
  );

  // Check if the child is already running (catches the case where
  // the lifecycle flipped before our subscribe call was processed).
  // Do NOT treat an immediate "idle" as "finished" — the agent may
  // not have started yet (streamAgent sets a pending run before
  // transitioning to "running").
  if (params.forNextTurn) return;
  const childSnapshot = agentManager.getAgent(childAgentId);
  if (!childSnapshot || childSnapshot.lifecycle === "closed") {
    stop();
    return;
  }
  if (childSnapshot.lifecycle === "running") {
    hasSeenRunning = true;
  } else if (childSnapshot.lifecycle === "error") {
    notifySafely("errored");
  }
}
