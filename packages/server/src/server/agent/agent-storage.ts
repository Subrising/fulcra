import { z } from "zod";
import { FulcraFields } from "./fulcra-state.js";
import type { Logger } from "pino";
import type { JsonValue } from "@getpaseo/protocol/agent-types";

<<<<<<< HEAD
import type { AgentTimeline } from "./timeline/index.js";
import { writeJsonFileAtomic } from "../atomic-file.js";
=======
import { DatabaseClosedError, type DaemonDatabase } from "../database/index.js";
import { moveToBackup } from "../file-backup.js";
>>>>>>> refs/remotes/upstream/tags/v0.23.3
import {
  AgentFeatureSchema,
  AgentMetricSchema,
  AgentOptionControlSchema,
  AgentStatusSchema,
} from "../messages.js";
import { toStoredAgentRecord } from "./agent-projections.js";
import { importLegacyAgentRecords } from "./agent-storage-legacy.js";
import {
  AgentStorageTable,
  MAX_AGENT_QUERY_LIMIT,
  agentStorageSchema,
  encodeAgentRecord,
  isMidTurn,
  resolveAgentRowOrderDirections,
  type ImportHoldings,
  providerSessionHandles,
  type AgentHead,
  type AgentQueryFilter,
  type AgentRowBatch,
  type AgentRowQuery,
} from "./agent-storage-table.js";
import type { ManagedAgent } from "./agent-manager.js";
import {
  type AgentCapabilityFlags,
  type AgentMode,
  type AgentSessionConfig,
  type AgentSlashCommand,
} from "./agent-sdk-types.js";
import { AGENT_MODE_OBJECT_SCHEMA } from "./provider-catalog-cache.js";
import { AgentOwnerSchema, type DaemonAgentOwner } from "./agent-owner.js";
import { controlsFromFeatures } from "@getpaseo/protocol/option-controls";
import { foldFeatureValues } from "./option-controls.js";

const SERIALIZABLE_CONFIG_SCHEMA = z
  .object({
    modeId: z.string().nullable().optional(),
    model: z.string().nullable().optional(),
    thinkingOptionId: z.string().nullable().optional(),
    // COMPAT(featureValues): added in v0.15.0, remove after 2027-05-01. Read-only; folded on parse.
    featureValues: z.record(z.string(), z.unknown()).nullable().optional(),
    providerOptions: z.record(z.string(), z.unknown()).nullable().optional(),
    toolPolicy: z
      .object({
        preapproved: z.array(
          z.discriminatedUnion("kind", [
            z.object({ kind: z.literal("mcp"), server: z.string(), tool: z.string() }).strict(),
            z.object({ kind: z.literal("tool"), name: z.string() }).strict(),
          ]),
        ),
        unmatched: z.enum(["ask", "deny"]).optional(),
        denyMessage: z.string().optional(),
      })
      .strict()
      .nullable()
      .optional(),
    systemPrompt: z.string().nullable().optional(),
    mcpServers: z.record(z.string(), z.any()).nullable().optional(),
  })
  .nullable()
  .optional();

