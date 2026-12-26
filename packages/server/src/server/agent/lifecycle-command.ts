import { deferredCommandPayload as commandPayload } from "./trusted-operation.js";
import type { TrustedOperationHandle } from "../plugins/trusted.js";
import type { TrustedPayloadV11 } from "@getpaseo/protocol/trusted-input";
import type { Logger } from "pino";

import {
  AgentRunCancellationError,
  type AgentRunCancellationResult,
  type ManagedAgent,
} from "./agent-manager.js";
import type { StoredAgentRecord } from "./agent-storage.js";
<<<<<<< HEAD
import { SEAT_LABEL } from "@getpaseo/protocol/agent-labels";
import type { AgentProviderNotice } from "./agent-sdk-types.js";
=======
import type { AgentProvider, AgentProviderNotice } from "./agent-sdk-types.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.2

export type LifecycleAgentSnapshot = Pick<ManagedAgent, "id" | "cwd" | "lifecycle" | "internal">;

export interface LifecycleAgentManager {
  withInput<T>(
    agentId: string,
    kind: import("@getpaseo/plugin/server").TrustedInputKind,
    messageId: string | undefined,
    operation: (handle?: TrustedOperationHandle) => T,
    payload?: TrustedPayloadV11 | (() => TrustedPayloadV11),
    handle?: TrustedOperationHandle,
  ): T;
  getAgent(agentId: string): LifecycleAgentSnapshot | null;
  hasInFlightRun(agentId: string): boolean;
<<<<<<< HEAD
  cancelAgentRun(
    agentId: string,
    handle?: TrustedOperationHandle,
  ): Promise<AgentRunCancellationResult>;
  clearAgentAttention(agentId: string): Promise<void>;
  preflightArchiveDescendants(agentId: string): Promise<void>;
  archiveAgent(agentId: string, handle?: TrustedOperationHandle): Promise<{ archivedAt: string }>;
  archiveSnapshot(
    agentId: string,
    archivedAt: string,
    handle?: TrustedOperationHandle,
  ): Promise<StoredAgentRecord>;
  closeAgent(agentId: string, handle?: TrustedOperationHandle): Promise<void>;
  assertWorkCloseAllowed?(agentId: string): Promise<void>;
=======
  cancelAgentRun(agentId: string): Promise<AgentRunCancellationResult>;
  archiveAgentForClient(
    agentId: string,
    options?: { actorAgentId?: string },
  ): Promise<{ archivedAt: string }>;
  closeAgent(agentId: string): Promise<void>;
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  setLabels(agentId: string, labels: Record<string, string>): Promise<void>;
  detachAgent(agentId: string): Promise<{
    record: StoredAgentRecord;
    live: boolean;
    previousParentAgentId: string | null;
  }>;
  notifyAgentState(agentId: string): void;
  setAgentMode(
    agentId: string,
    modeId: string,
    options?: { expectedProvider?: AgentProvider },
  ): Promise<AgentProviderNotice | null>;
  updateAgentMetadata(
    agentId: string,
    updates: {
      title?: string;
      labels?: Record<string, string>;
    },
  ): Promise<void>;
}

export interface LifecycleAgentStorage {
  get(agentId: string): Promise<StoredAgentRecord | null>;
  upsert(record: StoredAgentRecord): Promise<void>;
  // Orca R3b. Optional so every existing storage double keeps compiling; AgentStorage implements it.
  normalizeInterruptedTurn?(
    agentId: string,
    marker: { detectedAt: string; bootId: string | null },
    stillUnloaded: () => boolean,
  ): Promise<StoredAgentRecord | null>;
}

export interface AgentLifecycleCommandDependencies {
  agentManager: LifecycleAgentManager;
  agentStorage: LifecycleAgentStorage;
  logger: Logger;
}

<<<<<<< HEAD
export interface CancelAgentRunResult {
  agent: LifecycleAgentSnapshot;
  cancelled: boolean;
}

interface RequestedAgentRunCancellation extends CancelAgentRunResult {
  cancellation: AgentRunCancellationResult;
}

type CancellationDependencies = Pick<AgentLifecycleCommandDependencies, "agentManager" | "logger"> &
  Partial<Pick<AgentLifecycleCommandDependencies, "agentStorage">>;

// Orca R3b (review F2). Only the explicit stop command may normalise an unloaded agent's stored record: that is the
// path the admission patch guards as human input (its anchor is cancelAgentRunCommand's first line). Every other
// caller -- archiveAgentCommand today -- gets the old behaviour whatever its dependencies carry.
interface CancellationOptions {
  readonly operationHandle?: TrustedOperationHandle;
  readonly normalizeUnloadedStoredTurn?: true;
}

