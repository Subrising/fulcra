import type { Logger } from "pino";

import type { AgentProvider, AgentSessionConfig } from "./agent-sdk-types.js";
import type { AgentManager, ManagedAgent } from "./agent-manager.js";
import type { AgentStorage, StoredAgentRecord } from "./agent-storage.js";
import {
  buildConfigOverrides,
  buildSessionConfig,
  extractAttention,
  extractTimestamps,
  isStoredAgentProviderAvailable,
  toAgentPersistenceHandle,
} from "../persistence-hooks.js";

export class AgentNotFoundError extends Error {
  constructor(agentId: string) {
    super(`Agent not found: ${agentId}`);
    this.name = "AgentNotFoundError";
  }
}

const pendingAgentInitializations = new Map<string, Promise<ManagedAgent>>();

/** Registration can finish while history hydration is still pending. */
export function agentLoadInProgress(agentId: string): boolean {
  return pendingAgentInitializations.has(agentId);
}

export type AgentLoaderManager = Pick<
  AgentManager,
  "createAgentFromRecord" | "getAgent" | "getRegisteredProviderIds" | "resumeAgentFromPersistence"
> &
  Partial<Pick<AgentManager, "waitForAgentClose" | "reconcilePendingProviderSwitch">>;

export interface EnsureAgentLoadedDeps {
  configOverrides?: Partial<import("./agent-sdk-types.js").AgentSessionConfig>;
  agentManager: AgentLoaderManager;
  agentStorage: AgentStorage;
  validProviders?: Iterable<AgentProvider>;
  purpose?: "history" | "interactive";
  logger: Logger;
  /** Refusal-only freshness check for a delayed automatic message. */
  requireRecord?: (record: StoredAgentRecord | null) => void;
}

/** The agent's history to read: from its runtime, or stored, with no provider session opened. */
export type AgentHistorySource =
  | { kind: "live"; agent: ManagedAgent }
  | { kind: "stored"; record: StoredAgentRecord };

export interface LoadAgentHistoryDeps extends EnsureAgentLoadedDeps {
  agentManager: AgentLoaderManager & Pick<AgentManager, "hasStoredHistory">;
}

/**
 * Resolves an agent for reading its history. A loaded agent is read live. A stored agent whose
 * history the timeline holds is read without resuming its provider, so it reads even when its
 * provider is no longer available. Otherwise the provider is resumed, which imports its history
 * and requires the provider.
 */
export async function loadAgentHistory(
  agentId: string,
  deps: LoadAgentHistoryDeps,
): Promise<AgentHistorySource> {
  const live = deps.agentManager.getAgent(agentId);
  if (live) return { kind: "live", agent: live };
  await deps.agentManager.reconcilePendingProviderSwitch?.(agentId);
  const record = await deps.agentStorage.get(agentId);
  if (!record) throw new AgentNotFoundError(agentId);
  if (await deps.agentManager.hasStoredHistory(agentId)) {
    return { kind: "stored", record };
  }
  return { kind: "live", agent: await ensureAgentLoaded(agentId, deps) };
}

/** Where an agent's slash commands are listed from. */
export type AgentCommandsSource =
  | { kind: "live"; agent: ManagedAgent }
  | { kind: "draft"; config: AgentSessionConfig };

/**
 * Resolves an agent for listing its slash commands. A loaded agent answers from its session. An
 * unloaded one runs the close barriers and the pending provider-switch reconcile, then lists
 * through a short-lived draft session built from the repaired record, so an idle chat does not
 * start its provider process. Archived agents are not listable (null). Records with no model or
 * with a launch env are resumed instead, since the draft path cannot carry either.
 */
export async function loadAgentCommands(
  agentId: string,
  deps: EnsureAgentLoadedDeps,
): Promise<AgentCommandsSource | null> {
  const live = deps.agentManager.getAgent(agentId);
  if (!live) {
    await deps.agentManager.waitForAgentClose?.(agentId);
    await deps.agentManager.reconcilePendingProviderSwitch?.(agentId);
  }
  // Read the record even when loaded: a timeline read loads an archived agent for history, and
  // listing its commands would start the provider process.
  const record = await deps.agentStorage.get(agentId);
  if (record?.archivedAt) return null;
  if (live && !record) return { kind: "live", agent: live };
  if (!record) return null;
  if (!live && !record.launchEnv) {
    const config = buildSessionConfig(record, {
      validProviders: deps.validProviders ?? deps.agentManager.getRegisteredProviderIds(),
    });
    if (config?.model) return { kind: "draft", config };
  }
  return { kind: "live", agent: await ensureAgentLoaded(agentId, deps) };
}

async function requireLoadableRecord(
  agentId: string,
  deps: EnsureAgentLoadedDeps,
): Promise<StoredAgentRecord> {
  const record = await deps.agentStorage.get(agentId);
  if (!record) {
    throw new AgentNotFoundError(agentId);
  }
  const validProviders = deps.validProviders ?? deps.agentManager.getRegisteredProviderIds();
  if (!isStoredAgentProviderAvailable(record, validProviders)) {
    throw new Error(`Agent ${agentId} references unavailable provider '${record.provider}'`);
  }
  return record;
}