const PERSISTENCE_HANDLE_OBJECT_SCHEMA = z.object({
  provider: z.string(),
  sessionId: z.string(),
  nativeHandle: z.any().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

const STORED_CAPABILITY_FLAGS_SCHEMA: z.ZodType<AgentCapabilityFlags> = z
  .object({
    supportsStreaming: z.boolean(),
    supportsSessionPersistence: z.boolean(),
    supportsSessionListing: z.boolean().optional(),
    supportsDynamicModes: z.boolean(),
    supportsMcpServers: z.boolean(),
    supportsHttpMcpServers: z.boolean().optional(),
    supportsNativePaseoTools: z.boolean().optional(),
    supportsAppendSystemPrompt: z.boolean().optional(),
    supportsReasoningStream: z.boolean(),
    supportsToolInvocations: z.boolean(),
    supportsRewindConversation: z.boolean().optional(),
    supportsRewindFiles: z.boolean().optional(),
    supportsRewindBoth: z.boolean().optional(),
  })
  .catchall(z.boolean().optional());

const STORED_AGENT_MODE_SCHEMA: z.ZodType<AgentMode> = AGENT_MODE_OBJECT_SCHEMA;

const STORED_AGENT_SLASH_COMMAND_SCHEMA: z.ZodType<AgentSlashCommand> = z.object({
  name: z.string(),
  description: z.string(),
  argumentHint: z.string(),
  kind: z.enum(["command", "skill"]).optional().catch("command"),
});

const PERSISTENCE_HANDLE_SCHEMA = PERSISTENCE_HANDLE_OBJECT_SCHEMA.nullable().optional();

const RAW_STORED_AGENT_SCHEMA = z.object({
  ...FulcraFields,
  voiceRestorePending: SERIALIZABLE_CONFIG_SCHEMA.unwrap()
    .unwrap()
    .pick({ systemPrompt: true, toolPolicy: true })
    .required()
    .optional()
    .catch(undefined),
  id: z.string(),
  provider: z.string(),
  cwd: z.string(),
  workspaceId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastActivityAt: z.string().optional(),
  lastUserMessageAt: z.string().nullable().optional(),
  title: z.string().nullable().optional(),
  labels: z.record(z.string(), z.string()).default({}),
  metadata: z.record(z.string(), z.custom<JsonValue>()).default({}),
  lastStatus: AgentStatusSchema.default("closed"),
  resumeOnStartup: z.boolean().optional(),
  lastModeId: z.string().nullable().optional(),
  config: SERIALIZABLE_CONFIG_SCHEMA,
  launchEnv: z.record(z.string(), z.string()).optional(),
  runtimeInfo: z
    .object({
      provider: z.string(),
      sessionId: z.string().nullable(),
      model: z.string().nullable().optional(),
      thinkingOptionId: z.string().nullable().optional(),
      modeId: z.string().nullable().optional(),
      extra: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
  controls: z.array(AgentOptionControlSchema).optional(),
  // COMPAT(featureValues): added in v0.15.0, remove after 2027-05-01. Read-only; becomes controls.
  features: z.array(AgentFeatureSchema).optional(),
  lastCapabilities: STORED_CAPABILITY_FLAGS_SCHEMA.optional().catch(undefined),
  lastAvailableModes: z.array(STORED_AGENT_MODE_SCHEMA).optional().catch(undefined),
  lastCommands: z.array(STORED_AGENT_SLASH_COMMAND_SCHEMA).nullable().optional().catch(undefined),
  persistence: PERSISTENCE_HANDLE_SCHEMA,
  previousSessions: z.array(PERSISTENCE_HANDLE_OBJECT_SCHEMA).optional(),
  sessionMetrics: z.array(AgentMetricSchema).optional(),
  lastError: z.string().nullable().optional(),
  lastSettledTurnId: z.string().nullable().optional(),
  requiresAttention: z.boolean().optional(),
  attentionReason: z.enum(["finished", "error", "permission"]).nullable().optional(),
  attentionTimestamp: z.string().nullable().optional(),
  internal: z.boolean().optional(),
  background: z.boolean().optional(),
  archivedAt: z.string().nullable().optional(),
  /** Queued message IDs cleared by an archive whose durable store removal is not yet confirmed. */
  archivedQueueIds: z.array(z.string().min(1)).optional(),
  owner: AgentOwnerSchema.optional(),
});

export type SerializableAgentConfig = Pick<
  AgentSessionConfig,
  | "modeId"
  | "model"
  | "thinkingOptionId"
  | "providerOptions"
  | "toolPolicy"
  | "systemPrompt"
  | "mcpServers"
>;

type RawStoredAgentRecord = z.infer<typeof RAW_STORED_AGENT_SCHEMA>;
type RawStoredAgentConfig = NonNullable<RawStoredAgentRecord["config"]>;

/** Records carry `providerOptions` and `controls` only; legacy fields are folded when read. */
export type StoredAgentRecord = Omit<RawStoredAgentRecord, "config" | "features"> & {
  config?: Omit<RawStoredAgentConfig, "featureValues"> | null;
};

// COMPAT(daemonOwnedToolPolicy): added in v0.21.0, remove after 2027-06-08.
// A daemon-owned agent stored without `unmatched` was refused everything it had not been granted.
function foldDaemonOwnedToolPolicy(record: RawStoredAgentRecord): RawStoredAgentRecord["config"] {
  const { config, owner } = record;
  if (owner?.kind !== "daemon" || config?.toolPolicy?.unmatched) return config;
  return {
    ...config,
    toolPolicy: { preapproved: [], ...config?.toolPolicy, unmatched: "deny" },
  };
}

// COMPAT(featureValues): added in v0.15.0, remove after 2027-05-01.
function foldLegacyRecordFields(record: RawStoredAgentRecord): StoredAgentRecord {
  const { features, config: _config, controls, ...rest } = record;
  const config = foldDaemonOwnedToolPolicy(record);
  return {
    ...rest,
    ...(config ? { config: foldFeatureValues(config) } : { config }),
    ...((controls ?? features) ? { controls: controls ?? controlsFromFeatures(features) } : {}),
  };
}

const STORED_AGENT_SCHEMA = RAW_STORED_AGENT_SCHEMA.transform(foldLegacyRecordFields);

export {
  MAX_AGENT_QUERY_LIMIT,
  agentStorageSchema,
  isMidTurn,
  providerSessionHandles,
  resolveAgentRowOrderDirections,
};
export type {
  AgentHead,
  AgentQueryFilter,
  AgentQueryPosition,
  AgentQueryRow,
  AgentRowBatch,
  AgentRowOrder,
  AgentRowQuery,
  AgentSortKey,
  AgentSortSpec,
} from "./agent-storage-table.js";

export function parseStoredAgentRecord(value: unknown): StoredAgentRecord {
  return STORED_AGENT_SCHEMA.parse(value);
}

export function nextAgentUpdatedAt(previousMs: number): Date {
  return new Date(Math.max(Date.now(), previousMs + 1));
}

type StoredPersistenceHandle = z.infer<typeof PERSISTENCE_HANDLE_OBJECT_SCHEMA>;

/** Appends a prior persistence handle to `previousSessions`, deduplicating by provider + id. */
export function appendUniquePreviousSession(
  previousSessions: readonly StoredPersistenceHandle[] | undefined,
  handle: StoredPersistenceHandle | null | undefined,
): StoredPersistenceHandle[] | undefined {
  const existing = previousSessions ? [...previousSessions] : [];
  if (!handle) return existing.length > 0 ? existing : undefined;
  const alreadyPresent = existing.some(
    (entry) =>
      entry.provider === handle.provider &&
      entry.sessionId === handle.sessionId &&
      entry.nativeHandle === handle.nativeHandle,
  );
  if (!alreadyPresent) existing.push(handle);
  return existing;
}

function resolveSnapshotFields(
  agent: ManagedAgent,
  existing: StoredAgentRecord | null | undefined,
  overrides: {
    hasTitleOverride: boolean;
    hasInternalOverride: boolean;
    options?: { title?: string | null; internal?: boolean };
  },
) {
  const title = overrides.hasTitleOverride
    ? (overrides.options?.title ?? null)
    : (existing?.title ?? null);
  const internal = overrides.hasInternalOverride
    ? overrides.options?.internal
    : (agent.internal ?? existing?.internal);
  return { title, createdAt: existing?.createdAt, internal };
}

<<<<<<< HEAD
// oxlint-disable-next-line complexity -- one ordered sequence of checks, kept as it runs
=======
/** Drops persisted session truth (`lastCapabilities`, `lastAvailableModes`, `lastCommands`). */
export function clearPersistedSessionTruth(record: StoredAgentRecord): StoredAgentRecord {
  const {
    lastCapabilities: _lastCapabilities,
    lastAvailableModes: _lastAvailableModes,
    lastCommands: _lastCommands,
    ...rest
  } = record;
  return rest;
}

function preserveSameProviderSessionTruth(
  record: StoredAgentRecord,
  existing: StoredAgentRecord | null | undefined,
): void {
  if (!existing || existing.provider !== record.provider) return;
  if (record.lastCapabilities === undefined && existing.lastCapabilities !== undefined) {
    record.lastCapabilities = existing.lastCapabilities;
  }
  if (record.lastAvailableModes === undefined && existing.lastAvailableModes !== undefined) {
    record.lastAvailableModes = existing.lastAvailableModes;
  }
  if (record.lastCommands === undefined && existing.lastCommands !== undefined) {
    record.lastCommands = existing.lastCommands;
  }
}

>>>>>>> refs/remotes/upstream/tags/v0.23.3
function mergeStoredAgentSnapshot(
  agent: ManagedAgent,
  existing: StoredAgentRecord | null | undefined,
  overrides: {
    hasTitleOverride: boolean;
    hasInternalOverride: boolean;
    hasPreviousSessionsOverride: boolean;
    options?: {
      title?: string | null;
      internal?: boolean;
      previousSessions?: StoredPersistenceHandle[];
    };
  },
): StoredAgentRecord {
  const record = toStoredAgentRecord(agent, resolveSnapshotFields(agent, existing, overrides));
<<<<<<< HEAD
  if (existing) {
    for (const field of Object.keys(FulcraFields) as Array<keyof typeof FulcraFields>) {
      if (existing[field] !== undefined) Object.assign(record, { [field]: existing[field] });
    }
  }
=======
  preserveSameProviderSessionTruth(record, existing);
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  if (existing && existing.archivedAt !== undefined) {
    record.archivedAt = existing.archivedAt;
  }
  if (existing?.voiceRestorePending) record.voiceRestorePending = existing.voiceRestorePending;
  if (existing?.archivedQueueIds?.length) {
    record.archivedQueueIds = [...existing.archivedQueueIds];
  }
  if (existing?.background) {
    record.background = true;
  }
  if (!record.lastSettledTurnId && existing?.lastSettledTurnId) {
    record.lastSettledTurnId = existing.lastSettledTurnId;
  }
  const previousSessions = overrides.hasPreviousSessionsOverride
    ? overrides.options?.previousSessions
    : existing?.previousSessions;
  if (previousSessions && previousSessions.length > 0) {
    record.previousSessions = previousSessions;
  }
  record.resumeOnStartup = stillOwesResume(existing, agent.lifecycle);
  return record;
}

/** A turn that ends owes no resume. Opening a stored agent also reaches idle, without a turn. */
function stillOwesResume(
  existing: StoredAgentRecord | null | undefined,
  lifecycle: ManagedAgent["lifecycle"],
): boolean {
  const turnEnded =
    existing?.lastStatus === "running" && (lifecycle === "idle" || lifecycle === "error");
  return Boolean(existing?.resumeOnStartup) && !turnEnded;
}

export interface AgentRecordChange {
  /** Null when the record is new. */
  previous: StoredAgentRecord | null;
  /** Null when the record was removed. */
  next: StoredAgentRecord | null;
}

export type AgentRecordChangeListener = (change: AgentRecordChange) => void;

<<<<<<< HEAD
export interface AgentStorageOptions {
  /**
   * Persists one record to disk. Defaults to the atomic JSON writer; tests
   * inject a writer that signals when a write starts and can reject on
   * demand, so queue-timing regressions are controlled deterministically
   * instead of through private promise maps.
   */
  writeRecord?: (filePath: string, record: StoredAgentRecord) => Promise<void>;
}

function remoteChildKey(parentId: string, serverId: string, childId: string): string {
  return JSON.stringify([parentId, serverId, childId]);
}

export class AgentStorage {
  private cache: Map<string, StoredAgentRecord> = new Map();
  private readonly recordChangeListeners = new Set<AgentRecordChangeListener>();
  private pathById: Map<string, string> = new Map();
  private pathsById: Map<string, Set<string>> = new Map();
  private pendingWrites: Map<string, Promise<void>> = new Map();
  private deleting: Set<string> = new Set();
  private daemonAgentIdsByExecution: Map<string, string> = new Map();
  private daemonExecutionKeysByAgentId: Map<string, string> = new Map();
  private readonly idsByWorkspace = new Map<string, Set<string>>();
  private readonly workspaceById = new Map<string, string>();
  private readonly activeIds = new Set<string>();
  private readonly promptTimeByAgent = new Map<string, string>();
  private readonly promptTimes = new Map<string, string>();
  private loaded = false;
  private remoteChildren: Set<string> | null = null;
  private remoteChildrenWrite: Promise<void> = Promise.resolve();
  private baseDir: string;
  private loadPromise: Promise<void> | null = null;
  private logger: Logger;
  private readonly writeRecordToDisk: (
    filePath: string,
    record: StoredAgentRecord,
  ) => Promise<void>;

  constructor(baseDir: string, logger: Logger, options?: AgentStorageOptions) {
    this.baseDir = baseDir;
    this.logger = logger.child({ module: "agent", component: "agent-storage" });
    this.writeRecordToDisk = options?.writeRecord ?? writeJsonFileAtomic;
=======
type RecordMutationResult = "applied" | "skipped";

export interface AgentStorageOptions {
  /** Opened with `agentStorageSchema`. The caller closes it. */
  database: DaemonDatabase;
}

/**
 * Agent records in SQLite. Only unarchived records are held in memory; archived ones are read when
 * asked for, so memory and boot time do not grow with the history.
 */
export class AgentStorage {
  private readonly recordChangeListeners = new Set<AgentRecordChangeListener>();
  private readonly pendingWrites = new Map<string, Promise<RecordMutationResult>>();
  private readonly deleting = new Set<string>();
  /** Unarchived records. */
  private readonly active = new Map<string, StoredAgentRecord>();
  private readonly activeIdsByWorkspace = new Map<string, Set<string>>();
  private readonly database: DaemonDatabase;
  private table: AgentStorageTable | null = null;
  private loadPromise: Promise<AgentStorageTable> | null = null;
  private readonly logger: Logger;

  /** `baseDir` holds the JSON records that are imported on the first start with SQLite. */
  constructor(
    private readonly baseDir: string,
    logger: Logger,
    options: AgentStorageOptions,
  ) {
    this.logger = logger.child({ module: "agent", component: "agent-storage" });
    this.database = options.database;
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  }

  async initialize(timeline?: AgentTimeline): Promise<void> {
    await this.load();
    // The SQLite commit precedes file removal. Finish interrupted deletes before
    // startup can import a journal or resume a provider from a stale record.
    if (!timeline) return;
    for (const id of this.cache.keys()) {
      if (!timeline.isRetained(id)) continue;
      await this.remove(id);
      this.logger.info({ agentId: id }, "Completed interrupted agent deletion");
    }
  }

  /**
   * Called after a record is stored or removed, once the cache holds the change. Runs on every
   * write, including each snapshot of a streaming agent, so a listener must stay cheap. A
   * listener that throws is logged and does not fail the write.
   */
  onRecordChange(listener: AgentRecordChangeListener): () => void {
    this.recordChangeListeners.add(listener);
    return () => {
      this.recordChangeListeners.delete(listener);
    };
  }

  private emitRecordChange(change: AgentRecordChange): void {
    for (const listener of Array.from(this.recordChangeListeners)) {
      try {
        listener(change);
      } catch (error) {
        const agentId = change.next?.id ?? change.previous?.id;
        this.logger.error({ err: error, agentId }, "Agent record change listener failed");
      }
    }
  }

<<<<<<< HEAD
  /**
   * The chats that a chat here made on another computer. Only the create path writes this file, so it
   * is proof of the parent. A label is not proof: any client can change a label.
   */
  async recordRemoteChild(parentId: string, serverId: string, childId: string): Promise<void> {
    const key = remoteChildKey(parentId, serverId, childId);
    const write = this.remoteChildrenWrite.then(() => this.addRemoteChild(key));
    this.remoteChildrenWrite = write.catch(() => undefined);
    await write;
  }

  async hasRemoteChild(parentId: string, serverId: string, childId: string): Promise<boolean> {
    await this.remoteChildrenWrite;
    const children = await this.loadRemoteChildren();
    return children.has(remoteChildKey(parentId, serverId, childId));
  }

  private async addRemoteChild(key: string): Promise<void> {
    const children = await this.loadRemoteChildren();
    children.add(key);
    await writeJsonFileAtomic(this.remoteChildrenPath(), [...children]);
  }

  private remoteChildrenPath(): string {
    return path.join(path.dirname(this.baseDir), "remote-children.json");
  }

  /** A missing file means no children. A damaged file also gives none, and stays for a person to read. */
  private async loadRemoteChildren(): Promise<Set<string>> {
    if (this.remoteChildren) return this.remoteChildren;
    try {
      const raw: unknown = JSON.parse(await fs.readFile(this.remoteChildrenPath(), "utf8"));
      this.remoteChildren = new Set(z.array(z.string()).parse(raw));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        this.logger.warn({ err: error }, "The list of chats made on other computers is damaged");
        await fs.rename(this.remoteChildrenPath(), `${this.remoteChildrenPath()}.damaged`);
      }
      this.remoteChildren = new Set();
    }
    return this.remoteChildren;
  }

  getCached(id: string): StoredAgentRecord | null {
    return this.cache.get(id) ?? null;
  }

  async listAll(): Promise<StoredAgentRecord[]> {
=======
  /** Returns unarchived agents from memory only. */
  async listActive(): Promise<StoredAgentRecord[]> {
>>>>>>> refs/remotes/upstream/tags/v0.23.3
    await this.load();
    return Array.from(this.active.values());
  }

  /** Strictly bounded slim-row query with keyset pagination and zero `record_json` output columns. */
  async queryRows(query: AgentRowQuery): Promise<AgentRowBatch> {
    const table = await this.load();
    return table.queryRows(query);
  }

  /** Counts matching non-internal agents grouped by workspace ID without hydrating `record_json`. */
  async countByWorkspace(filter: AgentQueryFilter): Promise<Map<string, number>> {
    const table = await this.load();
    return table.countByWorkspace(filter);
  }

  /** Batch-hydrates full records for `agentIds`, serving unarchived records from memory first. */
  async getMany(agentIds: readonly string[]): Promise<Map<string, StoredAgentRecord>> {
    const table = await this.load();
    const result = new Map<string, StoredAgentRecord>();
    if (agentIds.length === 0) return result;
    const missing: string[] = [];
    const seen = new Set<string>();
    for (const agentId of agentIds) {
      if (seen.has(agentId)) continue;
      seen.add(agentId);
      const cached = this.active.get(agentId);
      if (cached) {
        result.set(agentId, cached);
      } else {
        missing.push(agentId);
      }
    }
    if (missing.length > 0) {
      for (const [id, record] of table.getMany(missing)) {
        result.set(id, record);
      }
    }
    return result;
  }

  /** Archived records that still say a turn was under way, for startup to close. */
  async listArchivedMidTurn(): Promise<StoredAgentRecord[]> {
    const table = await this.load();
    return this.preferCached(table.readArchivedMidTurn());
  }

  async countAll(): Promise<number> {
    const table = await this.load();
    return table.count();
  }

  async listByWorkspaces(
    workspaceIds: Iterable<string>,
    options?: { includeArchived?: boolean },
  ): Promise<StoredAgentRecord[]> {
    const table = await this.load();
    const selected = Array.from(new Set(workspaceIds));
    if (options?.includeArchived) return this.preferCached(table.readByWorkspaces(selected));
    return selected.flatMap((workspaceId) =>
      Array.from(this.activeIdsByWorkspace.get(workspaceId) ?? [], (id) => this.active.get(id)!),
    );
  }

  /** The agents of `workspaceIds`, archived too, without reading their records. */
  async listHeadsByWorkspaces(workspaceIds: Iterable<string>): Promise<AgentHead[]> {
    const table = await this.load();
    return table.readHeadsByWorkspaces(Array.from(new Set(workspaceIds)));
  }

  async listByWorkspace(workspaceId: string): Promise<StoredAgentRecord[]> {
    return this.listByWorkspaces([workspaceId], { includeArchived: true });
  }

  /** Includes archived records, to give them a workspace. */
  async listWithoutWorkspaceId(): Promise<StoredAgentRecord[]> {
    const table = await this.load();
    return this.preferCached(table.readWithoutWorkspaceId());
  }

  async lastUserMessageAtByWorkspace(
    workspaceIds?: Iterable<string>,
    options?: { excludeAgentIds?: Iterable<string> },
  ): Promise<ReadonlyMap<string, string>> {
    const table = await this.load();
    return table.readLastUserMessageTimes({
      workspaceIds: workspaceIds && Array.from(workspaceIds),
      excludeAgentIds: Array.from(options?.excludeAgentIds ?? []),
    });
  }

  async get(agentId: string): Promise<StoredAgentRecord | null> {
    const table = await this.load();
    return this.read(table, agentId);
  }

  /** A synchronous read, or undefined when the database is not loaded or has closed. */
  peekSync(agentId: string): StoredAgentRecord | null | undefined {
    if (!this.table) return undefined;
    try {
      return this.read(this.table, agentId);
    } catch (error) {
      if (error instanceof DatabaseClosedError) return undefined;
      throw error;
    }
  }

  async setVoiceRestore(id: string, pending: StoredAgentRecord["voiceRestorePending"]) {
    await this.load();
    await this.queueRecordMutation(id, (record) => {
      if (!record) return null;
      return { ...record, voiceRestorePending: pending };
    });
  }

  async applyClosedVoiceRestore(id: string, keepPending: boolean): Promise<void> {
    await this.load();
    await this.queueRecordMutation(id, (record) => {
      if (!record?.voiceRestorePending) return null;
      const { systemPrompt, toolPolicy } = record.voiceRestorePending;
      return {
        ...record,
        config: { ...record.config, systemPrompt, toolPolicy },
        voiceRestorePending: keepPending ? record.voiceRestorePending : undefined,
      };
    });
  }

  async claimRestart(record: StoredAgentRecord, attempt: string, eligible: boolean) {
    await this.load();
    let claimed = false;
    await this.queueRecordMutation(record.id, (current) => {
      if (!current?.resumeOnStartup || current.archivedAt) return null;
      const unchanged =
        current.lastUserMessageAt === record.lastUserMessageAt &&
        current.workspaceId === record.workspaceId &&
        current.updatedAt === record.updatedAt &&
        current.interruptedTurn?.detectedAt === record.interruptedTurn?.detectedAt;
      claimed = eligible && unchanged && !current.internal && !current.owner;
      return {
        ...current,
        resumeOnStartup: false,
        ...(current.interruptedTurn && unchanged ? { interruptedTurn: null } : {}),
        ...(claimed
          ? {
              restartDelivery: {
                id: attempt,
                status: "unknown" as const,
                startedAt: new Date().toISOString(),
                lastUserMessageAt: record.lastUserMessageAt ?? null,
                interruptedTurn: record.interruptedTurn ?? null,
              },
            }
          : {}),
      };
    });
    return claimed;
  }

  async recordRestartDelivered(id: string, attempt: string) {
    await this.load();
    await this.queueRecordMutation(id, (record) => {
      if (!record || record.archivedAt || record.restartDelivery?.id !== attempt) return null;
      return {
        ...record,
        restartDelivery: { ...record.restartDelivery, status: "delivered" as const },
      };
    });
  }

  async recordWorkerDelivery(
    id: string,
    parentId: string,
    messageId: string,
    endedAt: number,
    turnId: string,
  ) {
    await this.load();
    await this.queueRecordMutation(id, (record) => {
      if (
        !record ||
        record.archivedAt ||
        record.internal ||
        record.lastSettledTurnId !== turnId ||
        (record.lastUserMessageAt && Date.parse(record.lastUserMessageAt) > endedAt)
      )
        return null;
      const old = record.finishNotice;
      if (
        old &&
        (old.parentId !== parentId ||
          (old.endedAt ?? 0) > endedAt ||
          !["delivered", "cancelled"].includes(old.status))
      )
        return null;
      if (!z.uuid().safeParse(parentId).success) return null;
      return {
        ...record,
        finishNotice: {
          parentId,
          messageId,
          endedAt,
          turnId,
          owner: "native",
          status: "delivered",
          reason: "finished",
        },
      };
    });
  }

  async listByProviderSession(
    provider: string | readonly string[],
    providerHandleId: string,
    options?: { includePreviousSessions?: boolean },
  ): Promise<StoredAgentRecord[]> {
    const table = await this.load();
    return this.preferCached(
      table.readByProviderSession({
        providers: typeof provider === "string" ? [provider] : provider,
        sessionId: providerHandleId,
        includePreviousSessions: options?.includePreviousSessions === true,
      }),
    );
  }

  /**
   * The provider sessions stored agents keep out of the import picker, and which of `agentIds` it
   * offers again.
   */
  async readImportHoldings(agentIds: readonly string[]): Promise<ImportHoldings> {
    const table = await this.load();
    return table.readImportHoldings(agentIds);
  }

  /** Ids of agents that are not internal and start with `prefix`. */
  async listIdsByPrefix(prefix: string, options?: { ignoreCase?: boolean }): Promise<string[]> {
    const table = await this.load();
    return table.readIdsByPrefix(prefix, { ignoreCase: options?.ignoreCase === true });
  }

  /** Ids of agents that are not internal and titled exactly `title`. */
  async listIdsByTitle(title: string): Promise<string[]> {
    const table = await this.load();
    return table.readIdsByTitle(title);
  }

  async findByDaemonExecution(owner: DaemonAgentOwner): Promise<StoredAgentRecord | null> {
    const table = await this.load();
    const record = table.readByDaemonExecution(owner);
    return record && (this.active.get(record.id) ?? record);
  }

  async upsert(record: StoredAgentRecord): Promise<void> {
    await this.load();
    await this.queueRecordMutation(record.id, () => record);
  }

  private queueRecordMutation(
    agentId: string,
    mutate: (existing: StoredAgentRecord | null) => StoredAgentRecord | null,
<<<<<<< HEAD
  ): Promise<void> {
    const previous = this.waitForPendingWrite(agentId);
    const next = previous.then(async () => {
      if (this.deleting.has(agentId)) {
        return undefined;
      }
=======
    onStored?: () => void,
  ): Promise<RecordMutationResult> {
    const previous = this.waitForPendingWrite(agentId);
    const next = previous.then(async (): Promise<RecordMutationResult> => {
      const table = await this.load();
      if (this.deleting.has(agentId)) return "skipped";
>>>>>>> refs/remotes/upstream/tags/v0.23.3

      const existing = this.read(table, agentId);
      const record = mutate(existing);
      if (record) this.writeRecord(table, record, existing, onStored);
      return "applied";
    });

    const tracked = next.finally(() => {
      if (this.pendingWrites.get(agentId) === tracked) {
        this.pendingWrites.delete(agentId);
      }
    });

    this.pendingWrites.set(agentId, tracked);
    return tracked;
  }

<<<<<<< HEAD
  private async writeRecord(record: StoredAgentRecord): Promise<void> {
    const agentId = record.id;
    const nextPath = this.buildRecordPath(record);
    const previousPath = this.pathById.get(agentId);

    await this.writeRecordToDisk(nextPath, record);
    this.addIndexedPath(agentId, nextPath);

    if (previousPath && previousPath !== nextPath) {
      try {
        // Compare the entries after the atomic replacement. On a case-insensitive
        // volume both spellings can now address the file we just wrote.
        const [previous, next] = await Promise.all([
          fs.lstat(previousPath, { bigint: true }),
          fs.lstat(nextPath, { bigint: true }),
        ]);
        if (previous.dev !== next.dev || previous.ino !== next.ino) {
          await fs.unlink(previousPath);
        }
      } catch {
        // ignore cleanup errors
      }
      this.removeIndexedPath(agentId, previousPath);
    }

    const previousRecord = this.cache.get(agentId) ?? null;
    this.cache.set(agentId, record);
    this.indexOwner(record);
    this.pathById.set(agentId, nextPath);
    this.emitRecordChange({ previous: previousRecord, next: record });
=======
  private writeRecord(
    table: AgentStorageTable,
    record: StoredAgentRecord,
    previous: StoredAgentRecord | null,
    onStored?: () => void,
  ): void {
    // Cache what a later read of the database returns. The copy also keeps a caller that goes on
    // editing its record from editing the stored one. A record no read could parse, say from a
    // provider's stray value, is kept as written rather than failing the write.
    const copy: StoredAgentRecord = JSON.parse(encodeAgentRecord(record));
    const next = STORED_AGENT_SCHEMA.safeParse(copy).data ?? copy;
    const changed = table.writeIfChanged(next);
    onStored?.();
    if (!changed) return;
    this.cacheRecord(next);
    this.emitRecordChange({ previous, next });
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  }

  beginDelete(agentId: string): void {
    this.deleting.add(agentId);
  }

  /** Ends a delete that did not happen; the agent's record takes writes again. */
  abandonDelete(agentId: string): void {
    this.deleting.delete(agentId);
  }

  async remove(agentId: string): Promise<void> {
    const table = await this.load();
    this.beginDelete(agentId);
    await this.waitForPendingWrite(agentId);
<<<<<<< HEAD
    const paths = Array.from(this.pathsById.get(agentId) ?? []);
    await Promise.all(
      paths.map(async (filePath) => {
        try {
          await fs.unlink(filePath);
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (code && code !== "ENOENT") {
            this.logger.warn(
              { err: error, agentId, filePath },
              "Failed to remove agent record file",
            );
          }
        }
      }),
    );

    const workspaceId = this.workspaceById.get(agentId);
    this.workspaceById.delete(agentId);
    this.promptTimeByAgent.delete(agentId);
    this.activeIds.delete(agentId);
    if (workspaceId) {
      this.unindexWorkspaceMember(workspaceId, agentId);
      this.refreshPromptTime(workspaceId);
    }
    const removed = this.cache.get(agentId) ?? null;
    this.cache.delete(agentId);
    this.removeOwnerIndex(agentId);
    this.pathById.delete(agentId);
    this.pathsById.delete(agentId);
=======
    const removed = this.read(table, agentId);
    table.delete(agentId);
    this.evictRecord(agentId);
>>>>>>> refs/remotes/upstream/tags/v0.23.3
    if (removed) this.emitRecordChange({ previous: removed, next: null });
  }

  async applySnapshot(
    agent: ManagedAgent,
    options?: {
      title?: string | null;
      internal?: boolean;
      previousSessions?: StoredPersistenceHandle[];
      pendingFields?: Pick<ManagedAgent, "metadata"> | Pick<ManagedAgent, "labels">;
    },
  ): Promise<void> {
    await this.load();
    const hasTitleOverride =
      options !== undefined && Object.prototype.hasOwnProperty.call(options, "title");
    const hasInternalOverride =
      options !== undefined && Object.prototype.hasOwnProperty.call(options, "internal");
    const hasPreviousSessionsOverride =
      options !== undefined && Object.prototype.hasOwnProperty.call(options, "previousSessions");
    const fields = options?.pendingFields;
    let updatedAt: Date;
    const result = await this.queueRecordMutation(
      agent.id,
      (existing) => {
        let snapshot = agent;
        if (fields) {
          updatedAt = nextAgentUpdatedAt(agent.updatedAt.getTime());
          snapshot = { ...agent, ...fields, updatedAt };
        }
        return mergeStoredAgentSnapshot(snapshot, existing, {
          hasTitleOverride,
          hasInternalOverride,
          hasPreviousSessionsOverride,
          options,
        });
      },
      // Publish inside the write queue, before listeners or another snapshot can read the agent.
      fields ? () => Object.assign(agent, fields, { updatedAt }) : undefined,
    );
    if (fields && result === "skipped") {
      throw new Error(`Agent ${agent.id} is being deleted`);
    }
  }

  async setArchivedQueueIds(
    agentId: string,
    ids: readonly string[] | undefined,
    options?: { mode?: "replace" | "merge" | "remove" },
  ): Promise<void> {
    await this.load();
    const mode = options?.mode ?? "replace";
    await this.queueRecordMutation(agentId, (existing) => {
      if (!existing) return null;
      const prev = existing.archivedQueueIds ?? [];
      let next: string[];
      if (mode === "merge") {
        next = Array.from(new Set([...prev, ...(ids ?? [])]));
      } else if (mode === "remove") {
        const toRemove = new Set(ids ?? []);
        next = prev.filter((id) => !toRemove.has(id));
      } else {
        next = Array.from(new Set(ids ?? []));
      }
      if (prev.length === next.length && prev.every((id, index) => id === next[index])) {
        return null;
      }
      if (!next.length) {
        const { archivedQueueIds: _removed, ...rest } = existing;
        return rest;
      }
      return { ...existing, archivedQueueIds: next };
    });
  }

  async clearResumeOnStartup(agentId: string): Promise<void> {
    await this.load();
    await this.queueRecordMutation(agentId, (existing) =>
      existing?.resumeOnStartup ? { ...existing, resumeOnStartup: false } : null,
    );
  }

  async setTitle(agentId: string, title: string): Promise<void> {
    await this.load();
    await this.queueRecordMutation(agentId, (existing) => {
      if (!existing) throw new Error(`Agent ${agentId} not found`);
      return { ...existing, title };
    });
  }

  async flush(): Promise<void> {
    await this.load().catch(() => undefined);
    const writes = Array.from(this.pendingWrites.values());
    await Promise.allSettled(writes);
  }

  private load(): Promise<AgentStorageTable> {
    if (this.table) return Promise.resolve(this.table);
    // A failed load is retried by the next caller.
    this.loadPromise ??= this.doLoad().finally(() => {
      this.loadPromise = null;
    });
    return this.loadPromise;
  }

  private async doLoad(): Promise<AgentStorageTable> {
    const table = new AgentStorageTable(this.database, (json, agentId) =>
      this.decodeRecord(json, agentId),
    );
    const imported =
      table.readLegacyImport() ??
      (await importLegacyAgentRecords({
        directory: this.baseDir,
        table,
        parse: parseStoredAgentRecord,
        logger: this.logger,
      }));
    if (imported.legacyDir === "pending") {
      try {
        await moveToBackup(this.baseDir);
        table.markLegacyImport({ ...imported, legacyDir: "retired" });
      } catch (error) {
        // The database is authoritative from the import on; only the cleanup waits.
        this.logger.warn(
          { err: error },
          "Failed to rename the legacy agent directory; retrying on the next start",
        );
      }
    }
    for (const record of table.readActive()) this.cacheRecord(record);
    this.table = table;
    return table;
  }

  private decodeRecord(json: string, agentId: string): StoredAgentRecord | null {
    try {
      return parseStoredAgentRecord(JSON.parse(json));
    } catch (error) {
<<<<<<< HEAD
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return;
      }
      throw error;
    }

    const rootRecordPaths = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => path.join(this.baseDir, entry.name));

    const projectDirs = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(this.baseDir, entry.name));

    const projectFileLists = await Promise.all(
      projectDirs.map(async (projectDir) => {
        try {
          const files = await fs.readdir(projectDir, { withFileTypes: true });
          return files
            .filter((file) => file.isFile() && file.name.endsWith(".json"))
            .map((file) => path.join(projectDir, file.name));
        } catch {
          return [];
        }
      }),
    );

    const allFilePaths = [...rootRecordPaths, ...projectFileLists.flat()];
    const loaded = await Promise.all(
      allFilePaths.map(async (filePath) => {
        const record = await this.readRecordFile(filePath);
        return record ? { record, filePath } : null;
      }),
    );

    for (const item of loaded) {
      if (!item) continue;
      const { record, filePath } = item;
      this.cache.set(record.id, record);
      this.indexOwner(record);
      this.pathById.set(record.id, filePath);
      this.addIndexedPath(record.id, filePath);
    }
  }

  private async readRecordFile(filePath: string): Promise<StoredAgentRecord | null> {
    try {
      const content = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(content);
      const record = parseStoredAgentRecord(parsed);
      if (parsed.voiceRestorePending !== undefined && !record.voiceRestorePending) {
        // Preserve all other fields, including ones this server version does not recognize.
        const writeError = await this.writeRecordToDisk(filePath, {
          ...parsed,
          voiceRestorePending: undefined,
        }).catch((error) => error);
        this.logger.warn({ agentId: record.id, writeError }, "Dropped invalid voice restore mark");
      }
      return record;
    } catch (error) {
      this.logger.error({ err: error, filePath }, "Skipping invalid agent record");
=======
      this.logger.error({ err: error, agentId }, "Skipping invalid agent record");
>>>>>>> refs/remotes/upstream/tags/v0.23.3
      return null;
    }
  }

  private read(table: AgentStorageTable, agentId: string): StoredAgentRecord | null {
    return this.active.get(agentId) ?? table.get(agentId);
  }

  private preferCached(records: StoredAgentRecord[]): StoredAgentRecord[] {
    return records.map((record) => this.active.get(record.id) ?? record);
  }

  private cacheRecord(record: StoredAgentRecord): void {
    this.evictRecord(record.id);
    if (record.archivedAt) return;
    this.active.set(record.id, record);
    if (!record.workspaceId) return;
    const ids = this.activeIdsByWorkspace.get(record.workspaceId) ?? new Set<string>();
    ids.add(record.id);
    this.activeIdsByWorkspace.set(record.workspaceId, ids);
  }

  private evictRecord(agentId: string): void {
    const workspaceId = this.active.get(agentId)?.workspaceId;
    this.active.delete(agentId);
    if (!workspaceId) return;
    const ids = this.activeIdsByWorkspace.get(workspaceId);
    ids?.delete(agentId);
    if (ids?.size === 0) this.activeIdsByWorkspace.delete(workspaceId);
  }

  /**
   * The caught tail of the agent's write queue: resolves once every write
   * queued so far has settled, absorbing any rejection so waiting never
   * fails just because an earlier write did. Callers that must observe their
   * own write's outcome await the promise queueRecordMutation returns.
   */
<<<<<<< HEAD
  private waitForPendingWrite(agentId: string): Promise<void> {
    return (this.pendingWrites.get(agentId) ?? Promise.resolve()).catch(() => undefined);
=======
  private async waitForPendingWrite(agentId: string): Promise<void> {
    await this.pendingWrites.get(agentId)?.catch(() => undefined);
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  }
}