async function requestAgentRunCancellation(
  dependencies: CancellationDependencies,
  agentId: string,
  options: CancellationOptions = {},
): Promise<RequestedAgentRunCancellation> {
  const { agentManager, logger } = dependencies;
  const agent = agentManager.getAgent(agentId);
  if (!agent) {
    // Orca R3b. An agent no process has loaded runs no turn. A stored running/initializing record for it is a
    // dead turn: stop normalises it to idle (with the interruption marker) and reports not_running, instead of
    // failing with "not found" and leaving the stored status running forever.
    const stored = options.normalizeUnloadedStoredTurn
      ? await dependencies.agentStorage?.get(agentId)
      : null;
    if (stored && dependencies.agentStorage?.normalizeInterruptedTurn) {
      const normalized = await dependencies.agentStorage.normalizeInterruptedTurn(
        agentId,
        { detectedAt: new Date().toISOString(), bootId: null },
        () => agentManager.getAgent(agentId) === null,
      );
      const record = normalized ?? (await dependencies.agentStorage.get(agentId)) ?? stored;
      logger.info(
        { agentId, normalized: normalized !== null },
        "cancelAgentRunCommand: agent not loaded; stored turn is not running",
      );
      return {
        agent: { id: record.id, cwd: record.cwd, lifecycle: record.lastStatus },
        cancelled: false,
        cancellation: { status: "not_running" },
      };
    }
    logger.trace({ agentId }, "cancelAgentRunCommand: agent not found");
    throw new Error(`Agent ${agentId} not found`);
=======
export async function cancelAgentRunCommand(
  dependencies: AgentLifecycleCommandDependencies,
  agentId: string,
): Promise<{ cancelled: boolean }> {
  const { agentManager, agentStorage, logger } = dependencies;
  const agent = agentManager.getAgent(agentId);
  if (!agent) {
    const record = await agentStorage.get(agentId);
    if (!record) {
      logger.trace({ agentId }, "cancelAgentRunCommand: agent not found");
      throw new Error(`Agent ${agentId} not found`);
    }
    return { cancelled: false };
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  }

  const hasInFlightRun = agentManager.hasInFlightRun(agentId);
  if (!hasInFlightRun) {
    logger.trace(
      { agentId, lifecycle: agent.lifecycle, hasInFlightRun },
      "cancelAgentRunCommand: skipping because agent is not running",
    );
    return { cancelled: false };
  }

  logger.debug(
    { agentId, lifecycle: agent.lifecycle, hasInFlightRun },
    "cancelAgentRunCommand: interrupting",
  );
  const startedAt = Date.now();
  const cancellation = await agentManager.cancelAgentRun(agentId, options.operationHandle);
  logger.debug(
    { agentId, cancellation: cancellation.status, durationMs: Date.now() - startedAt },
    "cancelAgentRunCommand: cancelAgentRun completed",
  );

<<<<<<< HEAD
  return {
    agent,
    cancelled: cancellation.status === "settled",
    cancellation,
  };
}

export async function cancelAgentRunCommand(
  dependencies: CancellationDependencies,
  agentId: string,
): Promise<CancelAgentRunResult> {
  return dependencies.agentManager.withInput(
    agentId,
    "cancel",
    undefined,
    async (operationHandle) => {
      const result = await requestAgentRunCancellation(dependencies, agentId, {
        normalizeUnloadedStoredTurn: true,
        operationHandle,
      });
      if (result.cancellation.status === "refused") {
        dependencies.logger.warn(
          { agentId },
          "cancelAgentRunCommand: reported running but no active run was cancelled",
        );
        throw new AgentRunCancellationError(agentId, "stop");
      }

      return { agent: result.agent, cancelled: result.cancelled };
    },
    commandPayload("cancel"),
  );
=======
  if (cancellation.status === "refused") {
    logger.warn(
      { agentId },
      "cancelAgentRunCommand: reported running but no active run was cancelled",
    );
    throw new AgentRunCancellationError(agentId, "stop");
  }

  return { cancelled: cancellation.status === "settled" };
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

export interface ArchiveAgentResult {
  agentId: string;
  archivedAt: string;
  /** Null for an internal agent, which is closed and leaves no record behind. */
  record: StoredAgentRecord | null;
}

export async function archiveAgentCommand(
  dependencies: AgentLifecycleCommandDependencies,
  agentId: string,
<<<<<<< HEAD
  handle?: TrustedOperationHandle,
): Promise<ArchiveAgentResult> {
  return dependencies.agentManager.withInput(
    agentId,
    "archive",
    undefined,
    async (operationHandle) => {
      await dependencies.agentManager.preflightArchiveDescendants(agentId);
      const liveAgent = dependencies.agentManager.getAgent(agentId);
      let record: StoredAgentRecord | null;
      if (liveAgent) {
        await requestAgentRunCancellation(dependencies, agentId, { operationHandle });
        await dependencies.agentManager.clearAgentAttention(agentId).catch(() => undefined);
        const archived = await dependencies.agentManager.archiveAgent(agentId, operationHandle);
        if (liveAgent.internal) {
          return { agentId, archivedAt: archived.archivedAt, record: null };
        }
        record = await dependencies.agentStorage.get(agentId);
      } else {
        record = await archiveStoredAgent(dependencies, agentId, operationHandle);
      }

      if (!record) {
        throw new Error(`Agent not found in storage after archive: ${agentId}`);
      }
      if (!record.archivedAt) {
        throw new Error(`Agent missing archivedAt after archive: ${agentId}`);
      }

      return {
        agentId,
        archivedAt: record.archivedAt,
        record,
      };
    },
    commandPayload("archive"),
    handle,
  );
=======
  options?: { actorAgentId?: string },
): Promise<ArchiveAgentResult> {
  const { archivedAt } = options?.actorAgentId
    ? await dependencies.agentManager.archiveAgentForClient(agentId, {
        actorAgentId: options.actorAgentId,
      })
    : await dependencies.agentManager.archiveAgentForClient(agentId);
  const record = await dependencies.agentStorage.get(agentId);
  return { agentId, archivedAt, record };
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

export async function closeAgentCommand(
  dependencies: Pick<AgentLifecycleCommandDependencies, "agentManager">,
  agentId: string,
  handle?: TrustedOperationHandle,
): Promise<void> {
  // FU-349: closing the session is not acceptance. Refuse before any effect when work is unapproved.
  await dependencies.agentManager.assertWorkCloseAllowed?.(agentId);
  await dependencies.agentManager.closeAgent(agentId, handle);
}

export interface UpdateAgentResult {
  accepted: boolean;
  error: string | null;
}

export async function updateAgentCommand(
  dependencies: Pick<AgentLifecycleCommandDependencies, "agentManager">,
  input: {
    agentId: string;
    name?: string;
    labels?: Record<string, string>;
    /** FULCRA(orchestration): only the controller writes the main assistant label, from its seat bindings. */
    seatWriter?: boolean;
  },
): Promise<UpdateAgentResult> {
  const title = input.name?.trim();
  const labels = input.labels && Object.keys(input.labels).length > 0 ? input.labels : undefined;
  if (labels && Object.hasOwn(labels, SEAT_LABEL) && !input.seatWriter)
    return {
      accepted: false,
      error: `${SEAT_LABEL} follows the main assistant seat. Use "Make main assistant" in team setup.`,
    };

  if (!title && !labels) {
    return {
      accepted: false,
      error: "Nothing to update (provide name and/or labels)",
    };
  }

  await dependencies.agentManager.updateAgentMetadata(input.agentId, {
    ...(title ? { title } : {}),
    ...(labels ? { labels } : {}),
  });

  return {
    accepted: true,
    error: null,
  };
}

export interface DetachAgentResult {
  agentId: string;
  record: StoredAgentRecord;
  live: boolean;
  previousParentAgentId: string | null;
}

export async function detachAgentCommand(
  dependencies: Pick<AgentLifecycleCommandDependencies, "agentManager">,
  agentId: string,
): Promise<DetachAgentResult> {
  const result = await dependencies.agentManager.detachAgent(agentId);
  return {
    agentId,
    ...result,
  };
}

export async function setAgentModeCommand(
  dependencies: Pick<AgentLifecycleCommandDependencies, "agentManager">,
  input: {
    agentId: string;
    modeId: string;
    expectedProvider?: AgentProvider;
  },
): Promise<{ modeId: string; notice: AgentProviderNotice | null }> {
  const notice = await dependencies.agentManager.setAgentMode(
    input.agentId,
    input.modeId,
    input.expectedProvider ? { expectedProvider: input.expectedProvider } : undefined,
  );
  return { modeId: input.modeId, notice };
}
<<<<<<< HEAD

async function archiveStoredAgent(
  dependencies: Pick<AgentLifecycleCommandDependencies, "agentManager" | "agentStorage">,
  agentId: string,
  operationHandle?: TrustedOperationHandle,
): Promise<StoredAgentRecord> {
  const existing = await dependencies.agentStorage.get(agentId);
  if (!existing) {
    throw new Error(`Agent not found: ${agentId}`);
  }

  if (existing.archivedAt) {
    return existing;
  }

  const archivedAt = new Date().toISOString();
  return dependencies.agentManager.archiveSnapshot(agentId, archivedAt, operationHandle);
}
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.2