export async function ensureUnarchivedAgentLoaded(
  agentId: string,
  deps: EnsureAgentLoadedDeps & {
    agentManager: AgentLoaderManager & Pick<AgentManager, "closeAgent">;
  },
): Promise<ManagedAgent> {
  const record = await deps.agentStorage.get(agentId);
  if (record?.archivedAt) {
    throw new Error(`Agent is archived: ${agentId}`);
  }

  const agent = await ensureAgentLoaded(agentId, deps);
  const latestRecord = await deps.agentStorage.get(agentId);
  if (latestRecord?.archivedAt) {
    await deps.agentManager.closeAgent(agentId).catch((error: unknown) => {
      deps.logger.warn({ err: error, agentId }, "Failed to close concurrently archived agent");
    });
    throw new Error(`Agent is archived: ${agentId}`);
  }

  return agent;
}

export async function ensureAgentLoaded(
  agentId: string,
  deps: EnsureAgentLoadedDeps,
): Promise<ManagedAgent> {
  await deps.agentManager.waitForAgentClose?.(agentId);

  const inflight = pendingAgentInitializations.get(agentId);
  if (inflight) {
    return inflight;
  }

  const existing = deps.agentManager.getAgent(agentId);
  if (existing) {
    return existing;
  }

  // A close may have started after the first barrier observed no in-flight
  // work. Once the live lookup is empty, this second barrier closes that gap
  // before storage-backed resume begins.
  await deps.agentManager.waitForAgentClose?.(agentId);

  const laterInflight = pendingAgentInitializations.get(agentId);
  if (laterInflight) {
    return laterInflight;
  }

  const initPromise = (async () => {
<<<<<<< HEAD
    const record = await deps.agentStorage.get(agentId);
    deps.requireRecord?.(record);
    if (!record) {
      throw new AgentNotFoundError(agentId);
    }

=======
    await deps.agentManager.reconcilePendingProviderSwitch?.(agentId);
    const record = await requireLoadableRecord(agentId, deps);
>>>>>>> refs/remotes/upstream/tags/v0.22.0
    const validProviders = deps.validProviders ?? deps.agentManager.getRegisteredProviderIds();
    const handle = toAgentPersistenceHandle(validProviders, record.persistence);
    if (!handle && deps.requireRecord)
      throw Object.assign(new Error("The receiver has no saved provider session"), {
        code: "QUEUED_RECEIVER_CHANGED",
      });

    let snapshot: ManagedAgent;
    if (handle) {
      snapshot = await deps.agentManager.resumeAgentFromPersistence(
        handle,
        { ...buildConfigOverrides(record), ...deps.configOverrides },
        agentId,
<<<<<<< HEAD
        { ...extractTimestamps(record), attention: extractAttention(record) },
        record.archivedAt ? { purpose: "history" } : undefined,
        ...(deps.requireRecord ? ([deps.requireRecord] as const) : ([] as const)),
=======
        {
          ...extractTimestamps(record),
          attention: extractAttention(record),
          approveProjectResources: !record.archivedAt,
        },
        deps.purpose ? { purpose: deps.purpose } : undefined,
>>>>>>> refs/remotes/upstream/tags/v0.22.0
      );
      deps.logger.info({ agentId, provider: record.provider }, "Agent resumed from persistence");
    } else {
      // No provider handle to resume: this starts the agent's first session rather than
      // bringing one back, so it stamps activity and carries no stored attention. Records
<<<<<<< HEAD
      // without a handle never got far enough to accumulate either.
      const config = buildSessionConfig(record, {
        validProviders,
      });
      if (!config) {
        throw new Error(`Agent ${agentId} references unavailable provider '${record.provider}'`);
      }
      snapshot = await deps.agentManager.createAgent(config, agentId, {
        labels: record.labels,
        workspaceId: record.workspaceId,
        owner: record.owner,
        // An existing record keeps its stored mode, missing or not; only brand-new sessions get the default.
        fromStoredRecord: true,
        env: record.launchEnv,
      });
=======
      // without a handle never got far enough to accumulate either. The manager rereads the
      // record inside the agent's lane, so a write that lands after this read is not lost.
      snapshot = await deps.agentManager.createAgentFromRecord(agentId, deps.purpose);
>>>>>>> refs/remotes/upstream/tags/v0.22.0
      deps.logger.info({ agentId, provider: record.provider }, "Agent created from stored config");
    }

    return deps.agentManager.getAgent(agentId) ?? snapshot;
  })();

  pendingAgentInitializations.set(agentId, initPromise);

  try {
    return await initPromise;
  } finally {
    const current = pendingAgentInitializations.get(agentId);
    if (current === initPromise) {
      pendingAgentInitializations.delete(agentId);
    }
  }
}
