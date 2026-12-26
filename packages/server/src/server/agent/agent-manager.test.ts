<<<<<<< HEAD
import { agentMcpToken } from "./agent-mcp-token.js";
import { heldSendsFor } from "../held-sends.js";
import { registerArchiveReportCount } from "../archive-observation.js";
import { archiveAgentCommand as archiveSafetyCommand } from "./lifecycle-command.js";
import { mkdirSync } from "node:fs";
import { LeadEventDispatcher, readLeadEvents, registerLeadEvents } from "../lead-events.js";

// Manager cases use fake providers. The real-file baseline suite owns public instruction loading.
// Keep these cases independent of the host's installed public baseline.
vi.mock("./host-public-baseline.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./host-public-baseline.js")>();
  return { ...actual, readHostPublicCodexBaseline: async () => null };
});
import { Session } from "../session.js";
import { createPaseoToolCatalog } from "./tools/paseo-tools.js";
import { ProviderSnapshotManager } from "./provider-snapshot-manager.js";
import * as archiveLedger from "../ledger-routing/ledger.js";
import { SessionAuthorization, OWNER_PERMISSIONS } from "../authorization/index.js";
=======
import type { AttachedAgentTool, PluginSessionsRuntime } from "../plugins/agent-tools.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { createIdleRuntimeCleanup } from "./idle-runtime-cleanup/index.js";
import {
  prepareAgentMessage,
  formatAgentMessage,
  formatSystemNotificationPrompt,
} from "./agent-messages/index.js";
import { expect, test, vi, onTestFinished } from "vitest";
import { spawn } from "node:child_process";
<<<<<<< HEAD
import { readOwnedProcessTable } from "../../utils/tree-kill.js";
import { mkdtempSync, realpathSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { withWorktreeRemovalLock } from "../../utils/worktree-path-lock.js";
=======
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

import pino from "pino";
import { createTestLogger } from "../../test-utils/test-logger.js";
import {
  AgentManager,
  AgentManagerShuttingDownError,
  commandMayHaveChangedExternalState,
  type AgentManagerEvent,
  type AgentManagerOptions,
  type ManagedAgent,
} from "./agent-manager.js";
<<<<<<< HEAD
import { FINAL_INPUT_CHECK, NATIVE_QUEUED_FINAL } from "./agent-sdk-types.js";
import { createFinalInputCheck, recordFinalInputHandoff } from "./final-input-check.js";
import {
  registerNativeQueuedProvider,
  submitNativeQueuedDispatch,
  recordNativeQueuedAcceptance,
} from "./native-queued-dispatch.js";
import { AgentStorage } from "./agent-storage.js";
import { FileAgentTimelineStore } from "./file-agent-timeline-store.js";
import { InMemoryAgentTimelineStore } from "./agent-timeline-store.js";
=======
import { AgentStorage, parseStoredAgentRecord } from "./agent-storage.js";
import { AgentMcpTokenRegistry } from "./mcp-token-registry.js";
import { AgentTimeline, createStoredAgentTimeline } from "./timeline/index.js";
import { DeferredTimelineBackend, openTestTimelineDatabase } from "./timeline/testing.js";
import { AgentTurnStartCanceledError } from "./agent-sdk-types.js";
import { ForegroundPromptStart } from "./agent-run-state.js";
import {
  CodexAppServerAgentClient,
  CodexAppServerAgentSession,
} from "./providers/codex-app-server-agent.js";
import { spawnProcess } from "../../utils/spawn.js";
import { createFakeCodexAppServer } from "./providers/codex/test-utils/fake-app-server.js";
import { CopilotACPAgentClient } from "./providers/copilot-acp-agent.js";
import { OpenCodeRuntimeClient } from "./providers/opencode/runtime-client.js";
import { PiRpcAgentClient } from "./providers/pi/agent.js";
import { FakePi } from "./providers/pi/test-utils/fake-pi.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import { limitAgentTimelineItemContent } from "./agent-timeline-content.js";
import { buildStoredAgentPayload, toAgentPayload } from "./agent-projections.js";
import { createChangeRequestWatches } from "./change-request-watches/index.js";
import { deriveAgentStateBucket } from "@getpaseo/protocol/agent-state-bucket";
import type { ChangeRequestRouter } from "../../services/change-request-router.js";
import type {
  ChangeRequestSnapshot,
  ChangeRequestSource,
} from "../../services/change-request-source.js";
import type { ProviderOptions } from "@getpaseo/protocol/agent-types";
import { projectTimelineRows } from "./timeline-projection.js";
import { getOpenAgentTabLabel, PARENT_AGENT_ID_LABEL } from "@getpaseo/protocol/agent-labels";
import {
  createAgentMessageDelivery,
  createMemoryAgentMessageQueueStore,
} from "./agent-messages/index.js";
import { AgentTurnBusyError, sendPreparedPromptToAgent, startAgentRun } from "./agent-prompt.js";
import { StaleProviderSessionError } from "./stale-provider-session-error.js";
<<<<<<< HEAD
import { ensureAgentLoaded, ensureUnarchivedAgentLoaded } from "./agent-loading.js";
import { getClaudeManifestModels } from "./providers/claude/model-manifest.js";
=======
import {
  ensureAgentLoaded,
  ensureUnarchivedAgentLoaded,
  loadAgentHistory,
} from "./agent-loading.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import type { StoredAgentRecord } from "./agent-storage.js";
import type {
  AgentClient,
  AgentCreateSessionOptions,
  AgentDraftControls,
  AgentOptionControl,
  AgentLaunchContext,
  AgentMetric,
  AgentPromptInput,
  AgentProvider,
  AgentPersistenceHandle,
  AgentRunOptions,
  AgentResumeSessionOptions,
  AgentRunResult,
  AgentSession,
  AgentSessionConfig,
  AgentSlashCommand,
  AgentStreamEvent,
  AgentTimelineItem,
  ImportProviderSessionInput,
  ImportProviderSessionContext,
  ResolveAgentDefaultModeInput,
} from "./agent-sdk-types.js";
import type { PaseoToolCatalog } from "./tools/types.js";
import { buildProviderRegistry, type ProviderDefinition } from "./provider-registry.js";
import { mergeProviderOptions } from "./provider-options.js";

import { OpenCodeV2AgentClient } from "./providers/opencode/v2/agent.js";
import { CursorACPAgentClient } from "./providers/cursor-acp-agent.js";
import { fileURLToPath } from "node:url";
import { V2Harness } from "./providers/opencode/test-utils/v2-harness.js";

const DESKTOP_OPEN_AGENT_TAB_LABEL = getOpenAgentTabLabel("desktop-client");
const MOBILE_OPEN_AGENT_TAB_LABEL = getOpenAgentTabLabel("mobile-client");

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function drainAsyncGenerator<T>(generator: AsyncGenerator<T>): Promise<void> {
  for await (const _ of generator) {
    // Drain provider events while AgentManager subscribers observe them.
  }
}

function waitForAgentLifecycle(
  manager: AgentManager,
  agentId: string,
  lifecycle: ManagedAgent["lifecycle"],
): Promise<void> {
  return new Promise<void>((resolve) => {
    const unsubscribe = manager.subscribe(
      (event) => {
        if (
          event.type === "agent_state" &&
          event.agent.id === agentId &&
          event.agent.lifecycle === lifecycle
        ) {
          unsubscribe();
          resolve();
        }
      },
      { agentId, replayState: false },
    );
  });
}

const TEST_CAPABILITIES = {
  supportsStreaming: false,
  supportsSessionPersistence: false,
  supportsSessionListing: true,
  supportsDynamicModes: false,
  supportsMcpServers: false,
  supportsReasoningStream: false,
  supportsToolInvocations: false,
} as const;

function createControl(args: { key: string; label: string }): AgentOptionControl {
  return { type: "toggle", key: args.key, label: args.label };
}

function expectArchivedAgentRecord(
  record: StoredAgentRecord | null,
  expectedLastStatus: "closed" | "idle",
): void {
  expect(record).not.toBeNull();
  expect(record?.archivedAt).toEqual(
    expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
  );
  expect(record?.lastStatus).toBe(expectedLastStatus);
  expect(record?.requiresAttention).toBe(false);
  expect(record?.attentionReason).toBeNull();
  expect(record?.attentionTimestamp).toBeNull();
}

class TestAgentClient implements AgentClient {
  readonly provider: AgentProvider;
  readonly capabilities = TEST_CAPABILITIES;
  readonly createdConfigs: AgentSessionConfig[] = [];
  readonly resumeOverrides: Array<Partial<AgentSessionConfig> | undefined> = [];

  constructor(provider: AgentProvider = "codex") {
    this.provider = provider;
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    this.createdConfigs.push(config);
    return new TestAgentSession(config);
  }

  async fetchCatalog() {
    return {
      models: [
        {
          provider: this.provider,
          id: "gpt-5.4",
          label: "GPT-5.4",
          isDefault: true,
        },
        {
          provider: this.provider,
          id: "gpt-5.4-mini",
          label: "GPT-5.4 Mini",
        },
        {
          provider: this.provider,
          id: "gpt-5.2-codex",
          label: "GPT-5.2 Codex",
        },
      ],
      modes: [],
    };
  }

  async resumeSession(
    _handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
    _launchContext?: AgentLaunchContext,
  ): Promise<AgentSession> {
    this.resumeOverrides.push(config);
    return new TestAgentSession({
      provider: this.provider,
      cwd: config?.cwd ?? process.cwd(),
      daemonAppendSystemPrompt: config?.daemonAppendSystemPrompt,
    });
  }
}

class SessionRecordingAgentClient extends TestAgentClient {
  readonly sessions: TestAgentSession[] = [];

  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    const session = new TestAgentSession(config);
    this.sessions.push(session);
    return session;
  }
}

class HeldAgentCreationClient extends TestAgentClient {
  private readonly creationStarted = deferred<void>();
  private readonly creationAllowed = deferred<void>();
  createdSessionClosed = false;

  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    const recordSessionClosed = () => {
      this.createdSessionClosed = true;
    };
    const session = new (class extends TestAgentSession {
      override async close(): Promise<void> {
        recordSessionClosed();
      }
    })(config);
    this.creationStarted.resolve();
    await this.creationAllowed.promise;
    return session;
  }

  waitForCreationToStart(): Promise<void> {
    return this.creationStarted.promise;
  }

  finishCreating(): void {
    this.creationAllowed.resolve();
  }
}

class HeldAgentCreationAndCloseClient extends TestAgentClient {
  private readonly creationStarted = deferred<void>();
  private readonly creationAllowed = deferred<void>();
  private readonly closeStarted = deferred<void>();
  private readonly closeAllowed = deferred<void>();

  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    this.creationStarted.resolve();
    await this.creationAllowed.promise;
    const signalCloseStarted = () => this.closeStarted.resolve();
    const waitForClose = () => this.closeAllowed.promise;
    return new (class extends TestAgentSession {
      override async close(): Promise<void> {
        signalCloseStarted();
        await waitForClose();
      }
    })(config);
  }

  waitForCreationToStart(): Promise<void> {
    return this.creationStarted.promise;
  }

  finishCreating(): void {
    this.creationAllowed.resolve();
  }

  waitForCloseToStart(): Promise<void> {
    return this.closeStarted.promise;
  }

  finishClosing(): void {
    this.closeAllowed.resolve();
  }
}

class HeldReloadCloseClient extends TestAgentClient {
  private readonly closeStarted = deferred<void>();
  private readonly closeAllowed = deferred<void>();
  originalSessionClosed = false;
  replacementSessionClosed = false;

  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    const signalCloseStarted = () => this.closeStarted.resolve();
    const waitForClose = () => this.closeAllowed.promise;
    const recordOriginalClosed = () => {
      this.originalSessionClosed = true;
    };
    return new (class extends TestAgentSession {
      override async close(): Promise<void> {
        signalCloseStarted();
        await waitForClose();
        recordOriginalClosed();
      }
    })(config);
  }

  override async resumeSession(
    _handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
  ): Promise<AgentSession> {
    const recordReplacementClosed = () => {
      this.replacementSessionClosed = true;
    };
    return new (class extends TestAgentSession {
      override async close(): Promise<void> {
        recordReplacementClosed();
      }
    })({
      provider: "codex",
      cwd: config?.cwd ?? process.cwd(),
    });
  }

  waitForCloseToStart(): Promise<void> {
    return this.closeStarted.promise;
  }

  finishClosing(): void {
    this.closeAllowed.resolve();
  }
}

class NativeArchiveRecordingClient extends TestAgentClient {
  readonly archivedHandles: AgentPersistenceHandle[] = [];
  readonly unarchivedHandles: AgentPersistenceHandle[] = [];
  readArchivedAtDuringUnarchive: (() => Promise<string | null | undefined>) | null = null;
  archivedAtDuringUnarchive: string | null | undefined;
  unarchiveFailure: Error | null = null;

  async archiveNativeSession(handle: AgentPersistenceHandle): Promise<void> {
    this.archivedHandles.push(handle);
  }

  async unarchiveNativeSession(handle: AgentPersistenceHandle): Promise<void> {
    this.unarchivedHandles.push(handle);
    if (this.readArchivedAtDuringUnarchive) {
      this.archivedAtDuringUnarchive = await this.readArchivedAtDuringUnarchive();
    }
    if (this.unarchiveFailure) {
      throw this.unarchiveFailure;
    }
  }
}

class EnvProbeAgentClient extends TestAgentClient {
  probe: Promise<{ probe: string | null; agentId: string | null }> | null = null;

  override async createSession(
    config: AgentSessionConfig,
    launchContext?: AgentLaunchContext,
  ): Promise<AgentSession> {
    const script = `
      process.stdout.write(JSON.stringify({
        probe: process.env.CHUNK14_PROBE ?? null,
        agentId: process.env.PASEO_AGENT_ID ?? null
      }));
    `;
    const child = spawn(process.execPath, ["-e", script], {
      cwd: config.cwd,
      env: { ...process.env, ...launchContext?.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    this.probe = new Promise((resolve, reject) => {
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk: Buffer) => {
        stdout += chunk.toString();
      });
      child.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString();
      });
      child.on("error", reject);
      child.on("close", (code) => {
        if (code !== 0) {
          reject(new Error(`env probe exited ${code}: ${stderr}`));
          return;
        }
        resolve(JSON.parse(stdout) as { probe: string | null; agentId: string | null });
      });
    });
    return new TestAgentSession(config);
  }
}

class TestAgentSession implements AgentSession {
  readonly provider = "codex" as const;
  readonly capabilities = TEST_CAPABILITIES;
  readonly id = randomUUID();
  private runtimeModel: string | null = null;
  private subscribers = new Set<(event: AgentStreamEvent) => void>();
  private turnIdCounter = 0;
  private interrupted = false;

  constructor(private readonly config: AgentSessionConfig) {}

  async run(): Promise<AgentRunResult> {
    return {
      sessionId: this.id ?? this.config.provider,
      finalText: "",
      timeline: [],
    };
  }

  async startTurn(): Promise<{ turnId: string }> {
    this.interrupted = false;
    const turnId = `turn-${this.id}-${++this.turnIdCounter}`;
    // Use setTimeout so events arrive after the caller sets up the foreground waiter
    setTimeout(() => {
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      this.runtimeModel = "gpt-5.2-codex";
    }, 0);
    return { turnId };
  }

  subscribe(callback: (event: AgentStreamEvent) => void): () => void {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  pushEvent(event: AgentStreamEvent): void {
    for (const cb of this.subscribers) {
      try {
        cb(event);
      } catch {
        // error isolation per design
      }
    }
  }

  async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

  async getRuntimeInfo() {
    return {
      provider: this.provider,
      sessionId: this.id,
      model: this.runtimeModel ?? this.config.model ?? null,
      modeId: this.config.modeId ?? null,
    };
  }

  async getAvailableModes() {
    return [];
  }

  async getCurrentMode() {
    return null;
  }

  async setMode(): Promise<void> {}

  getPendingPermissions() {
    return [];
  }

  async respondToPermission(): Promise<void> {}

  describePersistence(): AgentPersistenceHandle | null {
    return {
      provider: this.provider,
      sessionId: this.id,
    };
  }

  async interrupt(): Promise<void> {
    this.interrupted = true;
  }

  async close(): Promise<void> {}
}

class ResumeTrackingTestAgentClient extends TestAgentClient {
  private readonly retryStarted = deferred<void>();

  override async resumeSession(
    _handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
  ): Promise<AgentSession> {
    this.resumeOverrides.push(config);
    const signalRetryStarted = () => this.retryStarted.resolve();
    return new (class extends TestAgentSession {
      override async startTurn(): Promise<{ turnId: string }> {
        signalRetryStarted();
        return await super.startTurn();
      }
    })({
      provider: this.provider,
      cwd: config?.cwd ?? process.cwd(),
      daemonAppendSystemPrompt: config?.daemonAppendSystemPrompt,
    });
  }

  waitForRetryStart(): Promise<void> {
    return this.retryStarted.promise;
  }
}

class McpCapableTestAgentSession extends TestAgentSession {
  override readonly capabilities = {
    ...TEST_CAPABILITIES,
    supportsMcpServers: true,
  };
}

class CloseRecordingTestAgentSession extends TestAgentSession {
  closed = false;

  override async close(): Promise<void> {
    this.closed = true;
  }
}

class SteeringTestSession extends TestAgentSession {
  interruptCount = 0;
  startCount = 0;
  steerCount = 0;
  steerResult: "accepted" | "unavailable" | Error = "accepted";
  startPrompts: AgentPromptInput[] = [];

  override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
    this.startPrompts.push(prompt);
    const turnId = `active-turn-${++this.startCount}`;
    setTimeout(() => this.pushEvent({ type: "turn_started", provider: this.provider, turnId }), 0);
    return { turnId };
  }

  override async interrupt(): Promise<void> {
    this.interruptCount += 1;
    this.pushEvent({
      type: "turn_canceled",
      provider: this.provider,
      turnId: `active-turn-${this.startCount}`,
    });
  }

  async steerActiveTurn(
    prompt: AgentPromptInput,
    options: import("./agent-sdk-types.js").SteerActiveTurnOptions,
  ): Promise<import("./agent-sdk-types.js").SteerResult> {
    this.steerCount += 1;
    if (options.expectedTurnId !== `active-turn-${this.startCount}`) {
      return { status: "unavailable" };
    }
    if (this.steerResult instanceof Error) throw this.steerResult;
    if (this.steerResult === "unavailable") return { status: "unavailable" };
    this.pushEvent({
      type: "timeline",
      provider: this.provider,
      item: {
        type: "user_message",
        text: typeof prompt === "string" ? prompt : "structured",
        clientMessageId: options.clientMessageId,
        messageId: `provider-${options.clientMessageId}`,
      },
    });
    return { status: "accepted" };
  }
}

class UnsupportedSteeringSession extends TestAgentSession {
  interruptCount = 0;
  startCount = 0;

  override async startTurn(): Promise<{ turnId: string }> {
    const turnId = `unsupported-turn-${++this.startCount}`;
    setTimeout(() => this.pushEvent({ type: "turn_started", provider: this.provider, turnId }), 0);
    return { turnId };
  }

  override async interrupt(): Promise<void> {
    this.interruptCount += 1;
    this.pushEvent({
      type: "turn_canceled",
      provider: this.provider,
      turnId: `unsupported-turn-${this.startCount}`,
    });
  }
}

async function startAndSteerThroughManager(
  session: AgentSession,
  behavior: "steer" | "interrupt" = "steer",
): Promise<{ manager: AgentManager; agentId: string; workdir: string }> {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-dispatch-"));
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const run = manager.streamAgent(agent.id, "initial");
  void (async () => {
    for await (const _event of run) {
    }
  })();
  await manager.waitForAgentRunStart(agent.id);
  await startAgentRun(manager, agent.id, "replacement", logger, {
    replaceRunning: true,
    activeTurnBehavior: behavior,
    runOptions: { clientMessageId: "replacement-client" },
  });
  await manager.waitForAgentRunStart(agent.id);
  return { manager, agentId: agent.id, workdir };
}

<<<<<<< HEAD
test("session quota refuses hidden, closed, unsupported and changed sessions", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-quota-"));
  let reads = 0;
  let barrier = Promise.resolve();
  class QuotaSession extends TestAgentSession {
    async getQuota() {
      reads++;
      await barrier;
      return {
        provider: "codex",
        sessionId: this.id,
        model: null,
        serviceTier: null,
        accountScope: null,
        observedAt: "2026-09-17T00:00:00Z",
        ordinaryUsageAllowed: null,
        limits: [],
      };
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new QuotaSession(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  const unsupported = new AgentManager({ clients: { codex: new TestAgentClient() }, logger });
  const options = { workspaceId: undefined };
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, options);
  const internal = await manager.createAgent(
    { provider: "codex", cwd: workdir, internal: true },
    undefined,
    options,
  );
  const other = await unsupported.createAgent(
    { provider: "codex", cwd: workdir },
    undefined,
    options,
  );
  try {
    await expect(manager.getAgentQuota(agent.id)).resolves.toMatchObject({
      sessionId: agent.runtimeInfo?.sessionId,
      ordinaryUsageAllowed: null,
    });
    await expect(manager.getAgentQuota(internal.id)).rejects.toThrow("Unknown agent");
    await expect(manager.getAgentQuota(randomUUID())).rejects.toThrow("Unknown agent");
    await expect(unsupported.getAgentQuota(other.id)).rejects.toThrow("unavailable");
    expect(reads).toBe(1);
    let release!: () => void;
    barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    const pending = manager.getAgentQuota(agent.id);
    await manager.closeAgent(agent.id);
    release();
    await expect(pending).rejects.toThrow("changed");
    await expect(manager.getAgentQuota(agent.id)).rejects.toThrow("Unknown agent");
    expect(reads).toBe(2);
  } finally {
    await manager.closeAgent(agent.id);
    await manager.closeAgent(internal.id);
    await unsupported.closeAgent(other.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("retains native message correlation after a manager restart and invalidates it on explicit reload", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-native-history-"));
  const directory = join(workdir, "timeline");
  let historyReads = 0;
  class ResumedSession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      historyReads++;
      yield {
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "provider replacement" },
      };
    }
  }
  const client = new (class extends TestAgentClient {
    override async resumeSession(): Promise<AgentSession> {
      return new ResumedSession({ provider: "codex", cwd: workdir });
    }
  })();
  const first = new AgentManager({
    clients: { codex: client },
    durableTimelineStore: new FileAgentTimelineStore(directory),
    logger,
  });
  const second = new AgentManager({
    clients: { codex: client },
    durableTimelineStore: new FileAgentTimelineStore(directory),
    logger,
  });
  const agent = await first.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    await first.appendTimelineItem(agent.id, {
      type: "user_message",
      text: "repeated text",
      clientMessageId: "orca-control:original",
    });
    await first.appendTimelineItem(agent.id, {
      type: "assistant_message",
      text: "original output",
      messageId: "answer",
    });
    const before = first.fetchTimeline(agent.id);
    await first.closeAgent(agent.id);
    await second.resumeAgentFromPersistence(
      { provider: "codex", sessionId: "same-provider" },
      { cwd: workdir },
      agent.id,
    );
    await second.hydrateTimelineFromProvider(agent.id);
    expect(second.fetchTimeline(agent.id)).toEqual(before);
    expect(historyReads).toBe(0);
    await second.reloadAgentSession(agent.id, {}, { rehydrateFromDisk: true });
    await second.hydrateTimelineFromProvider(agent.id);
    expect(second.fetchTimeline(agent.id).epoch).not.toBe(before.epoch);
    expect(second.getTimeline(agent.id)).toEqual([
      { type: "assistant_message", text: "provider replacement" },
    ]);
    expect(historyReads).toBe(1);
  } finally {
    await first.closeAgent(agent.id);
    await second.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

// FU-471: listing the prompts of a stored session restored its provider (a Claude resume replays the whole
// transcript, up to 1 GB) and read every payload in its journal.
test("a stored session lists its prompts from the journal without restoring its provider", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stored-prompts-"));
  const directory = join(workdir, "timeline");
  let resumes = 0;
  const client = new (class extends TestAgentClient {
    override async resumeSession(): Promise<AgentSession> {
      resumes++;
      return new TestAgentSession({ provider: "codex", cwd: workdir });
    }
  })();
  const first = new AgentManager({
    clients: { codex: client },
    durableTimelineStore: new FileAgentTimelineStore(directory),
    logger,
  });
  const second = new AgentManager({
    clients: { codex: client },
    durableTimelineStore: new FileAgentTimelineStore(directory),
    logger,
  });
  const agent = await first.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    for (const text of ["first ask", "second ask"]) {
      await first.appendTimelineItem(agent.id, { type: "user_message", text });
      await first.appendTimelineItem(agent.id, { type: "assistant_message", text: "answer" });
    }
    const loaded = await first.getTimelinePromptIndex(agent.id);
    expect(loaded.prompts.map((prompt) => prompt.preview)).toEqual(["first ask", "second ask"]);
    await first.closeAgent(agent.id);
    expect(await second.fetchStoredTimelinePromptIndex(agent.id)).toEqual(loaded);
    expect(resumes).toBe(0);
  } finally {
    await first.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("durable writes fence publication without blocking another session", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-write-barrier-"));
  const entered = deferred<void>(),
    release = deferred<void>();
  class HeldStore extends RecordingTimelineStore {
    heldId = "";
    override async bulkInsert(id: string, rows: readonly AgentTimelineRow[]): Promise<void> {
      if (id === this.heldId) {
        entered.resolve();
        await release.promise;
      }
      await super.bulkInsert(id, rows);
    }
  }
  const store = new HeldStore();
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    durableTimelineStore: store,
    logger,
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { replayState: false });
  const first = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const second = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    store.heldId = first.id;
    const pending = manager.appendTimelineItem(first.id, {
      type: "assistant_message",
      text: "held",
    });
    await entered.promise;
    const following = manager.appendTimelineItem(first.id, {
      type: "assistant_message",
      text: "following",
      messageId: "second",
    });
    expect(await manager.getTimelineRows(first.id)).toEqual([]);
    expect(
      events.filter((event) => event.type === "agent_stream" && event.agentId === first.id),
    ).toEqual([]);
    await manager.appendTimelineItem(second.id, { type: "assistant_message", text: "independent" });
    expect(await manager.getTimelineRows(second.id)).toHaveLength(1);
    release.resolve();
    await Promise.all([pending, following]);
    expect((await manager.getTimelineRows(first.id)).map((row) => row.seq)).toEqual([1, 2]);
  } finally {
    release.resolve();
    await manager.flush();
    await manager.closeAgent(first.id);
    await manager.closeAgent(second.id);
=======
/** Plugin sessions whose only plugin appends the given instructions to every open. */
function instructionPluginSessions(instructions: () => string[]): PluginSessionsRuntime {
  return {
    openSession: async (request) => ({
      ...request,
      appendSystemPrompt: instructions(),
      tools: [],
      mcpServerOwners: {},
    }),
    sessionLaunched: () => {},
    sessionLaunchFailed: () => {},
    refreshSession: async () => ({ stale: false }),
    sessionTools: () => [],
    closeSession: () => {},
    callTool: async () => ({ isError: true, text: "No plugin tools" }),
  };
}

test("OpenCode persistence excludes launch-only instructions from storage and clients", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-plugin-persistence-"));
  const harness = new V2Harness();
  harness.info.location.directory = workdir;
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new OpenCodeV2AgentClient({ logger, runtime: harness.runtime });
  const manager = new AgentManager({
    clients: { opencode: client },
    registry: storage,
    logger,
    appendSystemPrompt: "Daemon instruction",
    pluginSessions: instructionPluginSessions(() => ["Plugin instruction"]),
  });
  const agent = await manager.createAgent({ provider: "opencode", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    expect(harness.instructions.get("paseo")).toBe("Daemon instruction\n\nPlugin instruction");
    await manager.flush();
    const record = await storage.get(agent.id);
    expect(record?.persistence?.metadata).not.toHaveProperty("pluginAppendSystemPrompt");
    expect(record?.persistence?.metadata).not.toHaveProperty("daemonAppendSystemPrompt");
    const live = manager.getAgent(agent.id)!;
    expect(toAgentPayload(live).persistence?.metadata).not.toHaveProperty(
      "pluginAppendSystemPrompt",
    );
    expect(toAgentPayload(live).persistence?.metadata).not.toHaveProperty(
      "daemonAppendSystemPrompt",
    );
  } finally {
    await manager.closeAgent(agent.id);
    await client.shutdown();
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    rmSync(workdir, { recursive: true, force: true });
  }
});

<<<<<<< HEAD
test.each([false, true])(
  "durable stream completion waits for committed output (failure=%s)",
  async (fail) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stream-barrier-"));
    const entered = deferred<void>(),
      release = deferred<void>();
    class HeldStore extends RecordingTimelineStore {
      override async bulkInsert(id: string, rows: readonly AgentTimelineRow[]): Promise<void> {
        entered.resolve();
        await release.promise;
        await super.bulkInsert(id, rows);
      }
    }
    const session = new (class extends TestAgentSession {
      override async startTurn() {
        return { turnId: "held-turn" };
      }
    })({ provider: "codex", cwd: workdir });
    const client = new (class extends TestAgentClient {
      override async createSession() {
        return session;
      }
    })();
    const manager = new AgentManager({
      clients: { codex: client },
      durableTimelineStore: new HeldStore(),
      logger,
    });
    const events: AgentStreamEvent[] = [];
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    manager.subscribe(
      (event) => {
        if (event.type === "agent_stream") events.push(event.event);
      },
      { agentId: agent.id, replayState: false },
    );
    const stream = manager.streamAgent(agent.id, "initial");
    await stream.next();
    const consume = (async () => {
      for await (const _event of stream) {
      }
    })();
    try {
      session.pushEvent({
        type: "timeline",
        provider: "codex",
        turnId: "held-turn",
        item: { type: "assistant_message", text: "answer" },
      });
      await entered.promise;
      session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "held-turn" });
      expect(events.map((event) => event.type)).toEqual(["turn_started"]);
      expect(manager.getTimeline(agent.id)).toEqual([]);
      if (fail) release.reject(new Error("disk unavailable"));
      else release.resolve();
      await manager.flush();
      expect(events.map((event) => event.type)).toEqual(
        fail ? ["turn_started"] : ["turn_started", "timeline", "turn_completed"],
      );
      expect(manager.getTimeline(agent.id)).toHaveLength(fail ? 0 : 1);
      expect(manager.getAgent(agent.id)?.lifecycle).toBe(fail ? "error" : "idle");
    } finally {
      release.resolve();
      await manager.closeAgent(agent.id);
      await consume;
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("durable out-of-band commands save their prompt before execution and flush emitted output", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-command-barrier-"));
  const entered = deferred<void>(),
    release = deferred<void>();
  let ran = false;
  class HeldStore extends RecordingTimelineStore {
    override async bulkInsert(id: string, rows: readonly AgentTimelineRow[]): Promise<void> {
      entered.resolve();
      await release.promise;
      await super.bulkInsert(id, rows);
    }
  }
  const session = new (class extends TestAgentSession {
    tryHandleOutOfBand(): ReturnType<NonNullable<AgentSession["tryHandleOutOfBand"]>> {
      return {
        run: async ({ emit }) => {
          ran = true;
          emit({
            type: "timeline",
            provider: "codex",
            item: { type: "assistant_message", text: "first", messageId: "first" },
          });
          emit({
            type: "timeline",
            provider: "codex",
            item: { type: "assistant_message", text: "second", messageId: "second" },
          });
        },
      };
    }
  })({ provider: "codex", cwd: workdir });
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession() {
          return session;
        }
      })(),
    },
    durableTimelineStore: new HeldStore(),
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    expect(
      await manager.tryRunOutOfBand(agent.id, "command", { clientMessageId: "command-id" }),
    ).toBe(true);
    await entered.promise;
    expect(ran).toBe(false);
    expect(manager.getTimeline(agent.id)).toEqual([]);
    release.resolve();
    await manager.flush();
    expect(ran).toBe(true);
    expect(manager.getTimeline(agent.id)).toMatchObject([
      { text: "command", clientMessageId: "command-id" },
      { text: "first" },
      { text: "second" },
    ]);
  } finally {
    release.resolve();
    await manager.flush();
    await manager.closeAgent(agent.id);
=======
test("stops an OpenCode execution already active when its conversation is reopened", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-opencode-resume-"));
  onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
  const harness = new V2Harness();
  harness.info.location.directory = workdir;
  harness.startExecution();
  const client = new OpenCodeV2AgentClient({ logger, runtime: harness.runtime });
  const manager = new AgentManager({ clients: { opencode: client }, logger });
  const agent = await manager.resumeAgentFromPersistence({
    provider: "opencode",
    sessionId: "session",
    nativeHandle: "session",
    metadata: { cwd: workdir },
  });
  try {
    expect(await manager.cancelAgentRun(agent.id)).toEqual({ status: "settled" });
    expect(harness.active).toBe(false);
    for await (const _event of manager.streamAgent(agent.id, "continue after restart")) {
      // Drain the next turn through the same interface used by callers.
    }
    expect(harness.prompts).toEqual(["continue after restart"]);
  } finally {
    await manager.closeAgent(agent.id);
    await client.shutdown();
  }
});

test("a completed OpenCode model switch does not depend on another session read", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-opencode-model-"));
  const harness = new V2Harness();
  harness.info.location.directory = workdir;
  harness.info.model = { providerID: "provider", id: "source" };
  let observationUnavailable = false;
  harness.api.model.list = async () => ({
    location: { directory: workdir },
    data: [
      {
        providerID: "provider",
        id: "target",
        modelID: "target",
        name: "Target",
        capabilities: { tools: true, input: ["text"], output: ["text"] },
        enabled: true,
        variants: [],
        time: { released: 1 },
        cost: [],
        status: "active",
        limit: { context: 200000, output: 10000 },
      },
    ],
  });
  harness.api.session.switchModel = async ({ model }) => {
    harness.info.model = model;
    observationUnavailable = true;
  };
  harness.api.session.get = async () => {
    if (observationUnavailable) throw new Error("Transport");
    return harness.info;
  };
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new OpenCodeV2AgentClient({ logger, runtime: harness.runtime });
  const manager = new AgentManager({ clients: { opencode: client }, registry: storage, logger });
  const agent = await manager.resumeAgentFromPersistence({
    provider: "opencode",
    sessionId: "session",
    nativeHandle: "session",
    metadata: { cwd: workdir },
  });
  try {
    await manager.setAgentModel(agent.id, "provider/target");
    await manager.flush();
    expect(harness.info.model?.id).toBe("target");
    expect(manager.getAgent(agent.id)?.config.model).toBe("provider/target");
    expect(manager.getAgent(agent.id)?.runtimeInfo?.model).toBe("provider/target");
    const stored = await storage.get(agent.id);
    expect(stored?.config?.model).toBe("provider/target");
    expect(stored?.runtimeInfo?.model).toBe("provider/target");
    expect(stored?.persistence?.metadata?.model).toBe("provider/target");
    observationUnavailable = false;
    for await (const _event of manager.streamAgent(agent.id, "continue after switching")) {
      // A successful mutation leaves a usable session.
    }
    expect(harness.prompts).toEqual(["continue after switching"]);
  } finally {
    observationUnavailable = false;
    await manager.closeAgent(agent.id);
    await manager.flush();
    await client.shutdown();
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    rmSync(workdir, { recursive: true, force: true });
  }
});

<<<<<<< HEAD
test("durable close retains output emitted by provider shutdown", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-close-write-"));
  const store = new FileAgentTimelineStore(join(workdir, "journal"));
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async close() {
          this.pushEvent({
            type: "timeline",
            provider: "codex",
            item: { type: "assistant_message", text: "shutdown output", messageId: "shutdown" },
          });
        }
      })(config);
    }
  })();
  const manager = new AgentManager({
    clients: { codex: client },
    durableTimelineStore: store,
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    await manager.closeAgent(agent.id);
    expect(
      (await new FileAgentTimelineStore(join(workdir, "journal")).getCommittedRows(agent.id)).map(
        (row) => row.item,
      ),
    ).toEqual([{ type: "assistant_message", text: "shutdown output", messageId: "shutdown" }]);
  } finally {
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("uses an injected timeline store without making it a production requirement", async () => {
=======
test("commits timeline items through an injected asynchronous backend", async () => {
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-store-"));
  const backend = new DeferredTimelineBackend();
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    timeline: new AgentTimeline(backend),
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    await manager.appendTimelineItem(agent.id, { type: "assistant_message", text: "stored" });
    await manager.flush();

    expect(backend.appends.flat()).toContainEqual(
      expect.objectContaining({ item: { type: "assistant_message", text: "stored" } }),
    );
    await expect(manager.getTimelineRows(agent.id)).resolves.toContainEqual(
      expect.objectContaining({ item: { type: "assistant_message", text: "stored" } }),
    );
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a closed agent leaves no resident timeline size behind and keeps its history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-size-"));
  const timeline = new AgentTimeline();
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    timeline,
    logger,
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.appendTimelineItem(agent.id, { type: "assistant_message", text: "stored" });
    await manager.flush();
    expect(timeline.residentSize({ agentId: agent.id })).toBe(1);

    await manager.closeAgent(agent.id);

    expect(timeline.residentSize({ agentId: agent.id })).toBeNull();
    expect((await timeline.describe({ agentId: agent.id }))?.size).toBe(1);
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a subscriber that throws on publication leaves the committed item in history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-publish-failure-"));
  const logs: Array<Record<string, unknown>> = [];
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    timeline: new AgentTimeline(new DeferredTimelineBackend()),
    logger: pino({ level: "error" }, { write: (line: string) => logs.push(JSON.parse(line)) }),
  });
  let throwOnTimeline = true;
  manager.subscribe(
    (event) => {
      if (throwOnTimeline && event.type === "agent_stream" && event.event.type === "timeline") {
        throwOnTimeline = false;
        throw new Error("subscriber failed");
      }
    },
    { replayState: false },
  );
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    await expect(
      manager.appendTimelineItem(agent.id, { type: "assistant_message", text: "kept" }),
    ).resolves.toMatchObject({ seq: 1 });
    await expect(
      manager.appendTimelineItem(agent.id, { type: "assistant_message", text: " and next" }),
    ).resolves.toMatchObject({ seq: 2 });
    expect(await manager.getLastAssistantMessage(agent.id)).toBe("kept and next");
    expect(logs).toContainEqual(
      expect.objectContaining({
        msg: "Failed to publish committed timeline item",
        agentId: agent.id,
        err: expect.objectContaining({ message: "subscriber failed" }),
      }),
    );
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("an accepted prompt the timeline fails to commit surfaces a history error", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-failure-"));
  const backend = new DeferredTimelineBackend();
  const logs: Array<Record<string, unknown>> = [];
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    timeline: new AgentTimeline(backend),
    logger: pino({ level: "error" }, { write: (line: string) => logs.push(JSON.parse(line)) }),
  });
  const published: AgentTimelineItem[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_stream" && event.event.type === "timeline") {
        published.push(event.event.item);
      }
    },
    { replayState: false },
  );
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const earlier: AgentTimelineItem = { type: "assistant_message", text: "Earlier reply" };
    await manager.appendTimelineItem(agent.id, earlier);
    await manager.flush();
    backend.failNextAppend = true;
    await manager.runAgent(agent.id, "hello", { clientMessageId: "hello-client" });
    await manager.flush();

    expect(manager.getAgent(agent.id)).toMatchObject({
      lifecycle: "error",
      lastError: "Conversation history could not be saved: disk full",
      attention: { requiresAttention: true, attentionReason: "error" },
    });
    expect(await manager.getTimeline(agent.id)).toEqual([earlier]);
    expect(published).toEqual([earlier]);
    expect(logs).toContainEqual(
      expect.objectContaining({
        msg: "Failed to record timeline item",
        agentId: agent.id,
        err: expect.objectContaining({ message: "disk full" }),
      }),
    );

    // The next run clears the error and records normally.
    await manager.runAgent(agent.id, "again", { clientMessageId: "again-client" });
    await manager.flush();
    expect(manager.getAgent(agent.id)).toMatchObject({ lifecycle: "idle" });
    expect(manager.getAgent(agent.id)?.lastError).toBeUndefined();
    expect(await manager.getTimeline(agent.id)).toEqual([
      earlier,
      expect.objectContaining({ type: "user_message", clientMessageId: "again-client" }),
    ]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

/** What the Reload agent action does for a loaded agent. */
async function reloadAgent(manager: AgentManager, agentId: string) {
  await manager.reloadAgentSession(agentId);
  return manager.reconcileProviderHistory(agentId);
}

test("Reload agent keeps the history and its identity, and adds only what the provider continued", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-reload-"));
  const providerHistory: AgentTimelineItem[] = [
    { type: "user_message", text: "continue", messageId: "provider-1" },
    { type: "assistant_message", text: "done" },
  ];
  class HistorySession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      for (const item of providerHistory) yield { type: "timeline", provider: "codex", item };
    }
  }
  class HistoryClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HistorySession(config);
    }

    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new HistorySession({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  }
  const manager = new AgentManager({
    clients: { codex: new HistoryClient() },
    timeline: new AgentTimeline(new DeferredTimelineBackend()),
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const created = await manager.fetchTimeline(agent.id);
    const published: AgentManagerEvent[] = [];
    manager.subscribe((event) => published.push(event), {
      agentId: agent.id,
      replayState: false,
    });
    const timelineEvents = () =>
      published.filter((event) => event.type === "agent_stream" && event.event.type === "timeline");

    // The provider has a turn this new agent does not.
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "appended" });
    await manager.flush();
    expect(timelineEvents()).toHaveLength(2);

    // Nothing changed at the provider: nothing is written or sent.
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "unchanged" });
    await manager.flush();
    expect(timelineEvents()).toHaveLength(2);

    // The conversation was continued outside Paseo: only the new turn arrives.
    providerHistory.push(
      { type: "user_message", text: "next", messageId: "provider-2" },
      { type: "assistant_message", text: "more" },
    );
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "appended" });
    await manager.flush();
    expect(timelineEvents()).toHaveLength(4);

    const page = await manager.fetchTimeline(agent.id);
    expect(page.rows.map((row) => row.item)).toEqual(providerHistory);
    expect(page.rows.map((row) => row.seqStart)).toEqual([1, 2, 3, 4]);
    expect(page).toMatchObject({ epoch: created.epoch, retirementCount: 0 });
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("records the provider that wrote each row, live or from provider history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-row-provider-"));
  class HistorySession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", text: "continue", messageId: "provider-1" },
      };
    }
  }
  class HistoryClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HistorySession(config);
    }

    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new HistorySession({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  }
  const manager = new AgentManager({
    clients: { codex: new HistoryClient() },
    timeline: new AgentTimeline(new DeferredTimelineBackend()),
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "appended" });
    await manager.appendTimelineItem(agent.id, { type: "assistant_message", text: "live" });
    await manager.flush();

    const page = await manager.fetchTimeline(agent.id);
    expect(page.rows.map((row) => row.provider)).toEqual(["codex", "codex"]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("Reload agent adds the provider children of new turns and leaves the children Paseo shows alone", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-reload-children-"));
  const providerHistory: AgentStreamEvent[] = [
    {
      type: "timeline",
      provider: "codex",
      item: { type: "user_message", text: "explore", messageId: "provider-1" },
    },
    {
      type: "provider_subagent",
      provider: "codex",
      event: { type: "upsert", id: "explorer", title: "Explorer", status: "completed" },
    },
    {
      type: "provider_subagent",
      provider: "codex",
      event: {
        type: "timeline",
        id: "explorer",
        item: { type: "assistant_message", text: "found it" },
      },
    },
    { type: "timeline", provider: "codex", item: { type: "assistant_message", text: "done" } },
  ];
  class HistorySession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield* providerHistory;
    }
  }
  class HistoryClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HistorySession(config);
    }

    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new HistorySession({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  }
  const manager = new AgentManager({ clients: { codex: new HistoryClient() }, logger });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "appended" });

    // The conversation was continued outside Paseo, with a second child in the new turn.
    providerHistory.push(
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", text: "review", messageId: "provider-2" },
      },
      {
        type: "provider_subagent",
        provider: "codex",
        event: { type: "upsert", id: "reviewer", title: "Reviewer", status: "completed" },
      },
      {
        type: "provider_subagent",
        provider: "codex",
        event: {
          type: "timeline",
          id: "reviewer",
          item: { type: "assistant_message", text: "looks good" },
        },
      },
    );
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "appended" });

    const childTexts = async (subagentId: string) =>
      (await manager.fetchProviderSubagentTimeline(agent.id, subagentId)).rows.map((row) =>
        row.item.type === "assistant_message" ? row.item.text : row.item.type,
      );
    expect((await manager.listProviderSubagents(agent.id)).map((child) => child.id)).toEqual([
      "explorer",
      "reviewer",
    ]);
    expect(await childTexts("explorer")).toEqual(["found it"]);
    expect(await childTexts("reviewer")).toEqual(["looks good"]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("batches synchronous provider_subagent timeline bursts into one write and keeps fetchTimeline responsive", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-subagent-batch-"));
  let sessionRef: TestAgentSession | null = null;
  class BurstSession extends TestAgentSession {
    emitRaw(event: AgentStreamEvent) {
      this.pushEvent(event);
    }
  }
  class BurstClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      sessionRef = new BurstSession(config);
      return sessionRef;
    }
  }
  const timeline = new AgentTimeline();
  let childWriteBatches = 0;
  const origRecord = timeline.recordChildEntries.bind(timeline);
  timeline.recordChildEntries = ((scope, entries) => {
    childWriteBatches += 1;
    return origRecord(scope, entries);
  }) as typeof timeline.recordChildEntries;

  const manager = new AgentManager({
    clients: { opencode: new BurstClient() },
    logger,
    timeline,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "opencode", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const session = sessionRef as unknown as BurstSession;
    const publishedTimelineRows: number[] = [];
    const unsubscribe = manager.subscribe((event) => {
      if (event.type === "provider_subagent" && event.event.type === "timeline") {
        publishedTimelineRows.push(event.event.row.seq);
      }
    });
    try {
      session.emitRaw({
        type: "provider_subagent",
        provider: "opencode",
        event: { type: "upsert", id: "worker-1", title: "Worker 1", status: "running" },
      });
      for (let i = 0; i < 80; i++) {
        session.emitRaw({
          type: "provider_subagent",
          provider: "opencode",
          event: {
            type: "timeline",
            id: "worker-1",
            item: { type: "assistant_message", text: `line-${i}`, messageId: `m-${i}` },
          },
        });
      }
      session.emitRaw({
        type: "provider_subagent",
        provider: "opencode",
        event: { type: "upsert", id: "worker-1", title: "Worker 1", status: "completed" },
      });

      const parentTimeline = await manager.fetchTimeline(agent.id);
      expect(parentTimeline.rows).toEqual([]);
      await expect.poll(() => publishedTimelineRows.length).toBe(80);
      expect(childWriteBatches).toBe(1);
      expect((await manager.fetchProviderSubagentTimeline(agent.id, "worker-1")).rows).toHaveLength(
        80,
      );
      await expect
        .poll(async () => (await manager.listProviderSubagents(agent.id))[0]?.status)
        .toBe("completed");
    } finally {
      unsubscribe();
    }
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("Reload agent keeps the history when the provider history differs or cannot be read", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-reload-fail-"));
  let providerHistory: AgentTimelineItem[] = [
    { type: "user_message", text: "continue", messageId: "provider-1" },
    { type: "assistant_message", text: "done" },
  ];
  let failRead = false;
  class FlakyHistorySession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield { type: "timeline", provider: "codex", item: providerHistory[0]! };
      if (failRead) throw new Error("history stream closed");
      for (const item of providerHistory.slice(1)) {
        yield { type: "timeline", provider: "codex", item };
      }
    }
  }
  class FlakyHistoryClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new FlakyHistorySession(config);
    }

    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new FlakyHistorySession({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  }
  const manager = new AgentManager({
    clients: { codex: new FlakyHistoryClient() },
    timeline: new AgentTimeline(new DeferredTimelineBackend()),
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    await reloadAgent(manager, agent.id);
    const committed = await manager.fetchTimeline(agent.id);

    failRead = true;
    await expect(reloadAgent(manager, agent.id)).rejects.toThrow("history stream closed");
    expect(await manager.fetchTimeline(agent.id)).toEqual(committed);

    // A replayed answer can differ from what Paseo recorded. Keep the owned answer.
    failRead = false;
    providerHistory = [providerHistory[0]!, { type: "assistant_message", text: "rewritten" }];
    expect(await reloadAgent(manager, agent.id)).toEqual({ kind: "unchanged" });
    expect(await manager.fetchTimeline(agent.id)).toEqual(committed);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("resuming retries the history import after a stream failure and imports it once", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-retry-"));
  let attempts = 0;
  class RetryingHistorySession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      attempts += 1;
      yield {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", text: "hello", messageId: "provider-1" },
      };
      if (attempts === 1) throw new Error("history interrupted");
      yield {
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "provider history" },
      };
    }
  }
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async resumeSession(
          _handle: AgentPersistenceHandle,
          config?: Partial<AgentSessionConfig>,
        ): Promise<AgentSession> {
          return new RetryingHistorySession({ provider: "codex", cwd: config?.cwd ?? workdir });
        }
      })(),
    },
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000120",
  });
  const handle = { provider: "codex", sessionId: "retry-history" } as const;
  try {
    await expect(manager.resumeAgentFromPersistence(handle, { cwd: workdir })).rejects.toThrow(
      "history interrupted",
    );
    // A failed import leaves no history behind that a later read would trust.
    expect(manager.getAgent("00000000-0000-4000-8000-000000000120")).toBeNull();
    expect(await manager.hasStoredHistory("00000000-0000-4000-8000-000000000120")).toBe(false);

    const agent = await manager.resumeAgentFromPersistence(handle, { cwd: workdir });
    await manager.closeAgent(agent.id);
    await manager.resumeAgentFromPersistence(handle, { cwd: workdir }, agent.id);

    // The second resume found the history and did not read the provider's again.
    expect(attempts).toBe(2);
    expect(await manager.getTimeline(agent.id)).toEqual([
      { type: "user_message", text: "hello", messageId: "provider-1" },
      { type: "assistant_message", text: "provider history" },
    ]);
  } finally {
    await manager.closeAgent("00000000-0000-4000-8000-000000000120").catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("notification batches share the run they start or join", async () => {
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-notification-turns-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const batch = (prefix: string) =>
    ["one", "two"]
      .map((id) =>
        formatAgentMessage({
          id: `${prefix}-${id}`,
          source: { kind: "agent-notification", agentId: "worker", event: "finished" },
          text: "Worker finished",
        }),
      )
      .join("\n\n");
  const consume = async (prompt: string, clientMessageId: string) => {
    for await (const _event of manager.streamAgent(agent.id, prompt, { clientMessageId })) {
    }
  };
  try {
    const first = consume("human", "human");
    await manager.waitForAgentRunStart(agent.id);
    await expect(
      manager.steerAgentRun(agent.id, batch("joined"), { clientMessageId: "joined-one" }),
    ).resolves.toEqual({ status: "accepted" });
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "active-turn-1" });
    await first;
    const second = consume(batch("idle"), "idle-one");
    await manager.waitForAgentRunStart(agent.id);
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "active-turn-2" });
    await second;
    expect(
      (await manager.fetchTimeline(agent.id, { limit: 0 })).rows.map((row) => ({
        turnId: row.turnId,
        id: row.item.type === "tool_call" ? row.item.callId : row.item.type,
      })),
    ).toEqual([
      { turnId: "active-turn-1", id: "user_message" },
      { turnId: "active-turn-1", id: "paseo-agent-message:joined-one" },
      { turnId: "active-turn-1", id: "paseo-agent-message:joined-two" },
      { turnId: "active-turn-2", id: "paseo-agent-message:idle-one" },
      { turnId: "active-turn-2", id: "paseo-agent-message:idle-two" },
    ]);
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("unavailable steer interrupts once and starts one replacement turn", async () => {
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  session.steerResult = "unavailable";
  const { manager, agentId, workdir } = await startAndSteerThroughManager(session);
  try {
    await manager.waitForAgentRunStart(agentId);
    expect(session.interruptCount).toBe(1);
    expect(session.startCount).toBe(2);
    expect(await manager.getTimeline(agentId)).toContainEqual(
      expect.objectContaining({ type: "user_message", clientMessageId: "replacement-client" }),
    );
  } finally {
    await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("steers a send that arrives while the previous turn is still starting", async () => {
  const startHeld = deferred<void>();
  class SlowStartSteeringSession extends SteeringTestSession {
    override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
      await startHeld.promise;
      return await super.startTurn(prompt);
    }
  }
  const session = new SlowStartSteeringSession({
    provider: "codex",
    cwd: process.cwd(),
  });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-starting-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const steerOptions = (clientMessageId: string) => ({
      replaceRunning: true,
      activeTurnBehavior: "steer" as const,
      runOptions: { clientMessageId },
    });
    await startAgentRun(manager, agent.id, "FIRST", logger, steerOptions("first-client"));
    const second = startAgentRun(
      manager,
      agent.id,
      "SECOND",
      logger,
      steerOptions("second-client"),
    );

    startHeld.resolve();
    await expect(second).resolves.toEqual({ disposition: "steered" });

    expect(session.startPrompts).toEqual(["FIRST"]);
    expect(session.interruptCount).toBe(0);
    expect(
      (await manager.fetchTimeline(agent.id, { limit: 0 })).rows
        .filter((row) => row.item.type === "user_message")
        .map((row) => ({
          text: row.item.type === "user_message" ? row.item.text : null,
          turnId: row.turnId,
        })),
    ).toEqual([
      { text: "FIRST", turnId: "active-turn-1" },
      { text: "SECOND", turnId: "active-turn-1" },
    ]);
  } finally {
    startHeld.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("an aborted wait ends while the provider is still starting the turn", async () => {
  const startHeld = deferred<void>();
  class StalledStartSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      await startHeld.promise;
      throw new Error("start released by the test");
    }
  }
  const session = new StalledStartSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-wait-stalled-start-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    await startAgentRun(manager, agent.id, "stalls", logger, {});
    const controller = new AbortController();
    const wait = manager.waitForAgentEvent(agent.id, { signal: controller.signal });
    controller.abort(new Error("wait timeout"));
    await expect(wait).rejects.toThrow("wait timeout");
  } finally {
    startHeld.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("starts its own turn when the previous turn fails to start under a steer send", async () => {
  const startHeld = deferred<void>();
  class FailingFirstStartSession extends SteeringTestSession {
    override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
      if (prompt === "FIRST") {
        this.startPrompts.push(prompt);
        await startHeld.promise;
        throw new Error("first start failed");
      }
      return await super.startTurn(prompt);
    }
  }
  const session = new FailingFirstStartSession({
    provider: "codex",
    cwd: process.cwd(),
  });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-failed-start-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const steerOptions = (clientMessageId: string) => ({
      replaceRunning: true,
      activeTurnBehavior: "steer" as const,
      runOptions: { clientMessageId },
    });
    await startAgentRun(manager, agent.id, "FIRST", logger, steerOptions("first-client"));
    const second = startAgentRun(
      manager,
      agent.id,
      "SECOND",
      logger,
      steerOptions("second-client"),
    );

    startHeld.resolve();
    await expect(second).resolves.toMatchObject({ disposition: "turn_started" });
    await vi.waitFor(() => expect(session.startPrompts).toEqual(["FIRST", "SECOND"]));
    expect(session.interruptCount).toBe(0);
  } finally {
    startHeld.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("answers whether an agent's session can steer a running turn", async () => {
  const steering = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  const plain = new TestAgentSession({ provider: "claude", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-can-steer-"));
  const clientFor = (session: AgentSession) =>
    new (class extends TestAgentClient {
      override async createSession(): Promise<AgentSession> {
        return session;
      }
    })();
  const manager = new AgentManager({
    clients: { codex: clientFor(steering), claude: clientFor(plain) },
    logger,
  });
  try {
    const steerable = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const unsteerable = await manager.createAgent({ provider: "claude", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    expect(manager.canSteer(steerable.id)).toBe(true);
    expect(manager.canSteer(unsteerable.id)).toBe(false);
    expect(manager.canSteer("00000000-0000-4000-8000-000000000000")).toBe(false);
    await manager.closeAgent(steerable.id);
    await manager.closeAgent(unsteerable.id);
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("orders an accepted steer before output emitted while acknowledgement is pending", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  class HeldAcceptedSteerSession extends SteeringTestSession {
    override async steerActiveTurn(
      _prompt: AgentPromptInput,
      options: import("./agent-sdk-types.js").SteerActiveTurnOptions,
    ): Promise<import("./agent-sdk-types.js").SteerResult> {
      this.steerCount += 1;
      expect(options.expectedTurnId).toBe("active-turn-1");
      entered.resolve();
      await release.promise;
      return { status: "accepted" };
    }
  }
  const session = new HeldAcceptedSteerSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-order-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const run = manager.streamAgent(agent.id, "initial");
    const consume = (async () => {
      for await (const _event of run) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);

    const steer = manager.steerAgentRun(agent.id, "hello", {
      clientMessageId: "hello-client",
    });
    await entered.promise;
    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId: "active-turn-1",
      item: { type: "assistant_message", text: "terminal output" },
    });
    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: "active-turn-1",
    });
    expect(await manager.getTimeline(agent.id)).not.toContainEqual(
      expect.objectContaining({ type: "assistant_message", text: "terminal output" }),
    );

    release.resolve();
    await expect(steer).resolves.toEqual({ status: "accepted" });
    await consume;
    const rows = (await manager.fetchTimeline(agent.id, { limit: 0 })).rows.filter((row) => {
      return (
        (row.item.type === "user_message" && row.item.text === "hello") ||
        (row.item.type === "assistant_message" && row.item.text === "terminal output")
      );
    });
    expect(rows).toMatchObject([
      { item: { type: "user_message", text: "hello" }, turnId: "active-turn-1" },
      {
        item: { type: "assistant_message", text: "terminal output" },
        turnId: "active-turn-1",
      },
    ]);
  } finally {
    release.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("orders buffered pre-steer output before an immediately accepted steer", async () => {
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-buffer-order-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    agentStreamCoalesceWindowMs: 60_000,
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const run = manager.streamAgent(agent.id, "initial");
    void (async () => {
      for await (const _event of run) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);

    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId: "active-turn-1",
      item: { type: "assistant_message", text: "pre-steer output" },
    });
    await expect(
      manager.steerAgentRun(agent.id, "hello", { clientMessageId: "hello-client" }),
    ).resolves.toEqual({ status: "accepted" });

    const rows = (await manager.fetchTimeline(agent.id, { limit: 0 })).rows.filter((row) => {
      return (
        (row.item.type === "assistant_message" && row.item.text === "pre-steer output") ||
        (row.item.type === "user_message" && row.item.text === "hello")
      );
    });
    expect(rows).toMatchObject([
      {
        item: { type: "assistant_message", text: "pre-steer output" },
        turnId: "active-turn-1",
      },
      { item: { type: "user_message", text: "hello" }, turnId: "active-turn-1" },
    ]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a steer the provider names without echoing it can be rewound to", async () => {
  // Claude takes a steered message into the running turn without echoing it back as a user
  // message, so the id it minted for the message reaches the manager only through the admission.
  class SilentSteeringSession extends SteeringTestSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsRewindFiles: true,
    };
    rewindMessageIds: string[] = [];

    override async steerActiveTurn(
      _prompt: AgentPromptInput,
      options: import("./agent-sdk-types.js").SteerActiveTurnOptions,
    ): Promise<import("./agent-sdk-types.js").SteerResult> {
      if (options.expectedTurnId !== `active-turn-${this.startCount}`) {
        return { status: "unavailable" };
      }
      return { status: "accepted", providerMessageId: `provider-${options.clientMessageId}` };
    }

    override async revertFiles({ messageId }: { messageId: string }): Promise<void> {
      this.rewindMessageIds.push(messageId);
    }
  }
  const session = new SilentSteeringSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-rewind-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const run = manager.streamAgent(agent.id, "initial");
    void (async () => {
      for await (const _event of run) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);

    await expect(
      manager.steerAgentRun(agent.id, "steered", { clientMessageId: "steer-client" }),
    ).resolves.toMatchObject({ status: "accepted" });
    const row = (await manager.fetchTimeline(agent.id, { limit: 0 })).rows.find(
      (candidate) => candidate.item.type === "user_message",
    );
    expect(row).toMatchObject({
      providerMessageId: "provider-steer-client",
      item: { text: "steered", clientMessageId: "steer-client" },
    });

    await manager.rewind(agent.id, "steer-client", "files");
    expect(session.rewindMessageIds).toEqual(["provider-steer-client"]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("keeps assistant chunks separate across a steering user message in persisted history", async () => {
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-split-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    // Zero window: every streamed chunk flushes on the coalescer's leading edge,
    // so the timeline reaches its next state without waiting on a timer.
    agentStreamCoalesceWindowMs: 0,
    logger,
  });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const run = manager.streamAgent(agent.id, "initial");
    void (async () => {
      for await (const _event of run) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);

    const conversation = async () =>
      (await manager.fetchTimeline(agent.id, { limit: 0 })).rows
        .filter((row) => row.item.type === "assistant_message" || row.item.type === "user_message")
        .map((row) => row.item);

    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId: "active-turn-1",
      item: { type: "assistant_message", text: "with the uncommit", messageId: "msg-1" },
    });
    await expect
      .poll(conversation)
      .toMatchObject([
        { type: "assistant_message", text: "with the uncommit", messageId: "msg-1" },
      ]);
    await expect(
      manager.steerAgentRun(agent.id, "keep going", { clientMessageId: "keep-going-client" }),
    ).resolves.toEqual({ status: "accepted" });
    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId: "active-turn-1",
      item: { type: "assistant_message", text: "ted changes.", messageId: "msg-1" },
    });

    await expect.poll(conversation).toMatchObject([
      { type: "assistant_message", text: "with the uncommit", messageId: "msg-1" },
      { type: "user_message", text: "keep going" },
      { type: "assistant_message", text: "ted changes.", messageId: "msg-1" },
    ]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("orders a concurrent replacement after a pending accepted steer", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  class HeldAcceptedSteerSession extends SteeringTestSession {
    override async steerActiveTurn(
      _prompt: AgentPromptInput,
      _options: import("./agent-sdk-types.js").SteerActiveTurnOptions,
    ): Promise<import("./agent-sdk-types.js").SteerResult> {
      this.steerCount += 1;
      entered.resolve();
      await release.promise;
      return { status: "accepted" };
    }
  }
  const session = new HeldAcceptedSteerSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-replace-order-"));
  const manager = new AgentManager({
    clients: {
      codex: new (class extends TestAgentClient {
        override async createSession(): Promise<AgentSession> {
          return session;
        }
      })(),
    },
    logger,
  });
  let agentId: string | null = null;
  let stopEcho = () => {};
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const replacementEcho = deferred<void>();
    stopEcho = manager.subscribe(
      (event) => {
        if (
          event.type === "agent_stream" &&
          event.event.type === "timeline" &&
          event.event.item.type === "user_message" &&
          event.event.item.clientMessageId === "replacement-client"
        )
          replacementEcho.resolve();
      },
      { agentId: agent.id, replayState: false },
    );
    const initial = manager.streamAgent(agent.id, "initial");
    const consumeInitial = (async () => {
      for await (const _event of initial) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);

    const steer = manager.steerAgentRun(agent.id, "hello", {
      clientMessageId: "hello-client",
    });
    await entered.promise;
    const replacement = manager.replaceAgentRun(agent.id, "replacement", {
      clientMessageId: "replacement-client",
    });
    await Promise.resolve();
    expect(session.interruptCount).toBe(0);

    release.resolve();
    await expect(steer).resolves.toEqual({ status: "accepted" });
    const replacementRun = await replacement;
    void (async () => {
      for await (const _event of replacementRun) {
      }
    })();
    await consumeInitial;
    await vi.waitFor(() => expect(session.startCount).toBe(2));

    await replacementEcho.promise;
    expect(session.interruptCount).toBe(1);
    expect(
      (await manager.fetchTimeline(agent.id, { limit: 0 })).rows
        .filter((row) => row.item.type === "user_message")
        .map((row) => row.item),
    ).toMatchObject([
      { text: "hello", clientMessageId: "hello-client" },
      { text: "replacement", clientMessageId: "replacement-client" },
    ]);
  } finally {
    stopEcho();
    release.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("does not replace a newer foreground turn after unavailable steer fallback is admitted", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  session.steerResult = "unavailable";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-steer-"));
  const client = new (class extends TestAgentClient {
    override async createSession() {
      return session;
    }
  })();
  const manager = new AgentManager({
    clients: { codex: client },
    beforeSteerUnavailableFallback: async () => {
      entered.resolve();
      await release.promise;
    },
    logger,
  });
  let agentId: string | null = null;
  let consumeB: Promise<void> | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const a = manager.streamAgent(agent.id, "A");
    const consumeA = (async () => {
      for await (const _ of a) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);
    const { MessageReceipts } = await import("../message-receipts/index.js");
    const receipts = new MessageReceipts(join(workdir, "receipts"));
    const retry = () =>
      receipts.send({
        agentId: agent.id,
        messageId: "hello-client",
        request: { text: "hello" },
        send: async () => {
          await startAgentRun(manager, agent.id, "hello", logger, {
            replaceRunning: true,
            activeTurnBehavior: "steer",
            runOptions: { clientMessageId: "hello-client" },
          });
        },
      });
    const send = retry();
    const rejected = expect(send).rejects.toThrow(
      "Active turn changed before steering could be delivered",
    );
    await entered.promise;
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "active-turn-1" });
    await consumeA;
    const b = manager.streamAgent(agent.id, "B");
    consumeB = (async () => {
      for await (const _ of b) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);
    release.resolve();
    await rejected;
    expect(manager.getAgent(agent.id)?.activeForegroundTurnId).toBe("active-turn-2");
    expect(session.interruptCount).toBe(0);
    expect(session.startPrompts).not.toContain("hello");
    expect(
      (await manager.getTimeline(agent.id)).some(
        (item) => item.type === "user_message" && item.clientMessageId === "hello-client",
      ),
    ).toBe(false);
    session.steerResult = "accepted";
    await Promise.all([retry(), retry()]);
    expect(session.steerCount).toBe(2);
    expect(session.interruptCount).toBe(0);
  } finally {
    release.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    await Promise.race([
      consumeB ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 100)),
    ]);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("concurrent interrupting sends each start their own turn in order", async () => {
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  const { manager, agentId, workdir } = await startAndSteerThroughManager(session, "interrupt");
  try {
    const prompts = ["first interrupt", "second interrupt", "third interrupt"];
    await Promise.all(
      prompts.map((prompt) =>
        startAgentRun(manager, agentId, prompt, logger, {
          replaceRunning: true,
          activeTurnBehavior: "interrupt",
          runOptions: { clientMessageId: prompt },
        }),
      ),
    );
    await manager.waitForAgentRunStart(agentId);
    expect(session.startPrompts.slice(-3)).toEqual(prompts);
    expect(manager.getAgent(agentId)?.activeForegroundTurnId).toBe(
      `active-turn-${session.startCount}`,
    );
  } finally {
    await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("Stop can cancel startup while an interrupting send waits behind it", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  class SlowStartSession extends SteeringTestSession {
    starting = false;
    override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
      if (prompt === "slow startup") {
        this.starting = true;
        entered.resolve();
        await release.promise;
        this.starting = false;
      }
      return super.startTurn(prompt);
    }
    override async interrupt(): Promise<void> {
      if (this.starting) release.resolve();
      await super.interrupt();
    }
  }
  const session = new SlowStartSession({ provider: "codex", cwd: process.cwd() });
  const { manager, agentId, workdir } = await startAndSteerThroughManager(session, "interrupt");
  try {
    await startAgentRun(manager, agentId, "slow startup", logger, { replaceRunning: true });
    await entered.promise;
    const replacement = startAgentRun(manager, agentId, "queued replacement", logger, {
      replaceRunning: true,
    });
    void replacement.catch(() => undefined);
    const stop = manager.cancelAgentRun(agentId);
    await vi.waitFor(() => expect(session.interruptCount).toBe(3), { timeout: 1000 });
    await stop;
    await replacement;
    await manager.waitForAgentRunStart(agentId);
    expect(session.startPrompts.slice(-2)).toEqual(["slow startup", "queued replacement"]);
  } finally {
    release.resolve();
    await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("an interrupting send replaces a turn whose start never finishes", async () => {
  class StalledStartSession extends SteeringTestSession {
    override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
      if (prompt === "stalled start") {
        this.startPrompts.push(prompt);
        return new Promise(() => {});
      }
      return super.startTurn(prompt);
    }
  }
  const session = new StalledStartSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stalled-start-"));
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
    rescueTimeouts: { interruptSessionMs: 10 },
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    await startAgentRun(manager, agent.id, "stalled start", logger, { replaceRunning: true });
    await startAgentRun(manager, agent.id, "recovery", logger, {
      replaceRunning: true,
      activeTurnBehavior: "interrupt",
    });
    await manager.waitForAgentRunStart(agent.id);
    expect(session.startPrompts).toEqual(["stalled start", "recovery"]);
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("steers a tracked autonomous turn without creating a replacement run", async () => {
  const session = new SteeringTestSession({ provider: "claude", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-autonomous-steer-"));
  const client = new (class extends TestAgentClient {
    override async createSession() {
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { claude: client }, logger });
  registerLeadEvents(
    manager,
    new LeadEventDispatcher({
      home: workdir,
      onError: (error) => {
        throw error;
      },
    }),
  );
  let agentId: string | null = null;

  try {
    const agent = await manager.createAgent({ provider: "claude", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    session.pushEvent({ type: "turn_started", provider: "claude", turnId: "active-turn-0" });
    await vi.waitFor(() => expect(manager.getAgent(agent.id)?.activeTurnId).toBe("active-turn-0"));

    const result = await startAgentRun(manager, agent.id, "autonomous follow-up", logger, {
      activeTurnBehavior: "steer",
      runOptions: { clientMessageId: "autonomous-follow-up-client" },
    });

    expect(result).toEqual({ disposition: "steered" });
    expect(readLeadEvents(workdir).sessions[agent.id]?.turns.other).toBe(1);
    expect(readLeadEvents(workdir).sessions[agent.id]?.turns.worker_report).toBe(0);
    expect(session.steerCount).toBe(1);
    expect(session.interruptCount).toBe(0);
    expect(manager.getAgent(agent.id)?.activeTurnId).toBe("active-turn-0");
    expect(manager.getAgent(agent.id)?.activeForegroundTurnId).toBeNull();
    expect(await manager.getTimeline(agent.id)).toContainEqual(
      expect.objectContaining({
        type: "user_message",
        text: "autonomous follow-up",
        clientMessageId: "autonomous-follow-up-client",
      }),
    );
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("steers a run Pi started by itself instead of aborting it", async () => {
  const runtime = new FakePi();
  const manager = new AgentManager({
    clients: {
      pi: new PiRpcAgentClient({
        runtime,
        logger,
        runtimeSettings: { command: { mode: "replace", argv: [process.execPath] } },
      }),
    },
    logger,
  });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-pi-autonomous-steer-"));
  let agentId: string | null = null;

  try {
    const agent = await manager.createAgent({ provider: "pi", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const fakeSession = runtime.latestSession();
    // An extension message or a process exit notice starts a run without a Paseo prompt.
    fakeSession.emit({ type: "agent_start" });
    fakeSession.emit({ type: "turn_start" });
    await vi.waitFor(() =>
      expect(manager.getAgent(agent.id)?.activeTurnId).toEqual(expect.any(String)),
    );

    const result = await startAgentRun(manager, agent.id, "message from another agent", logger, {
      activeTurnBehavior: "steer",
      replaceRunning: true,
    });

    expect(result).toEqual({ disposition: "steered" });
    expect(fakeSession.steerCalls).toEqual([
      { message: "message from another agent", imageCount: 0 },
    ]);
    expect(fakeSession.controlRequests).toEqual([]);
    expect(fakeSession.prompts).toEqual([]);
  } finally {
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each([
  { behavior: "interrupt", options: {} },
  { behavior: "steer", options: { activeTurnBehavior: "steer" as const } },
])(
  "runs a Pi extension command sent mid-turn ($behavior) without aborting the turn",
  async ({ options }) => {
    const runtime = new FakePi();
    const manager = new AgentManager({
      clients: {
        pi: new PiRpcAgentClient({
          runtime,
          logger,
          runtimeSettings: { command: { mode: "replace", argv: [process.execPath] } },
        }),
      },
      logger,
    });
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-pi-extension-command-"));
    let agentId: string | null = null;

    try {
      const agent = await manager.createAgent({ provider: "pi", cwd: workdir }, undefined, {
        workspaceId: undefined,
      });
      agentId = agent.id;
      const fakeSession = runtime.latestSession();
      fakeSession.commands = [{ name: "keepwarm", description: "Keep warm", source: "extension" }];
      await startAgentRun(manager, agent.id, "long task", logger);
      await vi.waitFor(() =>
        expect(fakeSession.prompts).toEqual([{ message: "long task", imageCount: 0 }]),
      );
      const turnId = manager.getAgent(agent.id)?.activeTurnId;
      expect(turnId).toEqual(expect.any(String));

      const result = await startAgentRun(manager, agent.id, "/keepwarm on", logger, {
        ...options,
        replaceRunning: true,
        runOptions: { clientMessageId: "keepwarm-client" },
      });

      expect(result).toEqual({ disposition: "out_of_band" });
      await vi.waitFor(() =>
        expect(fakeSession.prompts).toEqual([
          { message: "long task", imageCount: 0 },
          { message: "/keepwarm on", imageCount: 0 },
        ]),
      );
      expect(fakeSession.controlRequests).toEqual([]);
      expect(fakeSession.steerCalls).toEqual([]);
      expect(manager.getAgent(agent.id)?.activeTurnId).toBe(turnId);
      expect(await manager.getTimeline(agent.id)).toContainEqual(
        expect.objectContaining({
          type: "user_message",
          text: "/keepwarm on",
          clientMessageId: "keepwarm-client",
        }),
      );
    } finally {
      if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("isolated rewind falls back from steering to the normal replacement path", async () => {
  const session = new SteeringTestSession({ provider: "claude", cwd: process.cwd() });
  session.steerResult = "unavailable";
  const { manager, agentId, workdir } = await startAndSteerThroughManager(session);
  try {
    await startAgentRun(manager, agentId, "/rewind submitted-message-id", logger, {
      replaceRunning: true,
      activeTurnBehavior: "steer",
      runOptions: { clientMessageId: "rewind-client" },
    });
    await manager.waitForAgentRunStart(agentId);
    expect(session.interruptCount).toBe(2);
    expect(session.startPrompts).toContain("/rewind submitted-message-id");
    expect(await manager.getTimeline(agentId)).toContainEqual(
      expect.objectContaining({ type: "user_message", clientMessageId: "rewind-client" }),
    );
  } finally {
    await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("missing steer operation interrupts once and starts one replacement turn", async () => {
  const session = new UnsupportedSteeringSession({ provider: "codex", cwd: process.cwd() });
  const { manager, agentId, workdir } = await startAndSteerThroughManager(session);
  try {
    await manager.waitForAgentRunStart(agentId);
    expect(session.interruptCount).toBe(1);
    expect(session.startCount).toBe(2);
    expect(await manager.getTimeline(agentId)).toContainEqual(
      expect.objectContaining({ type: "user_message", clientMessageId: "replacement-client" }),
    );
  } finally {
    await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("ambiguous steer failure leaves the active turn untouched", async () => {
  const session = new SteeringTestSession({ provider: "codex", cwd: process.cwd() });
  session.steerResult = new Error("connection lost after delivery");
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-ambiguous-"));
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const run = manager.streamAgent(agent.id, "initial");
    void (async () => {
      for await (const _event of run) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);
    await expect(
      startAgentRun(manager, agent.id, "must not resend", logger, {
        replaceRunning: true,
        activeTurnBehavior: "steer",
        runOptions: { clientMessageId: "ambiguous-client" },
      }),
    ).rejects.toThrow("connection lost after delivery");
    expect(session.interruptCount).toBe(0);
    expect(session.startCount).toBe(1);
    expect(await manager.getTimeline(agent.id)).not.toContainEqual(
      expect.objectContaining({ clientMessageId: "ambiguous-client" }),
    );
  } finally {
    if (agentId) await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("steering records concurrent early echoes as canonical submitted prompts", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-steer-"));
  const session = new SteeringTestSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  let agentId: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = agent.id;
    const stream = manager.streamAgent(agent.id, "start");
    void (async () => {
      for await (const _event of stream) {
      }
    })();
    await manager.waitForAgentRunStart(agent.id);
    await Promise.all([
      manager.steerAgentRun(agent.id, "one", { clientMessageId: "client-one" }),
      manager.steerAgentRun(agent.id, "two", { clientMessageId: "client-two" }),
    ]);
    const rows = (await manager.getTimeline(agent.id)).filter(
      (item) => item.type === "user_message",
    );
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ messageId: "client-one", clientMessageId: "client-one" }),
        expect.objectContaining({ messageId: "client-two", clientMessageId: "client-two" }),
      ]),
    );
    expect(rows.filter((item) => item.clientMessageId === "client-one")).toHaveLength(1);
    expect(rows.filter((item) => item.clientMessageId === "client-two")).toHaveLength(1);
  } finally {
    if (agentId) await manager.closeAgent(agentId);
    rmSync(workdir, { recursive: true, force: true });
  }
});

class McpCapableTestAgentClient extends TestAgentClient {
  override readonly capabilities = {
    ...TEST_CAPABILITIES,
    supportsMcpServers: true,
  };

  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    this.createdConfigs.push(config);
    return new McpCapableTestAgentSession(config);
  }

  override async resumeSession(
    _handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
  ): Promise<AgentSession> {
    this.resumeOverrides.push(config);
    return new McpCapableTestAgentSession({
      ...config,
      provider: this.provider,
      cwd: config?.cwd ?? process.cwd(),
    });
  }
}

class ControlledInterruptSession extends TestAgentSession {
  interruptCalled = false;

  constructor(
    config: AgentSessionConfig,
    readonly turnId: string,
    private readonly interruptBehavior: (session: ControlledInterruptSession) => Promise<void>,
  ) {
    super(config);
  }

  override async startTurn(): Promise<{ turnId: string }> {
    setTimeout(() => {
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId: this.turnId });
    }, 0);
    return { turnId: this.turnId };
  }

  override async interrupt(): Promise<void> {
    this.interruptCalled = true;
    await this.interruptBehavior(this);
  }
}

interface ControlledInterruptFixture {
  agentId: string;
  manager: AgentManager;
  session: ControlledInterruptSession;
  storage: AgentStorage;
  startForegroundRun(): Promise<void>;
  cleanup(): Promise<void>;
}

async function createControlledInterruptFixture(options: {
  name: string;
  agentId: string;
  turnId: string;
  interrupt: (session: ControlledInterruptSession) => Promise<void>;
  archiveLedgerDirectory?: string;
}): Promise<ControlledInterruptFixture> {
  const workdir = mkdtempSync(join(tmpdir(), `agent-manager-${options.name}-`));
  const session = new ControlledInterruptSession(
    { provider: "codex", cwd: workdir },
    options.turnId,
    options.interrupt,
  );
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: options.archiveLedgerDirectory,
    rescueTimeouts: { interruptSessionMs: 10 },
    idFactory: () => options.agentId,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  return {
    agentId: agent.id,
    manager,
    session,
    storage,
    async startForegroundRun() {
      const run = manager.streamAgent(agent.id, "exercise cancellation");
      void (async () => {
        for await (const _event of run) {
          // Keep the foreground stream subscribed until the controlled turn settles.
        }
      })();
      await manager.waitForAgentRunStart(agent.id);
    },
    async cleanup() {
      await manager.closeAgent(agent.id);
      rmSync(workdir, { recursive: true, force: true });
    },
  };
}

test("a recorded submitted prompt persists and publishes its time while the turn runs", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-submitted-prompt-time-"));
  const session = new ControlledInterruptSession(
    { provider: "codex", cwd: workdir },
    "turn-submitted-prompt-time",
    async () => undefined,
  );
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const states: ManagedAgent[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state") states.push(event.agent);
    },
    { replayState: false },
  );
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    const run = manager.streamAgent(agent.id, "keep working", {
      clientMessageId: "submitted-prompt",
    });
    void drainAsyncGenerator(run).catch(() => undefined);
    await manager.waitForAgentRunStart(agent.id);
    await manager.flush();

    const live = manager.getAgent(agent.id);
    expect(live?.lifecycle).toBe("running");
    const recordedAt = live?.lastUserMessageAt;
    expect(recordedAt).toBeInstanceOf(Date);
    expect((await storage.get(agent.id))?.lastUserMessageAt).toBe(recordedAt?.toISOString());
    expect(states.at(-1)?.lastUserMessageAt).toEqual(recordedAt);
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

class HeldRuntimeInfoSession extends TestAgentSession {
  private readonly runtimeInfoRequested = deferred<void>();
  private readonly runtimeInfoAllowed = deferred<void>();

  override async getRuntimeInfo() {
    this.runtimeInfoRequested.resolve();
    await this.runtimeInfoAllowed.promise;
    return await super.getRuntimeInfo();
  }

  waitForRuntimeInfo(): Promise<void> {
    return this.runtimeInfoRequested.promise;
  }

  finishRuntimeInfo(): void {
    this.runtimeInfoAllowed.resolve();
  }
}

class HeldRuntimeInfoClient extends TestAgentClient {
  private readonly sessionCreated = deferred<HeldRuntimeInfoSession>();
  private session: HeldRuntimeInfoSession | null = null;

  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    this.session = new HeldRuntimeInfoSession(config);
    this.sessionCreated.resolve(this.session);
    return this.session;
  }

  async waitForRuntimeInfo(): Promise<void> {
    const session = await this.sessionCreated.promise;
    await session.waitForRuntimeInfo();
  }

  finishRuntimeInfo(): void {
    this.requireSession().finishRuntimeInfo();
  }

  private requireSession(): HeldRuntimeInfoSession {
    if (!this.session) {
      throw new Error("Expected a created session");
    }
    return this.session;
  }
}

class StreamingAssistantSession implements AgentSession {
  readonly provider = "codex" as const;
  readonly capabilities = TEST_CAPABILITIES;
  readonly id = randomUUID();
  private subscribers = new Set<(event: AgentStreamEvent) => void>();
  private turnIdCounter = 0;

  constructor(private readonly config: AgentSessionConfig) {}

  async run(): Promise<AgentRunResult> {
    return {
      sessionId: this.id,
      finalText: "",
      timeline: [],
    };
  }

  async startTurn(): Promise<{ turnId: string }> {
    const turnId = `turn-${++this.turnIdCounter}`;
    setTimeout(() => {
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      this.pushEvent({
        type: "timeline",
        provider: this.provider,
        turnId,
        item: { type: "assistant_message", text: "final " },
      });
      this.pushEvent({
        type: "timeline",
        provider: this.provider,
        turnId,
        item: { type: "assistant_message", text: "reply" },
      });
      this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
    }, 0);
    return { turnId };
  }

  subscribe(callback: (event: AgentStreamEvent) => void): () => void {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  private pushEvent(event: AgentStreamEvent): void {
    for (const callback of this.subscribers) {
      callback(event);
    }
  }

  async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

  async getRuntimeInfo() {
    return {
      provider: this.provider,
      sessionId: this.id,
      model: this.config.model ?? null,
      modeId: this.config.modeId ?? null,
    };
  }

  async getAvailableModes() {
    return [];
  }

  async getCurrentMode() {
    return null;
  }

  async setMode(): Promise<void> {}

  getPendingPermissions() {
    return [];
  }

  async respondToPermission(): Promise<void> {}

  describePersistence() {
    return {
      provider: this.provider,
      sessionId: this.id,
    };
  }

  async interrupt(): Promise<void> {}

  async close(): Promise<void> {}
}

class StreamingAssistantClient implements AgentClient {
  readonly provider = "codex" as const;
  readonly capabilities = TEST_CAPABILITIES;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    return new StreamingAssistantSession(config);
  }

  async resumeSession(
    _handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
  ): Promise<AgentSession> {
    return new StreamingAssistantSession({
      provider: "codex",
      cwd: config?.cwd ?? process.cwd(),
    });
  }
}

interface FakeCodexEmitterArgs {
  turnItems?: AgentTimelineItem[];
  historyItems?: AgentTimelineItem[];
  /** Metrics the provider attaches to the turn it completes. */
  turnMetrics?: AgentMetric[];
  /** A raw replay, for history that is more than timeline items. */
  history?: AgentStreamEvent[];
}

function fakeCodexEmitting(args: FakeCodexEmitterArgs): AgentClient {
  const turnItems = args.turnItems ?? [];
  const historyItems = args.historyItems ?? [];

  class FakeCodexSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "turn-fake-codex";
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        for (const item of turnItems) {
          this.pushEvent({ type: "timeline", provider: this.provider, item, turnId });
        }
        this.pushEvent({
          type: "turn_completed",
          provider: this.provider,
          turnId,
          ...(args.turnMetrics ? { metrics: args.turnMetrics } : {}),
        });
      }, 0);
      return { turnId };
    }

    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield* args.history ?? [];
      for (const item of historyItems) {
        yield { type: "timeline", provider: this.provider, item };
      }
    }
  }

  return {
    provider: "codex",
    capabilities: TEST_CAPABILITIES,
    async isAvailable() {
      return true;
    },
    async createSession(config: AgentSessionConfig) {
      return new FakeCodexSession(config);
    },
    async resumeSession(_handle: AgentPersistenceHandle, config?: Partial<AgentSessionConfig>) {
      return new FakeCodexSession({ provider: "codex", cwd: config?.cwd ?? tmpdir() });
    },
  };
}

<<<<<<< HEAD
// Native receipt-backed cases are paired by the Win32 fail-closed receipt tests in message-receipts/index.test.ts.
const nativeHostTest = test.runIf(process.platform !== "win32");
=======
/** Resumes a codex agent whose history Paseo does not hold, so it imports the provider's. */
function runtimeIsCollectable(manager: AgentManager, agentId: string): boolean {
  const candidate = manager
    .getRuntimeCleanupCandidates()
    .find((runtime) => runtime.agentId === agentId);
  if (!candidate) throw new Error(`No runtime for agent '${agentId}'`);
  return candidate.isEligible();
}

function resumeWithProviderHistory(manager: AgentManager, cwd: string) {
  return manager.resumeAgentFromPersistence(
    { provider: "codex", sessionId: "provider-history" },
    { cwd },
  );
}

>>>>>>> refs/remotes/upstream/tags/v0.22.4
const logger = createTestLogger();

test("does not register a session that finishes starting after shutdown begins", async () => {
  const client = new HeldAgentCreationClient();
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000100",
  });

  const creation = manager.createAgent(
    {
      provider: "codex",
      cwd: process.cwd(),
    },
    undefined,
    { workspaceId: undefined },
  );
  await client.waitForCreationToStart();

  manager.prepareForShutdown();
  client.finishCreating();

  await expect(creation).rejects.toThrow("Agent manager is shutting down");
  expect({ agents: manager.listAgents(), sessionClosed: client.createdSessionClosed }).toEqual({
    agents: [],
    sessionClosed: true,
  });
});

test("flush waits for rejected session cleanup that starts after shutdown", async () => {
  const client = new HeldAgentCreationAndCloseClient();
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000098",
  });

  const creation = manager
    .createAgent(
      {
        provider: "codex",
        cwd: process.cwd(),
      },
      undefined,
      { workspaceId: undefined },
    )
    .catch((error: unknown) => error);
  await client.waitForCreationToStart();

  manager.prepareForShutdown();
  let flushResolved = false;
  const flushing = manager.flushForShutdown().then(() => {
    flushResolved = true;
    return undefined;
  });
  client.finishCreating();
  await client.waitForCloseToStart();

  try {
    expect(flushResolved).toBe(false);
  } finally {
    client.finishClosing();
  }

  expect(await creation).toBeInstanceOf(AgentManagerShuttingDownError);
  await flushing;
  expect(manager.listAgents()).toEqual([]);
});

test("does not persist an initializing session after shutdown closes it", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-shutdown-register-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldRuntimeInfoClient();
  const agentId = "00000000-0000-4000-8000-000000000099";
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    idFactory: () => agentId,
  });

  try {
    const creation = manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    );
    await client.waitForRuntimeInfo();

    manager.prepareForShutdown();
    const closing = manager.closeAgent(agentId);
    client.finishRuntimeInfo();

    await expect(creation).rejects.toBeInstanceOf(AgentManagerShuttingDownError);
    await closing;
    await storage.flush();
    expect({ agents: manager.listAgents(), record: await storage.get(agentId) }).toMatchObject({
      agents: [],
      record: { lastStatus: "closed" },
    });
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("reload leaves a closed durable snapshot when shutdown starts during the swap", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-shutdown-reload-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldReloadCloseClient();
  const agentId = "00000000-0000-4000-8000-000000000097";
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    idFactory: () => agentId,
  });

  try {
    await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    );
    const reload = manager.reloadAgentSession(agentId).catch((error: unknown) => error);
    await client.waitForCloseToStart();

    manager.prepareForShutdown();
    const closing = Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    client.finishClosing();

    await closing;
    expect(await reload).toBeInstanceOf(AgentManagerShuttingDownError);
    await manager.flush();
    await storage.flush();
    expect({
      agents: manager.listAgents(),
      record: await storage.get(agentId),
      replacementSessionClosed: client.replacementSessionClosed,
    }).toMatchObject({
      agents: [],
      record: { lastStatus: "closed" },
      replacementSessionClosed: false,
    });
  } finally {
    client.finishClosing();
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("reload does not create a replacement when the closed snapshot cannot be persisted", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-persist-failure-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new HeldReloadCloseClient();
  const agentId = "00000000-0000-4000-8000-000000000096";
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    idFactory: () => agentId,
  });

  try {
    await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    );
    await storage.flush();
    rmSync(storagePath, { recursive: true, force: true });
    writeFileSync(storagePath, "blocks the storage directory");

    const reload = manager.reloadAgentSession(agentId).catch((error: unknown) => error);
    await client.waitForCloseToStart();
    client.finishClosing();

    expect(await reload).toBeInstanceOf(Error);
    await manager.flushForShutdown();
    expect({
      agents: manager.listAgents(),
      originalSessionClosed: client.originalSessionClosed,
      replacementSessionClosed: client.replacementSessionClosed,
    }).toEqual({
      agents: [],
      originalSessionClosed: true,
      replacementSessionClosed: false,
    });
  } finally {
    client.finishClosing();
    await manager.flushForShutdown().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("normalizeConfig injects the provider default model while leaving mode omitted", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000101",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.config.model).toBe("gpt-5.4");
  expect(snapshot.config.modeId).toBeUndefined();
});

test("a provider that has not opted in keeps an omitted mode (claude-named fake without the opt-in)", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-claude-default-test-"));
  const manager = new AgentManager({
    clients: { claude: new TestAgentClient("claude") },
    logger,
  });

  const snapshot = await manager.createAgent({ provider: "claude", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  expect(snapshot.config.modeId).toBeUndefined();
});

test("a provider that has not opted in is never asked to synthesize an omitted mode", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-mode-default-test-"));
  class CapabilityAwareClient extends TestAgentClient {
    resolveDefaultModeCalls = 0;

    override async resolveDefaultModeId(input: ResolveAgentDefaultModeInput): Promise<string> {
      this.resolveDefaultModeCalls += 1;
      return input.env?.CLAUDE_CODE_USE_BEDROCK === "1" ? "default" : "auto";
    }
  }
  const client = new CapabilityAwareClient();
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
    env: { CLAUDE_CODE_USE_BEDROCK: "1" },
  });

  expect(snapshot.config.modeId).toBeUndefined();
  expect(client.resolveDefaultModeCalls).toBe(0);
});

// ---------------------------------------------------------------------------------------------------------
// X2 / H2-P2 cause 1: a session created WITHOUT a mode stores the provider's default mode, but only for a
// provider that opts in (persistsDefaultModeOnCreate), and never on reload, resume or a stored-record start.
// ---------------------------------------------------------------------------------------------------------
class DefaultModeClient extends TestAgentClient {
  persistsDefaultModeOnCreate = true;
  persistsDefaultThinkingOnCreate = true;
  resolveDefaultModeCalls = 0;
  constructor() {
    super("claude");
  }
  // The real Claude catalog: Opus 5.5 is the default model and defaults to "medium" thinking.
  override async fetchCatalog() {
    return { models: getClaudeManifestModels(), modes: [] };
  }
  override async resolveDefaultModeId(input: ResolveAgentDefaultModeInput): Promise<string> {
    this.resolveDefaultModeCalls += 1;
    // Mirrors claudeModeCatalog(): Auto only where the transport supports it.
    return input.env?.CLAUDE_CODE_USE_BEDROCK === "1" ? "default" : "auto";
  }
  // TestAgentSession reports provider "codex"; reload and resume look the client up by the SESSION's
  // provider, so this fixture's sessions must report "claude" to find their own client.
  override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
    return asClaudeSession(await super.createSession(config));
  }
  override async resumeSession(
    handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
    launchContext?: AgentLaunchContext,
  ): Promise<AgentSession> {
    return asClaudeSession(await super.resumeSession(handle, config, launchContext));
  }
}

function asClaudeSession(session: AgentSession): AgentSession {
  Object.defineProperty(session, "provider", { value: "claude" });
  return session;
}

function defaultModeFixture(prefix: string) {
  const workdir = mkdtempSync(join(tmpdir(), prefix));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new DefaultModeClient();
  const manager = new AgentManager({ clients: { claude: client }, registry: storage, logger });
  return { workdir, storage, client, manager };
}

test("X2: creating a session without a mode stores the provider's default mode", async () => {
  const f = defaultModeFixture("x2-create-default-");
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });

  expect(snapshot.config.modeId).toBe("auto");
  expect(f.client.createdConfigs[0]?.modeId).toBe("auto"); // the session was launched in it
  await f.manager.closeAgent(snapshot.id);
  expect((await f.storage.get(snapshot.id))?.config?.modeId).toBe("auto"); // and it is persisted
});

test("X2: the stored default follows the provider, not a fixed value", async () => {
  const f = defaultModeFixture("x2-create-bedrock-");
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
    env: { CLAUDE_CODE_USE_BEDROCK: "1" },
  });
  // Auto is unavailable on Bedrock, so the provider's own default is Always Ask -- stored explicitly.
  expect(snapshot.config.modeId).toBe("default");
});

test("X2: an explicit mode wins, including the explicit 'default' mode", async () => {
  const f = defaultModeFixture("x2-explicit-");
  const plan = await f.manager.createAgent(
    { provider: "claude", cwd: f.workdir, modeId: "plan" },
    undefined,
    { workspaceId: undefined },
  );
  const alwaysAsk = await f.manager.createAgent(
    { provider: "claude", cwd: f.workdir, modeId: "default" },
    undefined,
    { workspaceId: undefined },
  );

  expect(plan.config.modeId).toBe("plan");
  // "default" is a real Claude mode (Always Ask), never mistaken for "unset".
  expect(alwaysAsk.config.modeId).toBe("default");
  expect(f.client.resolveDefaultModeCalls).toBe(0);
});

test("X2: a record created without a mode keeps no mode on reload", async () => {
  const f = defaultModeFixture("x2-reload-");
  f.client.persistsDefaultModeOnCreate = false; // a record written before the fix
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });
  expect(snapshot.config.modeId).toBeUndefined();

  f.client.persistsDefaultModeOnCreate = true; // the daemon is upgraded
  const reloaded = await f.manager.reloadAgentSession(snapshot.id);

  expect(reloaded.config.modeId).toBeUndefined();
  expect(f.client.resolveDefaultModeCalls).toBe(0);
});

test("X2: a record created without a mode keeps no mode when resumed from storage", async () => {
  const f = defaultModeFixture("x2-resume-");
  f.client.persistsDefaultModeOnCreate = false;
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });
  await f.manager.closeAgent(snapshot.id);

  f.client.persistsDefaultModeOnCreate = true;
  const resumed = await ensureAgentLoaded(snapshot.id, {
    agentManager: f.manager,
    agentStorage: f.storage,
    logger,
  });

  expect(resumed.config.modeId).toBeUndefined();
  expect((await f.storage.get(snapshot.id))?.config?.modeId ?? undefined).toBeUndefined();
  expect(f.client.resolveDefaultModeCalls).toBe(0);
});

test("X2: starting a stored record that never ran keeps its missing mode", async () => {
  const f = defaultModeFixture("x2-stored-start-");
  f.client.persistsDefaultModeOnCreate = false;
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });
  await f.manager.closeAgent(snapshot.id);
  // No provider handle: agent-loading starts it through createAgent rather than resuming it.
  const stored = await f.storage.get(snapshot.id);
  await f.storage.upsert({ ...stored!, persistence: null });

  f.client.persistsDefaultModeOnCreate = true;
  const started = await ensureAgentLoaded(snapshot.id, {
    agentManager: f.manager,
    agentStorage: f.storage,
    logger,
  });

  expect(started.config.modeId).toBeUndefined();
  expect(f.client.resolveDefaultModeCalls).toBe(0);
});

// ---------------------------------------------------------------------------------------------------------
// X4: a session created WITHOUT a thinking option stores its model's default thinking option, on the same
// terms as X2: opted-in providers only, never on reload, resume or a stored-record start.
// ---------------------------------------------------------------------------------------------------------
test("X4: creating a session without a thinking option stores the model's default", async () => {
  const f = defaultModeFixture("x4-create-default-");
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });

  // FULCRA(default-model): a chat the owner makes keeps Opus 5.5.
  expect(snapshot.config.model).toBe("claude-opus-5-5");
  expect(snapshot.config.thinkingOptionId).toBe("medium");
  expect(f.client.createdConfigs[0]?.thinkingOptionId).toBe("medium"); // the session was launched with it
  await f.manager.closeAgent(snapshot.id);
  expect((await f.storage.get(snapshot.id))?.config?.thinkingOptionId).toBe("medium"); // and persisted
});

// FULCRA(default-model): a worker that a chat starts without a model gets Sonnet 5.5.
test.each([
  ["a CLI run by a chat", { "fulcra.reports-to": "lead-1" }],
  ["an MCP create by a chat", { "paseo.parent-agent-id": "lead-1" }],
  ["a Command Centre spawn", { "fulcra.parent-session": "lead-1" }],
])("a worker started by a chat (%s) without a model gets Sonnet 5.5", async (_name, labels) => {
  const f = defaultModeFixture("worker-default-");
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
    labels,
  });
  expect(snapshot.config.model).toBe("claude-sonnet-5-5");
});

test("a chat the owner makes, or a line to the owner, keeps the Opus default", async () => {
  for (const labels of [undefined, {}, { "fulcra.reports-to": "owner" }]) {
    const f = defaultModeFixture("owner-default-");
    const snapshot = await f.manager.createAgent(
      { provider: "claude", cwd: f.workdir },
      undefined,
      { workspaceId: undefined, ...(labels ? { labels } : {}) },
    );
    expect(snapshot.config.model).toBe("claude-opus-5-5");
  }
});

test("an explicit model always wins, for a worker too", async () => {
  const f = defaultModeFixture("explicit-model-");
  const snapshot = await f.manager.createAgent(
    { provider: "claude", cwd: f.workdir, model: "claude-opus-5-5" },
    undefined,
    { workspaceId: undefined, labels: { "fulcra.reports-to": "lead-1" } },
  );
  expect(snapshot.config.model).toBe("claude-opus-5-5");
});

test("X4: the stored default follows the chosen model", async () => {
  const f = defaultModeFixture("x4-model-");
  const snapshot = await f.manager.createAgent(
    { provider: "claude", cwd: f.workdir, model: "claude-opus-5" },
    undefined,
    { workspaceId: undefined },
  );
  expect(snapshot.config.thinkingOptionId).toBe("high");
});

test("X4: an explicit thinking option wins", async () => {
  const f = defaultModeFixture("x4-explicit-");
  const snapshot = await f.manager.createAgent(
    { provider: "claude", cwd: f.workdir, thinkingOptionId: "low" },
    undefined,
    { workspaceId: undefined },
  );
  expect(snapshot.config.thinkingOptionId).toBe("low");
});

test("X4: a model without thinking options keeps none", async () => {
  const f = defaultModeFixture("x4-no-thinking-");
  const snapshot = await f.manager.createAgent(
    { provider: "claude", cwd: f.workdir, model: "claude-haiku-4-5" },
    undefined,
    { workspaceId: undefined },
  );
  expect(snapshot.config.thinkingOptionId ?? null).toBeNull();
});

test("X4: a provider that has not opted in keeps no thinking option", async () => {
  const f = defaultModeFixture("x4-not-opted-in-");
  f.client.persistsDefaultThinkingOnCreate = false;
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });
  expect(snapshot.config.thinkingOptionId ?? null).toBeNull();
});

test("X4: a record created without a thinking option keeps none on reload", async () => {
  const f = defaultModeFixture("x4-reload-");
  f.client.persistsDefaultThinkingOnCreate = false; // a record written before the fix
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });

  f.client.persistsDefaultThinkingOnCreate = true; // the daemon is upgraded
  const reloaded = await f.manager.reloadAgentSession(snapshot.id);

  expect(reloaded.config.thinkingOptionId ?? null).toBeNull();
});

test("X4: a record created without a thinking option keeps none when resumed from storage", async () => {
  const f = defaultModeFixture("x4-resume-");
  f.client.persistsDefaultThinkingOnCreate = false;
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });
  await f.manager.closeAgent(snapshot.id);

  f.client.persistsDefaultThinkingOnCreate = true;
  const resumed = await ensureAgentLoaded(snapshot.id, {
    agentManager: f.manager,
    agentStorage: f.storage,
    logger,
  });

  expect(resumed.config.thinkingOptionId ?? null).toBeNull();
  expect((await f.storage.get(snapshot.id))?.config?.thinkingOptionId ?? null).toBeNull();
});

test("X4: starting a stored record that never ran keeps its missing thinking option", async () => {
  const f = defaultModeFixture("x4-stored-start-");
  f.client.persistsDefaultThinkingOnCreate = false;
  const snapshot = await f.manager.createAgent({ provider: "claude", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
  });
  await f.manager.closeAgent(snapshot.id);
  const stored = await f.storage.get(snapshot.id);
  await f.storage.upsert({ ...stored!, persistence: null });

  f.client.persistsDefaultThinkingOnCreate = true;
  const started = await ensureAgentLoaded(snapshot.id, {
    agentManager: f.manager,
    agentStorage: f.storage,
    logger,
  });

  expect(started.config.thinkingOptionId ?? null).toBeNull();
});

test("createAgent forwards request env into the spawned provider process", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-env-test-"));
  const client = new EnvProbeAgentClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    logger,
    idFactory: () => "00000000-0000-4000-8000-00000000e001",
  });

  try {
    await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      {
        env: {
          CHUNK14_PROBE: "expected",
        },
        workspaceId: undefined,
      },
    );

    await expect(client.probe).resolves.toEqual({
      probe: "expected",
      agentId: "00000000-0000-4000-8000-00000000e001",
    });
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("normalizeConfig strips legacy 'default' model id", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000102",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      model: "default",
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.config.model).toBe("gpt-5.4");
  expect(snapshot.config.modeId).toBeUndefined();
});

test("listDraftCommands returns no commands without guessing a missing model", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-draft-commands-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  class DraftCommandClient extends TestAgentClient {
    fetchCatalogCalls = 0;
    createSessionCalls = 0;
    availabilityCalls = 0;

    override async isAvailable(): Promise<boolean> {
      this.availabilityCalls += 1;
      return true;
    }

    override async fetchCatalog() {
      this.fetchCatalogCalls += 1;
      return await super.fetchCatalog();
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      return await super.createSession(config);
    }
  }
  const client = new DraftCommandClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });

  await expect(manager.listDraftCommands({ provider: "codex", cwd: workdir })).resolves.toEqual([]);

  expect(client.fetchCatalogCalls).toBe(0);
  expect(client.createSessionCalls).toBe(0);
  expect(client.availabilityCalls).toBe(0);
});

test("listDraftCommands uses explicit model config without default model fetching", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-draft-commands-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const draftCommand: AgentSlashCommand = {
    name: "review",
    description: "Review changes",
    argumentHint: "",
    kind: "command",
  };
  class DraftCommandSession extends TestAgentSession {
    override async listCommands(): Promise<AgentSlashCommand[]> {
      return [draftCommand];
    }
  }
  class DraftCommandClient extends TestAgentClient {
    fetchCatalogCalls = 0;
    createSessionCalls = 0;
    readonly commandConfigs: AgentSessionConfig[] = [];

    override async fetchCatalog() {
      this.fetchCatalogCalls += 1;
      return await super.fetchCatalog();
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      this.commandConfigs.push(config);
      return new DraftCommandSession(config);
    }
  }
  const client = new DraftCommandClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });

  const commands = await manager.listDraftCommands({
    provider: "codex",
    cwd: workdir,
    model: "gpt-5.4",
  });

  expect(commands).toEqual([draftCommand]);
  expect(client.fetchCatalogCalls).toBe(0);
  expect(client.createSessionCalls).toBe(1);
  expect(client.commandConfigs).toEqual([
    {
      provider: "codex",
      cwd: workdir,
      model: "gpt-5.4",
    },
  ]);
});

test("listDraftControls does not start a fallback session without a model", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-draft-features-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  class DraftFeatureClient extends TestAgentClient {
    fetchCatalogCalls = 0;
    createSessionCalls = 0;
    availabilityCalls = 0;

    override async isAvailable(): Promise<boolean> {
      this.availabilityCalls += 1;
      return true;
    }

    override async fetchCatalog() {
      this.fetchCatalogCalls += 1;
      return await super.fetchCatalog();
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      return await super.createSession(config);
    }
  }
  const client = new DraftFeatureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });

  await expect(manager.listDraftControls({ provider: "codex", cwd: workdir })).resolves.toEqual({
    controls: [],
    options: {},
  });

  expect(client.fetchCatalogCalls).toBe(0);
  expect(client.createSessionCalls).toBe(0);
  expect(client.availabilityCalls).toBe(0);
});

test("listDraftControls uses client feature listing without a model", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-draft-features-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const draftControl = createControl({ key: "auto_accept", label: "Auto Accept" });
  class DraftFeatureClient extends TestAgentClient {
    fetchCatalogCalls = 0;
    createSessionCalls = 0;
    availabilityCalls = 0;
    readonly featureConfigs: AgentSessionConfig[] = [];

    override async isAvailable(): Promise<boolean> {
      this.availabilityCalls += 1;
      return true;
    }

    override async fetchCatalog() {
      this.fetchCatalogCalls += 1;
      return await super.fetchCatalog();
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      return await super.createSession(config);
    }

    async listControls(config: AgentSessionConfig): Promise<AgentDraftControls> {
      this.featureConfigs.push(config);
      return { controls: [draftControl], options: config.providerOptions ?? {} };
    }
  }
  const client = new DraftFeatureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });

  await expect(
    manager.listDraftControls({
      provider: "codex",
      cwd: workdir,
      providerOptions: { auto_accept: true },
    }),
  ).resolves.toEqual({ controls: [draftControl], options: { auto_accept: true } });

  expect(client.fetchCatalogCalls).toBe(0);
  expect(client.createSessionCalls).toBe(0);
  expect(client.availabilityCalls).toBe(1);
  expect(client.featureConfigs).toEqual([
    {
      provider: "codex",
      cwd: workdir,
      providerOptions: { auto_accept: true },
    },
  ]);

  // Options without a control come back too.
  await expect(
    manager.listDraftControls({
      provider: "codex",
      cwd: workdir,
      providerOptions: { auto_accept: true, sandbox_mode: "workspace-write" },
    }),
  ).resolves.toEqual({
    controls: [draftControl],
    options: { auto_accept: true, sandbox_mode: "workspace-write" },
  });
});

test("listDraftControls uses explicit model config without default model fetching", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-draft-features-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const draftControl = createControl({ key: "web_search", label: "Fast mode" });
  class DraftFeatureClient extends TestAgentClient {
    fetchCatalogCalls = 0;
    createSessionCalls = 0;
    readonly featureConfigs: AgentSessionConfig[] = [];

    override async fetchCatalog() {
      this.fetchCatalogCalls += 1;
      return await super.fetchCatalog();
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      return await super.createSession(config);
    }

    async listControls(config: AgentSessionConfig): Promise<AgentDraftControls> {
      this.featureConfigs.push(config);
      return { controls: [draftControl], options: config.providerOptions ?? {} };
    }
  }
  const client = new DraftFeatureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });

  const draft = await manager.listDraftControls({
    provider: "codex",
    cwd: workdir,
    model: "gpt-5.4",
  });

  expect(draft).toEqual({ controls: [draftControl], options: {} });
  expect(client.fetchCatalogCalls).toBe(0);
  expect(client.createSessionCalls).toBe(0);
  expect(client.featureConfigs).toEqual([
    {
      provider: "codex",
      cwd: workdir,
      model: "gpt-5.4",
    },
  ]);
});

test("listDraftControls reports the Fast selection a fresh Cursor draft opens with", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-draft-cursor-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const fakeAgentPath = fileURLToPath(
    new URL("./providers/test-utils/fake-acp-agent.mjs", import.meta.url),
  );
  const scenario = {
    options: [
      {
        id: "fast",
        name: "Fast",
        type: "select",
        currentValue: "true",
        options: [
          { value: "false", name: "Off" },
          { value: "true", name: "Fast" },
        ],
      },
    ],
  };
  // The registry maps "cursor" onto the generic ACP provider id; this manager has no registry.
  const client = new CursorACPAgentClient({
    logger,
    command: [process.execPath, fakeAgentPath, JSON.stringify(scenario)],
  });
  const manager = new AgentManager({ clients: { acp: client }, registry: storage, logger });
  const controls = [
    expect.objectContaining({ type: "toggle", key: "auto_accept" }),
    expect.objectContaining({
      type: "select",
      key: "fast",
      choices: [
        { value: "false", label: "Off" },
        { value: "true", label: "Fast" },
      ],
    }),
  ];

  // Nobody set Fast, so the draft shows the value the agent opens with.
  await expect(manager.listDraftControls({ provider: "acp", cwd: workdir })).resolves.toEqual({
    controls,
    options: { fast: "true" },
  });

  // A set value stands over the probe's reading.
  await expect(
    manager.listDraftControls({
      provider: "acp",
      cwd: workdir,
      providerOptions: { fast: "false" },
    }),
  ).resolves.toEqual({ controls, options: { fast: "false" } });
});

test("createAgent injects daemon append system prompt at runtime only", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new TestAgentClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    appendSystemPrompt: "  Daemon instructions.  ",
    idFactory: () => "00000000-0000-4000-8000-000000000103",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      systemPrompt: "Agent instructions.",
    },
    undefined,
    { workspaceId: undefined },
  );
  const record = await storage.get(snapshot.id);

  expect(client.createdConfigs[0]?.systemPrompt).toBe("Agent instructions.");
  expect(client.createdConfigs[0]?.daemonAppendSystemPrompt).toBe("Daemon instructions.");
  expect(snapshot.config).not.toHaveProperty("daemonAppendSystemPrompt");
  expect(record?.config?.systemPrompt).toBe("Agent instructions.");
  expect(record?.config).not.toHaveProperty("daemonAppendSystemPrompt");
});

test("daemon append system prompt is injected into Pi configs", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new TestAgentClient();
  const manager = new AgentManager({
    clients: {
      pi: client as unknown as AgentClient,
    },
    providerDefinitions: {
      pi: { enabled: true },
    },
    registry: storage,
    logger,
    appendSystemPrompt: "Daemon instructions.",
    idFactory: () => "00000000-0000-4000-8000-000000000104",
  });

  await manager.createAgent(
    {
      provider: "pi",
      cwd: workdir,
      systemPrompt: "Agent instructions.",
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(client.createdConfigs[0]?.daemonAppendSystemPrompt).toBe("Daemon instructions.");
});

test("setAgentMode persists the selected mode across session reload", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class ModeAwareSession implements AgentSession {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    readonly id = randomUUID();
    private currentMode: string | null;

    constructor(private readonly config: AgentSessionConfig) {
      this.currentMode = config.modeId ?? null;
    }

    async run(): Promise<AgentRunResult> {
      return { sessionId: this.id, finalText: "", timeline: [] };
    }

    async startTurn(): Promise<{ turnId: string }> {
      return { turnId: "turn-1" };
    }

    subscribe(): () => void {
      return () => {};
    }

    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

    async getRuntimeInfo() {
      return {
        provider: this.provider,
        sessionId: this.id,
        model: this.config.model ?? null,
        modeId: this.currentMode,
      };
    }

    async getAvailableModes() {
      return [];
    }

    async getCurrentMode() {
      return this.currentMode;
    }

    async setMode(modeId: string): Promise<void> {
      this.currentMode = modeId;
    }

    getPendingPermissions() {
      return [];
    }

    async respondToPermission(): Promise<void> {}

    describePersistence() {
      return {
        provider: this.provider,
        sessionId: this.id,
        metadata: { modeId: this.currentMode ?? undefined },
      };
    }

    async interrupt(): Promise<void> {}
    async close(): Promise<void> {}
  }

  class ModeAwareClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ModeAwareSession(config);
    }

    async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new ModeAwareSession({
        provider: "codex",
        cwd: config?.cwd ?? workdir,
        modeId: config?.modeId,
        model: config?.model,
      });
    }

    async fetchCatalog() {
      return {
        models: [{ provider: "codex", id: "gpt-5.4", label: "GPT-5.4", isDefault: true }],
        modes: [],
      };
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ModeAwareClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000301",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      modeId: "auto",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.setAgentMode(snapshot.id, "full-access");

  const beforeReload = manager.getAgent(snapshot.id);
  expect(beforeReload?.config.modeId).toBe("full-access");
  expect(beforeReload?.currentModeId).toBe("full-access");
  expect(beforeReload?.runtimeInfo?.modeId).toBe("full-access");
  expect(beforeReload?.persistence?.metadata?.modeId).toBe("full-access");

  await manager.flush();
  const stored = await storage.get(snapshot.id);
  expect(stored?.persistence?.metadata?.modeId).toBe("full-access");

  const reloaded = await manager.reloadAgentSession(snapshot.id);
  expect(reloaded.config.modeId).toBe("full-access");
  expect(reloaded.currentModeId).toBe("full-access");
});

test.each([false, true])(
  "reload closes a phantom pending start when interrupt has no transport (close fails first: %s)",
  async (closeFailsFirst) => {
    const workdir = mkdtempSync(join(tmpdir(), "reload-pending-start-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    let closed = 0;
    let failClose = closeFailsFirst;
    class PhantomSession extends TestAgentSession {
      override async interrupt(): Promise<void> {
        throw new Error("transport unavailable");
      }
      override async close(): Promise<void> {
        closed++;
        if (failClose) throw new Error("close unavailable");
      }
    }
    class PhantomClient extends TestAgentClient {
      override async createSession(config: AgentSessionConfig) {
        return new PhantomSession(config);
      }
      override async resumeSession(
        handle: AgentPersistenceHandle,
        config?: Partial<AgentSessionConfig>,
      ) {
        const session = new TestAgentSession({ provider: "codex", cwd: workdir, ...config });
        session.describePersistence = () => handle;
        return session;
      }
    }
    const manager = new AgentManager({
      clients: { codex: new PhantomClient() },
      registry: storage,
      logger,
      rescueTimeouts: { interruptSessionMs: 1 },
    });
    try {
      const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
      const old = manager.streamAgent(agent.id, "pending start");
      expect(manager.hasInFlightRun(agent.id)).toBe(true);
      if (closeFailsFirst) {
        await expect(manager.reloadAgentSession(agent.id)).rejects.toThrow("close unavailable");
        expect(manager.getAgent(agent.id)?.instanceId).toBe(agent.instanceId);
        expect(manager.hasInFlightRun(agent.id)).toBe(true);
        failClose = false;
      }
      const replacement = await manager.reloadAgentSession(agent.id);
      expect(closed).toBe(closeFailsFirst ? 2 : 1);
      expect(replacement.lifecycle).toBe("idle");
      expect(replacement.persistence?.sessionId).toBe(agent.persistence?.sessionId);
      expect(manager.hasInFlightRun(agent.id)).toBe(false);
      await expect(old.next()).rejects.toThrow("pending turn changed");
      expect(manager.hasInFlightRun(agent.id)).toBe(false);
    } finally {
      for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

async function quietMcpFixture(
  managerOptions: Pick<
    AgentManagerOptions,
    "mcpRefreshAdmission" | "pluginLifecycle" | "trustedPlugins" | "reportRegistryFile"
  > & { creationLabels?: Record<string, string> } = {},
) {
  const { creationLabels, ...fixtureOptions } = managerOptions;
  const workdir = mkdtempSync(join(tmpdir(), "agent-quiet-mcp-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const timeline = new FileAgentTimelineStore(join(workdir, "timeline"));
  class QuietSession extends TestAgentSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsSessionPersistence: true,
    };
    closeCount = 0;
    historyCount = 0;
    startCount = 0;
    closeGate = Promise.resolve();
    closeStarted = deferred<void>();
    failClose = false;
    override async close() {
      this.closeCount++;
      this.closeStarted.resolve();
      await this.closeGate;
      if (this.failClose) throw new Error("secret close diagnostic");
    }
    override async startTurn() {
      this.startCount++;
      return super.startTurn();
    }
    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      this.historyCount++;
      yield {
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "original provider history" },
      };
    }
  }
  class QuietClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsSessionPersistence: true,
    };
    sessions: QuietSession[] = [];
    launchContexts: Array<AgentLaunchContext | undefined> = [];
    failResume = false;
    wrongIdentity = false;
    failReplacementClose = false;
    override async createSession(config: AgentSessionConfig, launchContext?: AgentLaunchContext) {
      this.launchContexts.push(launchContext);
      this.createdConfigs.push(config);
      const session = new QuietSession(config);
      this.sessions.push(session);
      return session;
    }
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ) {
      // The old writer was closed before any resume (a close recovery closes it a second time).
      expect(this.sessions[0].closeCount).toBeGreaterThan(0);
      this.resumeOverrides.push(config);
      if (this.failResume) throw new Error("secret resume diagnostic");
      const session = await this.createSession(
        { provider: "codex", cwd: workdir, ...config },
        launchContext,
      );
      session.describePersistence = () => ({
        ...handle,
        sessionId: this.wrongIdentity ? "wrong-native-id" : handle.sessionId,
      });
      session.failClose = this.failReplacementClose;
      return session;
    }
  }
  const client = new QuietClient();
  const manager = new AgentManager({
    ...fixtureOptions,
    clients: { codex: client },
    registry: storage,
    logger,
    durableTimelineStore: timeline,
    providerDefinitions: {
      codex: {
        enabled: true,
        validateOptions: (options) => options,
        applyToolPolicy: (config) => config,
      },
    },
  });
  const created = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      model: "gpt-5.4",
      systemPrompt: "Keep this system prompt",
      providerOptions: { custom: "preserved" },
      toolPolicy: { preapproved: [{ kind: "mcp", server: "memory", tool: "read" }] },
      mcpServers: {
        memory: { type: "stdio", command: "memory-v1" },
        other: { type: "http", url: "http://localhost:1234/other" },
      },
    },
    undefined,
    {
      workspaceId: "workspace-preserved",
      labels: { keep: "yes", ...creationLabels },
      owner: { kind: "daemon", daemonId: "test-daemon", executionId: "test-execution" },
    },
  );
  await manager.hydrateTimelineFromProvider(created.id);
  await manager.appendTimelineItem(created.id, {
    type: "user_message",
    text: "original user message",
  });
  const state = await manager.getAgentMcpRefreshState(created.id);
  const input = {
    agentId: created.id,
    expected: {
      provider: state!.provider,
      sessionId: state!.sessionId!,
      configRevision: state!.configRevision,
    },
    changes: { memory: { type: "stdio" as const, command: "memory-v2", args: ["--portable"] } },
  };
  return {
    manager,
    client,
    created,
    storage,
    input,
    timeline,
    cleanup: async () => {
      await manager.closeAgent(created.id);
      await storage.flush();
      rmSync(workdir, { recursive: true, force: true });
    },
  };
}

test("context rotation proceeds for a session with no report registration", async () => {
  const registryDir = mkdtempSync(join(tmpdir(), "rotation-registry-"));
  const f = await quietMcpFixture({
    mcpRefreshAdmission: () => ({
      revision: "delegated",
      allowed: true,
      contextRotationAllowed: true,
    }),
    reportRegistryFile: join(registryDir, "reports.json"),
  });
  try {
    const result = await f.manager.rotateAgentContext(
      { agentId: f.created.id, rotationId: randomUUID(), expected: f.input.expected },
      () => {},
    );
    expect(result.outcome).toBe("rotated");
  } finally {
    await f.cleanup();
    rmSync(registryDir, { recursive: true, force: true });
  }
});

test("controller context rotation keeps conversation/config/ownership/history and creates a fresh native context", async () => {
  const f = await quietMcpFixture({
    mcpRefreshAdmission: () => ({
      revision: "delegated",
      allowed: true,
      contextRotationAllowed: true,
    }),
  });
  try {
    f.created.config.providerOptions = { custom: "preserved", model_context_window: 872000 };
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    f.input.expected.configRevision = state!.configRevision;
    const before = f.manager.fetchTimeline(f.created.id, { limit: 100 });
    const rotationId = randomUUID();
    const result = await f.manager.rotateAgentContext(
      { agentId: f.created.id, rotationId, expected: f.input.expected },
      () => {},
    );
    expect(result).toMatchObject({
      outcome: "rotated",
      rotationId,
      previousSessionId: f.input.expected.sessionId,
    });
    expect(result.sessionId).not.toBe(result.previousSessionId);
    expect(f.client.sessions[0].closeCount).toBe(1);
    expect(f.client.sessions[1].startCount).toBe(0);
    expect(f.client.sessions[1].historyCount).toBe(0);
    expect(f.client.resumeOverrides).toHaveLength(0);
    const after = f.manager.fetchTimeline(f.created.id, { limit: 100 });
    expect(after.rows).toEqual(before.rows);
    expect(after.epoch).toBe(before.epoch);
    const saved = await f.storage.get(f.created.id);
    expect(saved?.owner).toEqual({
      kind: "daemon",
      daemonId: "test-daemon",
      executionId: "test-execution",
    });
    expect(saved?.workspaceId).toBe("workspace-preserved");
    expect(saved?.labels).toEqual({ keep: "yes" });
    expect(saved?.config?.systemPrompt).toBe("Keep this system prompt");
    expect(saved?.config?.providerOptions).toEqual({
      custom: "preserved",
      model_context_window: 872000,
    });
    const receipt = JSON.parse(
      readFileSync(
        join(f.created.cwd, "agents", "context-rotations", f.created.id, `${rotationId}.json`),
        "utf8",
      ),
    );
    expect(receipt.phase).toBe("rotated");
    expect(receipt.previous.sessionId).toBe(result.previousSessionId);
    expect(receipt.current.sessionId).toBe(result.sessionId);
    expect(
      await f.manager.rotateAgentContext(
        { agentId: f.created.id, rotationId, expected: f.input.expected },
        () => {},
      ),
    ).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(f.client.sessions).toHaveLength(2);
  } finally {
    await f.cleanup();
  }
});

test("context rotation pause budget stops without replacing the provider or sending a prompt", async () => {
  const f = await quietMcpFixture({
    mcpRefreshAdmission: () => ({
      revision: "delegated",
      allowed: true,
      contextRotationAllowed: true,
    }),
  });
  try {
    const result = await f.manager.rotateAgentContext(
      {
        agentId: f.created.id,
        rotationId: randomUUID(),
        pauseOnly: true,
        expected: f.input.expected,
      },
      () => {},
    );
    expect(result).toMatchObject({ outcome: "paused", sessionId: f.input.expected.sessionId });
    expect(f.client.sessions).toHaveLength(1);
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(f.client.sessions[0].startCount).toBe(0);
  } finally {
    await f.cleanup();
  }
});

test("context rotation refuses human/account-switch admission, stale revisions and expired controller lifetimes before effects", async () => {
  const admission = { revision: "human-switch", allowed: true, contextRotationAllowed: false };
  const f = await quietMcpFixture({ mcpRefreshAdmission: () => admission });
  try {
    const request = { agentId: f.created.id, rotationId: randomUUID(), expected: f.input.expected };
    expect(await f.manager.rotateAgentContext(request, () => {})).toMatchObject({
      outcome: "refused",
      reason: "stale",
    });
    expect(f.client.sessions[0].closeCount).toBe(0);
    admission.contextRotationAllowed = true;
    expect(await f.manager.rotateAgentContext(request, () => {})).toMatchObject({
      outcome: "refused",
      reason: "stale",
    });
    expect(f.client.sessions[0].closeCount).toBe(0);
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    request.expected.configRevision = state!.configRevision;
    expect(
      await f.manager.rotateAgentContext(request, () => {
        throw new Error("expired");
      }),
    ).toMatchObject({ outcome: "failed" });
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(f.client.sessions).toHaveLength(1);
  } finally {
    await f.cleanup();
  }
});

test("rotation refuses a revoked grant after old runtime close and retains old resume handle", async () => {
  const admission = { revision: "live", allowed: true, contextRotationAllowed: true };
  const f = await quietMcpFixture({ mcpRefreshAdmission: () => admission });
  try {
    const gate = deferred<void>();
    f.client.sessions[0].closeGate = gate.promise;
    const operation = f.manager.rotateAgentContext(
      { agentId: f.created.id, rotationId: randomUUID(), expected: f.input.expected },
      () => {},
    );
    await f.client.sessions[0].closeStarted.promise;
    admission.revision = "human-input";
    admission.contextRotationAllowed = false;
    gate.resolve();
    expect(await operation).toMatchObject({ outcome: "failed", reason: "stale" });
    expect(f.client.sessions).toHaveLength(1);
    expect((await f.storage.get(f.created.id))?.persistence?.sessionId).toBe(
      f.input.expected.sessionId,
    );
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP refresh preserves native identity, exact history, policy and unrelated configuration without a turn", async () => {
  const f = await quietMcpFixture();
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    const result = await f.manager.refreshAgentMcp(f.input);
    expect(result).toMatchObject({
      outcome: "refreshed",
      reason: null,
      state: { sessionId: f.created.persistence!.sessionId, lifecycle: "idle" },
    });
    expect(result.state!.configRevision).not.toBe(f.input.expected.configRevision);
    const after = f.manager.getAgent(f.created.id)!;
    expect(after).toMatchObject({
      id: f.created.id,
      provider: f.created.provider,
      // Persistence metadata mirrors the launch config (upstream), so only its mcpServers follow the refresh.
      persistence: {
        ...f.created.persistence,
        metadata: {
          ...f.created.persistence!.metadata,
          mcpServers: { ...f.created.config.mcpServers, ...f.input.changes },
        },
      },
      owner: f.created.owner,
      workspaceId: f.created.workspaceId,
      labels: f.created.labels,
      createdAt: f.created.createdAt,
    });
    expect(after.config).toEqual({
      ...f.created.config,
      mcpServers: { ...f.created.config.mcpServers, ...f.input.changes },
    });
    expect(f.client.resumeOverrides[0]).toMatchObject(after.config);
    await f.manager.hydrateTimelineFromProvider(f.created.id);
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    expect(f.client.sessions.map((s) => s.historyCount)).toEqual([0, 0]);
    expect(f.client.sessions.map((s) => s.startCount)).toEqual([0, 0]);
    expect((await f.storage.get(f.created.id))?.config?.mcpServers).toEqual(
      after.config.mcpServers,
    );
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "refused",
      reason: "stale",
    });
    expect(f.client.sessions[1].closeCount).toBe(0);
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP refresh adopts a role capability on a retained session and refuses an unbacked preapproval", async () => {
  const f = await quietMcpFixture();
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    const roleFile = "/private/home/grants/role/creation-message.json";
    // The realistic adoption: an existing session gains the role MCP server and the
    // preapproval that makes its tools reachable, in one fenced refresh.
    const adoption = {
      ...f.input,
      changes: {
        orca: {
          type: "stdio" as const,
          command: "orca-role",
          env: { ORCA_ROLE_FILE: roleFile },
        },
      },
      toolPolicy: {
        preapproved: [
          ...f.created.config.toolPolicy!.preapproved,
          { kind: "mcp" as const, server: "orca", tool: "role-observe" },
        ],
      },
    };

    // Authorization is unchanged: a preapproval whose server is not in the resulting
    // config is refused before anything closes.
    expect(
      await f.manager.refreshAgentMcp({
        ...f.input,
        changes: {},
        toolPolicy: { preapproved: [{ kind: "mcp", server: "absent", tool: "role-observe" }] },
      }),
    ).toMatchObject({ outcome: "refused", reason: "invalid_changes" });
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(f.manager.getAgent(f.created.id)!.config.toolPolicy).toEqual(
      f.created.config.toolPolicy,
    );

    const result = await f.manager.refreshAgentMcp(adoption);
    expect(result).toMatchObject({
      outcome: "refreshed",
      reason: null,
      state: { sessionId: f.created.persistence!.sessionId, lifecycle: "idle" },
    });

    // Same native session, same history, no turn and no replay.
    const after = f.manager.getAgent(f.created.id)!;
    expect(after).toMatchObject({
      id: f.created.id,
      persistence: f.created.persistence,
      owner: f.created.owner,
      createdAt: f.created.createdAt,
    });
    expect(after.config.mcpServers!.orca).toEqual(adoption.changes.orca);
    expect(after.config.toolPolicy).toEqual(adoption.toolPolicy);
    await f.manager.hydrateTimelineFromProvider(f.created.id);
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    expect(f.client.sessions.map((s) => s.startCount)).toEqual([0, 0]);
    expect((await f.storage.get(f.created.id))?.config?.toolPolicy).toEqual(adoption.toolPolicy);

    // The admission is single-use: replaying it is stale, not a second adoption.
    expect(await f.manager.refreshAgentMcp(adoption)).toMatchObject({
      outcome: "refused",
      reason: "stale",
    });

    // Re-applying the policy that is already saved reloads nothing.
    const fresh = await f.manager.getAgentMcpRefreshState(f.created.id);
    expect(
      await f.manager.refreshAgentMcp({
        agentId: f.created.id,
        expected: {
          provider: fresh!.provider,
          sessionId: fresh!.sessionId!,
          configRevision: fresh!.configRevision,
        },
        changes: {},
        toolPolicy: adoption.toolPolicy,
      }),
    ).toMatchObject({ outcome: "unchanged", reason: null });
    expect(f.client.sessions.map((s) => s.closeCount)).toEqual([1, 0]);
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP refresh refuses pending turns, permissions, unsupported providers and stale config before close", async () => {
  const f = await quietMcpFixture();
  try {
    const pending = f.manager.streamAgent(f.created.id, "explicit test turn");
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "refused",
      reason: "busy",
    });
    expect(f.client.sessions[0].closeCount).toBe(0);
    await drainAsyncGenerator(pending);
    // Re-inspect because a provider can update config/runtime state when a turn completes.
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    f.input.expected.configRevision = state!.configRevision;
    f.client.sessions[0].pushEvent({
      type: "permission_requested",
      provider: "codex",
      request: { id: "permission-1", provider: "codex", kind: "tool", name: "memory read" },
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "refused",
      reason: "busy",
    });
    expect(f.client.sessions[0].closeCount).toBe(0);
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP refresh rejects stale identity/config, unsupported capabilities and reserved entries", async () => {
  const f = await quietMcpFixture();
  try {
    for (const expected of [
      { ...f.input.expected, sessionId: "different" },
      { ...f.input.expected, provider: "claude" },
      { ...f.input.expected, configRevision: "stale" },
    ]) {
      expect(await f.manager.refreshAgentMcp({ ...f.input, expected })).toMatchObject({
        outcome: "refused",
        reason: "stale",
      });
    }
    expect(await f.manager.refreshAgentMcp({ ...f.input, changes: { paseo: null } })).toMatchObject(
      { outcome: "refused", reason: "invalid_changes" },
    );
    f.client.sessions[0].capabilities.supportsMcpServers = false;
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "refused",
      reason: "unsupported",
    });
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(f.client.resumeOverrides).toEqual([]);
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP refresh excludes concurrent prompts and serializes duplicate refreshes", async () => {
  const f = await quietMcpFixture();
  const release = deferred<void>();
  f.client.sessions[0].closeGate = release.promise;
  try {
    const first = f.manager.refreshAgentMcp(f.input);
    await f.client.sessions[0].closeStarted.promise;
    expect(() => f.manager.streamAgent(f.created.id, "must not replay")).toThrow("refreshing MCP");
    const duplicate = f.manager.refreshAgentMcp(f.input);
    release.resolve();
    expect(await first).toMatchObject({ outcome: "refreshed" });
    expect(await duplicate).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(f.client.resumeOverrides).toHaveLength(1);
    expect(f.client.sessions.map((s) => s.startCount)).toEqual([0, 0]);
  } finally {
    release.resolve();
    await f.cleanup();
  }
});

test.each(["resume", "identity"])(
  "quiet MCP refresh leaves old durable configuration and history closed after %s failure",
  async (failure) => {
    const f = await quietMcpFixture();
    try {
      const before = await f.timeline.fetchCommitted(f.created.id);
      f.client.failResume = failure === "resume";
      f.client.wrongIdentity = failure === "identity";
      expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
        outcome: "failed",
        reason: "resume_failed",
        state: { lifecycle: "closed", sessionId: f.created.persistence!.sessionId },
      });
      expect(f.manager.getAgent(f.created.id)).toBeNull();
      expect(await f.storage.get(f.created.id)).toMatchObject({
        lastStatus: "closed",
        persistence: f.created.persistence,
        config: {
          mcpServers: f.created.config.mcpServers,
          toolPolicy: f.created.config.toolPolicy,
        },
      });
      expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
      expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
        outcome: "refused",
        reason: "not_resident",
      });
      if (failure === "identity") expect(f.client.sessions[1].closeCount).toBe(1);
    } finally {
      await f.cleanup();
    }
  },
);

test("quiet MCP refresh retains ownership on close failure and never opens a second writer", async () => {
  const f = await quietMcpFixture();
  try {
    f.client.sessions[0].failClose = true;
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "failed",
      reason: "close_failed",
      state: { lifecycle: "error" },
    });
    expect(f.manager.getAgent(f.created.id)?.session).toBe(f.client.sessions[0]);
    expect(f.client.resumeOverrides).toEqual([]);
    expect(() => f.manager.streamAgent(f.created.id, "unsafe retry")).toThrow(
      "explicit close recovery",
    );
    expect(f.manager.getAgent(f.created.id)?.config).toEqual(f.created.config);
  } finally {
    f.client.sessions[0].failClose = false;
    await f.cleanup();
  }
});

// FU-230: a failed close left the chat in "explicit close recovery" with no way out. The controller's fenced
// reconnect (the account-switch reconcile) was refused, so the switch receipt stayed uncertain and the chat stuck.
test("a fenced reconnect finishes close recovery and resumes the same session with its history", async () => {
  const f = await quietMcpFixture();
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    f.client.sessions[0].failClose = true;
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({ outcome: "failed" });
    const retained = await f.manager.getAgentMcpRefreshState(f.created.id);
    const reconnect = {
      agentId: f.created.id,
      expected: {
        provider: retained!.provider,
        sessionId: retained!.sessionId!,
        configRevision: retained!.configRevision,
      },
      changes: {},
      reconnect: true,
    };

    // The fences hold: another revision is refused before the retained writer is touched again.
    expect(
      await f.manager.refreshAgentMcp({
        ...reconnect,
        expected: { ...reconnect.expected, configRevision: "0".repeat(64) },
      }),
    ).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(
      await f.manager.refreshAgentMcp({
        ...reconnect,
        expected: { ...reconnect.expected, sessionId: "another-native-session" },
      }),
    ).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(f.client.sessions[0].closeCount).toBe(1);
    // A still-failing close keeps the retained writer and the error state.
    expect(await f.manager.refreshAgentMcp(reconnect)).toMatchObject({
      outcome: "failed",
      reason: "close_failed",
    });
    expect(f.manager.getAgent(f.created.id)?.session).toBe(f.client.sessions[0]);
    expect(f.client.resumeOverrides).toEqual([]);

    f.client.sessions[0].failClose = false;
    const again = await f.manager.getAgentMcpRefreshState(f.created.id);
    expect(
      await f.manager.refreshAgentMcp({
        ...reconnect,
        expected: { ...reconnect.expected, configRevision: again!.configRevision },
      }),
    ).toMatchObject({
      outcome: "refreshed",
      state: { sessionId: f.created.persistence!.sessionId, supported: true },
    });
    expect(f.manager.getAgent(f.created.id)?.session).toBe(f.client.sessions[1]);
    expect(f.manager.getAgent(f.created.id)?.lastError).toBeUndefined();
    expect(f.manager.getAgent(f.created.id)?.config.mcpServers).toEqual(
      f.created.config.mcpServers,
    );
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    expect(() => f.manager.streamAgent(f.created.id, "after recovery")).not.toThrow();
  } finally {
    f.client.sessions[0].failClose = false;
    await f.cleanup();
  }
});

test("quiet MCP refresh waits for runtime config edits and refuses their stale revision", async () => {
  const f = await quietMcpFixture();
  const entered = deferred<void>();
  const release = deferred<void>();
  try {
    f.client.sessions[0].setModel = async () => {
      entered.resolve();
      await release.promise;
    };
    const editing = f.manager.setAgentModel(f.created.id, "changed-model");
    await entered.promise;
    const refresh = f.manager.refreshAgentMcp(f.input);
    release.resolve();
    await editing;
    expect(await refresh).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(f.client.sessions[0].closeCount).toBe(0);
  } finally {
    release.resolve();
    await f.cleanup();
  }
});

test("quiet MCP refresh retains a failed replacement cleanup for explicit recovery", async () => {
  const f = await quietMcpFixture();
  try {
    f.client.wrongIdentity = true;
    f.client.failReplacementClose = true;
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "failed",
      reason: "resume_failed",
      state: { lifecycle: "error", supported: false },
    });
    expect(f.manager.getAgent(f.created.id)?.session).toBe(f.client.sessions[1]);
    expect(() => f.manager.streamAgent(f.created.id, "unsafe retry")).toThrow(
      "explicit close recovery",
    );
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "refused",
      reason: "unsupported",
    });
    expect(f.client.resumeOverrides).toHaveLength(1);
  } finally {
    f.client.sessions[1].failClose = false;
    await f.cleanup();
  }
});

test("quiet MCP refresh leaves matching entries alone and removes only an unreferenced entry", async () => {
  const f = await quietMcpFixture();
  try {
    expect(
      await f.manager.refreshAgentMcp({
        ...f.input,
        changes: { memory: f.created.config.mcpServers!.memory },
      }),
    ).toMatchObject({ outcome: "unchanged" });
    expect(
      await f.manager.refreshAgentMcp({ ...f.input, changes: { memory: null } }),
    ).toMatchObject({ outcome: "refused", reason: "invalid_changes" });
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(await f.manager.refreshAgentMcp({ ...f.input, changes: { other: null } })).toMatchObject(
      { outcome: "refreshed" },
    );
    expect(f.manager.getAgent(f.created.id)?.config.mcpServers).toEqual({
      memory: f.created.config.mcpServers!.memory,
    });
  } finally {
    await f.cleanup();
  }
});

test.each([
  ["resident", "lead"],
  ["resident", "implementation"],
  ["resident", undefined],
  ["dormant", "lead"],
  ["dormant", "implementation"],
  ["dormant", undefined],
])("account-switch reconnect preserves role and project: %s %s", async (kind, role) => {
  const f = await quietMcpFixture();
  try {
    const labels = role
      ? { role, "fulcra.role": role, "fulcra.project": "synthetic-project" }
      : { "fulcra.reports-to": "role:main-assistant" };
    await f.manager.setLabels(f.created.id, labels);
    if (kind === "dormant") await f.manager.closeAgent(f.created.id);
    const before = (await f.storage.get(f.created.id))!;
    const history = await f.timeline.fetchCommitted(f.created.id);
    const state = (await f.manager.getAgentMcpRefreshState(f.created.id))!;
    const result = await f.manager.refreshAgentMcp({
      agentId: f.created.id,
      expected: {
        provider: state.provider,
        sessionId: state.sessionId!,
        configRevision: state.configRevision,
      },
      changes: {},
      reconnect: true,
    });
    expect(result.outcome).toBe("refreshed");
    const after = (await f.storage.get(f.created.id))!;
    expect(after.labels).toEqual(before.labels);
    expect(f.manager.getAgent(f.created.id)?.labels).toEqual(before.labels);
    expect(after.workspaceId).toBe(before.workspaceId);
    expect(after.cwd).toBe(before.cwd);
    expect(after.id).toBe(before.id);
    expect(after.persistence?.sessionId).toBe(before.persistence?.sessionId);
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(history);
    expect(f.client.sessions[1].startCount).toBe(0);
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP reconnect replaces a same-config runtime once while preserving identity and history", async () => {
  const f = await quietMcpFixture();
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    const request = { ...f.input, changes: {}, reconnect: true };
    expect(await f.manager.refreshAgentMcp(request)).toMatchObject({
      outcome: "refreshed",
      state: { sessionId: f.created.persistence!.sessionId },
    });
    expect(f.manager.getAgent(f.created.id)?.config).toEqual(f.created.config);
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    expect(f.client.sessions.map((session) => session.startCount)).toEqual([0, 0]);
    expect(await f.manager.refreshAgentMcp(request)).toMatchObject({
      outcome: "refused",
      reason: "stale",
    });
    expect(f.client.resumeOverrides).toHaveLength(1);
  } finally {
    await f.cleanup();
  }
});

test("update-7: a reconnect restarts a session whose provider turn failed; a plain refresh still refuses it", async () => {
  const f = await quietMcpFixture();
  try {
    const session = f.client.sessions[0];
    session.startTurn = async () => {
      const turnId = "turn-limit";
      setTimeout(() => {
        session.pushEvent({ type: "turn_started", provider: "codex", turnId });
        session.pushEvent({
          type: "turn_failed",
          provider: "codex",
          turnId,
          error: "You've hit your usage limit.",
        });
      }, 0);
      return { turnId };
    };
    await drainAsyncGenerator(
      f.manager.streamAgent(f.created.id, "a turn that hits the usage limit"),
    ).catch(() => undefined);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(f.manager.getAgent(f.created.id)?.lifecycle).toBe("error");
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    const expected = {
      provider: state!.provider,
      sessionId: state!.sessionId!,
      configRevision: state!.configRevision,
    };
    expect(await f.manager.refreshAgentMcp({ ...f.input, expected })).toMatchObject({
      outcome: "refused",
      reason: "busy",
    });
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(
      await f.manager.refreshAgentMcp({ ...f.input, expected, changes: {}, reconnect: true }),
    ).toMatchObject({ outcome: "refreshed" });
    expect(f.client.resumeOverrides).toHaveLength(1);
  } finally {
    await f.cleanup();
  }
});

test("FU-694: an account switch waits while queued input is delivered to the session", async () => {
  const f = await quietMcpFixture();
  try {
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    const expected = {
      provider: state!.provider,
      sessionId: state!.sessionId!,
      configRevision: state!.configRevision,
    };
    let delivering = true;
    f.manager.setInputDeliveryProbe((agentId) => delivering && agentId === f.created.id);
    expect(
      await f.manager.refreshAgentMcp({ ...f.input, expected, changes: {}, reconnect: true }),
    ).toMatchObject({ outcome: "refused", reason: "busy" });
    expect(f.client.sessions[0].closeCount).toBe(0);
    delivering = false;
    expect(
      await f.manager.refreshAgentMcp({ ...f.input, expected, changes: {}, reconnect: true }),
    ).toMatchObject({ outcome: "refreshed" });
  } finally {
    f.manager.setInputDeliveryProbe(null);
    await f.cleanup();
  }
});

test("FU-496: a reconnect refuses an idle session that still owns background work", async () => {
  const f = await quietMcpFixture();
  try {
    expect(f.manager.getAgent(f.created.id)?.lifecycle).toBe("idle");
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    const expected = {
      provider: state!.provider,
      sessionId: state!.sessionId!,
      configRevision: state!.configRevision,
    };
    const work = (count: number) =>
      f.client.sessions[0].pushEvent({
        type: "background_work_changed",
        provider: "codex",
        backgroundWork:
          count === 0
            ? null
            : {
                count,
                kinds: ["workflow"],
                source: "provider",
                since: "2026-10-25T01:35:46.000Z",
                observedAt: "2026-10-25T01:36:00.000Z",
              },
      });
    work(1);
    await vi.waitFor(() => expect(f.manager.getAgent(f.created.id)?.backgroundWork?.count).toBe(1));
    expect(
      await f.manager.refreshAgentMcp({ ...f.input, expected, changes: {}, reconnect: true }),
    ).toMatchObject({ outcome: "refused", reason: "busy", busyDetail: "async_work:1" });
    expect(f.client.sessions[0].closeCount).toBe(0);
    work(0);
    await vi.waitFor(() =>
      expect(f.manager.getAgent(f.created.id)?.backgroundWork ?? null).toBeNull(),
    );
    expect(
      await f.manager.refreshAgentMcp({ ...f.input, expected, changes: {}, reconnect: true }),
    ).toMatchObject({ outcome: "refreshed" });
  } finally {
    await f.cleanup();
  }
});

test("quiet MCP refresh refuses ownership changes during awaited launch preparation before close", async () => {
  const preparing = deferred<void>();
  const release = deferred<void>();
  let revision = "generation-2-grant-1-human-0";
  let allowed = true;
  const f = await quietMcpFixture({
    mcpRefreshAdmission: () => ({ revision, allowed }),
    pluginLifecycle: {
      emit: () => {},
      before: async (_hook: string, request: { reason?: string }) => {
        if (request.reason === "refresh") {
          preparing.resolve();
          await release.promise;
        }
        return request;
      },
    } as unknown as AgentManagerOptions["pluginLifecycle"],
  });
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    const refresh = f.manager.refreshAgentMcp(f.input);
    await preparing.promise;
    revision = "generation-3-grant-revoked-human-1";
    allowed = false;
    release.resolve();
    expect(await refresh).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(f.client.resumeOverrides).toEqual([]);
    expect(f.manager.getAgent(f.created.id)?.config).toEqual(f.created.config);
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    // A fresh native expectation does not turn denied host authority into permission.
    const current = (await f.manager.getAgentMcpRefreshState(f.created.id))!;
    expect(
      await f.manager.refreshAgentMcp({
        ...f.input,
        expected: { ...f.input.expected, configRevision: current.configRevision },
      }),
    ).toMatchObject({ outcome: "refused", reason: "stale" });
    expect(f.client.sessions[0].closeCount).toBe(0);
  } finally {
    release.resolve();
    await f.cleanup();
  }
});

test("quiet MCP refresh quarantines a partially registered replacement without dropping writer ownership", async () => {
  const f = await quietMcpFixture();
  const persist = f.storage.applySnapshot.bind(f.storage);
  let failRegistration = true;
  const persistence = vi
    .spyOn(f.storage, "applySnapshot")
    .mockImplementation(async (agent, options) => {
      if (agent.session === f.client.sessions[1] && agent.session && failRegistration) {
        failRegistration = false;
        throw new Error("test registration persistence failure");
      }
      await persist(agent, options);
    });
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    expect(await f.manager.refreshAgentMcp(f.input)).toMatchObject({
      outcome: "failed",
      reason: "resume_failed",
      state: { lifecycle: "error", supported: false },
    });
    expect(f.manager.getAgent(f.created.id)?.session).toBe(f.client.sessions[1]);
    expect(() => f.manager.streamAgent(f.created.id, "unsafe retry")).toThrow(
      "explicit close recovery",
    );
    expect(f.client.resumeOverrides).toHaveLength(1);
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
  } finally {
    persistence.mockRestore();
    await f.cleanup();
  }
});

test("reload releases the original writer before resuming the same session", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-writer-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class ExclusiveWriterClient extends TestAgentClient {
    current: CloseRecordingTestAgentSession | undefined;
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.current = new CloseRecordingTestAgentSession(config);
      return this.current;
    }
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      if (this.current && !this.current.closed) {
        throw new Error("thread already has an active writer");
      }
      this.current = new CloseRecordingTestAgentSession({
        provider: "codex",
        cwd: config?.cwd ?? workdir,
      });
      this.current.describePersistence = () => ({ provider: "codex", sessionId: handle.sessionId });
      return this.current;
    }
  }
  const client = new ExclusiveWriterClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    for (let i = 0; i < 3; i++) {
      const reloaded = await manager.reloadAgentSession(created.id);
      expect(reloaded.id).toBe(created.id);
      expect(reloaded.persistence?.sessionId).toBe(created.persistence?.sessionId);
    }
    await manager.closeAgent(created.id);
  } finally {
    await client.current?.close();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("opening during reload waits for the replacement", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-open-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldReloadCloseClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const reloading = manager.reloadAgentSession(created.id);
    await client.waitForCloseToStart();
    let opened = false;
    const opening = ensureAgentLoaded(created.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    }).then((agent) => {
      opened = true;
      return agent;
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(opened).toBe(false);
    client.finishClosing();
    const replacement = await reloading;
    expect((await opening).session).toBe(replacement.session);
    await manager.closeAgent(created.id);
  } finally {
    client.finishClosing();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("clearing attention during reload waits for the replacement", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-clear-attention-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldReloadCloseClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.markAgentUnread(created.id);
    const reloading = manager.reloadAgentSession(created.id);
    await client.waitForCloseToStart();
    let cleared = false;
    const clearing = manager.clearAgentAttention(created.id).then(() => {
      cleared = true;
      return true;
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(cleared).toBe(false);
    client.finishClosing();
    await Promise.all([reloading, clearing]);
    expect(manager.getAgent(created.id)?.attention.requiresAttention).toBe(false);
    expect((await storage.get(created.id))?.requiresAttention).toBe(false);
    await manager.closeAgent(created.id);
  } finally {
    client.finishClosing();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("resuming after a queued attention clear keeps the agent read", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-resume-clear-attention-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const handle = manager.getAgent(created.id)!.persistence!;
    await manager.closeAgent(created.id);
    await manager.markAgentUnread(created.id);
    // A loader read the record before the clear landed, then queued the resume behind it.
    const unreadAttention = {
      requiresAttention: true,
      attentionReason: "finished",
      attentionTimestamp: new Date(),
    } as const;
    const clearing = manager.clearAgentAttention(created.id);
    const resumed = await manager.resumeAgentFromPersistence(handle, { cwd: workdir }, created.id, {
      attention: unreadAttention,
    });
    await clearing;
    expect(resumed.attention.requiresAttention).toBe(false);
    expect((await storage.get(created.id))?.requiresAttention).toBe(false);
    await manager.closeAgent(created.id);
  } finally {
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("closing during reload leaves the replacement closed", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-close-race-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldReloadCloseClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const reloading = manager.reloadAgentSession(created.id);
    await client.waitForCloseToStart();
    const closing = manager.closeAgent(created.id);
    client.finishClosing();
    await Promise.all([reloading, closing]);
    expect(manager.getAgent(created.id)).toBeNull();
    expect(client.replacementSessionClosed).toBe(true);
    expect(await storage.get(created.id)).toMatchObject({ lastStatus: "closed" });
  } finally {
    client.finishClosing();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("every failed reload raises error attention, replacing unread finished attention", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-error-attention-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldReloadCloseClient();
  const attentionReasons: Array<"finished" | "error" | "permission"> = [];
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    rescueTimeouts: { reloadSessionCloseMs: 10 },
    onAgentAttention: ({ reason }) => attentionReasons.push(reason),
  });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.markAgentUnread(created.id);
    expect(manager.getAgent(created.id)?.attention).toMatchObject({
      attentionReason: "finished",
    });

    await expect(manager.reloadAgentSession(created.id)).rejects.toThrow("Timed out closing");

    expect(manager.getAgent(created.id)?.lifecycle).toBe("error");
    expect(manager.getAgent(created.id)?.attention).toMatchObject({
      requiresAttention: true,
      attentionReason: "error",
    });
    expect(attentionReasons).toEqual(["error"]);

    await manager.clearAgentAttention(created.id);
    await expect(manager.reloadAgentSession(created.id)).rejects.toThrow("Timed out closing");
    expect(manager.getAgent(created.id)?.attention).toMatchObject({
      requiresAttention: true,
      attentionReason: "error",
    });
    expect(attentionReasons).toEqual(["error", "error"]);

    client.finishClosing();
    await manager.closeAgent(created.id);
  } finally {
    client.finishClosing();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("retrying a timed-out reload waits for the original close to finish", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-late-close-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new HeldReloadCloseClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    rescueTimeouts: { reloadSessionCloseMs: 10 },
  });
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await expect(manager.reloadAgentSession(created.id)).rejects.toThrow("Timed out closing");
    expect(manager.getAgent(created.id)?.lifecycle).toBe("error");
    const retry = manager.reloadAgentSession(created.id);
    client.finishClosing();
    expect((await retry).id).toBe(created.id);
    expect(client.originalSessionClosed).toBe(true);
    await manager.closeAgent(created.id);
  } finally {
    client.finishClosing();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("failed reload retains the closed agent for a later resume", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-recovery-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class FailingResumeClient extends TestAgentClient {
    fail = true;
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      if (this.fail) throw new Error("resume unavailable");
      return super.resumeSession(handle, config);
    }
  }
  const client = new FailingResumeClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const created = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Keep me" },
      undefined,
      { workspaceId: undefined },
    );
    await expect(manager.reloadAgentSession(created.id)).rejects.toThrow("resume unavailable");
    expect(manager.getAgent(created.id)).toBeNull();
    expect(await storage.get(created.id)).toMatchObject({
      lastStatus: "closed",
      title: "Keep me",
      persistence: created.persistence,
    });
    client.fail = false;
    const recovered = await ensureAgentLoaded(created.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    expect(recovered.id).toBe(created.id);
    expect((await storage.get(created.id))?.title).toBe("Keep me");
    await manager.closeAgent(created.id);
  } finally {
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each(["hang", "reject"])(
  "reload does not resume when the previous session close fails: %s",
  async (failure) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-close-timeout-"));
    const storagePath = join(workdir, "agents");
    const storage = new AgentStorage(storagePath, logger);

    class HangingCloseSession extends TestAgentSession {
      closeCalled = false;

      override async close(): Promise<void> {
        this.closeCalled = true;
        if (failure === "reject") throw new Error("close rejected");
        await new Promise(() => {});
      }
    }

    class HangingCloseClient extends TestAgentClient {
      readonly firstSession = new HangingCloseSession({
        provider: "codex",
        cwd: workdir,
      });
      resumeSessionCalls = 0;

      override async createSession(): Promise<AgentSession> {
        return this.firstSession;
      }

      override async resumeSession(
        _handle: AgentPersistenceHandle,
        config?: Partial<AgentSessionConfig>,
      ): Promise<AgentSession> {
        this.resumeSessionCalls += 1;
        return new TestAgentSession({
          provider: "codex",
          cwd: config?.cwd ?? workdir,
        });
      }
    }

    const client = new HangingCloseClient();
    const manager = new AgentManager({
      clients: {
        codex: client,
      },
      registry: storage,
      logger,
      rescueTimeouts: { reloadSessionCloseMs: 10 },
      idFactory: () => "00000000-0000-4000-8000-000000000302",
    });

    try {
      const snapshot = await manager.createAgent(
        {
          provider: "codex",
          cwd: workdir,
        },
        undefined,
        { workspaceId: undefined },
      );

      for (let i = 0; i < 2; i++) {
        await expect(manager.reloadAgentSession(snapshot.id)).rejects.toThrow(
          failure === "hang" ? "Timed out closing previous session" : "close rejected",
        );
      }
      expect(client.firstSession.closeCalled).toBe(true);
      expect(client.resumeSessionCalls).toBe(0);
      expect(manager.getAgent(snapshot.id)?.session).toBe(client.firstSession);
    } finally {
      await manager.flush();
      await storage.flush();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("cancelAgentRun preserves running state when the provider interrupt hangs", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "interrupt-timeout",
    agentId: "00000000-0000-4000-8000-000000000303",
    turnId: "hanging-interrupt-turn",
    interrupt: async () => await new Promise(() => {}),
  });

  try {
    const running = waitForAgentLifecycle(fixture.manager, fixture.agentId, "running");
    fixture.session.pushEvent({
      type: "turn_started",
      provider: "codex",
      turnId: "hanging-interrupt-turn",
    });
    await running;

    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "refused",
    });
    expect(fixture.session.interruptCalled).toBe(true);
    expect(fixture.manager.getAgent(fixture.agentId)?.lifecycle).toBe("running");
  } finally {
    await fixture.cleanup();
  }
});

test("cancelAgentRun preserves the active turn when the provider rejects the interrupt", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "interrupt-rejected",
    agentId: "00000000-0000-4000-8000-000000000304",
    turnId: "provider-still-active-turn",
    interrupt: async () => {
      throw new Error("A foreground turn is already active");
    },
  });

  try {
    await fixture.startForegroundRun();

    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "refused",
    });
    expect(fixture.manager.getAgent(fixture.agentId)).toMatchObject({
      lifecycle: "running",
      activeForegroundTurnId: "provider-still-active-turn",
    });

    fixture.session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: "provider-still-active-turn",
    });
  } finally {
    await fixture.cleanup();
  }
});

test("cancelAgentRun succeeds when the foreground turn finishes before the provider rejects the interrupt", async () => {
  let fixture!: ControlledInterruptFixture;
  fixture = await createControlledInterruptFixture({
    name: "interrupt-after-completion",
    agentId: "00000000-0000-4000-8000-000000000305",
    turnId: "naturally-completed-turn",
    interrupt: async (session) => {
      const settled = waitForAgentLifecycle(fixture.manager, fixture.agentId, "idle");
      session.pushEvent({
        type: "turn_completed",
        provider: session.provider,
        turnId: "naturally-completed-turn",
      });
      await settled;
      throw new Error("turn already completed");
    },
  });

  try {
    await fixture.startForegroundRun();

    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "settled",
    });
    expect(fixture.manager.getAgent(fixture.agentId)).toMatchObject({
      lifecycle: "idle",
      activeForegroundTurnId: null,
    });
  } finally {
    await fixture.cleanup();
  }
});

test("cancelAgentRun succeeds when the provider queues completion before rejecting the interrupt", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "interrupt-queued-completion",
    agentId: "00000000-0000-4000-8000-000000000306",
    turnId: "queued-completion-turn",
    interrupt: async (session) => {
      session.pushEvent({
        type: "turn_completed",
        provider: session.provider,
        turnId: "queued-completion-turn",
      });
      throw new Error("turn already completed");
    },
  });

  try {
    await fixture.startForegroundRun();

    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "settled",
    });
    expect(fixture.manager.getAgent(fixture.agentId)).toMatchObject({
      lifecycle: "idle",
      activeForegroundTurnId: null,
    });
  } finally {
    await fixture.cleanup();
  }
});

test.each([
  { binding: "foreground", agentId: "00000000-0000-4000-8000-000000000307" },
  { binding: "autonomous", agentId: "00000000-0000-4000-8000-000000000308" },
] as const)(
  "cancelAgentRun settles a $binding run bound to an already finalized turn",
  async ({ binding, agentId }) => {
    const fixture = await createControlledInterruptFixture({
      name: `interrupt-finalized-${binding}`,
      agentId,
      turnId: "finalized-turn",
      interrupt: async () => {},
    });

    try {
      await fixture.startForegroundRun();
      await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
        status: "settled",
      });

      if (binding === "foreground") {
        await fixture.startForegroundRun();
      } else {
        const running = waitForAgentLifecycle(fixture.manager, fixture.agentId, "running");
        fixture.session.pushEvent({
          type: "turn_started",
          provider: "codex",
          turnId: "finalized-turn",
        });
        await running;
      }

      const cancellation = await Promise.race([
        fixture.manager.cancelAgentRun(fixture.agentId),
        new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 3_000)),
      ]);
      expect(cancellation).toEqual({ status: "settled" });
      expect(fixture.manager.getAgent(fixture.agentId)).toMatchObject({
        lifecycle: "idle",
        activeForegroundTurnId: null,
      });

      await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
        status: "not_running",
      });
      await fixture.startForegroundRun();
      expect(fixture.manager.getAgent(fixture.agentId)).toMatchObject({
        lifecycle: "running",
        activeForegroundTurnId: "finalized-turn",
      });
    } finally {
      await fixture.cleanup();
    }
  },
  10_000,
);

test("the provider's terminal for a run bound to an already finalized turn settles the run", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "interrupt-finalized-provider-terminal",
    agentId: "00000000-0000-4000-8000-000000000309",
    turnId: "finalized-provider-terminal-turn",
    interrupt: async () => {},
  });

  try {
    await fixture.startForegroundRun();
    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "settled",
    });

    await fixture.startForegroundRun();
    const idle = waitForAgentLifecycle(fixture.manager, fixture.agentId, "idle");
    fixture.session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: "finalized-provider-terminal-turn",
    });
    const settlement = await Promise.race([
      idle.then(() => "idle" as const),
      new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 1_000)),
    ]);

    expect(settlement).toBe("idle");
    expect(fixture.manager.getAgent(fixture.agentId)).toMatchObject({
      lifecycle: "idle",
      activeForegroundTurnId: null,
    });
    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "not_running",
    });
  } finally {
    await fixture.cleanup();
  }
}, 10_000);

test("listProviderAvailability uses registered client keys, including custom providers", async () => {
  const customClient: AgentClient = {
    provider: "zai",
    capabilities: TEST_CAPABILITIES,
    async isAvailable() {
      return true;
    },
    async createSession() {
      throw new Error("not implemented");
    },
    async resumeSession() {
      throw new Error("not implemented");
    },
  };

  const manager = new AgentManager({
    clients: {
      zai: customClient,
    },
    logger,
  });

  await expect(manager.listProviderAvailability()).resolves.toEqual([
    {
      provider: "zai",
      available: true,
      error: null,
    },
  ]);
});

test("createAgent passes daemon launch env through the provider launch context", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    lastConfig: AgentSessionConfig | null = null;
    lastLaunchContext: AgentLaunchContext | undefined;

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.lastConfig = config;
      this.lastLaunchContext = launchContext;
      return new TestAgentSession(config);
    }
  }

  const client = new CaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000103",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(client.lastConfig).toEqual({
    provider: "codex",
    cwd: workdir,
    model: "gpt-5.4",
  });
  expect(client.lastLaunchContext).toEqual({
    agentId: snapshot.id,
    computerUsePolicy: {
      approve: expect.any(Function),
      changed: expect.any(Function),
      decision: expect.any(Function),
    },
    env: {
      PASEO_AGENT_ID: snapshot.id,
      PASEO_AGENT_CWD: workdir,
    },
  });
});

test.each([
  { provider: "codex", hasHandle: true },
  { provider: "opencode", hasHandle: true },
  { provider: "codex", hasHandle: false },
  { provider: "opencode", hasHandle: false },
])(
  "$provider preserves explicit launch env across reloads and storage-backed resumes (handle: $hasHandle)",
  async ({ provider, hasHandle }) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-launch-env-"));
    const storagePath = join(workdir, "agents");
    class LaunchEnvClient extends TestAgentClient {
      lastLaunchContext: AgentLaunchContext | undefined;

      override async createSession(
        config: AgentSessionConfig,
        context?: AgentLaunchContext,
      ): Promise<AgentSession> {
        this.lastLaunchContext = context;
        const session = await super.createSession(config);
        session.describePersistence = () => ({ provider, sessionId: session.id });
        return session;
      }

      override async resumeSession(
        handle: AgentPersistenceHandle,
        config?: Partial<AgentSessionConfig>,
        context?: AgentLaunchContext,
      ): Promise<AgentSession> {
        this.lastLaunchContext = context;
        const session = await super.resumeSession(handle, config, context);
        session.describePersistence = () => ({ provider, sessionId: handle.sessionId });
        return session;
      }
    }

    const client = new LaunchEnvClient(provider);
    let storage = new AgentStorage(storagePath, logger);
    let manager = new AgentManager({ clients: { [provider]: client }, registry: storage, logger });
    const env = { XDG_DATA_HOME: join(workdir, "agent-data"), CUSTOM_EMPTY: "" };
    const expectedEnv = { ...env };
    const agent = await manager.createAgent({ provider, cwd: workdir }, undefined, {
      workspaceId: undefined,
      env,
    });
    onTestFinished(async () => {
      await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    });
    env.XDG_DATA_HOME = "caller-mutated";

    await manager.closeAgent(agent.id);
    await manager.flush();

    if (!hasHandle) {
      const record = await storage.get(agent.id);
      if (!record) throw new Error("Created agent was not persisted");
      await storage.upsert({ ...record, persistence: null });
    }

    // Fresh storage and manager instances must read the environment from disk.
    for (let restart = 0; restart < 2; restart += 1) {
      storage = new AgentStorage(storagePath, logger);
      manager = new AgentManager({ clients: { [provider]: client }, registry: storage, logger });
      const resumed = await ensureAgentLoaded(agent.id, {
        agentManager: manager,
        agentStorage: storage,
        logger,
      });
      // The launch context also carries the upstream computer-use policy; only agent id and env are checked here.
      expect(client.lastLaunchContext).toMatchObject({
        agentId: agent.id,
        env: { ...expectedEnv, PASEO_AGENT_ID: agent.id, PASEO_AGENT_CWD: workdir },
      });
      await manager.reloadAgentSession(agent.id);
      // The launch context also carries the upstream computer-use policy; only agent id and env are checked here.
      expect(client.lastLaunchContext).toMatchObject({
        agentId: agent.id,
        env: { ...expectedEnv, PASEO_AGENT_ID: agent.id, PASEO_AGENT_CWD: workdir },
      });
      expect(toAgentPayload(resumed)).not.toHaveProperty("launchEnv");
      expect(toAgentPayload(resumed).persistence?.metadata).not.toHaveProperty("launchEnv");
      await manager.closeAgent(agent.id);
      await manager.flush();
    }
  },
);

test("createAgent and resume give the agent its workspace id", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-workspace-env-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    createLaunchContext: AgentLaunchContext | undefined;
    resumeLaunchContext: AgentLaunchContext | undefined;

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.createLaunchContext = launchContext;
      return new TestAgentSession(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.resumeLaunchContext = launchContext;
      const metadata = (handle.metadata ?? {}) as Partial<AgentSessionConfig>;
      return new TestAgentSession({ ...metadata, ...overrides, provider: "codex", cwd: workdir });
    }
  }

  const client = new CaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000140",
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: "ws-agent-home",
  });
  expect(client.createLaunchContext?.env).toEqual({
    PASEO_AGENT_ID: snapshot.id,
    PASEO_AGENT_CWD: workdir,
    PASEO_WORKSPACE_ID: "ws-agent-home",
  });

  // The stored record supplies the workspace when the caller doesn't.
  const handle: AgentPersistenceHandle = {
    provider: "codex",
    sessionId: "workspace-env-session",
    metadata: { provider: "codex", cwd: workdir },
  };
  const expectedEnv = {
    PASEO_AGENT_ID: snapshot.id,
    PASEO_AGENT_CWD: workdir,
    PASEO_WORKSPACE_ID: "ws-agent-home",
  };

  await manager.closeAgent(snapshot.id);
  const resumed = await manager.resumeAgentFromPersistence(handle, { cwd: workdir }, snapshot.id);
  expect(client.resumeLaunchContext?.env).toEqual(expectedEnv);
  expect(resumed.workspaceId).toBe("ws-agent-home");
  expect((await storage.get(snapshot.id))?.workspaceId).toBe("ws-agent-home");

  // Each restart reads what the previous resume stored.
  client.resumeLaunchContext = undefined;
  await manager.closeAgent(snapshot.id);
  await manager.resumeAgentFromPersistence(handle, { cwd: workdir }, snapshot.id);
  expect(client.resumeLaunchContext?.env).toEqual(expectedEnv);
});

test("gates project-resource approval by trusted workspaceId across session boundaries", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-project-trust-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);

  class ProjectTrustSession extends TestAgentSession {
    override describePersistence(): AgentPersistenceHandle {
      return { provider: "pi", sessionId: this.id };
    }
  }

  class ProjectTrustCaptureClient extends TestAgentClient {
    constructor() {
      super("pi");
    }

    readonly launchContexts: AgentLaunchContext[] = [];

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.launchContexts.push(launchContext ?? {});
      return new ProjectTrustSession(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.launchContexts.push(launchContext ?? {});
      return new ProjectTrustSession({
        provider: this.provider,
        cwd: config?.cwd ?? (handle.metadata?.cwd as string) ?? process.cwd(),
      });
    }

    override async importSession(
      input: ImportProviderSessionInput,
      context: ImportProviderSessionContext,
    ) {
      this.launchContexts.push(context.launchContext ?? {});
      return {
        session: new ProjectTrustSession(context.config),
        config: context.storedConfig,
        persistence: {
          provider: this.provider,
          sessionId: input.providerHandleId,
          nativeHandle: input.providerHandleId,
        },
        timeline: [],
      };
    }
  }

  const client = new ProjectTrustCaptureClient();
  const manager = new AgentManager({
    clients: { pi: client },
    registry: storage,
    resolveWorkspaceProjectResourceApproval: async (workspaceId) => workspaceId === "trusted",
    logger,
  });

  const trusted = await manager.createAgent({ provider: "pi", cwd: workdir }, undefined, {
    workspaceId: "trusted",
    approveProjectResources: true,
  });
  const untrusted = await manager.createAgent({ provider: "pi", cwd: workdir }, undefined, {
    workspaceId: "untrusted",
    approveProjectResources: true,
  });

  expect(client.launchContexts[0]?.approveProjectResources).toBe(true);
  expect(client.launchContexts[1]?.approveProjectResources).toBeUndefined();
  expect(trusted.config).not.toHaveProperty("approveProjectResources");

  const resumed = await manager.resumeAgentFromPersistence(
    trusted.persistence!,
    undefined,
    undefined,
    { workspaceId: "trusted", approveProjectResources: true },
  );
  expect(client.launchContexts[2]?.approveProjectResources).toBe(true);

  const reloaded = await manager.reloadAgentSession(untrusted.id);
  expect(client.launchContexts[3]?.approveProjectResources).toBeUndefined();

  const imported = await manager.importProviderSession({
    provider: "pi",
    providerHandleId: "imported-untrusted",
    cwd: workdir,
    workspaceId: "untrusted",
  });
  expect(client.launchContexts[4]?.approveProjectResources).toBeUndefined();

  const firstSessionId = "00000000-0000-4000-8000-000000000495";
  const record = (await storage.get(trusted.id))!;
  await storage.upsert({ ...record, id: firstSessionId, persistence: null });
  const firstSession = await manager.createAgentFromRecord(firstSessionId);
  expect(client.launchContexts[5]?.approveProjectResources).toBe(true);
  await firstSession.session.close();

  await trusted.session.close();
  await untrusted.session.close();
  await resumed.session.close();
  await reloaded.session.close();
  await imported.session.close();
  rmSync(workdir, { recursive: true, force: true });
});

test("starts a configured Pi provider with project resources in a trusted workspace", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "derived-pi-project-trust-"));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  const cli = join(cwd, "pi-cli.cjs");
  writeFileSync(
    cli,
    `const { createInterface } = require("node:readline");
const state = {
  sessionId: "test-session",
  thinkingLevel: "off",
  isStreaming: false,
  isCompacting: false,
  messageCount: 0,
  pendingMessageCount: 0,
};
const commands = process.argv.includes("--approve")
  ? [{ name: "skill:project", source: "skill" }]
  : [];
createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, type } = JSON.parse(line);
  const data = type === "get_state" ? state : { commands };
  console.log(JSON.stringify({ id, type: "response", command: type, success: true, data }));
});`,
  );
  const providers = buildProviderRegistry(logger, {
    providerOverrides: {
      "project-pi": { extends: "pi", label: "Project Pi", command: [process.execPath, cli] },
    },
  });
  const manager = new AgentManager({
    clients: { "project-pi": providers["project-pi"]!.createClient(logger) },
    resolveWorkspaceProjectResourceApproval: async (id) => id === "trusted",
    logger,
  });
  const agent = await manager.createAgent({ provider: "project-pi", cwd }, undefined, {
    workspaceId: "trusted",
    approveProjectResources: true,
  });
  try {
    await expect(agent.session.listCommands!()).resolves.toContainEqual(
      expect.objectContaining({ name: "skill:project" }),
    );
  } finally {
    await manager.closeAgent(agent.id);
  }
});

test("propagates workspace-trust resolution failures instead of launching unapproved", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-project-trust-error-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);

  const manager = new AgentManager({
    clients: { pi: new TestAgentClient("pi") },
    registry: storage,
    resolveWorkspaceProjectResourceApproval: async () => {
      throw new Error("workspace registry unavailable");
    },
    logger,
  });

  await expect(
    manager.createAgent({ provider: "pi", cwd: workdir }, undefined, {
      workspaceId: "some-workspace",
      approveProjectResources: true,
    }),
  ).rejects.toThrow("workspace registry unavailable");

  rmSync(workdir, { recursive: true, force: true });
});

test("createAgent passes persistSession to provider create options", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    lastCreateOptions: AgentCreateSessionOptions | undefined;

    override async createSession(
      config: AgentSessionConfig,
      _launchContext?: AgentLaunchContext,
      options?: AgentCreateSessionOptions,
    ): Promise<AgentSession> {
      this.lastCreateOptions = options;
      return new TestAgentSession(config);
    }
  }

  const client = new CaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000104",
  });

  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { persistSession: false, workspaceId: undefined },
  );

  expect(client.lastCreateOptions).toEqual({ persistSession: false });

  rmSync(workdir, { recursive: true, force: true });
});

test("createAgent persists workspaceId on the stored record and emits it in the snapshot", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-0000000000a1",
  });

  try {
    const agent = await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: "wks_owner" },
    );

    expect(agent.workspaceId).toBe("wks_owner");
    expect(toAgentPayload(agent).workspaceId).toBe("wks_owner");

    const record = await storage.get(agent.id);
    expect(record?.workspaceId).toBe("wks_owner");
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("createAgent injects paseo MCP server only into provider launch config", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    lastConfig: AgentSessionConfig | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.lastConfig = config;
      return new McpCapableTestAgentSession(config);
    }
  }

  const client = new CaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    idFactory: () => "00000000-0000-4000-8000-000000000103",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      mcpServers: {
        custom: {
          type: "stdio",
          command: "custom-mcp",
        },
      },
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.config.mcpServers).toEqual({
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });
  expect(client.lastConfig?.mcpServers).toEqual({
    paseo: {
      type: "http",
      url: "http://127.0.0.1:6767/_internal/mcp/agents",
      headers: { Authorization: `Bearer ${manager.getAgentMcpToken(snapshot.id)}` },
    },
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });

  const stored = await storage.get(snapshot.id);
  expect(stored?.config?.mcpServers).toEqual({
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });
});

test("createAgent closes and rejects a provider session that cannot honor MCP servers", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let sessionClosed = false;
  let promptStarted = false;

  class UnsupportedMcpSession extends TestAgentSession {
    override async run(): Promise<AgentRunResult> {
      promptStarted = true;
      return super.run();
    }

    override async startTurn(): Promise<{ turnId: string }> {
      promptStarted = true;
      return super.startTurn();
    }

    override async close(): Promise<void> {
      sessionClosed = true;
    }
  }

  class UnsupportedMcpClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
    };

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new UnsupportedMcpSession(config);
    }
  }

  const agentId = "00000000-0000-4000-8000-000000000107";
  const manager = new AgentManager({
    clients: { codex: new UnsupportedMcpClient() },
    registry: storage,
    logger,
    idFactory: () => agentId,
  });

  try {
    await expect(
      manager.createAgent(
        {
          provider: "codex",
          cwd: workdir,
          mcpServers: {
            hub: {
              type: "http",
              url: "http://127.0.0.1:3000/api/executions/test/mcp",
            },
          },
        },
        undefined,
        { workspaceId: undefined },
      ),
    ).rejects.toThrow("Provider 'codex' does not support MCP servers");

    expect(sessionClosed).toBe(true);
    expect(promptStarted).toBe(false);
    expect(manager.getAgent(agentId)).toBeNull();
    expect(await storage.get(agentId)).toBeNull();
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("resumeAgentFromPersistence closes and rejects a session that cannot honor external MCP", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const replacement = new CloseRecordingTestAgentSession({ provider: "codex", cwd: workdir });

  class UnsupportedResumeClient extends TestAgentClient {
    override async resumeSession(): Promise<AgentSession> {
      return replacement;
    }
  }

  const agentId = "00000000-0000-4000-8000-000000000108";
  const manager = new AgentManager({
    clients: { codex: new UnsupportedResumeClient() },
    registry: storage,
    logger,
  });
  const handle: AgentPersistenceHandle = {
    provider: "codex",
    sessionId: "persist-unsupported-mcp",
    metadata: { cwd: workdir },
  };

  try {
    await expect(
      manager.resumeAgentFromPersistence(
        handle,
        {
          cwd: workdir,
          mcpServers: {
            hub: { type: "http", url: "https://hub.test/mcp/executions/resume" },
          },
        },
        agentId,
      ),
    ).rejects.toThrow("Provider 'codex' does not support MCP servers");

    expect(replacement.closed).toBe(true);
    expect(manager.getAgent(agentId)).toBeNull();
    expect(await storage.get(agentId)).toBeNull();
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("reloadAgentSession preserves the live session when its replacement cannot honor external MCP", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const original = new CloseRecordingTestAgentSession({ provider: "codex", cwd: workdir });
  const replacement = new CloseRecordingTestAgentSession({ provider: "codex", cwd: workdir });

  class UnsupportedReloadClient extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return original;
    }

    override async resumeSession(): Promise<AgentSession> {
      return replacement;
    }
  }

  let paseoToolPolicy = { disabledTools: ["list_agents"] };
  const manager = new AgentManager({
    clients: { codex: new UnsupportedReloadClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
    resolvePaseoToolPolicy: () => paseoToolPolicy,
  });

  try {
    const created = await manager.createAgent(
      { provider: "codex", cwd: workdir },
      "00000000-0000-4000-8000-000000000109",
      { workspaceId: undefined },
    );
    paseoToolPolicy = { disabledTools: ["create_agent"] };

    await expect(
      manager.reloadAgentSession(created.id, {
        mcpServers: {
          hub: { type: "http", url: "https://hub.test/mcp/executions/reload" },
        },
      }),
    ).rejects.toThrow("Provider 'codex' does not support MCP servers");

    expect(replacement.closed).toBe(false);
    expect(original.closed).toBe(false);
    expect(manager.getAgent(created.id)?.session).toBe(original);
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
    expect(manager.getPaseoToolPolicy(created.id)).toEqual({
      disabledTools: ["list_agents"],
    });
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("createAgent passes native Paseo tools through launch context without internal MCP", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  const paseoTools: PaseoToolCatalog = {
    tools: new Map(),
    getTool: () => undefined,
    executeTool: async () => {
      throw new Error("No tools registered in test catalog");
    },
  };

  class NativeToolsClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsNativePaseoTools: true,
    };
    lastConfig: AgentSessionConfig | null = null;
    lastLaunchContext: AgentLaunchContext | undefined;

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.lastConfig = config;
      this.lastLaunchContext = launchContext;
      return new McpCapableTestAgentSession(config);
    }
  }

  const client = new NativeToolsClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    paseoToolCatalogFactory: () => paseoTools,
    idFactory: () => "00000000-0000-4000-8000-000000000106",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      mcpServers: {
        custom: {
          type: "stdio",
          command: "custom-mcp",
        },
      },
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(client.lastLaunchContext?.paseoTools).toBe(paseoTools);
  expect(client.lastConfig?.mcpServers).toEqual({
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });
  expect(snapshot.config.mcpServers).toEqual({
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });

  const stored = await storage.get(snapshot.id);
  expect(stored?.config?.mcpServers).toEqual({
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });
});

test("createAgent and resumeAgent mint zero MCP tokens for native Paseo tools, custom paseo servers, and internal sessions", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  const paseoTools: PaseoToolCatalog = {
    tools: new Map(),
    getTool: () => undefined,
    executeTool: async () => {
      throw new Error("No tools registered in test catalog");
    },
  };

  class PersistableMcpSession extends McpCapableTestAgentSession {
    override readonly provider: AgentProvider;

    constructor(config: AgentSessionConfig) {
      super(config);
      this.provider = config.provider;
    }

    override describePersistence(): AgentPersistenceHandle {
      return {
        provider: this.provider,
        sessionId: this.id,
        metadata: { cwd: workdir },
      };
    }
  }

  class NativeToolsClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsNativePaseoTools: true,
    };
    readonly configs: AgentSessionConfig[] = [];
    readonly launchContexts: Array<AgentLaunchContext | undefined> = [];

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.configs.push(config);
      this.launchContexts.push(launchContext);
      return new PersistableMcpSession(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      const config = {
        provider: handle.provider,
        cwd: workdir,
        ...overrides,
      } as AgentSessionConfig;
      this.configs.push(config);
      this.launchContexts.push(launchContext);
      return new PersistableMcpSession(config);
    }
  }

  class HttpMcpClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
    };
    readonly configs: AgentSessionConfig[] = [];

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.configs.push(config);
      return new PersistableMcpSession(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      const config = {
        provider: handle.provider,
        cwd: workdir,
        ...overrides,
      } as AgentSessionConfig;
      this.configs.push(config);
      return new PersistableMcpSession(config);
    }
  }

  class TrackingTokenRegistry extends AgentMcpTokenRegistry {
    issuedAgentIds: string[] = [];

    override issue(agentId: string): string {
      this.issuedAgentIds.push(agentId);
      return super.issue(agentId);
    }
  }

  const client = new NativeToolsClient("claude");
  const codexClient = new HttpMcpClient("codex");
  const mcpTokenRegistry = new TrackingTokenRegistry();
  let nextId = 1;
  const manager = new AgentManager({
    clients: { claude: client, codex: codexClient },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    mcpTokenRegistry,
    paseoToolCatalogFactory: () => paseoTools,
    idFactory: () => `00000000-0000-4000-8000-00000000030${nextId++}`,
  });

  try {
    const regular = await manager.createAgent({ provider: "claude", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    expect(client.launchContexts[0]?.paseoTools).toBe(paseoTools);
    expect(client.configs[0]?.mcpServers).toBeUndefined();
    expect(manager.getAgentMcpToken(regular.id)).toBeNull();
    expect(mcpTokenRegistry.issuedAgentIds).toEqual([]);

    // User-configured mcpServers.paseo suppresses native Paseo tools and stays intact.
    const customPaseoServer = { type: "http" as const, url: "http://127.0.0.1:9999/custom-paseo" };
    const withCustomPaseo = await manager.createAgent(
      {
        provider: "claude",
        cwd: workdir,
        mcpServers: { paseo: customPaseoServer },
      },
      undefined,
      { workspaceId: undefined },
    );
    expect(client.launchContexts[1]?.paseoTools).toBeUndefined();
    expect(client.configs[1]?.mcpServers).toEqual({ paseo: customPaseoServer });
    expect(manager.getAgentMcpToken(withCustomPaseo.id)).toBeNull();
    expect(mcpTokenRegistry.issuedAgentIds).toEqual([]);

    const internal = await manager.createAgent(
      { provider: "claude", cwd: workdir, internal: true },
      undefined,
      { workspaceId: undefined },
    );
    expect(client.launchContexts[2]?.paseoTools).toBeUndefined();
    expect(client.configs[2]?.mcpServers).toBeUndefined();
    expect(manager.getAgentMcpToken(internal.id)).toBeNull();
    expect(mcpTokenRegistry.issuedAgentIds).toEqual([]);

    // Resuming an internal agent whose stored record has internal: true (without repeating
    // internal in overrides or options) skips both native and HTTP Paseo tools.
    await storage.flush();
    const templateRecord = await storage.get(regular.id);
    if (!templateRecord) {
      throw new Error("Expected stored record for regular agent");
    }
    const resumedNativeId = "00000000-0000-4000-8000-000000000391";
    const resumedNativeHandle: AgentPersistenceHandle = {
      provider: "claude",
      sessionId: "internal-native-session",
      metadata: { cwd: workdir },
    };
    await storage.upsert({
      ...templateRecord,
      id: resumedNativeId,
      provider: "claude",
      internal: true,
      persistence: resumedNativeHandle,
    });
    await manager.resumeAgentFromPersistence(
      resumedNativeHandle,
      { cwd: workdir },
      resumedNativeId,
      { workspaceId: undefined },
    );
    expect(client.launchContexts[3]?.paseoTools).toBeUndefined();
    expect(client.configs[3]?.mcpServers).toBeUndefined();
    expect(manager.getAgentMcpToken(resumedNativeId)).toBeNull();

    const resumedHttpId = "00000000-0000-4000-8000-000000000392";
    const resumedHttpHandle: AgentPersistenceHandle = {
      provider: "codex",
      sessionId: "internal-http-session",
      metadata: { cwd: workdir },
    };
    await storage.upsert({
      ...templateRecord,
      id: resumedHttpId,
      provider: "codex",
      internal: true,
      persistence: resumedHttpHandle,
    });
    await manager.resumeAgentFromPersistence(resumedHttpHandle, { cwd: workdir }, resumedHttpId, {
      workspaceId: undefined,
    });
    expect(codexClient.configs.at(-1)?.mcpServers).toBeUndefined();
    expect(manager.getAgentMcpToken(resumedHttpId)).toBeNull();
    expect(mcpTokenRegistry.issuedAgentIds).toEqual([]);
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("createAgent allows best-effort internal MCP when the provider session reports no support", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    lastConfig: AgentSessionConfig | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.lastConfig = config;
      return new TestAgentSession(config);
    }
  }

  const client = new CaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    idFactory: () => "00000000-0000-4000-8000-000000000104",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const token = manager.getAgentMcpToken(snapshot.id);
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(client.lastConfig?.mcpServers?.paseo).toEqual({
    type: "http",
<<<<<<< HEAD
    url: `http://127.0.0.1:6767/mcp/agents?callerAgentId=${snapshot.id}`,
    headers: { Authorization: `Bearer ${agentMcpToken("cap-token", snapshot.id)}` },
=======
    url: "http://127.0.0.1:6767/_internal/mcp/agents",
    headers: { Authorization: `Bearer ${token!}` },
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  });

  rmSync(workdir, { recursive: true, force: true });
});

test("createAgent skips injecting internal Paseo MCP server and minting a token for internal sessions", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    configs: AgentSessionConfig[] = [];

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.configs.push(config);
      return new McpCapableTestAgentSession(config);
    }
  }

  const client = new CaptureClient();
  let nextId = 1;
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/mcp/agents",
    idFactory: () => `00000000-0000-4000-8000-00000000020${nextId++}`,
  });

  try {
    const internalBare = await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
        internal: true,
      },
      undefined,
      { workspaceId: undefined },
    );

    expect(manager.getAgentMcpToken(internalBare.id)).toBeNull();
    expect(client.configs[0]?.mcpServers).toBeUndefined();

    const internalWithCustomMcp = await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
        internal: true,
        mcpServers: {
          custom: {
            type: "stdio",
            command: "custom-mcp",
          },
        },
      },
      undefined,
      { workspaceId: undefined },
    );

    expect(manager.getAgentMcpToken(internalWithCustomMcp.id)).toBeNull();
    expect(client.configs[1]?.mcpServers).toEqual({
      custom: {
        type: "stdio",
        command: "custom-mcp",
      },
    });
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("uses each provider's current policy for new sessions and snapshots it by agent", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const policies = new Map<AgentProvider, { enabled?: boolean; disabledTools?: string[] }>([
    ["codex", { disabledTools: ["list_agents"] }],
    ["claude", { enabled: false }],
  ]);

  class CaptureClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsNativePaseoTools: true,
    };
    readonly launchContexts: AgentLaunchContext[] = [];
    readonly configs: AgentSessionConfig[] = [];

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.configs.push(config);
      if (launchContext) this.launchContexts.push(launchContext);
      return new TestAgentSession(config);
    }
  }

  const codex = new CaptureClient("codex");
  const claude = new CaptureClient("claude");
  const policyInputs: Array<{ callerAgentId?: string; paseoToolPolicy?: unknown }> = [];
  const paseoTools: PaseoToolCatalog = {
    tools: new Map(),
    getTool: () => undefined,
    executeTool: async () => {
      throw new Error("No tools registered in test catalog");
    },
  };
  const manager = new AgentManager({
    clients: { codex, claude },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    resolvePaseoToolPolicy: (provider) => policies.get(provider),
    paseoToolCatalogFactory: async (context) => {
      policyInputs.push(context);
      return paseoTools;
    },
  });

  const codexAgent = await manager.createAgent(
    { provider: "codex", cwd: workdir },
    "00000000-0000-4000-8000-000000000107",
    { workspaceId: undefined },
  );
  const claudeAgent = await manager.createAgent(
    { provider: "claude", cwd: workdir },
    "00000000-0000-4000-8000-000000000108",
    { workspaceId: undefined },
  );

  expect(policyInputs).toEqual([
    { callerAgentId: codexAgent.id, paseoToolPolicy: { disabledTools: ["list_agents"] } },
  ]);
  expect(codex.launchContexts[0]?.paseoTools).toBe(paseoTools);
  expect(claude.launchContexts[0]?.paseoTools).toBeUndefined();
  expect(codex.configs[0]?.mcpServers?.paseo).toBeUndefined();
  expect(claude.configs[0]?.mcpServers).toBeUndefined();
  expect(manager.getPaseoToolPolicy(codexAgent.id)).toEqual({
    disabledTools: ["list_agents"],
  });
  expect(manager.getPaseoToolPolicy(claudeAgent.id)).toEqual({ enabled: false });

  policies.set("codex", { disabledTools: ["create_agent"] });
  const nextCodexAgent = await manager.createAgent(
    { provider: "codex", cwd: workdir },
    "00000000-0000-4000-8000-000000000111",
    { workspaceId: undefined },
  );

  expect(manager.getPaseoToolPolicy(codexAgent.id)).toEqual({
    disabledTools: ["list_agents"],
  });
  expect(manager.getPaseoToolPolicy(nextCodexAgent.id)).toEqual({
    disabledTools: ["create_agent"],
  });
  expect(policyInputs).toEqual([
    { callerAgentId: codexAgent.id, paseoToolPolicy: { disabledTools: ["list_agents"] } },
    {
      callerAgentId: nextCodexAgent.id,
      paseoToolPolicy: { disabledTools: ["create_agent"] },
    },
  ]);

  await manager.archiveAgent(claudeAgent.id);
  expect(manager.getPaseoToolPolicy(claudeAgent.id)).toBeUndefined();

  rmSync(workdir, { recursive: true, force: true });
});

test("keeps the global Paseo-tools gate outside provider policy and MCP injection", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);

  class McpClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
    };
    lastConfig: AgentSessionConfig | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.lastConfig = config;
      return new TestAgentSession(config);
    }
  }

  const enabledClient = new McpClient();
  const enabledManager = new AgentManager({
    clients: { codex: enabledClient },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    resolvePaseoToolPolicy: () => ({ disabledTools: ["list_agents"] }),
  });
  const enabledAgent = await enabledManager.createAgent(
    { provider: "codex", cwd: workdir },
    "00000000-0000-4000-8000-000000000109",
    { workspaceId: undefined },
  );

  expect(enabledClient.lastConfig?.mcpServers?.paseo).toEqual({
    type: "http",
    url: "http://127.0.0.1:6767/_internal/mcp/agents",
    headers: { Authorization: `Bearer ${enabledManager.getAgentMcpToken(enabledAgent.id)}` },
  });

  const disabledClient = new McpClient();
  let catalogFactoryCalls = 0;
  const disabledManager = new AgentManager({
    clients: { codex: disabledClient },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    paseoToolsEnabled: false,
    resolvePaseoToolPolicy: () => ({ enabled: true }),
    paseoToolCatalogFactory: () => {
      catalogFactoryCalls += 1;
      return paseoTools;
    },
  });
  const disabledAgent = await disabledManager.createAgent(
    { provider: "codex", cwd: workdir },
    "00000000-0000-4000-8000-000000000110",
    { workspaceId: undefined },
  );

  expect(disabledClient.lastConfig?.mcpServers).toBeUndefined();
  expect(catalogFactoryCalls).toBe(0);
  expect(disabledManager.getPaseoToolPolicy(disabledAgent.id)).toEqual({ enabled: false });

  rmSync(workdir, { recursive: true, force: true });
});

test("voice-only delivery injects internal paseo MCP and native voiceOnly catalog even when Paseo tools are disabled", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const voiceActiveAgents = new Set<string>();

  class VoiceMcpSession extends McpCapableTestAgentSession {
    override readonly provider: AgentProvider;

    constructor(config: AgentSessionConfig) {
      super(config);
      this.provider = config.provider;
    }

    override describePersistence(): AgentPersistenceHandle {
      return {
        provider: this.provider,
        sessionId: this.id,
        metadata: { cwd: workdir },
      };
    }
  }

  class VoiceMcpClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
    };
    readonly configs: AgentSessionConfig[] = [];
    readonly launchContexts: Array<AgentLaunchContext | undefined> = [];

    override async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.configs.push(config);
      this.launchContexts.push(launchContext);
      return new VoiceMcpSession(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      const config = {
        provider: handle.provider,
        cwd: workdir,
        ...overrides,
      } as AgentSessionConfig;
      this.configs.push(config);
      this.launchContexts.push(launchContext);
      return new VoiceMcpSession(config);
    }
  }

  class VoiceNativeClient extends VoiceMcpClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsNativePaseoTools: true,
    };
  }

  const speakCatalog: PaseoToolCatalog = {
    tools: new Map([
      [
        "speak",
        {
          name: "speak",
          description: "Speak text",
          handler: async () => ({ content: [], structuredContent: { ok: true } }),
        },
      ],
    ]),
    getTool: (name) => (name === "speak" ? speakCatalog.tools.get("speak") : undefined),
    executeTool: async () => ({ content: [], structuredContent: { ok: true } }),
  };

  const mcpClient = new VoiceMcpClient("claude");
  const nativeClient = new VoiceNativeClient("opencode");
  const catalogCalls: Array<{
    callerAgentId?: string;
    paseoToolPolicy?: unknown;
    voiceOnly?: boolean;
  }> = [];

  const manager = new AgentManager({
    clients: { claude: mcpClient, opencode: nativeClient },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    paseoToolsEnabled: false,
    hasActiveVoiceTools: (agentId) => voiceActiveAgents.has(agentId),
    paseoToolCatalogFactory: (context) => {
      catalogCalls.push(context);
      return speakCatalog;
    },
  });

  try {
    const claudeAgent = await manager.createAgent(
      { provider: "claude", cwd: workdir },
      "00000000-0000-4000-8000-000000000201",
      { workspaceId: undefined },
    );
    const opencodeAgent = await manager.createAgent(
      { provider: "opencode", cwd: workdir },
      "00000000-0000-4000-8000-000000000202",
      { workspaceId: undefined },
    );

    // Non-voice sessions receive zero Paseo MCP servers and zero native Paseo tools.
    expect(mcpClient.configs.at(-1)?.mcpServers).toBeUndefined();
    expect(nativeClient.configs.at(-1)?.mcpServers).toBeUndefined();
    expect(nativeClient.launchContexts.at(-1)?.paseoTools).toBeUndefined();
    expect(catalogCalls).toEqual([]);

    // Enabling voice mode on MCP provider injects loopback paseo MCP.
    voiceActiveAgents.add(claudeAgent.id);
    await manager.reloadAgentSession(
      claudeAgent.id,
      { systemPrompt: "voice prompt" },
      { requireVoiceSpeak: true },
    );
    const voiceToken = manager.getAgentMcpToken(claudeAgent.id);
    expect(voiceToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(mcpClient.configs.at(-1)?.mcpServers?.paseo).toEqual({
      type: "http",
      url: "http://127.0.0.1:6767/_internal/mcp/agents",
      headers: { Authorization: `Bearer ${voiceToken!}` },
    });

    // Enabling voice mode on native-tools provider builds a voiceOnly catalog with speak only.
    voiceActiveAgents.add(opencodeAgent.id);
    await manager.reloadAgentSession(
      opencodeAgent.id,
      { systemPrompt: "voice prompt" },
      { requireVoiceSpeak: true },
    );
    expect(catalogCalls).toEqual([
      {
        callerAgentId: opencodeAgent.id,
        paseoToolPolicy: { enabled: false },
        voiceOnly: true,
      },
    ]);
    expect(nativeClient.launchContexts.at(-1)?.paseoTools).toBe(speakCatalog);
    expect(nativeClient.configs.at(-1)?.mcpServers?.paseo).toBeUndefined();

    // Disabling voice mode removes paseo MCP again.
    voiceActiveAgents.delete(claudeAgent.id);
    await manager.reloadAgentSession(claudeAgent.id, { systemPrompt: "normal prompt" });
    expect(mcpClient.configs.at(-1)?.mcpServers).toBeUndefined();
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("reloadAgentSession rejects voice mode when the session cannot mount speak and preserves the live session", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class PiNoMcpSession extends CloseRecordingTestAgentSession {
    override readonly provider = "pi" as const;

    override describePersistence(): AgentPersistenceHandle {
      return {
        provider: "pi",
        sessionId: this.id,
        metadata: { cwd: workdir },
      };
    }
  }
  const original = new PiNoMcpSession({ provider: "pi", cwd: workdir });
  const reopened = new PiNoMcpSession({ provider: "pi", cwd: workdir });
  let voiceActive = false;

  class NoMcpPiClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: false,
      supportsNativePaseoTools: false,
    };

    override async createSession(): Promise<AgentSession> {
      return original;
    }

    override async resumeSession(): Promise<AgentSession> {
      return reopened;
    }
  }

  class StdioOnlyAcpSession extends CloseRecordingTestAgentSession {
    override readonly provider = "acp-stdio" as const;
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
      supportsHttpMcpServers: false,
    };

    override describePersistence(): AgentPersistenceHandle {
      return {
        provider: "acp-stdio",
        sessionId: this.id,
        metadata: { cwd: workdir },
      };
    }
  }

  const acpOriginal = new StdioOnlyAcpSession({ provider: "acp-stdio", cwd: workdir });
  const acpReopened = new StdioOnlyAcpSession({ provider: "acp-stdio", cwd: workdir });

  class StdioOnlyAcpClient extends TestAgentClient {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
    };

    override async createSession(): Promise<AgentSession> {
      return acpOriginal;
    }

    override async resumeSession(): Promise<AgentSession> {
      return acpReopened;
    }
  }

  const manager = new AgentManager({
    clients: {
      pi: new NoMcpPiClient("pi"),
      "acp-stdio": new StdioOnlyAcpClient("acp-stdio"),
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    paseoToolsEnabled: false,
    hasActiveVoiceTools: () => voiceActive,
  });

  try {
    const created = await manager.createAgent(
      { provider: "pi", cwd: workdir, systemPrompt: "base prompt" },
      "00000000-0000-4000-8000-000000000203",
      { workspaceId: undefined },
    );
    voiceActive = true;

    await expect(
      manager.reloadAgentSession(
        created.id,
        { systemPrompt: "voice prompt" },
        { requireVoiceSpeak: true },
      ),
    ).rejects.toThrow(/speak/i);

    expect(original.closed).toBe(false);
    expect(reopened.closed).toBe(false);
    expect(manager.getAgent(created.id)?.session).toBe(original);
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
    const stored = await storage.get(created.id);
    expect(stored?.config?.systemPrompt).toBe("base prompt");

    // ACP with mcpCapabilities.http=false still launches with stdio MCP servers,
    // while rejecting voice mode cleanly without closing the live session.
    voiceActive = false;
    const acpAgent = await manager.createAgent(
      {
        provider: "acp-stdio",
        cwd: workdir,
        mcpServers: {
          local: { type: "stdio", command: "node", args: ["mcp.js"] },
        },
      },
      "00000000-0000-4000-8000-000000000204",
      { workspaceId: undefined },
    );
    expect(manager.getAgent(acpAgent.id)?.lifecycle).toBe("idle");

    voiceActive = true;
    await expect(
      manager.reloadAgentSession(
        acpAgent.id,
        { systemPrompt: "voice prompt" },
        { requireVoiceSpeak: true },
      ),
    ).rejects.toThrow(/speak/i);
    expect(acpOriginal.closed).toBe(false);
    expect(acpReopened.closed).toBe(false);
    expect(manager.getAgent(acpAgent.id)?.session).toBe(acpOriginal);
    expect(manager.getAgent(acpAgent.id)?.lifecycle).toBe("idle");
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("resumeAgentFromPersistence replaces stored internal paseo MCP with current runtime URL", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new McpCapableTestAgentClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6768/_internal/mcp/agents",
    idFactory: () => "00000000-0000-4000-8000-000000000105",
  });
  const handle: AgentPersistenceHandle = {
    provider: "codex",
    sessionId: "session-123",
    metadata: {
      cwd: workdir,
    },
  };

  const snapshot = await manager.resumeAgentFromPersistence(handle, {
    cwd: workdir,
    mcpServers: {
      paseo: {
        type: "http",
        url: "http://127.0.0.1:6767/mcp/agents?callerAgentId=stale-agent",
      },
      custom: {
        type: "stdio",
        command: "custom-mcp",
      },
    },
  });

  expect(client.resumeOverrides[0]?.mcpServers).toEqual({
    paseo: {
      type: "http",
      url: "http://127.0.0.1:6768/_internal/mcp/agents",
      headers: { Authorization: `Bearer ${manager.getAgentMcpToken(snapshot.id)}` },
    },
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });
  expect(snapshot.config.mcpServers).toEqual({
    custom: {
      type: "stdio",
      command: "custom-mcp",
    },
  });
});

test("resumeAgentFromPersistence drops stored internal paseo MCP when runtime injection is disabled", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new TestAgentClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });
  const handle: AgentPersistenceHandle = {
    provider: "codex",
    sessionId: "session-123",
    metadata: {
      cwd: workdir,
    },
  };

  const snapshot = await manager.resumeAgentFromPersistence(handle, {
    cwd: workdir,
    mcpServers: {
      paseo: {
        type: "http",
        url: "http://127.0.0.1:6767/mcp/agents?callerAgentId=stale-agent",
      },
    },
  });

  expect(client.resumeOverrides[0]?.mcpServers).toBeUndefined();
  expect(snapshot.config.mcpServers).toBeUndefined();
});

test("createAgent preserves a user-provided paseo MCP config", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CaptureClient extends TestAgentClient {
    lastConfig: AgentSessionConfig | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.lastConfig = config;
      return new McpCapableTestAgentSession(config);
    }
  }

  const client = new CaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    mcpBaseUrl: "http://127.0.0.1:6767/_internal/mcp/agents",
    idFactory: () => "00000000-0000-4000-8000-000000000104",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      mcpServers: {
        paseo: {
          type: "http",
          url: "https://example.com/custom-paseo",
        },
      },
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.config.mcpServers).toEqual({
    paseo: {
      type: "http",
      url: "https://example.com/custom-paseo",
    },
  });
  expect(client.lastConfig?.mcpServers).toEqual(snapshot.config.mcpServers);
});

test("createAgent fails when cwd does not exist", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  await expect(
    manager.createAgent(
      {
        provider: "codex",
        cwd: join(workdir, "does-not-exist"),
      },
      undefined,
      { workspaceId: undefined },
    ),
  ).rejects.toThrow("Working directory does not exist");
});

test("createAgent reports configured providers when provider is unknown", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  await expect(
    manager.createAgent(
      {
        provider: "missing-provider",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    ),
  ).rejects.toThrow("Unknown provider 'missing-provider'. Configured providers: codex.");
});

test("createAgent reports available providers when selected provider is unavailable", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class UnavailableCodexClient extends TestAgentClient {
    override async isAvailable(): Promise<boolean> {
      return false;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new UnavailableCodexClient(),
      claude: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  await expect(
    manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    ),
  ).rejects.toThrow(
    "Provider 'codex' is not available. Available providers: claude. Use one of those providers, or install/configure 'codex'.",
  );
});

test("createAgent rejects a disabled provider without creating a session", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class DisabledCodexClient extends TestAgentClient {
    createSessionCalls = 0;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      return await super.createSession(config);
    }
  }

  const disabledClient = new DisabledCodexClient();
  const providerDefinitions = {
    codex: {
      enabled: false,
    },
  } satisfies Partial<Record<AgentProvider, Pick<ProviderDefinition, "enabled">>>;
  const manager = new AgentManager({
    clients: {
      codex: disabledClient,
    },
    providerDefinitions,
    registry: storage,
    logger,
  });

  await expect(
    manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    ),
  ).rejects.toThrow("Provider 'codex' is disabled");
  expect(disabledClient.createSessionCalls).toBe(0);
  expect(await storage.listAll()).toHaveLength(0);
});

test("updateProviderRegistry re-enables a previously disabled provider", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new TestAgentClient();
  const manager = new AgentManager({
    clients: { codex: client },
    providerDefinitions: {
      codex: { enabled: false },
    },
    registry: storage,
    logger,
  });

  await expect(
    manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    }),
  ).rejects.toThrow("Provider 'codex' is disabled");

  manager.updateProviderRegistry({
    providerDefinitions: { codex: { enabled: true } },
    clients: { codex: client },
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  expect(snapshot.config.provider).toBe("codex");
});

test("updateProviderRegistry disables a previously enabled provider", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new TestAgentClient();
  const manager = new AgentManager({
    clients: { codex: client },
    providerDefinitions: {
      codex: { enabled: true },
    },
    registry: storage,
    logger,
  });

  manager.updateProviderRegistry({
    providerDefinitions: { codex: { enabled: false } },
    clients: { codex: client },
  });

  await expect(
    manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    }),
  ).rejects.toThrow("Provider 'codex' is disabled");
});

test("updateProviderRegistry registers a previously unknown provider", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {},
    providerDefinitions: {},
    registry: storage,
    logger,
  });

  expect(manager.getRegisteredProviderIds()).not.toContain("codex");

  manager.updateProviderRegistry({
    providerDefinitions: { codex: { enabled: true } },
    clients: { codex: new TestAgentClient() },
  });

  expect(manager.getRegisteredProviderIds()).toContain("codex");
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  expect(snapshot.config.provider).toBe("codex");
});

test("updateProviderRegistry removes providers omitted from the next registry", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const removedProvider = "zai-claude" as AgentProvider;
  class RemovedProviderClient extends TestAgentClient {
    createSessionCalls = 0;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.createSessionCalls += 1;
      return await super.createSession(config);
    }
  }

  const removedClient = new RemovedProviderClient();
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient(), [removedProvider]: removedClient },
    providerDefinitions: {
      codex: { enabled: true },
      [removedProvider]: { enabled: true },
    },
    registry: storage,
    logger,
  });

  expect(manager.getRegisteredProviderIds()).toContain(removedProvider);

  manager.updateProviderRegistry({
    providerDefinitions: { codex: { enabled: true } },
    clients: { codex: new TestAgentClient() },
  });

  expect(manager.getRegisteredProviderIds()).not.toContain(removedProvider);
  await expect(
    manager.createAgent({ provider: removedProvider, cwd: workdir }, undefined, {
      workspaceId: undefined,
    }),
  ).rejects.toThrow("Unknown provider 'zai-claude'");
  expect(removedClient.createSessionCalls).toBe(0);
});

test("retires loaded agents when their plugin provider is replaced", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-plugin-provider-reload-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const provider = "plugin-provider";

  class OriginalPluginClient extends TestAgentClient {
    session: CloseRecordingTestAgentSession | null = null;

    constructor() {
      super(provider);
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new CloseRecordingTestAgentSession(config);
      session.describePersistence = () => ({
        provider,
        sessionId: "plugin-session",
      });
      this.session = session;
      return session;
    }
  }

  const original = new OriginalPluginClient();
  const replacement = new TestAgentClient(provider);
  const manager = new AgentManager({
    clients: { [provider]: original },
    providerDefinitions: { [provider]: { enabled: true } },
    registry: storage,
    logger,
  });
  const created = await manager.createAgent({ provider, cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  try {
    manager.updateProviderRegistry({
      providerDefinitions: { [provider]: { enabled: true } },
      clients: { [provider]: replacement },
      retiredProviders: [provider],
    });

    await manager.waitForAgentClose(created.id);
    expect(original.session?.closed).toBe(true);
    expect(manager.getAgent(created.id)).toBeNull();

    const resumed = await ensureAgentLoaded(created.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    expect(resumed.id).toBe(created.id);
    expect(replacement.resumeOverrides).toEqual([
      expect.objectContaining({ cwd: workdir, provider }),
    ]);
  } finally {
    await manager.closeAgent(created.id).catch(() => undefined);
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a prompt after provider replacement reopens the stale session", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-prompt-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const provider = "plugin-provider";

  class StalePluginSession extends CloseRecordingTestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      throw new StaleProviderSessionError("stale-bridge");
    }
  }

  class StalePluginClient extends TestAgentClient {
    constructor() {
      super(provider);
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new StalePluginSession(config);
      session.describePersistence = () => ({
        provider,
        sessionId: "plugin-session",
      });
      return session;
    }
  }

  const staleClient = new StalePluginClient();
  const replacement = new ResumeTrackingTestAgentClient(provider);
  const manager = new AgentManager({
    clients: { [provider]: staleClient },
    providerDefinitions: { [provider]: { enabled: true } },
    registry: storage,
    logger,
  });
  const created = await manager.createAgent({ provider, cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  try {
    manager.updateProviderRegistry({
      providerDefinitions: { [provider]: { enabled: true } },
      clients: { [provider]: replacement },
    });

    const dispatch = await startAgentRun(manager, created.id, "continue after reload", logger, {
      runOptions: { clientMessageId: "stale-session-retry" },
    });
    expect(dispatch.disposition).toBe("turn_started");
    await replacement.waitForRetryStart();
    const result = await manager.waitForAgentEvent(created.id);
    expect(result.status).toBe("idle");
    expect(replacement.resumeOverrides).toHaveLength(1);
    const timeline = await manager.getTimeline(created.id);
    expect(timeline.filter((item) => item.type === "user_message")).toMatchObject([
      { text: "continue after reload", clientMessageId: "stale-session-retry" },
    ]);
    expect(
      timeline.some(
        (item) => item.type === "assistant_message" && item.text.includes("[System Error]"),
      ),
    ).toBe(false);
  } finally {
    await manager.closeAgent(created.id).catch(() => undefined);
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

/** Plugin sessions that report a changed launch from `markStale()` until the session reopens. */
function stalePluginSessions() {
  let stale = false;
  const sessions: PluginSessionsRuntime = {
    openSession: async (request) => {
      stale = false;
      return { ...request, tools: [], mcpServerOwners: {} };
    },
    sessionLaunched: () => {},
    sessionLaunchFailed: () => {},
    refreshSession: async () => ({ stale }),
    sessionTools: () => [],
    closeSession: () => {},
    callTool: async () => ({ isError: true, text: "No plugin tools" }),
  };
  return {
    sessions,
    markStale: () => {
      stale = true;
    },
  };
}

async function createPluginChangeHarness(canStopRuntime?: () => Promise<boolean>) {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-plugin-change-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const sessions: CloseRecordingTestAgentSession[] = [];
  class RecordingClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new CloseRecordingTestAgentSession(config);
      Object.assign(session, { canStopRuntime });
      sessions.push(session);
      return session;
    }
    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return this.createSession({ provider: "codex", cwd: workdir, ...config });
    }
  }
  const plugins = stalePluginSessions();
  const manager = new AgentManager({
    clients: { codex: new RecordingClient() },
    registry: storage,
    logger,
    pluginSessions: plugins.sessions,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  onTestFinished(async () => {
    await manager.closeAgent(agent.id);
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  return {
    manager,
    agentId: agent.id,
    markStale: plugins.markStale,
    firstSession: () => sessions[0],
    closedSessions: () => sessions.map((session) => session.closed),
    prompt: async (text: string) => {
      await startAgentRun(manager, agent.id, text, logger);
      await manager.waitForAgentEvent(agent.id);
    },
  };
}

const backgroundWorkEvents: Record<string, { started: AgentStreamEvent; ended: AgentStreamEvent }> =
  {
    "provider subagent": {
      started: {
        type: "provider_subagent",
        provider: "codex",
        event: { type: "upsert", id: "child-1", title: "Child", status: "running" },
      },
      ended: {
        type: "provider_subagent",
        provider: "codex",
        event: { type: "upsert", id: "child-1", title: "Child", status: "completed" },
      },
    },
    "background shell": {
      started: {
        type: "background_work",
        provider: "codex",
        items: [{ id: "bash-1", kind: "shell", description: "npm test" }],
      },
      ended: { type: "background_work", provider: "codex", items: [] },
    },
  };

test.each(Object.keys(backgroundWorkEvents))(
  "a plugin change that alters the launch reopens an agent with a running %s at the first prompt after it ends",
  async (kind) => {
    const { started, ended } = backgroundWorkEvents[kind];
    const h = await createPluginChangeHarness();
    const session = h.firstSession();
    const workIsActive = async () =>
      h.manager.listAgentBackgroundWork(h.agentId).length > 0 ||
      (await h.manager.listProviderSubagents(h.agentId)).some(
        (subagent) => subagent.status === "running",
      );

    session.pushEvent(started);
    await vi.waitFor(async () => expect(await workIsActive()).toBe(true));
    h.markStale();
    await h.prompt("while the work runs");

    expect(h.closedSessions()).toEqual([false]);
    expect(await workIsActive()).toBe(true);

    session.pushEvent(ended);
    await vi.waitFor(async () => expect(await workIsActive()).toBe(false));
    await h.prompt("after the work ended");

    expect(h.closedSessions()).toEqual([true, false]);
    await h.prompt("after the reopen");
    expect(h.closedSessions()).toEqual([true, false]);
  },
);

test("a plugin launch change waits for provider work absent from the background inventory", async () => {
  let safeToStop = false;
  const h = await createPluginChangeHarness(async () => safeToStop);

  h.markStale();
  await h.prompt("while provider work runs");
  expect(h.manager.listAgentBackgroundWork(h.agentId)).toEqual([]);
  expect(h.closedSessions()).toEqual([false]);

  safeToStop = true;
  await h.prompt("after provider work ends");
  expect(h.closedSessions()).toEqual([true, false]);
});

test("a failed provider safety probe keeps the session open and lets the prompt run", async () => {
  const h = await createPluginChangeHarness(async () => {
    throw new Error("Provider inventory is unavailable");
  });

  h.markStale();
  await h.prompt("while provider runtime safety is unknown");
  expect(h.closedSessions()).toEqual([false]);
});

test("a plugin change that alters the launch reopens an agent whose only background work is a heartbeat", async () => {
  const h = await createPluginChangeHarness();
  h.manager.setDaemonBackgroundWork({
    agentId: h.agentId,
    namespace: "heartbeat",
    id: "schedule-1",
    kind: "heartbeat",
    countsAsRunning: false,
    description: "Check build",
    startedAt: "2026-10-06T10:00:00.000Z",
    stop: async () => undefined,
  });
  expect(h.manager.listAgentBackgroundWork(h.agentId)).toHaveLength(1);

  h.markStale();
  await h.prompt("after the plugin change");

  expect(h.closedSessions()).toEqual([true, false]);
});

test("a replacement prompt recovers when the retired session fails to start", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-replacement-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const provider = "plugin-provider";

  class StaleReplacementSession extends TestAgentSession {
    private starts = 0;

    override async startTurn(): Promise<{ turnId: string }> {
      this.starts += 1;
      if (this.starts > 1) throw new StaleProviderSessionError("stale-bridge");
      return { turnId: "initial-turn" };
    }

    override async interrupt(): Promise<void> {
      if (this.starts > 1) throw new StaleProviderSessionError("stale-bridge");
      this.pushEvent({
        type: "turn_canceled",
        provider: this.provider,
        turnId: "initial-turn",
      });
    }
  }

  class StaleReplacementClient extends TestAgentClient {
    constructor() {
      super(provider);
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new StaleReplacementSession(config);
      session.describePersistence = () => ({ provider, sessionId: "plugin-session" });
      return session;
    }
  }

  const replacement = new ResumeTrackingTestAgentClient(provider);
  const manager = new AgentManager({
    clients: { [provider]: new StaleReplacementClient() },
    providerDefinitions: { [provider]: { enabled: true } },
    registry: storage,
    logger,
    rescueTimeouts: { interruptSessionMs: 20 },
  });
  const created = await manager.createAgent({ provider, cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  try {
    const initial = manager.streamAgent(created.id, "initial");
    void drainAsyncGenerator(initial);
    await manager.waitForAgentRunStart(created.id);

    manager.updateProviderRegistry({
      providerDefinitions: { [provider]: { enabled: true } },
      clients: { [provider]: replacement },
    });

    const dispatch = await startAgentRun(manager, created.id, "replacement", logger, {
      replaceRunning: true,
    });
    expect(dispatch.disposition).toBe("turn_started");
    await replacement.waitForRetryStart();
    const result = await manager.waitForAgentEvent(created.id);
    expect(result.status).toBe("idle");
    expect(replacement.resumeOverrides).toHaveLength(1);
  } finally {
    await manager.closeAgent(created.id).catch(() => undefined);
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("createAgent passes explicit model strings through to the provider", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  class CaptureModelClient extends TestAgentClient {
    lastConfig: AgentSessionConfig | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.lastConfig = config;
      return new TestAgentSession(config);
    }
  }
  const client = new CaptureModelClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });

  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      model: "not-a-real-model",
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(client.lastConfig?.model).toBe("not-a-real-model");
});

test("resumeAgentFromPersistence keeps metadata config, applies overrides, and passes launch env", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-resume-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class ResumeCaptureClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsMcpServers: true,
    };
    lastResumeOverrides: Partial<AgentSessionConfig> | undefined;
    lastResumeLaunchContext: AgentLaunchContext | undefined;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new TestAgentSession(config);
    }

    async fetchCatalog() {
      return {
        models: [
          {
            provider: "codex",
            id: "gpt-5.4",
            label: "GPT-5.4",
            isDefault: true,
          },
        ],
        modes: [],
      };
    }

    async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.lastResumeOverrides = overrides;
      this.lastResumeLaunchContext = launchContext;
      const metadata = (handle.metadata ?? {}) as Partial<AgentSessionConfig>;
      const merged: AgentSessionConfig = {
        ...metadata,
        ...overrides,
        provider: "codex",
        cwd: overrides?.cwd ?? metadata.cwd ?? process.cwd(),
      };
      return new McpCapableTestAgentSession(merged);
    }
  }

  const client = new ResumeCaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000106",
  });

  const handle: AgentPersistenceHandle = {
    provider: "codex",
    sessionId: "resume-session-1",
    metadata: {
      provider: "codex",
      cwd: workdir,
      systemPrompt: "old prompt",
      mcpServers: {
        legacy: {
          type: "stdio",
          command: "legacy-bridge",
          args: ["/tmp/legacy.sock"],
        },
      },
    },
  };

  const resumed = await manager.resumeAgentFromPersistence(handle, {
    cwd: workdir,
    systemPrompt: "new prompt",
    mcpServers: {
      paseo: {
        type: "stdio",
        command: "node",
        args: ["/tmp/mcp-bridge.mjs", "--socket", "/tmp/paseo.sock"],
      },
    },
  });

  expect(resumed.config.systemPrompt).toBe("new prompt");
  expect(resumed.config.mcpServers).toEqual({
    paseo: {
      type: "stdio",
      command: "node",
      args: ["/tmp/mcp-bridge.mjs", "--socket", "/tmp/paseo.sock"],
    },
  });
  expect(client.lastResumeOverrides).toMatchObject({
    model: "gpt-5.4",
    systemPrompt: "new prompt",
    mcpServers: {
      paseo: {
        type: "stdio",
        command: "node",
        args: ["/tmp/mcp-bridge.mjs", "--socket", "/tmp/paseo.sock"],
      },
    },
  });
  expect(client.lastResumeOverrides).not.toHaveProperty("modeId");
  expect(client.lastResumeLaunchContext).toEqual({
    agentId: resumed.id,
    computerUsePolicy: {
      approve: expect.any(Function),
      changed: expect.any(Function),
      decision: expect.any(Function),
    },
    env: {
      PASEO_AGENT_ID: resumed.id,
      PASEO_AGENT_CWD: workdir,
    },
  });
});

test("importProviderSession reports the defaults the session launched with, not defaults edited during the import", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-import-options-"));
  let tier = "default";
  class ImportClient extends TestAgentClient {
    effectiveOptions(own: ProviderOptions | undefined): ProviderOptions {
      return { service_tier: tier, ...own };
    }

    async importSession(input: ImportProviderSessionInput) {
      // The user edits the default in config.json after the provider has launched.
      tier = "fast";
      return {
        session: new TestAgentSession({ provider: "codex", cwd: workdir }),
        config: { provider: "codex" as const, cwd: workdir },
        persistence: {
          provider: "codex" as const,
          sessionId: input.providerHandleId,
          nativeHandle: input.providerHandleId,
          metadata: { provider: "codex", cwd: workdir },
        },
        timeline: [],
      };
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ImportClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
  });

  const imported = await manager.importProviderSession({
    provider: "codex",
    providerHandleId: "thread-selected",
    cwd: workdir,
    workspaceId: "ws-imported",
  });

  expect(imported.effectiveOptions).toEqual({ service_tier: "default" });
});

test("importProviderSession preserves the native model instead of applying the new-session default", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-import-model-"));
  onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const nativeModel = "native-selected-model";

  class ImportClient extends TestAgentClient {
    importConfig: AgentSessionConfig | undefined;

    async importSession(input: ImportProviderSessionInput, context: ImportProviderSessionContext) {
      this.importConfig = context.config;
      // A resumable provider applies explicit selections but otherwise retains its model.
      const session = new TestAgentSession({
        ...context.config,
        model: context.config.model ?? nativeModel,
      });
      return {
        session,
        config: context.storedConfig,
        persistence: { provider: this.provider, sessionId: input.providerHandleId },
        timeline: [],
      };
    }
  }

  const client = new ImportClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const imported = await manager.importProviderSession({
    provider: "codex",
    providerHandleId: "native-session",
    cwd: workdir,
    workspaceId: "import-model",
  });
  await manager.flush();

  expect(imported.runtimeInfo?.model).toBe(nativeModel);
  expect(imported.config.model).toBe(nativeModel);
  expect(client.importConfig?.model).toBeUndefined();
  expect((await storage.get(imported.id))?.config.model).toBe(nativeModel);

  await manager.reloadAgentSession(imported.id);
  expect(client.resumeOverrides.at(-1)?.model).toBe(nativeModel);
  await manager.getAgent(imported.id)?.session?.close();
});

test("importProviderSession imports the selected session without listing and publishes ready state", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-import-session-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  const events: AgentManagerEvent[] = [];

  class ImportClient extends TestAgentClient {
    listCalls = 0;
    importInput: unknown = null;
    importLaunchContext: AgentLaunchContext | undefined;

    async listImportableSessions() {
      this.listCalls += 1;
      return [];
    }

    async importSession(input: ImportProviderSessionInput, context: ImportProviderSessionContext) {
      this.importInput = input;
      this.importLaunchContext = context.launchContext;
      return {
        session,
        config: { provider: "codex" as const, cwd: workdir },
        persistence: {
          provider: "codex" as const,
          sessionId: input.providerHandleId,
          nativeHandle: input.providerHandleId,
          metadata: { provider: "codex", cwd: workdir },
        },
        timeline: [
          {
            item: { type: "user_message" as const, text: "Trace provider imports" },
            timestamp: "2026-01-02T00:00:00.000Z",
          },
          {
            item: { type: "assistant_message" as const, text: "Done" },
            timestamp: "2026-01-02T00:00:01.000Z",
          },
          {
            item: {
              type: "tool_call" as const,
              callId: "large-shell-result",
              name: "shell",
              status: "completed" as const,
              error: null,
              detail: {
                type: "shell" as const,
                command: "print output",
                output: "x".repeat(1024 * 1024),
                exitCode: 0,
              },
            },
            timestamp: "2026-01-02T00:00:02.000Z",
          },
        ],
        providerSubagentEvents: [
          {
            type: "provider_subagent" as const,
            provider: "codex" as const,
            event: {
              type: "upsert" as const,
              id: "thread-child",
              title: "Imported child",
              status: "completed" as const,
            },
          },
          {
            type: "provider_subagent" as const,
            provider: "codex" as const,
            event: {
              type: "timeline" as const,
              id: "thread-child",
              item: { type: "assistant_message" as const, text: "Child result" },
            },
          },
        ],
      };
    }
  }

  const client = new ImportClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });
  manager.subscribe((event) => events.push(event), { replayState: false });

  const imported = await manager.importProviderSession({
    provider: "codex",
    providerHandleId: "thread-selected",
    cwd: workdir,
    workspaceId: "ws-imported",
  });

  expect(client.listCalls).toBe(0);
  expect(client.importInput).toEqual({ providerHandleId: "thread-selected", cwd: workdir });
  expect(client.importLaunchContext).toEqual({
    agentId: imported.id,
    computerUsePolicy: {
      approve: expect.any(Function),
      changed: expect.any(Function),
      decision: expect.any(Function),
    },
    env: {
      PASEO_AGENT_ID: imported.id,
      PASEO_AGENT_CWD: workdir,
      PASEO_WORKSPACE_ID: "ws-imported",
    },
  });
  expect(imported.lifecycle).toBe("idle");
  expect(await manager.getTimeline(imported.id)).toEqual([
    { type: "user_message", text: "Trace provider imports" },
    { type: "assistant_message", text: "Done" },
    limitAgentTimelineItemContent({
      type: "tool_call",
      callId: "large-shell-result",
      name: "shell",
      status: "completed",
      error: null,
      detail: {
        type: "shell",
        command: "print output",
        output: "x".repeat(1024 * 1024),
        exitCode: 0,
      },
    }),
  ]);
  expect(await manager.listProviderSubagents(imported.id)).toEqual([
    expect.objectContaining({ id: "thread-child", title: "Imported child", status: "completed" }),
  ]);
  expect((await manager.fetchProviderSubagentTimeline(imported.id, "thread-child")).rows).toEqual([
    expect.objectContaining({ item: { type: "assistant_message", text: "Child result" } }),
  ]);
  expect(events).toHaveLength(3);
  expect(events[0]).toMatchObject({
    type: "agent_state",
    agent: {
      id: imported.id,
      lifecycle: "idle",
      persistence: { nativeHandle: "thread-selected" },
    },
  });
  expect((await storage.get(imported.id))?.title).toBe("Trace provider imports");
});

test.each([
  { name: "Named Codex thread", prompt: "First prompt", expected: "Named Codex thread" },
  { name: null, prompt: "First prompt", expected: "First prompt" },
  { name: "Empty history", prompt: null, expected: "Empty history" },
])(
  "imports a Codex thread title and retains local renames on reload: $name",
  async ({ name, prompt, expected }) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-codex-import-title-"));
    onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const id = "codex-thread";
    const turns = prompt
      ? [
          {
            id: "turn-1",
            items: [
              { type: "userMessage", id: "user-1", content: [{ type: "text", text: prompt }] },
            ],
          },
        ]
      : [];
    const codex = new CodexAppServerAgentClient(
      logger,
      { command: { mode: "replace", argv: [process.execPath] } },
      {
        appServerProcess: {
          resolvePrefix: async () => ({ command: "codex", args: [] }),
          spawn: () => {
            const server = createFakeCodexAppServer({
              "thread/resume": () => ({
                thread: { id, name },
                model: "gpt-5.4",
                reasoningEffort: "medium",
              }),
              "thread/read": () => ({ thread: { id, turns } }),
            });
            onTestFinished(() => server.assertNoErrors());
            return server.child;
          },
        },
      },
    );
    const manager = new AgentManager({ clients: { codex }, registry: storage, logger });
    const imported = await manager.importProviderSession({
      provider: "codex",
      providerHandleId: id,
      cwd: workdir,
      workspaceId: "ws-codex-import",
    });
    try {
      expect((await storage.get(imported.id))?.title).toBe(expected);
      await manager.setTitle(imported.id, "Renamed in Paseo");
      await manager.reloadAgentSession(imported.id);
      expect((await storage.get(imported.id))?.title).toBe("Renamed in Paseo");
    } finally {
      await manager.closeAgent(imported.id);
      await manager.flush();
      await storage.flush();
    }
  },
);

test.each([
  { nativeName: "Named Pi session", expectedTitle: "Named Pi session" },
  { nativeName: undefined, expectedTitle: "First prompt fallback" },
  { nativeName: "Generated", expectedTitle: "First prompt fallback" },
])(
  "imports a Pi title and retains local renames on reload: $nativeName",
  async ({ nativeName, expectedTitle }) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-pi-import-title-"));
    const sessionFile = join(workdir, "session.jsonl");
    writeFileSync(
      sessionFile,
      `${JSON.stringify({ type: "session", version: 3, id: "named-pi-session", cwd: workdir })}\n` +
        JSON.stringify({
          type: "session_info",
          name: nativeName,
          autoTitle: nativeName === "Generated",
        }) +
        "\n",
    );
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const runtime = new FakePi();
    runtime.queueSessionSetup((session) => {
      session.state.sessionName = nativeName;
      session.messages = [{ role: "user", content: "First prompt fallback" }];
    });
    const manager = new AgentManager({
      clients: {
        pi: new PiRpcAgentClient({
          runtime,
          logger,
          runtimeSettings: { command: { mode: "replace", argv: [process.execPath] } },
        }),
      },
      registry: storage,
      logger,
    });
    let agentId: string | undefined;
    try {
      const imported = await manager.importProviderSession({
        provider: "pi",
        providerHandleId: sessionFile,
        cwd: workdir,
        workspaceId: "ws-pi-import-title",
      });
      agentId = imported.id;
      expect((await storage.get(agentId))?.title).toBe(expectedTitle);

      await manager.setTitle(agentId, "Local Paseo title");
      runtime.queueSessionSetup((session) => {
        session.state.sessionName = "Later native rename";
        session.messages = [{ role: "user", content: "First prompt fallback" }];
      });
      await manager.reloadAgentSession(agentId);
      expect((await storage.get(agentId))?.title).toBe("Local Paseo title");
      expect(runtime.latestSession().sessionNameRequests).toEqual([]);
    } finally {
      if (agentId) await manager.closeAgent(agentId);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("reloadAgentSession passes daemon launch env through the provider launch context", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-context-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class ReloadCaptureClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    lastCreateLaunchContext: AgentLaunchContext | undefined;
    lastResumeLaunchContext: AgentLaunchContext | undefined;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(
      config: AgentSessionConfig,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.lastCreateLaunchContext = launchContext;
      return new TestAgentSession(config);
    }

    async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      this.lastResumeLaunchContext = launchContext;
      const metadata = (handle.metadata ?? {}) as Partial<AgentSessionConfig>;
      const merged: AgentSessionConfig = {
        ...metadata,
        ...overrides,
        provider: "codex",
        cwd: overrides?.cwd ?? metadata.cwd ?? process.cwd(),
      };
      return new TestAgentSession(merged);
    }
  }

  const client = new ReloadCaptureClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000108",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(client.lastCreateLaunchContext).toEqual({
    agentId: snapshot.id,
    computerUsePolicy: {
      approve: expect.any(Function),
      changed: expect.any(Function),
      decision: expect.any(Function),
    },
    env: {
      PASEO_AGENT_ID: snapshot.id,
      PASEO_AGENT_CWD: workdir,
    },
  });

  await manager.reloadAgentSession(snapshot.id, {
    systemPrompt: "reloaded prompt",
  });

  expect(client.lastResumeLaunchContext).toEqual({
    agentId: snapshot.id,
    computerUsePolicy: {
      approve: expect.any(Function),
      changed: expect.any(Function),
      decision: expect.any(Function),
    },
    env: {
      PASEO_AGENT_ID: snapshot.id,
      PASEO_AGENT_CWD: workdir,
    },
  });
});

test("reloadAgentSession preserves timeline and does not force history replay", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class HistoryProbeSession extends TestAgentSession {
    constructor(
      config: AgentSessionConfig,
      private readonly historyText: string | null,
    ) {
      super(config);
    }

    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      if (!this.historyText) {
        return;
      }
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: this.historyText },
      };
    }
  }

  class HistoryProbeClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HistoryProbeSession(config, null);
    }

    async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      const metadata = (handle.metadata ?? {}) as Partial<AgentSessionConfig>;
      const merged: AgentSessionConfig = {
        ...metadata,
        ...overrides,
        provider: "codex",
        cwd: overrides?.cwd ?? metadata.cwd ?? process.cwd(),
      };
      return new HistoryProbeSession(merged, "history replay from provider");
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new HistoryProbeClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000113",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    text: "keep this timeline in memory",
  });
  const beforeReload = await manager.getTimeline(snapshot.id);
  expect(beforeReload).toHaveLength(1);

  await manager.reloadAgentSession(snapshot.id, {
    systemPrompt: "reloaded prompt",
  });
  const afterReload = await manager.getTimeline(snapshot.id);
  expect(afterReload).toEqual(beforeReload);

  expect(await manager.reconcileProviderHistory(snapshot.id)).toEqual({ kind: "unchanged" });
  expect(await manager.getTimeline(snapshot.id)).toEqual(beforeReload);
});

test("Reload agent keeps provider children and ends the running ones", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-provider-child-reload-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let activeSession: TestAgentSession | null = null;
  class ProviderChildClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new TestAgentSession(config);
      return activeSession;
    }

    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new TestAgentSession({
        provider: "codex",
        cwd: config?.cwd ?? workdir,
      });
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ProviderChildClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000116",
  });
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  activeSession?.pushEvent({
    type: "provider_subagent",
    provider: "codex",
    event: { type: "upsert", id: "stale-child", title: "Stale child", status: "running" },
  });
  await vi.waitFor(async () =>
    expect(await manager.listProviderSubagents(snapshot.id)).toHaveLength(1),
  );

  await reloadAgent(manager, snapshot.id);

  expect(await manager.listProviderSubagents(snapshot.id)).toEqual([
    expect.objectContaining({ id: "stale-child", status: "canceled" }),
  ]);
});

test("reloadAgentSession terminalizes running provider children when preserving history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-provider-child-hot-reload-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let activeSession: TestAgentSession | null = null;
  class ProviderChildClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new TestAgentSession(config);
      return activeSession;
    }

    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new TestAgentSession({
        provider: "codex",
        cwd: config?.cwd ?? workdir,
      });
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ProviderChildClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000119",
  });
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  activeSession?.pushEvent({
    type: "provider_subagent",
    provider: "codex",
    event: { type: "upsert", id: "running-child", title: "Running child", status: "running" },
  });
  await vi.waitFor(async () =>
    expect(await manager.listProviderSubagents(snapshot.id)).toHaveLength(1),
  );

  await manager.reloadAgentSession(snapshot.id);

  expect(await manager.listProviderSubagents(snapshot.id)).toEqual([
    expect.objectContaining({ id: "running-child", status: "canceled" }),
  ]);
});

test("resuming without stored history restores provider children from the provider history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-provider-child-history-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class ProviderChildHistorySession extends TestAgentSession {
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      // The history's last report on this child is that it started.
      yield {
        type: "provider_subagent",
        provider: "codex",
        event: {
          type: "upsert",
          id: "restored-child",
          title: "Restored child",
          status: "running",
        },
      };
    }
  }
  class ProviderChildHistoryClient extends TestAgentClient {
    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new ProviderChildHistorySession({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ProviderChildHistoryClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000117",
  });

  const snapshot = await resumeWithProviderHistory(manager, workdir);

  expect(await manager.listProviderSubagents(snapshot.id)).toEqual([
    expect.objectContaining({
      id: "restored-child",
      parentAgentId: snapshot.id,
      title: "Restored child",
      status: "running",
    }),
  ]);
  // A history report is not the runtime's report: it does not keep the workspace or runtime busy.
  expect(await manager.listProviderSubagentActivity()).toEqual([]);
  expect(runtimeIsCollectable(manager, snapshot.id)).toBe(true);

  // Closing the runtime does not invent an outcome for a child that runtime never reported.
  await manager.closeAgent(snapshot.id);
  expect((await manager.getProviderSubagent(snapshot.id, "restored-child"))?.status).toBe(
    "running",
  );
  await storage.flush();
});

test("reloadAgentSession preserves current title when config title is unset", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-title-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000126",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.setTitle(snapshot.id, "Generated title");

  const beforeReload = await storage.get(snapshot.id);
  expect(beforeReload?.title).toBe("Generated title");
  expect(beforeReload?.config?.title).toBeUndefined();

  await manager.reloadAgentSession(snapshot.id);

  const afterReload = await storage.get(snapshot.id);
  expect(afterReload?.title).toBe("Generated title");
  expect(afterReload?.config?.title).toBeUndefined();
});

test("setTitle bumps updatedAt and persists title in the same snapshot write", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-set-title-updated-at-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000127",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const before = await storage.get(snapshot.id);
  expect(before).not.toBeNull();

  await manager.setTitle(snapshot.id, "Generated title");

  const after = await storage.get(snapshot.id);
  expect(after?.title).toBe("Generated title");
  expect(Date.parse(after!.updatedAt)).toBeGreaterThan(Date.parse(before!.updatedAt));

  const live = manager.getAgent(snapshot.id);
  expect(live).not.toBeNull();
  expect(live!.updatedAt.getTime()).toBeGreaterThan(Date.parse(before!.updatedAt));
});

test("updateAgentMetadata bumps updatedAt for stored agents", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stored-metadata-updated-at-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000128",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.closeAgent(snapshot.id);

  const closed = await storage.get(snapshot.id);
  expect(closed).not.toBeNull();
  const before = { ...closed!, labels: { surface: "mobile" } };
  await storage.upsert(before);
  expect(manager.getAgent(snapshot.id)).toBeNull();

  const upsertSpy = vi.spyOn(storage, "upsert");

  await manager.updateAgentMetadata(snapshot.id, {
    title: "Stored title",
    labels: { role: "worker" },
  });

  expect(upsertSpy).toHaveBeenCalledTimes(1);
  const after = await storage.get(snapshot.id);
  expect(after?.title).toBe("Stored title");
  expect(after?.labels).toEqual({ surface: "mobile", role: "worker" });
  expect(Date.parse(after!.updatedAt)).toBeGreaterThan(Date.parse(before!.updatedAt));
});

test("persists live mode, model, and thinking changes without an external snapshot subscriber", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-live-persist-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000132",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      modeId: "plan",
      model: "gpt-5.2-codex",
      thinkingOptionId: "low",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.setAgentMode(snapshot.id, "build");
  await manager.setAgentModel(snapshot.id, "gpt-5.4");
  await manager.setAgentThinkingOption(snapshot.id, "high");
  await manager.flush();

  const persisted = await storage.get(snapshot.id);
  expect(persisted).not.toBeNull();
  expect(persisted?.lastModeId).toBe("build");
  expect(persisted?.config?.model).toBe("gpt-5.4");
  expect(persisted?.config?.thinkingOptionId).toBe("high");
  expect(persisted?.runtimeInfo?.modeId).toBe("build");
  expect(persisted?.runtimeInfo?.model).toBe("gpt-5.4");
});

test("model changes persist the resolved thinking and fresh provider handle before another turn", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-model-selection-"));
  class ModelSession extends TestAgentSession {
    selection = { model: "source", thinkingOptionId: "medium" as string | undefined };
    async setModel(model: string | null) {
      this.selection = { model: model ?? "default", thinkingOptionId: undefined };
      this.pushEvent({
        type: "thinking_option_changed",
        provider: "codex",
        thinkingOptionId: null,
      });
    }
    override async getRuntimeInfo() {
      return { ...(await super.getRuntimeInfo()), ...this.selection };
    }
    describePersistence() {
      return { provider: "codex" as const, sessionId: this.id, metadata: { ...this.selection } };
    }
  }
  class ModelClient extends TestAgentClient {
    async createSession(config: AgentSessionConfig) {
      return new ModelSession(config);
    }
  }
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new ModelClient() },
    registry: storage,
    logger,
  });
  try {
    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, model: "source", thinkingOptionId: "medium" },
      undefined,
      { workspaceId: undefined },
    );
    await manager.setAgentModel(agent.id, "target");
    await manager.flush();
    const stored = await storage.get(agent.id);
    expect(stored?.config?.model).toBe("target");
    expect(stored?.config?.thinkingOptionId).toBeUndefined();
    expect(stored?.persistence?.metadata?.model).toBe("target");
    expect(stored?.persistence?.metadata?.thinkingOptionId).toBeUndefined();
  } finally {
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("later explicit config mutations win over events emitted by earlier mutations", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-config-mutation-order-"));
  class ConfigMutationSession extends TestAgentSession {
    async setModel(): Promise<void> {
      this.pushEvent({
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "model changed" },
      });
      this.pushEvent({
        type: "thinking_option_changed",
        provider: "codex",
        thinkingOptionId: "low",
      });
    }

    async setThinkingOption(): Promise<void> {}
  }
  class ConfigMutationClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ConfigMutationSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new ConfigMutationClient() },
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000134",
  });
  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      model: "gpt-5.2-codex",
      thinkingOptionId: "off",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.setAgentModel(snapshot.id, "gpt-5.4");
  await manager.setAgentThinkingOption(snapshot.id, "high");
  await manager.flush();

  expect(manager.getAgent(snapshot.id)?.config.thinkingOptionId).toBe("high");
});

test("a running agent's model and thinking option changes reach the session unchecked", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-selection-unchecked-"));
  const received: Array<[string, string | null]> = [];
  class RecordingSession extends TestAgentSession {
    async setModel(modelId: string | null): Promise<void> {
      received.push(["model", modelId]);
    }
    async setThinkingOption(thinkingOptionId: string | null): Promise<null> {
      received.push(["thinking", thinkingOptionId]);
      return null;
    }
  }
  class RecordingClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new RecordingSession(config);
    }
  }
  const manager = new AgentManager({
    clients: { codex: new RecordingClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000136",
  });
  const snapshot = await manager.createAgent(
    { provider: "codex", cwd: workdir, model: "gpt-5.4" },
    undefined,
    { workspaceId: undefined },
  );

  await manager.setAgentModel(snapshot.id, "not-in-any-catalog");
  await manager.setAgentThinkingOption(snapshot.id, "not-a-level");

  expect(received).toEqual([
    ["model", "not-in-any-catalog"],
    ["thinking", "not-a-level"],
  ]);
  expect(manager.getAgent(snapshot.id)?.config.model).toBe("not-in-any-catalog");
});

test.each([
  { requested: "unavailable", effective: "source" },
  { requested: "alias", effective: "canonical" },
  { requested: null, effective: null },
])(
  "setAgentModel stores effective selections and preserves resets for $requested",
  async ({ requested, effective }) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-effective-model-"));
    class SelectingSession extends TestAgentSession {
      private model: string | null = "source";

      async setModel(model: string | null) {
        if (model && model !== "unavailable") this.model = model === "alias" ? "canonical" : model;
        return { model: this.model };
      }

      override async getRuntimeInfo() {
        return { ...(await super.getRuntimeInfo()), model: this.model };
      }
    }
    class SelectingClient extends TestAgentClient {
      override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
        return new SelectingSession(config);
      }
    }
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const manager = new AgentManager({
      clients: { codex: new SelectingClient() },
      registry: storage,
      logger,
    });
    try {
      const snapshot = await manager.createAgent(
        { provider: "codex", cwd: workdir, model: "source" },
        undefined,
        { workspaceId: undefined },
      );
      await manager.setAgentModel(snapshot.id, requested);
      await manager.flush();

      expect(manager.getAgent(snapshot.id)?.config.model).toBe(effective ?? undefined);
      expect(manager.getAgent(snapshot.id)?.runtimeInfo?.model).toBe(effective);
      const persisted = await storage.get(snapshot.id);
      expect(persisted?.config?.model).toBe(effective ?? undefined);
      expect(persisted?.runtimeInfo?.model).toBe(effective);

      await manager.setAgentModel(snapshot.id, "target");
      expect(manager.getAgent(snapshot.id)?.config.model).toBe("target");
      expect(manager.getAgent(snapshot.id)?.runtimeInfo?.model).toBe("target");
    } finally {
      for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("setAgentThinkingOption adopts the session's effective clamped level", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-thinking-clamp-"));
  class ClampingSession extends TestAgentSession {
    async setThinkingOption(): Promise<void> {}

    override async getRuntimeInfo() {
      return {
        ...(await super.getRuntimeInfo()),
        thinkingOptionId: "high",
      };
    }
  }
  class ClampingClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ClampingSession(config);
    }
  }

  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new ClampingClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000135",
  });
  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      thinkingOptionId: "low",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.setAgentThinkingOption(snapshot.id, "medium");
  await manager.flush();

  const agent = manager.getAgent(snapshot.id);
  expect(agent?.config.thinkingOptionId).toBe("high");
  expect(agent?.runtimeInfo?.thinkingOptionId).toBe("high");
  const persisted = await storage.get(snapshot.id);
  expect(persisted?.config?.thinkingOptionId).toBe("high");
});

test("setAgentThinkingOption surfaces a failed state read and keeps the previous level", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-thinking-read-failure-"));
  class UnreadableStateSession extends TestAgentSession {
    async setThinkingOption(): Promise<void> {}

    override async getRuntimeInfo(): Promise<never> {
      throw new Error("state unavailable");
    }
  }
  class UnreadableStateClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new UnreadableStateSession(config);
    }
  }

  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new UnreadableStateClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000136",
  });
  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      thinkingOptionId: "low",
    },
    undefined,
    { workspaceId: undefined },
  );

  await expect(manager.setAgentThinkingOption(snapshot.id, "medium")).rejects.toThrow(
    "state unavailable",
  );
  await manager.flush();

  expect(manager.getAgent(snapshot.id)?.config.thinkingOptionId).toBe("low");
  const persisted = await storage.get(snapshot.id);
  expect(persisted?.config?.thinkingOptionId).toBe("low");
});

test("session config drift events update state through the stream channel", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-session-config-events-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let capturedSession: TestAgentSession | null = null;
  class ConfigEventClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      capturedSession = new TestAgentSession(config);
      return capturedSession;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ConfigEventClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000133",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      modeId: "plan",
      model: "gpt-5.2-codex",
      thinkingOptionId: "low",
    },
    undefined,
    { workspaceId: undefined },
  );
  const streams: AgentStreamEvent[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_stream") {
        streams.push(event.event);
      }
    },
    { agentId: snapshot.id, replayState: false },
  );

  capturedSession?.pushEvent({
    type: "mode_changed",
    provider: "codex",
    currentModeId: "build",
    availableModes: [
      { id: "plan", label: "Plan" },
      { id: "build", label: "Build" },
    ],
  });
  capturedSession?.pushEvent({
    type: "model_changed",
    provider: "codex",
    runtimeInfo: {
      provider: "codex",
      sessionId: capturedSession.id,
      model: "gpt-5.4",
      modeId: "build",
      thinkingOptionId: "low",
    },
  });
  capturedSession?.pushEvent({
    type: "thinking_option_changed",
    provider: "codex",
    thinkingOptionId: "high",
  });
  await manager.flush();

  const agent = manager.getAgent(snapshot.id);
  expect(agent?.currentModeId).toBe("build");
  expect(agent?.config.modeId).toBe("build");
  expect(agent?.config.thinkingOptionId).toBe("high");
  expect(agent?.availableModes).toEqual([
    { id: "plan", label: "Plan" },
    { id: "build", label: "Build" },
  ]);
  expect(agent?.runtimeInfo).toMatchObject({
    model: "gpt-5.4",
    modeId: "build",
    thinkingOptionId: "high",
  });
  expect(streams.map((event) => event.type)).toEqual([]);

  const persisted = await storage.get(snapshot.id);
  expect(persisted?.lastModeId).toBe("build");
  expect(persisted?.config?.modeId).toBe("build");
});

test("provider-side model switch survives reload and is stored on disk", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-provider-model-switch-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let capturedSession: TestAgentSession | null = null;
  class ModelSwitchClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      capturedSession = new TestAgentSession(config);
      return capturedSession;
    }
  }
  const client = new ModelSwitchClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000134",
  });

  const snapshot = await manager.createAgent(
    { provider: "codex", cwd: workdir, model: "gpt-5.2-codex" },
    undefined,
    { workspaceId: undefined },
  );
  capturedSession!.pushEvent({
    type: "model_changed",
    provider: "codex",
    runtimeInfo: { provider: "codex", sessionId: capturedSession!.id, model: "gpt-5.4" },
  });
  await manager.flush();

  await manager.reloadAgentSession(snapshot.id);
  expect(client.resumeOverrides.at(-1)?.model).toBe("gpt-5.4");
  const reopenedStorage = new AgentStorage(join(workdir, "agents"), logger);
  expect((await reopenedStorage.get(snapshot.id))?.config?.model).toBe("gpt-5.4");
  rmSync(workdir, { recursive: true, force: true });
});

test("setLabels merges and persists labels", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-set-labels-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000133",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Label test",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.setLabels(snapshot.id, { surface: "mobile" });
  await manager.setLabels(snapshot.id, { phase: "1a" });

  const persisted = await storage.get(snapshot.id);
  expect(persisted?.labels).toEqual({
    surface: "mobile",
    phase: "1a",
  });
});

test("reopening a closed agent keeps metadata saved while the loader was reading its record", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-metadata-reopen-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  const created = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Metadata reopen" },
    undefined,
    { workspaceId: undefined, metadata: { first: 1 } },
  );
  const agentId = created.id;
  await manager.closeAgent(agentId);

  // The loader reads the record, then a setMetadata is queued before its resume runs.
  const readByLoader = await storage.get(agentId);
  const saved = manager.setMetadata(agentId, { second: 2 });
  const reopened = manager.resumeAgentFromPersistence(
    { provider: "codex", sessionId: "session-metadata", metadata: { cwd: workdir } },
    { cwd: workdir },
    agentId,
    { metadata: readByLoader?.metadata },
  );

  expect(await saved).toEqual({ first: 1, second: 2 });
  expect((await reopened).metadata).toEqual({ first: 1, second: 2 });
  expect((await storage.get(agentId))?.metadata).toEqual({ first: 1, second: 2 });
});

test("detachAgent removes relationship lifecycle labels from a live agent and emits state", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-detach-live-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Child",
    },
    undefined,
    {
      labels: {
        [PARENT_AGENT_ID_LABEL]: parent.id,
        [DESKTOP_OPEN_AGENT_TAB_LABEL]: "true",
        [MOBILE_OPEN_AGENT_TAB_LABEL]: "false",
        team: "infra",
      },
      workspaceId: undefined,
    },
  );
  const emittedLabels: Array<Record<string, string>> = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === child.id) {
        emittedLabels.push(event.agent.labels);
      }
    },
    { agentId: child.id, replayState: false },
  );

  const result = await manager.detachAgent(child.id);
  await manager.flush();
  unsubscribe();

  expect(result.previousParentAgentId).toBe(parent.id);
  expect(result.live).toBe(true);
  expect(result.record.labels).toEqual({ team: "infra" });
  expect(manager.getAgent(child.id)?.labels).toEqual({ team: "infra" });
  expect((await storage.get(child.id))?.labels).toEqual({ team: "infra" });
  expect(emittedLabels).toContainEqual({ team: "infra" });
});

test("detachAgent removes relationship lifecycle labels from a stored-only agent", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-detach-stored-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Stored child",
    },
    undefined,
    {
      labels: {
        [PARENT_AGENT_ID_LABEL]: parent.id,
        [DESKTOP_OPEN_AGENT_TAB_LABEL]: "true",
        [MOBILE_OPEN_AGENT_TAB_LABEL]: "false",
        role: "reviewer",
      },
      workspaceId: undefined,
    },
  );
  await manager.closeAgent(child.id);

  const result = await manager.detachAgent(child.id);

  expect(result.previousParentAgentId).toBe(parent.id);
  expect(result.live).toBe(false);
  expect(result.record.labels).toEqual({ role: "reviewer" });
  expect((await storage.get(child.id))?.labels).toEqual({ role: "reviewer" });
});

test("archiveAgent does not cascade to a detached former child", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-detach-cascade-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );

  await manager.detachAgent(child.id);
  await manager.archiveAgent(parent.id);

  expect((await storage.get(parent.id))?.archivedAt).toEqual(expect.any(String));
  expect((await storage.get(child.id))?.archivedAt).toBeFalsy();
});

test("runAgent persists finished attention and idle status without an external snapshot subscriber", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-finished-attention-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000134",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Finished attention test",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.runAgent(snapshot.id, "say hello");
  await manager.flush();

  const persisted = await storage.get(snapshot.id);
  expect(persisted?.lastStatus).toBe("idle");
  expect(persisted?.requiresAttention).toBe(true);
  expect(persisted?.attentionReason).toBe("finished");
  expect(persisted?.attentionTimestamp).toEqual(expect.any(String));
});

test("archiveSnapshot clears persisted attention and normalizes running status", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-attention-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000135",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Archive attention test",
    },
    undefined,
    { workspaceId: undefined },
  );

  const live = manager.getAgent(snapshot.id);
  expect(live).not.toBeNull();
  live!.lifecycle = "running";
  live!.attention = {
    requiresAttention: true,
    attentionReason: "finished",
    attentionTimestamp: new Date("2025-01-02T00:00:00.000Z"),
  };

  const archivedAt = "2025-01-03T00:00:00.000Z";
  const archivedRecord = await manager.archiveSnapshot(snapshot.id, archivedAt);

  expect(archivedRecord.archivedAt).toBe(archivedAt);
  expect(archivedRecord.lastStatus).toBe("closed");
  expect(archivedRecord.requiresAttention).toBe(false);
  expect(archivedRecord.attentionReason).toBeNull();
  expect(archivedRecord.attentionTimestamp).toBeNull();

  const persisted = await storage.get(snapshot.id);
  expect(persisted?.archivedAt).toBe(archivedAt);
  expect(persisted?.lastStatus).toBe("closed");
  expect(persisted?.requiresAttention).toBe(false);
  expect(persisted?.attentionReason).toBeNull();
  expect(persisted?.attentionTimestamp).toBeNull();
});

test("archiveSnapshot dispatches archived state for stored-only agents", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-snapshot-dispatch-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  const created = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Stored archive dispatch",
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.closeAgent(created.id);

  const events: ManagedAgent[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === created.id) {
        events.push(event.agent);
      }
    },
    { agentId: created.id, replayState: false },
  );

  await manager.archiveSnapshot(created.id, new Date().toISOString());

  expect(events.length).toBeGreaterThanOrEqual(1);
  const last = events[events.length - 1];
  expect(last.id).toBe(created.id);
  expect(last.lifecycle).toBe("closed");
});

test("archiveSnapshot moves a stored-only agent's updatedAt to its archive time, as a live archive does", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-snapshot-updated-at-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  const created = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Stored archive updatedAt" },
    undefined,
    { workspaceId: undefined },
  );
  await manager.closeAgent(created.id);
  const before = await storage.get(created.id);
  expect(before?.updatedAt).toEqual(expect.any(String));

  // Later than anything the agent did: lists sorted by updated_at put it first, as they do
  // for an agent archived while loaded.
  const archivedAt = new Date(Date.parse(before!.updatedAt) + 60_000).toISOString();
  const archived = await manager.archiveSnapshot(created.id, archivedAt);

  expect(archived.updatedAt).toBe(archivedAt);
  expect((await storage.get(created.id))?.updatedAt).toBe(archivedAt);
});

test("archiveSnapshot restoring an earlier archive time keeps updatedAt at the unarchive", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-snapshot-restore-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  const created = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Restore archive updatedAt" },
    undefined,
    { workspaceId: undefined },
  );
  await manager.closeAgent(created.id);
  const originalArchivedAt = (await manager.archiveSnapshot(created.id, new Date().toISOString()))
    .archivedAt!;
  await new Promise((resolve) => setTimeout(resolve, 5));
  await manager.unarchiveSnapshot(created.id);
  const unarchivedAt = (await storage.get(created.id))!.updatedAt;

  const events: ManagedAgent[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === created.id) {
        events.push(event.agent);
      }
    },
    { agentId: created.id, replayState: false },
  );

  // A send that could not load the agent puts its original archive back.
  await manager.archiveSnapshot(created.id, originalArchivedAt);

  // Clients keep the newer of two updates, so an older updatedAt would leave them showing it active.
  const stored = await storage.get(created.id);
  expect(stored?.archivedAt).toBe(originalArchivedAt);
  expect(stored?.updatedAt).toBe(unarchivedAt);
  expect(events.at(-1)?.updatedAt.toISOString()).toBe(unarchivedAt);
});

test("archiveSnapshot restoring an earlier archive time on a loaded agent keeps updatedAt at the unarchive", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-snapshot-restore-loaded-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  const created = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Restore loaded archive updatedAt" },
    undefined,
    { workspaceId: undefined },
  );
  const { archivedAt: originalArchivedAt } = await manager.archiveAgent(created.id);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await manager.unarchiveSnapshot(created.id);
  const unarchivedAt = Date.parse((await storage.get(created.id))!.updatedAt);
  // The send resumed the agent before a later loading step failed, so it is still loaded.
  await ensureAgentLoaded(created.id, { agentManager: manager, agentStorage: storage, logger });
  expect(manager.getAgent(created.id)).not.toBeNull();

  const events: ManagedAgent[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === created.id) {
        events.push(event.agent);
      }
    },
    { agentId: created.id, replayState: false },
  );

  await manager.archiveSnapshot(created.id, originalArchivedAt);

  const stored = await storage.get(created.id);
  expect(stored?.archivedAt).toBe(originalArchivedAt);
  expect(Date.parse(stored!.updatedAt)).toBeGreaterThanOrEqual(unarchivedAt);
  expect(events.at(-1)?.updatedAt.getTime()).toBeGreaterThanOrEqual(unarchivedAt);
});

test("a turn ends even when the timeline fails to record how it ended", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-terminal-record-failure-"));
  class FailingTurnClient extends TestAgentClient {
    readonly session = new TestAgentSession({ provider: "codex", cwd: workdir });

    override async createSession(): Promise<AgentSession> {
      return this.session;
    }
  }
  const client = new FailingTurnClient();
  const backend = new DeferredTimelineBackend();
  const manager = new AgentManager({
    clients: { codex: client },
    timeline: new AgentTimeline(backend),
    logger,
  });
  onTestFinished(async () => {
    await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const running = waitForAgentLifecycle(manager, agent.id, "running");
  client.session.pushEvent({ type: "turn_started", provider: "codex", turnId: "failed-turn" });
  await running;
  const failed = waitForAgentLifecycle(manager, agent.id, "error");
  // The turn's error message is the write that fails.
  backend.failNextAppend = true;
  client.session.pushEvent({
    type: "turn_failed",
    provider: "codex",
    turnId: "failed-turn",
    error: "Selected model is at capacity.",
  });
  await failed;
  expect(manager.getAgent(agent.id)?.lifecycle).toBe("error");
  // The failed turn no longer holds the agent: its next turn runs and records.
  const runningAgain = waitForAgentLifecycle(manager, agent.id, "running");
  client.session.pushEvent({ type: "turn_started", provider: "codex", turnId: "next-turn" });
  await runningAgain;
});

test("a run's caller hears how its turn ended even when the timeline fails to record it", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-run-record-failure-"));
  const turnId = "failing-run";
  class HeldTurnSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      setTimeout(() => this.pushEvent({ type: "turn_started", provider: "codex", turnId }), 0);
      return { turnId };
    }
  }
  const session = new HeldTurnSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const backend = new DeferredTimelineBackend();
  const manager = new AgentManager({
    clients: { codex: client },
    timeline: new AgentTimeline(backend),
    logger,
  });
  onTestFinished(async () => {
    await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const running = waitForAgentLifecycle(manager, agent.id, "running");
  const run = manager.runAgent(agent.id, "hello");
  await running;
  await manager.flush();
  // The turn's error message is the write that fails.
  const failed = waitForAgentLifecycle(manager, agent.id, "error");
  backend.failNextAppend = true;
  session.pushEvent({
    type: "turn_failed",
    provider: "codex",
    turnId,
    error: "Selected model is at capacity.",
  });
  await expect(run).rejects.toThrow("Selected model is at capacity.");
  await failed;
});

test("a turn the provider started ends even when the timeline fails to record its metrics", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-metrics-record-failure-"));
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const backend = new DeferredTimelineBackend();
  const manager = new AgentManager({
    clients: { codex: client },
    timeline: new AgentTimeline(backend),
    logger,
  });
  onTestFinished(async () => {
    await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, model: "gpt-5.2-codex" },
    undefined,
    { workspaceId: undefined },
  );
  const running = waitForAgentLifecycle(manager, agent.id, "running");
  session.pushEvent({ type: "turn_started", provider: "codex", turnId: "provider-turn" });
  await running;
  const idle = waitForAgentLifecycle(manager, agent.id, "idle");
  backend.failNextStampTurnMetrics = true;
  session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "provider-turn" });
  await idle;
  expect(backend.failNextStampTurnMetrics).toBe(false);
});

test("an internal agent's history stays out of the daemon database", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-internal-timeline-"));
  const database = openTestTimelineDatabase();
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    timeline: createStoredAgentTimeline(database),
    logger,
  });
  onTestFinished(async () => {
    await manager.closeAgent(internal.id);
    await manager.closeAgent(visible.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  const internal = await manager.createAgent(
    { provider: "codex", cwd: workdir, internal: true },
    undefined,
    { workspaceId: undefined },
  );
  const visible = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const reply: AgentTimelineItem = { type: "assistant_message", text: "a commit message" };
  await manager.appendTimelineItem(internal.id, reply);
  await manager.appendTimelineItem(visible.id, reply);
  await manager.flush();

  expect(await manager.getTimeline(internal.id)).toEqual([reply]);
  const storedAgents = database.read((sql) =>
    sql
      .all<{ agent_id: string }>("SELECT agent_id FROM timeline_scopes")
      .map((row) => row.agent_id),
  );
  expect(storedAgents).toEqual([visible.id]);
});

test("reopening an agent the provider never gave a session keeps its saved history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reopen-without-session-"));
  const storagePath = join(workdir, "agents");
  const database = openTestTimelineDatabase();
  function startDaemon(): { manager: AgentManager; storage: AgentStorage } {
    const storage = new AgentStorage(storagePath, logger);
    const manager = new AgentManager({
      clients: { codex: new TestAgentClient() },
      registry: storage,
      timeline: createStoredAgentTimeline(database),
      logger,
    });
    return { manager, storage };
  }
  const first = startDaemon();
  const agent = await first.manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const reply: AgentTimelineItem = { type: "assistant_message", text: "kept across restarts" };
  await first.manager.appendTimelineItem(agent.id, reply);
  await first.manager.closeAgent(agent.id);
  await first.manager.flush();
  const record = await first.storage.get(agent.id);
  if (!record) throw new Error("Created agent was not persisted");
  await first.storage.upsert({ ...record, persistence: null });

  const second = startDaemon();
  onTestFinished(async () => {
    await second.manager.closeAgent(agent.id);
    await second.manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  await ensureAgentLoaded(agent.id, {
    agentManager: second.manager,
    agentStorage: second.storage,
    logger,
  });

  expect(await second.manager.getTimeline(agent.id)).toEqual([reply]);
});

test("markAgentUnread restores error attention on a read errored agent", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-mark-unread-error-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class ErrorClient extends TestAgentClient {
    readonly session = new TestAgentSession({ provider: "codex", cwd: workdir });

    override async createSession(): Promise<AgentSession> {
      return this.session;
    }
  }
  const client = new ErrorClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  onTestFinished(async () => {
    await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const running = waitForAgentLifecycle(manager, agent.id, "running");
  client.session.pushEvent({ type: "turn_started", provider: "codex", turnId: "failed-turn" });
  await running;
  const failed = waitForAgentLifecycle(manager, agent.id, "error");
  client.session.pushEvent({
    type: "turn_failed",
    provider: "codex",
    turnId: "failed-turn",
    error: "Selected model is at capacity.",
  });
  await failed;
  await manager.clearAgentAttention(agent.id);

  await manager.markAgentUnread(agent.id);

  expect(manager.getAgent(agent.id)?.attention).toMatchObject({
    requiresAttention: true,
    attentionReason: "error",
  });
  expect(await storage.get(agent.id)).toMatchObject({
    lastStatus: "error",
    requiresAttention: true,
    attentionReason: "error",
  });
});

test("markAgentUnread dispatches stored attention to every subscriber", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-mark-unread-dispatch-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  const created = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Stored unread dispatch" },
    undefined,
    { workspaceId: "workspace-1" },
  );
  await manager.closeAgent(created.id);

  const firstClientEvents: ManagedAgent[] = [];
  const secondClientEvents: ManagedAgent[] = [];
  for (const events of [firstClientEvents, secondClientEvents]) {
    manager.subscribe(
      (event) => {
        if (event.type === "agent_state" && event.agent.id === created.id) {
          events.push(event.agent);
        }
      },
      { replayState: false },
    );
  }

  await manager.markAgentUnread(created.id);

  for (const events of [firstClientEvents, secondClientEvents]) {
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: created.id,
      lifecycle: "closed",
      workspaceId: "workspace-1",
      attention: {
        requiresAttention: true,
        attentionReason: "finished",
        attentionTimestamp: expect.any(Date),
      },
    });
  }
  expect(await storage.get(created.id)).toMatchObject({
    requiresAttention: true,
    attentionReason: "finished",
    attentionTimestamp: expect.any(String),
  });
});

test("reloadAgentSession cancels active run and resumes existing session once thread_started is observed", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-reload-active-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class DelayedPersistenceSession extends TestAgentSession {
    private persistenceReady = false;
    private delayedInterrupted = false;
    private releaseGate: (() => void) | null = null;
    private readonly gate = new Promise<void>((resolve) => {
      this.releaseGate = resolve;
    });
    private activeTurnId: string | null = null;

    constructor(
      config: AgentSessionConfig,
      private readonly stableSessionId: string,
      initiallyReady = false,
    ) {
      super(config);
      this.persistenceReady = initiallyReady;
    }

    override async startTurn(): Promise<{ turnId: string }> {
      this.delayedInterrupted = false;
      const turnId = `delayed-turn-${Date.now()}`;
      this.activeTurnId = turnId;
      // Push turn_started, then thread_started, then wait on gate
      setTimeout(async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.persistenceReady = true;
        this.pushEvent({
          type: "thread_started",
          provider: this.provider,
          sessionId: this.stableSessionId,
        });
        await this.gate;
        if (this.delayedInterrupted) {
          this.pushEvent({
            type: "turn_canceled",
            provider: this.provider,
            reason: "Interrupted",
            turnId,
          });
        } else {
          this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
        }
      }, 0);
      return { turnId };
    }

    async getRuntimeInfo() {
      return {
        provider: this.provider,
        sessionId: this.persistenceReady ? this.stableSessionId : null,
        model: null,
        modeId: null,
      };
    }

    describePersistence() {
      if (!this.persistenceReady) {
        return null;
      }
      return {
        provider: this.provider,
        sessionId: this.stableSessionId,
      };
    }

    override async interrupt(): Promise<void> {
      this.delayedInterrupted = true;
      this.releaseGate?.();
    }

    async close(): Promise<void> {
      this.delayedInterrupted = true;
      this.releaseGate?.();
    }
  }

  class DelayedPersistenceClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    createSessionCalls = 0;
    resumeSessionCalls = 0;
    private nextSessionNumber = 1;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const sessionId = `delayed-session-${this.nextSessionNumber++}`;
      this.createSessionCalls += 1;
      return new DelayedPersistenceSession(config, sessionId);
    }

    async resumeSession(
      handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      this.resumeSessionCalls += 1;
      const metadata = (handle.metadata ?? {}) as Partial<AgentSessionConfig>;
      const merged: AgentSessionConfig = {
        ...metadata,
        ...overrides,
        provider: "codex",
        cwd: overrides?.cwd ?? metadata.cwd ?? process.cwd(),
      };
      return new DelayedPersistenceSession(merged, handle.sessionId, true);
    }
  }

  const client = new DelayedPersistenceClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000114",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );
  expect(snapshot.persistence).toBeNull();

  const stream = manager.streamAgent(snapshot.id, "hello");
  const first = await stream.next();
  expect(first.done).toBe(false);
  expect(first.value?.type).toBe("turn_started");

  // Wait for the thread_started event to propagate through subscribe
  // (it's a session-level event, not forwarded to the foreground stream)
  await vi.waitFor(() => {
    const active = manager.getAgent(snapshot.id);
    expect(active?.persistence?.sessionId).toBe("delayed-session-1");
  });

  const active = manager.getAgent(snapshot.id);
  expect(active?.lifecycle).toBe("running");

  const reloaded = await manager.reloadAgentSession(snapshot.id, {
    systemPrompt: "voice mode on",
  });

  expect(client.createSessionCalls).toBe(1);
  expect(client.resumeSessionCalls).toBe(1);
  expect(reloaded.persistence?.sessionId).toBe("delayed-session-1");

  // Drain stream after cancellation to ensure clean shutdown.
  while (true) {
    const next = await stream.next();
    if (next.done) {
      break;
    }
  }
});

test("fetchTimeline returns a bounded reset window when cursor epoch is stale", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-stale-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000118",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "one",
    text: "one",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "two",
    text: "two",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "three",
    text: "three",
  });

  const baseline = await manager.fetchTimeline(snapshot.id, {
    direction: "tail",
    limit: 2,
  });
  expect(baseline.rows).toHaveLength(2);

  const result = await manager.fetchTimeline(snapshot.id, {
    direction: "after",
    cursor: {
      epoch: "stale-epoch",
      seq: baseline.rows[baseline.rows.length - 1].seq,
    },
    limit: 1,
  });

  expect(result.reset).toBe(true);
  expect(result.staleCursor).toBe(true);
  expect(result.gap).toBe(false);
  expect(result.rows).toHaveLength(1);
  expect(result.rows[0]?.seq).toBe(3);
  expect(result.rows[result.rows.length - 1]?.seq).toBe(3);
  expect(result.hasOlder).toBe(true);

  const older = await manager.fetchTimeline(snapshot.id, {
    direction: "before",
    cursor: {
      epoch: result.epoch,
      seq: result.rows[0]?.seq ?? 0,
    },
    limit: 1,
  });

  expect(older.reset).toBe(false);
  expect(older.rows).toHaveLength(1);
  expect(older.rows[0]?.seq).toBe(2);
  expect(older.hasOlder).toBe(true);
});

test("getTimelineRows falls back to the in-memory timeline when no durable store is configured", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-rows-fallback-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000140",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    text: "row one",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    text: "row two",
  });

  await expect(manager.getTimelineRows(snapshot.id)).resolves.toEqual([
    {
      seq: 2,
      seqStart: 1,
      seqEnd: 2,
      sourceSeqRanges: [{ startSeq: 1, endSeq: 2 }],
      collapsed: ["assistant_merge"],
      timestamp: expect.any(String),
      provider: "codex",
      item: { type: "assistant_message", text: "row onerow two" },
    },
  ]);
});

test("getAgent does not expose committed history internals once manager owns the seam", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-boundary-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000138",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.appendTimelineItem(snapshot.id, {
    type: "user_message",
    text: "hello boundary",
    messageId: "msg-boundary-1",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    text: "history stays behind manager",
  });

  const live = manager.getAgent(snapshot.id) as Record<string, unknown>;
  expect(live).not.toBeNull();
  expect("timeline" in live).toBe(false);
  expect("timelineRows" in live).toBe(false);
  expect("timelineNextSeq" in live).toBe(false);

  expect(await manager.getTimeline(snapshot.id)).toEqual([
    {
      type: "user_message",
      text: "hello boundary",
      messageId: "msg-boundary-1",
    },
    {
      type: "assistant_message",
      text: "history stays behind manager",
    },
  ]);

  const fetched = await manager.fetchTimeline(snapshot.id, {
    direction: "tail",
    limit: 0,
  });
  expect(fetched.rows.map((row) => row.seq)).toEqual([1, 2]);
});

test("streams coalesced assistant chunks and retains the projected message", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-provisional-timeline-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new StreamingAssistantClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000120",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const streamEvents: Array<{
    seq?: number;
    epoch?: string;
    eventType?: string;
    itemType?: string;
    text?: string;
  }> = [];
  manager.subscribe(
    (event) => {
      if (event.type !== "agent_stream") {
        return;
      }
      streamEvents.push({
        seq: event.seq,
        epoch: event.epoch,
        eventType: event.event.type,
        itemType: event.event.type === "timeline" ? event.event.item.type : undefined,
        text:
          event.event.type === "timeline" && event.event.item.type === "assistant_message"
            ? event.event.item.text
            : undefined,
      });
    },
    { agentId: snapshot.id, replayState: false },
  );

  const stream = manager.streamAgent(snapshot.id, "hello");
  while (true) {
    const next = await stream.next();
    if (next.done) {
      break;
    }
  }

  // The coalescer flushes the first chunk on the leading edge, so "final " ships
  // as its own event and "reply" follows on the trailing window. History retains
  // their complete projected assistant message.
  const assistantTimelineEvents = streamEvents.filter(
    (event) => event.itemType === "assistant_message",
  );
  expect(assistantTimelineEvents).toHaveLength(2);
  expect(assistantTimelineEvents[0]).toMatchObject({
    eventType: "timeline",
    itemType: "assistant_message",
    text: "final ",
    seq: 1,
    epoch: expect.any(String),
  });
  expect(assistantTimelineEvents[1]).toMatchObject({
    eventType: "timeline",
    itemType: "assistant_message",
    text: "reply",
    seq: 2,
    epoch: expect.any(String),
  });

  expect(await manager.getTimeline(snapshot.id)).toEqual([
    {
      type: "assistant_message",
      text: "final reply",
    },
  ]);
  const fetched = await manager.fetchTimeline(snapshot.id, {
    direction: "tail",
    limit: 0,
  });
  expect(fetched.rows).toHaveLength(1);
  expect(fetched.rows[0]).toMatchObject({ seqStart: 1, seqEnd: 2 });
  expect(assistantTimelineEvents[0]?.epoch).toBe(fetched.epoch);
  expect(projectTimelineRows({ rows: fetched.rows, mode: "projected" }).map((e) => e.item)).toEqual(
    [
      {
        type: "assistant_message",
        text: "final reply",
      },
    ],
  );
});

test("fetchTimeline supports older-history pagination with before seq", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-before-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000119",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "first",
    text: "first",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "second",
    text: "second",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "third",
    text: "third",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "fourth",
    text: "fourth",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "fifth",
    text: "fifth",
  });

  const result = await manager.fetchTimeline(snapshot.id, {
    direction: "before",
    cursor: {
      epoch: (await manager.fetchTimeline(snapshot.id)).epoch,
      seq: 5,
    },
    limit: 2,
  });

  expect(result.rows).toHaveLength(2);
  expect(result.rows[0]?.seq).toBe(3);
  expect(result.rows[1]?.seq).toBe(4);
  expect(result.hasOlder).toBe(true);
  expect(result.hasNewer).toBe(true);
});

test("does not trim committed history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-unbounded-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000120",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "first",
    text: "first",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "second",
    text: "second",
  });
  await manager.appendTimelineItem(snapshot.id, {
    type: "assistant_message",
    messageId: "third",
    text: "third",
  });

  const fetched = await manager.fetchTimeline(snapshot.id, {
    direction: "tail",
    limit: 0,
  });
  expect(fetched.rows).toHaveLength(3);
  expect(fetched.window.minSeq).toBe(1);
  expect(fetched.window.maxSeq).toBe(3);
});

test("history import preserves assistant chunk, reasoning, and tool timeline history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-canonical-assistant-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class ChunkedAssistantHistorySession extends TestAgentSession {
    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "chunk one " },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "chunk two" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "reasoning", text: "internal" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: {
          type: "tool_call",
          callId: "call-history-1",
          name: "shell",
          status: "completed",
          detail: {
            type: "shell",
            command: "echo hi",
            output: "hi\n",
            exitCode: 0,
          },
          error: null,
        },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "final answer" },
      };
    }
  }

  class ChunkedAssistantHistoryClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ChunkedAssistantHistorySession(config);
    }

    async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new ChunkedAssistantHistorySession({
        provider: "codex",
        cwd: config?.cwd ?? tmpdir(),
      });
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ChunkedAssistantHistoryClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000121",
  });

  const snapshot = await resumeWithProviderHistory(manager, workdir);

  expect(await manager.getTimeline(snapshot.id)).toEqual([
    { type: "assistant_message", text: "chunk one chunk two" },
    { type: "reasoning", text: "internal" },
    {
      type: "tool_call",
      callId: "call-history-1",
      name: "shell",
      status: "completed",
      detail: {
        type: "shell",
        command: "echo hi",
        output: "hi\n",
        exitCode: 0,
      },
      error: null,
    },
    { type: "assistant_message", text: "final answer" },
  ]);
});

test("history import preserves reasoning between assistant chunks", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-reasoning-interleave-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class ReasoningInterleavedHistorySession extends TestAgentSession {
    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "before reasoning " },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "reasoning", text: "internal step" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "after reasoning" },
      };
    }
  }

  class ReasoningInterleavedHistoryClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ReasoningInterleavedHistorySession(config);
    }

    async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new ReasoningInterleavedHistorySession({
        provider: "codex",
        cwd: config?.cwd ?? tmpdir(),
      });
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ReasoningInterleavedHistoryClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000122",
  });

  const snapshot = await resumeWithProviderHistory(manager, workdir);

  expect(await manager.getTimeline(snapshot.id)).toEqual([
    {
      type: "assistant_message",
      text: "before reasoning ",
    },
    { type: "reasoning", text: "internal step" },
    { type: "assistant_message", text: "after reasoning" },
  ]);
});

test("createAgent fails when generated agent ID is not a UUID", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "not-a-uuid",
  });

  await expect(
    manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    ),
  ).rejects.toThrow("createAgent: agentId must be a UUID");
});

test("createAgent fails when explicit agent ID is not a UUID", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  await expect(
    manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      "not-a-uuid",
      { workspaceId: undefined },
    ),
  ).rejects.toThrow("createAgent: agentId must be a UUID");
});

test("createAgent persists provided title before returning", async () => {
  const agentId = "00000000-0000-4000-8000-000000000102";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => agentId,
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Fix Login Bug",
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.id).toBe(agentId);
  expect(snapshot.lifecycle).toBe("idle");

  const persisted = await storage.get(agentId);
  expect(persisted?.title).toBe("Fix Login Bug");
  expect(persisted?.id).toBe(agentId);
});

test("createAgent populates runtimeInfo after session creation", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000103",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      model: "gpt-5.2-codex",
      modeId: "full-access",
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.runtimeInfo).toBeDefined();
  expect(snapshot.runtimeInfo?.model).toBe("gpt-5.2-codex");
  expect(snapshot.runtimeInfo?.sessionId).toBe(snapshot.persistence?.sessionId);
});

test("runAgent refreshes runtimeInfo after completion", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000104",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.runtimeInfo?.model).toBe("gpt-5.4");

  await manager.runAgent(snapshot.id, "hello");

  const refreshed = manager.getAgent(snapshot.id);
  expect(refreshed?.runtimeInfo?.model).toBe("gpt-5.2-codex");
});

test("waitForAgentEvent does not resolve idle until foreground turn is finalized", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-wait-coherence-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const releaseTurnCompleted = deferred<void>();

  class SlowTerminalSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      this.interrupted = false;
      const turnId = `turn-${++this.turnIdCounter}`;
      void (async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        await releaseTurnCompleted.promise;
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      })();
      return { turnId };
    }
  }

  class SlowTerminalClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new SlowTerminalSession(config);
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new SlowTerminalClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000124",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const stream = manager.streamAgent(snapshot.id, "hello");
  const consumePromise = (async () => {
    for await (const _event of stream) {
      // Drain events so manager lifecycle progresses naturally.
    }
  })();

  // Wait for the turn to start
  await new Promise<void>((resolve) => setTimeout(resolve, 20));

  const waitPromise = manager.waitForAgentEvent(snapshot.id);

  // Should still be pending because turn_completed hasn't arrived
  const earlyResolution = await Promise.race([
    waitPromise.then(() => "resolved"),
    new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 50)),
  ]);
  expect(earlyResolution).toBe("pending");

  // Release the turn_completed event
  releaseTurnCompleted.resolve();
  const waited = await waitPromise;
  expect(waited.status).toBe("idle");

  await consumePromise;
});

test("waitForAgentRunStart resolves while a foreground run is still only pending", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fast-start-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000124",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const run = manager.streamAgent(snapshot.id, "fast");
  const drainRun = (async () => {
    for await (const _event of run) {
      // Drain the fast foreground turn.
    }
  })();

  await expect(manager.waitForAgentRunStart(snapshot.id)).resolves.toBeUndefined();

  await drainRun;
  expect(manager.getAgent(snapshot.id)?.lifecycle).toBe("idle");
});

test("waitForAgentRunStart ignores a prior turn error while the next run starts", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-error-resume-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const retryStartEntered = deferred<void>();
  const releaseRetryStart = deferred<void>();

  class ErrorThenResumeSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = `turn-${++this.turnIdCounter}`;
      if (this.turnIdCounter === 1) {
        void (async () => {
          this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
          this.pushEvent({
            type: "turn_failed",
            provider: this.provider,
            turnId,
            error: "model at capacity",
          });
        })();
        return { turnId };
      }

      retryStartEntered.resolve();
      await releaseRetryStart.promise;
      void (async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      })();
      return { turnId };
    }
  }

  class ErrorThenResumeClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ErrorThenResumeSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new ErrorThenResumeClient() },
    registry: storage,
    logger,
  });
  let agentId: string | null = null;

  try {
    const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = snapshot.id;

    await manager.runAgent(agentId, "fail").catch(() => undefined);
    expect(manager.getAgent(agentId)?.lifecycle).toBe("error");

    const dispatch = await startAgentRun(manager, agentId, "resume", logger);
    expect(dispatch.disposition).toBe("turn_started");
    const wait = manager.waitForAgentRunStart(agentId);
    let earlyResult: "pending" | "resolved" | "rejected" = "pending";
    void wait.then(
      () => {
        earlyResult = "resolved";
        return earlyResult;
      },
      () => {
        earlyResult = "rejected";
        return earlyResult;
      },
    );
    await retryStartEntered.promise;
    await Promise.resolve();

    expect(earlyResult).toBe("pending");
    releaseRetryStart.resolve();
    await expect(wait).resolves.toBeUndefined();
    await manager.waitForAgentEvent(agentId);
  } finally {
    releaseRetryStart.resolve();
    if (agentId) await manager.closeAgent(agentId).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("replaceAgentRun does not emit idle or resolve waiters between interrupted and replacement runs", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-replace-run-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const allowFirstRunToEnd = deferred<void>();
  const allowSecondRunToEnd = deferred<void>();

  class ReplaceRunSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      this.interrupted = false;
      const turnId = `turn-${++this.turnIdCounter}`;
      const turnNum = this.turnIdCounter;

      void (async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        if (turnNum === 1) {
          await allowFirstRunToEnd.promise;
          this.pushEvent({
            type: "turn_canceled",
            provider: this.provider,
            reason: "interrupted",
            turnId,
          });
        } else {
          await allowSecondRunToEnd.promise;
          this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
        }
      })();
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      this.interrupted = true;
      allowFirstRunToEnd.resolve();
    }
  }

  class ReplaceRunClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ReplaceRunSession(config);
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ReplaceRunClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000125",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const lifecycleUpdates: string[] = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type !== "agent_state" || event.agent.id !== snapshot.id) {
        return;
      }
      lifecycleUpdates.push(event.agent.lifecycle);
    },
    { agentId: snapshot.id, replayState: false },
  );

  const firstRun = manager.streamAgent(snapshot.id, "first run");
  const firstRunDrain = (async () => {
    for await (const _event of firstRun) {
      // Drain events so lifecycle updates are applied.
    }
  })();

  await manager.waitForAgentRunStart(snapshot.id);

  const waitPromise = manager.waitForAgentEvent(snapshot.id);
  const secondRun = await manager.replaceAgentRun(snapshot.id, "second run");
  const secondRunDrain = (async () => {
    for await (const _event of secondRun) {
      // Drain replacement run.
    }
  })();

  await manager.waitForAgentRunStart(snapshot.id);

  const prematureResolution = await Promise.race([
    waitPromise.then(() => "resolved"),
    new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 50)),
  ]);
  expect(prematureResolution).toBe("pending");

  const runningIndexes = lifecycleUpdates.reduce<number[]>((indexes, status, index) => {
    if (status === "running") {
      indexes.push(index);
    }
    return indexes;
  }, []);
  expect(runningIndexes.length).toBeGreaterThanOrEqual(2);

  const firstReplacementRunningIndex = runningIndexes[1];
  expect(lifecycleUpdates.slice(0, firstReplacementRunningIndex).includes("idle")).toBe(false);

  allowSecondRunToEnd.resolve();

  const waited = await waitPromise;
  expect(waited.status).toBe("idle");

  await firstRunDrain;
  await secondRunDrain;
  unsubscribe();
});

test("onStop hears a stop before the agent settles and ignores a replacing prompt", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-on-stop-"));
  onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));

  class HeldTurnSession extends TestAgentSession {
    private turns = 0;
    private activeTurnId: string | null = null;

    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = `held-turn-${++this.turns}`;
      this.activeTurnId = turnId;
      setTimeout(() => {
        if (this.activeTurnId === turnId)
          this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      const turnId = this.activeTurnId;
      if (!turnId) return;
      this.activeTurnId = null;
      this.pushEvent({
        type: "turn_canceled",
        provider: this.provider,
        reason: "interrupted",
        turnId,
      });
    }
  }

  class HeldTurnClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HeldTurnSession(config);
    }
  }

  const manager = new AgentManager({ clients: { codex: new HeldTurnClient() }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const stops: Array<{ agentId: string; lifecycle: string | undefined }> = [];
  const unsubscribe = manager.onStop((agentId) => {
    stops.push({ agentId, lifecycle: manager.getAgent(agentId)?.lifecycle });
  });
  const drain = async (run: AsyncGenerator<AgentStreamEvent>) => {
    for await (const _event of run) {
      // Drain events so lifecycle updates are applied.
    }
  };

  const first = drain(manager.streamAgent(agent.id, "first run"));
  await manager.waitForAgentRunStart(agent.id);
  const second = drain(await manager.replaceAgentRun(agent.id, "second run"));
  await manager.waitForAgentRunStart(agent.id);
  expect(stops).toEqual([]);

  await expect(manager.cancelAgentRun(agent.id)).resolves.toEqual({ status: "settled" });
  expect(stops).toEqual([{ agentId: agent.id, lifecycle: "running" }]);
  expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");

  // Nothing is running, so there is no turn to stop.
  await expect(manager.cancelAgentRun(agent.id)).resolves.toEqual({ status: "not_running" });
  expect(stops).toHaveLength(1);

  unsubscribe();
  await Promise.all([first, second]);
});

test("replaceAgentRun stays running when a stale old terminal arrives before the replacement turn is current", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-replace-stale-terminal-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const secondStartEntered = deferred<void>();
  const interruptStarted = deferred<void>();
  const allowInterruptToFinish = deferred<void>();
  const allowSecondStartToResolve = deferred<void>();
  const allowSecondTurnToComplete = deferred<void>();
  let capturedSession: StaleReplacementSession | null = null;

  class StaleReplacementSession extends TestAgentSession {
    private localTurnCounter = 0;

    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = `turn-${++this.localTurnCounter}`;
      const turnNum = this.localTurnCounter;

      if (turnNum === 1) {
        setTimeout(() => {
          this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        }, 0);
        return { turnId };
      }

      secondStartEntered.resolve();
      await allowSecondStartToResolve.promise;
      setTimeout(async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        await allowSecondTurnToComplete.promise;
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      interruptStarted.resolve();
      await allowInterruptToFinish.promise;
      this.pushEvent({
        type: "turn_canceled",
        provider: this.provider,
        reason: "Interrupted",
        turnId: "turn-1",
      });
    }
  }

  class StaleReplacementClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      capturedSession = new StaleReplacementSession(config);
      return capturedSession;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new StaleReplacementClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000126",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const stateUpdates: Array<{ lifecycle: string; updatedAt: number }> = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type !== "agent_state" || event.agent.id !== snapshot.id) {
        return;
      }
      stateUpdates.push({
        lifecycle: event.agent.lifecycle,
        updatedAt: event.agent.updatedAt.getTime(),
      });
    },
    { agentId: snapshot.id, replayState: false },
  );

  const firstRun = manager.streamAgent(snapshot.id, "first run", {
    clientMessageId: "first-client-message",
  });
  const firstRunDrain = (async () => {
    for await (const _event of firstRun) {
      // Drain events so lifecycle updates are applied.
    }
  })();

  await manager.waitForAgentRunStart(snapshot.id);

  const replaceUpdatesStart = stateUpdates.length;
  const beforeReplaceUpdatedAt = manager.getAgent(snapshot.id)?.updatedAt.getTime() ?? 0;
  const secondRunPromise = manager.replaceAgentRun(snapshot.id, "replacement run", {
    clientMessageId: "replacement-client-message",
  });

  await interruptStarted.promise;
  const replacementUpdates = stateUpdates.slice(replaceUpdatesStart);
  expect(
    replacementUpdates.some(
      (update) => update.lifecycle === "running" && update.updatedAt > beforeReplaceUpdatedAt,
    ),
  ).toBe(true);
  expect(replacementUpdates.map((update) => update.lifecycle)).not.toContain("idle");
  allowInterruptToFinish.resolve();

  const secondRun = await secondRunPromise;
  const secondRunDrain = (async () => {
    for await (const _event of secondRun) {
      // Drain replacement run.
    }
  })();
  await secondStartEntered.promise;

  const replaceGapSnapshot = manager.getAgent(snapshot.id) as
    | {
        pendingTurnClaim: "replacement" | "queued_follow_up" | null;
        activeForegroundTurnId: string | null;
        lifecycle: string;
      }
    | undefined;
  expect(replaceGapSnapshot?.pendingTurnClaim).toBe("replacement");
  expect(replaceGapSnapshot?.activeForegroundTurnId).toBeNull();
  expect(replaceGapSnapshot?.lifecycle).toBe("running");

  const replacementStart = manager.waitForAgentRunStart(snapshot.id);
  const prematureStart = await Promise.race([
    replacementStart.then(() => "resolved"),
    new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 50)),
  ]);
  expect(prematureStart).toBe("pending");

  capturedSession!.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-1" });
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(manager.getAgent(snapshot.id)?.lifecycle).toBe("running");
  expect(stateUpdates.at(-1)?.lifecycle).toBe("running");
  expect(stateUpdates.slice(replaceUpdatesStart).map((update) => update.lifecycle)).not.toContain(
    "idle",
  );

  allowSecondStartToResolve.resolve();

  await replacementStart;
  capturedSession!.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-1" });
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(
    (await manager.fetchTimeline(snapshot.id, { direction: "tail", limit: 0 })).rows.find(
      (row) =>
        row.item.type === "user_message" &&
        row.item.clientMessageId === "replacement-client-message",
    )?.item,
  ).toMatchObject({ messageId: "replacement-client-message" });
  allowSecondTurnToComplete.resolve();
  await firstRunDrain;
  await secondRunDrain;
  unsubscribe();
});

test("applies live autonomous events and preserves usage omitted from completion", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-live-events-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  let capturedSession: TestAgentSession | null = null;

  class LiveEventClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      capturedSession = new TestAgentSession(config);
      return capturedSession;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new LiveEventClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000125",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const lifecycleUpdates: string[] = [];
  let sawRunningState = false;
  let resolveSettled!: () => void;
  const settled = new Promise<void>((resolve) => {
    resolveSettled = resolve;
  });
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === snapshot.id) {
        lifecycleUpdates.push(event.agent.lifecycle);
        if (event.agent.lifecycle === "running") {
          sawRunningState = true;
        }
        if (sawRunningState && event.agent.lifecycle === "idle") {
          resolveSettled();
        }
      }
    },
    { agentId: snapshot.id, replayState: false },
  );

  // Push autonomous events through the session's subscribe() callbacks
  const autonomousTurnId = "autonomous-turn-1";
  capturedSession!.pushEvent({
    type: "turn_started",
    provider: "codex",
    turnId: autonomousTurnId,
  });
  await vi.waitFor(() => {
    const running = manager.getAgent(snapshot.id);
    expect(running?.lifecycle).toBe("running");
    expect(running ? toAgentPayload(running).activeTurn : null).toEqual({
      turnId: autonomousTurnId,
      startedAt: expect.any(String),
    });
  });
  capturedSession!.pushEvent({
    type: "usage_updated",
    provider: "codex",
    usage: {
      inputTokens: 10,
      contextWindowMaxTokens: 200_000,
      contextWindowUsedTokens: 175,
    },
    turnId: autonomousTurnId,
  });
  capturedSession!.pushEvent({
    type: "timeline",
    provider: "codex",
    item: { type: "assistant_message", text: "AUTONOMOUS_PUMP_MESSAGE" },
    turnId: autonomousTurnId,
  });
  capturedSession!.pushEvent({
    type: "turn_completed",
    provider: "codex",
    turnId: autonomousTurnId,
  });
  await settled;

  const updated = manager.getAgent(snapshot.id);
  expect(updated?.lifecycle).toBe("idle");
  expect(updated ? toAgentPayload(updated).activeTurn : null).toBeNull();
  expect(updated?.lastUsage).toEqual({
    inputTokens: 10,
    contextWindowMaxTokens: 200_000,
    contextWindowUsedTokens: 175,
  });
  expect(await manager.getTimeline(snapshot.id)).toContainEqual({
    type: "assistant_message",
    text: "AUTONOMOUS_PUMP_MESSAGE",
  });
  expect(lifecycleUpdates).toContain("running");
  expect(lifecycleUpdates).toContain("idle");
});

test("ignores stale autonomous terminals without lowering the active turn lifecycle", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-autonomous-terminal-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let capturedSession: TestAgentSession | null = null;

  class LiveEventClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      capturedSession = new TestAgentSession(config);
      return capturedSession;
    }
  }

  const manager = new AgentManager({
    clients: { codex: new LiveEventClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000135",
  });
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  capturedSession!.pushEvent({
    type: "turn_completed",
    provider: "codex",
    turnId: "prior-untracked-turn",
    usage: { inputTokens: 7 },
  });
  capturedSession!.pushEvent({
    type: "turn_failed",
    provider: "codex",
    turnId: "prior-untracked-turn",
    error: "turn-b marker",
  });
  await vi.waitFor(() => {
    const priorFailure = manager.getAgent(snapshot.id);
    expect(priorFailure?.lastError).toBe("turn-b marker");
    expect(priorFailure?.lastUsage).toEqual({ inputTokens: 7 });
  });

  capturedSession!.pushEvent({ type: "turn_started", provider: "codex", turnId: "turn-b" });
  await vi.waitFor(() => {
    const running = manager.getAgent(snapshot.id);
    expect(running?.lifecycle).toBe("running");
    expect(running ? toAgentPayload(running).activeTurn?.turnId : null).toBe("turn-b");
    expect(running?.lastError).toBeUndefined();
  });

  const active = manager.getAgent(snapshot.id)!;
  active.pendingPermissions.set("turn-b-permission", {
    id: "turn-b-permission",
    provider: "codex",
    name: "Current turn permission",
    kind: "tool",
  });
  const timelineBeforeStaleTerminals = await manager.getTimeline(snapshot.id);

  const staleTerminals: AgentStreamEvent[] = [
    {
      type: "turn_completed",
      provider: "codex",
      turnId: "turn-a",
      usage: { inputTokens: 99 },
    },
    { type: "turn_failed", provider: "codex", turnId: "turn-a", error: "late failure" },
    { type: "turn_canceled", provider: "codex", turnId: "turn-a", reason: "late cancel" },
  ];
  for (const terminal of staleTerminals) {
    const processed = new Promise<void>((resolve) => {
      const unsubscribe = manager.subscribe(
        (event) => {
          if (
            event.type === "agent_stream" &&
            event.agentId === snapshot.id &&
            event.event.type === terminal.type
          ) {
            unsubscribe();
            resolve();
          }
        },
        { agentId: snapshot.id, replayState: false },
      );
    });
    capturedSession!.pushEvent(terminal);
    await processed;
    const stillRunning = manager.getAgent(snapshot.id);
    expect(stillRunning?.lifecycle).toBe("running");
    expect(stillRunning ? toAgentPayload(stillRunning).activeTurn?.turnId : null).toBe("turn-b");
    expect(stillRunning?.lastError).toBeUndefined();
    expect(stillRunning?.lastUsage).toEqual({ inputTokens: 7 });
    expect(stillRunning?.pendingPermissions.has("turn-b-permission")).toBe(true);
    expect(await manager.getTimeline(snapshot.id)).toEqual(timelineBeforeStaleTerminals);
  }

  capturedSession!.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-b" });
  await vi.waitFor(() => {
    const settled = manager.getAgent(snapshot.id);
    expect(settled?.lifecycle).toBe("idle");
    expect(settled ? toAgentPayload(settled).activeTurn : null).toBeNull();
  });
});

test("preserves terminal fallback when no active turn identity was observed", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-untracked-terminal-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let capturedSession: TestAgentSession | null = null;

  class LiveEventClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      capturedSession = new TestAgentSession(config);
      return capturedSession;
    }
  }

  const manager = new AgentManager({
    clients: { codex: new LiveEventClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000136",
  });
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  capturedSession!.pushEvent({
    type: "turn_failed",
    provider: "codex",
    turnId: "untracked-turn",
    error: "untracked failure",
  });

  await vi.waitFor(() => {
    const failed = manager.getAgent(snapshot.id);
    expect(failed?.lifecycle).toBe("error");
    expect(failed?.lastError).toBe("untracked failure");
  });
  expect(await manager.getTimeline(snapshot.id)).toContainEqual(
    expect.objectContaining({
      type: "assistant_message",
      text: expect.stringContaining("untracked failure"),
    }),
  );
});

test("cancelAgentRun waits for an acknowledged autonomous interrupt to settle", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-live-cancel-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class LiveInterruptSession extends TestAgentSession {
    public interruptCount = 0;
    readonly interruptCalled = deferred<void>();

    override async interrupt(): Promise<void> {
      this.interruptCount += 1;
      this.interruptCalled.resolve(undefined);
    }
  }

  class LiveInterruptClient extends TestAgentClient {
    lastSession: LiveInterruptSession | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new LiveInterruptSession(config);
      this.lastSession = session;
      return session;
    }
  }

  const client = new LiveInterruptClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000129",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const capturedSession = client.lastSession!;

  await new Promise<void>((resolve) => {
    const unsubscribe = manager.subscribe(
      (event) => {
        if (event.type !== "agent_state") {
          return;
        }
        if (event.agent.id !== snapshot.id) {
          return;
        }
        if (event.agent.lifecycle !== "running") {
          return;
        }
        unsubscribe();
        resolve();
      },
      { agentId: snapshot.id, replayState: false },
    );
    capturedSession.pushEvent({
      type: "turn_started",
      provider: "codex",
      turnId: "autonomous-cancel-1",
    });
  });

  const beforeCancel = manager.getAgent(snapshot.id);
  expect(beforeCancel?.lifecycle).toBe("running");
  expect(beforeCancel?.activeForegroundTurnId).toBeNull();

  let cancelSettled = false;
  const cancelPromise = manager.cancelAgentRun(snapshot.id).finally(() => {
    cancelSettled = true;
  });
  await capturedSession.interruptCalled.promise;
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(cancelSettled).toBe(false);
  expect(client.lastSession?.interruptCount).toBe(1);

  capturedSession.pushEvent({
    type: "turn_canceled",
    provider: "codex",
    turnId: "autonomous-cancel-1",
    reason: "interrupted",
  });

  await expect(cancelPromise).resolves.toEqual({ status: "settled" });
  expect(manager.getAgent(snapshot.id)?.lifecycle).toBe("idle");
});

test("failed replacement cancellation preserves an autonomous running state", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-live-replace-rejected-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);

  class RejectingLiveInterruptSession extends TestAgentSession {
    override async interrupt(): Promise<void> {
      throw new Error("provider still owns the autonomous turn");
    }
  }

  class RejectingLiveInterruptClient extends TestAgentClient {
    readonly session = new RejectingLiveInterruptSession({
      provider: "codex",
      cwd: workdir,
    });

    override async createSession(): Promise<AgentSession> {
      return this.session;
    }
  }

  const client = new RejectingLiveInterruptClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    rescueTimeouts: { interruptSessionMs: 10 },
    idFactory: () => "00000000-0000-4000-8000-000000000130",
  });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const running = waitForAgentLifecycle(manager, agent.id, "running");

    client.session.pushEvent({
      type: "turn_started",
      provider: "codex",
      turnId: "autonomous-replace-1",
    });
    await running;

    await expect(manager.replaceAgentRun(agent.id, "replacement prompt")).rejects.toThrow(
      `Cannot replace agent ${agent.id} because its active run cancellation was not acknowledged`,
    );
    expect(manager.getAgent(agent.id)).toMatchObject({
      lifecycle: "running",
      activeForegroundTurnId: null,
    });
  } finally {
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("waitForAgentEvent waitForActive resolves for autonomous live-event run", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-live-wait-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  let capturedSession: TestAgentSession | null = null;

  class LiveEventClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new TestAgentSession(config);
      capturedSession = session;
      return session;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new LiveEventClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000126",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const autonomousTurnId = "autonomous-wait-1";
  const waitPromise = manager.waitForAgentEvent(snapshot.id, { waitForActive: true });
  capturedSession!.pushEvent({
    type: "turn_started",
    provider: "codex",
    turnId: autonomousTurnId,
  });
  capturedSession!.pushEvent({
    type: "turn_completed",
    provider: "codex",
    turnId: autonomousTurnId,
  });

  const result = await waitPromise;
  expect(result.status).toBe("idle");
});

test("autonomous events arriving during foreground run are processed via subscribe", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-live-during-fg-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const releaseForeground = deferred<void>();

  let capturedSession: TestAgentSession | null = null;

  class ForegroundSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "fg-turn-1";
      setTimeout(async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        await releaseForeground.promise;
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }
  }

  class ForegroundClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new ForegroundSession(config);
      capturedSession = session;
      return session;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ForegroundClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000127",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const foreground = manager.streamAgent(snapshot.id, "foreground run");
  const foregroundResults = (async () => {
    const events: AgentStreamEvent[] = [];
    for await (const event of foreground) {
      events.push(event);
    }
    return events;
  })();

  // Wait for the foreground turn to start (lifecycle -> running)
  await new Promise<void>((resolve) => {
    const unsub = manager.subscribe(
      (event) => {
        if (
          event.type === "agent_state" &&
          event.agent.id === snapshot.id &&
          event.agent.lifecycle === "running"
        ) {
          unsub();
          resolve();
        }
      },
      { agentId: snapshot.id, replayState: true },
    );
  });

  // Push autonomous events while foreground is active
  const autonomousTurnId = "autonomous-during-fg-1";
  capturedSession!.pushEvent({
    type: "turn_started",
    provider: "codex",
    turnId: autonomousTurnId,
  });
  await vi.waitFor(() => {
    const running = manager.getAgent(snapshot.id);
    expect(running?.lifecycle).toBe("running");
    expect(running ? toAgentPayload(running).activeTurn?.turnId : null).toBe("fg-turn-1");
  });
  capturedSession!.pushEvent({
    type: "timeline",
    provider: "codex",
    item: { type: "assistant_message", text: "AUTONOMOUS_DURING_FOREGROUND" },
    turnId: autonomousTurnId,
  });
  capturedSession!.pushEvent({
    type: "turn_completed",
    provider: "codex",
    turnId: autonomousTurnId,
  });

  await vi.waitFor(async () =>
    expect(await manager.getTimeline(snapshot.id)).toContainEqual({
      type: "assistant_message",
      text: "AUTONOMOUS_DURING_FOREGROUND",
    }),
  );
  const stillForeground = manager.getAgent(snapshot.id);
  expect(stillForeground?.lifecycle).toBe("running");
  expect(stillForeground ? toAgentPayload(stillForeground).activeTurn?.turnId : null).toBe(
    "fg-turn-1",
  );

  releaseForeground.resolve();
  const foregroundEvents = await foregroundResults;

  // Foreground stream should contain its own turn events but NOT autonomous events
  expect(foregroundEvents.some((event) => event.type === "turn_completed")).toBe(true);
  expect(
    foregroundEvents.some(
      (event) =>
        event.type === "timeline" &&
        event.item.type === "assistant_message" &&
        event.item.text.includes("AUTONOMOUS_DURING_FOREGROUND"),
    ),
  ).toBe(false);

  // Autonomous timeline item should still be recorded in the agent timeline
  expect(await manager.getTimeline(snapshot.id)).toContainEqual({
    type: "assistant_message",
    text: "AUTONOMOUS_DURING_FOREGROUND",
  });
});

test("subscribe error isolation: throwing subscriber does not break event flow", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-subscribe-isolation-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  let capturedSession: TestAgentSession | null = null;

  class IsolationClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new TestAgentSession(config);
      capturedSession = session;
      return session;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new IsolationClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000128",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const receivedEvents: string[] = [];
  const settled = new Promise<void>((resolve) => {
    manager.subscribe(
      (event) => {
        if (
          event.type === "agent_state" &&
          event.agent.id === snapshot.id &&
          event.agent.lifecycle === "idle"
        ) {
          resolve();
        }
        if (event.type === "agent_stream" && event.agentId === snapshot.id) {
          receivedEvents.push(event.event.type);
        }
      },
      { agentId: snapshot.id, replayState: false },
    );
  });

  const autonomousTurnId = "autonomous-isolation-1";
  capturedSession!.pushEvent({
    type: "turn_started",
    provider: "codex",
    turnId: autonomousTurnId,
  });
  capturedSession!.pushEvent({
    type: "timeline",
    provider: "codex",
    item: { type: "assistant_message", text: "EVENT_AFTER_ERROR" },
    turnId: autonomousTurnId,
  });
  capturedSession!.pushEvent({
    type: "turn_completed",
    provider: "codex",
    turnId: autonomousTurnId,
  });

  await settled;

  expect(receivedEvents).toContain("turn_started");
  expect(receivedEvents).toContain("timeline");
  expect(receivedEvents).toContain("turn_completed");
  expect(await manager.getTimeline(snapshot.id)).toContainEqual({
    type: "assistant_message",
    text: "EVENT_AFTER_ERROR",
  });
});

test("keeps updatedAt monotonic when user message and run start happen in the same millisecond", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000120",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_750_000_000_000);
  try {
    await manager.appendTimelineItem(snapshot.id, { type: "user_message", text: "hello" });
    const afterMessage = manager.getAgent(snapshot.id);
    expect(afterMessage).toBeDefined();
    const messageUpdatedAt = afterMessage!.updatedAt.getTime();

    const stream = manager.streamAgent(snapshot.id, "hello");
    // Advance the generator so startTurn runs and lifecycle transitions to running
    await stream.next();
    const afterRunStart = manager.getAgent(snapshot.id);
    expect(afterRunStart).toBeDefined();
    expect(afterRunStart!.updatedAt.getTime()).toBeGreaterThan(messageUpdatedAt);

    // Drain the rest of the stream
    while (true) {
      const next = await stream.next();
      if (next.done) break;
    }
  } finally {
    nowSpy.mockRestore();
  }
});

test("runAgent assembles finalText from trailing assistant chunks", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const expectedFinalText =
    '```json\n{"message":"Reserve space for archive button in sidebar agent list"}\n```';

  class ChunkedAssistantSession implements AgentSession {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    readonly id = randomUUID();
    private subs = new Set<(event: AgentStreamEvent) => void>();
    private turnCounter = 0;

    async run(): Promise<AgentRunResult> {
      return {
        sessionId: this.id,
        finalText: "",
        timeline: [],
      };
    }

    async startTurn(): Promise<{ turnId: string }> {
      const turnId = `chunked-turn-${++this.turnCounter}`;
      setTimeout(() => {
        for (const cb of this.subs) {
          cb({ type: "turn_started", provider: this.provider, turnId });
          cb({
            type: "timeline",
            provider: this.provider,
            item: {
              type: "assistant_message",
              text: '```json\n{"message":"Reserve space for archive button in side',
            },
            turnId,
          });
          cb({
            type: "timeline",
            provider: this.provider,
            item: {
              type: "assistant_message",
              text: 'bar agent list"}\n```',
            },
            turnId,
          });
          cb({ type: "turn_completed", provider: this.provider, turnId });
        }
      }, 0);
      return { turnId };
    }

    subscribe(callback: (event: AgentStreamEvent) => void): () => void {
      this.subs.add(callback);
      return () => {
        this.subs.delete(callback);
      };
    }

    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

    async getRuntimeInfo() {
      return {
        provider: this.provider,
        sessionId: this.id,
        model: null,
        modeId: null,
      };
    }

    async getAvailableModes() {
      return [];
    }

    async getCurrentMode() {
      return null;
    }

    async setMode(): Promise<void> {}

    getPendingPermissions() {
      return [];
    }

    async respondToPermission(): Promise<void> {}

    describePersistence() {
      return {
        provider: this.provider,
        sessionId: this.id,
      };
    }

    async interrupt(): Promise<void> {}

    async close(): Promise<void> {}
  }

  class ChunkedAssistantClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(): Promise<AgentSession> {
      return new ChunkedAssistantSession();
    }

    async resumeSession(): Promise<AgentSession> {
      return new ChunkedAssistantSession();
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new ChunkedAssistantClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000113",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const result = await manager.runAgent(snapshot.id, "generate commit message");
  expect(result.finalText).toBe(expectedFinalText);
});

test("listAgents excludes internal agents", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const generatedAgentIds = [
    "00000000-0000-4000-8000-000000000105",
    "00000000-0000-4000-8000-000000000106",
  ];
  let agentCounter = 0;
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => generatedAgentIds[agentCounter++] ?? randomUUID(),
  });

  // Create a normal agent
  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Normal Agent",
    },
    undefined,
    { workspaceId: undefined },
  );

  // Create an internal agent
  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Internal Agent",
      internal: true,
    },
    undefined,
    { workspaceId: undefined },
  );

  const agents = manager.listAgents();
  expect(agents).toHaveLength(1);
  expect(agents[0]?.config.title).toBe("Normal Agent");

  // Opting in lists both, and the internal one is marked.
  const everyAgent = manager.listAgents({ includeInternal: true });
  expect(everyAgent.map((agent) => [agent.config.title, agent.internal])).toEqual([
    ["Normal Agent", false],
    ["Internal Agent", true],
  ]);
});

test("workspace ownership does not turn an ordinary agent into a disposable helper", async () => {
  const agentId = "00000000-0000-4000-8000-000000000115";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const beforeHookCalls: string[] = [];
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
    idFactory: () => agentId,
    pluginLifecycle: {
      emit: () => {},
      before: async (name, request) => {
        beforeHookCalls.push(name);
        return request;
      },
    },
  });

  await manager.createAgent({ provider: "codex", cwd: workdir, title: "Helper" }, undefined, {
    workspaceId: "wks_internal",
  });

  expect(manager.getAgent(agentId)?.internal).toBe(false);
  expect(manager.listAgents().map((agent) => agent.id)).toEqual([agentId]);
  expect(await storage.get(agentId)).not.toBeNull();
  // Workspace ownership preserves ordinary agent lifecycle hooks.
  expect(beforeHookCalls).toContain("agent.create.before");
});

test("global subscribers receive internal agent events only when they opt in", async () => {
  const internalAgentId = "00000000-0000-4000-8000-000000000116";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
    idFactory: () => internalAgentId,
  });
  await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Internal Agent", internal: true },
    undefined,
    { workspaceId: undefined },
  );

  const hidden: string[] = [];
  const optedIn: string[] = [];
  const unsubscribeHidden = manager.subscribe((event) => {
    if (event.type === "agent_state") hidden.push(event.agent.id);
  });
  const unsubscribeOptedIn = manager.subscribe(
    (event) => {
      if (event.type === "agent_state") optedIn.push(event.agent.id);
    },
    { includeInternal: true },
  );

  expect(hidden).toEqual([]);
  expect(optedIn).toEqual([internalAgentId]);

  await manager.archiveAgent(internalAgentId);
  expect(hidden).toEqual([]);
  expect(optedIn.length).toBeGreaterThan(1);
  unsubscribeHidden();
  unsubscribeOptedIn();
});

test("agent removal notifications respect scoped subscriptions and internal visibility", () => {
  const manager = new AgentManager({ clients: {}, logger });
  const removedId = "00000000-0000-4000-8000-000000000901";
  const internalId = "00000000-0000-4000-8000-000000000902";
  const otherId = "00000000-0000-4000-8000-000000000903";
  const publicEvents: AgentManagerEvent[] = [];
  const allEvents: AgentManagerEvent[] = [];
  const scopedEvents: AgentManagerEvent[] = [];
  const internalEvents: AgentManagerEvent[] = [];
  const unrelatedEvents: AgentManagerEvent[] = [];
  const releases = [
    manager.subscribe((event) => publicEvents.push(event), { replayState: false }),
    manager.subscribe((event) => allEvents.push(event), {
      replayState: false,
      includeInternal: true,
    }),
    manager.subscribe((event) => scopedEvents.push(event), {
      replayState: false,
      agentId: removedId,
    }),
    manager.subscribe((event) => internalEvents.push(event), {
      replayState: false,
      agentId: internalId,
    }),
    manager.subscribe((event) => unrelatedEvents.push(event), {
      replayState: false,
      agentId: otherId,
    }),
  ];
  try {
    manager.notifyAgentRemoved({ id: removedId, workspaceId: "workspace" });
    manager.notifyAgentRemoved({ id: internalId, workspaceId: "workspace", internal: true });
    const publicRemoval = {
      type: "agent_removed",
      agentId: removedId,
      workspaceId: "workspace",
      internal: false,
    };
    const internalRemoval = {
      type: "agent_removed",
      agentId: internalId,
      workspaceId: "workspace",
      internal: true,
    };
    expect(publicEvents).toEqual([publicRemoval]);
    expect(allEvents).toEqual([publicRemoval, internalRemoval]);
    expect(scopedEvents).toEqual([publicRemoval]);
    expect(internalEvents).toEqual([internalRemoval]);
    expect(unrelatedEvents).toEqual([]);
  } finally {
    for (const release of releases) release();
  }
});

test("getAgent returns internal agents by ID", async () => {
  const internalAgentId = "00000000-0000-4000-8000-000000000107";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => internalAgentId,
  });

  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Internal Agent",
      internal: true,
    },
    undefined,
    { workspaceId: undefined },
  );

  const agent = manager.getAgent(internalAgentId);
  expect(agent).not.toBeNull();
  expect(agent?.internal).toBe(true);
});

test("archiveAgent closes an internal agent without writing a record", async () => {
  const internalAgentId = "00000000-0000-4000-8000-000000000108";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => internalAgentId,
  });

  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Internal Agent",
      internal: true,
    },
    undefined,
    { workspaceId: undefined },
  );

  const { archivedAt } = await manager.archiveAgent(internalAgentId);

  expect(Number.isNaN(Date.parse(archivedAt))).toBe(false);
  expect(manager.getAgent(internalAgentId)).toBeNull();
  expect(await storage.get(internalAgentId)).toBeNull();
  expect(await storage.listAll()).toEqual([]);
  expect(manager.getRetiredInternalAgent(internalAgentId)).toEqual({
    record: expect.objectContaining({
      id: internalAgentId,
      title: "Internal Agent",
      internal: true,
      archivedAt,
      lastStatus: "idle",
    }),
    lastMessage: null,
  });
  expect(manager.getRetiredInternalAgent("00000000-0000-4000-8000-000000000999")).toBeNull();
});

test("archiveAgent on an internal parent still archives its attached children", async () => {
  const parentAgentId = "00000000-0000-4000-8000-000000000109";
  const childAgentId = "00000000-0000-4000-8000-000000000110";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const ids = [parentAgentId, childAgentId];
  let agentCounter = 0;
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => ids[agentCounter++] ?? randomUUID(),
  });

  await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Internal Parent", internal: true },
    undefined,
    { workspaceId: undefined },
  );
  await manager.createAgent({ provider: "codex", cwd: workdir, title: "Child" }, undefined, {
    workspaceId: undefined,
    labels: { "paseo.parent-agent-id": parentAgentId },
  });

  await manager.archiveAgent(parentAgentId);

  expect(manager.getAgent(parentAgentId)).toBeNull();
  expect(manager.getAgent(childAgentId)).toBeNull();
  const child = await storage.get(childAgentId);
  expect(child?.archivedAt).toEqual(expect.any(String));
  expect(await storage.get(parentAgentId)).toBeNull();
});

test("archiveAgent on a parent archives its live internal children", async () => {
  const parentAgentId = "00000000-0000-4000-8000-000000000111";
  const childAgentId = "00000000-0000-4000-8000-000000000112";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const ids = [parentAgentId, childAgentId];
  let agentCounter = 0;
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => ids[agentCounter++] ?? randomUUID(),
  });

  await manager.createAgent({ provider: "codex", cwd: workdir, title: "Parent" }, undefined, {
    workspaceId: undefined,
  });
  // An internal child is never in storage, so only the live scan can reach it.
  await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Internal Child", internal: true },
    undefined,
    { workspaceId: undefined, labels: { "paseo.parent-agent-id": parentAgentId } },
  );
  expect(manager.getAgent(childAgentId)).not.toBeNull();

  await manager.archiveAgent(parentAgentId);

  expect(manager.getAgent(parentAgentId)).toBeNull();
  expect(manager.getAgent(childAgentId)).toBeNull();
  expect(manager.getRetiredInternalAgent(childAgentId)?.record.archivedAt).toEqual(
    expect.any(String),
  );
  expect(await storage.get(childAgentId)).toBeNull();
});

test("subscribe does not emit state events for internal agents to global subscribers", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const generatedAgentIds = [
    "00000000-0000-4000-8000-000000000108",
    "00000000-0000-4000-8000-000000000109",
  ];
  let agentCounter = 0;
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => generatedAgentIds[agentCounter++] ?? randomUUID(),
  });

  const receivedEvents: string[] = [];
  manager.subscribe((event) => {
    if (event.type === "agent_state") {
      receivedEvents.push(event.agent.id);
    }
  });

  // Create a normal agent - should emit
  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Normal Agent",
    },
    undefined,
    { workspaceId: undefined },
  );

  // Create an internal agent - should NOT emit to global subscriber
  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Internal Agent",
      internal: true,
    },
    undefined,
    { workspaceId: undefined },
  );

  // Should only have events from the normal agent
  expect(receivedEvents.filter((id) => id === generatedAgentIds[0]).length).toBeGreaterThan(0);
  expect(receivedEvents.filter((id) => id === generatedAgentIds[1]).length).toBe(0);
});

test("subscribe hides provider subagents of internal parents from global subscribers", async () => {
  const internalAgentId = "00000000-0000-4000-8000-000000000117";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-internal-provider-child-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const sessionHolder: { current: TestAgentSession | null } = { current: null };
  class InternalProviderChildClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      sessionHolder.current = new TestAgentSession(config);
      return sessionHolder.current;
    }
  }
  const manager = new AgentManager({
    clients: { codex: new InternalProviderChildClient() },
    registry: storage,
    logger,
    idFactory: () => internalAgentId,
  });
  const globalEvents: AgentManagerEvent[] = [];
  const scopedEvents: AgentManagerEvent[] = [];
  manager.subscribe((event) => globalEvents.push(event), { replayState: false });
  await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Internal Agent", internal: true },
    undefined,
    { workspaceId: undefined },
  );
  manager.subscribe((event) => scopedEvents.push(event), {
    agentId: internalAgentId,
    replayState: false,
  });

  sessionHolder.current?.pushEvent({
    type: "provider_subagent",
    provider: "codex",
    event: { type: "upsert", id: "hidden-child", title: "Hidden child", status: "running" },
  });
  await manager.flush();

  expect(globalEvents.filter((event) => event.type === "provider_subagent")).toEqual([]);
  expect(scopedEvents).toContainEqual(
    expect.objectContaining({
      type: "provider_subagent",
      event: expect.objectContaining({
        type: "upsert",
        subagent: expect.objectContaining({
          id: "hidden-child",
          parentAgentId: internalAgentId,
        }),
      }),
    }),
  );
  await expect(manager.listProviderSubagents(internalAgentId)).rejects.toThrow(
    `Unknown agent '${internalAgentId}'`,
  );
  await expect(manager.getProviderSubagent(internalAgentId, "hidden-child")).rejects.toThrow(
    `Unknown agent '${internalAgentId}'`,
  );
  await expect(
    manager.fetchProviderSubagentTimeline(internalAgentId, "hidden-child"),
  ).rejects.toThrow(`Unknown agent '${internalAgentId}'`);
  expect(await manager.listProviderSubagentActivity()).toEqual([]);
});

test("subscribe emits state events for internal agents when subscribed by agentId", async () => {
  const internalAgentId = "00000000-0000-4000-8000-000000000110";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => internalAgentId,
  });

  const receivedEvents: string[] = [];
  // Subscribe specifically to the internal agent
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state") {
        receivedEvents.push(event.agent.id);
      }
    },
    { agentId: internalAgentId, replayState: false },
  );

  await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Internal Agent",
      internal: true,
    },
    undefined,
    { workspaceId: undefined },
  );

  // Should receive events when subscribed by specific agentId
  expect(receivedEvents.filter((id) => id === internalAgentId).length).toBeGreaterThan(0);
});

test("subscribe fails when filter agentId is not a UUID", () => {
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    logger,
  });

  expect(() =>
    manager.subscribe(() => {}, {
      agentId: "invalid-agent-id",
    }),
  ).toThrow("subscribe: agentId must be a UUID");
});

test("onAgentAttention is not called for internal agents", async () => {
  const internalAgentId = "00000000-0000-4000-8000-000000000111";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const attentionCalls: string[] = [];
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => internalAgentId,
    onAgentAttention: ({ agentId }) => {
      attentionCalls.push(agentId);
    },
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Internal Agent",
      internal: true,
    },
    undefined,
    { workspaceId: undefined },
  );

  // Run and complete the agent (which normally triggers attention)
  await manager.runAgent(agent.id, "hello");

  // Should NOT have triggered attention callback for internal agent
  expect(attentionCalls).toHaveLength(0);
});

test("onAgentAttention is not called for delegated child agents", async () => {
  const childAgentId = "00000000-0000-4000-8000-000000000112";
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const attentionCalls: string[] = [];
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => childAgentId,
    onAgentAttention: ({ agentId }) => {
      attentionCalls.push(agentId);
    },
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Delegated Child Agent",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: "parent-agent" }, workspaceId: undefined },
  );

  await manager.runAgent(agent.id, "hello");

  expect(attentionCalls).toEqual([]);
});

test("clearAgentAttention on errored agent stays cleared until a new error transition", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-attention-error-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class FailingSession extends TestAgentSession {
    private attempt = 0;

    override async startTurn(): Promise<{ turnId: string }> {
      this.attempt += 1;
      const attempt = this.attempt;
      const turnId = `fail-turn-${attempt}`;
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "turn_failed",
          provider: this.provider,
          error: `boom-${attempt}`,
          turnId,
        });
      }, 0);
      return { turnId };
    }
  }

  class FailingClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new FailingSession(config);
    }

    async resumeSession(config?: Partial<AgentSessionConfig>): Promise<AgentSession> {
      return new FailingSession({
        provider: "codex",
        cwd: config?.cwd ?? process.cwd(),
      });
    }
  }

  const attentionReasons: Array<"finished" | "error" | "permission"> = [];
  const manager = new AgentManager({
    clients: {
      codex: new FailingClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000130",
    onAgentAttention: ({ reason }) => {
      attentionReasons.push(reason);
    },
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Attention transition test",
    },
    undefined,
    { workspaceId: undefined },
  );

  await expect(manager.runAgent(agent.id, "fail once")).rejects.toThrow("boom-1");
  await manager.flush();

  const afterFirstFailure = manager.getAgent(agent.id);
  expect(afterFirstFailure?.lifecycle).toBe("error");
  expect(afterFirstFailure?.attention.requiresAttention).toBe(true);
  expect(afterFirstFailure?.attention).toMatchObject({
    requiresAttention: true,
    attentionReason: "error",
  });

  const persistedAfterFirstFailure = await storage.get(agent.id);
  expect(persistedAfterFirstFailure?.lastStatus).toBe("error");
  expect(persistedAfterFirstFailure?.requiresAttention).toBe(true);
  expect(persistedAfterFirstFailure?.attentionReason).toBe("error");

  await manager.clearAgentAttention(agent.id);
  manager.notifyAgentState(agent.id);
  await manager.flush();

  const afterClear = manager.getAgent(agent.id);
  expect(afterClear?.lifecycle).toBe("error");
  expect(afterClear?.attention).toEqual({ requiresAttention: false });

  const persistedAfterClear = await storage.get(agent.id);
  expect(persistedAfterClear?.lastStatus).toBe("error");
  expect(persistedAfterClear?.requiresAttention).toBe(false);
  expect(persistedAfterClear?.attentionReason).toBeNull();

  await expect(manager.runAgent(agent.id, "fail again")).rejects.toThrow("boom-2");
  await manager.flush();

  const afterSecondFailure = manager.getAgent(agent.id);
  expect(afterSecondFailure?.lifecycle).toBe("error");
  expect(afterSecondFailure?.attention).toMatchObject({
    requiresAttention: true,
    attentionReason: "error",
  });
  expect(attentionReasons).toEqual(["error", "error"]);

  const persistedAfterSecondFailure = await storage.get(agent.id);
  expect(persistedAfterSecondFailure?.lastStatus).toBe("error");
  expect(persistedAfterSecondFailure?.requiresAttention).toBe(true);
  expect(persistedAfterSecondFailure?.attentionReason).toBe("error");
});

test.each([
  ["autonomous", "turn_completed", "idle", "finished", undefined],
  ["autonomous", "turn_failed", "error", "error", "Retry failed."],
  ["foreground", "turn_completed", "idle", "finished", undefined],
  ["foreground", "turn_failed", "error", "error", "Retry failed."],
] as const)(
  "%s recovery clears error attention before %s",
  async (mode, terminal, status, expectedReason, lastError) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-attention-recovery-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    class RecoverySession extends TestAgentSession {
      override async startTurn(): Promise<{ turnId: string }> {
        return { turnId: "recovered-turn" };
      }
    }

    class RecoveryClient extends TestAgentClient {
      readonly session = new RecoverySession({ provider: "codex", cwd: workdir });

      override async createSession(): Promise<AgentSession> {
        return this.session;
      }
    }

    const client = new RecoveryClient();
    const attentionReasons: Array<"finished" | "error" | "permission"> = [];
    const manager = new AgentManager({
      clients: { codex: client },
      registry: storage,
      logger,
      onAgentAttention: ({ reason }) => attentionReasons.push(reason),
    });
    onTestFinished(async () => {
      await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });

    const running = waitForAgentLifecycle(manager, agent.id, "running");
    client.session.pushEvent({ type: "turn_started", provider: "codex", turnId: "failed-turn" });
    await running;
    const failed = waitForAgentLifecycle(manager, agent.id, "error");
    client.session.pushEvent({
      type: "turn_failed",
      provider: "codex",
      turnId: "failed-turn",
      error: "Selected model is at capacity.",
    });
    await failed;
    await vi.waitFor(() => expect(manager.hasInFlightRun(agent.id)).toBe(false));
    expect(toAgentPayload(manager.getAgent(agent.id)!)).toMatchObject({
      status: "error",
      attentionReason: "error",
      lastError: "Selected model is at capacity.",
    });

    const recovered = waitForAgentLifecycle(manager, agent.id, "running");
    const stream =
      mode === "foreground"
        ? drainAsyncGenerator(manager.streamAgent(agent.id, "Continue after capacity recovers."))
        : null;
    if (mode === "autonomous") {
      client.session.pushEvent({
        type: "turn_started",
        provider: "codex",
        turnId: "recovered-turn",
      });
    }
    await recovered;
    await manager.flush();
    expect(toAgentPayload(manager.getAgent(agent.id)!)).toMatchObject({
      status: "running",
      requiresAttention: false,
      attentionReason: null,
    });
    expect(manager.getAgent(agent.id)?.lastError).toBeUndefined();
    expect(await storage.get(agent.id)).toMatchObject({
      lastStatus: "running",
      requiresAttention: false,
      attentionReason: null,
    });
    expect((await storage.get(agent.id))?.lastError).toBeUndefined();

    const settled = waitForAgentLifecycle(manager, agent.id, status);
    client.session.pushEvent({
      type: terminal,
      provider: "codex",
      turnId: "recovered-turn",
      ...(terminal === "turn_failed" ? { error: "Retry failed." } : {}),
    });
    await settled;
    await stream;
    await manager.flush();
    expect(toAgentPayload(manager.getAgent(agent.id)!)).toMatchObject({
      status,
      requiresAttention: true,
      attentionReason: expectedReason,
    });
    expect(manager.getAgent(agent.id)?.lastError).toBe(lastError);
    expect(await storage.get(agent.id)).toMatchObject({
      lastStatus: status,
      requiresAttention: true,
      attentionReason: expectedReason,
    });
    expect((await storage.get(agent.id))?.lastError).toBe(lastError);
    expect(attentionReasons).toEqual(["error", expectedReason]);
  },
);

test("turns an agent starts on its own keep its finish unread until it is read", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-autonomous-finish-unread-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class AutonomousClient extends TestAgentClient {
    readonly session = new TestAgentSession({ provider: "codex", cwd: workdir });

    override async createSession(): Promise<AgentSession> {
      return this.session;
    }
  }

  const client = new AutonomousClient();
  const attention: Array<{ reason: string; attentionTimestamp: Date | null }> = [];
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    onAgentAttention: ({ reason, attentionTimestamp }) =>
      attention.push({ reason, attentionTimestamp }),
  });
  onTestFinished(async () => {
    await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  async function runAutonomousTurn(turnId: string): Promise<void> {
    const running = waitForAgentLifecycle(manager, agent.id, "running");
    client.session.pushEvent({ type: "turn_started", provider: "codex", turnId });
    await running;
    const idle = waitForAgentLifecycle(manager, agent.id, "idle");
    client.session.pushEvent({ type: "turn_completed", provider: "codex", turnId });
    await idle;
  }

  // A background task's output wakes the agent three times while nobody reads it.
  await runAutonomousTurn("wake-1");
  await runAutonomousTurn("wake-2");
  await runAutonomousTurn("wake-3");
  // Each finish is reported, and all three belong to the same unread finish.
  const unreadFinish = attention[0]?.attentionTimestamp;
  expect(unreadFinish).toBeInstanceOf(Date);
  expect(attention).toEqual([
    { reason: "finished", attentionTimestamp: unreadFinish },
    { reason: "finished", attentionTimestamp: unreadFinish },
    { reason: "finished", attentionTimestamp: unreadFinish },
  ]);
  expect(toAgentPayload(manager.getAgent(agent.id)!)).toMatchObject({
    requiresAttention: true,
    attentionReason: "finished",
  });

  // After the user reads the agent, its next finish is a new unread finish.
  await manager.clearAgentAttention(agent.id);
  await runAutonomousTurn("wake-4");
  expect(attention).toHaveLength(4);
  expect(attention[3]?.reason).toBe("finished");
  expect(attention[3]?.attentionTimestamp).not.toBe(unreadFinish);
});

test("streamAgent clears pending run when startTurn fails before a turn id exists", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-start-turn-failure-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class FailsOnceBeforeTurnSession extends TestAgentSession {
    private attempt = 0;

    override async startTurn(): Promise<{ turnId: string }> {
      this.attempt += 1;
      if (this.attempt === 1) {
        throw new Error("Invalid request: missing field `text`");
      }
      return super.startTurn();
    }
  }

  class FailsOnceClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    readonly session = new FailsOnceBeforeTurnSession({
      provider: "codex",
      cwd: workdir,
    });

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(): Promise<AgentSession> {
      return this.session;
    }

    async resumeSession(): Promise<AgentSession> {
      return this.session;
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new FailsOnceClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000131",
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Start turn failure cleanup",
    },
    undefined,
    { workspaceId: undefined },
  );

  await expect(
    manager.runAgent(agent.id, "fail before turn id", {
      clientMessageId: "rejected-prompt",
    }),
  ).rejects.toThrow("Invalid request: missing field `text`");
  expect(await manager.getTimeline(agent.id)).toEqual([
    {
      type: "user_message",
      text: "fail before turn id",
      clientMessageId: "rejected-prompt",
      messageId: "rejected-prompt",
    },
    { type: "assistant_message", text: "[System Error] Invalid request: missing field `text`" },
  ]);

  await expect(manager.runAgent(agent.id, "second turn")).resolves.toEqual(
    expect.objectContaining({
      sessionId: expect.any(String),
      canceled: false,
    }),
  );
});

test("canceling a pending Codex start settles as canceled without accepting its prompt", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-codex-cold-cancel-"));
  const threadLoaded = deferred<{ data: string[] }>();
  const appServer = createFakeCodexAppServer({ "thread/loaded/list": () => threadLoaded.promise });
  class ColdStartClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new CodexAppServerAgentSession(config, null, logger, async () => appServer.child);
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ColdStartClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
  });
  const events: AgentStreamEvent[] = [];
  manager.subscribe((event) => {
    if (event.type === "agent_stream") events.push(event.event);
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    // Drain the stream: a fresh Codex agent has no session handle for runAgent before its first turn.
    const senderStart = new ForegroundPromptStart(agent.id);
    const firstRun = drainAsyncGenerator(
      manager.streamAgent(
        agent.id,
        "Canceled prompt",
        { clientMessageId: "canceled-prompt" },
        senderStart,
      ),
    );
    void firstRun.catch(() => undefined);
    await appServer.waitForRequest("thread/loaded/list");
    const senderRejection = expect(senderStart.started).rejects.toThrow(
      "its prompt was not delivered",
    );
    const cancel = manager.cancelAgentRun(agent.id);
    await new Promise((resolve) => setTimeout(resolve, 0));
    threadLoaded.resolve({ data: ["thread-1"] });
    await expect(cancel).resolves.toEqual({ status: "settled" });
    await expect(firstRun).resolves.toBeUndefined();
    await senderRejection;
    expect(manager.getAgent(agent.id)).toMatchObject({ lifecycle: "idle", lastError: undefined });
    expect(manager.hasInFlightRun(agent.id)).toBe(false);
    expect(events.map((event) => event.type)).toEqual(["timeline", "turn_canceled"]);
    // The canceled attempt stays in history like a rejected one, without being delivered.
    expect(await manager.getTimeline(agent.id)).toEqual([
      {
        type: "user_message",
        text: "Canceled prompt",
        clientMessageId: "canceled-prompt",
        messageId: "canceled-prompt",
      },
    ]);
    expect(appServer.requests().some((request) => request.method === "turn/start")).toBe(false);

    const nextRun = manager.runAgent(agent.id, "Next prompt", { clientMessageId: "next-prompt" });
    await appServer.waitForRequest("turn/start");
    appServer.startsTurn({ threadId: "thread-1", turnId: "next-turn" });
    appServer.completeTurn();
    await expect(nextRun).resolves.toMatchObject({ canceled: false });
    appServer.assertNoErrors();
  } finally {
    threadLoaded.resolve({ data: ["thread-1"] });
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("stopping a Codex replacement of a stalled start clears replacement activity", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-codex-replacement-cancel-"));
  const firstLoaded = deferred<{ data: string[] }>();
  const firstInterruptRequested = deferred<void>();
  const replacementLoaded = deferred<{ data: string[] }>();
  const replacementEntered = deferred<void>();
  let loadCount = 0;
  const appServer = createFakeCodexAppServer({
    "thread/loaded/list": () => {
      loadCount += 1;
      if (loadCount === 1) return firstLoaded.promise;
      replacementEntered.resolve();
      return replacementLoaded.promise;
    },
  });
  class ColdStartSession extends CodexAppServerAgentSession {
    override async interrupt(): Promise<void> {
      const interruption = super.interrupt();
      firstInterruptRequested.resolve();
      await interruption;
    }
  }
  class ColdStartClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ColdStartSession(config, null, logger, async () => appServer.child);
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ColdStartClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
    rescueTimeouts: { interruptSessionMs: 10 },
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const firstRun = drainAsyncGenerator(manager.streamAgent(agent.id, "Original prompt"));
    await appServer.waitForRequest("thread/loaded/list");
    const replacement = manager.replaceAgentRun(agent.id, "Replacement prompt");
    await firstInterruptRequested.promise;
    firstLoaded.resolve({ data: ["thread-1"] });
    const replacementStream = await replacement;
    await expect(firstRun).resolves.toBeUndefined();
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("running");
    const replacementEvent = replacementStream.next();
    await replacementEntered.promise;
    const cancel = manager.cancelAgentRun(agent.id);
    await new Promise((resolve) => setTimeout(resolve, 0));
    replacementLoaded.resolve({ data: ["thread-1"] });
    await expect(cancel).resolves.toEqual({ status: "settled" });
    await expect(replacementEvent).resolves.toMatchObject({
      value: { type: "turn_canceled" },
    });
    await expect(replacementStream.next()).resolves.toMatchObject({ done: true });
    expect(manager.hasInFlightRun(agent.id)).toBe(false);
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(appServer.requests().some((request) => request.method === "turn/start")).toBe(false);
    appServer.assertNoErrors();
  } finally {
    firstLoaded.resolve({ data: ["thread-1"] });
    replacementLoaded.resolve({ data: ["thread-1"] });
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a stalled Codex start canceled by its replacement rejects its sender's start wait", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-codex-replaced-start-wait-"));
  const firstLoaded = deferred<{ data: string[] }>();
  const firstInterruptRequested = deferred<void>();
  let loadCount = 0;
  const appServer = createFakeCodexAppServer({
    "thread/loaded/list": () => {
      loadCount += 1;
      return loadCount === 1 ? firstLoaded.promise : { data: ["thread-1"] };
    },
  });
  class ColdStartSession extends CodexAppServerAgentSession {
    override async interrupt(): Promise<void> {
      const interruption = super.interrupt();
      firstInterruptRequested.resolve();
      await interruption;
    }
  }
  class ColdStartClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ColdStartSession(config, null, logger, async () => appServer.child);
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ColdStartClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
    rescueTimeouts: { interruptSessionMs: 10 },
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const firstStart = new ForegroundPromptStart(agent.id);
    const secondStart = new ForegroundPromptStart(agent.id);
    const firstRun = drainAsyncGenerator(
      manager.streamAgent(agent.id, "First prompt", undefined, firstStart),
    );
    await appServer.waitForRequest("thread/loaded/list");
    const firstWait = firstStart.started;
    const replacement = manager.replaceAgentRun(agent.id, "Second prompt", undefined, secondStart);
    await firstInterruptRequested.promise;
    firstLoaded.resolve({ data: ["thread-1"] });
    const replacementStream = await replacement;
    await expect(firstRun).resolves.toBeUndefined();

    const secondWait = secondStart.started;
    const replacementDrained = drainAsyncGenerator(replacementStream);
    await appServer.waitForRequest("turn/start");
    appServer.startsTurn({ threadId: "thread-1", turnId: "second-turn" });
    await expect(secondWait).resolves.toBeUndefined();
    await expect(firstWait).rejects.toThrow("its prompt was not delivered");
    appServer.completeTurn();
    await replacementDrained;
    expect(appServer.requests().filter((request) => request.method === "turn/start")).toEqual([
      expect.objectContaining({
        params: expect.objectContaining({
          input: [expect.objectContaining({ text: "Second prompt" })],
        }),
      }),
    ]);
    appServer.assertNoErrors();
  } finally {
    firstLoaded.resolve({ data: ["thread-1"] });
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a sender's start wait follows its prompt across a stale-session retry", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-start-wait-"));
  const releaseStart = deferred<void>();
  class StaleStartSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      await releaseStart.promise;
      throw new StaleProviderSessionError("stale-bridge");
    }
  }
  class StaleStartClient extends ResumeTrackingTestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new StaleStartSession(config);
    }
  }
  const client = new StaleStartClient();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const startedTurns: AgentStreamEvent[] = [];
  manager.subscribe((event) => {
    if (event.type === "agent_stream" && event.event.type === "turn_started") {
      startedTurns.push(event.event);
    }
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const senderWait = dispatchStarted(
      await startAgentRun(manager, agent.id, "Retry this prompt", logger, {
        runOptions: { clientMessageId: "stale-start-wait" },
      }),
    );
    releaseStart.resolve();
    await client.waitForRetryStart();
    await manager.waitForAgentEvent(agent.id);
    expect(client.resumeOverrides).toHaveLength(1);
    expect(startedTurns).toHaveLength(1);
    expect(
      (await manager.getTimeline(agent.id)).filter((item) => item.type === "user_message"),
    ).toEqual([
      expect.objectContaining({ text: "Retry this prompt", clientMessageId: "stale-start-wait" }),
    ]);
    await expect(senderWait).resolves.toBeUndefined();
  } finally {
    releaseStart.resolve();
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a sender's start wait follows its prompt when the session is stale before the wait begins", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-immediate-stale-start-"));
  const resumeEntered = deferred<void>();
  const releaseResume = deferred<void>();
  class StaleStartSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      throw new StaleProviderSessionError("stale-bridge");
    }
  }
  class StaleStartClient extends ResumeTrackingTestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new StaleStartSession(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      resumeEntered.resolve();
      await releaseResume.promise;
      return await super.resumeSession(handle, config);
    }
  }
  const client = new StaleStartClient();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const dispatch = await startAgentRun(manager, agent.id, "Retry this prompt", logger, {
      runOptions: { clientMessageId: "immediate-stale-start" },
    });
    // The stale start has failed and been cleared before the sender begins waiting.
    await resumeEntered.promise;
    expect(manager.hasInFlightRun(agent.id)).toBe(false);
    const senderWait = dispatchStarted(dispatch);
    releaseResume.resolve();
    await expect(senderWait).resolves.toBeUndefined();
    await client.waitForRetryStart();
    expect(
      (await manager.getTimeline(agent.id)).filter((item) => item.type === "user_message"),
    ).toEqual([
      expect.objectContaining({
        text: "Retry this prompt",
        clientMessageId: "immediate-stale-start",
      }),
    ]);
  } finally {
    releaseResume.resolve();
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each(["reload", "retry", "stale retry"])(
  "a sender's start wait rejects when its stale-session %s fails",
  async (failure) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-start-failure-"));
    const releaseStart = deferred<void>();
    class StaleStartSession extends TestAgentSession {
      override async startTurn(): Promise<{ turnId: string }> {
        await releaseStart.promise;
        throw new StaleProviderSessionError("stale-bridge");
      }
    }
    class FailedRetrySession extends TestAgentSession {
      override async startTurn(): Promise<{ turnId: string }> {
        if (failure === "stale retry") throw new StaleProviderSessionError("retry-bridge");
        throw new Error("retry failed");
      }
    }
    class FailedRetryClient extends TestAgentClient {
      override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
        return new StaleStartSession(config);
      }
      override async resumeSession(): Promise<AgentSession> {
        if (failure === "reload") throw new Error("reload failed");
        return new FailedRetrySession({ provider: "codex", cwd: workdir });
      }
    }
    const manager = new AgentManager({ clients: { codex: new FailedRetryClient() }, logger });
    try {
      const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
      });
      const senderWait = dispatchStarted(
        await startAgentRun(manager, agent.id, "Retry this prompt", logger),
      );
      const rejection = expect(senderWait).rejects.toThrow(
        failure === "retry" ? "retry failed" : "is stale after its plugin reloaded",
      );
      releaseStart.resolve();
      await rejection;
    } finally {
      releaseStart.resolve();
      manager.prepareForShutdown();
      await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
      await manager.flushForShutdown();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("a sender's start wait rejects when Stop cancels its pending stale-session retry", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-retry-stop-"));
  const releaseStart = deferred<void>();
  const retryEntered = deferred<void>();
  const retryCanceled = deferred<void>();
  class StaleStartSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      await releaseStart.promise;
      throw new StaleProviderSessionError("stale-bridge");
    }
  }
  class CanceledRetrySession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      retryEntered.resolve();
      await retryCanceled.promise;
      throw new AgentTurnStartCanceledError();
    }
    override async interrupt(): Promise<void> {
      retryCanceled.resolve();
    }
  }
  class RetryClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new StaleStartSession(config);
    }
    override async resumeSession(): Promise<AgentSession> {
      return new CanceledRetrySession({ provider: "codex", cwd: workdir });
    }
  }
  const manager = new AgentManager({ clients: { codex: new RetryClient() }, logger });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const senderWait = dispatchStarted(
      await startAgentRun(manager, agent.id, "Retry this prompt", logger),
    );
    const rejection = expect(senderWait).rejects.toThrow("its prompt was not delivered");
    releaseStart.resolve();
    await retryEntered.promise;
    await expect(manager.cancelAgentRun(agent.id)).resolves.toEqual({ status: "settled" });
    await rejection;
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(await manager.getTimeline(agent.id)).toEqual([]);
  } finally {
    releaseStart.resolve();
    retryCanceled.resolve();
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a sender's start wait never adopts an unlinked run after a stale start", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-unlinked-start-"));
  const releaseStart = deferred<void>();
  const staleError = new StaleProviderSessionError("stale-bridge");
  class StaleStartSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      await releaseStart.promise;
      throw staleError;
    }
  }
  class RetryClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new StaleStartSession(config);
    }
  }
  const manager = new AgentManager({ clients: { codex: new RetryClient() }, logger });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const senderStart = new ForegroundPromptStart(agent.id);
    const firstRun = drainAsyncGenerator(
      manager.streamAgent(agent.id, "First prompt", undefined, senderStart),
    );
    const firstFailure = expect(firstRun).rejects.toBe(staleError);
    const rejection = expect(senderStart.started).rejects.toThrow(staleError.message);
    releaseStart.resolve();
    await firstFailure;
    try {
      await manager.reloadAgentSession(agent.id);
      const otherStart = new ForegroundPromptStart(agent.id);
      const otherRun = drainAsyncGenerator(
        manager.streamAgent(agent.id, "Another sender", undefined, otherStart),
      );
      await expect(otherStart.started).resolves.toBeUndefined();
      await otherRun;
    } finally {
      senderStart.end();
    }
    await rejection;
    expect(
      (await manager.getTimeline(agent.id)).filter((item) => item.type === "user_message"),
    ).toEqual([]);
  } finally {
    releaseStart.resolve();
    manager.prepareForShutdown();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("acknowledged cancellation settles a pending run before it has a turn id", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cancel-pending-start-"));
  const startEntered = deferred<void>();
  let rejectStart!: (error: Error) => void;
  const stalledStart = new Promise<{ turnId: string }>((_resolve, reject) => {
    rejectStart = reject;
  });

  class PendingStartSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      startEntered.resolve();
      return await stalledStart;
    }

    override async interrupt(): Promise<void> {}
  }

  class PendingStartClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new PendingStartSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new PendingStartClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000132",
  });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const firstRun = manager.runAgent(agent.id, "start a turn");
    void firstRun.catch(() => undefined);
    await startEntered.promise;

    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(manager.hasInFlightRun(agent.id)).toBe(true);

    await expect(manager.cancelAgentRun(agent.id)).resolves.toEqual({ status: "settled" });
    expect(manager.hasInFlightRun(agent.id)).toBe(false);
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");

    rejectStart(new Error("released canceled start"));
    await expect(firstRun).rejects.toThrow("released canceled start");
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
  } finally {
    rejectStart(new Error("test cleanup"));
    if (manager.getAgent("00000000-0000-4000-8000-000000000132")) {
      await manager.closeAgent("00000000-0000-4000-8000-000000000132");
    }
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("archiveAgent persists archivedAt and updatedAt before emitting closed state", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000131",
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Archive target",
    },
    undefined,
    { workspaceId: undefined },
  );

  const lifecycles: string[] = [];
  manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === agent.id) {
        lifecycles.push(event.agent.lifecycle);
      }
    },
    { agentId: agent.id, replayState: false },
  );

  const { archivedAt } = await manager.archiveAgent(agent.id);
  const stored = await storage.get(agent.id);

  expect(stored).toMatchObject({
    id: agent.id,
    archivedAt,
    lastStatus: "closed",
    requiresAttention: false,
    attentionReason: null,
    attentionTimestamp: null,
  });
  expect(
    Math.abs(new Date(stored!.updatedAt).getTime() - new Date(archivedAt).getTime()),
  ).toBeLessThanOrEqual(5);
  expect(lifecycles.slice(-2)).toEqual(["idle", "closed"]);
});

test("fires onAgentArchived for archived parent and cascaded children", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-hook-cascade-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const archivedIds: string[] = [];
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  manager.setAgentArchivedCallback((agentId) => {
    archivedIds.push(agentId);
  });

  const liveParent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const liveChild = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Child" },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: liveParent.id }, workspaceId: undefined },
  );

  await manager.archiveAgent(liveParent.id);
  expect([...archivedIds].sort()).toEqual([liveChild.id, liveParent.id].sort());
});

test("fires onAgentArchived for stored-only snapshot archives", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-hook-snapshot-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const archivedIds: string[] = [];
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  manager.setAgentArchivedCallback((agentId) => {
    archivedIds.push(agentId);
  });

  const storedOnly = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Stored only",
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.closeAgent(storedOnly.id);

  await manager.archiveSnapshot(storedOnly.id, new Date().toISOString());
  expect(archivedIds).toEqual([storedOnly.id]);
});

test("AgentManager owns archivedQueueIds across failed clear, racing reopen, and startup cleanup", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-queue-ids-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  let clearAttempt = 0;
  let releaseFailedClear!: () => void;
  let clearStarted!: () => void;
  const clearInFlight = new Promise<void>((resolve) => {
    clearStarted = resolve;
  });
  manager.setArchivedQueueBoundary({
    pendingIds: () => ["m-initial"],
    clearArchived: async () => {
      clearAttempt += 1;
      if (clearAttempt === 1) {
        clearStarted();
        await new Promise<void>((resolve) => {
          releaseFailedClear = resolve;
        });
        return { cleared: false, unclearedIds: ["m-initial", "m-racing"] };
      }
      return { cleared: true };
    },
  });

  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Target" },
    undefined,
    { workspaceId: undefined },
  );

  // Start archive whose SQLite clear fails while an unarchiveSnapshot races behind it.
  const archivePromise = manager.archiveAgent(agent.id);
  await clearInFlight;
  const unarchivePromise = manager.unarchiveSnapshot(agent.id);
  releaseFailedClear();
  await archivePromise;
  expect(await unarchivePromise).toBe(true);

  // Disk stays unarchived (archivedAt: null) while retaining both initial and racing uncleared IDs.
  const afterReopen = await storage.get(agent.id);
  expect(afterReopen?.archivedAt).toBeNull();
  expect(afterReopen?.archivedQueueIds).toEqual(["m-initial", "m-racing"]);

  // Startup purge cleanup removes only the confirmed purged IDs without clobbering active state.
  await manager.removeArchivedQueueIds(agent.id, ["m-initial", "m-racing"]);
  const afterStartupCleanup = await storage.get(agent.id);
  expect(afterStartupCleanup?.archivedAt).toBeNull();
  expect(afterStartupCleanup?.archivedQueueIds).toBeUndefined();

  // Normal archive with successful clear leaves no lingering archivedQueueIds on disk.
  await manager.archiveAgent(agent.id);
  const afterCleanArchive = await storage.get(agent.id);
  expect(afterCleanArchive?.archivedAt).not.toBeNull();
  expect(afterCleanArchive?.archivedQueueIds).toBeUndefined();
});

test("startup purge cleanup removes only confirmed purged IDs and never wipes a concurrent failed archive", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-startup-purge-ids-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  manager.setArchivedQueueBoundary({
    pendingIds: () => ["m-new-failed"],
    clearArchived: async () => ({ cleared: false, unclearedIds: ["m-new-failed"] }),
  });

  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Concurrent Archive Target" },
    undefined,
    { workspaceId: undefined },
  );
  // Pre-restart stale ID sits on disk before startup; a post-start archive then fails to clear m-new-failed.
  await storage.setArchivedQueueIds(agent.id, ["m-old-purged"]);
  await manager.archiveAgent(agent.id);
  expect((await storage.get(agent.id))?.archivedQueueIds).toEqual(["m-old-purged", "m-new-failed"]);

  // Startup cleanup for the old purged ID must remove only m-old-purged and preserve m-new-failed.
  await manager.removeArchivedQueueIds(agent.id, ["m-old-purged"]);
  expect((await storage.get(agent.id))?.archivedQueueIds).toEqual(["m-new-failed"]);
});

test("native archive and restore release the loaded session writer", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-native-archive-writer-"));
  class WriterClient extends NativeArchiveRecordingClient {
    session: CloseRecordingTestAgentSession | undefined;
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.session = new CloseRecordingTestAgentSession(config);
      return this.session;
    }
    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return this.createSession({ provider: "codex", cwd: workdir, ...config });
    }
    override async archiveNativeSession(handle: AgentPersistenceHandle): Promise<void> {
      if (!this.session?.closed) throw new Error("native thread has an active writer");
      await super.archiveNativeSession(handle);
    }
    override async unarchiveNativeSession(handle: AgentPersistenceHandle): Promise<void> {
      if (!this.session?.closed) throw new Error("native thread has an active writer");
      await super.unarchiveNativeSession(handle);
    }
  }
  const client = new WriterClient();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.archiveAgent(agent.id);
    expect(client.archivedHandles).toHaveLength(1);
    // Opening archived history can retain a writer, including records archived by older daemons.
    await ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger });
    expect(client.session?.closed).toBe(false);
    await manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(agent.id));
    expect(client.unarchivedHandles).toHaveLength(1);
    expect((await storage.get(agent.id))?.archivedAt).toBeNull();
    expect(client.session?.closed).toBe(true);
    await ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger });
    expect(client.session?.closed).toBe(false);
  } finally {
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("importing archived history preserves the last effective thinking option", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "agent-archived-history-thinking-"));
  const storage = new AgentStorage(join(cwd, "agents"), logger);
  const agentId = randomUUID();
  const sessionId = "archived-thread";
  const timestamp = new Date().toISOString();
  const runtimeInfo = { provider: "codex", sessionId, thinkingOptionId: "low" };
  const reply = { type: "assistant_message", text: "Archived reply" } as const;

  class HistorySession extends TestAgentSession {
    override async getRuntimeInfo() {
      return { ...(await super.getRuntimeInfo()), thinkingOptionId: null };
    }

    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield { type: "timeline", provider: "codex", item: reply };
    }
  }

  class HistoryClient extends TestAgentClient {
    override async resumeSession(): Promise<AgentSession> {
      return new HistorySession({ provider: "codex", cwd });
    }
  }

  const manager = new AgentManager({
    clients: { codex: new HistoryClient() },
    registry: storage,
    logger,
  });
  try {
    await storage.upsert({
      id: agentId,
      provider: "codex",
      cwd,
      createdAt: timestamp,
      updatedAt: timestamp,
      archivedAt: timestamp,
      lastStatus: "closed",
      labels: {},
      metadata: {},
      config: { provider: "codex", cwd },
      persistence: { provider: "codex", sessionId },
      runtimeInfo,
    });

    const source = await loadAgentHistory(agentId, {
      agentManager: manager,
      agentStorage: storage,
      logger,
      purpose: "history",
    });

    expect(await manager.getTimeline(agentId)).toEqual([reply]);
    expect(source.kind === "live" && toAgentPayload(source.agent).effectiveThinkingOptionId).toBe(
      "low",
    );
    expect((await storage.get(agentId))?.runtimeInfo).toEqual(runtimeInfo);
  } finally {
    await manager.closeAgent(agentId);
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("unarchiveSnapshot skips native provider unarchive for active records", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-unarchive-active-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Active unarchive target",
    },
    undefined,
    { workspaceId: undefined },
  );

  const unarchived = await manager.unarchiveSnapshot(agent.id);

  expect(unarchived).toBe(false);
  expect(client.unarchivedHandles).toEqual([]);
});

// FU-679: resume and unarchive take a shared hold on the agent cwd. A worktree removal that
// holds the path first makes them wait until it ends.
async function expectWaitsForRemoval<T>(path: string, start: () => Promise<T>): Promise<T> {
  let release = () => {};
  const released = new Promise<void>((done) => {
    release = done;
  });
  const removal = withWorktreeRemovalLock([realpathSync(path)], () => released);
  let settled = false;
  const running = start().finally(() => {
    settled = true;
  });
  await new Promise((done) => setTimeout(done, 200));
  expect(settled).toBe(false);
  release();
  await removal;
  return running;
}

test("FU-679: resumeAgentFromPersistence waits while a worktree removal holds its cwd", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-resume-removal-"));
  const manager = new AgentManager({ clients: { codex: new TestAgentClient() }, logger });
  const agent = await expectWaitsForRemoval(workdir, () =>
    manager.resumeAgentFromPersistence(
      { provider: "codex", sessionId: "fu679-resume" },
      { cwd: workdir },
    ),
  );
  expect(agent.cwd).toBe(workdir);
});

test("FU-679: unarchiveSnapshot waits while a worktree removal holds its cwd", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-unarchive-removal-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new NativeArchiveRecordingClient() },
    registry: storage,
    logger,
  });
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Unarchive during removal" },
    undefined,
    { workspaceId: undefined },
  );
  await manager.archiveAgent(agent.id);
  expect(await expectWaitsForRemoval(workdir, () => manager.unarchiveSnapshot(agent.id))).toBe(
    true,
  );
});

test("unarchiveSnapshot unarchives native provider storage before clearing archivedAt", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-native-unarchive-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Native unarchive target",
    },
    undefined,
    {
      workspaceId: undefined,
      labels: { [PARENT_AGENT_ID_LABEL]: "archived-parent", retained: "yes" },
    },
  );
  await manager.archiveAgent(agent.id);
  client.readArchivedAtDuringUnarchive = async () => (await storage.get(agent.id))?.archivedAt;

  const unarchived = await manager.trustedPlugins.rpc(undefined, () =>
    manager.unarchiveSnapshot(agent.id, {
      workspaceId: "ws-restored",
      labels: { [PARENT_AGENT_ID_LABEL]: null, source: "reimport" },
    }),
  );
  const stored = await storage.get(agent.id);

  expect(unarchived).toBe(true);
  expect(client.archivedHandles).toHaveLength(1);
  expect(client.unarchivedHandles).toEqual(client.archivedHandles);
  expect(client.archivedAtDuringUnarchive).toEqual(expect.any(String));
  expect(stored?.archivedAt).toBeNull();
  expect(stored?.workspaceId).toBe("ws-restored");
  expect(stored?.labels).toEqual({ retained: "yes", source: "reimport" });
});

test("unarchiveSnapshotByHandle unarchives native provider storage for the matched snapshot", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-native-unarchive-handle-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Native unarchive by handle target",
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.archiveAgent(agent.id);
  const archived = await storage.get(agent.id);
  if (!archived?.persistence) {
    throw new Error("expected archived snapshot to have persistence");
  }

  await manager.trustedPlugins.rpc(undefined, () =>
    manager.unarchiveSnapshotByHandle(archived.persistence),
  );

  const stored = await storage.get(agent.id);
  expect(client.unarchivedHandles).toEqual(client.archivedHandles);
  expect(stored?.archivedAt).toBeNull();
});

test("unarchiveSnapshot keeps the stored record archived when native unarchive fails", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-native-unarchive-failure-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Native unarchive failure target",
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.archiveAgent(agent.id);
  client.unarchiveFailure = new Error("provider still archived");

  await expect(
    manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(agent.id)),
  ).rejects.toThrow("provider still archived");

  const stored = await storage.get(agent.id);
  expect(stored?.archivedAt).toEqual(expect.any(String));
  expect(client.unarchivedHandles).toHaveLength(1);
});

test("clearAgentAttention is a no-op for live archived agents loaded for history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-attention-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Archived attention target",
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.archiveAgent(agent.id);
  const archivedRecord = await storage.get(agent.id);
  if (!archivedRecord) throw new Error("expected archived agent record");
  await storage.upsert({
    ...archivedRecord,
    requiresAttention: true,
    attentionReason: "finished",
    attentionTimestamp: archivedRecord.updatedAt,
  });
  await ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger });

  const emitted: Array<{ id: string; lifecycle: string }> = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type === "agent_state") {
        emitted.push({
          id: event.agent.id,
          lifecycle: event.agent.lifecycle,
        });
      }
    },
    { replayState: false },
  );
  try {
    await manager.clearAgentAttention(agent.id);
  } finally {
    unsubscribe();
  }

  expect(emitted).toEqual([]);
  expect((await storage.get(agent.id))?.requiresAttention).toBe(true);
});

test("unarchiveSnapshot suppresses intermediate archived close state unless native unarchive fails", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-unarchive-close-emit-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Archived history runtime target",
    },
    undefined,
    { workspaceId: undefined },
  );
  await manager.archiveAgent(agent.id);
  await ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger });

  const emittedOnSuccess: Array<{ lifecycle: string }> = [];
  let emittedDuringNativeUnarchive = -1;
  client.readArchivedAtDuringUnarchive = async () => {
    emittedDuringNativeUnarchive = emittedOnSuccess.length;
    return (await storage.get(agent.id))?.archivedAt;
  };
  const unsubSuccess = manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === agent.id) {
        emittedOnSuccess.push({ lifecycle: event.agent.lifecycle });
      }
    },
    { replayState: false },
  );
  try {
    await manager.unarchiveSnapshot(agent.id);
  } finally {
    unsubSuccess();
  }

  expect(emittedDuringNativeUnarchive).toBe(0);
  expect(emittedOnSuccess).toEqual([{ lifecycle: "closed" }]);
  expect((await storage.get(agent.id))?.archivedAt).toBeNull();

  // Re-archive and load history again, then verify failure re-emits the closed archived state.
  await manager.archiveSnapshot(agent.id, new Date().toISOString());
  const archivedAgain = await storage.get(agent.id);
  await ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger });
  client.unarchiveFailure = new Error("native unarchive failed");

  const emittedOnFailure: Array<{ lifecycle: string }> = [];
  const unsubFailure = manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === agent.id) {
        emittedOnFailure.push({ lifecycle: event.agent.lifecycle });
      }
    },
    { replayState: false },
  );
  try {
    await expect(manager.unarchiveSnapshot(agent.id)).rejects.toThrow("native unarchive failed");
  } finally {
    unsubFailure();
  }

  expect(emittedOnFailure).toEqual([{ lifecycle: "closed" }]);
  expect((await storage.get(agent.id))?.archivedAt).toBe(archivedAgain?.archivedAt);
});

test("archiveAgent cascade archives in-memory children with the full archive contract", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-contract-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });

  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );
  const unrelated = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Unrelated",
    },
    undefined,
    { workspaceId: undefined },
  );

  await manager.archiveAgent(parent.id);

  const storedParent = await storage.get(parent.id);
  const storedChild = await storage.get(child.id);
  const storedUnrelated = await storage.get(unrelated.id);

  expectArchivedAgentRecord(storedParent, "closed");
  expectArchivedAgentRecord(storedChild, "closed");
  expect(storedUnrelated?.archivedAt).toBeUndefined();
});

test("archiveAgent detaches an open same-workspace child instead of cascading", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-open-child-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Parent" },
    undefined,
    { workspaceId: "workspace-a" },
  );
  const child = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Open child" },
    undefined,
    {
      workspaceId: "workspace-a",
      labels: {
        [PARENT_AGENT_ID_LABEL]: parent.id,
        [DESKTOP_OPEN_AGENT_TAB_LABEL]: "false",
        [MOBILE_OPEN_AGENT_TAB_LABEL]: "true",
      },
    },
  );

  await manager.archiveAgent(parent.id);

  const storedChild = await storage.get(child.id);
  expect(storedChild?.archivedAt).toBeUndefined();
  expect(storedChild?.labels[PARENT_AGENT_ID_LABEL]).toBeUndefined();
  expect(storedChild?.labels[DESKTOP_OPEN_AGENT_TAB_LABEL]).toBeUndefined();
  expect(storedChild?.labels[MOBILE_OPEN_AGENT_TAB_LABEL]).toBeUndefined();
  expect(manager.getAgent(child.id)?.id).toBe(child.id);
});

test("archiveAgent detaches a cross-workspace child even when its tab is closed", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-cross-workspace-child-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Parent" },
    undefined,
    { workspaceId: "workspace-a" },
  );
  const child = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Cross-workspace child" },
    undefined,
    {
      workspaceId: "workspace-b",
      labels: {
        [PARENT_AGENT_ID_LABEL]: parent.id,
        [DESKTOP_OPEN_AGENT_TAB_LABEL]: "false",
      },
    },
  );

  await manager.archiveAgent(parent.id);

  const storedChild = await storage.get(child.id);
  expect(storedChild?.archivedAt).toBeUndefined();
  expect(storedChild?.workspaceId).toBe("workspace-b");
  expect(storedChild?.labels[PARENT_AGENT_ID_LABEL]).toBeUndefined();
});

test.each([
  { workspaceId: "workspace-b", open: "false" },
  { workspaceId: "workspace-a", open: "true" },
])(
  "archiveAgent publishes stored survivor detach updates ($workspaceId, open=$open)",
  async ({ workspaceId, open }) => {
    const artifacts = join(process.cwd(), ".artifacts");
    mkdirSync(artifacts, { recursive: true });
    const workdir = mkdtempSync(join(artifacts, "stored-child-detach-"));
    onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const manager = new AgentManager({
      clients: { codex: new TestAgentClient() },
      registry: storage,
      logger,
    });
    const parent = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Parent" },
      undefined,
      { workspaceId: "workspace-a" },
    );
    const child = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Closed cross-workspace child" },
      undefined,
      {
        workspaceId,
        labels: {
          [PARENT_AGENT_ID_LABEL]: parent.id,
          [DESKTOP_OPEN_AGENT_TAB_LABEL]: open,
          team: "ios",
        },
      },
    );
    await manager.closeAgent(child.id);
    // Unfiltered, as a session subscribes: a closed survivor's update must reach every client.
    const emittedLabels: Array<Record<string, string>> = [];
    const unsubscribe = manager.subscribe(
      (event) => {
        if (event.type === "agent_state" && event.agent.id === child.id) {
          emittedLabels.push(event.agent.labels);
        }
      },
      { replayState: false },
    );

    await manager.archiveAgent(parent.id);
    await manager.flush();
    unsubscribe();

    const expectedLabels = { team: "ios" };
    const storedChild = await storage.get(child.id);
    expect(storedChild?.archivedAt).toBeUndefined();
    expect(storedChild?.labels).toEqual(expectedLabels);
    expect(emittedLabels).toEqual([expectedLabels]);

    // The child is already detached; repeating detach has nothing to sever.
    const detached = await manager.detachAgent(child.id);
    expect(detached.previousParentAgentId).toBeNull();
    expect(detached.record.labels).toEqual(expectedLabels);
  },
);

test("archiveAgent re-reads a child before deciding whether to cascade", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-fresh-child-"));

  class ChildOpensAfterCascadeListStorage extends AgentStorage {
    childId: string | null = null;

<<<<<<< HEAD
    override async listLoaded(): Promise<StoredAgentRecord[]> {
      const records = await super.listLoaded();
=======
    override async listActive(): Promise<StoredAgentRecord[]> {
      const records = await super.listAll();
>>>>>>> refs/remotes/upstream/tags/v0.22.4
      const parentIsArchived = records.some(
        (record) => record.id !== this.childId && Boolean(record.archivedAt),
      );
      const staleChild = records.find((record) => record.id === this.childId);
      if (parentIsArchived && staleChild) {
        await super.upsert({
          ...staleChild,
          labels: { ...staleChild.labels, [MOBILE_OPEN_AGENT_TAB_LABEL]: "true" },
        });
      }
      return records;
    }
  }

  const storage = new ChildOpensAfterCascadeListStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Parent" },
    undefined,
    { workspaceId: "workspace-a" },
  );
  const child = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Late-open child" },
    undefined,
    {
      workspaceId: "workspace-a",
      labels: {
        [PARENT_AGENT_ID_LABEL]: parent.id,
        [MOBILE_OPEN_AGENT_TAB_LABEL]: "false",
      },
    },
  );
  storage.childId = child.id;

  await manager.archiveAgent(parent.id);

  const storedChild = await storage.get(child.id);
  expect(storedChild?.archivedAt).toBeUndefined();
  expect(storedChild?.labels[PARENT_AGENT_ID_LABEL]).toBeUndefined();
});

test("archiveAgent cannot overtake a received child open-tab update", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-open-race-"));
  const markerWriteStarted = deferred<void>();
  const releaseMarkerWrite = deferred<void>();

  class BlockingOpenMarkerStorage extends AgentStorage {
    childId: string | null = null;

    override async applySnapshot(
      agent: ManagedAgent,
      options?: { title?: string | null; internal?: boolean },
    ): Promise<void> {
      if (agent.id === this.childId && agent.labels[MOBILE_OPEN_AGENT_TAB_LABEL] === "true") {
        markerWriteStarted.resolve();
        await releaseMarkerWrite.promise;
      }
      await super.applySnapshot(agent, options);
    }
  }

  const storage = new BlockingOpenMarkerStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Parent" },
    undefined,
    { workspaceId: "workspace-a" },
  );
  const child = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Opening child" },
    undefined,
    {
      workspaceId: "workspace-a",
      labels: { [PARENT_AGENT_ID_LABEL]: parent.id },
    },
  );
  storage.childId = child.id;

  const markOpen = manager.updateAgentMetadata(child.id, {
    labels: { [MOBILE_OPEN_AGENT_TAB_LABEL]: "true" },
  });
  await markerWriteStarted.promise;
  const archiveParent = manager.archiveAgent(parent.id);
  releaseMarkerWrite.resolve();
  await Promise.all([markOpen, archiveParent]);

  const storedChild = await storage.get(child.id);
  expect(storedChild?.archivedAt).toBeUndefined();
  expect(storedChild?.labels[PARENT_AGENT_ID_LABEL]).toBeUndefined();
});

test("archiveAgent cascade closes a running child runtime", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-running-child-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const finishRun = deferred<void>();

  class RunningChildSession extends TestAgentSession {
    closeCalled = false;

    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "running-child-turn";
      void (async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        await finishRun.promise;
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      })();
      return { turnId };
    }

    override async close(): Promise<void> {
      this.closeCalled = true;
    }
  }

  class RunningChildClient extends TestAgentClient {
    readonly sessions: RunningChildSession[] = [];

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new RunningChildSession(config);
      this.sessions.push(session);
      return session;
    }
  }

  const client = new RunningChildClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Running Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );
  const childSession = client.sessions[1];
  const childLifecycleEvents: string[] = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type === "agent_state" && event.agent.id === child.id) {
        childLifecycleEvents.push(event.agent.lifecycle);
      }
    },
    { agentId: child.id, replayState: false },
  );
  const childRun = manager.streamAgent(child.id, "keep running");
  const drainChildRun = (async () => {
    for await (const _event of childRun) {
      // Drain the foreground turn while archive closes it.
    }
  })();

  await manager.waitForAgentRunStart(child.id);

  await manager.archiveAgent(parent.id);
  finishRun.resolve();
  await drainChildRun;
  unsubscribe();

  expect(childSession?.closeCalled).toBe(true);
  expect(manager.getAgent(child.id)).toBeNull();
  expect(childLifecycleEvents).toContain("closed");
});

test("archiveAgent cascade archives off-memory children with the full archive contract", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-off-memory-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Off-memory Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );
  const managerInternals = manager as unknown as {
    agents: Map<string, unknown>;
  };
  managerInternals.agents.delete(child.id);

  await manager.archiveAgent(parent.id);

  expectArchivedAgentRecord(await storage.get(child.id), "idle");
});

test("archiveAgent cascade notifies subscribers for in-memory and off-memory children", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-notifications-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const inMemoryChild = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "In-memory Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );
  const offMemoryChild = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Off-memory Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );
  const managerInternals = manager as unknown as {
    agents: Map<string, unknown>;
  };
  managerInternals.agents.delete(offMemoryChild.id);
  const cascadedChildEvents: string[] = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type !== "agent_state") {
        return;
      }
      if (event.agent.id === inMemoryChild.id || event.agent.id === offMemoryChild.id) {
        cascadedChildEvents.push(event.agent.id);
      }
    },
    { replayState: false },
  );

  await manager.archiveAgent(parent.id);
  unsubscribe();

  expect({
    inMemoryChildNotified: cascadedChildEvents.includes(inMemoryChild.id),
    offMemoryChildNotified: cascadedChildEvents.includes(offMemoryChild.id),
  }).toEqual({
    inMemoryChildNotified: true,
    offMemoryChildNotified: true,
  });
});

test("archiveAgent cascade surfaces partial child archive failures", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-cascade-partial-failure-"));
  const storagePath = join(workdir, "agents");
  let failingChildId: string | null = null;

  class FailingChildArchiveStorage extends AgentStorage {
    override async upsert(record: StoredAgentRecord): Promise<void> {
      if (record.id === failingChildId && record.archivedAt) {
        throw new Error(`Injected cascade archive failure for ${record.id}`);
      }
      await super.upsert(record);
    }
  }

  const storage = new FailingChildArchiveStorage(storagePath, logger);
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
  });
  const parent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Parent",
    },
    undefined,
    { workspaceId: undefined },
  );
  const child = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Failing Child",
    },
    undefined,
    { labels: { [PARENT_AGENT_ID_LABEL]: parent.id }, workspaceId: undefined },
  );
  failingChildId = child.id;

  await expect(manager.archiveAgent(parent.id)).rejects.toThrow(
    `Injected cascade archive failure for ${child.id}`,
  );
});

test("turn_failed emits a system error assistant timeline message and keeps error lifecycle", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-turn-failed-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class TurnFailedSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "turn-failed-1";
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "turn_failed",
          provider: this.provider,
          error: "invalid model id",
          turnId,
        });
      }, 0);
      return { turnId };
    }
  }

  class TurnFailedClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new TurnFailedSession(config);
    }

    async resumeSession(config?: Partial<AgentSessionConfig>): Promise<AgentSession> {
      return new TurnFailedSession({
        provider: "codex",
        cwd: config?.cwd ?? process.cwd(),
      });
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new TurnFailedClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000131",
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Turn failed test",
    },
    undefined,
    { workspaceId: undefined },
  );

  await expect(manager.runAgent(agent.id, "hello")).rejects.toThrow("invalid model id");

  const snapshot = manager.getAgent(agent.id);
  expect(snapshot?.lifecycle).toBe("error");
  expect(snapshot?.lastError).toBe("invalid model id");

  const systemErrors = (await manager.getTimeline(agent.id)).filter(
    (item): item is Extract<AgentTimelineItem, { type: "assistant_message" }> =>
      item.type === "assistant_message" && item.text.includes("[System Error]"),
  );
  expect(systemErrors).toHaveLength(1);
  expect(systemErrors[0]?.text).toContain("invalid model id");
});

test("turn_failed surfaces provider code and diagnostic in system error message", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-turn-failed-detail-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class DetailedFailureSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "turn-detailed-fail-1";
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "turn_failed",
          provider: this.provider,
          error: "Provider execution failed",
          code: "126",
          diagnostic: "No preset version installed for command claude",
          turnId,
        });
      }, 0);
      return { turnId };
    }
  }

  class DetailedFailureClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new DetailedFailureSession(config);
    }

    async resumeSession(config?: Partial<AgentSessionConfig>): Promise<AgentSession> {
      return new DetailedFailureSession({
        provider: "codex",
        cwd: config?.cwd ?? process.cwd(),
      });
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new DetailedFailureClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000132",
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Detailed failure test",
    },
    undefined,
    { workspaceId: undefined },
  );

  await expect(manager.runAgent(agent.id, "hello")).rejects.toThrow("Provider execution failed");

  expect(manager.getAgent(agent.id)?.lastError).toBe("Provider execution failed");

  const systemError = (await manager.getTimeline(agent.id)).find(
    (item): item is Extract<AgentTimelineItem, { type: "assistant_message" }> =>
      item.type === "assistant_message" && item.text.includes("[System Error]"),
  );
  expect(systemError?.text).toContain("Provider execution failed");
  expect(systemError?.text).toContain("code: 126");
  expect(systemError?.text).toContain("No preset version installed for command claude");
});

test("permission request notifies once without forcing unread attention state", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-attention-permission-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  const releasePermissionResolution = deferred<void>();

  class PermissionSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "turn-perm-1";
      setTimeout(async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "permission_requested",
          provider: this.provider,
          request: {
            id: "perm-1",
            provider: this.provider,
            kind: "tool",
            name: "Read file",
          },
          turnId,
        });
        await releasePermissionResolution.promise;
        this.pushEvent({
          type: "permission_resolved",
          provider: this.provider,
          requestId: "perm-1",
          resolution: { behavior: "allow" },
          turnId,
        });
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }
  }

  class PermissionClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new PermissionSession(config);
    }

    async resumeSession(config?: Partial<AgentSessionConfig>): Promise<AgentSession> {
      return new PermissionSession({
        provider: "codex",
        cwd: config?.cwd ?? process.cwd(),
      });
    }
  }

  const attentionReasons: Array<"finished" | "error" | "permission"> = [];
  const manager = new AgentManager({
    clients: {
      codex: new PermissionClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000131",
    onAgentAttention: ({ reason }) => {
      attentionReasons.push(reason);
    },
  });

  const agent = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      title: "Permission transition test",
    },
    undefined,
    { workspaceId: undefined },
  );

  const stream = manager.streamAgent(agent.id, "permission flow");
  await stream.next(); // turn_started
  await stream.next(); // permission_requested

  const withPermissionPending = manager.getAgent(agent.id);
  expect(withPermissionPending?.pendingPermissions.size).toBe(1);
  expect(withPermissionPending?.attention).toEqual({ requiresAttention: false });

  // Release permission resolution and drain the rest of the stream
  releasePermissionResolution.resolve();
  while (!(await stream.next()).done) {
    // no-op
  }

  expect(attentionReasons).toContain("permission");
});

test("respondToPermission updates currentModeId after plan approval", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  // Create a session that simulates plan approval mode change
  let sessionMode = "plan";
  class PlanModeTestSession implements AgentSession {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    readonly id = randomUUID();
    private subs = new Set<(event: AgentStreamEvent) => void>();
    private turnCounter = 0;

    async run(): Promise<AgentRunResult> {
      return { sessionId: this.id, finalText: "", timeline: [] };
    }

    async startTurn(): Promise<{ turnId: string }> {
      const turnId = `plan-turn-${++this.turnCounter}`;
      setTimeout(() => {
        for (const cb of this.subs) {
          cb({ type: "turn_started", provider: this.provider, turnId });
          cb({ type: "turn_completed", provider: this.provider, turnId });
        }
      }, 0);
      return { turnId };
    }

    subscribe(callback: (event: AgentStreamEvent) => void): () => void {
      this.subs.add(callback);
      return () => {
        this.subs.delete(callback);
      };
    }

    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

    async getRuntimeInfo() {
      return { provider: this.provider, sessionId: this.id, model: null, modeId: sessionMode };
    }

    async getAvailableModes() {
      return [
        { id: "plan", label: "Plan" },
        { id: "acceptEdits", label: "Accept Edits" },
      ];
    }

    async getCurrentMode() {
      return sessionMode;
    }

    async setMode(modeId: string): Promise<void> {
      sessionMode = modeId;
    }

    getPendingPermissions() {
      return [];
    }

    async respondToPermission(_requestId: string, response: { behavior: string }): Promise<void> {
      // Simulate what claude-agent.ts does: when plan permission is approved,
      // it calls setMode("acceptEdits") internally
      if (response.behavior === "allow") {
        sessionMode = "acceptEdits";
      }
    }

    describePersistence() {
      return { provider: this.provider, sessionId: this.id };
    }

    async interrupt(): Promise<void> {}
    async close(): Promise<void> {}
  }

  class PlanModeTestClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    resumedModeId: string | null | undefined;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(): Promise<AgentSession> {
      return new PlanModeTestSession();
    }

    async resumeSession(
      _handle: AgentPersistenceHandle,
      overrides?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      this.resumedModeId = overrides?.modeId;
      return new PlanModeTestSession();
    }
  }

  const client = new PlanModeTestClient();
  const manager = new AgentManager({
    clients: {
      codex: client,
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000112",
  });

  // Create agent in plan mode
  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      modeId: "plan",
    },
    undefined,
    { workspaceId: undefined },
  );

  expect(snapshot.currentModeId).toBe("plan");

  // Simulate a pending plan permission request
  const agent = manager.getAgent(snapshot.id)!;
  const permissionRequest = {
    id: "perm-123",
    provider: "codex" as const,
    name: "ExitPlanMode",
    kind: "plan" as const,
    input: { plan: "Test plan" },
  };
  agent.pendingPermissions.set(permissionRequest.id, permissionRequest);

  // Approve the plan permission
  await manager.respondToPermission(snapshot.id, "perm-123", {
    behavior: "allow",
  });

  // The session's mode has changed to "acceptEdits" internally
  // The manager should have updated currentModeId to reflect this
  const updatedAgent = manager.getAgent(snapshot.id);
  expect(updatedAgent?.currentModeId).toBe("acceptEdits");

  await manager.flush();
  const persisted = await storage.get(snapshot.id);
  expect(persisted?.lastModeId).toBe("acceptEdits");

  // The provider-managed switch must also reach config.modeId — otherwise a
  // reload resumes the session with the stale creation-time mode ("plan").
  expect(persisted?.config?.modeId).toBe("acceptEdits");
  const reloaded = await manager.reloadAgentSession(snapshot.id);
  expect(reloaded.config.modeId).toBe("acceptEdits");
  expect(client.resumedModeId).toBe("acceptEdits");
});

test("respondToPermission applies provider option changes and refreshes runtime info after provider-managed plan approval", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class RefreshingPermissionSession extends TestAgentSession {
    private planMode = true;
    private modeId = "auto";
    private pending = [
      {
        id: "perm-plan-1",
        provider: "codex" as const,
        name: "CodexPlanApproval",
        kind: "plan" as const,
        input: { plan: "- Implement the feature" },
      },
    ];

    get controls(): AgentOptionControl[] {
      return [
        createControl({ key: "web_search", label: "Fast" }),
        createControl({ key: "plan_mode", label: "Plan" }),
      ];
    }

    override async getRuntimeInfo() {
      return {
        provider: this.provider,
        sessionId: this.id,
        model: "gpt-5.4",
        modeId: this.modeId,
        extra: { collaborationMode: this.planMode ? "Plan" : "Code" },
      };
    }

    override async getCurrentMode() {
      return this.modeId;
    }

    override getPendingPermissions() {
      return this.pending;
    }

    override async respondToPermission(): Promise<void> {
      this.modeId = "auto";
      this.pending = [];
      this.planMode = false;
      this.pushEvent({
        type: "options_changed",
        provider: this.provider,
        patch: { plan_mode: false },
      });
    }
  }

  class RefreshingPermissionClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new RefreshingPermissionSession(config);
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new RefreshingPermissionClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000133",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      providerOptions: { web_search: true, plan_mode: true },
    },
    undefined,
    { workspaceId: undefined },
  );

  const agent = manager.getAgent(snapshot.id);
  if (!agent) {
    throw new Error("Expected managed agent");
  }
  agent.pendingPermissions.set("perm-plan-1", {
    id: "perm-plan-1",
    provider: "codex",
    name: "CodexPlanApproval",
    kind: "plan",
    input: { plan: "- Implement the feature" },
  });

  await manager.respondToPermission(snapshot.id, "perm-plan-1", {
    behavior: "allow",
    selectedActionId: "implement",
  });

  const updated = manager.getAgent(snapshot.id);
  expect(updated?.pendingPermissions.size).toBe(0);
  expect(updated?.effectiveOptions).toEqual({ web_search: true, plan_mode: false });
  expect(updated?.runtimeInfo).toMatchObject({
    model: "gpt-5.4",
    extra: { collaborationMode: "Code" },
  });

  const persisted = await storage.get(snapshot.id);
  expect(persisted?.config?.providerOptions).toEqual({ web_search: true, plan_mode: false });
});

test("respondToPermission emits refreshed state before permission_resolved", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-permission-order-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class OrderedPermissionSession extends TestAgentSession {
    private modeId = "plan";
    private pending = [
      {
        id: "perm-order-1",
        provider: "codex" as const,
        name: "ExitPlanMode",
        kind: "plan" as const,
        input: { plan: "- Do the work" },
      },
    ];

    get controls(): AgentOptionControl[] {
      return [createControl({ key: "web_search", label: "Fast" })];
    }

    override async getRuntimeInfo() {
      return {
        provider: this.provider,
        sessionId: this.id,
        model: "gpt-5.4",
        modeId: this.modeId,
      };
    }

    override async getCurrentMode() {
      return this.modeId;
    }

    override getPendingPermissions() {
      return this.pending;
    }

    override async respondToPermission(): Promise<void> {
      this.pushEvent({
        type: "options_changed",
        provider: this.provider,
        patch: { web_search: false },
      });
      this.pushEvent({
        type: "permission_resolved",
        provider: this.provider,
        requestId: "perm-order-1",
        resolution: { behavior: "allow" },
      });
      this.modeId = "acceptEdits";
      this.pending = [];
    }
  }

  class OrderedPermissionClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new OrderedPermissionSession(config);
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new OrderedPermissionClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000134",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
      providerOptions: { web_search: true },
    },
    undefined,
    { workspaceId: undefined },
  );

  const seen: string[] = [];
  manager.subscribe((event) => {
    if ("agentId" in event && event.agentId !== snapshot.id) {
      return;
    }
    if (event.type === "agent_state" && event.agent.id === snapshot.id) {
      seen.push(
        `state:${event.agent.currentModeId}:${String(event.agent.effectiveOptions?.web_search)}`,
      );
      return;
    }
    if (event.type === "agent_stream" && event.event.type === "permission_resolved") {
      seen.push(`resolved:${event.event.requestId}`);
    }
  });

  await manager.respondToPermission(snapshot.id, "perm-order-1", {
    behavior: "allow",
  });

  const refreshedStateIndex = seen.findIndex((entry) => entry === "state:acceptEdits:false");
  const resolvedIndex = seen.findIndex((entry) => entry === "resolved:perm-order-1");
  expect(refreshedStateIndex).toBeGreaterThanOrEqual(0);
  expect(resolvedIndex).toBeGreaterThan(refreshedStateIndex);
});

test("close during in-flight stream does not clear persistence sessionId", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-test-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class CloseRaceSession implements AgentSession {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    readonly id = randomUUID();
    private threadId: string | null = this.id;
    private closed = false;
    private subscribers = new Set<(event: AgentStreamEvent) => void>();
    private turnIdCounter = 0;

    async run(): Promise<AgentRunResult> {
      return { sessionId: this.id, finalText: "", timeline: [] };
    }

    async startTurn(): Promise<{ turnId: string }> {
      const turnId = `turn-${++this.turnIdCounter}`;
      // Push turn_started, then block until closed
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        // The turn will be canceled when close() is called
      }, 0);
      return { turnId };
    }

    subscribe(callback: (event: AgentStreamEvent) => void): () => void {
      this.subscribers.add(callback);
      return () => {
        this.subscribers.delete(callback);
      };
    }

    private pushEvent(event: AgentStreamEvent): void {
      for (const cb of this.subscribers) {
        try {
          cb(event);
        } catch {
          /* isolation */
        }
      }
    }

    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

    async getRuntimeInfo() {
      return {
        provider: this.provider,
        sessionId: this.threadId,
        model: null,
        modeId: null,
      };
    }

    async getAvailableModes() {
      return [];
    }

    async getCurrentMode() {
      return null;
    }

    async setMode(): Promise<void> {}

    getPendingPermissions() {
      return [];
    }

    async respondToPermission(): Promise<void> {}

    describePersistence() {
      if (!this.threadId) {
        return null;
      }
      return { provider: this.provider, sessionId: this.threadId };
    }

    async interrupt(): Promise<void> {
      this.closed = true;
      // Push turn_canceled for any active turn
      if (this.turnIdCounter > 0) {
        this.pushEvent({
          type: "turn_canceled",
          provider: this.provider,
          reason: "interrupted",
          turnId: `turn-${this.turnIdCounter}`,
        });
      }
    }

    async close(): Promise<void> {
      this.closed = true;
      this.threadId = null;
      // Push turn_canceled for any active turn
      if (this.turnIdCounter > 0) {
        this.pushEvent({
          type: "turn_canceled",
          provider: this.provider,
          reason: "closed",
          turnId: `turn-${this.turnIdCounter}`,
        });
      }
    }
  }

  class CloseRaceClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(): Promise<AgentSession> {
      return new CloseRaceSession();
    }

    async resumeSession(): Promise<AgentSession> {
      return new CloseRaceSession();
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new CloseRaceClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000113",
  });

  const snapshot = await manager.createAgent(
    {
      provider: "codex",
      cwd: workdir,
    },
    undefined,
    { workspaceId: undefined },
  );

  const stream = manager.streamAgent(snapshot.id, "hello");
  await stream.next();

  await manager.closeAgent(snapshot.id);

  // Drain stream finalizer path after close().
  while (true) {
    const next = await stream.next();
    if (next.done) {
      break;
    }
  }

  await manager.flush();
  await storage.flush();

  const persisted = await storage.get(snapshot.id);
  expect(persisted?.persistence?.sessionId).toBe(snapshot.persistence?.sessionId);
});

test("closeAgent persists one final closed snapshot", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-close-no-persist-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const applySnapshotSpy = vi.spyOn(storage, "applySnapshot");
  const manager = new AgentManager({
    clients: {
      codex: new TestAgentClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000112",
  });

  try {
    const snapshot = await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
      },
      undefined,
      { workspaceId: undefined },
    );

    await manager.flush();
    const persistCountBeforeClose = applySnapshotSpy.mock.calls.length;

    await manager.closeAgent(snapshot.id);
    await manager.flush();

    expect(applySnapshotSpy).toHaveBeenCalledTimes(persistCountBeforeClose + 1);
  } finally {
    applySnapshotSpy.mockRestore();
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("idle runtime cleanup honors a provider veto and resumes the saved conversation", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-idle-cleanup-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let safe = false;
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = await super.createSession(config);
      session.canStopRuntime = async () => safe;
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const collect = runtimeCleanup(manager);
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const now = new Date(Date.now() + 61 * 60_000);
    expect(await collect({ now })).toEqual({ collected: [], failures: [] });
    safe = true;
    expect(await collect({ now })).toEqual({ collected: [], failures: [] });
    const later = new Date(now.getTime() + 61 * 60_000);
    expect((await collect({ now: later })).collected).toEqual([
      { agentId: agent.id, provider: "codex", sessionId: agent.persistence?.sessionId },
    ]);
    expect(manager.getAgent(agent.id)).toBeNull();
    const resumed = await ensureAgentLoaded(agent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    expect(resumed.id).toBe(agent.id);
    expect(resumed.persistence).toEqual(agent.persistence);
    await manager.runAgent(agent.id, "Continue the saved conversation");
  } finally {
    await manager.closeAgent(manager.listAgents()[0]?.id ?? "missing").catch(() => undefined);
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("idle agents remain resident until an explicit lifecycle action closes them", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-idle-residency-"));
  let closeCount = 0;
  let resumeCount = 0;
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const recordClose = () => {
        closeCount += 1;
      };
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          recordClose();
        }
      })(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      resumeCount += 1;
      return super.resumeSession(handle, config, launchContext);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });

    await new Promise((resolve) => setTimeout(resolve, 25));

    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(closeCount).toBe(0);

    await manager.runAgent(agent.id, "Continue on the resident runtime");

    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(resumeCount).toBe(0);
  } finally {
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id))).catch(
      () => undefined,
    );
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("archiving a closed parent still cascades to its managed children", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-closed-parent-archive-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  try {
    const parent = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Closed parent" },
      undefined,
      { workspaceId: undefined },
    );
    const child = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Managed child" },
      undefined,
      {
        labels: { [PARENT_AGENT_ID_LABEL]: parent.id },
        workspaceId: undefined,
      },
    );

    await manager.closeAgent(parent.id);
    await manager.archiveSnapshot(parent.id, new Date().toISOString());

    expect((await storage.get(parent.id))?.archivedAt).toEqual(expect.any(String));
    expect((await storage.get(child.id))?.archivedAt).toEqual(expect.any(String));
    expect(manager.getAgent(child.id)).toBeNull();
  } finally {
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("ensureUnarchivedAgentLoaded does not resume an archived agent", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-load-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.closeAgent(agent.id);
    await manager.archiveSnapshot(agent.id, new Date().toISOString());

    await expect(
      ensureUnarchivedAgentLoaded(agent.id, {
        agentManager: manager,
        agentStorage: storage,
        logger,
      }),
    ).rejects.toThrow(`Agent is archived: ${agent.id}`);
    expect(manager.getAgent(agent.id)).toBeNull();
  } finally {
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a stored-only archive waits for an in-flight resume and then closes it", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-resume-race-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const resumeStarted = deferred<void>();
  const resumeAllowed = deferred<void>();
  const client = new (class extends TestAgentClient {
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      resumeStarted.resolve();
      await resumeAllowed.promise;
      return super.resumeSession(handle, config, launchContext);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.closeAgent(agent.id);

    const load = ensureAgentLoaded(agent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    await resumeStarted.promise;
    const archive = manager.archiveSnapshot(agent.id, new Date().toISOString());
    resumeAllowed.resolve();
    await archive;

    await expect(load).resolves.toMatchObject({ id: agent.id });
    expect(manager.getAgent(agent.id)).toBeNull();
    expect((await storage.get(agent.id))?.archivedAt).toEqual(expect.any(String));
  } finally {
    resumeAllowed.resolve();
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a stored-only archive closes a shared resume before a later protected load returns", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-shared-resume-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const resumeStarted = deferred<void>();
  const resumeAllowed = deferred<void>();
  const client = new (class extends TestAgentClient {
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      launchContext?: AgentLaunchContext,
    ): Promise<AgentSession> {
      resumeStarted.resolve();
      await resumeAllowed.promise;
      return super.resumeSession(handle, config, launchContext);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.closeAgent(agent.id);

    const sharedLoad = ensureAgentLoaded(agent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    await resumeStarted.promise;
    const protectedLoad = ensureUnarchivedAgentLoaded(agent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    const archive = manager.archiveSnapshot(agent.id, new Date().toISOString());
    resumeAllowed.resolve();
    await archive;

    await sharedLoad;
    await expect(protectedLoad).rejects.toThrow(`Agent is archived: ${agent.id}`);
    expect(manager.getAgent(agent.id)).toBeNull();
    expect((await storage.get(agent.id))?.archivedAt).toEqual(expect.any(String));
  } finally {
    resumeAllowed.resolve();
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("concurrent agent loads share one provider history import", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-shared-load-import-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const historyStarted = deferred<void>();
  const historyAllowed = deferred<void>();
  let historyReads = 0;
  const client = new (class extends TestAgentClient {
    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
          historyReads += 1;
          historyStarted.resolve();
          await historyAllowed.promise;
          yield {
            type: "timeline",
            provider: "codex",
            item: { type: "assistant_message", text: "Recovered history" },
          };
        }
      })({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.closeAgent(agent.id);
    await manager.deleteAgentState(agent.id);
    const events: AgentManagerEvent[] = [];
    manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });

    const firstLoad = ensureAgentLoaded(agent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    await historyStarted.promise;
    const secondLoad = ensureAgentLoaded(agent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    historyAllowed.resolve();
    await Promise.all([firstLoad, secondLoad]);

    expect(historyReads).toBe(1);
    expect(await manager.getTimeline(agent.id)).toEqual([
      { type: "assistant_message", text: "Recovered history" },
    ]);
    // The import is the agent's starting history, which clients fetch; it is not live output.
    expect(events.filter((event) => event.type === "agent_stream")).toEqual([]);
  } finally {
    historyAllowed.resolve();
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("explicit close cancels running provider subagents before resume", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-closed-provider-child-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new SessionRecordingAgentClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });

  try {
    const parent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    client.sessions[0]!.pushEvent({
      type: "provider_subagent",
      provider: "codex",
      event: {
        type: "upsert",
        id: "provider-child-running",
        title: "Provider child",
        status: "running",
      },
    });
    client.sessions[0]!.pushEvent({
      type: "provider_subagent",
      provider: "codex",
      event: {
        type: "upsert",
        id: "provider-child-finishing",
        title: "Finishing provider child",
        status: "running",
      },
    });
    await manager.flush();

    client.sessions[0]!.pushEvent({
      type: "provider_subagent",
      provider: "codex",
      event: {
        type: "upsert",
        id: "provider-child-finishing",
        status: "completed",
      },
    });
    await manager.closeAgent(parent.id);
    await ensureAgentLoaded(parent.id, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });

    expect((await manager.getProviderSubagent(parent.id, "provider-child-running"))?.status).toBe(
      "canceled",
    );
    expect((await manager.getProviderSubagent(parent.id, "provider-child-finishing"))?.status).toBe(
      "completed",
    );
  } finally {
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id))).catch(
      () => undefined,
    );
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("provider subagent activity preserves parent registration order", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-provider-activity-order-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new SessionRecordingAgentClient();
  class ActivityBackend extends DeferredTimelineBackend {
    readonly scans: string[] = [];
    override children(id: string) {
      this.scans.push(id);
      return super.children(id);
    }
  }
  const backend = new ActivityBackend();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    timeline: new AgentTimeline(backend),
  });

  try {
    const first = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const second = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    let childNumber = 0;
    for (const index of [1, 0, 0]) {
      client.sessions[index]!.pushEvent({
        type: "provider_subagent",
        provider: "codex",
        event: {
          type: "upsert",
          id: `child-${index}-${childNumber++}`,
          title: "Child",
          status: "running",
        },
      });
      await manager.flush();
    }

    backend.scans.length = 0;
    expect(
      (await manager.listProviderSubagentActivity()).map((child) => child.parentAgentId),
    ).toEqual([first.id, first.id, second.id]);
    expect(backend.scans).toEqual([]);
  } finally {
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a child an earlier runtime reported running is live activity only once the provider reports it again", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-restarted-provider-child-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const backend = new DeferredTimelineBackend();
  class ResumeRecordingClient extends SessionRecordingAgentClient {
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      const session = new TestAgentSession({ provider: "codex", cwd: config?.cwd ?? workdir });
      session.describePersistence = () => handle;
      this.sessions.push(session);
      return session;
    }
  }
  const firstClient = new ResumeRecordingClient();
  const first = new AgentManager({
    clients: { codex: firstClient },
    registry: storage,
    logger,
    timeline: new AgentTimeline(backend),
  });
  const nextClient = new ResumeRecordingClient();
  const next = new AgentManager({
    clients: { codex: nextClient },
    registry: storage,
    logger,
    timeline: new AgentTimeline(backend),
  });
  const childReport = (status: "running" | "completed"): AgentStreamEvent => ({
    type: "provider_subagent",
    provider: "codex",
    event: { type: "upsert", id: "provider-child", title: "Provider child", status },
  });

  try {
    const parent = await first.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    firstClient.sessions[0]!.pushEvent(childReport("running"));
    await first.flush();
    expect(await first.listProviderSubagentActivity()).toEqual([
      expect.objectContaining({ id: "provider-child", status: "running" }),
    ]);
    await storage.flush();

    // The first daemon stops without closing its agent, as a crash does; the next one resumes it.
    await ensureAgentLoaded(parent.id, { agentManager: next, agentStorage: storage, logger });
    expect((await next.getProviderSubagent(parent.id, "provider-child"))?.status).toBe("running");
    expect(await next.listProviderSubagentActivity()).toEqual([]);
    expect(runtimeIsCollectable(next, parent.id)).toBe(true);

    nextClient.sessions[0]!.pushEvent(childReport("running"));
    await next.flush();
    expect(await next.listProviderSubagentActivity()).toEqual([
      expect.objectContaining({ id: "provider-child", parentAgentId: parent.id }),
    ]);
    expect(runtimeIsCollectable(next, parent.id)).toBe(false);

    nextClient.sessions[0]!.pushEvent(childReport("completed"));
    await next.flush();
    expect(await next.listProviderSubagentActivity()).toEqual([]);
    expect(runtimeIsCollectable(next, parent.id)).toBe(true);
  } finally {
    await Promise.all(next.listAgents().map((agent) => next.closeAgent(agent.id))).catch(
      () => undefined,
    );
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("load waits for an in-flight explicit close and creates one resumed runtime", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-explicit-close-race-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const closeStarted = deferred<void>();
  const closeAllowed = deferred<void>();
  const client = new (class extends TestAgentClient {
    resumeCount = 0;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          closeStarted.resolve();
          await closeAllowed.promise;
        }
      })(config);
    }

    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      this.resumeCount += 1;
      return super.resumeSession(handle, config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });

  try {
    const created = await manager.createAgent(
      { provider: "codex", cwd: workdir },
      "00000000-0000-4000-8000-000000000216",
      { workspaceId: undefined },
    );
    const close = manager.closeAgent(created.id);
    await closeStarted.promise;
    const loads = Promise.all([
      ensureAgentLoaded(created.id, { agentManager: manager, agentStorage: storage, logger }),
      ensureAgentLoaded(created.id, { agentManager: manager, agentStorage: storage, logger }),
    ]);

    expect(client.resumeCount).toBe(0);
    closeAllowed.resolve();
    const [first, second] = await loads;
    await close;

    expect(first.id).toBe(created.id);
    expect(second.id).toBe(created.id);
    expect(client.resumeCount).toBe(1);
  } finally {
    closeAllowed.resolve();
    await manager.closeAgent("00000000-0000-4000-8000-000000000216").catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("concurrent explicit closes tear down the runtime once", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-concurrent-close-"));
  const closeStarted = deferred<void>();
  const closeAllowed = deferred<void>();
  let closeCount = 0;
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const recordClose = () => {
        closeCount += 1;
      };
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          recordClose();
          closeStarted.resolve();
          await closeAllowed.promise;
        }
      })(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });

  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const firstClose = manager.closeAgent(agent.id);
    await closeStarted.promise;
    const secondClose = manager.closeAgent(agent.id);

    closeAllowed.resolve();
    await Promise.all([firstClose, secondClose]);

    expect(closeCount).toBe(1);
  } finally {
    closeAllowed.resolve();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("close drains provider tool cleanup before retiring the runtime", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-close-cleanup-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  class CleanupSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "cleanup-turn";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      for (const callId of ["first-tool", "second-tool"]) {
        this.pushEvent({
          type: "timeline",
          provider: this.provider,
          turnId,
          item: {
            type: "tool_call",
            callId,
            name: "Bash",
            detail: { type: "shell", command: "sleep 10" },
            status: "running",
            error: null,
          },
        });
      }
      return { turnId };
    }
    override async close(): Promise<void> {
      for (const callId of ["first-tool", "second-tool"]) {
        this.pushEvent({
          type: "timeline",
          provider: this.provider,
          turnId: "cleanup-turn",
          item: {
            type: "tool_call",
            callId,
            name: "Bash",
            detail: { type: "shell", command: "sleep 10" },
            status: "canceled",
            error: null,
          },
        });
      }
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new CleanupSession(config);
    }
  })();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const run = drainAsyncGenerator(manager.streamAgent(agent.id, "run both tools"));
  try {
    await manager.waitForAgentRunStart(agent.id);
    await manager.flush();
    await manager.closeAgent(agent.id);
    await run;
    await manager.flush();
    // Closing keeps the agent's history, so the cancellations close emitted are read back from it.
    expect(
      (await manager.getTimeline(agent.id))
        .filter((item) => item.type === "tool_call")
        .map((item) => ({ callId: item.callId, status: item.status })),
    ).toEqual([
      { callId: "first-tool", status: "canceled" },
      { callId: "second-tool", status: "canceled" },
    ]);
    expect((await storage.get(agent.id))?.lastStatus).toBe("closed");
  } finally {
    await manager.closeAgent(agent.id).catch(() => undefined);
    await run;
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("provider close failure retains the runtime for cleanup instead of allowing another writer", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-close-failure-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          throw new Error("provider cleanup failed");
        }
      })(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });

  try {
    const created = await manager.createAgent(
      { provider: "codex", cwd: workdir },
      "00000000-0000-4000-8000-000000000217",
      { workspaceId: undefined },
    );
    await expect(manager.closeAgent(created.id)).rejects.toThrow("provider cleanup failed");
    expect(manager.getAgent(created.id)?.session).toBe(created.session);
    const stored = await storage.get(created.id);
    expect(stored).toMatchObject({ lastStatus: "idle" });
    expect(stored?.archivedAt).toBeFalsy();

    await expect(
      ensureAgentLoaded(created.id, { agentManager: manager, agentStorage: storage, logger }),
    ).resolves.toMatchObject({ id: created.id, lifecycle: "idle" });
  } finally {
    await manager.closeAgent("00000000-0000-4000-8000-000000000217").catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("history import keeps provider user_message items when no canonical user history exists", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-keep-user-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class HistoryWithUserMessagesSession extends TestAgentSession {
    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "user_message", text: "hello from user", messageId: "msg_history_1" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "hi there" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "user_message", text: "second question", messageId: "msg_history_2" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "second answer" },
      };
    }
  }

  class HistoryUserMessageClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HistoryWithUserMessagesSession(config);
    }

    async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new HistoryWithUserMessagesSession({
        provider: "codex",
        cwd: config?.cwd ?? tmpdir(),
      });
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new HistoryUserMessageClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000203",
  });

  const snapshot = await resumeWithProviderHistory(manager, workdir);

  const timeline = await manager.getTimeline(snapshot.id);
  const userMessages = timeline.filter((item) => item.type === "user_message");
  const assistantMessages = timeline.filter((item) => item.type === "assistant_message");
  expect(userMessages).toHaveLength(2);
  expect(assistantMessages).toHaveLength(2);
});

test("history import preserves provider replay timestamps and marks missing ones untrusted", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-timestamps-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  class TimestampedHistorySession extends TestAgentSession {
    async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: this.provider,
        timestamp: "2026-05-01T10:00:00.000Z",
        item: { type: "user_message", text: "hello", messageId: "msg_history_1" },
      };
      yield {
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "no original timestamp" },
      };
    }
  }

  class TimestampedHistoryClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;

    async isAvailable(): Promise<boolean> {
      return true;
    }

    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new TimestampedHistorySession(config);
    }

    async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return new TimestampedHistorySession({ provider: "codex", cwd: config?.cwd ?? tmpdir() });
    }
  }

  const manager = new AgentManager({
    clients: {
      codex: new TimestampedHistoryClient(),
    },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000204",
  });

  const snapshot = await resumeWithProviderHistory(manager, workdir);
  const timeline = (await manager.fetchTimeline(snapshot.id, { direction: "tail", limit: 0 })).rows;

  expect(timeline).toHaveLength(2);
  expect(timeline[0]).toMatchObject({
    timestamp: "2026-05-01T10:00:00.000Z",
    item: { type: "user_message", text: "hello", messageId: "msg_history_1" },
  });
  expect(timeline[1]?.timestamp).toEqual(expect.any(String));
});

test("provider user_message is recorded from the live stream", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-no-prior-record-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  // Session whose live turn yields a user_message without prior canonical recording
  class UnexpectedUserMessageSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "turn-unexpected-1";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      // Provider yields a staged user_message without client identity (e.g., system continuation).
      this.pushEvent({
        type: "timeline",
        provider: this.provider,
        item: { type: "user_message", text: "continuation prompt" },
        turnId,
      });
      this.pushEvent({
        type: "timeline",
        provider: this.provider,
        item: { type: "assistant_message", text: "continuation reply" },
        turnId,
      });
      this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      return { turnId };
    }
  }

  class UnexpectedUserMsgClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    async isAvailable(): Promise<boolean> {
      return true;
    }
    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new UnexpectedUserMessageSession(config);
    }
    async resumeSession(): Promise<AgentSession> {
      throw new Error("unused");
    }
  }

  const manager = new AgentManager({
    clients: { codex: new UnexpectedUserMsgClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000401",
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  await manager.runAgent(snapshot.id, "do something");

  const timeline = await manager.getTimeline(snapshot.id);
  const userMessages = timeline.filter((item) => item.type === "user_message");

  // Provider's user_message should be recorded (no canonical to dedup against)
  expect(userMessages).toHaveLength(1);
  expect(userMessages[0].text).toBe("continuation prompt");
});

test("canonical submitted prompt keeps wire identity while rewind resolves provider identity", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-submitted-prompt-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const allowProviderEcho = deferred<void>();

  class SubmittedUserMessageSession extends TestAgentSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsRewindFiles: true,
    };
    readonly rewindMessageIds: string[] = [];
    interruptCount = 0;

    override async startTurn(
      prompt: AgentPromptInput,
      options?: AgentRunOptions,
    ): Promise<{ turnId: string }> {
      const turnId = "turn-submitted-user-message";
      const text = typeof prompt === "string" ? prompt : "";
      setTimeout(async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "timeline",
          provider: this.provider,
          turnId,
          item: { type: "assistant_message", text: "output before provider echo" },
        });
        await allowProviderEcho.promise;
        this.pushEvent({
          type: "timeline",
          provider: this.provider,
          turnId,
          item: {
            type: "user_message",
            text,
            messageId: "provider-message-1",
            clientMessageId: options?.clientMessageId,
          },
        });
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      this.interruptCount += 1;
      this.pushEvent({
        type: "turn_canceled",
        provider: this.provider,
        turnId: "turn-submitted-user-message",
      });
    }

    override async revertFiles({ messageId }: { messageId: string }): Promise<void> {
      this.rewindMessageIds.push(messageId);
    }
  }

  class SubmittedUserMessageClient extends TestAgentClient {
    session: SubmittedUserMessageSession | null = null;

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.session = new SubmittedUserMessageSession(config);
      return this.session;
    }
  }

  const client = new SubmittedUserMessageClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000402",
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { replayState: false });
  const streamEvents = () =>
    events.flatMap((event) => {
      if (event.type !== "agent_stream") return [];
      if (event.event.type !== "timeline") return [{ type: event.event.type }];
      const item = event.event.item;
      return [
        {
          type: item.type,
          seq: event.seq,
          ...(item.type === "user_message"
            ? {
                text: item.text,
                clientMessageId: item.clientMessageId,
                messageId: item.messageId,
              }
            : {}),
        },
      ];
    });

  try {
    const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });

    const run = manager.runAgent(snapshot.id, "hello from composer", {
      clientMessageId: "msg-client-1",
    });
    await manager.waitForAgentRunStart(snapshot.id);

    await expect(manager.rewind(snapshot.id, "msg-client-1", "files")).rejects.toThrow(
      "Cannot rewind before the provider acknowledges the submitted prompt",
    );
    expect(client.session?.interruptCount).toBe(0);

    allowProviderEcho.resolve();
    expect(await run).toMatchObject({ canceled: false });

    expect(streamEvents()).toEqual([
      {
        type: "user_message",
        seq: 1,
        text: "hello from composer",
        clientMessageId: "msg-client-1",
        messageId: "msg-client-1",
      },
      { type: "turn_started" },
      { type: "assistant_message", seq: 2 },
      { type: "turn_completed" },
    ]);

    const timeline = (await manager.fetchTimeline(snapshot.id, { direction: "tail", limit: 20 }))
      .rows;
    expect(timeline).toMatchObject([
      {
        seq: 1,
        timestamp: expect.any(String),
        providerMessageId: "provider-message-1",
        turnId: "turn-submitted-user-message",
        item: {
          type: "user_message",
          text: "hello from composer",
          messageId: "msg-client-1",
          clientMessageId: "msg-client-1",
        },
      },
      {
        seq: 2,
        timestamp: expect.any(String),
        turnId: "turn-submitted-user-message",
        item: { type: "assistant_message", text: "output before provider echo" },
      },
    ]);

    await manager.rewind(snapshot.id, "msg-client-1", "files");
    await manager.rewind(snapshot.id, "provider-native-message", "files");
    expect(client.session?.rewindMessageIds).toEqual([
      "provider-message-1",
      "provider-native-message",
    ]);
  } finally {
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("authoritative timeline records a daemon-handled submitted prompt before its output", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-daemon-handled-prompt-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const commandCompleted = deferred<void>();

  class DaemonHandledPromptSession extends TestAgentSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsRewindConversation: true,
    };

    override tryHandleOutOfBand(prompt: AgentPromptInput) {
      if (prompt !== "/handled") return null;
      return {
        run: async ({ emit }: { emit: (event: AgentStreamEvent) => void }) => {
          emit({
            type: "timeline",
            provider: this.provider,
            item: { type: "assistant_message", text: "Handled by the daemon" },
          });
          commandCompleted.resolve();
        },
      };
    }
  }

  class DaemonHandledPromptClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new DaemonHandledPromptSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new DaemonHandledPromptClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000403",
  });

  try {
    const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const events: AgentManagerEvent[] = [];
    manager.subscribe((event) => events.push(event), {
      agentId: snapshot.id,
      replayState: false,
    });

    await startAgentRun(manager, snapshot.id, "/handled", logger, {
      runOptions: { clientMessageId: "msg-client-daemon-handled" },
    });
    await commandCompleted.promise;
<<<<<<< HEAD
=======
    // The command's output publishes once the timeline commits it.
>>>>>>> refs/remotes/upstream/tags/v0.22.4
    await manager.flush();

    expect(
      events.flatMap((event) =>
        event.type === "agent_stream" && event.event.type === "timeline" ? [event.event.item] : [],
      ),
    ).toEqual([
      {
        type: "user_message",
        text: "/handled",
        clientMessageId: "msg-client-daemon-handled",
      },
      { type: "assistant_message", text: "Handled by the daemon" },
    ]);

    const timeline = (await manager.fetchTimeline(snapshot.id, { direction: "tail", limit: 20 }))
      .rows;
    expect(timeline.map((row) => row.item)).toEqual([
      {
        type: "user_message",
        text: "/handled",
        clientMessageId: "msg-client-daemon-handled",
      },
      { type: "assistant_message", text: "Handled by the daemon" },
    ]);
  } finally {
    await manager.flush().catch(() => undefined);
    await storage.flush().catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("tryRunOutOfBand declines an archived agent so normal dispatch can restore it (#10611)", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archived-out-of-band-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const seenPrompts: AgentPromptInput[] = [];

  class ProbeSession extends TestAgentSession {
    override tryHandleOutOfBand(prompt: AgentPromptInput) {
      seenPrompts.push(prompt);
      return { run: async () => {} };
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new ProbeSession(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  try {
    await manager.archiveAgent(agent.id);
    expect(await manager.tryRunOutOfBand(agent.id, "/handled")).toBe(false);
    expect(seenPrompts).toEqual([]);
  } finally {
    await manager.closeAgent(agent.id).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("tryRunOutOfBand gives providers the command another agent sent, not its envelope", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-agent-out-of-band-"));
  const seenPrompts: AgentPromptInput[] = [];
  const acceptanceOrder: string[] = [];

  class SlashCommandSession extends TestAgentSession {
    override tryHandleOutOfBand(prompt: AgentPromptInput) {
      seenPrompts.push(prompt);
      return prompt === "/handled"
        ? {
            run: async () => {
              acceptanceOrder.push("run");
            },
          }
        : null;
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new SlashCommandSession(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  try {
    const fromAgent = prepareAgentMessage("/handled", { kind: "agent-message", agentId: "sender" });
    expect(
      await manager.tryRunOutOfBand(agent.id, fromAgent.prompt, undefined, () => {
        acceptanceOrder.push("accepted");
      }),
    ).toBe(true);
    await vi.waitFor(() => expect(acceptanceOrder).toEqual(["accepted", "run"]));
    expect(seenPrompts).toEqual(["/handled"]);

    // A human who pastes an envelope gets it quoted, and it stays a plain prompt.
    const pasted = prepareAgentMessage(String(fromAgent.prompt));
    expect(
      await manager.tryRunOutOfBand(agent.id, pasted.prompt, undefined, () => {
        acceptanceOrder.push("unexpected");
      }),
    ).toBe(false);
    expect(acceptanceOrder).toEqual(["accepted", "run"]);
    expect(seenPrompts.at(-1)).toBe(pasted.prompt);
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("replaceAgentRun succeeds when foreground turn terminal event is never delivered", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-stale-fg-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const allowSecondRunToEnd = deferred<void>();

  // Session where the first foreground turn never emits a terminal event
  // (simulates the claude-agent pendingInterruptAbort suppression bug),
  // and interrupt() does not produce events either.
  class StaleForegroundSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      this.interrupted = false;
      const turnId = `turn-${++this.turnIdCounter}`;
      const turnNum = this.turnIdCounter;

      setTimeout(async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        if (turnNum === 1) {
          // First turn: emit turn_started but NEVER emit a terminal event.
          // This simulates the provider suppressing the result.
        } else {
          // Subsequent turns: complete normally
          await allowSecondRunToEnd.promise;
          this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
        }
      }, 0);
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      this.interrupted = true;
      // No events produced — the terminal event was suppressed
    }
  }

  class StaleForegroundClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new StaleForegroundSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new StaleForegroundClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000500",
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  // Start first foreground run — it will hang (no terminal event)
  const firstRun = manager.streamAgent(snapshot.id, "hanging prompt");
  const firstRunDrain = (async () => {
    for await (const _event of firstRun) {
      // Draining — will hang until force-cleaned
    }
  })();

  await manager.waitForAgentRunStart(snapshot.id);

  const beforeReplace = manager.getAgent(snapshot.id);
  expect(beforeReplace?.lifecycle).toBe("running");
  expect(beforeReplace?.activeForegroundTurnId).toBe("turn-1");

  // Replace the hung run. cancelAgentRun will time out after 2s because
  // no terminal event arrives. After the fix, it should force-clear the
  // stale foreground state so streamAgent can proceed.
  const secondRun = await manager.replaceAgentRun(snapshot.id, "replacement prompt");
  const collectedEvents: AgentStreamEvent[] = [];
  const secondRunDrain = (async () => {
    for await (const event of secondRun) {
      collectedEvents.push(event);
    }
  })();

  await manager.waitForAgentRunStart(snapshot.id);
  allowSecondRunToEnd.resolve();

  await secondRunDrain;
  await firstRunDrain;

  expect(collectedEvents.some((e) => e.type === "turn_completed")).toBe(true);
  expect(manager.getAgent(snapshot.id)?.lifecycle).toBe("idle");
  expect(manager.getAgent(snapshot.id)?.activeForegroundTurnId).toBeNull();
}, 10_000);

class RecordingPersistedAgentsClient implements AgentClient {
  readonly capabilities = TEST_CAPABILITIES;
  calls = 0;

  constructor(public readonly provider: AgentProvider) {}

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async createSession(): Promise<AgentSession> {
    throw new Error(`unexpected createSession for ${this.provider}`);
  }

  async resumeSession(): Promise<AgentSession> {
    throw new Error(`unexpected resumeSession for ${this.provider}`);
  }

  async fetchCatalog() {
    return { models: [], modes: [] };
  }

  async listImportableSessions() {
    this.calls += 1;
    return [
      {
        providerHandleId: `${this.provider}-session`,
        cwd: "/tmp/recent",
        title: null,
        lastActivityAt: new Date("2026-01-01T00:00:00Z"),
        firstPromptPreview: null,
        lastPromptPreview: null,
      },
    ];
  }
}

test.each([
  [
    "disabled",
    "claude",
    "codex",
    {
      claude: { enabled: true, derivedFromProviderId: null },
      codex: { enabled: false, derivedFromProviderId: null },
    },
  ],
])(
  "listImportableSessions skips %s providers in fan-out",
  async (_reason, includedProvider, skippedProvider, providerDefinitions) => {
    const includedClient = new RecordingPersistedAgentsClient(includedProvider);
    const skippedClient = new RecordingPersistedAgentsClient(skippedProvider);
    const manager = new AgentManager({
      clients: { [includedProvider]: includedClient, [skippedProvider]: skippedClient },
      providerDefinitions,
      logger,
    });

    const result = await manager.listImportableSessions();

    expect(includedClient.calls).toBe(1);
    expect(skippedClient.calls).toBe(0);
    expect(result.sessions.map((d) => d.provider)).toEqual([includedProvider]);
  },
);

test("listImportableSessions includes derived providers that list persisted agents", async () => {
  const claudeClient = new RecordingPersistedAgentsClient("claude");
  const ompClient = new RecordingPersistedAgentsClient("omp");
  const manager = new AgentManager({
    clients: { claude: claudeClient, omp: ompClient },
    providerDefinitions: {
      claude: { enabled: true, derivedFromProviderId: null },
      omp: { enabled: true, derivedFromProviderId: "pi" },
    },
    logger,
  });

  const result = await manager.listImportableSessions();

  expect(claudeClient.calls).toBe(1);
  expect(ompClient.calls).toBe(1);
  expect(result.sessions.map((d) => d.provider).sort()).toEqual(["claude", "omp"]);
});

test("listImportableSessions narrows to the providerFilter when supplied", async () => {
  const claudeClient = new RecordingPersistedAgentsClient("claude");
  const codexClient = new RecordingPersistedAgentsClient("codex");
  const manager = new AgentManager({
    clients: { claude: claudeClient, codex: codexClient },
    providerDefinitions: {
      claude: { enabled: true, derivedFromProviderId: null },
      codex: { enabled: true, derivedFromProviderId: null },
    },
    logger,
  });

  const result = await manager.listImportableSessions({
    providerFilter: new Set(["claude"]),
  });

  expect(claudeClient.calls).toBe(1);
  expect(codexClient.calls).toBe(0);
  expect(result.sessions.map((d) => d.provider)).toEqual(["claude"]);
});

test("listImportableSessions skips providers that lack supportsSessionListing even when row listing is defined", async () => {
  const listableClient = new RecordingPersistedAgentsClient("claude");
  const nonListableClient = new RecordingPersistedAgentsClient("acp");
  // Override capabilities to remove session listing support
  Object.defineProperty(nonListableClient, "capabilities", {
    value: {
      ...TEST_CAPABILITIES,
      supportsSessionListing: false,
    },
  });

  const manager = new AgentManager({
    clients: { claude: listableClient, acp: nonListableClient },
    providerDefinitions: {
      claude: { enabled: true, derivedFromProviderId: null },
      acp: { enabled: true, derivedFromProviderId: null },
    },
    logger,
  });

  const result = await manager.listImportableSessions();

  expect(listableClient.calls).toBe(1);
  expect(nonListableClient.calls).toBe(0);
  expect(result.sessions.map((d) => d.provider)).toEqual(["claude"]);
});

test("listImportableSessions skips missing default CLIs without skipping disk-backed history", async () => {
  const emptyPath = join(process.cwd(), `missing-provider-path-${randomUUID()}`);
  vi.stubEnv("PATH", emptyPath);
  vi.stubEnv("LOCALAPPDATA", emptyPath);
  vi.stubEnv("XDG_STATE_HOME", emptyPath);
  vi.stubEnv("PASEO_OPENCODE_SERVER_URL", undefined);
  const historyClient = new RecordingPersistedAgentsClient("claude");
  historyClient.isAvailable = async () => false;
  const opencode = new OpenCodeRuntimeClient(logger);
  try {
    const manager = new AgentManager({
      clients: {
        claude: historyClient,
        codex: new CodexAppServerAgentClient(logger),
        copilot: new CopilotACPAgentClient({ logger }),
        opencode,
      },
      logger,
    });

    const result = await manager.listImportableSessions();
    expect(
      result.sessions.map(({ provider, providerHandleId }) => [provider, providerHandleId]),
    ).toEqual([["claude", "claude-session"]]);
    expect(result.providerErrors).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
    await opencode.shutdown();
  }
});

test.skipIf(process.platform === "win32").each([
  { failure: "missing interpreters", mode: 0o755 },
  { failure: "missing execute permission", mode: 0o644 },
])("listImportableSessions reports installed default CLIs with $failure", async ({ mode }) => {
  const directory = mkdtempSync(join(tmpdir(), "broken-provider-launchers-"));
  const interpreter = join(directory, "missing-interpreter");
  vi.stubEnv("PATH", directory);
  vi.stubEnv("XDG_STATE_HOME", directory);
  vi.stubEnv("PASEO_OPENCODE_SERVER_URL", undefined);
  const opencode = new OpenCodeRuntimeClient(logger);
  try {
    for (const command of ["codex", "copilot", "opencode"]) {
      writeFileSync(join(directory, command), `#!${interpreter}\n`, { mode });
    }
    const manager = new AgentManager({
      clients: {
        codex: new CodexAppServerAgentClient(logger),
        copilot: new CopilotACPAgentClient({ logger }),
        opencode,
      },
      logger,
    });

    const result = await manager.listImportableSessions();
    expect(result.sessions).toEqual([]);
    expect(result.providerErrors.map(({ provider }) => provider).sort()).toEqual([
      "codex",
      "copilot",
      "opencode",
    ]);
  } finally {
    vi.unstubAllEnvs();
    await opencode.shutdown();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("listImportableSessions reports missing explicitly configured launchers", async () => {
  const missingDirectory = join(tmpdir(), `missing-provider-launchers-${randomUUID()}`);
  const codexCommand = join(missingDirectory, "codex-launcher");
  const copilotCommand = join(missingDirectory, "copilot-launcher");
  const manager = new AgentManager({
    clients: {
      codex: new CodexAppServerAgentClient(logger, {
        command: { mode: "replace", argv: [codexCommand] },
      }),
      copilot: new CopilotACPAgentClient({
        logger,
        runtimeSettings: { command: { mode: "replace", argv: [copilotCommand] } },
      }),
    },
    logger,
  });

  expect(await manager.listImportableSessions()).toEqual({
    sessions: [],
    providerErrors: [
      { provider: "codex", message: `Codex command '${codexCommand}' not found` },
      { provider: "copilot", message: `copilot command '${copilotCommand}' not found` },
    ],
  });
});

test("listImportableSessions returns healthy rows alongside thrown and timed-out provider errors", async () => {
  vi.useFakeTimers();
  try {
    const healthyClient = new RecordingPersistedAgentsClient("claude");
    const failingClient = new RecordingPersistedAgentsClient("codex");
    failingClient.listImportableSessions = async () => {
      throw new Error("codex listing failed");
    };
    const hangingClient = new RecordingPersistedAgentsClient("pi");
    hangingClient.listImportableSessions = async () => await new Promise(() => undefined);
    const manager = new AgentManager({
      clients: { claude: healthyClient, codex: failingClient, pi: hangingClient },
      providerDefinitions: {
        claude: { enabled: true, derivedFromProviderId: null },
        codex: { enabled: true, derivedFromProviderId: null },
        pi: { enabled: true, derivedFromProviderId: null },
      },
      logger,
    });

    const resultPromise = manager.listImportableSessions();
    await vi.advanceTimersByTimeAsync(90_000);

    await expect(resultPromise).resolves.toEqual({
      sessions: [
        {
          provider: "claude",
          providerHandleId: "claude-session",
          cwd: "/tmp/recent",
          title: null,
          lastActivityAt: new Date("2026-01-01T00:00:00Z"),
          firstPromptPreview: null,
          lastPromptPreview: null,
        },
      ],
      providerErrors: [
        { provider: "codex", message: "codex listing failed" },
        {
          provider: "pi",
          message: "Timed out listing importable sessions for provider 'pi' after 90000ms",
        },
      ],
    });
  } finally {
    vi.useRealTimers();
  }
});

test("listImportableSessions searches every provider result before global ranking", async () => {
  const client = new RecordingPersistedAgentsClient("claude");
  client.listImportableSessions = async () => [
    ...Array.from({ length: 25 }, (_, index) => ({
      providerHandleId: `non-match-${index}`,
      cwd: "/tmp/other",
      title: "Other work",
      firstPromptPreview: null,
      lastPromptPreview: null,
      lastActivityAt: new Date(`2026-04-${String(index + 2).padStart(2, "0")}T00:00:00.000Z`),
    })),
    {
      providerHandleId: "title-match",
      cwd: "/tmp/archive",
      title: "Invoice cleanup",
      firstPromptPreview: null,
      lastPromptPreview: null,
      lastActivityAt: new Date("2026-04-01T04:00:00.000Z"),
    },
    {
      providerHandleId: "first-prompt-match",
      cwd: "/tmp/archive",
      title: "Unrelated",
      firstPromptPreview: "Investigate invoice totals",
      lastPromptPreview: null,
      lastActivityAt: new Date("2026-04-01T03:00:00.000Z"),
    },
    {
      providerHandleId: "last-prompt-match",
      cwd: "/tmp/archive",
      title: "Unrelated",
      firstPromptPreview: null,
      lastPromptPreview: "Finish invoice export",
      lastActivityAt: new Date("2026-04-01T02:00:00.000Z"),
    },
    {
      providerHandleId: "cwd-match",
      cwd: "/tmp/invoice-service",
      title: "Unrelated",
      firstPromptPreview: null,
      lastPromptPreview: null,
      lastActivityAt: new Date("2026-04-01T01:00:00.000Z"),
    },
  ];
  const manager = new AgentManager({
    clients: { claude: client },
    providerDefinitions: {
      claude: { enabled: true, derivedFromProviderId: null },
    },
    logger,
  });

  const result = await manager.listImportableSessions({
    query: "INVOICE",
    limit: 10,
    scanLimit: 500,
  });

  expect(result.sessions.map((session) => session.providerHandleId)).toEqual([
    "title-match",
    "first-prompt-match",
    "last-prompt-match",
    "cwd-match",
  ]);
});

test("system-injected prompts appear as trigger tools in the live timeline", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-envelope-live-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  const codex = fakeCodexEmitting({
    turnItems: [
      {
        type: "user_message",
        text: formatSystemNotificationPrompt("child finished"),
      },
      { type: "user_message", text: "plain user message" },
    ],
  });

  const manager = new AgentManager({
    clients: { codex },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-0000000005a1",
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  await manager.runAgent(snapshot.id, "do something");

  const timeline = await manager.getTimeline(snapshot.id);
  expect(timeline).toContainEqual(
    expect.objectContaining({ type: "tool_call", name: "heartbeat", status: "completed" }),
  );
  const userMessages = timeline.filter((item) => item.type === "user_message");

  expect(userMessages).toHaveLength(1);
  expect(userMessages[0].text).toBe("plain user message");
});

test("system-injected prompts appear as trigger tools during history replay", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-envelope-history-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);

  const codex = fakeCodexEmitting({
    historyItems: [
      {
        type: "user_message",
        text: formatSystemNotificationPrompt("schedule fired"),
        messageId: "msg_history_envelope",
      },
      {
        type: "user_message",
        text: "real user message",
        messageId: "msg_history_real",
      },
      { type: "assistant_message", text: "reply" },
    ],
  });

  const manager = new AgentManager({
    clients: { codex },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-0000000005a2",
  });

  const snapshot = await resumeWithProviderHistory(manager, workdir);

  const timeline = await manager.getTimeline(snapshot.id);
  expect(timeline).toContainEqual(
    expect.objectContaining({ type: "tool_call", name: "heartbeat", status: "completed" }),
  );
  const userMessages = timeline.filter((item) => item.type === "user_message");

  expect(userMessages).toHaveLength(1);
  expect(userMessages[0].text).toBe("real user message");
});

function completedTurns(events: AgentManagerEvent[]) {
  return events.flatMap((event) =>
    event.type === "agent_stream" && event.event.type === "turn_completed" ? [event.event] : [],
  );
}

test("a completed turn's metrics go out with the turn and stay on its footer row", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-turn-metrics-"));
  const metrics: AgentMetric[] = [
    { label: "Model", value: "GPT-5.4" },
    { label: "Cache", value: "82%", tone: "ok" },
  ];
  const manager = new AgentManager({
    clients: {
      codex: fakeCodexEmitting({
        turnItems: [
          { type: "assistant_message", text: "Working" },
          {
            type: "tool_call",
            callId: "call-1",
            name: "shell",
            status: "completed",
            error: null,
            detail: { type: "unknown", input: null, output: null },
          },
          { type: "assistant_message", text: "Done" },
        ],
        turnMetrics: metrics,
      }),
    },
    timeline: new AgentTimeline(new DeferredTimelineBackend()),
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });

  await manager.runAgent(agent.id, { text: "go" });
  await manager.flush();

  expect(completedTurns(events)).toEqual([
    { type: "turn_completed", provider: "codex", turnId: "turn-fake-codex", metrics },
  ]);
  const stamped = { item: { type: "assistant_message", text: "Done" }, turnMetrics: metrics };
  expect((await manager.fetchTimeline(agent.id)).rows.filter((row) => row.turnMetrics)).toEqual([
    expect.objectContaining(stamped),
  ]);
  expect((await manager.getTimelineRows(agent.id)).filter((row) => row.turnMetrics)).toEqual([
    expect.objectContaining(stamped),
  ]);
  await manager.closeAgent(agent.id);
});

test.each<{
  name: string;
  model?: string;
  turnMetrics?: AgentMetric[];
  expected: AgentMetric[] | undefined;
}>([
  {
    name: "leads with the agent's model when the provider names none",
    model: "gpt-5.4",
    turnMetrics: [{ label: "Elapsed", value: "1.2s" }],
    expected: [
      { label: "Model", value: "gpt-5.4" },
      { label: "Elapsed", value: "1.2s" },
    ],
  },
  {
    name: "shows the agent's model for a provider that reports no metrics",
    model: "gpt-5.4",
    expected: [{ label: "Model", value: "gpt-5.4" }],
  },
  {
    name: "keeps the provider's own model row",
    model: "gpt-5.4",
    turnMetrics: [{ label: "MODEL", value: "GPT-5.4 (fast)" }],
    expected: [{ label: "MODEL", value: "GPT-5.4 (fast)" }],
  },
  {
    name: "sends no metrics when neither the provider nor the agent names a model",
    expected: undefined,
  },
])("a live turn $name", async ({ model, turnMetrics, expected }) => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-turn-model-"));
  const manager = new AgentManager({
    clients: {
      codex: fakeCodexEmitting({
        turnItems: [{ type: "assistant_message", text: "Done" }],
        turnMetrics,
      }),
    },
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir, model }, undefined, {
    workspaceId: undefined,
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });

  await manager.runAgent(agent.id, { text: "go" });

  expect(completedTurns(events).map((event) => event.metrics)).toEqual([expected]);
  expect((await manager.fetchTimeline(agent.id)).rows.at(-1)?.turnMetrics).toEqual(expected);
  await manager.closeAgent(agent.id);
});

test.each(["first load", "reconcile"])(
  "turn metrics in provider history return to their footer rows on %s",
  async (path) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-metrics-"));
    const first: AgentMetric[] = [{ label: "Model", value: "GPT-5.4" }];
    const second: AgentMetric[] = [{ label: "Elapsed", value: "4.0s" }];
    const tool: AgentTimelineItem = {
      type: "tool_call",
      callId: "call-1",
      name: "shell",
      status: "completed",
      error: null,
      detail: { type: "unknown", input: null, output: null },
    };
    const history: AgentStreamEvent[] = [
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", messageId: "p1", text: "one" },
      },
      { type: "timeline", provider: "codex", item: { type: "assistant_message", text: "A1" } },
      { type: "turn_completed", provider: "codex", turnId: "old-1", metrics: first },
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", messageId: "p2", text: "two" },
      },
      { type: "timeline", provider: "codex", item: tool },
      { type: "turn_completed", provider: "codex", turnId: "old-2", metrics: second },
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", messageId: "p3", text: "three" },
      },
      { type: "timeline", provider: "codex", item: { type: "assistant_message", text: "A3" } },
      { type: "turn_completed", provider: "codex", turnId: "old-3" },
    ];
    const manager = new AgentManager({
      clients: { codex: fakeCodexEmitting({ history }) },
      logger,
    });
    // The agent's model is known, but a replayed turn may have run on another one.
    const agent =
      path === "first load"
        ? await manager.resumeAgentFromPersistence(
            { provider: "codex", sessionId: "history-metrics", metadata: { cwd: workdir } },
            { cwd: workdir, model: "gpt-5.4" },
          )
        : await manager.createAgent(
            { provider: "codex", cwd: workdir, model: "gpt-5.4" },
            undefined,
            { workspaceId: undefined },
          );

    const events: AgentManagerEvent[] = [];
    manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });

    if (path === "reconcile") {
      await manager.reconcileProviderHistory(agent.id);
      const streamedMetrics = events.flatMap((event) =>
        event.type === "agent_stream" && event.event.type === "timeline"
          ? [event.event.turnMetrics ?? null]
          : [],
      );
      expect(streamedMetrics).toEqual([null, first, null, second, null, null]);
    }

    expect(
      (await manager.fetchTimeline(agent.id)).rows.map((row) => row.turnMetrics ?? null),
    ).toEqual([null, first, null, second, null, null]);
    await manager.closeAgent(agent.id);
  },
);

test.each(["first load", "reconcile"])(
  "session metrics in provider history show the provider's latest totals on %s",
  async (path) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-session-metrics-"));
    const latest: AgentMetric[] = [{ label: "Cost", value: "$0.42" }];
    const history: AgentStreamEvent[] = [
      {
        type: "session_metrics_updated",
        provider: "codex",
        metrics: [{ label: "Cost", value: "$0.10" }],
      },
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", messageId: "p1", text: "one" },
      },
      { type: "session_metrics_updated", provider: "codex", metrics: latest },
    ];
    const manager = new AgentManager({
      clients: { codex: fakeCodexEmitting({ history }) },
      logger,
    });
    const events: AgentManagerEvent[] = [];
    const agent =
      path === "first load"
        ? await manager.resumeAgentFromPersistence(
            { provider: "codex", sessionId: "session-metrics", metadata: { cwd: workdir } },
            { cwd: workdir },
          )
        : await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
            workspaceId: undefined,
          });
    manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });

    if (path === "reconcile") {
      await manager.reconcileProviderHistory(agent.id);
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "agent_state",
          agent: expect.objectContaining({ sessionMetrics: latest }),
        }),
      );
    }

    expect(manager.getAgent(agent.id)?.sessionMetrics).toEqual(latest);
    await manager.closeAgent(agent.id);
  },
);

test("session metrics reach the agent snapshot, stay off the stream, and survive a restart", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-session-metrics-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new SessionRecordingAgentClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });
  const metrics: AgentMetric[] = [
    { label: "Cost", value: "$1.23" },
    { label: "Cache", value: "82%", tone: "ok" },
  ];

  client.sessions[0].pushEvent({ type: "session_metrics_updated", provider: "codex", metrics });
  await manager.flush();

  expect(toAgentPayload(manager.getAgent(agent.id)!).sessionMetrics).toEqual(metrics);
  expect(events.filter((event) => event.type === "agent_stream")).toEqual([]);
  expect(events).toContainEqual(
    expect.objectContaining({
      type: "agent_state",
      agent: expect.objectContaining({ sessionMetrics: metrics }),
    }),
  );

  await manager.reloadAgentSession(agent.id);
  expect(manager.getAgent(agent.id)?.sessionMetrics).toEqual(metrics);

  await manager.closeAgent(agent.id);
  await manager.flush();
  const restarted = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const record = await storage.get(agent.id);
  expect(record?.sessionMetrics).toEqual(metrics);
  const resumed = await restarted.resumeAgentFromPersistence(
    record!.persistence!,
    { cwd: workdir },
    agent.id,
  );
  expect(toAgentPayload(resumed).sessionMetrics).toEqual(metrics);
  await restarted.closeAgent(agent.id);
});

test("commandMayHaveChangedExternalState matches remote-state commands", () => {
  // GitHub PR operations (remote, no local file changes)
  expect(commandMayHaveChangedExternalState("gh pr merge 123")).toBe(true);
  expect(commandMayHaveChangedExternalState("gh pr close 123")).toBe(true);
  expect(commandMayHaveChangedExternalState("gh pr create")).toBe(true);
  expect(commandMayHaveChangedExternalState("gh pr edit 123")).toBe(true);
  expect(commandMayHaveChangedExternalState('gh pr comment 123 -b "lgtm"')).toBe(true);
  expect(commandMayHaveChangedExternalState("gh pr review 123 -a")).toBe(true);
  // GitLab MR operations
  expect(commandMayHaveChangedExternalState("glab mr create --fill")).toBe(true);
  expect(commandMayHaveChangedExternalState("glab mr update 42 --title foo")).toBe(true);
  expect(commandMayHaveChangedExternalState("glab mr note 42 -m lgtm")).toBe(true);
  expect(commandMayHaveChangedExternalState("glab mr approve 42")).toBe(true);
  expect(commandMayHaveChangedExternalState("glab mr merge 42")).toBe(true);
  expect(commandMayHaveChangedExternalState("glab mr close 42")).toBe(true);
  // Gitea / Forgejo PR operations
  expect(commandMayHaveChangedExternalState("tea pr create")).toBe(true);
  expect(commandMayHaveChangedExternalState("tea pr merge 7")).toBe(true);
  expect(commandMayHaveChangedExternalState("fj pr create")).toBe(true);
  expect(commandMayHaveChangedExternalState("fj pr close 7")).toBe(true);
  // Git remote operations (local refs unchanged)
  expect(commandMayHaveChangedExternalState("git push origin main")).toBe(true);
  expect(commandMayHaveChangedExternalState("git fetch origin")).toBe(true);
});

test("commandMayHaveChangedExternalState ignores local or read-only commands", () => {
  // Local git mutations — already caught by file watchers on .git/HEAD
  expect(commandMayHaveChangedExternalState("git commit -m 'hello'")).toBe(false);
  expect(commandMayHaveChangedExternalState("git checkout main")).toBe(false);
  expect(commandMayHaveChangedExternalState("git merge feature")).toBe(false);
  expect(commandMayHaveChangedExternalState("git rebase main")).toBe(false);
  expect(commandMayHaveChangedExternalState("git reset --hard HEAD~1")).toBe(false);
  // git pull includes a merge/rebase that changes local refs → watchers catch it
  expect(commandMayHaveChangedExternalState("git pull origin main")).toBe(false);
  // Read-only forge commands
  expect(commandMayHaveChangedExternalState("gh pr view 123")).toBe(false);
  expect(commandMayHaveChangedExternalState("gh pr list")).toBe(false);
  expect(commandMayHaveChangedExternalState("glab mr view 42")).toBe(false);
  expect(commandMayHaveChangedExternalState("glab mr list")).toBe(false);
  expect(commandMayHaveChangedExternalState("tea pr list")).toBe(false);
  expect(commandMayHaveChangedExternalState("fj pr view 7")).toBe(false);
  expect(commandMayHaveChangedExternalState("gh auth status")).toBe(false);
  expect(commandMayHaveChangedExternalState("gh repo view")).toBe(false);
  // Miscellaneous local commands
  expect(commandMayHaveChangedExternalState("git status")).toBe(false);
  expect(commandMayHaveChangedExternalState("ls -la")).toBe(false);
  expect(commandMayHaveChangedExternalState("cat file.txt")).toBe(false);
  expect(commandMayHaveChangedExternalState("npm install")).toBe(false);
  expect(commandMayHaveChangedExternalState("npm publish")).toBe(false);
});

test("onWorkspaceStateMayHaveChanged is called when a completed shell tool call may have changed external state", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-external-state-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const onWorkspaceStateMayHaveChanged = vi.fn();

  const codex = fakeCodexEmitting({
    turnItems: [
      {
        type: "tool_call",
        callId: "call-1",
        name: "bash",
        status: "completed",
        detail: { type: "shell", command: "gh pr merge 123 --squash" },
        error: null,
      },
    ],
  });

  const manager = new AgentManager({
    clients: { codex },
    registry: storage,
    logger,
    onWorkspaceStateMayHaveChanged,
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  await manager.runAgent(snapshot.id, "merge it");

  expect(onWorkspaceStateMayHaveChanged).toHaveBeenCalledTimes(1);
  expect(onWorkspaceStateMayHaveChanged).toHaveBeenCalledWith({ cwd: workdir });
});

test("onWorkspaceStateMayHaveChanged is not called for non-shell tool calls", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-external-state-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const onWorkspaceStateMayHaveChanged = vi.fn();

  const codex = fakeCodexEmitting({
    turnItems: [
      {
        type: "tool_call",
        callId: "call-1",
        name: "read",
        status: "completed",
        detail: { type: "read", filePath: "/tmp/foo.txt" },
        error: null,
      },
    ],
  });

  const manager = new AgentManager({
    clients: { codex },
    registry: storage,
    logger,
    onWorkspaceStateMayHaveChanged,
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  await manager.runAgent(snapshot.id, "read it");

  expect(onWorkspaceStateMayHaveChanged).not.toHaveBeenCalled();
});

test("onWorkspaceStateMayHaveChanged is not called for running shell tool calls", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-external-state-"));
  const storagePath = join(workdir, "agents");
  const storage = new AgentStorage(storagePath, logger);
  const onWorkspaceStateMayHaveChanged = vi.fn();

  const codex = fakeCodexEmitting({
    turnItems: [
      {
        type: "tool_call",
        callId: "call-1",
        name: "bash",
        status: "running",
        detail: { type: "shell", command: "gh pr merge 123 --squash" },
        error: null,
      },
    ],
  });

  const manager = new AgentManager({
    clients: { codex },
    registry: storage,
    logger,
    onWorkspaceStateMayHaveChanged,
  });

  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  await manager.runAgent(snapshot.id, "merge it");

  expect(onWorkspaceStateMayHaveChanged).not.toHaveBeenCalled();
});

test("concurrent native restores run once before resuming the same agent", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-unarchive-ownership-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const restoreStarted = deferred<void>();
  const restoreAllowed = deferred<void>();
  const operations: string[] = [];
  const client = new (class extends TestAgentClient {
    async unarchiveNativeSession(): Promise<void> {
      operations.push("restore");
      restoreStarted.resolve();
      await restoreAllowed.promise;
    }
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      _launchContext?: AgentLaunchContext,
      options?: AgentResumeSessionOptions,
    ): Promise<AgentSession> {
      operations.push(`resume:${options?.purpose}`);
      return super.resumeSession(handle, config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  let agentId: string | undefined;
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    agentId = created.id;
    await manager.archiveAgent(agentId);
    const first = manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(agentId));
    await restoreStarted.promise;
    const second = manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(agentId));
    const load = ensureAgentLoaded(agentId, {
      agentManager: manager,
      agentStorage: storage,
      logger,
    });
    restoreAllowed.resolve();
    await Promise.all([first, second, load]);
    expect(operations).toEqual(["restore", "resume:interactive"]);
    expect((await storage.get(agentId))?.archivedAt).toBeNull();
    expect(manager.getAgent(agentId)?.persistence?.sessionId).toBe(created.persistence?.sessionId);
  } finally {
    restoreAllowed.resolve();
    if (agentId) await manager.closeAgent(agentId);
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

// Orca R3b (DESIGN-R R-M21, R-M22). A loaded agent reporting running with nothing behind it.
interface InternalAgents {
  agents: Map<
    string,
    { lifecycle: string; activeTurnId: string | null; activeForegroundTurnId: string | null }
  >;
  runs: {
    trackAutonomousRun(id: string, turnId: string | null): unknown;
    hasRun(id: string): boolean;
  };
}
test("R-M21: stop clears a loaded agent that reports running with no run, turn or replacement behind it", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "stale-running",
    agentId: "00000000-0000-4000-8000-000000000321",
    turnId: "never-started",
    interrupt: async () => await new Promise(() => {}),
  });
  try {
    const internal = fixture.manager as unknown as InternalAgents;
    const agent = internal.agents.get(fixture.agentId)!;
    agent.lifecycle = "running";
    expect(agent.activeTurnId).toBeNull();
    expect(agent.activeForegroundTurnId).toBeNull();
    expect(internal.runs.hasRun(fixture.agentId)).toBe(false);
    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "not_running",
    });
    expect(fixture.manager.getAgent(fixture.agentId)?.lifecycle).toBe("idle");
    expect(internal.runs.hasRun(fixture.agentId)).toBe(false);
  } finally {
    await fixture.cleanup();
  }
});

test("R-M22: stop never clears a run the manager is genuinely tracking, even with no turn ids", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "tracked-running",
    agentId: "00000000-0000-4000-8000-000000000322",
    turnId: "tracked-turn",
    interrupt: async () => await new Promise(() => {}),
  });
  try {
    const internal = fixture.manager as unknown as InternalAgents;
    internal.agents.get(fixture.agentId)!.lifecycle = "running";
    internal.runs.trackAutonomousRun(fixture.agentId, null);
    await expect(fixture.manager.cancelAgentRun(fixture.agentId)).resolves.toEqual({
      status: "refused",
    });
    expect(fixture.manager.getAgent(fixture.agentId)?.lifecycle).toBe("running");
    expect(internal.runs.hasRun(fixture.agentId)).toBe(true);
  } finally {
    await fixture.cleanup();
  }
});

test("indexes a live agent against its cwd and retains its timeline when it is deleted", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-timeline-retention-"));
  const store = new FileAgentTimelineStore(join(workdir, ".journal"));
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    durableTimelineStore: store,
    logger,
  });
  const purging = new AgentManager({
    clients: { codex: new TestAgentClient() },
    durableTimelineStore: store,
    timelineRetention: "purge",
    logger,
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.appendTimelineItem(agent.id, {
      type: "user_message",
      text: "write the file",
      clientMessageId: "prompt-1",
    });
    await manager.appendTimelineItem(agent.id, {
      type: "tool_call",
      callId: "write-1",
      name: "Write",
      status: "completed",
      error: null,
      detail: { type: "write", filePath: join(workdir, "src", "a.ts"), content: "x" },
    });
    const live = await manager.getTimelineIndex(agent.id);
    expect(live).toMatchObject({
      retained: false,
      index: { turns: [{ implicit: true, toolCount: 1, files: ["src/a.ts"] }] },
    });
    const turn = await manager.fetchTimelineTurn(agent.id, live!.index.turns[0]!.turnId, {
      limit: 0,
    });
    expect(turn.rows.map((row) => row.item.type)).toEqual(["user_message", "tool_call"]);

    await manager.closeAgent(agent.id);
    // The delete handler passes where the agent ran; retained history keeps it durably.
    await manager.removeDeletedAgentState(agent.id, {
      placement: { cwd: workdir, provider: "codex" },
    });
    // Until the registry record is gone the delete is pending and reads resolve to the retained copy.
    expect((await manager.getTimelineIndex(agent.id))?.index.turns[0]?.files).toEqual(["src/a.ts"]);
    await manager.finishDeletedAgentState(agent.id);
    expect(await manager.getTimelineIndex(agent.id)).toBeNull();
    expect(await manager.getTimelineIndex(agent.id, { allowRetained: true })).toMatchObject({
      retained: true,
      index: { turns: [{ files: ["src/a.ts"] }] },
    });
    expect(await manager.purgeTimelineHistory(agent.id)).toEqual({ purged: true });
    expect(await manager.getTimelineIndex(agent.id, { allowRetained: true })).toBeNull();

    // Asking for a purge on delete, or configuring purge, keeps the old removal.
    await store.appendCommitted("asked", { type: "assistant_message", text: "asked" });
    await manager.removeDeletedAgentState("asked", { purgeHistory: true });
    await store.appendCommitted("configured", { type: "assistant_message", text: "configured" });
    await purging.removeDeletedAgentState("configured");
    for (const id of ["asked", "configured"]) {
      expect(await store.getTimelineIndex(id)).toBeNull();
      expect(await store.getTimelineIndex(id, { retained: true })).toBeNull();
    }
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("commits startup notices once on create and after restored history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-startup-notice-"));
  const notice: AgentTimelineItem = { type: "notification", level: "info", message: "Runtime v2" };
  const history: AgentTimelineItem = { type: "assistant_message", text: "Existing conversation" };
  const toolOutput: AgentTimelineItem = {
    type: "tool_call",
    callId: "startup-output",
    name: "shell",
    status: "completed",
    error: null,
    detail: {
      type: "shell",
      command: "print output",
      output: "x".repeat(1024 * 1024),
      exitCode: 0,
    },
  };
  const limitedToolOutput = limitAgentTimelineItemContent(toolOutput);
  class NotifyingSession extends TestAgentSession {
    readonly initialTimeline = [{ item: notice, timestamp: "2026-09-22T00:00:00.000Z" }];
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: "codex",
        item: history,
        timestamp: "2026-09-21T00:00:00.000Z",
      };
      yield {
        type: "timeline",
        provider: "codex",
        item: toolOutput,
        timestamp: "2026-09-21T01:00:00.000Z",
      };
      yield { type: "timeline", provider: "codex", ...this.initialTimeline[0] };
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new NotifyingSession(config);
    }
    override async resumeSession() {
      return new NotifyingSession({ provider: "codex", cwd: workdir });
    }
  })();
  const backend = new DeferredTimelineBackend();
  const manager = new AgentManager({
    clients: { codex: client },
    timeline: new AgentTimeline(backend),
    logger,
  });
  const ids: string[] = [];
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    ids.push(created.id);
    expect((await manager.getTimelineRows(created.id)).map((row) => row.item)).toEqual([notice]);
    const resumed = await manager.resumeAgentFromPersistence({
      provider: "codex",
      sessionId: "existing",
      metadata: { cwd: workdir },
    });
    ids.push(resumed.id);
    expect((await manager.getTimelineRows(resumed.id)).map((row) => row.item)).toEqual([
      history,
      limitedToolOutput,
      notice,
    ]);
    await manager.flush();
    expect(backend.appends.flat()).toContainEqual(expect.objectContaining({ item: notice }));
  } finally {
    for (const id of ids) await manager.closeAgent(id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

<<<<<<< HEAD
test("trusted admission fences every direct manager entry before side effects", async () => {
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  const trustedPlugins = new TrustedPlugins();
  const seen: string[] = [];
  trustedPlugins.register("test-guard", true, (server) =>
    server.admission.onInput((_agent, input) => {
      seen.push(input.kind);
      return "deny";
    }),
  );
  const manager = new AgentManager({ logger: createTestLogger(), trustedPlugins });
  try {
    const operations: Array<[string, () => unknown]> = [
      ["prompt", () => manager.streamAgent("unloaded", "input")],
      ["prompt", () => manager.tryRunOutOfBand("unloaded", "/goal pause")],
      ["replace", () => manager.replaceAgentRun("unloaded", "input")],
      ["steer", () => manager.steerAgentRun("unloaded", "input")],
      ["steer", () => manager.steerOrReplaceActiveTurn("unloaded", "input")],
      ["cancel", () => manager.cancelAgentRun("unloaded")],
      ["archive", () => manager.archiveAgent("unloaded")],
      ["archive", () => manager.archiveSnapshot("unloaded", "2030-01-01T00:00:00.000Z")],
      ["close", () => manager.closeAgent("unloaded")],
    ];
    for (const [kind, operation] of operations) {
      await expect(Promise.resolve().then(operation)).rejects.toThrow(
        "Trusted plugin denied admission",
      );
      expect(seen.at(-1)).toBe(kind);
    }
    expect(manager.trustedPlugins.sequence("unloaded").humanAt).toBe(0);
  } finally {
    trustedPlugins.close();
  }
});

test("trusted permission rewrite reaches provider and emits resolved event", async () => {
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  const trustedPlugins = new TrustedPlugins();
  trustedPlugins.register("test-guard", true, (server) =>
    server.guard("agent.permission_respond", () => ({ requestId: "canonical" })),
  );
  const config: AgentSessionConfig = { provider: "codex", cwd: process.cwd() };
  const session = new TestAgentSession(config);
  const respond = vi.spyOn(session, "respondToPermission");
  const client = new TestAgentClient();
  vi.spyOn(client, "createSession").mockResolvedValue(session);
  const auditLogger = createTestLogger();
  vi.spyOn(auditLogger, "child").mockReturnValue(auditLogger);
  const audit = vi.spyOn(auditLogger, "info");
  const manager = new AgentManager({
    clients: { codex: client },
    logger: auditLogger,
    trustedPlugins,
  });
  const events: AgentManagerEvent[] = [];
  const unsubscribe = manager.subscribe((event) => events.push(event), { replayState: false });
  const agent = await manager.createAgent(config, undefined, { workspaceId: undefined });
  try {
    const live = manager.getAgent(agent.id)!;
    live.pendingPermissions.set("alias", {
      id: "alias",
      provider: "codex",
      kind: "tool",
      name: "WrongTool",
      input: { command: "wrong" },
    });
    live.pendingPermissions.set("canonical", {
      id: "canonical",
      provider: "codex",
      kind: "tool",
      name: "CorrectTool",
      input: { command: "correct" },
    });
    await trustedPlugins.rpc(undefined, () =>
      manager.respondToPermission(agent.id, "alias", { behavior: "deny" }),
    );
    expect(respond).toHaveBeenCalledWith("canonical", { behavior: "deny" });
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: "canonical", tool: "CorrectTool", decision: "deny" }),
      "Permission response delivered",
    );
    expect(
      events.filter(
        (event) => event.type === "agent_stream" && event.event.type === "permission_resolved",
      ),
    ).toMatchObject([{ event: { requestId: "canonical", resolution: { behavior: "deny" } } }]);
    expect(toAgentPayload(manager.getAgent(agent.id)!).inputSequence).toEqual({
      boot: trustedPlugins.boot,
      humanAt: 1,
    });
    await expect(
      trustedPlugins.rpc(undefined, () =>
        manager.respondToPermission(agent.id, "alias-again", { behavior: "allow" }),
      ),
    ).rejects.toThrow("not pending on this agent");
    const failedLive = manager.getAgent(agent.id)!;
    expect(respond).toHaveBeenCalledTimes(1);
    expect(trustedPlugins.sequence(agent.id).humanAt).toBe(2);
    failedLive.pendingPermissions.set("alias", {
      id: "alias",
      provider: "codex",
      kind: "tool",
      name: "WrongTool",
    });
    failedLive.pendingPermissions.set("canonical", {
      id: "canonical",
      provider: "codex",
      kind: "tool",
      name: "CorrectTool",
    });
    respond.mockRejectedValueOnce(new Error("Fixture provider failure"));
    await expect(
      trustedPlugins.rpc(undefined, () =>
        manager.respondToPermission(agent.id, "alias", { behavior: "deny" }),
      ),
    ).rejects.toThrow("Fixture provider failure");
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: "canonical", tool: "CorrectTool", decision: "failed" }),
      "Permission response failed",
    );
  } finally {
    unsubscribe();
    await manager.closeAgent(agent.id);
    trustedPlugins.close();
  }
});

test("trusted Codex admission is passed to the provider startTurn choke point", async () => {
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  const { CODEX_TURN_ADMISSION } = await import("./agent-sdk-types.js");
  const trustedPlugins = new TrustedPlugins();
  const fence = vi.fn(() => "deny" as const);
  trustedPlugins.register("test-guard", true, (server) => server.admission.codexTurn(fence));
  const config: AgentSessionConfig = { provider: "codex", cwd: process.cwd() };
  const session = new TestAgentSession(config);
  const start = vi.spyOn(session, "startTurn").mockImplementation(async (...args: unknown[]) => {
    const options = args[1] as AgentRunOptions;
    options[CODEX_TURN_ADMISSION]!({ provider: "codex", status: "unavailable" } as never);
    throw new Error("provider effect must not run");
  });
  const client = new TestAgentClient();
  vi.spyOn(client, "createSession").mockResolvedValue(session);
  const manager = new AgentManager({
    clients: { codex: client },
    logger: createTestLogger(),
    trustedPlugins,
  });
  const agent = await manager.createAgent(config, undefined, { workspaceId: undefined });
  try {
    await expect(manager.streamAgent(agent.id, "input").next()).rejects.toThrow(
      "Trusted plugin denied admission",
    );
    expect(start).toHaveBeenCalledOnce();
    expect(fence).toHaveBeenCalledOnce();
  } finally {
    await manager.closeAgent(agent.id);
    trustedPlugins.close();
  }
});

test("trusted admission guards orchestration before storage, normalization or provider work", async () => {
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  const { sendPromptToAgent } = await import("./agent-prompt.js");
  const { cancelAgentRunCommand, archiveAgentCommand } = await import("./lifecycle-command.js");
  const trustedPlugins = new TrustedPlugins();
  trustedPlugins.register("test-guard", true, (server) => server.admission.onInput(() => "deny"));
  const testLogger = createTestLogger();
  const manager = new AgentManager({ logger: testLogger, trustedPlugins });
  const storage = Object.create(AgentStorage.prototype) as AgentStorage;
  const read = vi.fn();
  Reflect.set(storage, "get", read);
  const dependencies = { agentManager: manager, agentStorage: storage, logger: testLogger };
  try {
    await expect(
      sendPromptToAgent({ ...dependencies, agentId: "fixture", prompt: "input" }),
    ).rejects.toThrow("Trusted plugin denied admission");
    await expect(startAgentRun(manager, "fixture", "input", testLogger)).rejects.toThrow(
      "Trusted plugin denied admission",
    );
    await expect(cancelAgentRunCommand(dependencies, "fixture")).rejects.toThrow(
      "Trusted plugin denied admission",
    );
    await expect(archiveAgentCommand(dependencies, "fixture")).rejects.toThrow(
      "Trusted plugin denied admission",
    );
    expect(read).not.toHaveBeenCalled();
  } finally {
    trustedPlugins.close();
  }
});

test("trusted MCP refresh admission allows, denies and fails closed before closing the provider", async () => {
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  for (const decision of ["allow", "deny", "throw"] as const) {
    const trustedPlugins = new TrustedPlugins();
    trustedPlugins.register("test-guard", true, (server) =>
      server.admission.mcpRefresh(() => {
        if (decision === "throw") throw new Error("fixture failure");
        return { allowed: decision === "allow", revision: "fixture-revision" };
      }),
    );
    const f = await quietMcpFixture({
      trustedPlugins,
      mcpRefreshAdmission: (agent) => trustedPlugins.mcpRefresh(agent),
    });
    try {
      const result = await f.manager.refreshAgentMcp(f.input);
      expect(result.outcome).toBe(decision === "allow" ? "refreshed" : "refused");
      expect(f.client.sessions[0].closeCount).toBe(decision === "allow" ? 1 : 0);
      expect(f.client.resumeOverrides).toHaveLength(decision === "allow" ? 1 : 0);
    } finally {
      await f.cleanup();
      trustedPlugins.close();
    }
  }
});

test("P5: real manager threads verified operation and instance through the native Codex transport boundary", async () => {
  const { createHash } = await import("node:crypto");
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  const { canonicalTrustedPayload } = await import("@getpaseo/protocol/trusted-input");
  const { promptPayload } = await import("./trusted-operation.js");
  const { CodexAppServerAgentSession } = await import("./providers/codex-app-server-agent.js");
  const { createFakeCodexAppServer } =
    await import("./providers/codex/test-utils/fake-app-server.js");
  const transport = createFakeCodexAppServer({
    "thread/start": () => ({
      thread: { id: "owned-thread" },
      modelProvider: "openai",
      model: "gpt-5.6-sol",
    }),
    "thread/loaded/list": () => ({ data: ["owned-thread"] }),
    "account/rateLimits/read": () => ({
      accountId: "owned-account",
      ordinaryUsageAllowed: true,
      rateLimits: {},
    }),
  });
  const config: AgentSessionConfig = {
    provider: "codex",
    cwd: process.cwd(),
    model: "gpt-5.6-sol",
    modeId: "read-only",
  };
  const native = new CodexAppServerAgentSession(
    config,
    null,
    createTestLogger(),
    async () => transport.child,
  );
  const client = new TestAgentClient();
  vi.spyOn(client, "createSession").mockResolvedValue(native);
  const authority = new TrustedPlugins();
  authority.initializeKnownAgents([]);
  let api!: import("@getpaseo/plugin/server").TrustedPluginServerV11;
  const turns: import("@getpaseo/plugin/server").TrustedCodexTurnV11[] = [];
  authority.registerV11("orca-organization-next", true, (server) => {
    api = server;
    server.admission.onInput(() => "allow");
    server.admission.codexTurn({
      check: (_agent, turn) => {
        turns.push(turn);
        return "deny";
      },
      onQuotaReadFailure: () => undefined,
    });
  });
  const manager = new AgentManager({
    clients: { codex: client },
    logger: createTestLogger(),
    trustedPlugins: authority,
  });
  const agent = await manager.createAgent(config, undefined, { workspaceId: undefined });
  try {
    const messageId = "orca-control:owned";
    const attemptId = "11111111-1111-4111-8111-111111111111";
    const payload = promptPayload("owned work", { clientMessageId: messageId });
    const digest = createHash("sha256")
      .update(canonicalTrustedPayload({ agentId: agent.id, kind: "prompt", messageId, payload }))
      .digest("hex") as import("@getpaseo/protocol/trusted-input").Sha256;
    const token = api.issueProvenance({
      agentId: agent.id,
      kind: "prompt",
      messageId,
      payloadDigest: digest,
      attemptId,
    });
    const iterator = authority.rpc(token, () =>
      manager.streamAgent(agent.id, "owned work", { clientMessageId: messageId }),
    );
    await expect(iterator.next()).rejects.toThrow();
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({
      instanceId: agent.instanceId,
      nativeSessionId: "owned-thread",
      model: "gpt-5.6-sol",
      serviceTier: null,
      operation: {
        agentId: agent.id,
        kind: "prompt",
        messageId,
        payloadDigest: digest,
        attemptId,
        pluginId: "orca-organization-next",
      },
    });
    expect(transport.requests().filter((request) => request.method === "turn/start")).toEqual([]);
  } finally {
    await manager.closeAgent(agent.id);
    authority.close();
  }
});

test("agent.create hooks see the creation's labels as context; label changes they return are not applied", async () => {
  const seen: Array<{ labels?: Record<string, string> }> = [];
  const f = await quietMcpFixture({
    pluginLifecycle: {
      emit: () => {},
      before: async (
        hook: string,
        request: { config: AgentSessionConfig; labels?: Record<string, string> },
      ) => {
        if (hook !== "agent.create.before") return request;
        seen.push({ labels: request.labels });
        return {
          ...request,
          config: { ...request.config, model: "gpt-5.5" },
          labels: { keep: "no", forged: "x" },
        };
      },
    } as unknown as AgentManagerOptions["pluginLifecycle"],
  });
  try {
    expect(seen).toEqual([{ labels: { keep: "yes" } }]);
    expect(f.created.config.model).toBe("gpt-5.5");
    expect(f.created.labels).toEqual({ keep: "yes" });
  } finally {
    await f.cleanup();
  }
});

// ---------------------------------------------------------------------------------------------------------
// Update-7 W3, R1 P-1 / P-3 / P-4. The daemon's own default stays CONSERVATIVE (Codex auto-review); only a host
// plugin's agent.create hook raises it (Fulcra's stored owner default). An internal helper agent (branch names, commit
// and PR text -- fed untrusted repository text) skips that hook and is pinned to its provider's conservative
// internal mode, explicitly. A create with a caller shows the hook the caller's mode class (P-3 seam; no policy yet).
// ---------------------------------------------------------------------------------------------------------
class ConservativeCodexClient extends TestAgentClient {
  persistsDefaultModeOnCreate = true;
  readonly internalModeId = "auto";
  constructor() {
    super("codex");
  }
  override async resolveDefaultModeId(): Promise<string> {
    return "auto-review";
  }
}
interface SeenCreate {
  config: AgentSessionConfig;
  caller?: unknown;
}
function conservativeFixture(
  prefix: string,
  before?: (request: SeenCreate) => Promise<SeenCreate>,
) {
  const workdir = mkdtempSync(join(tmpdir(), prefix));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new ConservativeCodexClient();
  const seen: SeenCreate[] = [];
  const pluginLifecycle = before
    ? ({
        emit: () => {},
        before: async (hook: string, request: SeenCreate) => {
          if (hook !== "agent.create.before") return request;
          seen.push(request);
          return before(request);
        },
      } as unknown as AgentManagerOptions["pluginLifecycle"])
    : undefined;
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    ...(pluginLifecycle ? { pluginLifecycle } : {}),
  });
  return { workdir, client, manager, seen };
}

test("P-1: an internal helper agent with no mode is pinned to its provider's conservative internal mode", async () => {
  const f = conservativeFixture("p1-internal-", async (request) => ({
    ...request,
    config: { ...request.config, modeId: "full-access" },
  }));
  const internal = await f.manager.createAgent(
    { provider: "codex", cwd: f.workdir, internal: true },
    undefined,
    { workspaceId: undefined },
  );
  expect(internal.config.modeId).toBe("auto");
  expect(f.client.createdConfigs.at(-1)?.modeId).toBe("auto");
  expect(f.seen).toHaveLength(0); // internal creates never reach the plugin hook
  const explicit = await f.manager.createAgent(
    { provider: "codex", cwd: f.workdir, internal: true, modeId: "auto-review" },
    undefined,
    { workspaceId: undefined },
  );
  expect(explicit.config.modeId).toBe("auto-review");
});

test("P-4: without the hook, or when it supplies no mode, a Codex create gets the conservative default; a failing hook refuses", async () => {
  const none = conservativeFixture("p4-nohook-");
  const plain = await none.manager.createAgent(
    { provider: "codex", cwd: none.workdir },
    undefined,
    {
      workspaceId: undefined,
    },
  );
  expect(plain.config.modeId).toBe("auto-review");

  const silent = conservativeFixture("p4-silent-", async (request) => request);
  const kept = await silent.manager.createAgent(
    { provider: "codex", cwd: silent.workdir },
    undefined,
    {
      workspaceId: undefined,
    },
  );
  expect(kept.config.modeId).toBe("auto-review");

  const raised = conservativeFixture("p4-raised-", async (request) => ({
    ...request,
    config: { ...request.config, modeId: "full-access" },
  }));
  const owner = await raised.manager.createAgent(
    { provider: "codex", cwd: raised.workdir },
    undefined,
    {
      workspaceId: undefined,
    },
  );
  expect(owner.config.modeId).toBe("full-access"); // only the owner's stored default, via the hook

  const broken = conservativeFixture("p4-broken-", async () => {
    throw new Error("plugin not ready");
  });
  await expect(
    broken.manager.createAgent({ provider: "codex", cwd: broken.workdir }, undefined, {
      workspaceId: undefined,
    }),
  ).rejects.toThrow();
  expect(broken.client.createdConfigs).toHaveLength(0);
});

test("P-3 seam: a create with a caller shows the hook the caller's provider, mode and mode class", async () => {
  const f = conservativeFixture("p3-caller-", async (request) => request);
  const parent = await f.manager.createAgent(
    { provider: "codex", cwd: f.workdir, modeId: "full-access" },
    undefined,
    { workspaceId: undefined },
  );
  await f.manager.createAgent({ provider: "codex", cwd: f.workdir }, undefined, {
    workspaceId: undefined,
    labels: { [PARENT_AGENT_ID_LABEL]: parent.id },
  });
  expect(f.seen[0]?.caller).toBeUndefined(); // the parent itself had no caller
  expect(f.seen[1]?.caller).toEqual({
    provider: "codex",
    modeId: "full-access",
    modeClass: "automatic",
  });
});

// FIX-8 W3 (gate Z): a trusted plugin may answer a permission request before the daemon surfaces it. Answered that way
// it never becomes pending, raises no attention and reaches no stream subscriber; declined, it surfaces as before.
async function automaticPermissionRun(
  allow: boolean,
  boundary?: "replace" | "revoke" | "replace-failed-answer",
) {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-auto-permission-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const responses: Array<[string, unknown]> = [];
  const replacementResponses: Array<[string, unknown]> = [];
  let admitted = allow;
  let boundaryChanged = false;
  class AutoSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "turn-auto-1";
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "permission_requested",
          provider: this.provider,
          request: {
            id: "perm-auto",
            provider: this.provider,
            kind: "tool",
            name: "mcp__docs__search",
          },
          turnId,
        });
      }, 0);
      return { turnId };
    }
    override async respondToPermission(requestId: string, response: unknown): Promise<void> {
      if (boundary === "replace-failed-answer") {
        await new Promise<void>((resolve, reject) => {
          queueMicrotask(() => {
            replaceSession(agent.id);
            boundaryChanged = true;
            reject(new Error("Old provider answer failed after replacement"));
          });
        });
      }
      responses.push([requestId, response]);
      this.pushEvent({
        type: "permission_resolved",
        provider: this.provider,
        requestId,
        resolution: { behavior: "allow" },
        turnId: "turn-auto-1",
      });
      this.pushEvent({ type: "turn_completed", provider: this.provider, turnId: "turn-auto-1" });
    }
  }
  class AutoClient implements AgentClient {
    readonly provider = "codex" as const;
    readonly capabilities = TEST_CAPABILITIES;
    async isAvailable(): Promise<boolean> {
      return true;
    }
    async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new AutoSession(config);
    }
    async resumeSession(config?: Partial<AgentSessionConfig>): Promise<AgentSession> {
      return new AutoSession({ provider: "codex", cwd: config?.cwd ?? process.cwd() });
    }
  }
  const attention: string[] = [];
  const auditLogger = logger.child({});
  auditLogger.level = "info";
  vi.spyOn(auditLogger, "child").mockReturnValue(auditLogger);
  const audit = vi.spyOn(auditLogger, "info");
  const manager = new AgentManager({
    clients: { codex: new AutoClient() },
    registry: storage,
    logger: auditLogger,
    onAgentAttention: ({ reason }) => attention.push(reason),
  });
  const replaceSession = (id: string) => {
    const internal = manager as unknown as {
      agents: Map<string, { session: AgentSession; instanceId: string }>;
    };
    const live = internal.agents.get(id)!;
    const replacement = new AutoSession({ provider: "codex", cwd: workdir });
    replacement.respondToPermission = async (requestId, response) => {
      replacementResponses.push([requestId, response]);
    };
    live.session = replacement;
    live.instanceId = randomUUID();
  };
  const asked: unknown[] = [];
  manager.trustedPlugins.initializeKnownAgents([]);
  manager.trustedPlugins.registerV11("automatic-permission-test", true, (server) => {
    server.permissions.automatic((current, request) => {
      asked.push(request);
      if (boundary && boundary !== "replace-failed-answer" && asked.length === 1) {
        queueMicrotask(() => {
          boundaryChanged = true;
          if (boundary === "revoke") admitted = false;
          else replaceSession(current.id);
        });
      }
      return admitted ? "allow" : "ask";
    });
  });
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Permission audit fixture" },
    undefined,
    {
      workspaceId: undefined,
    },
  );
  await manager.setTitle(agent.id, "Current permission job");
  const seen: string[] = [];
  let maxPending = 0;
  const unsubscribe = manager.subscribe((event) => {
    if (event.type === "agent_stream") seen.push(event.event.type);
    if (event.type === "agent_state")
      maxPending = Math.max(maxPending, event.agent.pendingPermissions.size);
  });
  void manager.streamAgent(agent.id, "use the docs tool").next();
  if (boundary) {
    await vi.waitFor(() => expect(boundaryChanged).toBe(true));
    await new Promise<void>((resolve) => setImmediate(resolve));
  } else await vi.waitFor(() => expect(allow ? responses.length : maxPending).toBe(1));
  unsubscribe();
  return {
    manager,
    agentId: agent.id,
    audit,
    responses,
    attention,
    seen,
    maxPending,
    asked,
    replacementResponses,
    pending: manager.getAgent(agent.id)?.pendingPermissions.size,
  };
}

test("FIX-8 Z: a permission a trusted plugin allows is answered before it is surfaced", async () => {
  const run = await automaticPermissionRun(true);
  expect(run.asked).toHaveLength(2);
  expect(run.audit).toHaveBeenCalledWith(
    expect.objectContaining({
      event: "permission.decision",
      sessionName: "Current permission job",
      agentId: run.agentId,
      tool: "mcp__docs__search",
      decision: "allow",
      rule: "trusted-automatic-permission",
    }),
    "Automatic permission decision",
  );
  expect(run.responses).toEqual([["perm-auto", { behavior: "allow" }]]);
  expect(run.maxPending).toBe(0);
  expect(run.attention).not.toContain("permission");
  expect(run.seen).not.toContain("permission_requested");
  expect(run.seen).not.toContain("permission_resolved");
});

test("FIX-8 Z boundary: replacement before async answer never approves the replacement", async () => {
  const run = await automaticPermissionRun(true, "replace");
  expect(run.responses).toEqual([]);
  expect(run.replacementResponses).toEqual([]);
  expect(run.pending).toBe(0);
});

test("FIX-8 Z boundary: revoked authorization before async answer asks for the current request", async () => {
  const run = await automaticPermissionRun(true, "revoke");
  expect(run.responses).toEqual([]);
  expect(run.replacementResponses).toEqual([]);
  expect(run.pending).toBe(1);
  expect(run.attention).toContain("permission");
});

test("FIX-8 Z boundary: failed awaited answer cannot surface an old request on a replacement", async () => {
  const run = await automaticPermissionRun(true, "replace-failed-answer");
  expect(run.responses).toEqual([]);
  expect(run.replacementResponses).toEqual([]);
  expect(run.pending).toBe(0);
  expect(run.attention).not.toContain("permission");
});

test("FIX-8 Z: a permission the trusted plugin does not allow is surfaced as before", async () => {
  const run = await automaticPermissionRun(false);
  expect(run.responses).toEqual([]);
  expect(run.pending).toBe(1);
  expect(run.seen).toContain("permission_requested");
  expect(run.audit).toHaveBeenCalledWith(
    expect.objectContaining({ decision: "defer" }),
    "Automatic permission decision",
  );
});
test("FU-339: a delivered deny writes a session and rule record", async () => {
  const run = await automaticPermissionRun(false);
  await run.manager.trustedPlugins.rpc(undefined, () =>
    run.manager.respondToPermission(run.agentId, "perm-auto", { behavior: "deny" }),
  );
  expect(run.audit).toHaveBeenCalledWith(
    expect.objectContaining({
      event: "permission.decision",
      sessionName: "Current permission job",
      agentId: run.agentId,
      requestId: "perm-auto",
      tool: "mcp__docs__search",
      decision: "deny",
      rule: "permission-response",
      source: "human",
    }),
    "Permission response delivered",
  );
});
=======
test("keeps startup notices once across reload and archive/unarchive", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-startup-notice-reload-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const notice: AgentTimelineItem = { type: "notification", level: "info", message: "Full access" };
  class NotifyingSession extends TestAgentSession {
    readonly initialTimeline = [{ item: notice, timestamp: "2026-09-22T00:00:00.000Z" }];
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new NotifyingSession(config);
    }
    override async resumeSession() {
      return new NotifyingSession({ provider: "codex", cwd: workdir });
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  let agentId: string | undefined;
  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    agentId = created.id;
    expect((await manager.getTimelineRows(agentId)).map((row) => row.item)).toEqual([notice]);

    await manager.reloadAgentSession(agentId);
    expect((await manager.getTimelineRows(agentId)).map((row) => row.item)).toEqual([notice]);

    await manager.archiveAgent(agentId);
    await manager.unarchiveSnapshot(agentId);
    expect((await manager.getTimelineRows(agentId)).map((row) => row.item)).toEqual([notice]);
  } finally {
    if (agentId) await manager.closeAgent(agentId);
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

>>>>>>> refs/remotes/upstream/tags/v0.22.4
test("failed startup history closes the session without registering an agent", async () => {
  let closed = false;
  class FailingHistorySession extends TestAgentSession {
    readonly initialTimeline = [
      {
        item: { type: "notification", level: "info", message: "Runtime v2" } as const,
        timestamp: "2026-09-22T00:00:00.000Z",
      },
    ];
    override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
      yield {
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "Partial history" },
      };
      throw new Error("History unavailable");
    }
    override async close() {
      closed = true;
      await super.close();
    }
  }
  const client = new (class extends TestAgentClient {
    override async resumeSession() {
      return new FailingHistorySession({ provider: "codex", cwd: tmpdir() });
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  try {
    await expect(
      manager.resumeAgentFromPersistence({
        provider: "codex",
        sessionId: "failed-history",
        metadata: { cwd: tmpdir() },
      }),
    ).rejects.toThrow("History unavailable");
    expect({ agents: manager.listAgents(), closed }).toEqual({ agents: [], closed: true });
  } finally {
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
  }
});

async function nativeQueueFixture(holdFirst = false) {
  const { MessageReceipts } = await import("../message-receipts/index.js");
  const { promptPayload } = await import("./trusted-operation.js");
  const { TrustedPlugins } = await import("../plugins/trusted.js");
  const directory = mkdtempSync(join(tmpdir(), "native-intercom-"));
  const authority = new TrustedPlugins();
  authority.initializeKnownAgents([]);
  let valid = true;
  let supported = true;
  let starts = 0;
  const phases: string[] = [];
  authority.registerV11("native-queue-test", true, (server) => {
    server.admission.onInput((_agent, input) => {
      phases.push(input.admissionPhase ?? "effect");
      return valid ? "allow" : "deny";
    });
  });
  let native: QueueSession;
  class QueueSession extends TestAgentSession {
    constructor(config: AgentSessionConfig) {
      super(config);
      registerNativeQueuedProvider(this, () => supported);
    }
    override async startTurn(prompt?: AgentPromptInput, options?: AgentRunOptions) {
      const capability = options?.[NATIVE_QUEUED_FINAL];
      if (capability)
        submitNativeQueuedDispatch(capability, () => {
          starts++;
        });
      else starts++;
      if (holdFirst && starts === 1) {
        setTimeout(
          () => this.pushEvent({ type: "turn_started", provider: "codex", turnId: "held" }),
          0,
        );
        return { turnId: "held" };
      }
      const result = await super.startTurn();
      if (capability) recordNativeQueuedAcceptance(capability, result.turnId);
      return result;
    }
  }
  const client = new TestAgentClient();
  vi.spyOn(client, "createSession").mockImplementation(
    async (config) => (native = new QueueSession(config)),
  );
  const manager = new AgentManager({
    clients: { codex: client },
    logger: createTestLogger(),
    trustedPlugins: authority,
  });
  const receipts = new MessageReceipts(join(directory, "receipts"));
  manager.setNativeMessageReceipts(receipts);
  const agent = await manager.createAgent({ provider: "codex", cwd: directory }, undefined, {
    workspaceId: undefined,
  });
  return {
    manager,
    agent,
    phases,
    directory,
    native: () => native,
    readReportIdentity: () => Reflect.get(manager, "currentReportIdentity").call(manager, agent.id),
    live: () => manager.getAgent(agent.id)!,
    changeNativeId: async (seam: "refresh" | "event" | "handle") => {
      Reflect.set(native, "id", randomUUID());
      if (seam === "refresh")
        await Reflect.get(manager, "refreshRuntimeInfo").call(
          manager,
          Reflect.get(manager, "requireSessionAgent").call(manager, agent.id),
        );
      if (seam === "event") {
        native.pushEvent({ type: "model_changed", runtimeInfo: await native.getRuntimeInfo() });
        await Reflect.get(manager, "drainSessionEvents").call(manager, agent.id);
      }
    },
    starts: () => starts,
    unsupported: () => {
      supported = false;
    },
    replace: () => {
      (manager as unknown as { agents: Map<string, ManagedAgent> }).agents.get(
        agent.id,
      )!.instanceId = randomUUID();
    },
    release: () => native.pushEvent({ type: "turn_completed", provider: "codex", turnId: "held" }),
    revoke: () => {
      valid = false;
    },
    queue: (messageId: string) =>
      authority.daemon(() =>
        manager.queueNativePrompt(
          agent.id,
          "instruction",
          messageId,
          promptPayload("instruction", { clientMessageId: messageId }),
        ),
      ),
    cleanup: async () => {
      valid = true;
      await manager.closeAgent(agent.id);
      authority.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

nativeHostTest("native intercom: busy queue waits for actual foreground settlement", async () => {
  const f = await nativeQueueFixture(true);
  const running = drainAsyncGenerator(f.manager.streamAgent(f.agent.id, "current turn"));
  await f.manager.waitForAgentRunStart(f.agent.id);
  try {
    expect(await f.queue("busy-ticket")).toMatchObject({ state: "queued", pendingCount: 1 });
    expect(await f.queue("busy-ticket")).toMatchObject({ state: "queued", pendingCount: 1 });
    expect(f.starts()).toBe(1);
    f.release();
    await running;
    await vi.waitFor(() => expect(f.starts()).toBe(2));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(f.starts()).toBe(2);
    expect(f.phases).toContain("enqueue");
    expect(f.phases).toContain("effect");
  } finally {
    await f.cleanup();
  }
});

nativeHostTest("native intercom: queued revoke has no provider effect", async () => {
  const f = await nativeQueueFixture();
  const live = f.manager.getAgent(f.agent.id)!;
  live.pendingPermissions.set("hold", { id: "hold" } as never);
  try {
    await f.queue("revoked-ticket");
    f.revoke();
    live.pendingPermissions.clear();
    f.manager.notifyAgentState(f.agent.id);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(f.starts()).toBe(0);
  } finally {
    await f.cleanup();
  }
});

nativeHostTest("native intercom: pending permission blocks delivery until resolved", async () => {
  const f = await nativeQueueFixture();
  const live = f.manager.getAgent(f.agent.id)!;
  live.pendingPermissions.set("permission", { id: "permission" } as never);
  try {
    expect(await f.queue("permission-ticket")).toMatchObject({ state: "queued" });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(f.starts()).toBe(0);
    live.pendingPermissions.clear();
    f.manager.notifyAgentState(f.agent.id);
    await vi.waitFor(() => expect(f.starts()).toBe(1));
  } finally {
    await f.cleanup();
  }
});

nativeHostTest("native intercom: changed live instance cancels pending authority", async () => {
  const f = await nativeQueueFixture();
  const live = f.manager.getAgent(f.agent.id)!;
  live.pendingPermissions.set("hold", { id: "hold" } as never);
  try {
    await f.queue("replaced-ticket");
    f.replace();
    live.pendingPermissions.clear();
    f.manager.notifyAgentState(f.agent.id);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(f.starts()).toBe(0);
  } finally {
    await f.cleanup();
  }
});

test("native intercom: report identity reads real native session while human input fences action cursor", async () => {
  const f = await nativeQueueFixture();
  const readIdentity = () =>
    Reflect.get(f.manager, "currentReportIdentity").call(f.manager, f.agent.id);
  try {
    const before = readIdentity();
    expect(before).toMatchObject({ agentId: f.agent.id, boot: f.manager.trustedPlugins.boot });
    const cursor = f.manager.trustedPlugins.requireSequence(f.agent.id).humanAt;
    await f.manager.trustedPlugins.rpc(undefined, () =>
      drainAsyncGenerator(f.manager.streamAgent(f.agent.id, "human input")),
    );

    expect(f.manager.trustedPlugins.requireSequence(f.agent.id).humanAt).toBe(cursor + 1);
    expect(readIdentity()).toEqual(before);
    f.replace();
    expect(readIdentity()).not.toEqual(before);
  } finally {
    await f.cleanup();
  }
});

// RR2: provider identity changes on the same runtime; never remap an old registry grant.
test.each(["refresh", "event", "handle"] as const)(
  "native intercom RR2: %s native-session replacement fences an unchanged runtime instance",
  async (seam) => {
    const f = await nativeQueueFixture();
    try {
      const before = f.readReportIdentity();
      const session = f.live().session;
      const instanceId = f.live().instanceId;
      await f.changeNativeId(seam);
      expect(f.live().session).toBe(session);
      expect(f.live().instanceId).toBe(instanceId);
      expect(f.live().persistence?.sessionId).toBe(before.sessionId);
      expect(f.native().id).not.toBe(before.sessionId);
      if (seam !== "handle") expect(f.live().runtimeInfo?.sessionId).toBe(f.native().id);
      expect(f.readReportIdentity()).toBeNull();
    } finally {
      await f.cleanup();
    }
  },
);

async function nativeReportRegistryFixture() {
  const { NativeReportRegistry } = await import("../report-registry.js");
  const { ManagementAuthority } = await import("../plugins/management.js");
  const { registerNativeReportRegistry } = await import("../plugins/native-intercom-owner.js");
  const { bundledTarget } = await import("../plugins/test-utils/management.js");
  const { parseControllerCommand } =
    await import("../../../../../control/orca-organization/shared/command-parser.mjs");
  const prime = await nativeQueueFixture();
  const child = await nativeQueueFixture();
  const scope = { projectId: randomUUID(), taskId: randomUUID() };
  const file = join(prime.directory, "report-authority.json");
  const registry = new NativeReportRegistry(file, (id) => {
    if (id === prime.agent.id) return prime.readReportIdentity();
    if (id === child.agent.id) return child.readReportIdentity();
    return null;
  });
  const authority = new ManagementAuthority({
    enabled: () => true,
    validate: parseControllerCommand,
  });
  const bridge = vi.fn(async () => null);
  authority.register("orca-organization-next", bridge);
  registerNativeReportRegistry(authority, registry);
  // Host-admitted fake principal. OS authentication construction is not asserted here.
  const invocation = authority.open(bundledTarget, () => ({
    id: "owner",
    authentication: "protected-local-ipc",
    deviceId: null,
    permissions: OWNER_PERMISSIONS,
  }))!;
  const call = (method: string, input: import("@getpaseo/protocol/trusted-input").JsonValue) =>
    invocation.invoke(randomUUID(), { method, input });
  const primeIdentity = prime.readReportIdentity(),
    childIdentity = child.readReportIdentity();
  const registered = (await call("report-prime-register", {
    messageId: randomUUID(),
    identity: primeIdentity,
    scopes: [scope],
    expectedEpoch: null,
  })) as { epoch: string };
  const adopted = (await call("report-parent-adopt", {
    messageId: randomUUID(),
    child: childIdentity,
    parent: primeIdentity,
    scopes: [scope],
    expectedEpoch: null,
  })) as { epoch: string };
  return {
    prime,
    child,
    file,
    scope,
    registry,
    call,
    primeIdentity,
    childIdentity,
    registered,
    adopted,
    bridge,
    cleanup: async () => {
      invocation.close();
      await Promise.all([prime.cleanup(), child.cleanup()]);
    },
  };
}

nativeHostTest.each(["refresh", "event"] as const)(
  "native intercom RR2: %s replacement refuses old prime/adoption identity and final parent fence",
  async (seam) => {
    const f = await nativeReportRegistryFixture();
    try {
      expect(f.registry.requireParent(f.childIdentity, f.scope).parent).toEqual(f.primeIdentity);
      await f.child.changeNativeId(seam);
      expect(() => f.registry.requireParent(f.childIdentity, f.scope)).toThrow();
      await expect(
        f.call("report-parent-adopt", {
          messageId: randomUUID(),
          child: f.childIdentity,
          parent: f.primeIdentity,
          scopes: [f.scope],
          expectedEpoch: f.adopted.epoch,
        }),
      ).rejects.toThrow();
      await expect(
        f.call("report-prime-register", {
          messageId: randomUUID(),
          identity: f.childIdentity,
          scopes: [f.scope],
          expectedEpoch: f.registered.epoch,
        }),
      ).rejects.toThrow();
      expect(f.bridge).not.toHaveBeenCalled();
    } finally {
      await f.cleanup();
    }
  },
);

nativeHostTest(
  "native intercom RR2: native-session change during durable adoption refuses publication",
  async () => {
    const f = await nativeReportRegistryFixture();
    const { promises: files } = await import("node:fs");
    const originalMkdir = files.mkdir;
    const before = await files.readFile(f.file, "utf8");
    let held!: () => void, release!: () => void;
    const started = new Promise<void>((resolve) => {
      held = resolve;
    });
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const spy = vi.spyOn(files, "mkdir").mockImplementation(async (...args) => {
      held();
      await wait;
      return originalMkdir(...args);
    });
    try {
      const pending = f.call("report-parent-adopt", {
        messageId: randomUUID(),
        child: f.childIdentity,
        parent: f.primeIdentity,
        scopes: [f.scope],
        expectedEpoch: f.adopted.epoch,
      });
      const result = expect(pending).rejects.toThrow();
      await started;
      await f.child.changeNativeId("event");
      expect(() => f.registry.requireParent(f.childIdentity, f.scope)).toThrow();
      release();
      await result;
      expect(await files.readFile(f.file, "utf8")).toBe(before);
      expect(f.bridge).not.toHaveBeenCalled();
    } finally {
      release();
      spy.mockRestore();
      await f.cleanup();
    }
  },
);

test.each(["close", "reload"] as const)(
  "native intercom RR2: %s admission fences report identity during provider shutdown",
  async (operation) => {
    const f = await nativeQueueFixture();
    let held!: () => void, release!: () => void;
    const started = new Promise<void>((resolve) => {
      held = resolve;
    });
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const spy = vi.spyOn(f.native(), "close").mockImplementation(async () => {
      held();
      await wait;
    });
    try {
      expect(f.readReportIdentity()).not.toBeNull();
      const pending =
        operation === "close"
          ? f.manager.closeAgent(f.agent.id)
          : f.manager.reloadAgentSession(f.agent.id);
      await started;
      expect(f.readReportIdentity()).toBeNull();
      release();
      await pending;
    } finally {
      release();
      spy.mockRestore();
      await f.cleanup();
    }
  },
);

nativeHostTest.each(["event", "handle"] as const)(
  "native intercom target fence: %s native-id replacement refuses the old busy action ticket",
  async (seam) => {
    const f = await nativeQueueFixture(true);
    const { readFile } = await import("node:fs/promises");
    const { createHash } = await import("node:crypto");
    const messageId = randomUUID();
    const key = createHash("sha256")
      .update(JSON.stringify(["send", f.agent.id, messageId]))
      .digest("hex");
    const file = join(f.directory, "receipts", `${key}.json`);
    const running = drainAsyncGenerator(f.manager.streamAgent(f.agent.id, "current turn"));
    await f.manager.waitForAgentRunStart(f.agent.id);
    try {
      const original = f.live();
      expect(await f.queue(messageId)).toMatchObject({ state: "queued", pendingCount: 1 });
      await f.changeNativeId(seam);
      expect(f.live().instanceId).toBe(original.instanceId);
      expect(f.live().session).toBe(original.session);
      expect(f.live().persistence?.sessionId).toBe(original.persistence?.sessionId);
      f.release();
      await running;
      await vi.waitFor(async () => {
        expect(JSON.parse(await readFile(file, "utf8")).state).toBe("refused");
      });
      expect(f.starts()).toBe(1);
      await expect(f.queue(messageId)).rejects.toThrow();
    } finally {
      f.release();
      await running;
      await f.cleanup();
    }
  },
);

test("native provider admission: an unsupported target refuses before native admission or queue", async () => {
  const f = await nativeQueueFixture();
  f.unsupported();
  try {
    await expect(f.queue("unsupported-target")).rejects.toThrow("provider unavailable");
    expect(f.starts()).toBe(0);
    expect(f.phases).toHaveLength(0);
  } finally {
    await f.cleanup();
  }
});

test("native provider admission: a spoofed symbol callback never executes or reaches a provider", async () => {
  const f = await nativeQueueFixture();
  let spoofCalls = 0;
  try {
    await expect(
      drainAsyncGenerator(
        f.manager.streamAgent(f.agent.id, "spoof fixture", {
          [NATIVE_QUEUED_FINAL]: () => {
            spoofCalls++;
          },
        }),
      ),
    ).rejects.toThrow("capability unavailable");
    expect(spoofCalls).toBe(0);
    expect(f.starts()).toBe(0);
  } finally {
    await f.cleanup();
  }
});

for (const boundary of [
  "accept",
  "revoke",
  "replace",
  "cycle",
  "native",
  "scope",
  "closed",
  "internal",
] as const) {
  test(`native parent adoption ${boundary} preserves owner and native boundaries`, async () => {
    const f = await quietMcpFixture();
    const parent = await f.manager.createAgent(
      { provider: "codex", cwd: f.created.cwd },
      undefined,
      {},
    );
    await f.manager.hydrateTimelineFromProvider(parent.id);
    const liveAgents = Reflect.get(f.manager, "agents") as Map<string, ManagedAgent>;
    const childAgent = liveAgents.get(f.created.id)!;
    const parentAgent = liveAgents.get(parent.id)!;
    let owner = true;
    const input = {
      agentId: childAgent.id,
      parentAgentId: parentAgent.id,
      expectedParentAgentId: null,
      childNativeSessionId: childAgent.runtimeInfo!.sessionId!,
      parentNativeSessionId: parentAgent.runtimeInfo!.sessionId!,
    };
    try {
      if (boundary === "cycle") parentAgent.labels[PARENT_AGENT_ID_LABEL] = childAgent.id;
      if (boundary === "native") input.parentNativeSessionId = "stale-native";
      if (boundary === "scope") input.parentAgentId = "other-host-agent";
      if (boundary === "closed") await f.manager.closeAgent(parentAgent.id);
      if (boundary === "internal") parentAgent.internal = true;
      const operation = f.manager.adoptAgentParent(input, () => owner);
      // Initial admission was valid. Change authority/instance while the actual lifecycle lane awaits dispatch.
      if (boundary === "revoke") owner = false;
      if (boundary === "replace") parentAgent.instanceId = "replacement-instance";
      if (boundary === "accept") {
        await operation;
        expect(childAgent.labels[PARENT_AGENT_ID_LABEL]).toBe(parentAgent.id);
        expect((await f.storage.get(childAgent.id))?.labels[PARENT_AGENT_ID_LABEL]).toBe(
          parentAgent.id,
        );
        expect(childAgent.runtimeInfo!.sessionId).toBe(input.childNativeSessionId);
        expect(f.client.sessions[0].startCount).toBe(0);
        await expect(
          f.manager.setLabels(childAgent.id, { [PARENT_AGENT_ID_LABEL]: "claimed-owner" }),
        ).rejects.toThrow("native owner");
        await expect(
          f.manager.updateAgentMetadata(childAgent.id, {
            labels: { [PARENT_AGENT_ID_LABEL]: "claimed-owner" },
          }),
        ).rejects.toThrow("native owner");
        await expect(
          f.manager.adoptAgentParent({ ...input, expectedParentAgentId: null }, () => true),
        ).rejects.toThrow("relationship changed");
      } else {
        await expect(operation).rejects.toThrow();
        expect(childAgent.labels[PARENT_AGENT_ID_LABEL]).toBeUndefined();
        expect((await f.storage.get(childAgent.id))?.labels[PARENT_AGENT_ID_LABEL]).toBeUndefined();
      }
    } finally {
      parentAgent.internal = false;
      await f.manager.closeAgent(parent.id);
      await f.cleanup();
    }
  });
}

for (const boundary of [
  "accept",
  "owner-revoke",
  "native-child",
  "native-parent",
  "pending-child",
  "pending-parent",
  "closing-child",
  "closing-parent",
  "mcp-child",
  "mcp-parent",
  "mutate",
  "mutate-cas",
  "deny",
  "legacy",
] as const) {
  test(`native parent adoption integrated V11 journal ${boundary}`, async () => {
    const { TrustedPlugins } = await import("../plugins/trusted.js");
    const { ControlStore } = await import("../../../../../control/src/control/store.mjs");
    const { createTrustedContribution, OWN_ID } =
      await import("../../../../../control/src/control/trusted-contribution.mjs");
    const { canonicalTrustedPayload } = await import("@getpaseo/protocol/trusted-input");
    const { createHash } = await import("node:crypto");
    const host = new TrustedPlugins();
    const f = await quietMcpFixture({ trustedPlugins: host });
    const parent = await f.manager.createAgent(
      { provider: "codex", cwd: f.created.cwd },
      undefined,
      {},
    );
    await f.manager.hydrateTimelineFromProvider(parent.id);
    const agents = Reflect.get(f.manager, "agents") as Map<string, ManagedAgent>;
    const child = agents.get(f.created.id)!;
    const target = agents.get(parent.id)!;
    const home = mkdtempSync(join(tmpdir(), "adoption-journal-"));
    const store = new ControlStore(join(home, "journal.sqlite"));
    store.created(child.id, randomUUID(), child.cwd);
    store.db
      .prepare(
        "UPDATE sessions SET mode='delegated',boot=?,grantedAt=1,token='fixture-token',expected='fixture-expected' WHERE id=?",
      )
      .run(host.boot, child.id);
    store.db
      .prepare("INSERT INTO deliveries VALUES (?,?,'send','{}','queued','{}')")
      .run("queued", child.id);
    host.initializeKnownAgents([...agents.keys()]);
    host.registerV11(OWN_ID, true, createTrustedContribution({ home }));
    let owner = true;
    const input = {
      agentId: child.id,
      parentAgentId: target.id,
      expectedParentAgentId: null as string | null,
      childNativeSessionId: child.session!.id,
      parentNativeSessionId: target.session!.id,
    };
    const expectedDigest = createHash("sha256")
      .update(
        canonicalTrustedPayload({
          agentId: child.id,
          kind: "configure",
          messageId: null,
          payload: {
            type: "command",
            command: "adopt-parent",
            arguments: {
              parentAgentId: input.parentAgentId,
              expectedParentAgentId: null,
              childNativeSessionId: input.childNativeSessionId,
              parentNativeSessionId: input.parentNativeSessionId,
            },
          },
        }),
      )
      .digest("hex");
    const seen: string[] = [];
    if (boundary === "legacy")
      host.register("legacy-authority", true, (server) => server.admission.onInput(() => "allow"));
    host.registerV11("adoption-boundary", true, (server) =>
      server.admission.onInput((_agent, admission) => {
        if (admission.cause !== "parent-adoption") return "allow";
        expect(admission.source).toBe("daemon");
        seen.push(admission.operation.payloadDigest);
        if (boundary === "owner-revoke") owner = false;
        if (boundary === "native-child") Reflect.set(child.session!, "id", "replacement-native");
        if (boundary === "native-parent") Reflect.set(target.session!, "id", "replacement-native");
        if (boundary === "pending-child") child.pendingReplacement = true;
        if (boundary === "pending-parent") target.pendingReplacement = true;
        if (boundary === "closing-child")
          Reflect.get(f.manager, "inFlightAgentCloses").set(child.id, Promise.resolve());
        if (boundary === "closing-parent")
          Reflect.get(f.manager, "inFlightAgentCloses").set(target.id, Promise.resolve());
        if (boundary === "mcp-parent") Reflect.get(f.manager, "mcpRefreshes").add(target.id);
        if (boundary === "mcp-child") Reflect.get(f.manager, "mcpRefreshes").add(child.id);
        return boundary === "deny" ? "deny" : "allow";
      }),
    );
    const snapshot = () => ({
      row: store.get(child.id),
      deliveries: store.db.prepare("SELECT * FROM deliveries").all(),
      transfers: store.db.prepare("SELECT * FROM transfers").all(),
      observation: host.requireSequence(child.id),
    });
    const before = snapshot();
    try {
      const hold = deferred<void>();
      if (boundary.startsWith("mutate"))
        Reflect.get(f.manager, "lifecycleMutationTails").set(child.id, hold.promise);
      const operation = f.manager.adoptAgentParent(input, () => owner);
      if (boundary.startsWith("mutate")) {
        input.parentAgentId = "retargeted";
        input.expectedParentAgentId = "changed-old-parent";
        input.childNativeSessionId = "retargeted-native";
        if (boundary === "mutate-cas") child.labels[PARENT_AGENT_ID_LABEL] = "changed-old-parent";
        hold.resolve();
      }
      if (boundary === "accept" || boundary === "mutate") {
        await operation;
        expect(child.labels[PARENT_AGENT_ID_LABEL]).toBe(target.id);
        expect((await f.storage.get(child.id))?.labels[PARENT_AGENT_ID_LABEL]).toBe(target.id);
      } else {
        await expect(operation).rejects.toThrow();
        expect(child.labels[PARENT_AGENT_ID_LABEL]).toBe(
          boundary === "mutate-cas" ? "changed-old-parent" : undefined,
        );
        expect(child.labels[PARENT_AGENT_ID_LABEL]).not.toBe(target.id);
      }
      expect(snapshot()).toEqual(before);
      expect(seen).toEqual(
        boundary === "mutate-cas" || boundary === "legacy" ? [] : [expectedDigest],
      );
      if (boundary === "accept") {
        await host.rpc(undefined, () =>
          f.manager.setLabels(child.id, { "claimed-purpose": "parent-adoption" }),
        );
        expect(store.get(child.id).mode).toBe("human");
        expect(store.get(child.id).generation).toBe(before.row.generation + 1);
        expect(store.get(child.id).token).toBeNull();
        expect(store.delivery("queued").state).toBe("refused");
        expect(host.requireSequence(child.id).humanAt).toBe(before.observation.humanAt + 1);
      }
    } finally {
      child.pendingReplacement = false;
      target.pendingReplacement = false;
      Reflect.get(f.manager, "inFlightAgentCloses").delete(child.id);
      Reflect.get(f.manager, "inFlightAgentCloses").delete(target.id);
      Reflect.get(f.manager, "mcpRefreshes").delete(child.id);
      Reflect.get(f.manager, "mcpRefreshes").delete(target.id);
      await f.manager.closeAgent(target.id);
      await f.cleanup();
      host.close();
      store.close();
      rmSync(home, { recursive: true, force: true });
    }
  });
}

// Bind the real older read-only cache export; no Session behavior is substituted.
vi.mock("@isaacs/ttlcache", async () => {
  const cache = await vi.importActual<{ TTLCache?: unknown; default?: unknown }>(
    "@isaacs/ttlcache",
  );
  return { ...cache, TTLCache: cache.TTLCache ?? cache.default };
});

test("native parent adoption actual Session and manager notify old/new roots through subscriptions", async () => {
  const f = await quietMcpFixture();
  const agents = Reflect.get(f.manager, "agents") as Map<string, ManagedAgent>;
  const child = agents.get(f.created.id)!;
  const created: ManagedAgent[] = [];
  for (const workspaceId of ["old-root", "old-parent", "new-root", "new-parent"]) {
    const record = await f.manager.createAgent({ provider: "codex", cwd: child.cwd }, undefined, {
      workspaceId,
    });
    await f.manager.hydrateTimelineFromProvider(record.id);
    created.push(agents.get(record.id)!);
  }
  const [oldRoot, oldParent, newRoot, newParent] = created;
  oldParent.labels[PARENT_AGENT_ID_LABEL] = oldRoot.id;
  newParent.labels[PARENT_AGENT_ID_LABEL] = newRoot.id;
  child.labels[PARENT_AGENT_ID_LABEL] = oldParent.id;
  const source = {};
  const updates: { type: string; payload: { workspace: { id: string } } }[] = [];
  const responses: unknown[] = [];
  const subscription = {
    subscriptionId: "roots",
    owner: { source, emit: (frame: (typeof updates)[number]) => updates.push(frame) },
    lastEmittedByWorkspaceId: new Map(),
    isBootstrapping: false,
  };
  const projected: string[][] = [];
  const session = Object.create(Session.prototype) as Session;
  Object.assign(session, {
    agentManager: f.manager,
    agentStorage: f.storage,
    managementSources: new Map(),
    managementInvocations: new Map(),
    authorization: new SessionAuthorization(OWNER_PERMISSIONS),
    workspaceUpdatesSubscriptions: new Map([["roots", subscription]]),
    workspaceUpdateTails: new Map(),
    delivery: {
      request: (_source: unknown, _msg: unknown, run: () => unknown) => run(),
      forSource: (_source: unknown, run: () => unknown) => run(),
    },
    workspaceDirectory: {
      buildDescriptorMap: async ({ workspaceIds }: { workspaceIds: Set<string> }) => {
        projected.push([...workspaceIds]);
        return new Map(
          [...workspaceIds].map((id) => [
            id,
            { id, projectId: "fixture-project", status: "running" },
          ]),
        );
      },
      matchesFilter: () => true,
    },
    workspaceGitObserver: { recordDescriptorState: () => undefined },
    directorySync: { sequenceWorkspaceUpdate: (payload: unknown) => payload },
    emit: (message: unknown) => responses.push(message),
    inflightRequests: 0,
    peakInflightRequests: 0,
    sessionLogger: logger,
  });
  session.admitManagementSource(source, {
    id: "owner",
    authentication: "daemon-password",
    deviceId: null,
  });
  try {
    const request = {
      type: "agent.parent.adopt.request",
      requestId: "root-adoption",
      agentId: child.id,
      parentAgentId: newParent.id,
      expectedParentAgentId: oldParent.id,
      childNativeSessionId: child.session!.id,
      parentNativeSessionId: newParent.session!.id,
    };
    const operation = Reflect.get(session, "dispatchAgentRelationshipMessage").call(
      session,
      request,
      source,
    );
    request.parentAgentId = "retargeted-during-root-resolution";
    request.expectedParentAgentId = "retargeted-old-parent";
    request.requestId = "retargeted-response";
    await operation;
    expect(responses.at(-1)).toMatchObject({
      type: "agent.parent.adopt.response",
      payload: { accepted: true, requestId: "root-adoption" },
    });
    expect(child.labels[PARENT_AGENT_ID_LABEL]).toBe(newParent.id);
    const affected = [child.workspaceId!, ...created.map((agent) => agent.workspaceId!)].sort();
    expect(projected).toHaveLength(1);
    expect(projected[0].sort()).toEqual(affected);
    expect(updates.map((frame) => frame.payload.workspace.id).sort()).toEqual(affected);
    expect(updates.every((frame) => frame.type === "workspace_update")).toBe(true);
    expect(subscription.lastEmittedByWorkspaceId.size).toBe(5);
  } finally {
    for (const agent of created) await f.manager.closeAgent(agent.id);
    await f.cleanup();
  }
});

test("native parent adoption snapshot refuses accessors without executing them", async () => {
  const { snapshotParentAdoption } = await import("./parent-adoption.js");
  let accessed = false;
  expect(() =>
    snapshotParentAdoption({
      agentId: "child",
      get parentAgentId() {
        accessed = true;
        return "parent";
      },
      expectedParentAgentId: null,
      childNativeSessionId: "child-native",
      parentNativeSessionId: "parent-native",
    }),
  ).toThrow("Primitive");
  expect(accessed).toBe(false);
});

test("pooled usage enumeration excludes unqualified runtimes before reading credentials", () => {
  const credential = {
    credential: { kind: "unavailable" as const },
    label: "Captured",
    accountId: "11111111-1111-4111-8111-111111111111",
  };
  const read = vi.fn(() => credential);
  const deniedRead = vi.fn(() => {
    throw Error("unqualified credential must not be read");
  });
  const base = {
    id: "current",
    provider: "claude",
    internal: false,
    archivedAt: null,
    pendingReplacement: false,
    lifecycle: "idle",
    instanceId: "runtime-current",
    session: { usageCredential: read },
  };
  const rejected = [
    { internal: true },
    { archivedAt: "archived" },
    { pendingReplacement: true },
    { lifecycle: "initializing" },
    { lifecycle: "error" },
    { lifecycle: "closed" },
    { instanceId: undefined },
    { session: null },
  ];
  const agents = new Map<string, unknown>([
    [base.id, base],
    ["running", { ...base, id: "running", lifecycle: "running", instanceId: "runtime-running" }],
  ]);
  rejected.forEach((over, i) =>
    agents.set(`rejected-${i}`, {
      ...base,
      id: `rejected-${i}`,
      session: { usageCredential: deniedRead },
      ...over,
    }),
  );
  const manager = Object.create(AgentManager.prototype) as AgentManager;
  Object.defineProperty(manager, "agents", { value: agents });
  const rows = manager.listPooledUsageSessions();
  expect(
    rows.map(({ agentId, runtimeInstanceId, account }) => ({
      agentId,
      runtimeInstanceId,
      id: account.id,
      name: account.name,
    })),
  ).toEqual([
    {
      agentId: "current",
      runtimeInstanceId: "runtime-current",
      id: credential.accountId,
      name: "Captured",
    },
    {
      agentId: "running",
      runtimeInstanceId: "runtime-running",
      id: credential.accountId,
      name: "Captured",
    },
  ]);
  expect(read).toHaveBeenCalledTimes(2);
  expect(deniedRead).not.toHaveBeenCalled();
});

async function delayedAutomaticFailureFixture(emitResolution = true) {
  const workdir = mkdtempSync(join(tmpdir(), "f15-auto-completion-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const entered = deferred<void>(),
    released = deferred<void>(),
    completed = deferred<void>();
  const request = {
    id: "perm-f15",
    provider: "opencode",
    kind: "tool" as const,
    name: "mcp__docs__search",
  };
  let admitted = true,
    unknown = false,
    keepNative = false;
  const responses: unknown[] = [];
  const seen: AgentStreamEvent[] = [];
  const published: number[] = [];
  class DelayedSession extends TestAgentSession {
    nativePending = new Map<string, typeof request>();
    override getPendingPermissions() {
      if (unknown) throw Error("fixture snapshot unavailable");
      return [...this.nativePending.values()];
    }
    override async respondToPermission(id: string, response: unknown) {
      responses.push([id, response]);
      entered.resolve();
      await released.promise;
      if (!keepNative) this.nativePending.delete(id);
      if (emitResolution)
        this.pushEvent({
          type: "permission_resolved",
          provider: this.provider,
          requestId: id,
          resolution: { behavior: "allow" },
        });
      completed.resolve();
    }
    override describePersistence() {
      return {
        provider: this.provider,
        sessionId: this.id,
        metadata: { pending: [...this.nativePending.keys()] },
      };
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new DelayedSession(config);
    }
  })("opencode");
  const manager = new AgentManager({ clients: { opencode: client }, registry: storage, logger });
  manager.trustedPlugins.initializeKnownAgents([]);
  manager.trustedPlugins.registerV11("f15-trusted", true, (server) => {
    server.permissions.automatic(() => (admitted ? "allow" : "ask"));
  });
  const agent = await manager.createAgent({ provider: "opencode", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const session = agent.session as DelayedSession;
  // Start without initial native pending state, then issue the real held request.
  session.nativePending.clear();
  manager.subscribe(
    (event) => {
      if (event.type === "agent_stream") seen.push(event.event);
      if (event.type === "agent_state") published.push(event.agent.pendingPermissions.size);
    },
    { replayState: false },
  );
  return {
    manager,
    agent,
    session,
    request,
    responses,
    seen,
    published,
    storage,
    entered,
    released,
    completed,
    setAdmitted: (value: boolean) => {
      admitted = value;
    },
    setUnknown: (value: boolean) => {
      unknown = value;
    },
    setKeepNative: (value: boolean) => {
      keepNative = value;
    },
    replace() {
      const live = (manager as unknown as { agents: Map<string, ManagedAgent> }).agents.get(
        agent.id,
      )!;
      const replacement = new DelayedSession({ provider: "opencode", cwd: workdir });
      const replacementResponses: unknown[] = [];
      replacement.respondToPermission = async (id, response) => {
        replacementResponses.push([id, response]);
      };
      replacement.nativePending.set(request.id, { ...request, name: "replacement-request" });
      live.session = replacement;
      live.instanceId = randomUUID();
      live.runtimeInfo = { provider: "opencode", sessionId: replacement.id };
      live.pendingPermissions = new Map([
        [request.id, { ...request, name: "replacement-request" }],
      ]);
      live.persistence = replacement.describePersistence();
      return { replacement, replacementResponses };
    },
    ask() {
      session.nativePending.set(request.id, request);
      session.pushEvent({ type: "permission_requested", provider: "opencode", request });
    },
    fail() {
      session.pushEvent({
        type: "turn_failed",
        provider: "opencode",
        error: "fixture native failed",
      });
    },
    async close() {
      released.resolve();
      await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    },
  };
}

test.each([true, false])(
  "F15 automatic response failure overlap clears projection with resolution event=%s",
  async (emit) => {
    const f = await delayedAutomaticFailureFixture(emit);
    try {
      f.ask();
      await f.entered.promise;
      f.fail();
      await f.manager.flush();
      f.released.resolve();
      await f.completed.promise;
      await new Promise<void>((resolve) => setImmediate(resolve));
      await f.manager.flush();
      expect(f.session.getPendingPermissions()).toEqual([]);
      expect(f.manager.getAgent(f.agent.id)?.pendingPermissions.size).toBe(0);
      expect(f.responses).toEqual([[f.request.id, { behavior: "allow" }]]);
      expect(f.seen.filter((event) => event.type === "permission_resolved")).toEqual([]);
      expect(f.manager.getAgent(f.agent.id)?.persistence?.metadata?.pending).toEqual([]);
      expect((await f.storage.get(f.agent.id))?.persistence?.metadata?.pending).toEqual([]);
      expect(f.published.at(-1)).toBe(0);
    } finally {
      await f.close();
    }
  },
);

test.each([true, false])(
  "F15 held automatic completion cannot clear replacement with native event=%s",
  async (emit) => {
    const f = await delayedAutomaticFailureFixture(emit);
    try {
      f.ask();
      await f.entered.promise;
      f.fail();
      await f.manager.flush();
      const replaced = f.replace();
      f.released.resolve();
      await f.completed.promise;
      await new Promise<void>((r) => setImmediate(r));
      await f.manager.flush();
      // A late old-session event after completion must remain unable to mutate the new projection.
      f.session.pushEvent({
        type: "permission_resolved",
        provider: "opencode",
        requestId: f.request.id,
        resolution: { behavior: "allow" },
      });
      await f.manager.flush();
      expect(f.manager.getAgent(f.agent.id)?.pendingPermissions.get(f.request.id)?.name).toBe(
        "replacement-request",
      );
      expect(replaced.replacement.getPendingPermissions()).toHaveLength(1);
      expect(replaced.replacementResponses).toEqual([]);
      expect(f.responses).toHaveLength(1);
    } finally {
      await f.close();
    }
  },
);

test.each(["unknown", "still-pending"] as const)(
  "F15 successful automatic reply does not invent clearance when snapshot is %s",
  async (state) => {
    const f = await delayedAutomaticFailureFixture(false);
    try {
      f.setAdmitted(false);
      f.ask();
      await f.manager.flush();
      expect(f.manager.getAgent(f.agent.id)?.pendingPermissions.size).toBe(1);
      f.setAdmitted(true);
      f.ask();
      await f.entered.promise;
      f.setUnknown(state === "unknown");
      f.setKeepNative(state === "still-pending");
      f.fail();
      await f.manager.flush();
      f.released.resolve();
      await f.completed.promise;
      await new Promise<void>((r) => setImmediate(r));
      await f.manager.flush();
      expect(f.manager.getAgent(f.agent.id)?.pendingPermissions.size).toBe(1);
      expect(f.responses).toHaveLength(1);
      f.setUnknown(false);
      f.session.nativePending.delete(f.request.id);
      f.session.pushEvent({
        type: "permission_resolved",
        provider: "opencode",
        requestId: f.request.id,
        resolution: { behavior: "allow" },
      });
      await f.manager.flush();
      expect(f.manager.getAgent(f.agent.id)?.pendingPermissions.size).toBe(0);
      expect(f.responses).toHaveLength(1);
    } finally {
      await f.close();
    }
  },
);

test("F15 native-session change invalidates held completion even when SDK object is reused", async () => {
  const f = await delayedAutomaticFailureFixture(false);
  try {
    f.ask();
    await f.entered.promise;
    f.fail();
    await f.manager.flush();
    const live = (f.manager as unknown as { agents: Map<string, ManagedAgent> }).agents.get(
      f.agent.id,
    )!;
    live.runtimeInfo = { provider: "opencode", sessionId: "different-native-session" };
    live.pendingPermissions.set(f.request.id, { ...f.request, name: "new-native-request" });
    f.released.resolve();
    await f.completed.promise;
    await new Promise<void>((r) => setImmediate(r));
    await f.manager.flush();
    f.session.pushEvent({
      type: "permission_resolved",
      provider: "opencode",
      requestId: f.request.id,
      resolution: { behavior: "allow" },
    });
    await f.manager.flush();
    expect(f.manager.getAgent(f.agent.id)?.pendingPermissions.get(f.request.id)?.name).toBe(
      "new-native-request",
    );
    expect(f.responses).toHaveLength(1);
  } finally {
    await f.close();
  }
});

test("live context-only usage retains recorded counters without making them durable", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "usage-recorded-"));
  const client = new TestAgentClient();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    const session = agent.session as TestAgentSession;
    const recorded = {
      provider: "codex" as const,
      source: "codex-app-server-token-usage" as const,
      observedAt: "2026-10-04T00:00:00Z",
      latest: { scope: "unknown" as const, tokens: { inputNew: 70, cacheRead: 30 } },
    };
    session.pushEvent({
      type: "usage_updated",
      provider: "codex",
      usage: { recorded, inputTokens: 100 },
    });
    await manager.flush();
    session.pushEvent({
      type: "usage_updated",
      provider: "codex",
      usage: { contextWindowUsedTokens: 150 },
    });
    await manager.flush();
    expect(manager.getAgent(agent.id)?.lastUsage).toMatchObject({
      recorded,
      contextWindowUsedTokens: 150,
    });
  } finally {
    await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("usage session is a pure read of the live adapter and disappears on close", async () => {
  const descriptor = {
    provider: "claude",
    model: "opus",
    env: { HOME: "/fixture", CLAUDE_CONFIG_DIR: "/fixture/work" },
    sessionKey: "launch-1",
  };
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        usageSession() {
          return descriptor;
        }
      })(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  expect(manager.usageSession("missing")).toBeNull();
  const agent = await manager.createAgent({ provider: "codex", cwd: tmpdir() }, undefined, {
    workspaceId: undefined,
  });
  try {
    expect(manager.usageSession(agent.id)).toBe(descriptor);
    expect(manager.usageSession(agent.id)).toBe(descriptor);
  } finally {
    await manager.closeAgent(agent.id);
  }
  expect(manager.usageSession(agent.id)).toBeNull();
});

async function idleCleanupFixture() {
  const workdir = mkdtempSync(join(tmpdir(), "agent-idle-cleanup-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const entered = deferred<void>(),
    released = deferred<void>();
  let hold = false,
    fail = false,
    closed = 0;
  const session = new (class extends TestAgentSession {
    override async close(): Promise<void> {
      closed++;
      entered.resolve();
      if (hold) await released.promise;
      if (fail) throw new Error("Native close failed");
    }
  })({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
    labels: { owner: "orca-control", task: "fixture" },
  });
  const request = (archive = false) => {
    const current = manager.getAgent(agent.id) ?? agent;
    if (!current.instanceId) throw new Error("Expected owned runtime instance");
    return {
      agentId: agent.id,
      runtimeInstanceId: current.instanceId,
      updatedAt: current.updatedAt.toISOString(),
      lastUserMessageAt: current.lastUserMessageAt?.toISOString() ?? null,
      ...manager.trustedPlugins.sequence(agent.id),
      archive,
    };
  };
  return {
    manager,
    agent,
    storage,
    session,
    request,
    entered,
    released,
    hold: () => (hold = true),
    fail: () => (fail = true),
    closed: () => closed,
    async close() {
      fail = false;
      released.resolve();
      if (manager.getAgent(agent.id)?.session) await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    },
  };
}

test.each([false, true])(
  "idle cleanup keeps a closed session record (archive=%s)",
  async (archive) => {
    const f = await idleCleanupFixture();
    try {
      await f.manager.cleanupIdleAgent(f.request(archive));
      expect(f.closed()).toBe(1);
      const record = await f.storage.get(f.agent.id);
      expect(record?.lastStatus).toBe("closed");
      expect(Boolean(record?.archivedAt)).toBe(archive);
    } finally {
      await f.close();
    }
  },
);

test.each(["runtime", "input", "activity", "queued-run", "child"] as const)(
  "idle cleanup refuses changed %s before native close",
  async (change) => {
    const f = await idleCleanupFixture();
    try {
      const request = f.request();
      if (change === "runtime") request.runtimeInstanceId = "old-instance";
      if (change === "input") request.humanAt++;
      if (change === "activity") request.updatedAt = "2020-01-01T00:00:00Z";
      if (change === "queued-run") f.manager.streamAgent(f.agent.id, "new input");
      if (change === "child")
        await f.manager.createAgent({ provider: "codex", cwd: f.agent.cwd }, undefined, {
          workspaceId: undefined,
          labels: { [PARENT_AGENT_ID_LABEL]: f.agent.id },
        });
      await expect(f.manager.cleanupIdleAgent(request)).rejects.toThrow();
      expect(f.closed()).toBe(0);
    } finally {
      for (const child of f.manager.listAgents().filter((a) => a.id !== f.agent.id))
        await f.manager.closeAgent(child.id);
      await f.close();
    }
  },
);

test("idle cleanup keeps a runtime whose provider subagent is still running", async () => {
  const f = await idleCleanupFixture();
  try {
    f.session.pushEvent({
      type: "provider_subagent",
      provider: "codex",
      event: {
        type: "upsert",
        id: "background-child",
        title: "Background child",
        status: "running",
      },
    });
    await vi.waitFor(() => expect(f.manager.listProviderSubagents(f.agent.id)).toHaveLength(1));
    await expect(f.manager.cleanupIdleAgent(f.request())).rejects.toThrow(/owned work/);
    expect(f.closed()).toBe(0);
  } finally {
    await f.close();
  }
});

test("idle cleanup reserves the runtime across native shutdown", async () => {
  const f = await idleCleanupFixture();
  try {
    f.hold();
    const cleanup = f.manager.cleanupIdleAgent(f.request());
    await f.entered.promise;
    expect(() => f.manager.streamAgent(f.agent.id, "input while closing")).toThrow(/cleanup/);
    f.released.resolve();
    await cleanup;
    expect(f.closed()).toBe(1);
  } finally {
    await f.close();
  }
});

test("idle cleanup failure retains the runtime and releases its reservation", async () => {
  const f = await idleCleanupFixture();
  try {
    f.fail();
    await expect(f.manager.cleanupIdleAgent(f.request())).rejects.toThrow(/Native close failed/);
    expect(f.manager.getAgent(f.agent.id)?.session).toBe(f.agent.session);
    expect(() => f.manager.streamAgent(f.agent.id, "input after failed cleanup")).not.toThrow();
  } finally {
    await f.close();
  }
});

test.each([false, true])(
  "MCP label filtering applies to new sessions, including native tools (%s)",
  async (native) => {
    const directory = mkdtempSync(join(tmpdir(), "agent-mcp-labels-"));
    const launches: Array<{ config: AgentSessionConfig; context?: AgentLaunchContext }> = [];
    const catalog: PaseoToolCatalog = {
      tools: new Map(),
      getTool: () => undefined,
      executeTool: async () => {
        throw new Error("No fixture tool");
      },
    };
    class CaptureClient extends TestAgentClient {
      override readonly capabilities = {
        ...TEST_CAPABILITIES,
        supportsMcpServers: true,
        supportsNativePaseoTools: native,
      };
      override async createSession(
        config: AgentSessionConfig,
        context?: AgentLaunchContext,
      ): Promise<AgentSession> {
        launches.push({ config, context });
        return new McpCapableTestAgentSession(config);
      }
    }
    const manager = new AgentManager({
      clients: { codex: new CaptureClient() },
      logger,
      registry: new AgentStorage(join(directory, "agents"), logger),
      mcpBaseUrl: "http://127.0.0.1:1/mcp/agents",
      paseoToolCatalogFactory: () => catalog,
    });
    const create = (labels?: Record<string, string>) =>
      manager.createAgent(
        {
          provider: "codex",
          cwd: directory,
          mcpServers: { external: { type: "stdio", command: "fixture-mcp" } },
        },
        undefined,
        { labels },
      );
    const injected = (index: number) =>
      native
        ? launches[index]!.context?.paseoTools !== undefined
        : launches[index]!.config.mcpServers?.paseo !== undefined;
    try {
      await create();
      expect(injected(0)).toBe(true);
      manager.setMcpInjectLabels({ "fulcra.mcp": "on" });
      await create({ "fulcra.mcp": "on" });
      await create();
      await create({ "fulcra.mcp": "off" });
      expect(injected(1)).toBe(true);
      expect(injected(2)).toBe(false);
      expect(injected(3)).toBe(false);
      expect(launches[2]!.config.mcpServers).toEqual({
        external: { type: "stdio", command: "fixture-mcp" },
      });
      expect(injected(0)).toBe(true);
      manager.setMcpInjectLabels({});
      await create();
      expect(injected(4)).toBe(true);
      manager.setPaseoToolsEnabled(false);
      await create({ "fulcra.mcp": "on" });
      expect(injected(5)).toBe(false);
    } finally {
      for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
      await manager.flushForShutdown();
      rmSync(directory, { recursive: true, force: true });
    }
  },
);

// FU-153 uses real storage. A refusal must precede cancellation and all archive effects.
test.each([
  "lead",
  "owner",
  "ledger",
  "worker",
  "qualified-worker",
  "report",
  "unknown",
  "attention",
  "automation",
  "stored",
  "ledger-unreadable",
  "queue-unreadable",
])("FU-153 refuses unsafe %s archive without changing records", async (kind) => {
  const workdir = mkdtempSync(join(tmpdir(), "archive-safety-"));
  const ledger = join(workdir, "ledgers");
  mkdirSync(join(ledger, "fixture"), { recursive: true });
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: ledger,
    archiveServerId: "fixture-host",
  });
  registerArchiveReportCount(manager, () => {
    if (kind === "unknown") return null;
    return kind === "report" ? 1 : 0;
  });
  try {
    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Fixture lead" },
      undefined,
      {
        workspaceId: undefined,
        labels:
          kind === "ledger"
            ? {}
            : { "fulcra.role": kind === "owner" ? "planning" : "orchestration" },
      },
    );
    if (kind === "ledger")
      writeFileSync(
        join(ledger, "fixture", "OPEN-ITEMS.md"),
        "| FX-1 | Work | FIX | Fixture lead | OPEN | | |\n",
      );
    if (kind === "worker" || kind === "qualified-worker")
      await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
        labels: { "fulcra.role": "implementation", "fulcra.reports-to": agent.id },
      });
    if (kind === "attention") {
      const record = (await storage.get(agent.id))!;
      await storage.upsert({ ...record, requiresAttention: true, attentionReason: "finished" });
    }
    if (kind === "stored") await manager.closeAgent(agent.id);
    if (kind === "ledger-unreadable") mkdirSync(join(ledger, "fixture", "OPEN-ITEMS.md"));
    if (kind === "queue-unreadable") writeFileSync(storage.heldMessagesPath, "invalid queue");
    const before = await storage.get(agent.id);
    const cancel = vi.spyOn(manager, "cancelAgentRun");
    const run = () =>
      archiveSafetyCommand({ agentManager: manager, agentStorage: storage, logger }, agent.id);
    if (["worker", "qualified-worker", "report", "unknown", "attention"].includes(kind)) {
      await expect(
        manager.trustedPlugins.rpc(undefined, () => manager.withArchiveConfirmation(agent.id, run)),
      ).rejects.toThrow("Archive refused");
    } else if (kind === "ledger-unreadable" || kind === "queue-unreadable") {
      await expect(run()).rejects.toThrow();
    } else if (kind === "automation") {
      await expect(
        manager.trustedPlugins.agentInput(async () =>
          manager.withArchiveConfirmation(agent.id, run),
        ),
      ).rejects.toThrow("confirmation");
    } else if (kind === "ledger") await expect(run()).rejects.toThrow("ledger close fixture FX-1");
    else await expect(run()).rejects.toThrow("Confirm in the app");
    expect(await storage.get(agent.id)).toEqual(before);
    expect(cancel).not.toHaveBeenCalled();
    expect(client.archivedHandles).toHaveLength(0);
  } finally {
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-153 confirmed archive preserves unrelated leads and owners with old parent labels", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "archive-cascade-safety-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
    archiveLedgerDirectory: join(workdir, "ledgers"),
  });
  registerArchiveReportCount(manager, () => 0);
  try {
    const lead = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
      labels: { "fulcra.role": "orchestration" },
    });
    for (const role of ["planning", "orchestration", "implementation"]) {
      await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
        labels: {
          "fulcra.role": role,
          [PARENT_AGENT_ID_LABEL]: lead.id,
          "fulcra.reports-to": "another-lead",
        },
      });
    }
    await manager.trustedPlugins.rpc(undefined, () =>
      manager.withArchiveConfirmation(lead.id, () => manager.archiveAgent(lead.id)),
    );
    const records = await storage.list();
    expect(records.filter((record) => record.archivedAt).map((record) => record.id)).toEqual([
      lead.id,
    ]);
  } finally {
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-153 restore publishes the original record and native failure keeps its archive mark", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "archive-restore-state-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: join(workdir, "ledgers"),
  });
  const updates: AgentManagerEvent[] = [];
  manager.subscribe((event) => updates.push(event));
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
      labels: { retained: "yes" },
    });
    await manager.archiveAgent(agent.id);
    const archived = (await storage.get(agent.id))!;
    client.unarchiveFailure = new Error("Native restore failed");
    await expect(
      manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(agent.id)),
    ).rejects.toThrow("Native restore failed");
    expect(await storage.get(agent.id)).toEqual(archived);
    client.unarchiveFailure = null;
    updates.length = 0;
    await manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(agent.id));
    expect(updates).toContainEqual(
      expect.objectContaining({
        type: "agent_state",
        agent: expect.objectContaining({ id: agent.id, archivedAt: null }),
      }),
    );
    const [first, second] = await Promise.all([
      ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger }),
      ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger }),
    ]);
    expect(first.id).toBe(agent.id);
    expect(second.id).toBe(agent.id);
    expect(await storage.list()).toHaveLength(1);
    expect((await storage.get(agent.id))?.labels).toEqual({ retained: "yes" });
  } finally {
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-153 restore refuses an archived original when a duplicate record remains active", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "archive-duplicate-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: join(workdir, "ledgers"),
  });
  try {
    const original = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.archiveAgent(original.id);
    const before = (await storage.get(original.id))!;
    await storage.upsert({ ...before, id: randomUUID(), archivedAt: null });
    await expect(
      manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(original.id)),
    ).rejects.toThrow("another live record");
    expect(await storage.get(original.id)).toEqual(before);
    expect(client.unarchivedHandles).toHaveLength(0);
    expect(await storage.list()).toHaveLength(2);
  } finally {
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-153 concurrent explicit restores cannot activate archived duplicate records", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "archive-duplicate-race-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: join(workdir, "ledgers"),
  });
  try {
    const original = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.archiveAgent(original.id);
    const duplicate = randomUUID();
    await storage.upsert({ ...(await storage.get(original.id))!, id: duplicate });
    const outcomes = await Promise.allSettled([
      manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(original.id)),
      manager.trustedPlugins.rpc(undefined, () => manager.unarchiveSnapshot(duplicate)),
    ]);
    expect(outcomes.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(outcomes.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect((await storage.list()).filter((record) => !record.archivedAt)).toHaveLength(1);
    expect(client.unarchivedHandles).toHaveLength(1);
  } finally {
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each(["lead", "owner", "planning", "orchestration", "prime", "main-assistant", "ledger"])(
  "FU-168 protected %s restore needs human confirmation before native effects",
  async (role) => {
    const workdir = mkdtempSync(join(tmpdir(), "protected-restore-"));
    const ledger = join(workdir, "ledgers");
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const client = new NativeArchiveRecordingClient();
    const manager = new AgentManager({
      clients: { codex: client },
      registry: storage,
      logger,
      archiveLedgerDirectory: ledger,
    });
    try {
      const labels: Record<string, string> = {};
      if (role === "main-assistant") labels["fulcra.seat"] = role;
      else if (role !== "ledger") labels["fulcra.role"] = role;
      const agent = await manager.createAgent(
        { provider: "codex", cwd: workdir, title: "Fixture protected" },
        undefined,
        {
          workspaceId: undefined,
          labels: {},
        },
      );
      await manager.setLabels(agent.id, labels);
      if (role === "ledger") {
        mkdirSync(join(ledger, "fixture"), { recursive: true });
        writeFileSync(
          join(ledger, "fixture", "OPEN-ITEMS.md"),
          "| FX-1 | Work | FIX | Fixture protected | OPEN | | |\n",
        );
      }
      await manager.closeAgent(agent.id);
      await storage.upsert({
        ...(await storage.get(agent.id))!,
        archivedAt: new Date().toISOString(),
      });
      const before = (await storage.get(agent.id))!;
      await expect(manager.unarchiveSnapshot(agent.id)).rejects.toThrow("Confirm in the app");
      await expect(manager.unarchiveSnapshotByHandle(before.persistence!)).rejects.toThrow(
        "Confirm in the app",
      );
      await expect(manager.withUnarchivedSnapshot(agent.id, async () => "loaded")).rejects.toThrow(
        "Confirm in the app",
      );
      await expect(
        manager.trustedPlugins.agentInput(() => manager.unarchiveSnapshot(agent.id)),
      ).rejects.toThrow("Confirm in the app");
      const restore = () => manager.unarchiveSnapshot(agent.id);
      const confirmRestore = () => manager.withRestoreConfirmation(agent.id, restore);
      await expect(
        manager.withAgentCaller("fixture-caller", () =>
          manager.trustedPlugins.rpc(undefined, async () => confirmRestore()),
        ),
      ).rejects.toThrow("confirmation from the app");
      expect(await storage.get(agent.id)).toEqual(before);
      expect(client.unarchivedHandles).toHaveLength(0);
      await manager.trustedPlugins.rpc(undefined, () =>
        manager.withRestoreConfirmation(agent.id, () => manager.unarchiveSnapshot(agent.id)),
      );
      expect((await storage.get(agent.id))?.archivedAt).toBeNull();
      expect(client.unarchivedHandles).toHaveLength(1);
    } finally {
      for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("quiet reconnect loads a dormant session with the same history, owner and workspace and no model turn", async () => {
  const f = await quietMcpFixture();
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    await f.manager.closeAgent(f.created.id);
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    expect(state).toMatchObject({ lifecycle: "closed" });
    const result = await f.manager.refreshAgentMcp({
      agentId: f.created.id,
      expected: {
        provider: state!.provider,
        sessionId: state!.sessionId!,
        configRevision: state!.configRevision,
      },
      changes: {},
      reconnect: true,
    });
    expect(result).toMatchObject({ outcome: "refreshed", state: { lifecycle: "idle" } });
    const after = f.manager.getAgent(f.created.id)!;
    expect(after).toMatchObject({
      id: f.created.id,
      persistence: f.created.persistence,
      owner: f.created.owner,
      workspaceId: f.created.workspaceId,
      labels: f.created.labels,
    });
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    expect(f.client.sessions[1].startCount).toBe(0);
    expect(f.client.sessions[1].historyCount).toBe(0);
  } finally {
    await f.cleanup();
  }
});

test("dormant quiet reconnect refuses stale state and revoked authority before loading", async () => {
  const admission = { revision: "live", allowed: true };
  const f = await quietMcpFixture({ mcpRefreshAdmission: () => admission });
  try {
    await f.manager.closeAgent(f.created.id);
    const state = await f.manager.getAgentMcpRefreshState(f.created.id);
    const input = {
      agentId: f.created.id,
      expected: {
        provider: state!.provider,
        sessionId: state!.sessionId!,
        configRevision: state!.configRevision,
      },
      changes: {},
      reconnect: true,
    };
    expect(
      await f.manager.refreshAgentMcp({
        ...input,
        expected: { ...input.expected, configRevision: "stale" },
      }),
    ).toMatchObject({ outcome: "refused", reason: "stale" });
    admission.allowed = false;
    expect(await f.manager.refreshAgentMcp(input)).toMatchObject({
      outcome: "refused",
      reason: "stale",
    });
    expect(f.client.sessions).toHaveLength(1);
  } finally {
    await f.cleanup();
  }
});

test.each(["refresh", "rotation"] as const)(
  "computer-use grants survive quiet MCP %s",
  async (kind) => {
    const f = await quietMcpFixture({
      creationLabels: { "computerUse.allowApps": '["Simulator"]' },
      mcpRefreshAdmission: () => ({
        revision: "app-job",
        allowed: true,
        contextRotationAllowed: true,
      }),
    });
    try {
      const key = JSON.stringify(["Simulator", "test.simulator"]);
      const active = f.manager.getAgent(f.created.id)!;
      const persistence = active.persistence!;
      const updated = {
        ...persistence,
        metadata: { ...persistence.metadata, computerUseDecisions: { [key]: "accept" } },
      };
      // The provider owns this opaque state. The manager must carry it through replacement.
      f.client.sessions[0].describePersistence = () => updated;
      f.client.launchContexts[0]!.computerUsePolicy!.changed(f.client.sessions[0]);
      await f.manager.flush();
      expect(
        (await f.storage.get(f.created.id))?.persistence?.metadata?.computerUseDecisions,
      ).toEqual({ [key]: "accept" });
      const state = await f.manager.getAgentMcpRefreshState(f.created.id);
      const expected = {
        provider: state!.provider,
        sessionId: state!.sessionId!,
        configRevision: state!.configRevision,
      };
      const result =
        kind === "refresh"
          ? await f.manager.refreshAgentMcp({ ...f.input, expected })
          : await f.manager.rotateAgentContext(
              { agentId: f.created.id, rotationId: randomUUID(), expected },
              () => {},
            );
      expect(result.outcome).toBe(kind === "refresh" ? "refreshed" : "rotated");
      expect(f.client.createdConfigs.at(-1)?.computerUse).toEqual({
        allowApps: ["Simulator"],
        decisions: { [key]: "accept" },
      });
      expect(f.client.sessions.map((session) => session.startCount)).toEqual([0, 0]);
    } finally {
      await f.cleanup();
    }
  },
);

test("computer-use answers and app labels survive a cold registry resume", async () => {
  const f = await quietMcpFixture({ creationLabels: { "computerUse.allowApps": '["Simulator"]' } });
  const cold = new AgentManager({
    clients: { codex: f.client },
    registry: f.storage,
    logger,
    providerDefinitions: {
      codex: {
        enabled: true,
        validateOptions: (value) => value,
        applyToolPolicy: (value) => value,
      },
    },
  });
  try {
    const key = JSON.stringify(["Simulator", "test.simulator"]);
    const handle = f.created.persistence!;
    const saved = {
      ...handle,
      metadata: { ...handle.metadata, computerUseDecisions: { [key]: "accept" } },
    };
    f.client.sessions[0].describePersistence = () => saved;
    f.client.launchContexts[0]!.computerUsePolicy!.changed(f.client.sessions[0]);
    await f.manager.flush();
    await f.manager.closeAgent(f.created.id);
    const resumed = await ensureAgentLoaded(f.created.id, {
      agentManager: cold,
      agentStorage: f.storage,
      logger,
    });
    expect(resumed.persistence?.metadata?.computerUseDecisions).toEqual({ [key]: "accept" });
    expect(f.client.resumeOverrides.at(-1)?.computerUse?.allowApps).toEqual(["Simulator"]);
    await cold.closeAgent(f.created.id);
    await expect(
      cold.updateAgentMetadata(f.created.id, { labels: { "computerUse.allowApps": '["Notes"]' } }),
    ).rejects.toThrow("fixed at job creation");
    await cold.archiveSnapshot(f.created.id);
    await expect(
      cold.unarchiveSnapshot(f.created.id, { labels: { "computerUse.allowApps": '["Notes"]' } }),
    ).rejects.toThrow("fixed at job creation");
    expect((await f.storage.get(f.created.id))?.archivedAt).toEqual(expect.any(String));
  } finally {
    await cold.closeAgent(f.created.id);
    await f.cleanup();
  }
});

test("computer-use malformed stored labels fail closed without blocking cold load", async () => {
  const f = await quietMcpFixture();
  const cold = new AgentManager({
    clients: { codex: f.client },
    registry: f.storage,
    logger,
    providerDefinitions: {
      codex: {
        enabled: true,
        validateOptions: (value) => value,
        applyToolPolicy: (value) => value,
      },
    },
  });
  try {
    await f.manager.closeAgent(f.created.id);
    const record = (await f.storage.get(f.created.id))!;
    await f.storage.upsert({
      ...record,
      labels: { ...record.labels, "computerUse.allowApps": "legacy invalid value" },
    });
    const resumed = await ensureAgentLoaded(f.created.id, {
      agentManager: cold,
      agentStorage: f.storage,
      logger,
    });
    expect(resumed.id).toBe(f.created.id);
    expect(f.client.resumeOverrides.at(-1)?.computerUse).toBeUndefined();
  } finally {
    await cold.closeAgent(f.created.id);
    await f.cleanup();
  }
});

test("lead preset refresh retains identity, history and notice labels without starting a turn", async () => {
  const f = await quietMcpFixture({ creationLabels: { "fulcra.mcp": "lead" } });
  try {
    const before = await f.timeline.fetchCommitted(f.created.id);
    await f.manager.setLabels(f.created.id, { "fulcra.mcp.groups": "terminals" });
    expect(f.manager.getPaseoToolPolicy(f.created.id)?.allowedTools).toHaveLength(17);
    expect(f.manager.getPaseoToolPolicy(f.created.id)?.allowedTools).toContain("create_terminal");
    expect(f.client.sessions[0].closeCount).toBe(1);
    expect(f.client.sessions[1].startCount).toBe(0);
    expect(f.client.sessions[1].historyCount).toBe(0);
    expect(f.manager.getAgent(f.created.id)?.persistence?.sessionId).toBe(
      f.input.expected.sessionId,
    );
    expect(await f.timeline.fetchCommitted(f.created.id)).toEqual(before);
    expect((await f.storage.get(f.created.id))?.labels).toMatchObject({
      keep: "yes",
      "fulcra.mcp": "lead",
      "fulcra.mcp.groups": "terminals",
    });
  } finally {
    await f.cleanup();
  }
});

test.each(["turn", "permission", "child"])(
  "lead preset refuses a policy swap with an active %s",
  async (kind) => {
    const f = await quietMcpFixture({ creationLabels: { "fulcra.mcp": "lead" } });
    try {
      let pending: AsyncGenerator<AgentStreamEvent> | undefined;
      if (kind === "turn") pending = f.manager.streamAgent(f.created.id, "fixture turn");
      if (kind === "permission")
        f.client.sessions[0].pushEvent({
          type: "permission_requested",
          provider: "codex",
          request: {
            id: "policy-permission",
            provider: "codex",
            kind: "tool",
            name: "fixture read",
          },
        });
      if (kind === "child")
        f.client.sessions[0].pushEvent({
          type: "provider_subagent",
          provider: "codex",
          event: { type: "upsert", id: "policy-child", title: "Fixture child", status: "running" },
        });
      await new Promise<void>((resolve) => setImmediate(resolve));
      await expect(
        f.manager.setLabels(f.created.id, { "fulcra.mcp.groups": "terminals" }),
      ).rejects.toThrow("quiet");
      expect(f.client.sessions[0].closeCount).toBe(0);
      expect((await f.storage.get(f.created.id))?.labels?.["fulcra.mcp.groups"]).toBeUndefined();
      expect(f.manager.getPaseoToolPolicy(f.created.id)?.allowedTools).toHaveLength(12);
      if (pending) await drainAsyncGenerator(pending);
    } finally {
      await f.cleanup();
    }
  },
);

test("lead preset retains its original catalog and launch origin when host authority changes during preparation", async () => {
  const preparing = deferred<void>();
  const release = deferred<void>();
  const admission = { revision: "original", allowed: true };
  const directory = mkdtempSync(join(tmpdir(), "lean-origin-"));
  const f = await quietMcpFixture({
    creationLabels: { "fulcra.mcp": "lead" },
    reportRegistryFile: join(directory, "reports.json"),
    mcpRefreshAdmission: () => admission,
    pluginLifecycle: {
      emit: () => {},
      before: async (_hook: string, request: { reason?: string }) => {
        if (request.reason === "refresh") {
          preparing.resolve();
          await release.promise;
        }
        return request;
      },
    } as unknown as AgentManagerOptions["pluginLifecycle"],
  });
  const launches = Reflect.get(f.manager, "reportLaunches") as Map<string, unknown>;
  const originalLaunch = launches.get(f.created.id);
  try {
    const operation = f.manager.setLabels(f.created.id, { "fulcra.mcp.groups": "browser" });
    await preparing.promise;
    admission.allowed = false;
    admission.revision = "revoked";
    release.resolve();
    await expect(operation).rejects.toThrow("owned session");
    expect(f.client.sessions[0].closeCount).toBe(0);
    expect(launches.get(f.created.id)).toBe(originalLaunch);
    expect(f.manager.getPaseoToolPolicy(f.created.id)?.allowedTools).toHaveLength(12);
    expect((await f.storage.get(f.created.id))?.labels?.["fulcra.mcp.groups"]).toBeUndefined();
  } finally {
    release.resolve();
    await f.cleanup();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("lead preset close failure retains the writer and does not open a replacement", async () => {
  const f = await quietMcpFixture({ creationLabels: { "fulcra.mcp": "lead" } });
  try {
    f.client.sessions[0].failClose = true;
    await expect(
      f.manager.setLabels(f.created.id, { "fulcra.mcp.groups": "terminals" }),
    ).rejects.toThrow();
    expect(f.client.sessions).toHaveLength(1);
    expect(f.manager.getAgent(f.created.id)?.session).toBe(f.client.sessions[0]);
    expect((await f.storage.get(f.created.id))?.labels?.["fulcra.mcp.groups"]).toBeUndefined();
    f.client.sessions[0].failClose = false;
  } finally {
    await f.cleanup();
  }
});

test.each([
  { "fulcra.mcp": "lead", "fulcra.mcp.groups": "unknown" },
  { "fulcra.mcp": "on", "fulcra.mcp.groups": "browser" },
])("unarchive refuses invalid tool selection before changing saved state: %s", async (labels) => {
  const f = await quietMcpFixture();
  try {
    await f.manager.archiveAgent(f.created.id);
    const before = await f.storage.get(f.created.id);
    await expect(f.manager.unarchiveSnapshot(f.created.id, { labels })).rejects.toThrow();
    expect(await f.storage.get(f.created.id)).toEqual(before);
  } finally {
    await f.cleanup();
  }
});

test("waitForAgentEvent waits through pending admission and removes its subscription", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-pending-event-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const entered = deferred<void>(),
    releaseStart = deferred<void>(),
    releaseFinish = deferred<void>();
  class PendingSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      entered.resolve();
      await releaseStart.promise;
      const turnId = "pending-event-turn";
      void (async () => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        await releaseFinish.promise;
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      })();
      return { turnId };
    }
  }
  class PendingClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new PendingSession(config);
    }
  }
  const manager = new AgentManager({
    clients: { codex: new PendingClient() },
    registry: storage,
    logger,
  });
  let id: string | null = null;
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    id = agent.id;
    await startAgentRun(manager, id, "fixture", logger);
    await entered.promise;
    expect(manager.getAgent(id)?.lifecycle).toBe("idle");
    const before = manager.subscriptionCount();
    let resolved = false;
    const waited = manager.waitForAgentEvent(id).then((result) => {
      resolved = true;
      return result;
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(resolved).toBe(false);
    releaseStart.resolve();
    await manager.waitForAgentRunStart(id);
    expect(resolved).toBe(false);
    releaseFinish.resolve();
    expect((await waited).status).toBe("idle");
    expect(manager.subscriptionCount()).toBe(before);
  } finally {
    releaseStart.resolve();
    releaseFinish.resolve();
    if (id) await manager.closeAgent(id).catch(() => undefined);
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-339: computer-use observations retain identity and distinguish eligibility from consent", async () => {
  const f = await quietMcpFixture();
  try {
    const audit = vi.spyOn(
      (f.manager as unknown as { logger: ReturnType<typeof createTestLogger> }).logger,
      "info",
    );
    const policy = f.client.launchContexts[0]!.computerUsePolicy!;
    const session = f.client.sessions[0];
    const request = {
      id: "app-request",
      provider: "codex",
      name: "CodexMcpElicitation",
      kind: "tool" as const,
      metadata: { threadId: session.id },
    };
    for (const action of ["accept", "decline"] as const) {
      policy.decision!(session, request, {
        action,
        source: "remembered",
        app: "Example App",
        bundleId: "example.app",
        serverName: "cua_repl",
      });
      expect(audit).toHaveBeenCalledWith(
        expect.objectContaining({
          agentId: f.created.id,
          sessionId: session.id,
          requestId: "app-request",
          tool: "CodexMcpElicitation",
          decision: action === "accept" ? "allow" : "deny",
          rule: "computer-use-remembered",
          target: expect.objectContaining({ app: "Example App", bundleId: "example.app" }),
        }),
        "Computer Use consent decision",
      );
    }
    vi.spyOn(f.manager.trustedPlugins, "automaticPermission").mockReturnValue(false);
    expect(policy.approve(session, request)).toBe(false);
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ decision: "defer", rule: "computer-use-policy" }),
      "Computer Use automatic approval refused",
    );
  } finally {
    await f.cleanup();
  }
});

test.each([false, true])(
  "FU-360 archive refusal names owned rows and their repair with attention %s",
  async (attention) => {
    const workdir = mkdtempSync(join(tmpdir(), "archive-ledger-reason-"));
    const ledger = join(workdir, "ledgers");
    mkdirSync(join(ledger, "fixture"), { recursive: true });
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const client = new NativeArchiveRecordingClient();
    const manager = new AgentManager({
      clients: { codex: client },
      registry: storage,
      logger,
      archiveLedgerDirectory: ledger,
    });
    registerArchiveReportCount(manager, () => 0);
    try {
      const agent = await manager.createAgent(
        { provider: "codex", cwd: workdir, title: "Finished worker" },
        undefined,
        {},
      );
      writeFileSync(
        join(ledger, "fixture", "OPEN-ITEMS.md"),
        "| FX-1 | Work | FIX | Finished worker | OPEN | | |\n",
      );
      if (attention)
        await storage.upsert({
          ...(await storage.get(agent.id))!,
          requiresAttention: true,
          attentionReason: "finished",
        });
      const before = await storage.get(agent.id);
      await expect(
        archiveSafetyCommand({ agentManager: manager, agentStorage: storage, logger }, agent.id),
      ).rejects.toThrow("ledger close fixture FX-1");
      await expect(
        archiveSafetyCommand({ agentManager: manager, agentStorage: storage, logger }, agent.id),
      ).rejects.toThrow("ledger set fixture FX-1 --owner");
      expect(await storage.get(agent.id)).toEqual(before);
      expect(client.archivedHandles).toHaveLength(0);
    } finally {
      for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test.each([
  "normal",
  "confirmed",
  "transfer",
  "wrong-lead",
  "lead",
  "project-owner",
  "report",
  "message",
  "failure",
])("FU-370 archive ledger ownership: %s", async (mode) => {
  const workdir = mkdtempSync(join(tmpdir(), "archive-ledger-transfer-"));
  const ledger = join(workdir, "ledgers");
  mkdirSync(join(ledger, "fixture"), { recursive: true });
  const file = join(ledger, "fixture", "OPEN-ITEMS.md");
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: ledger,
  });
  registerArchiveReportCount(manager, () => (mode === "report" ? 1 : 0));
  let releaseMessage: (() => void) | undefined;
  try {
    const lead = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Fixture lead" },
      undefined,
      { labels: { "fulcra.role": "orchestration" } },
    );
    const worker = await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
        title: mode === "project-owner" ? "fixture" : "Finished worker",
      },
      undefined,
      {
        labels: {
          "fulcra.reports-to": mode === "wrong-lead" ? "another-lead" : lead.id,
          ...(mode === "lead" ? { "fulcra.role": "orchestration" } : {}),
        },
      },
    );
    const original = `| FX-1 | Work | FIX | ${mode === "project-owner" ? "fixture" : "Finished worker"} | OPEN | retained evidence | retained source |\n`;
    writeFileSync(file, original);
    if (mode === "message")
      heldSendsFor(manager, logger).hold(
        worker.id,
        () =>
          new Promise<void>((resolve) => {
            releaseMessage = resolve;
          }),
      );
    if (mode === "failure") mkdirSync(`${file}.lock`);
    const run = () =>
      archiveSafetyCommand({ agentManager: manager, agentStorage: storage, logger }, worker.id);
    if (mode === "normal" || mode === "transfer") {
      const offer = await manager.archiveLedgerTransferOffer(worker.id);
      expect(offer).toContain("FX-1");
      expect(offer).toContain(`Transfer and archive: fulcra archive ${worker.id} --force.`);
      expect(readFileSync(file, "utf8")).toBe(original);
    }
    if (mode === "normal") await expect(run()).rejects.toThrow("ledger close fixture FX-1");
    else if (mode === "confirmed") {
      await expect(
        manager.trustedPlugins.rpc(undefined, () =>
          manager.withArchiveConfirmation(worker.id, run),
        ),
      ).rejects.toThrow("ledger close fixture FX-1");
      expect((await storage.get(worker.id))?.archivedAt).toBeFalsy();
      expect(readFileSync(file, "utf8")).toBe(original);
    } else if (mode === "transfer") {
      const result = await manager.withAgentCaller(lead.id, () =>
        manager.withArchiveLedgerTransfer(worker.id, run),
      );
      expect(result.transferredLedgerItems).toEqual(["fixture/FX-1"]);
      expect((await storage.get(worker.id))?.archivedAt).toEqual(expect.any(String));
      const text = readFileSync(file, "utf8");
      expect(text).toContain(`Fixture lead (${lead.id.slice(0, 8)})`);
      expect(text).toContain("moved from 'Finished worker' at archive");
      expect(text).toContain("retained evidence | retained source");
    } else {
      await expect(
        manager.withAgentCaller(lead.id, () => manager.withArchiveLedgerTransfer(worker.id, run)),
      ).rejects.toThrow();
      expect((await storage.get(worker.id))?.archivedAt).toBeFalsy();
      expect(readFileSync(file, "utf8")).toBe(original);
      expect(client.archivedHandles).toHaveLength(0);
    }
  } finally {
    releaseMessage?.();
    heldSendsFor(manager, logger).close();
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

async function archiveReviewFixture(mode: string) {
  const workdir = mkdtempSync(join(tmpdir(), "archive-review-"));
  const ledger = join(workdir, "ledgers");
  mkdirSync(join(ledger, "fixture"), { recursive: true });
  const file = join(ledger, "fixture", "OPEN-ITEMS.md");
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new NativeArchiveRecordingClient();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    archiveLedgerDirectory: ledger,
  });
  registerArchiveReportCount(manager, () => 0);
  let transferSpy: { mockRestore(): void } | undefined;
  const cleanup = async () => {
    transferSpy?.mockRestore();
    for (const agent of manager.listAgents()) await manager.closeAgent(agent.id);
    await manager.flush();
    rmSync(workdir, { recursive: true, force: true });
  };
  try {
    const lead = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Fixture lead" },
      undefined,
      { labels: { "fulcra.role": "orchestration" } },
    );
    const projectLabels = ["worker-project-labels", "lead-project-labels"].includes(mode);
    const title =
      mode === "unique-title-with-date" ? "Finished worker 20261019" : "Finished worker";
    const worker = await manager.createAgent(
      { provider: "codex", cwd: workdir, title },
      undefined,
      {
        labels: {
          "fulcra.reports-to": lead.id,
          ...(mode === "lead-project-labels" ? { "fulcra.role": "orchestration" } : {}),
          ...(projectLabels ? { project: "fixture", "fulcra.project": "fixture" } : {}),
        },
      },
    );
    let owner = projectLabels ? "fixture" : title;
    if (
      [
        "co-owned",
        "co-owned-full-id",
        "same-title",
        "same-title-archived",
        "same-title-short-id",
      ].includes(mode)
    ) {
      const other = await manager.createAgent(
        { provider: "codex", cwd: workdir, title: "Finished worker" },
        undefined,
        {},
      );
      if (mode === "co-owned")
        owner = `First worker (${worker.id.slice(0, 8)}), Second worker (${other.id.slice(0, 8)}) ...`;
      if (mode === "co-owned-full-id")
        owner = `First worker (${worker.id.slice(0, 8)}), Second worker ${other.id}`;
      if (mode === "same-title-short-id") owner = `Worker (${worker.id.slice(0, 8)})`;
      if (mode === "same-title-archived")
        await storage.upsert({
          ...(await storage.get(other.id))!,
          archivedAt: new Date().toISOString(),
        });
    }
    if (mode === "sole-short-id") owner = `Worker (${worker.id.slice(0, 8)})`;
    if (mode === "sole-full-id") owner = worker.id;
    if (mode === "sole-parenthesized-full-id") owner = `Worker (${worker.id})`;
    if (mode === "named-co-owner")
      owner = `Step-6 mini coder (${worker.id.slice(0, 8)}) + B2 (the 9 cards)`;
    const partial = ["partial-failure", "partial-throw"].includes(mode);
    const original =
      `| FX-1 | Work | FIX | ${owner} | ${mode === "lowercase-done" ? "done" : "OPEN"} | retained evidence | retained source |\n` +
      (partial
        ? "| FX-2 | Work | FIX | Finished worker | OPEN | proof | source |\n| FX-3 | Work | FIX | Finished worker | OPEN | proof | source |\n"
        : "");
    writeFileSync(file, original);
    if (partial) {
      const transaction = archiveLedger.ledgerTransaction;
      transferSpy = vi
        .spyOn(archiveLedger, "ledgerTransaction")
        .mockImplementation(async (input) => {
          if (input.item === "FX-2") {
            if (mode === "partial-throw") throw new Error("second row failed");
            return { ok: false, reason: "second row refused" };
          }
          return transaction(input);
        });
    }
    const run = () =>
      archiveSafetyCommand({ agentManager: manager, agentStorage: storage, logger }, worker.id);
    const force = () =>
      manager.withAgentCaller(lead.id, () => manager.withArchiveLedgerTransfer(worker.id, run));
    return {
      lead,
      worker,
      title,
      owner,
      manager,
      storage,
      client,
      file,
      original,
      run,
      force,
      cleanup,
      transferCalls: () => transferSpy,
    };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

test.each(["co-owned", "co-owned-full-id", "same-title", "lead-project-labels"])(
  "FU-370 review: refuse shared or protected ownership: %s",
  async (mode) => {
    const f = await archiveReviewFixture(mode);
    try {
      const message =
        mode === "lead-project-labels"
          ? "A lead or owner session cannot be force-archived."
          : `ledger set fixture FX-1 --owner 'Fixture lead (${f.lead.id.slice(0, 8)})'`;
      expect((await f.manager.getArchiveProtection(f.worker.id)).reasons.join(" ")).toContain(
        "FX-1",
      );
      await expect(f.force()).rejects.toThrow(message);
      expect((await f.storage.get(f.worker.id))?.archivedAt).toBeFalsy();
      expect(readFileSync(f.file, "utf8")).toBe(f.original);
      expect(f.client.archivedHandles).toHaveLength(0);
    } finally {
      await f.cleanup();
    }
  },
);

test.each([
  "same-title-archived",
  "same-title-short-id",
  "sole-short-id",
  "sole-full-id",
  "sole-parenthesized-full-id",
  "unique-title-with-date",
  "named-co-owner",
])("FU-370 review: transfer only a sole owner: %s", async (mode) => {
  const f = await archiveReviewFixture(mode);
  try {
    const result = await f.force();
    expect(result.transferredLedgerItems).toEqual(["fixture/FX-1"]);
    expect((await f.storage.get(f.worker.id))?.archivedAt).toEqual(expect.any(String));
    const text = readFileSync(f.file, "utf8");
    expect(text).toContain(`Fixture lead (${f.lead.id.slice(0, 8)})`);
    expect(text).toContain(`moved from '${f.owner}' at archive`);
    expect(text).toContain("retained evidence | retained source");
  } finally {
    await f.cleanup();
  }
});

test.each(["worker-project-labels", "lowercase-done"])(
  "FU-370 review: inherited labels and closed rows do not own a worker: %s",
  async (mode) => {
    const f = await archiveReviewFixture(mode);
    try {
      expect((await f.manager.getArchiveProtection(f.worker.id)).reasons).toEqual([]);
      await expect(f.run()).resolves.toBeDefined();
      expect(readFileSync(f.file, "utf8")).toBe(f.original);
    } finally {
      await f.cleanup();
    }
  },
);

test.each(["partial-failure", "partial-throw"])(
  "FU-370 review: row two of three fails: %s",
  async (mode) => {
    const f = await archiveReviewFixture(mode);
    try {
      await expect(f.force()).rejects.toThrow("Transferred items: fixture/FX-1");
      expect(f.transferCalls()).toHaveBeenCalledTimes(2);
      expect((await f.storage.get(f.worker.id))?.archivedAt).toBeFalsy();
      const text = readFileSync(f.file, "utf8");
      expect(text).toContain(`Fixture lead (${f.lead.id.slice(0, 8)})`);
      expect(text).toContain("| FX-2 | Work | FIX | Finished worker | OPEN |");
      expect(text).toContain("| FX-3 | Work | FIX | Finished worker | OPEN |");
      expect(f.client.archivedHandles).toHaveLength(0);
    } finally {
      await f.cleanup();
    }
  },
);

async function addStuckArchiveState(f: ControlledInterruptFixture): Promise<() => void> {
  f.session.pushEvent({
    type: "provider_subagent",
    provider: "codex",
    event: { type: "upsert", id: "stuck-child", title: "Stuck child", status: "running" },
  });
  await vi.waitFor(() =>
    expect(f.manager.listProviderSubagents(f.agentId)).toEqual([
      expect.objectContaining({ id: "stuck-child", status: "running" }),
    ]),
  );
  await f.manager.flush();
  await f.storage.upsert({
    ...(await f.storage.get(f.agentId))!,
    lastStatus: "error",
    requiresAttention: true,
    attentionReason: "error",
  });
  registerArchiveReportCount(f.manager, () => 1);
  const release = deferred<void>();
  const held = heldSendsFor(f.manager, logger);
  held.hold(f.agentId, () => release.promise);
  expect(held.archivePending(f.agentId)).toBe(1);
  expect((await f.storage.get(f.agentId))?.lastStatus).toBe("error");
  expect((await f.storage.get(f.agentId))?.attentionReason).toBe("error");
  expect(f.manager.hasInFlightRun(f.agentId)).toBe(true);
  return () => {
    release.resolve(undefined);
    held.close();
  };
}

test.each(["terminal", "human", "MCP terminal", "MCP human"])(
  "FU-370 review: force from %s keeps interruption and the row guard",
  async (caller) => {
    for (const mode of ["empty", "rows", "stuck"]) {
      const ownsRow = mode === "rows";
      const root = mkdtempSync(join(tmpdir(), "archive-force-caller-"));
      mkdirSync(join(root, "fixture"));
      const f = await createControlledInterruptFixture({
        name: "archive-force",
        agentId: randomUUID(),
        turnId: "archive-force-turn",
        archiveLedgerDirectory: root,
        interrupt: async (session) => {
          session.pushEvent({ type: "turn_completed", provider: "codex", turnId: session.turnId });
        },
      });
      registerArchiveReportCount(f.manager, () => 0);
      const file = join(root, "fixture", "OPEN-ITEMS.md");
      const before = ownsRow
        ? `| FX-1 | Work | FIX | ${f.agentId} | OPEN | proof | source |\n`
        : "";
      writeFileSync(file, before);
      let releaseHeld: (() => void) | undefined;
      try {
        await f.startForegroundRun();
        expect(f.manager.getAgent(f.agentId)?.lifecycle).toBe("running");
        if (mode === "stuck") releaseHeld = await addStuckArchiveState(f);
        const archive = () =>
          archiveSafetyCommand(
            { agentManager: f.manager, agentStorage: f.storage, logger },
            f.agentId,
          );
        const execute = () =>
          caller.startsWith("MCP")
            ? createPaseoToolCatalog({
                agentManager: f.manager,
                agentStorage: f.storage,
                providerSnapshotManager: Object.create(ProviderSnapshotManager.prototype),
                logger,
              }).executeTool("archive_agent", { agentId: f.agentId, force: true })
            : f.manager.withArchiveLedgerTransfer(f.agentId, archive);
        const result = caller.endsWith("human")
          ? f.manager.trustedPlugins.rpc(undefined, execute)
          : f.manager.withAgentCaller(undefined, execute);
        if (ownsRow) {
          await expect(result).rejects.toThrow("ledger close fixture FX-1");
          expect(f.session.interruptCalled).toBe(false);
          expect((await f.storage.get(f.agentId))?.archivedAt).toBeFalsy();
        } else {
          await expect(result).resolves.toBeDefined();
          expect(f.session.interruptCalled).toBe(true);
          expect((await f.storage.get(f.agentId))?.archivedAt).toEqual(expect.any(String));
        }
        expect(readFileSync(file, "utf8")).toBe(before);
      } finally {
        releaseHeld?.();
        await f.manager.cancelAgentRun(f.agentId).catch(() => undefined);
        await f.cleanup();
        rmSync(root, { recursive: true, force: true });
      }
    }
  },
);

test.skipIf(process.platform === "win32").each(["close", "archive"] as const)(
  "%s stops a session-owned detached process after its provider exits",
  async (action) => {
    const workdir = mkdtempSync(join(tmpdir(), "manager-session-resource-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const helper = "process.on('SIGTERM',()=>{});process.send('ready');setInterval(()=>{},1000)";
    const code = `const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e',${JSON.stringify(helper)}],{detached:true,stdio:['ignore','ignore','ignore','ipc']});c.once('message',()=>process.send(c.pid));setInterval(()=>{},1000)`;
    const provider = spawn(process.execPath, ["-e", code], {
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    const jobPid = await new Promise<number>((resolve, reject) => {
      provider.once("message", (pid) => resolve(Number(pid)));
      provider.once("error", reject);
    });
    class ResourceSession extends TestAgentSession {
      getProcessId(): number | null {
        return provider.exitCode === null && provider.signalCode === null ? provider.pid! : null;
      }
      override async close(): Promise<void> {
        if (provider.exitCode !== null || provider.signalCode !== null) return;
        const exit = new Promise<void>((resolve) => provider.once("exit", () => resolve()));
        provider.kill("SIGKILL");
        await exit;
      }
    }
    class ResourceClient extends TestAgentClient {
      override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
        return new ResourceSession(config);
      }
    }
    const manager = new AgentManager({
      clients: { codex: new ResourceClient() },
      registry: storage,
      logger,
      sessionResourcesFile: join(workdir, "runtime", "session-resources.json"),
    });
    try {
      const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
      });
      if (action === "close") await manager.closeAgent(agent.id);
      else await manager.archiveAgent(agent.id);
      const runningJob = (await readOwnedProcessTable()).some(
        (row) => row.pid === jobPid && !row.zombie,
      );
      expect(runningJob).toBe(false);
      const record = await storage.get(agent.id);
      expect(record?.lastStatus).toBe("closed");
      if (action === "archive") expect(record?.archivedAt).toEqual(expect.any(String));
    } finally {
      try {
        process.kill(jobPid, "SIGKILL");
      } catch {
        /* already stopped */
      }
      provider.kill("SIGKILL");
      await manager.flushForShutdown();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
  20_000,
);

test.each(["close", "archive"] as const)("H2 resource errors never block %s", async (action) => {
  const workdir = mkdtempSync(join(tmpdir(), "manager-resource-failure-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
    sessionResourcesFile: join(workdir, "runtime", "resources.json"),
  });
  const resources = (
    manager as unknown as {
      sessionResources: { sample(): Promise<void>; closeOwner(): Promise<void> };
    }
  ).sessionResources;
  const sample = vi.spyOn(resources, "sample").mockRejectedValue(new Error("capture failed"));
  const cleanup = vi.spyOn(resources, "closeOwner").mockRejectedValue(new Error("cleanup failed"));
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    if (action === "close") await expect(manager.closeAgent(agent.id)).resolves.toBeUndefined();
    else
      await expect(manager.archiveAgent(agent.id)).resolves.toEqual({
        archivedAt: expect.any(String),
      });
    expect((await storage.get(agent.id))?.lastStatus).toBe("closed");
    if (action === "archive")
      expect((await storage.get(agent.id))?.archivedAt).toEqual(expect.any(String));
  } finally {
    sample.mockRestore();
    cleanup.mockRestore();
    await manager.flushForShutdown();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-425: two archives of a session whose turn ignores interrupt both finish and close it once", async () => {
  const fixture = await createControlledInterruptFixture({
    name: "fu425-stuck-turn",
    agentId: "00000000-0000-4000-8000-000000000425",
    turnId: "stuck-turn",
    // The provider acknowledges the interrupt, but the turn goes on.
    interrupt: async () => undefined,
  });
  let closeCalls = 0;
  const close = fixture.session.close.bind(fixture.session);
  fixture.session.close = async () => {
    closeCalls += 1;
    await close();
  };
  const stillWorking = setInterval(() => {
    fixture.session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId: "stuck-turn",
      item: { type: "assistant_message", text: "still working" },
    });
  }, 20);
  const dependencies = { agentManager: fixture.manager, agentStorage: fixture.storage, logger };
  try {
    await fixture.startForegroundRun();
    const [first, second] = await Promise.all([
      archiveSafetyCommand(dependencies, fixture.agentId),
      archiveSafetyCommand(dependencies, fixture.agentId),
    ]);
    const stored = await fixture.storage.get(fixture.agentId);
    expect(stored?.archivedAt).toEqual(expect.any(String));
    expect(first.archivedAt).toBe(stored?.archivedAt);
    expect(second.archivedAt).toBe(stored?.archivedAt);
    expect(fixture.manager.getAgent(fixture.agentId)).toBeNull();
    expect(closeCalls).toBe(1);
  } finally {
    clearInterval(stillWorking);
    await fixture.manager.flush();
    await fixture.storage.flush();
  }
});

test("FU-425: an event for an agent that left the manager is dropped with one info line", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fu425-late-event-"));
  const eventLogger = createTestLogger();
  const errors = vi.spyOn(eventLogger, "error");
  const infos = vi.spyOn(eventLogger, "info");
  const client = new SessionRecordingAgentClient();
  const manager = new AgentManager({ clients: { codex: client }, logger: eventLogger });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    const internal = manager as unknown as {
      agents: Map<string, unknown>;
      dispatchSessionEvent(): Promise<void>;
    };
    const live = internal.agents.get(agent.id);
    // The stuck turn's event is in flight when a close retires the agent.
    vi.spyOn(internal, "dispatchSessionEvent").mockImplementationOnce(async () => {
      internal.agents.delete(agent.id);
      throw new Error(`Unknown agent '${agent.id}'`);
    });
    client.sessions[0]!.pushEvent({
      type: "timeline",
      provider: "codex",
      item: { type: "assistant_message", text: "late" },
    });
    await manager.flush();
    expect(errors.mock.calls.some((call) => call.includes("Failed to process session event"))).toBe(
      false,
    );
    expect(
      infos.mock.calls.filter((call) =>
        call.includes("Dropped a session event for an agent that is no longer loaded"),
      ),
    ).toHaveLength(1);
    internal.agents.set(agent.id, live);
    await manager.closeAgent(agent.id);
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

// FU-425: a Claude turn that does not stop. The provider acknowledges the interrupt, the turn goes on and
// keeps sending events, and the resumed session goes on with it. Close ends the events, as Claude does.
class StuckTurnSession extends TestAgentSession {
  closeCalls = 0;
  private pump: NodeJS.Timeout | null = null;

  override async startTurn(): Promise<{ turnId: string }> {
    setTimeout(() => {
      this.pushEvent({ type: "turn_started", provider: "codex", turnId: "stuck-turn" });
    }, 0);
    return { turnId: "stuck-turn" };
  }

  override async interrupt(): Promise<void> {}

  override async *streamHistory(): AsyncGenerator<AgentStreamEvent> {
    yield {
      type: "timeline",
      provider: "codex",
      item: { type: "assistant_message", text: "before" },
    };
  }

  override async close(): Promise<void> {
    this.closeCalls += 1;
    this.stopEvents();
  }

  keepWorking(): void {
    this.pump = setInterval(() => {
      this.pushEvent({
        type: "timeline",
        provider: "codex",
        turnId: "stuck-turn",
        item: { type: "user_message", text: "still working", messageId: randomUUID() },
      });
    }, 1);
  }

  stopEvents(): void {
    if (this.pump) clearInterval(this.pump);
    this.pump = null;
  }
}

async function createStuckTurnRefreshFixture(name: string) {
  const workdir = mkdtempSync(join(tmpdir(), `agent-manager-${name}-`));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const managerLogger = createTestLogger();
  const errors = vi.spyOn(managerLogger, "error");
  const sessions: StuckTurnSession[] = [];
  const open = (cwd: string) => {
    const session = new StuckTurnSession({ provider: "codex", cwd });
    session.keepWorking();
    sessions.push(session);
    return session;
  };
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return open(config.cwd);
    }
    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      return open(config?.cwd ?? workdir);
    }
  })();
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger: managerLogger,
    durableTimelineStore: new FileAgentTimelineStore(join(workdir, ".journal")),
    rescueTimeouts: { interruptSessionMs: 10 },
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
  const run = manager.streamAgent(agent.id, "work until stopped");
  void (async () => {
    for await (const _event of run) {
      // Keep the foreground stream subscribed.
    }
  })();
  await manager.waitForAgentRunStart(agent.id);
  return {
    agentId: agent.id,
    manager,
    storage,
    sessions,
    // The refresh request: stop the run, reload from persistence, then replay the provider history.
    async refresh(): Promise<void> {
      await manager.cancelAgentRun(agent.id);
      await manager.reloadAgentSession(agent.id, undefined, { rehydrateFromDisk: true });
      await manager.hydrateTimelineFromProvider(agent.id, { broadcast: true });
    },
    timelineErrors(): unknown[][] {
      return errors.mock.calls.filter(
        (call) =>
          call.includes("Failed to commit timeline") ||
          call.includes("Failed to process session event"),
      );
    },
    async cleanup(): Promise<void> {
      for (const session of sessions) session.stopEvents();
      for (const live of manager.listAgents()) await manager.closeAgent(live.id);
      await manager.flush();
      await storage.flush();
      rmSync(workdir, { recursive: true, force: true });
    },
  };
}

test("FU-425: a refresh while the turn keeps writing rows resumes the session with its timeline", async () => {
  const fixture = await createStuckTurnRefreshFixture("fu425-refresh");
  try {
    await fixture.refresh();
    const [original, resumed] = fixture.sessions;
    expect(original!.closeCalls).toBe(1);
    expect((fixture.manager.getAgent(fixture.agentId) as { session?: unknown }).session).toBe(
      resumed,
    );
    expect(() => fixture.manager.getTimeline(fixture.agentId)).not.toThrow();
    resumed!.stopEvents();
    await fixture.manager.flush();
    expect(fixture.timelineErrors()).toEqual([]);
  } finally {
    await fixture.cleanup();
  }
});

test("FU-425: an archive after that refresh archives the record and closes the provider", async () => {
  const fixture = await createStuckTurnRefreshFixture("fu425-refresh-archive");
  try {
    await fixture.refresh();
    await archiveSafetyCommand(
      { agentManager: fixture.manager, agentStorage: fixture.storage, logger },
      fixture.agentId,
    );
    expect((await fixture.storage.get(fixture.agentId))?.archivedAt).toEqual(expect.any(String));
    expect(fixture.manager.getAgent(fixture.agentId)).toBeNull();
    expect(fixture.sessions.map((session) => session.closeCalls)).toEqual([1, 1]);
  } finally {
    await fixture.cleanup();
  }
});

// FU-441: follow-ups of the FU-425 review.
interface TimelineReplayInternals {
  recordTimeline(agentId: string, item: AgentTimelineItem): Promise<unknown>;
  resetTimelineForReplay(
    agentId: string,
    history: { item: AgentTimelineItem; timestamp?: string }[],
  ): Promise<unknown[]>;
}

function assistantText(text: string): AgentTimelineItem {
  return { type: "assistant_message", text };
}

test("FU-441: a timeline failure from a write that raced a close does not break the next resume", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fu441-stale-"));
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    durableTimelineStore: new FileAgentTimelineStore(join(workdir, ".journal")),
    logger,
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    await manager.closeAgent(agent.id);
    // The write of an event that started before the close runs after the runtime left the store.
    await (manager as unknown as TimelineReplayInternals)
      .recordTimeline(agent.id, assistantText("late"))
      .catch(() => undefined);
    await manager.resumeAgentFromPersistence(
      { provider: "codex", sessionId: "fu441-stale" },
      { cwd: workdir },
      agent.id,
    );
    await expect(
      manager.appendTimelineItem(agent.id, assistantText("after resume")),
    ).resolves.toEqual({ seq: expect.any(Number), epoch: expect.any(String) });
  } finally {
    await manager.closeAgent(manager.listAgents()[0]?.id ?? "").catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-441: the dropped-event info line keeps the error", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fu441-log-"));
  const eventLogger = createTestLogger();
  const infos = vi.spyOn(eventLogger, "info");
  const client = new SessionRecordingAgentClient();
  const manager = new AgentManager({ clients: { codex: client }, logger: eventLogger });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    const internal = manager as unknown as {
      agents: Map<string, unknown>;
      dispatchSessionEvent(): Promise<void>;
    };
    const live = internal.agents.get(agent.id);
    const fault = new Error("provider fault");
    vi.spyOn(internal, "dispatchSessionEvent").mockImplementationOnce(async () => {
      internal.agents.delete(agent.id);
      throw fault;
    });
    client.sessions[0]!.pushEvent({
      type: "timeline",
      provider: "codex",
      item: assistantText("late"),
    });
    await manager.flush();
    const dropped = infos.mock.calls.find((call) =>
      call.includes("Dropped a session event for an agent that is no longer loaded"),
    );
    expect(dropped?.[0]).toMatchObject({ err: fault, agentId: agent.id });
    internal.agents.set(agent.id, live);
    await manager.closeAgent(agent.id);
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-441: a live row written during a replay comes after the replayed rows", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fu441-order-"));
  const store = new FileAgentTimelineStore(join(workdir, ".journal"));
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    durableTimelineStore: store,
    logger,
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    const internal = manager as unknown as TimelineReplayInternals;
    const entered = deferred<void>();
    const release = deferred<void>();
    const deleteAgent = store.deleteAgent.bind(store);
    vi.spyOn(store, "deleteAgent").mockImplementationOnce(async (id) => {
      entered.resolve();
      await release.promise;
      await deleteAgent(id);
    });
    const replay = internal.resetTimelineForReplay(agent.id, [
      { item: assistantText("history 1") },
      { item: assistantText("history 2") },
    ]);
    await entered.promise;
    // The replay is in its queued write. A live row arrives now and waits behind it.
    const live = internal.recordTimeline(agent.id, assistantText("live"));
    release.resolve();
    await Promise.all([replay, live]);
    const rows = await store.getCommittedRows(agent.id);
    expect(rows.map((row) => (row.item as { text: string }).text)).toEqual([
      "history 1",
      "history 2",
      "live",
    ]);
    expect(rows.map((row) => row.seq)).toEqual([1, 2, 3]);
  } finally {
    await manager.closeAgent(manager.listAgents()[0]?.id ?? "").catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("FU-441: a failed rebuild keeps the old rows and leaves the timeline writable", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fu441-rebuild-"));
  const store = new FileAgentTimelineStore(join(workdir, ".journal"));
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    durableTimelineStore: store,
    logger,
  });
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {});
    await manager.appendTimelineItem(agent.id, assistantText("kept"));
    vi.spyOn(store, "getCommittedRows").mockRejectedValueOnce(new Error("disk read failed"));
    const internal = manager as unknown as TimelineReplayInternals;
    await expect(internal.resetTimelineForReplay(agent.id, [])).rejects.toThrow("disk read failed");
    await expect(
      manager.appendTimelineItem(agent.id, assistantText("after failure")),
    ).resolves.toEqual({ seq: expect.any(Number), epoch: expect.any(String) });
    const rows = await store.getCommittedRows(agent.id);
    expect(rows.map((row) => (row.item as { text: string }).text)).toEqual([
      "kept",
      "after failure",
    ]);
  } finally {
    await manager.closeAgent(manager.listAgents()[0]?.id ?? "").catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("archiveAgent with ifQuiet refuses a session whose user message changed since it was picked", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-quiet-archive-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new NativeArchiveRecordingClient() },
    registry: storage,
    logger,
  });
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Quiet archive target" },
    undefined,
    { workspaceId: undefined },
  );

  await expect(
    manager.archiveAgent(agent.id, undefined, {
      ifQuiet: { lastUserMessageAt: "2026-10-21T10:00:00.000Z" },
    }),
  ).rejects.toThrow("no longer quiet");
  expect((await storage.get(agent.id))?.archivedAt ?? null).toBeNull();

  await manager.archiveAgent(agent.id, undefined, { ifQuiet: { lastUserMessageAt: null } });
  expect((await storage.get(agent.id))?.archivedAt).toBeTruthy();
});

test("archiving a live session does not read the archived records that boot left on disk", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-guard-"));
  const agentsDir = join(workdir, "agents");
  mkdirSync(join(agentsDir, "project"), { recursive: true });
  for (let i = 0; i < 3; i++) {
    const id = `00000000-0000-4000-8000-00000000000${i}`;
    writeFileSync(
      join(agentsDir, "project", `${id}.json`),
      JSON.stringify({
        id,
        provider: "codex",
        cwd: workdir,
        workspaceId: "workspace-a",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
        archivedAt: "2026-10-02T00:00:00.000Z",
        labels: {},
        lastStatus: "closed",
        config: null,
      }),
    );
  }
  const storage = new AgentStorage(agentsDir, logger);
  const manager = new AgentManager({
    clients: { codex: new NativeArchiveRecordingClient() },
    registry: storage,
    logger,
  });
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, title: "Live" },
    undefined,
    { workspaceId: "workspace-a" },
  );
  expect(storage.archivedOnDiskCount).toBe(3);
  await manager.archiveAgent(agent.id);
  expect(storage.archivedOnDiskCount).toBe(3);
});

// FU-479: a restarted session ran with the daemon's Claude config, not the one it was created with.
test("a session keeps its CLAUDE_CONFIG_DIR across a daemon restart", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-config-dir-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const resumed: Array<string | undefined> = [];
  const client = new (class extends TestAgentClient {
    override async resumeSession(
      _handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
      context?: AgentLaunchContext,
    ): Promise<AgentSession> {
      resumed.push(context?.env?.CLAUDE_CONFIG_DIR);
      return new TestAgentSession({ provider: "codex", cwd: config?.cwd ?? workdir });
    }
  })();
  const first = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const second = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await first.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
    env: { CLAUDE_CONFIG_DIR: "/accounts/second" },
  });
  try {
    await first.flush();
    await first.closeAgent(agent.id);
    await ensureAgentLoaded(agent.id, {
      agentManager: second,
      agentStorage: storage,
      validProviders: ["codex"],
      logger,
    });
    expect(resumed).toEqual(["/accounts/second"]);
  } finally {
    await first.closeAgent(agent.id).catch(() => undefined);
    await second.closeAgent(agent.id).catch(() => undefined);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each(["live", "history"])(
  "agent messages become notification tools during %s ingestion",
  async (path) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-message-provenance-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const item: AgentTimelineItem = {
      type: "user_message",
      text: '<paseo-system version="1" kind="agent-message" source-agent-id="remote::sender" message-id="delivery-1">\nReview &lt;changes&gt; &amp; report back.\n</paseo-system>',
      messageId: "provider-message",
    };
    const codex = fakeCodexEmitting(
      path === "live" ? { turnItems: [item] } : { historyItems: [item] },
    );
    const manager = new AgentManager({ clients: { codex }, registry: storage, logger });
    const agent =
      path === "live"
        ? await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
            workspaceId: undefined,
          })
        : await resumeWithProviderHistory(manager, workdir);
    if (path === "live") await manager.runAgent(agent.id, { text: "start" });
    expect(await manager.getTimeline(agent.id)).toContainEqual(
      expect.objectContaining({
        type: "tool_call",
        callId: "paseo-agent-message:delivery-1",
        agentMessage: {
          event: "message",
          sender: { id: "remote::sender" },
          text: "Review <changes> & report back.",
        },
        name: "agent_message",
        status: "completed",
        detail: {
          type: "plain_text",
          icon: "bot",
          text: "Review <changes> & report back.",
        },
      }),
    );
    expect(
      (await manager.getTimeline(agent.id)).filter((entry) => entry.type === "user_message"),
    ).toEqual([]);
    expect(manager.getAgent(agent.id)?.lastUserMessageAt).toBeNull();
  },
);

test.each([false, true])(
  "accepted agent prompt appears once with provider echo=%s",
  async (echo) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-message-acceptance-"));
    const delivery = prepareAgentMessage(
      "Please review",
      { kind: "agent-message", agentId: "remote::sender" },
      "accepted-delivery",
    );
    const codex = fakeCodexEmitting({
      turnItems: echo
        ? [
            {
              type: "user_message",
              text: String(delivery.prompt),
              clientMessageId: delivery.messageId,
              messageId: "native-echo",
            },
          ]
        : [],
    });
    const manager = new AgentManager({ clients: { codex }, logger });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    try {
      for await (const _event of manager.streamAgent(agent.id, delivery.prompt, {
        clientMessageId: delivery.messageId,
      })) {
      }
      expect(
        (await manager.getTimeline(agent.id)).filter((item) => item.type === "tool_call"),
      ).toEqual([
        expect.objectContaining({
          callId: "paseo-agent-message:accepted-delivery",
          status: "completed",
        }),
      ]);
      expect(
        (await manager.getTimeline(agent.id)).filter((item) => item.type === "user_message"),
      ).toEqual([]);
      expect(manager.getAgent(agent.id)?.lastUserMessageAt).toBeNull();
    } finally {
      await manager.closeAgent(agent.id);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("a rejected agent prompt never becomes a delivered notification", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-message-rejected-"));
  const delivery = prepareAgentMessage(
    "Please review",
    { kind: "agent-message", agentId: "sender" },
    "rejected",
  );
  class RejectingSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      throw new Error("provider rejected delivery");
    }
  }
  const client = new (class extends TestAgentClient {
    override async createSession(config: AgentSessionConfig) {
      return new RejectingSession(config);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    const run = manager.streamAgent(agent.id, delivery.prompt, {
      clientMessageId: delivery.messageId,
    });
    await expect(run.next()).rejects.toThrow("provider rejected delivery");
    expect(
      (await manager.getTimeline(agent.id)).filter((item) => item.type === "tool_call"),
    ).toEqual([]);
    expect(manager.getAgent(agent.id)?.lastUserMessageAt).toBeNull();
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each([false, true])(
  "human envelope examples remain human after echo with correlation=%s",
  async (correlated) => {
    const workdir = mkdtempSync(join(tmpdir(), "human-envelope-example-"));
    const example = formatAgentMessage({
      id: "example",
      source: { kind: "agent-message", agentId: "sender" },
      text: "hello",
    });
    const delivery = prepareAgentMessage(example, undefined, "human-submission");
    const codex = fakeCodexEmitting({
      turnItems: [
        {
          type: "user_message",
          text: String(delivery.prompt),
          messageId: "provider-echo",
          ...(correlated ? { clientMessageId: "human-submission" } : {}),
        },
      ],
    });
    const manager = new AgentManager({ clients: { codex }, logger });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    try {
      for await (const _event of manager.streamAgent(agent.id, delivery.prompt, {
        clientMessageId: delivery.messageId,
      })) {
      }
      expect(await manager.getTimeline(agent.id)).toEqual([
        {
          type: "user_message",
          text: example,
          clientMessageId: "human-submission",
          messageId: "human-submission",
        },
      ]);
      expect(manager.getAgent(agent.id)?.lastUserMessageAt).toBeInstanceOf(Date);
    } finally {
      await manager.closeAgent(agent.id);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test.each([
  {
    event: {
      type: "turn_completed",
      provider: "codex",
      turnId: "hook-turn",
    } satisfies AgentStreamEvent,
    outcome: { kind: "completed" },
  },
  {
    event: {
      type: "turn_failed",
      provider: "codex",
      turnId: "hook-turn",
      error: "Failed",
      code: "test",
    } satisfies AgentStreamEvent,
    outcome: { kind: "failed", error: { message: "Failed", code: "test" } },
  },
  {
    event: {
      type: "turn_canceled",
      provider: "codex",
      turnId: "hook-turn",
      reason: "Stopped",
    } satisfies AgentStreamEvent,
    outcome: { kind: "canceled", reason: "Stopped" },
  },
])(
  "lifecycle hooks read no timeline items before the turn ends, and get the turn timeline at $event.type (Fulcra)",
  async ({ event: terminalEvent, outcome }) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-hook-payload-"));
    const client = new SessionRecordingAgentClient();
    const timelineStore = new DeferredTimelineBackend();
    const events: Array<{ name: string; event: unknown }> = [];
    const manager = new AgentManager({
      clients: { codex: client },
      registry: new AgentStorage(join(workdir, "agents"), logger),
      logger,
      timeline: new AgentTimeline(timelineStore),
      pluginLifecycle: {
        before: async (_name, request) => request,
        emit: (name, event) => {
          events.push({ name, event });
        },
      },
    });
    onTestFinished(async () => {
      await manager.closeAgent(manager.listAgents()[0]!.id);
      await manager.flush();
      rmSync(workdir, { recursive: true, force: true });
    });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    await manager.appendTimelineItem(agent.id, {
      type: "assistant_message",
      text: "A long conversation".repeat(10_000),
    });
    expect(await manager.getTimeline(agent.id)).toHaveLength(1);
    const readsBeforeDispatch = timelineStore.readRowsCalls;
    const session = client.sessions[0]!;
    session.pushEvent({ type: "turn_started", provider: "codex", turnId: "hook-turn" });
    await expect
      .poll(() => events.filter(({ name }) => name === "agent.turn.before").length)
      .toBe(1);
    expect(timelineStore.readRowsCalls).toBe(readsBeforeDispatch);
    session.pushEvent(terminalEvent);
    await expect
      .poll(() => events.filter(({ name }) => name === "agent.turn.after"))
      .toEqual([
        {
          name: "agent.turn.after",
          event: {
            agent: {
              id: agent.id,
              workspaceId: null,
              parentAgentId: null,
              provider: "codex",
              cwd: workdir,
              title: null,
              background: false,
              metadata: {},
            },
            turnId: "hook-turn",
            outcome,
<<<<<<< HEAD
            // FULCRA: report-up reads the last assistant message from the turn timeline (upstream sends []).
            timeline: [expect.objectContaining({ type: "assistant_message" })],
            observedAt: expect.any(String),
            observationId: expect.any(String),
            observedOrder: expect.any(String),
          },
        },
      ]);
=======
          },
        },
      ]);
    expect(timelineStore.readRowsCalls).toBe(readsBeforeDispatch);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  },
);

test.each(["live", "history", "accepted"] as const)(
  "batched agent entries retain their identities through %s ingestion",
  async (ingestion) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-batch-provenance-"));
    const entries = [
      {
        id: "report",
        source: { kind: "agent-message" as const, agentId: "worker", serverId: "remote-host" },
        text: "Result <ready>",
      },
      {
        id: "finish",
        source: {
          kind: "agent-notification" as const,
          agentId: "worker",
          serverId: "remote-host",
          event: "finished" as const,
        },
        text: "Worker finished",
      },
    ];
    const prompt = entries.map(formatAgentMessage).join("\n\n");
    const item: AgentTimelineItem = {
      type: "user_message",
      text: prompt,
      clientMessageId: "report",
      messageId: "provider-batch",
    };
    const codex = fakeCodexEmitting(
      ingestion === "history" ? { historyItems: [item] } : { turnItems: [item] },
    );
    const manager = new AgentManager({ clients: { codex }, logger });
    const agent =
      ingestion === "history"
        ? await resumeWithProviderHistory(manager, workdir)
        : await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
            workspaceId: undefined,
          });
    try {
      if (ingestion === "accepted") {
        for await (const _event of manager.streamAgent(agent.id, prompt, {
          clientMessageId: "report",
        })) {
        }
      } else await manager.runAgent(agent.id, { text: "start" });
      expect(
        (await manager.getTimeline(agent.id))
          .filter((row) => row.type === "tool_call")
          .map((row) => ({ callId: row.callId, name: row.name, agentMessage: row.agentMessage })),
      ).toEqual([
        {
          callId: "paseo-agent-message:report",
          name: "agent_message",
          agentMessage: {
            event: "message",
            sender: { id: "worker", serverId: "remote-host" },
            text: "Result <ready>",
          },
        },
        { callId: "paseo-agent-message:finish", name: "agent_finished", agentMessage: undefined },
      ]);
      expect(
        (await manager.getTimeline(agent.id)).filter((row) => row.type === "user_message"),
      ).toEqual([]);
      expect(manager.getAgent(agent.id)?.lastUserMessageAt).toBeNull();
    } finally {
      await manager.closeAgent(agent.id);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("the last assistant message is the newest turn's reply, not joined to the previous turn's", async () => {
  const session = new TestAgentSession({ provider: "codex", cwd: process.cwd() });
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-last-reply-"));
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
<<<<<<< HEAD
  });
  const reply = (turnId: string, messageId: string, text: string) =>
    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId,
      item: { type: "assistant_message", messageId, text },
    });
  try {
    session.pushEvent({ type: "turn_started", provider: "codex", turnId: "turn-1" });
    reply("turn-1", "message-1", "Earlier status, ");
    reply("turn-1", "message-1", "streamed in two chunks.");
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-1" });
    await vi.waitFor(async () =>
      expect(await manager.getLastAssistantMessage(agent.id)).toBe(
        "Earlier status, streamed in two chunks.",
      ),
    );

    // A turn the provider starts on its own, such as a background task waking the agent,
    // has no user message between its reply and the previous turn's.
    session.pushEvent({ type: "turn_started", provider: "codex", turnId: "turn-2" });
    reply("turn-2", "message-2", "New status.");
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-2" });
    await vi.waitFor(() =>
      expect(manager.getTimeline(agent.id).at(-1)).toMatchObject({ messageId: "message-2" }),
    );
    expect(await manager.getLastAssistantMessage(agent.id)).toBe("New status.");
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("the last assistant message read from rebuilt history is the newest reply, not joined to the one before it", async () => {
  // Rows replayed from provider history have no turn id. A reply the agent starts on its own,
  // such as Claude waking after a background subagent, follows the previous reply with no user
  // message between them; only their message ids tell them apart.
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-last-reply-"));
  const codex = fakeCodexEmitting({
    historyItems: [
      { type: "user_message", text: "Start a background task.", messageId: "user-1" },
      { type: "assistant_message", text: "Started it, ", messageId: "message-1" },
      { type: "assistant_message", text: "I will report back.", messageId: "message-1" },
      { type: "assistant_message", text: "The task finished.", messageId: "message-2" },
    ],
  });
  const manager = new AgentManager({ clients: { codex }, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    await manager.hydrateTimelineFromProvider(agent.id, { force: true });

    expect(await manager.getLastAssistantMessage(agent.id)).toBe("The task finished.");
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("reads the last durable assistant response without loading a stored-only child", async () => {
  const store = new RecordingTimelineStore();
  await store.appendCommitted("stored-child", {
    type: "assistant_message",
    text: "Partial work saved before restart",
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  });
  const reply = (turnId: string, messageId: string, text: string) =>
    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId,
      item: { type: "assistant_message", messageId, text },
    });
  try {
    session.pushEvent({ type: "turn_started", provider: "codex", turnId: "turn-1" });
    reply("turn-1", "message-1", "Earlier status, ");
    reply("turn-1", "message-1", "streamed in two chunks.");
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-1" });
    await vi.waitFor(async () =>
      expect(await manager.getLastAssistantMessage(agent.id)).toBe(
        "Earlier status, streamed in two chunks.",
      ),
    );

    // A turn the provider starts on its own, such as a background task waking the agent,
    // has no user message between its reply and the previous turn's.
    session.pushEvent({ type: "turn_started", provider: "codex", turnId: "turn-2" });
    reply("turn-2", "message-2", "New status.");
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "turn-2" });
    await vi.waitFor(async () =>
      expect((await manager.getTimeline(agent.id)).at(-1)).toMatchObject({
        messageId: "message-2",
      }),
    );
    expect(await manager.getLastAssistantMessage(agent.id)).toBe("New status.");
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("the last assistant message read from rebuilt history is the newest reply, not joined to the one before it", async () => {
  // Rows replayed from provider history have no turn id. A reply the agent starts on its own,
  // such as Claude waking after a background subagent, follows the previous reply with no user
  // message between them; only their message ids tell them apart.
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-history-last-reply-"));
  const codex = fakeCodexEmitting({
    historyItems: [
      { type: "user_message", text: "Start a background task.", messageId: "user-1" },
      { type: "assistant_message", text: "Started it, ", messageId: "message-1" },
      { type: "assistant_message", text: "I will report back.", messageId: "message-1" },
      { type: "assistant_message", text: "The task finished.", messageId: "message-2" },
    ],
  });
  const manager = new AgentManager({ clients: { codex }, logger });
  const agent = await resumeWithProviderHistory(manager, workdir);
  try {
    expect(await manager.getLastAssistantMessage(agent.id)).toBe("The task finished.");
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("reads the last durable assistant response without loading a stored-only child", async () => {
  const backend = new DeferredTimelineBackend();
  // History a previous daemon process committed.
  await backend.create(
    { agentId: "stored-child" },
    {
      entries: [{ item: { type: "assistant_message", text: "Partial work saved before restart" } }],
    },
  );
  const manager = new AgentManager({ clients: {}, timeline: new AgentTimeline(backend), logger });
  expect(manager.getAgent("stored-child")).toBeNull();
  expect(await manager.getLastAssistantMessage("stored-child")).toBe(
    "Partial work saved before restart",
  );
  expect(manager.getAgent("stored-child")).toBeNull();
  expect(backend.readRowsCalls).toBe(0);
});

function runtimeCleanup(manager: AgentManager) {
  let now = Date.now();
  let protectedCaller = (_agentId: string) => false;
  const cleanup = createIdleRuntimeCleanup({
    enabled: true,
    runtimes: () => manager.getRuntimeCleanupCandidates(),
    logger,
    now: () => now,
    isProtected: (agentId) => protectedCaller(agentId),
    schedule: () => () => {},
  });
  onTestFinished(() => cleanup.close());
  return (options: { now: Date; isProtected?: (agentId: string) => boolean }) => {
    now = options.now.getTime();
    protectedCaller = options.isProtected ?? (() => false);
    return cleanup.sweep();
  };
}

function idleCleanupHarness() {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-idle-protection-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const commands: AgentPromptInput[] = [];
  const prompts: AgentPromptInput[] = [];
  const sessions: AgentSession[] = [];
  const probes: Array<(() => Promise<boolean>) | undefined> = [];
  const closeEntered = deferred<void>();
  let closeGate: Promise<void> | undefined;
  let closes = 0;
  const recordPrompts = (session: AgentSession) => {
    const index = sessions.length;
    session.canStopRuntime = async () => probes[index]?.() ?? false;
    session.close = async () => {
      closes++;
      closeEntered.resolve();
      await closeGate;
    };
    sessions.push(session);
    session.tryHandleOutOfBand = (prompt) =>
      prompt === "/maintenance"
        ? {
            run: async () => {
              commands.push(prompt);
            },
          }
        : null;
    const start = session.startTurn.bind(session);
    session.startTurn = async (prompt, options) => {
      prompts.push(prompt);
      if (prompt === "emit a turn failure" && session instanceof TestAgentSession) {
        const turnId = `fail-turn-${prompts.length}`;
        setTimeout(() => {
          session.pushEvent({ type: "turn_started", provider: session.provider, turnId });
          session.pushEvent({
            type: "turn_failed",
            provider: session.provider,
            error: "Requested fake provider failure",
            turnId,
          });
        }, 0);
        return { turnId };
      }
      return start(prompt, options);
    };
    return session;
  };
  const client = new (class extends TestAgentClient {
    override async resumeSession(
      handle: AgentPersistenceHandle,
      config?: Partial<AgentSessionConfig>,
    ): Promise<AgentSession> {
      const session = await super.resumeSession(handle, config);
      session.describePersistence = () => handle;
      return recordPrompts(session);
    }
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session: AgentSession = await super.createSession(config);
      return recordPrompts(session);
    }
  })();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  onTestFinished(async () => {
    closeGate = undefined;
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  });
  return {
    commands,
    sweep: runtimeCleanup(manager),
    manager,
    storage,
    sessions,
    probes,
    prompts,
    closeEntered,
    get closes() {
      return closes;
    },
    holdClose: (gate: Promise<void>) => {
      closeGate = gate;
    },
    create: (labels?: Record<string, string>) =>
      manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
        labels,
      }),
    later: (minutes: number) => new Date(Date.now() + minutes * 60_000),
  };
}

test("idle cleanup rechecks new prompt activity after an asynchronous safety probe", async () => {
  const h = idleCleanupHarness();
  const agent = await h.create();
  const entered = deferred<void>();
  const probe = deferred<boolean>();
  h.probes[0] = () => {
    entered.resolve();
    return probe.promise;
  };
  const sweep = h.sweep({ now: h.later(61) });
  await entered.promise;
  await h.manager.runAgent(agent.id, "arrived during safety query");
  probe.resolve(true);
  expect((await sweep).collected).toEqual([]);
  expect(h.closes).toBe(0);
});

test("idle cleanup retains a parent whose idle managed child owns background work", async () => {
  const h = idleCleanupHarness();
  const parent = await h.create();
  await h.create({ [PARENT_AGENT_ID_LABEL]: parent.id });
  h.probes[0] = async () => true;
  h.probes[1] = async () => false;
  expect((await h.sweep({ now: h.later(61) })).collected).toEqual([]);
  expect(h.closes).toBe(0);
});

test("idle cleanup rechecks queued deliveries admitted during the safety probe", async () => {
  const h = idleCleanupHarness();
  await h.create();
  let queued = false;
  h.probes[0] = async () => {
    queued = true;
    return true;
  };
  expect((await h.sweep({ now: h.later(61), isProtected: () => queued })).collected).toEqual([]);
  expect(h.closes).toBe(0);
});

test("a prompt racing idle cleanup waits for close and resumes exactly once", async () => {
  const h = idleCleanupHarness();
  const agent = await h.create();
  h.probes[0] = async () => true;
  const gate = deferred<void>();
  h.holdClose(gate.promise);
  const sweep = h.sweep({ now: h.later(61) });
  await h.closeEntered.promise;
  const run = h.manager.runAgent(agent.id, "arrived while closing");
  gate.resolve();
  expect((await sweep).collected).toHaveLength(1);
  const result = await run;
  expect(result.sessionId).toBe(agent.persistence?.sessionId);
  expect(h.closes).toBe(1);
  expect(h.prompts).toEqual(["arrived while closing"]);
});

test("an out-of-band command racing idle cleanup waits for the resumed runtime", async () => {
  const h = idleCleanupHarness();
  const agent = await h.create();
  h.probes[0] = async () => true;
  const gate = deferred<void>();
  h.holdClose(gate.promise);
  const sweep = h.sweep({ now: h.later(61) });
  await h.closeEntered.promise;
  const command = startAgentRun(h.manager, agent.id, "/maintenance", logger);
  await new Promise<void>((resolve) => setImmediate(resolve));
  const deliveredWhileClosing = [...h.commands];
  gate.resolve();
  await sweep;
  expect(deliveredWhileClosing).toEqual([]);
  expect(await command).toEqual({ disposition: "out_of_band" });
  expect(h.commands).toEqual(["/maintenance"]);
  expect(h.prompts).toEqual([]);
});

<<<<<<< HEAD
// FULCRA(FU-657): queued sends and notices read a submitted row as "delivered", so a final-checked prompt keeps the
// upstream "rejected" row only when it really reached the provider.
describe("rejected prompt rows for final-checked input", () => {
  async function rejectedRow(
    failStart: (options: AgentRunOptions | undefined) => void,
    options: (messageId: string) => AgentRunOptions,
  ): Promise<boolean> {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-rejected-row-"));
    const client = new (class extends TestAgentClient {
      override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
        return new (class extends TestAgentSession {
          override async startTurn(_prompt?: AgentPromptInput, runOptions?: AgentRunOptions) {
            failStart(runOptions);
            return super.startTurn();
          }
        })(config);
      }
    })();
    const manager = new AgentManager({ clients: { codex: client }, logger });
    try {
      const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
      });
      const messageId = randomUUID();
      await expect(manager.runAgent(agent.id, "notice", options(messageId))).rejects.toThrow();
      return manager.hasSubmittedFinishMessageNow(agent.id, messageId);
    } finally {
      rmSync(workdir, { recursive: true, force: true });
    }
  }
  const prepareRefusal = () => {
    throw new Error("Prepared turn changed");
  };
  const passing = () => undefined;
  const refusing = () => {
    throw new Error("The receiver session changed");
  };
  const handoffThenFail = (runOptions: AgentRunOptions | undefined) => {
    recordFinalInputHandoff(runOptions?.[FINAL_INPUT_CHECK]);
    throw new Error("Provider failed after taking the input");
  };
  function checked(check: () => void, managerOnly = false) {
    return (messageId: string): AgentRunOptions => ({
      clientMessageId: messageId,
      [FINAL_INPUT_CHECK]: createFinalInputCheck(check, undefined, managerOnly),
    });
  }
  function unchecked(messageId: string): AgentRunOptions {
    return { clientMessageId: messageId };
  }

  test("a provider prepare refusal before the handoff leaves no row", async () => {
    expect(await rejectedRow(prepareRefusal, checked(passing))).toBe(false);
  });
  test("a refused final check leaves no row", async () => {
    expect(await rejectedRow(passing, checked(refusing))).toBe(false);
  });
  test("a failure after a real provider handoff keeps the rejected row", async () => {
    expect(await rejectedRow(handoffThenFail, checked(passing))).toBe(true);
  });
  test("a manager-only check keeps the row when the provider call itself rejects", async () => {
    expect(await rejectedRow(prepareRefusal, checked(passing, true))).toBe(true);
  });
  test("an unchecked prompt keeps the upstream rejected row", async () => {
    expect(await rejectedRow(prepareRefusal, unchecked)).toBe(true);
  });
=======
test("idle cleanup collects standalone error-state runtimes while preserving error state and resuming cleanly", async () => {
  const h = idleCleanupHarness();
  const agent = await h.create();
  h.probes[0] = async () => true;
  await expect(h.manager.runAgent(agent.id, "emit a turn failure")).rejects.toThrow(
    "Requested fake provider failure",
  );
  await h.manager.flush();

  expect(h.manager.getAgent(agent.id)?.lifecycle).toBe("error");
  expect(h.manager.getAgent(agent.id)?.lastError).toBe("Requested fake provider failure");

  expect((await h.sweep({ now: h.later(59) })).collected).toEqual([]);
  expect(h.closes).toBe(0);

  const collected = (await h.sweep({ now: h.later(61) })).collected;
  expect(collected).toEqual([
    {
      agentId: agent.id,
      provider: "codex",
      sessionId: agent.persistence?.sessionId,
    },
  ]);
  expect(h.closes).toBe(1);
  expect(h.manager.getAgent(agent.id)).toBeNull();

  const persisted = await h.storage.get(agent.id);
  expect(persisted?.lastStatus).toBe("closed");
  expect(persisted?.lastError).toBe("Requested fake provider failure");
  expect(persisted?.requiresAttention).toBe(true);
  expect(persisted?.attentionReason).toBe("error");

  const resumed = await h.manager.runAgent(agent.id, "recover after collection");
  expect(resumed.sessionId).toBe(agent.persistence?.sessionId);
  expect(h.prompts).toEqual(["emit a turn failure", "recover after collection"]);
  expect(h.manager.getAgent(agent.id)?.lifecycle).toBe("idle");
});

test("idle cleanup collects an idle parent whose managed child settled in error", async () => {
  const h = idleCleanupHarness();
  const parent = await h.create();
  const child = await h.create({ [PARENT_AGENT_ID_LABEL]: parent.id });
  h.probes[0] = async () => true;
  h.probes[1] = async () => true;
  await expect(h.manager.runAgent(child.id, "emit a turn failure")).rejects.toThrow(
    "Requested fake provider failure",
  );
  await h.manager.flush();

  expect(h.manager.getAgent(parent.id)?.lifecycle).toBe("idle");
  expect(h.manager.getAgent(child.id)?.lifecycle).toBe("error");

  const collected = (await h.sweep({ now: h.later(61) })).collected;
  expect(collected.map((entry) => entry.agentId).sort()).toEqual([parent.id, child.id].sort());
  expect(h.closes).toBe(2);
  expect(h.manager.getAgent(parent.id)).toBeNull();
  expect(h.manager.getAgent(child.id)).toBeNull();
});

test("idle cleanup retains an idle parent while its error-state managed child owns background work", async () => {
  const h = idleCleanupHarness();
  const parent = await h.create();
  const child = await h.create({ [PARENT_AGENT_ID_LABEL]: parent.id });
  h.probes[0] = async () => true;
  h.probes[1] = async () => false;
  await expect(h.manager.runAgent(child.id, "emit a turn failure")).rejects.toThrow(
    "Requested fake provider failure",
  );
  await h.manager.flush();

  expect((await h.sweep({ now: h.later(61) })).collected).toEqual([]);
  expect(h.closes).toBe(0);

  h.probes[1] = async () => true;
  expect((await h.sweep({ now: h.later(62) })).collected).toEqual([]);
  expect((await h.sweep({ now: h.later(121) })).collected).toEqual([]);
  expect(h.closes).toBe(0);

  const collected = (await h.sweep({ now: h.later(122) })).collected;
  expect(collected.map((entry) => entry.agentId).sort()).toEqual([parent.id, child.id].sort());
  expect(h.closes).toBe(2);
});

describe("agent options", () => {
  class OptionsSession extends TestAgentSession {
    readonly applied: ProviderOptions[] = [];
    rejectWith: Error | null = null;
    /** Holds the next apply only; the one after it is answered at once. */
    applyGate: Promise<void> | null = null;
    /** What the session says it ended up with after the next apply. */
    ended: Record<string, unknown> = {};
    openOptionsPatch: Record<string, unknown> = {};
    runtimeModel: string | null = null;
    /** The model the next apply moves the session to, as a provider's connection option does. */
    movesModelTo: string | null = null;

    async applyOptions(options: ProviderOptions): Promise<Record<string, unknown>> {
      if (this.rejectWith) throw this.rejectWith;
      const gate = this.applyGate;
      this.applyGate = null;
      await gate;
      this.applied.push(options);
      if (this.movesModelTo) this.runtimeModel = this.movesModelTo;
      return this.ended;
    }

    override async getRuntimeInfo() {
      const info = await super.getRuntimeInfo();
      return this.runtimeModel ? { ...info, model: this.runtimeModel } : info;
    }
  }

  class OptionsClient extends TestAgentClient {
    session: OptionsSession | null = null;
    openOptionsPatch: Record<string, unknown> = {};
    runtimeModel: string | null = null;

    // Stands in for the `config.json` provider defaults the registry wrapper merges in.
    effectiveOptions(own: ProviderOptions | undefined): ProviderOptions {
      return { service_tier: "default", ...own };
    }

    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      this.session = new OptionsSession(config);
      this.session.openOptionsPatch = this.openOptionsPatch;
      this.session.runtimeModel = this.runtimeModel;
      return this.session;
    }
  }

  async function createOptionsAgent(
    providerOptions?: ProviderOptions,
    openOptionsPatch: Record<string, unknown> = {},
    opened: { model?: string; runtimeModel?: string } = {},
  ) {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-options-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const client = new OptionsClient();
    client.openOptionsPatch = openOptionsPatch;
    client.runtimeModel = opened.runtimeModel ?? null;
    const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
    const agent = await manager.createAgent(
      {
        provider: "codex",
        cwd: workdir,
        ...(opened.model ? { model: opened.model } : {}),
        ...(providerOptions ? { providerOptions } : {}),
      },
      undefined,
      { workspaceId: undefined },
    );
    return { manager, client, storage, agentId: agent.id };
  }

  test("config.json defaults show as effective options without entering the agent's own options", async () => {
    const { manager, agentId } = await createOptionsAgent({ web_search: true });

    const agent = manager.getAgent(agentId);
    expect(agent?.config.providerOptions).toEqual({ web_search: true });
    expect(agent?.effectiveOptions).toEqual({ service_tier: "default", web_search: true });
    expect(toAgentPayload(agent!).options).toEqual({ service_tier: "default", web_search: true });
  });

  test("a stored legacy Codex record reads its saved Fast speed as the speed its control selects", () => {
    const manager = new AgentManager({ clients: { codex: new OptionsClient() }, logger });
    // Written by a daemon that took `fast_mode`; never reopened since the upgrade.
    const record = parseStoredAgentRecord({
      id: "agent-legacy-fast",
      provider: "codex",
      cwd: "/repo",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      lastStatus: "closed",
      config: { featureValues: { fast_mode: true } },
      features: [
        {
          type: "select",
          id: "service_tier",
          label: "Speed",
          value: "fast",
          options: [
            { id: "default", label: "Normal", isDefault: true },
            { id: "fast", label: "Fast" },
          ],
        },
      ],
      persistence: { provider: "codex", sessionId: "thread-1" },
    });

    const payload = buildStoredAgentPayload(record, ["codex"], (provider, own) =>
      manager.effectiveOptionsFor(provider, own),
    );

    expect(payload.options).toEqual({ service_tier: "fast" });
    expect(payload.features).toEqual([
      expect.objectContaining({ id: "service_tier", value: "fast" }),
    ]);
  });

  test("a stored record with a malformed legacy speed still reads; opening it is what rejects it", () => {
    const manager = new AgentManager({ clients: { codex: new OptionsClient() }, logger });
    // An older daemon accepted any value here; this one rejects it on create and on change.
    const record = parseStoredAgentRecord({
      id: "agent-legacy-malformed",
      provider: "codex",
      cwd: "/repo",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      lastStatus: "closed",
      config: { providerOptions: { fast_mode: "false" } },
      persistence: { provider: "codex", sessionId: "thread-2" },
    });

    const payload = buildStoredAgentPayload(record, ["codex"], (provider, own) =>
      manager.effectiveOptionsFor(provider, own),
    );

    expect(payload.options).toEqual({ service_tier: "default", fast_mode: "false" });
  });

  test("setAgentOptions hands the provider only the keys the patch sets", async () => {
    const { manager, client, storage, agentId } = await createOptionsAgent({ web_search: true });

    await manager.setAgentOptions(agentId, { service_tier: "fast" });

    expect(client.session?.applied).toEqual([{ service_tier: "fast" }]);
    const agent = manager.getAgent(agentId);
    expect(agent?.config.providerOptions).toEqual({ web_search: true, service_tier: "fast" });
    expect(agent?.effectiveOptions).toEqual({ service_tier: "fast", web_search: true });
    await manager.flush();
    expect((await storage.get(agentId))?.config?.providerOptions).toEqual({
      web_search: true,
      service_tier: "fast",
    });
  });

  test("an option that moves the agent to another model reopens on that model", async () => {
    const { manager, client, storage, agentId } = await createOptionsAgent(
      undefined,
      {},
      { model: "first-connection-model" },
    );
    client.session!.movesModelTo = "second-connection-model";

    await manager.setAgentOptions(agentId, { web_search: true });

    expect(manager.getAgent(agentId)?.config.model).toBe("second-connection-model");
    await manager.flush();
    expect((await storage.get(agentId))?.config?.model).toBe("second-connection-model");
  });

  test("an option that leaves the model alone keeps the model the user chose", async () => {
    const { manager, agentId } = await createOptionsAgent(
      undefined,
      {},
      { model: "alias", runtimeModel: "canonical" },
    );

    await manager.setAgentOptions(agentId, { web_search: true });

    expect(manager.getAgent(agentId)?.config.model).toBe("alias");
  });

  test("a patch key is resolved against the configured defaults, merging nested objects", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-options-"));
    const client = new OptionsClient();
    client.effectiveOptions = (own) =>
      mergeProviderOptions({ sandbox: { enabled: true, failIfUnavailable: true } }, own) ?? {};
    const manager = new AgentManager({
      clients: { codex: client },
      registry: new AgentStorage(join(workdir, "agents"), logger),
      logger,
    });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });

    await manager.setAgentOptions(agent.id, {
      sandbox: { network: { allowedDomains: ["a.test"] } },
    });

    expect(client.session?.applied).toEqual([
      {
        sandbox: {
          enabled: true,
          failIfUnavailable: true,
          network: { allowedDomains: ["a.test"] },
        },
      },
    ]);
    expect(manager.getAgent(agent.id)?.config.providerOptions).toEqual({
      sandbox: { network: { allowedDomains: ["a.test"] } },
    });
    // The snapshot shows what the provider was given, defaults included, and keeps showing it.
    await manager.markAgentUnread(agent.id);
    expect(manager.getAgent(agent.id)?.effectiveOptions).toEqual({
      sandbox: {
        enabled: true,
        failIfUnavailable: true,
        network: { allowedDomains: ["a.test"] },
      },
    });
  });

  test("setAgentOptions sends a removal to the provider like any change, as the default it falls back to", async () => {
    const { manager, client, agentId } = await createOptionsAgent({ service_tier: "fast" });

    await manager.setAgentOptions(agentId, { service_tier: null });

    expect(client.session?.applied).toEqual([{ service_tier: "default" }]);
    const agent = manager.getAgent(agentId);
    expect(agent?.config.providerOptions).toBeUndefined();
    expect(agent?.effectiveOptions).toEqual({ service_tier: "default" });
  });

  test("a removal with no default is sent as null", async () => {
    const { manager, client, agentId } = await createOptionsAgent({ web_search: true });

    await manager.setAgentOptions(agentId, { web_search: null });

    expect(client.session?.applied).toEqual([{ web_search: null }]);
    expect(manager.getAgent(agentId)?.config.providerOptions).toBeUndefined();
  });

  test("a value the provider kept through a removal is stored", async () => {
    const { manager, client, agentId } = await createOptionsAgent({ web_search: true });
    client.session!.ended = { web_search: true };

    await manager.setAgentOptions(agentId, { web_search: null });

    const agent = manager.getAgent(agentId);
    expect(agent?.config.providerOptions).toEqual({ web_search: true });
    expect(agent?.effectiveOptions).toEqual({ service_tier: "default", web_search: true });
  });

  test("what the provider ended up with is stored together with the patch", async () => {
    const { manager, client, agentId } = await createOptionsAgent();
    client.session!.ended = { service_tier: "slow" };

    await manager.setAgentOptions(agentId, { service_tier: "fast", plan_mode: true });

    expect(manager.getAgent(agentId)?.config.providerOptions).toEqual({
      service_tier: "slow",
      plan_mode: true,
    });
  });

  test("the difference a session opened with is stored before the agent is published", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-options-"));
    const client = new OptionsClient();
    client.openOptionsPatch = { service_tier: "slow", web_search: null };
    const manager = new AgentManager({
      clients: { codex: client },
      registry: new AgentStorage(join(workdir, "agents"), logger),
      logger,
    });
    const published: Array<ProviderOptions | undefined> = [];
    manager.subscribe((event) => {
      if (event.type === "agent_state") published.push(event.agent.config.providerOptions);
    });

    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, providerOptions: { web_search: true } },
      undefined,
      { workspaceId: undefined },
    );

    expect(agent.config.providerOptions).toEqual({ service_tier: "slow" });
    expect(published.length).toBeGreaterThan(0);
    expect(published.every((options) => options?.service_tier === "slow")).toBe(true);
  });

  test("a default edited while the session is opening does not change the opening snapshot", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-options-"));
    const client = new OptionsClient();
    let tier = "default";
    client.effectiveOptions = (own) => ({ service_tier: tier, ...own });
    const open = client.createSession.bind(client);
    client.createSession = async (config) => {
      const session = await open(config);
      // The user edits the default in config.json after the provider has launched.
      tier = "fast";
      return session;
    };
    const manager = new AgentManager({
      clients: { codex: client },
      registry: new AgentStorage(join(workdir, "agents"), logger),
      logger,
    });

    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });

    expect(agent.effectiveOptions).toEqual({ service_tier: "default" });
  });

  test("an option the session dropped when opening does not come back from a configured default", async () => {
    const { manager, agentId } = await createOptionsAgent(undefined, { service_tier: null });

    const agent = manager.getAgent(agentId);
    expect(agent?.effectiveOptions).toEqual({});
    await manager.markAgentUnread(agentId);
    expect(toAgentPayload(manager.getAgent(agentId)!).options).toEqual({});
  });

  test("an option without a control is settable through the patch and readable in the snapshot", async () => {
    const { manager, client, storage, agentId } = await createOptionsAgent();

    await manager.setAgentOptions(agentId, { sandbox_mode: "read-only" });

    expect(client.session?.applied).toEqual([{ sandbox_mode: "read-only" }]);
    const agent = manager.getAgent(agentId);
    expect(agent?.config.providerOptions).toEqual({ sandbox_mode: "read-only" });
    expect(toAgentPayload(agent!).options).toEqual({
      service_tier: "default",
      sandbox_mode: "read-only",
    });
    await manager.flush();
    expect((await storage.get(agentId))?.config?.providerOptions).toEqual({
      sandbox_mode: "read-only",
    });
  });

  test("overlapping patches reach the provider one after the other, and both land", async () => {
    const { manager, client, agentId } = await createOptionsAgent();
    let release!: () => void;
    client.session!.applyGate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const slow = manager.setAgentOptions(agentId, { sandbox_mode: "read-only" });
    const next = manager.setAgentOptions(agentId, { web_search: true });
    await new Promise<void>((resolve) => setTimeout(resolve, 20));
    // The second patch waits for the first to be answered: the provider never sees two at once.
    expect(client.session?.applied).toEqual([]);
    release();
    await Promise.all([slow, next]);

    expect(client.session?.applied).toEqual([{ sandbox_mode: "read-only" }, { web_search: true }]);
    expect(manager.getAgent(agentId)?.config.providerOptions).toEqual({
      sandbox_mode: "read-only",
      web_search: true,
    });
  });

  test("a stored agent that is not loaded still reports its effective options", async () => {
    const { manager, agentId } = await createOptionsAgent({ web_search: true });
    await manager.closeAgent(agentId);
    const states: ManagedAgent[] = [];
    manager.subscribe(
      (event) => {
        if (event.type === "agent_state" && event.agent.id === agentId) states.push(event.agent);
      },
      { replayState: false },
    );

    await manager.markAgentUnread(agentId);

    expect(states.at(-1)?.effectiveOptions).toEqual({ service_tier: "default", web_search: true });
  });

  test("editing a provider default does not change the options of a loaded agent", async () => {
    const { manager, client, agentId } = await createOptionsAgent({ web_search: true });
    expect(manager.getAgent(agentId)?.effectiveOptions).toEqual({
      service_tier: "default",
      web_search: true,
    });

    // The user edits the default in config.json while the agent is running.
    client.effectiveOptions = (own) => ({ service_tier: "fast", ...own });
    await manager.markAgentUnread(agentId);

    const agent = manager.getAgent(agentId);
    expect(agent?.effectiveOptions).toEqual({ service_tier: "default", web_search: true });
    expect(toAgentPayload(agent!).options).toEqual({ service_tier: "default", web_search: true });
  });

  test("a provider that rejects an option leaves the stored options unchanged", async () => {
    const { manager, client, agentId } = await createOptionsAgent({ web_search: false });
    client.session!.rejectWith = new Error("fast mode unavailable");

    await expect(manager.setAgentOptions(agentId, { web_search: true })).rejects.toThrow(
      "fast mode unavailable",
    );

    expect(manager.getAgent(agentId)?.config.providerOptions).toEqual({ web_search: false });
  });

  test("a provider whose session cannot apply options rejects a patch and stores nothing", async () => {
    // Like a provider with no live option support: the session has no `applyOptions`.
    class NoOptionsSession extends TestAgentSession {
      constructor(config: AgentSessionConfig) {
        super(config);
        Object.defineProperty(this, "applyOptions", { value: undefined });
      }
    }
    class NoOptionsClient extends TestAgentClient {
      override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
        return new NoOptionsSession(config);
      }
    }
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-no-options-"));
    const manager = new AgentManager({
      clients: { codex: new NoOptionsClient() },
      registry: new AgentStorage(join(workdir, "agents"), logger),
      logger,
    });
    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, providerOptions: { web_search: false } },
      undefined,
      { workspaceId: undefined },
    );

    await expect(manager.setAgentOptions(agent.id, { web_search: true })).rejects.toThrow(
      /web_search.*cannot change on a running session/,
    );

    expect(manager.getAgent(agent.id)?.config.providerOptions).toEqual({ web_search: false });
  });

  test("agent.create.before hook featureValues fold into providerOptions", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-hook-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const client = new OptionsClient();
    const manager = new AgentManager({
      clients: { codex: client },
      registry: storage,
      logger,
      pluginLifecycle: {
        emit: () => {},
        before: async (_name, request) => ({
          ...request,
          config: { ...request.config, featureValues: { web_search: true } },
        }),
      },
    });

    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });

    expect(manager.getAgent(created.id)?.config.providerOptions).toEqual({ web_search: true });
    expect(manager.getAgent(created.id)?.config).not.toHaveProperty("featureValues");
  });

  test("agent.create.before hook featureValues edit overrides an option the create already set", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-hook-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const client = new OptionsClient();
    const manager = new AgentManager({
      clients: { codex: client },
      registry: storage,
      logger,
      pluginLifecycle: {
        emit: () => {},
        // A plugin written against the previous SDK: flips one value, leaves the rest.
        before: async (name, request) =>
          name === "agent.create.before"
            ? {
                ...request,
                config: {
                  ...request.config,
                  featureValues: { ...request.config.featureValues, web_search: true },
                },
              }
            : request,
      },
    });

    const created = await manager.createAgent(
      { provider: "codex", cwd: workdir, providerOptions: { web_search: false, plan_mode: true } },
      undefined,
      { workspaceId: undefined },
    );

    expect(manager.getAgent(created.id)?.config.providerOptions).toEqual({
      web_search: true,
      plan_mode: true,
    });
  });

  test("agent.create.before hook leaving featureValues untouched keeps providerOptions edits", async () => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-hook-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const client = new OptionsClient();
    const manager = new AgentManager({
      clients: { codex: client },
      registry: storage,
      logger,
      pluginLifecycle: {
        emit: () => {},
        before: async (name, request) =>
          name === "agent.create.before"
            ? {
                ...request,
                config: {
                  ...request.config,
                  providerOptions: { ...request.config.providerOptions, plan_mode: false },
                },
              }
            : request,
      },
    });

    const created = await manager.createAgent(
      { provider: "codex", cwd: workdir, providerOptions: { web_search: false, plan_mode: true } },
      undefined,
      { workspaceId: undefined },
    );

    expect(manager.getAgent(created.id)?.config.providerOptions).toEqual({
      web_search: false,
      plan_mode: false,
    });
  });

  describe.each([
    {
      name: "deletes a key",
      edit: (values: Record<string, unknown> | undefined) => {
        const { web_search: _removed, ...rest } = values ?? {};
        return { featureValues: rest };
      },
      expected: { plan_mode: true },
    },
    {
      name: "empties featureValues",
      edit: () => ({ featureValues: {} }),
      expected: {},
    },
    {
      name: "drops featureValues",
      edit: () => ({ featureValues: undefined }),
      expected: {},
    },
  ])("agent.create.before hook that $name", ({ edit, expected }) => {
    test("removes those options from the new agent", async () => {
      const workdir = mkdtempSync(join(tmpdir(), "agent-manager-hook-"));
      const manager = new AgentManager({
        clients: { codex: new OptionsClient() },
        registry: new AgentStorage(join(workdir, "agents"), logger),
        logger,
        pluginLifecycle: {
          emit: () => {},
          before: async (name, request) =>
            name === "agent.create.before"
              ? {
                  ...request,
                  config: { ...request.config, ...edit(request.config.featureValues) },
                }
              : request,
        },
      });

      const created = await manager.createAgent(
        { provider: "codex", cwd: workdir, providerOptions: { web_search: true, plan_mode: true } },
        undefined,
        { workspaceId: undefined },
      );

      expect(manager.getAgent(created.id)?.config.providerOptions).toEqual(expected);
    });
  });
});

test("folds provider background work and clears it when the agent closes", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-background-work-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let activeSession: TestAgentSession | null = null;
  class BackgroundWorkClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new TestAgentSession(config);
      return activeSession;
    }
  }
  const manager = new AgentManager({
    clients: { codex: new BackgroundWorkClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000201",
  });
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { agentId: snapshot.id, replayState: false });

  activeSession?.pushEvent({
    type: "background_work",
    provider: "codex",
    items: [{ id: "bash-1", kind: "shell", description: "sleep 20" }],
  });

  await vi.waitFor(() =>
    expect(manager.listAgentBackgroundWork(snapshot.id)).toEqual([
      { id: "bash-1", kind: "shell", description: "sleep 20", startedAt: expect.any(String) },
    ]),
  );
  expect(events).toContainEqual({
    type: "background_work",
    agentId: snapshot.id,
    items: [expect.objectContaining({ id: "bash-1" })],
  });
  expect(manager.getAgent(snapshot.id)?.lifecycle).toBe("idle");
  expect(manager.getAgentBackgroundWorkSummary(snapshot.id)).toEqual({ count: 1 });
  expect(
    events.some((event) => event.type === "agent_stream" && event.event.type === "background_work"),
  ).toBe(false);

  await manager.closeAgent(snapshot.id);

  expect(events).toContainEqual({ type: "background_work", agentId: snapshot.id, items: [] });
  expect(manager.getAgentBackgroundWorkSummary(snapshot.id)).toBeUndefined();
});

test("an agent is waiting on its counted background work plus the agents it awaits", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-waiting-on-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let activeSession: TestAgentSession | null = null;
  class BackgroundWorkClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new TestAgentSession(config);
      return activeSession;
    }
  }
  const manager = new AgentManager({
    clients: { codex: new BackgroundWorkClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000203",
  });
  const snapshot = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const awaited = new Map<string, number>();
  const listeners = new Set<(agentId: string) => void>();
  manager.setAwaitedAgents({
    awaitedCount: (agentId) => awaited.get(agentId) ?? 0,
    onAwaitedChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { agentId: snapshot.id, replayState: false });
  expect(manager.getAgentWaitingOn(snapshot.id)).toBe(0);

  // A heartbeat is listed but not counted.
  manager.setDaemonBackgroundWork({
    agentId: snapshot.id,
    namespace: "heartbeat",
    id: "schedule-1",
    kind: "heartbeat",
    countsAsRunning: false,
    description: "Check build",
    startedAt: "2026-10-06T10:00:00.000Z",
    stop: async () => undefined,
  });
  expect(manager.getAgentWaitingOn(snapshot.id)).toBe(0);

  activeSession?.pushEvent({
    type: "background_work",
    provider: "codex",
    items: [{ id: "bash-1", kind: "shell", description: "sleep 20" }],
  });
  await vi.waitFor(() => expect(manager.getAgentWaitingOn(snapshot.id)).toBe(1));

  awaited.set(snapshot.id, 2);
  for (const listener of listeners) listener(snapshot.id);
  expect(manager.getAgentWaitingOn(snapshot.id)).toBe(3);
  expect(events).toContainEqual({ type: "waiting_on", agentId: snapshot.id });
});

test("PR watches count toward waitingOn across idle runtime cleanup while heartbeats stay excluded", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-pr-watch-waiting-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const prUrl = "https://github.com/owner/repo/pull/42";
  let sessionCount = 0;
  class ResumableClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      const session = new TestAgentSession(config);
      sessionCount += 1;
      session.describePersistence = () => ({
        provider: "codex",
        sessionId: `session-${sessionCount}`,
      });
      return session;
    }
    override async resumeSession(config: AgentSessionConfig): Promise<AgentSession> {
      return this.createSession(config);
    }
  }
  const manager = new AgentManager({
    clients: { codex: new ResumableClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000205",
  });
  let callbacks: Parameters<ChangeRequestSource["observe"]>[1] | undefined;
  const openSnapshot: ChangeRequestSnapshot = {
    state: "open",
    headSha: "aaa",
    checksState: "pending",
    checks: [],
    reviewDecision: null,
    activity: [],
  };
  const source: ChangeRequestSource = {
    resolve: (input) => input,
    describe: () => "owner/repo #42",
    observe: (_address, nextCallbacks) => {
      callbacks = nextCallbacks;
      queueMicrotask(() => void nextCallbacks.snapshot(openSnapshot));
      return () => {
        callbacks = undefined;
      };
    },
  };
  const router: ChangeRequestRouter = {
    async resolve(input) {
      return { forge: "github", url: input };
    },
    source(forge) {
      return forge === "github" ? source : null;
    },
  };
  const messages = createAgentMessageDelivery({
    store: createMemoryAgentMessageQueueStore(),
    isRunning: () => false,
    subscribe: () => () => {},
    async dispatch() {
      return "turn_started";
    },
    onError(error) {
      throw error;
    },
  });
  const watches = createChangeRequestWatches({
    router,
    paseoHome: workdir,
    logger,
    isActive: async (id) => Boolean(manager.getAgent(id) || (await storage.get(id))),
    messages: () => messages,
    backgroundWork: manager,
  });
  let now = Date.now();
  const cleanup = createIdleRuntimeCleanup({
    enabled: true,
    runtimes: () => manager.getRuntimeCleanupCandidates(),
    isProtected: () => false,
    logger,
    now: () => now,
    schedule: () => () => {},
  });
  try {
    await messages.start();
    await watches.start();
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    manager.setDaemonBackgroundWork({
      agentId: created.id,
      namespace: "heartbeat",
      id: "hb-1",
      kind: "heartbeat",
      countsAsRunning: false,
      description: "Periodic check",
      startedAt: "2026-10-06T10:00:00.000Z",
      stop: async () => undefined,
    });
    expect(manager.getAgentWaitingOn(created.id)).toBe(0);
    expect(
      deriveAgentStateBucket({
        status: "idle",
        waitingOn: manager.getAgentWaitingOn(created.id),
        backgroundWork: manager.getAgentBackgroundWorkSummary(created.id),
      }),
    ).toBe("done");

    await watches.subscribe(created.id, prUrl);
    expect(manager.getAgentWaitingOn(created.id)).toBe(1);
    expect(manager.getAgentBackgroundWorkSummary(created.id)).toEqual({
      count: 2,
      runningCount: 1,
      heartbeatCount: 1,
    });
    expect(
      deriveAgentStateBucket({
        status: "idle",
        waitingOn: manager.getAgentWaitingOn(created.id),
        backgroundWork: manager.getAgentBackgroundWorkSummary(created.id),
      }),
    ).toBe("waiting");

    // Idle runtime cleanup can still collect the CLI process while the daemon PR watch stays active.
    now += 61 * 60_000;
    const swept = await cleanup.sweep();
    expect(swept.collected.map((entry) => entry.agentId)).toEqual([created.id]);
    expect(manager.getAgent(created.id)).toBeNull();
    const stored = await storage.get(created.id);
    expect(stored).not.toBeNull();
    const storedPayload = buildStoredAgentPayload(
      stored!,
      ["codex"],
      (_provider, own) => own ?? {},
      manager.getAgentBackgroundWorkSummary(created.id),
      manager.getAgentWaitingOn(created.id),
    );
    expect(storedPayload.waitingOn).toBe(1);
    expect(
      deriveAgentStateBucket({
        status: storedPayload.status,
        waitingOn: storedPayload.waitingOn,
        backgroundWork: storedPayload.backgroundWork,
        requiresAttention: true,
        attentionReason: "finished",
      }),
    ).toBe("waiting");

    // Completing (merging) the PR drops waitingOn back to 0 and unmasks finished attention.
    await callbacks?.snapshot({ ...openSnapshot, state: "merged" });
    expect(manager.getAgentWaitingOn(created.id)).toBe(0);
    expect(manager.getAgentBackgroundWorkSummary(created.id)).toEqual({
      count: 1,
      runningCount: 0,
      heartbeatCount: 1,
    });
    expect(
      deriveAgentStateBucket({
        status: storedPayload.status,
        waitingOn: manager.getAgentWaitingOn(created.id),
        backgroundWork: manager.getAgentBackgroundWorkSummary(created.id),
        requiresAttention: true,
        attentionReason: "finished",
      }),
    ).toBe("attention");
  } finally {
    await cleanup.close();
    await watches.close();
    await messages.close();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("does not deliver an internal agent's background work to global subscribers", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-background-work-internal-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let activeSession: TestAgentSession | null = null;
  class BackgroundWorkClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new TestAgentSession(config);
      return activeSession;
    }
  }
  const manager = new AgentManager({
    clients: { codex: new BackgroundWorkClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000202",
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { replayState: false });
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, internal: true },
    undefined,
    { workspaceId: undefined },
  );
  const agentEvents: AgentManagerEvent[] = [];
  manager.subscribe((event) => agentEvents.push(event), {
    agentId: agent.id,
    replayState: false,
  });

  activeSession?.pushEvent({
    type: "background_work",
    provider: "codex",
    items: [{ id: "bash-1", kind: "shell", description: null }],
  });
  // The per-agent subscriber proves the event was emitted before the global one is checked.
  await vi.waitFor(() =>
    expect(agentEvents).toContainEqual(
      expect.objectContaining({ type: "background_work", agentId: agent.id }),
    ),
  );

  expect(events.some((event) => event.type === "background_work")).toBe(false);
  await expect(
    manager.stopAgentBackgroundWork({ agentId: agent.id, itemId: "bash-1", stopToken: "token" }),
  ).rejects.toThrow("Unknown agent");
});

test("stops only a currently owned public background item with its current token", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-background-stop-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const stopped: string[] = [];
  let activeSession: TestAgentSession | null = null;
  class StoppableSession extends TestAgentSession {
    async stopBackgroundWork(id: string) {
      stopped.push(id);
    }
  }
  class BackgroundWorkClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new StoppableSession(config);
      return activeSession;
    }
  }
  const manager = new AgentManager({
    clients: { codex: new BackgroundWorkClient() },
    registry: storage,
    logger,
    idFactory: () => "00000000-0000-4000-8000-000000000204",
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  activeSession?.pushEvent({
    type: "background_work",
    provider: "codex",
    items: [
      { id: "one", kind: "shell", description: null, canStop: true },
      { id: "two", kind: "other", description: null },
    ],
  });
  await vi.waitFor(() => expect(manager.listAgentBackgroundWork(agent.id)).toHaveLength(2));
  const [one] = manager.listAgentBackgroundWork(agent.id);
  await expect(
    manager.stopAgentBackgroundWork({ agentId: agent.id, itemId: "one", stopToken: "stale-token" }),
  ).rejects.toThrow();
  await expect(
    manager.stopAgentBackgroundWork({
      agentId: agent.id,
      itemId: "two",
      stopToken: one.stopToken!,
    }),
  ).rejects.toThrow();
  await manager.stopAgentBackgroundWork({
    agentId: agent.id,
    itemId: "one",
    stopToken: one.stopToken!,
  });
  expect(stopped).toEqual(["one"]);
  activeSession?.pushEvent({
    type: "background_work",
    provider: "codex",
    items: [{ id: "one", kind: "shell", description: null }],
  });
  activeSession?.pushEvent({
    type: "background_work",
    provider: "codex",
    items: [{ id: "one", kind: "shell", description: null, canStop: true }],
  });
  await expect(
    manager.stopAgentBackgroundWork({
      agentId: agent.id,
      itemId: "one",
      stopToken: one.stopToken!,
    }),
  ).rejects.toThrow();
  expect(stopped).toEqual(["one"]);
  await manager.closeAgent(agent.id);
});

test("lists and stops heartbeat background work across provider session closure", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-background-heartbeat-"));
  const stopped: string[] = [];
  let activeSession: TestAgentSession | undefined;
  class StoppableSession extends TestAgentSession {
    async stopBackgroundWork(id: string) {
      stopped.push(id);
    }
  }
  class BackgroundWorkClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      activeSession = new StoppableSession(config);
      return activeSession;
    }
  }
  const manager = new AgentManager({
    clients: { codex: new BackgroundWorkClient() },
    registry: new AgentStorage(join(workdir, "agents"), logger),
    logger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const events: AgentManagerEvent[] = [];
  manager.subscribe((event) => events.push(event), { agentId: agent.id, replayState: false });
  const heartbeatKey = { agentId: agent.id, namespace: "heartbeat", id: "schedule-1" } as const;
  const heartbeat = {
    ...heartbeatKey,
    kind: "heartbeat",
    countsAsRunning: false,
    description: "Check build",
    startedAt: "2026-10-06T10:00:00.000Z",
    stop: async () => {
      stopped.push("schedule-1");
      manager.removeDaemonBackgroundWork(heartbeatKey);
    },
  };
  try {
    manager.setDaemonBackgroundWork(heartbeat);
    const [item] = manager.listAgentBackgroundWork(agent.id);
    expect(item).toMatchObject({
      kind: "heartbeat",
      description: "Check build",
      startedAt: heartbeat.startedAt,
      canStop: true,
      stopToken: expect.any(String),
    });
    manager.setDaemonBackgroundWork({ ...heartbeat, description: "Check CI" });
    const renamed = { ...item, description: "Check CI" };

    activeSession?.pushEvent({
      type: "background_work",
      provider: "codex",
      items: [{ id: item.id, kind: "shell", description: null, canStop: true }],
    });
    await vi.waitFor(() =>
      expect(manager.getAgentBackgroundWorkSummary(agent.id)).toEqual({
        count: 2,
        runningCount: 1,
        heartbeatCount: 1,
      }),
    );
    const providerItem = manager
      .listAgentBackgroundWork(agent.id)
      .find((row) => row.kind === "shell")!;
    expect(providerItem.id).not.toBe(item.id);
    expect(events).toContainEqual({
      type: "background_work",
      agentId: agent.id,
      items: expect.arrayContaining([providerItem, renamed]),
    });
    await manager.stopAgentBackgroundWork({
      agentId: agent.id,
      itemId: providerItem.id,
      stopToken: providerItem.stopToken!,
    });
    expect(stopped).toEqual([item.id]);

    const eventsBeforeClose = events.length;
    await manager.closeAgent(agent.id);
    expect(manager.getAgent(agent.id)).toBeNull();
    expect(manager.listAgentBackgroundWork(agent.id)).toEqual([renamed]);
    expect(manager.getAgentBackgroundWorkSummary(agent.id)).toEqual({
      count: 1,
      runningCount: 0,
      heartbeatCount: 1,
    });
    expect(events.slice(eventsBeforeClose)).toContainEqual({
      type: "background_work",
      agentId: agent.id,
      items: [renamed],
    });

    const stop = { agentId: agent.id, itemId: item.id, stopToken: item.stopToken! };
    await expect(manager.stopAgentBackgroundWork(stop)).rejects.toThrow();
    await expect(
      manager.stopAgentBackgroundWork({
        ...stop,
        stopToken: providerItem.stopToken!,
        canManageAutomation: true,
      }),
    ).rejects.toThrow();
    expect(stopped).toEqual([item.id]);
    await manager.stopAgentBackgroundWork({ ...stop, canManageAutomation: true });
    expect(stopped).toEqual([item.id, "schedule-1"]);
    expect(manager.getAgentBackgroundWorkSummary(agent.id)).toBeUndefined();
    expect(events.at(-1)).toEqual({ type: "background_work", agentId: agent.id, items: [] });

    manager.setDaemonBackgroundWork(heartbeat);
    await expect(
      manager.stopAgentBackgroundWork({ ...stop, canManageAutomation: true }),
    ).rejects.toThrow();
    expect(manager.listAgentBackgroundWork(agent.id)[0].stopToken).not.toBe(item.stopToken);
  } finally {
    if (manager.getAgent(agent.id)) await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("turns keep distinct identities across an idle runtime collection and resume", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-turn-identity-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new TestAgentClient();
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const collect = runtimeCleanup(manager);
  try {
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const consume = async (prompt: string, clientMessageId: string) => {
      for await (const _event of manager.streamAgent(agent.id, prompt, { clientMessageId })) {
      }
    };
    await consume("first", "first");
    const later = new Date(Date.now() + 61 * 60_000);
    expect((await collect({ now: later })).collected).toHaveLength(1);
    await ensureAgentLoaded(agent.id, { agentManager: manager, agentStorage: storage, logger });
    await consume("second", "second");
    const rows = (await manager.fetchTimeline(agent.id, { limit: 0 })).rows;
    const userTurnIds = rows
      .filter((row) => row.item.type === "user_message")
      .map((row) => row.turnId);
    expect(userTurnIds).toHaveLength(2);
    expect(new Set(userTurnIds).size).toBe(2);
  } finally {
    await manager.closeAgent(manager.listAgents()[0]?.id ?? "missing").catch(() => undefined);
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("workspace archive preserves a loaded history agent stamp and stamps cascaded children", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "workspace-stamp-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });
  try {
    const parent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const child = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      labels: { [PARENT_AGENT_ID_LABEL]: parent.id },
      workspaceId: undefined,
    });
    // Archive stamps are taken when the archive happens, so they follow the agents' activity.
    const stamp = new Date(Date.now() + 60_000).toISOString();
    const laterStamp = new Date(Date.now() + 120_000).toISOString();
    await manager.archiveAgent(parent.id, stamp);
    expect((await storage.get(parent.id))?.archivedAt).toBe(stamp);
    expect((await storage.get(child.id))?.archivedAt).toBe(stamp);
    await ensureAgentLoaded(parent.id, { agentManager: manager, agentStorage: storage, logger });
    await manager.archiveAgent(parent.id, laterStamp);
    expect((await storage.get(parent.id))?.archivedAt).toBe(stamp);
    expect((await storage.get(parent.id))?.updatedAt).toBe(laterStamp);
  } finally {
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
});

test("idle cleanup gives a newly restored runtime a fresh idle window while keeping historical updatedAt", async () => {
  const h = idleCleanupHarness();
  const created = await h.create();
  h.probes[0] = async () => true;
  h.probes[1] = async () => true;
  await h.manager.closeAgent(created.id);
  await h.storage.flush();
  const historicalUpdatedAt = new Date(Date.now() - 180 * 60_000);
  const existingRecord = await h.storage.get(created.id);
  expect(existingRecord).not.toBeNull();
  const staleRecord: StoredAgentRecord = {
    ...existingRecord!,
    updatedAt: historicalUpdatedAt.toISOString(),
    lastActivityAt: historicalUpdatedAt.toISOString(),
  };
  await h.storage.upsert(staleRecord);
  await h.storage.flush();

  const closesBeforeRestore = h.closes;
  const restored = await h.manager.resumeAgentFromPersistence(
    created.persistence!,
    { cwd: created.cwd },
    created.id,
    { updatedAt: historicalUpdatedAt },
  );
  expect(restored.updatedAt.getTime()).toBe(historicalUpdatedAt.getTime());

  // Sweeping 1 minute after restoring an old agent must NOT immediately kill the newly opened runtime.
  expect((await h.sweep({ now: h.later(1) })).collected).toEqual([]);
  expect(h.closes).toBe(closesBeforeRestore);

  // Sweeping 61 minutes after restoration collects the runtime as expected.
  expect((await h.sweep({ now: h.later(61) })).collected).toHaveLength(1);
  expect(h.closes).toBe(closesBeforeRestore + 1);
});

<<<<<<< HEAD
test("an idle provider exit settles a deferred steer notice only once", async () => {
  const manager = new AgentManager({ clients: {}, logger });
  const agent = { id: "child" };
  manager["timelineStore"].initialize(agent.id);
  const recordFinishNotice = vi.fn(async () => undefined);
  Reflect.set(manager, "registry", {
    getCached: () => ({ finishNotice: { status: "armed", messageId: "notice" } }),
    recordFinishNotice,
  });
  const pending = vi.spyOn(manager, "hasPendingSteer").mockReturnValue(true);
  const finish = manager["recordOwnedFinish"].bind(manager);
  await finish(agent as never, "first", "finished", true);
  expect(recordFinishNotice).not.toHaveBeenCalled();
  pending.mockReturnValue(false);
  await finish(agent as never, undefined, "errored", false);
  await finish(agent as never, undefined, "errored", false);
  expect(recordFinishNotice).toHaveBeenCalledTimes(1);
  expect(recordFinishNotice.mock.calls[0]?.slice(0, 3)).toEqual(["child", "first", "errored"]);
=======
test.each([
  ["supported", "turn_completed"],
  ["supported", "turn_canceled"],
  ["supported", "turn_failed"],
  ["unsupported", "turn_completed"],
  ["unsupported", "turn_canceled"],
  ["unsupported", "turn_failed"],
] as const)(
  "queued delivery after %s provider %s never steers or interrupts",
  async (support, ending) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-queued-terminal-"));
    const session =
      support === "supported"
        ? new SteeringTestSession({ provider: "codex", cwd: workdir })
        : new UnsupportedSteeringSession({ provider: "codex", cwd: workdir });
    const client = new (class extends TestAgentClient {
      override async createSession(): Promise<AgentSession> {
        return session;
      }
    })();
    const manager = new AgentManager({ clients: { codex: client }, logger });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    let tick = () => {};
    const delivery = createAgentMessageDelivery({
      store: createMemoryAgentMessageQueueStore(),
      isRunning: (id) => manager.hasInFlightRun(id),
      subscribe: (notify) =>
        manager.subscribe(
          (event) => {
            if (event.type === "agent_state") notify(event.agent.id);
          },
          { replayState: false },
        ),
      schedule: (_delay, callback) => {
        tick = callback;
        return () => {};
      },
      dispatch: async (request) =>
        (
          await startAgentRun(manager, agent.id, request.prompt, logger, {
            idleOnly: request.idleOnly,
            replaceRunning: true,
            activeTurnBehavior: request.activeTurnBehavior,
          })
        ).disposition,
      onError: (error) => {
        throw error;
      },
    });
    const providerStarted = new Promise<void>((resolve) => {
      const unsubscribe = session.subscribe((event) => {
        if (event.type === "turn_started") {
          unsubscribe();
          resolve();
        }
      });
    });
    try {
      await startAgentRun(manager, agent.id, "original", logger);
      await manager.waitForAgentRunStart(agent.id);
      const receipt = await delivery.enqueue({
        recipientId: agent.id,
        text: "queued",
        source: { kind: "agent-message", agentId: "child" },
      });
      tick();
      expect(session.startCount).toBe(1);
      expect(session.interruptCount).toBe(0);
      const turnId = support === "supported" ? "active-turn-1" : "unsupported-turn-1";
      await providerStarted;
      session.pushEvent({
        type: ending,
        provider: "codex",
        turnId,
        ...(ending === "turn_failed" ? { error: "test failure" } : {}),
      } as AgentStreamEvent);
      await receipt.dispatched;
      await manager.waitForAgentRunStart(agent.id);
      expect(session.startCount).toBe(2);
      expect(session.interruptCount).toBe(0);
    } finally {
      await delivery.close();
      await manager.closeAgent(agent.id);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test.each(["turn_completed", "turn_failed", "turn_canceled"] as const)(
  "an autonomous %s publishes readiness after settling its run",
  async (ending) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-autonomous-delivery-"));
    const session = new SteeringTestSession({ provider: "codex", cwd: workdir });
    const client = new (class extends TestAgentClient {
      override async createSession(): Promise<AgentSession> {
        return session;
      }
    })();
    const manager = new AgentManager({ clients: { codex: client }, logger });
    const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    let tick = () => {};
    const settledStates: boolean[] = [];
    const delivery = createAgentMessageDelivery({
      store: createMemoryAgentMessageQueueStore(),
      isRunning: (id) => manager.hasInFlightRun(id),
      subscribe: (notify) =>
        manager.subscribe(
          (event) => {
            if (event.type !== "agent_state") return;
            if (event.agent.lifecycle !== "running")
              settledStates.push(manager.hasInFlightRun(agent.id));
            notify(event.agent.id);
          },
          { agentId: agent.id, replayState: false },
        ),
      schedule: (_delay, callback) => {
        tick = callback;
        return () => {};
      },
      dispatch: async (request) =>
        (
          await startAgentRun(manager, agent.id, request.prompt, logger, {
            idleOnly: request.idleOnly,
          })
        ).disposition,
      onError: (error) => {
        throw error;
      },
    });
    try {
      session.pushEvent({ type: "turn_started", provider: "codex", turnId: "autonomous" });
      await vi.waitFor(() => expect(manager.hasInFlightRun(agent.id)).toBe(true));
      await delivery.enqueue({
        recipientId: agent.id,
        text: "queued report",
        source: { kind: "agent-message", agentId: "child" },
      });
      tick();
      expect(session.startCount).toBe(0);
      session.pushEvent({
        type: ending,
        provider: "codex",
        turnId: "autonomous",
        ...(ending === "turn_failed" ? { error: "test failure" } : {}),
      } as AgentStreamEvent);
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(settledStates).toEqual([false]);
      expect(session.startCount).toBe(1);
    } finally {
      await delivery.close();
      await manager.closeAgent(agent.id);
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("an idle-only prompt waits for idle and checks admission before handoff", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-queued-mode-"));
  class ModeSession extends SteeringTestSession {
    mode = "plan";
    applied: string[] = [];
    startedModes: string[] = [];
    override async setMode(mode?: string) {
      if (!mode) throw new Error("Mode required");
      this.mode = mode;
      this.applied.push(mode);
    }
    override async getCurrentMode() {
      return this.mode;
    }
    override async startTurn(prompt: AgentPromptInput) {
      this.startedModes.push(this.mode);
      return super.startTurn(prompt);
    }
  }
  const session = new ModeSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  await manager.setAgentMode(agent.id, "plan");
  session.applied.length = 0;
  const providerStarted = new Promise<void>((resolve) => {
    const unsubscribe = session.subscribe((event) => {
      if (event.type === "turn_started") {
        unsubscribe();
        resolve();
      }
    });
  });
  const startOther = async () => {
    await startAgentRun(manager, agent.id, "other turn", logger);
    await manager.waitForAgentRunStart(agent.id);
  };
  try {
    await startOther();
    await expect(
      sendPreparedPromptToAgent({
        agentManager: manager,
        agentStorage: storage,
        agentId: agent.id,
        prompt: "queued follow-up",
        sessionMode: "full-access",
        idleOnly: true,
        logger,
      }),
    ).rejects.toBeInstanceOf(AgentTurnBusyError);
    expect(session.mode).toBe("plan");
    expect(session.applied).toEqual([]);
    expect(session.startedModes).toEqual(["plan"]);
    await providerStarted;
    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "active-turn-1" });
    await vi.waitFor(() => expect(manager.hasInFlightRun(agent.id)).toBe(false));

    let queued = true;
    const withdrawn = await sendPreparedPromptToAgent({
      agentManager: manager,
      agentStorage: storage,
      agentId: agent.id,
      prompt: "withdrawn follow-up",
      idleOnly: true,
      admit: () => queued,
      onDispatch: () => {
        queued = false;
      },
      logger,
    });
    await expect(dispatchStarted(withdrawn)).rejects.toThrow("canceled before its turn started");
    expect(session.startPrompts).toEqual(["other turn"]);
    expect(manager.hasInFlightRun(agent.id)).toBe(false);

    await sendPreparedPromptToAgent({
      agentManager: manager,
      agentStorage: storage,
      agentId: agent.id,
      prompt: "queued follow-up",
      sessionMode: "full-access",
      idleOnly: true,
      logger,
    });
    await manager.waitForAgentRunStart(agent.id);
    expect(session.mode).toBe("full-access");
    expect(session.applied).toEqual(["full-access"]);
    expect(session.startedModes).toEqual(["plan", "full-access"]);
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("plugin instructions are recomputed for each launch without changing saved config", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-plugin-prompt-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const client = new TestAgentClient();
  let additions = ["Plugin one", "Plugin two"];
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    appendSystemPrompt: "Daemon",
    pluginSessions: instructionPluginSessions(() => additions),
  });
  const snapshot = await manager.createAgent(
    { provider: "codex", cwd: workdir, systemPrompt: "Saved" },
    undefined,
    { workspaceId: undefined },
  );
  expect(client.createdConfigs[0]).toMatchObject({
    systemPrompt: "Saved",
    daemonAppendSystemPrompt: "Daemon",
    pluginAppendSystemPrompt: ["Plugin one", "Plugin two"],
  });
  expect(snapshot.config.systemPrompt).toBe("Saved");
  expect((await storage.get(snapshot.id))?.config?.systemPrompt).toBe("Saved");
  const handle: AgentPersistenceHandle = {
    provider: "codex",
    sessionId: "prompt-session",
    metadata: { provider: "codex", cwd: workdir, systemPrompt: "Saved" },
  };
  await manager.closeAgent(snapshot.id);
  await manager.resumeAgentFromPersistence(
    handle,
    { cwd: workdir, systemPrompt: "Saved" },
    snapshot.id,
  );
  expect(client.resumeOverrides.at(-1)?.pluginAppendSystemPrompt).toEqual([
    "Plugin one",
    "Plugin two",
  ]);
  additions = ["Changed"];
  await manager.closeAgent(snapshot.id);
  await manager.resumeAgentFromPersistence(
    handle,
    { cwd: workdir, systemPrompt: "Saved" },
    snapshot.id,
  );
  expect(client.resumeOverrides.at(-1)?.pluginAppendSystemPrompt).toEqual(["Changed"]);
  additions = ["Refreshed"];
  await manager.reloadAgentSession(snapshot.id);
  expect(client.resumeOverrides.at(-1)?.pluginAppendSystemPrompt).toEqual(["Refreshed"]);
  additions = [];
  await manager.closeAgent(snapshot.id);
  await manager.resumeAgentFromPersistence(
    handle,
    { cwd: workdir, systemPrompt: "Saved" },
    snapshot.id,
  );
  expect(client.resumeOverrides.at(-1)?.systemPrompt).toBe("Saved");
  expect(client.resumeOverrides.at(-1)?.daemonAppendSystemPrompt).toBe("Daemon");
  expect((await storage.get(snapshot.id))?.config?.systemPrompt).toBe("Saved");
});

function dispatchStarted(dispatch: Awaited<ReturnType<typeof startAgentRun>>): Promise<void> {
  if (dispatch.disposition !== "turn_started") {
    throw new Error(`Expected a started turn, got ${dispatch.disposition}`);
  }
  void dispatch.started.catch(() => undefined);
  return dispatch.started;
}

test("importProviderSession keeps the stats the provider reported with its history", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-import-metrics-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  const turnMetrics = [{ label: "Elapsed", value: "1.2s" }];
  const sessionMetrics = [{ label: "Cost", value: "$0.011" }];

  class ImportClient extends TestAgentClient {
    async importSession(input: ImportProviderSessionInput) {
      return {
        session,
        config: { provider: "codex" as const, cwd: workdir },
        persistence: {
          provider: "codex" as const,
          sessionId: input.providerHandleId,
          nativeHandle: input.providerHandleId,
          metadata: { provider: "codex", cwd: workdir },
        },
        timeline: [
          { item: { type: "user_message" as const, text: "Hi" } },
          { item: { type: "assistant_message" as const, text: "Done" }, turnMetrics },
          { item: { type: "user_message" as const, text: "Again" } },
          { item: { type: "assistant_message" as const, text: "Done again" } },
        ],
        sessionMetrics,
      };
    }
  }

  const manager = new AgentManager({
    clients: { codex: new ImportClient() },
    registry: storage,
    logger,
  });
  const imported = await manager.importProviderSession({
    provider: "codex",
    providerHandleId: "thread-selected",
    cwd: workdir,
    workspaceId: "ws-imported",
  });

  expect(imported.sessionMetrics).toEqual(sessionMetrics);
  expect(
    (await manager.fetchTimeline(imported.id)).rows.map((row) => [
      row.item.type,
      row.turnMetrics ?? null,
    ]),
  ).toEqual([
    ["user_message", null],
    ["assistant_message", turnMetrics],
    ["user_message", null],
    ["assistant_message", null],
  ]);
});

class LaunchWrapRecordingClient extends TestAgentClient {
  readonly sessions: CloseRecordingTestAgentSession[] = [];
  readonly launchContexts: Array<AgentLaunchContext | undefined> = [];
  calls = { create: 0, resume: 0, import: 0 };

  constructor(supportsLaunchWrap: boolean, provider: AgentProvider = "codex") {
    super(provider);
    if (supportsLaunchWrap) this.supportsLaunchWrap = true;
  }

  supportsLaunchWrap?: boolean;

  override async createSession(
    config: AgentSessionConfig,
    launchContext?: AgentLaunchContext,
  ): Promise<AgentSession> {
    this.calls.create += 1;
    this.launchContexts.push(launchContext);
    const session = new CloseRecordingTestAgentSession(config);
    this.sessions.push(session);
    return session;
  }

  override async resumeSession(
    handle: AgentPersistenceHandle,
    config?: Partial<AgentSessionConfig>,
    launchContext?: AgentLaunchContext,
  ): Promise<AgentSession> {
    this.calls.resume += 1;
    this.launchContexts.push(launchContext);
    return await super.resumeSession(handle, config, launchContext);
  }

  async importSession(input: ImportProviderSessionInput, context: ImportProviderSessionContext) {
    this.calls.import += 1;
    return {
      session: new TestAgentSession(context.config),
      config: context.storedConfig,
      persistence: { provider: this.provider, sessionId: input.providerHandleId },
      timeline: [],
    };
  }
}

type TestLaunchWrap = [string, ...string[]];

/**
 * A session-open plugin that selects `wrap()` and attaches one tool while it does. Like the real runtime, an open's
 * tools take over only once its launch does, and a failed launch leaves the running session's tools.
 */
function launchWrapPluginSessions(wrap: () => TestLaunchWrap | undefined) {
  const pending = new Map<string, AttachedAgentTool[]>();
  const running = new Map<string, AttachedAgentTool[]>();
  const failedLaunches: string[] = [];
  const sessions: PluginSessionsRuntime = {
    openSession: async (request) => {
      const selected = wrap();
      const tools: AttachedAgentTool[] = selected
        ? [
            {
              name: "sandbox_status",
              description: "Report the sandbox",
              inputSchema: {},
              pluginId: "sandbox",
              pluginInstanceId: "sandbox-1",
            },
          ]
        : [];
      if (request.purpose === "interactive") pending.set(request.agentId, tools);
      return { ...request, ...(selected ? { wrap: selected } : {}), tools, mcpServerOwners: {} };
    },
    sessionLaunched: (agentId) => {
      const tools = pending.get(agentId);
      pending.delete(agentId);
      if (tools) running.set(agentId, tools);
    },
    sessionLaunchFailed: (agentId) => {
      pending.delete(agentId);
      failedLaunches.push(agentId);
    },
    refreshSession: async () => ({ stale: false }),
    sessionTools: (agentId) => running.get(agentId) ?? [],
    closeSession: (agentId) => {
      pending.delete(agentId);
      running.delete(agentId);
    },
    callTool: async () => ({ isError: true, text: "No plugin tools" }),
  };
  return { sessions, failedLaunches };
}

function createLaunchWrapManager(client: LaunchWrapRecordingClient) {
  const workdir = mkdtempSync(join(tmpdir(), "agent-launch-wrap-"));
  onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const hook: { wrap: TestLaunchWrap | undefined } = { wrap: undefined };
  const { sessions, failedLaunches } = launchWrapPluginSessions(() => hook.wrap);
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger,
    pluginSessions: sessions,
  });
  return { manager, storage, workdir, failedLaunches, hook };
}

test("a wrapped open rejects on every path for a provider that does not apply wraps", async () => {
  const client = new LaunchWrapRecordingClient(false);
  const switchTarget = new LaunchWrapRecordingClient(false, "claude");
  const { manager, storage, workdir, failedLaunches, hook } = createLaunchWrapManager(client);
  manager.registerClient("claude", switchTarget);
  const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const existing = client.sessions[0]!;
  hook.wrap = ["/opt/sandbox/bin/run", "--profile", "a b"];
  const calls = { ...client.calls };
  const targetCalls = { ...switchTarget.calls };
  const unsupported = { code: "launch_wrap_unsupported", provider: "codex" };

  await expect(
    manager.createAgent({ provider: "codex", cwd: workdir }, undefined, { workspaceId: undefined }),
  ).rejects.toMatchObject(unsupported);
  await expect(
    manager.resumeAgentFromPersistence({ provider: "codex", sessionId: "saved" }, { cwd: workdir }),
  ).rejects.toMatchObject(unsupported);
  await expect(
    manager.importProviderSession({
      provider: "codex",
      providerHandleId: "native",
      cwd: workdir,
      workspaceId: "import",
    }),
  ).rejects.toMatchObject(unsupported);
  await expect(manager.reloadAgentSession(created.id)).rejects.toMatchObject(unsupported);
  await expect(
    manager.switchAgentProvider(created.id, {
      toProvider: "claude",
      prompt: "Switch to Claude",
      messageId: "msg-switch-wrap",
    }),
  ).rejects.toMatchObject({ code: "launch_wrap_unsupported", provider: "claude" });

  expect(client.calls).toEqual(calls);
  expect(switchTarget.calls).toEqual(targetCalls);
  expect(existing.closed).toBe(false);
  expect(manager.getAgent(created.id)?.session).toBe(existing);
  // Each refused open is discarded, so the running session keeps the tools it launched with.
  expect(failedLaunches).toHaveLength(5);
  expect(failedLaunches.at(-1)).toBe(created.id);
  expect(manager.getPluginTools(created.id)).toEqual([]);
  await manager.flush();
  expect(JSON.stringify(await storage.get(created.id))).not.toContain("/opt/sandbox");
  await manager.closeAgent(created.id);
});

test("a supporting provider receives the wrap at launch and the record never stores it", async () => {
  const client = new LaunchWrapRecordingClient(true);
  const { manager, storage, workdir, hook } = createLaunchWrapManager(client);
  hook.wrap = ["/opt/sandbox/bin/run", "--profile", "a b"];
  const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  expect(client.launchContexts[0]?.wrap).toEqual(["/opt/sandbox/bin/run", "--profile", "a b"]);
  await manager.flush();
  expect(JSON.stringify(await storage.get(created.id))).not.toContain("/opt/sandbox");
  await manager.closeAgent(created.id);
});

// Records its argv, then answers as the Codex app server, so the provider command is only an
// argument: a Windows script name there must reach the wrapper as is.
const RECORDING_CODEX_APP_SERVER = `
const { appendFileSync } = require("node:fs");
const [log, ...rest] = process.argv.slice(2);
appendFileSync(log, JSON.stringify(rest) + "\\n");
const results = {
  "collaborationMode/list": { data: [] },
  "config/read": { config: {} },
  getUserSavedConfig: { config: {} },
  "model/list": { data: [{ id: "gpt-5.4", isDefault: true, defaultReasoningEffort: "medium" }] },
  "skills/list": { data: [] },
  "thread/start": { thread: { id: "thread-1" } },
  "thread/resume": { thread: { id: "thread-1" } },
  "thread/loaded/list": { data: [] },
  "thread/backgroundTerminals/list": { data: [], nextCursor: null },
};
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  for (let index = buffer.indexOf("\\n"); index !== -1; index = buffer.indexOf("\\n")) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.id === undefined || !message.method) continue;
    process.stdout.write(JSON.stringify({ id: message.id, result: results[message.method] ?? {} }) + "\\n");
  }
});
`;

test("a wrapped refresh passes a Windows script provider command to the wrapper through the real spawn", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-launch-wrap-refresh-"));
  onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
  const launcher = join(workdir, "recording-app-server.cjs");
  const launches = join(workdir, "launches.jsonl");
  writeFileSync(launcher, RECORDING_CODEX_APP_SERVER);
  // The version probes run `node --version`; sessions spawn through the production spawnProcess.
  const codex = new CodexAppServerAgentClient(
    logger,
    { command: { mode: "replace", argv: [process.execPath] } },
    {
      appServerProcess: {
        resolvePrefix: async () => ({ command: "C:\\codex\\codex.cmd", args: [] }),
        spawn: ({ command, args, options }) => spawnProcess(command, args, options),
      },
    },
  );
  const client: AgentClient = Object.assign(codex, { supportsLaunchWrap: true });
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
    pluginSessions: launchWrapPluginSessions(() => [process.execPath, launcher, launches]).sessions,
  });
  const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  await manager.reloadAgentSession(created.id);

  const argv = readFileSync(launches, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as string[]);
  expect(argv).toHaveLength(2);
  for (const launched of argv)
    expect(launched.slice(0, 2)).toEqual(["C:\\codex\\codex.cmd", "app-server"]);
  expect(manager.getAgent(created.id)?.lifecycle).not.toBe("error");
  await manager.closeAgent(created.id);
});

test("cancelAgentRun default interrupt timeout accommodates a 10s cancel grace plus 2s teardown (#3256)", async () => {
  vi.useFakeTimers();
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-interrupt-15s-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let finishInterrupt!: () => void;

  class SlowInterruptSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "slow-interrupt-turn";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      await new Promise<void>((resolve) => {
        finishInterrupt = () => {
          this.pushEvent({
            type: "turn_canceled",
            provider: this.provider,
            turnId: "slow-interrupt-turn",
            reason: "Interrupted after cancel timeout",
          });
          resolve();
        };
      });
    }
  }

  class SlowInterruptClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new SlowInterruptSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new SlowInterruptClient() },
    registry: storage,
    logger,
  });

  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const stream = manager.streamAgent(created.id, "hang");
    const draining = drainAsyncGenerator(stream);
    await manager.waitForAgentRunStart(created.id);

    let cancelResult: { status: string } | null = null;
    const cancelPromise = manager.cancelAgentRun(created.id).then((result) => {
      cancelResult = result;
      return result;
    });

    // At 12s (10s grace + 2s teardown), AgentManager must NOT have timed out prematurely.
    await vi.advanceTimersByTimeAsync(12_000);
    expect(cancelResult).toBeNull();
    expect(manager.getAgent(created.id)?.lifecycle).toBe("running");

    finishInterrupt();
    await expect(cancelPromise).resolves.toEqual({ status: "settled" });
    await draining;
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
  } finally {
    vi.useRealTimers();
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("cancelAgentRun still force-cancels after 2s when an acknowledged non-ACP interrupt never emits a terminal event (#3256)", async () => {
  vi.useFakeTimers();
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-settlement-2s-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);

  class SilentInterruptSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "silent-interrupt-turn";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      // Acknowledges immediately, simulating a non-ACP provider whose terminal event is lost.
    }
  }

  class SilentInterruptClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new SilentInterruptSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new SilentInterruptClient() },
    registry: storage,
    logger,
  });

  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const stream = manager.streamAgent(created.id, "stuck-non-acp");
    const draining = drainAsyncGenerator(stream);
    await manager.waitForAgentRunStart(created.id);

    const cancelPromise = manager.cancelAgentRun(created.id);
    // Must force-cancel after the 2s settlement rescue timeout, not wait 15s.
    await vi.advanceTimersByTimeAsync(2_100);
    await expect(cancelPromise).resolves.toEqual({ status: "settled" });
    await draining;
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
  } finally {
    vi.useRealTimers();
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("fast double-tap cancelAgentRun within 2s joins the first Stop without calling forceInterrupt", async () => {
  vi.useFakeTimers();
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-fast-double-stop-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const interruptCalls: Array<"interrupt" | "forceInterrupt"> = [];
  const firstEntered = deferred<void>();

  class HealthySlowStopSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "healthy-slow-stop-turn";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      interruptCalls.push("interrupt");
      firstEntered.resolve();
      await new Promise<void>((resolve) => {
        setTimeout(() => {
          this.pushEvent({
            type: "turn_canceled",
            provider: this.provider,
            turnId: "healthy-slow-stop-turn",
            reason: "interrupted",
          });
          resolve();
        }, 1_000);
      });
    }

    override async forceInterrupt(): Promise<void> {
      interruptCalls.push("forceInterrupt");
    }
  }

  class HealthySlowStopClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new HealthySlowStopSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new HealthySlowStopClient() },
    registry: storage,
    logger,
    rescueTimeouts: { interruptSessionMs: 5_000 },
  });

  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const draining = drainAsyncGenerator(manager.streamAgent(created.id, "slow healthy abort"));
    await manager.waitForAgentRunStart(created.id);

    const firstStop = manager.cancelAgentRun(created.id);
    await firstEntered.promise;
    await vi.advanceTimersByTimeAsync(100);
    const secondStop = manager.cancelAgentRun(created.id);

    expect(interruptCalls).toEqual(["interrupt"]);
    await vi.advanceTimersByTimeAsync(900);
    await expect(firstStop).resolves.toEqual({ status: "settled" });
    await expect(secondStop).resolves.toEqual({ status: "settled" });
    await draining;
    expect(interruptCalls).toEqual(["interrupt"]);
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
  } finally {
    vi.useRealTimers();
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("second cancelAgentRun escalates to session.forceInterrupt() while first Stop is waiting", async () => {
  vi.useFakeTimers();
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-second-stop-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const interruptCalls: Array<"interrupt" | "forceInterrupt"> = [];
  const firstEntered = deferred<void>();

  class ForceStopSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "hung-stop-turn";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      interruptCalls.push("interrupt");
      firstEntered.resolve();
      await new Promise(() => {});
    }

    override async forceInterrupt(): Promise<void> {
      interruptCalls.push("forceInterrupt");
      this.pushEvent({
        type: "turn_canceled",
        provider: this.provider,
        turnId: "hung-stop-turn",
        reason: "interrupted",
      });
    }
  }

  class ForceStopClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new ForceStopSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new ForceStopClient() },
    registry: storage,
    logger,
    rescueTimeouts: { interruptSessionMs: 5_000 },
  });

  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const draining = drainAsyncGenerator(manager.streamAgent(created.id, "hang"));
    await manager.waitForAgentRunStart(created.id);

    const firstStop = manager.cancelAgentRun(created.id);
    await firstEntered.promise;
    await vi.advanceTimersByTimeAsync(2_000);
    const secondStop = manager.cancelAgentRun(created.id);

    await expect(firstStop).resolves.toEqual({ status: "settled" });
    await expect(secondStop).resolves.toEqual({ status: "settled" });
    await draining;
    expect(interruptCalls).toEqual(["interrupt", "forceInterrupt"]);
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
  } finally {
    vi.useRealTimers();
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("late cancelAgentRun after a timed-out Stop escalates to session.forceInterrupt()", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-late-stop-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const interruptCalls: Array<"interrupt" | "forceInterrupt"> = [];

  class LateForceStopSession extends TestAgentSession {
    override async startTurn(): Promise<{ turnId: string }> {
      const turnId = "hung-late-stop-turn";
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
      return { turnId };
    }

    override async interrupt(): Promise<void> {
      interruptCalls.push("interrupt");
      await new Promise(() => {});
    }

    override async forceInterrupt(): Promise<void> {
      interruptCalls.push("forceInterrupt");
      this.pushEvent({
        type: "turn_canceled",
        provider: this.provider,
        turnId: "hung-late-stop-turn",
        reason: "interrupted",
      });
    }
  }

  class LateForceStopClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new LateForceStopSession(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new LateForceStopClient() },
    registry: storage,
    logger,
    rescueTimeouts: { interruptSessionMs: 25 },
  });

  try {
    const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
      workspaceId: undefined,
    });
    const draining = drainAsyncGenerator(manager.streamAgent(created.id, "hang"));
    await manager.waitForAgentRunStart(created.id);

    await expect(manager.cancelAgentRun(created.id)).resolves.toEqual({ status: "refused" });
    await expect(manager.cancelAgentRun(created.id)).resolves.toEqual({ status: "settled" });
    await draining;
    expect(interruptCalls).toEqual(["interrupt", "forceInterrupt"]);
    expect(manager.getAgent(created.id)?.lifecycle).toBe("idle");
  } finally {
    await manager.flush();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

describe("tool policy", () => {
  const testMcp = { test_mcp: { type: "stdio" as const, command: "test-mcp" } };
  const bash = { kind: "tool", name: "Bash" } as const;
  const echoPing = {
    kind: "tool",
    name: "mcp__test_mcp__echo_ping",
    mcp: { server: "test_mcp", tool: "echo_ping" },
  } as const;
  const question = { kind: "question", name: "AskUserQuestion" } as const;

  type ScriptedRequest = Pick<AgentPermissionRequest, "kind" | "name" | "mcp">;

  function createPermissionPromptHarness() {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-tool-policy-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const sessions = new Map<string, ScriptedPermissionSession>();
    const attentionReasons: Array<{ agentId: string; reason: string }> = [];
    const pendingAtOpen: ScriptedRequest[] = [];
    const capabilities = { ...TEST_CAPABILITIES, supportsMcpServers: true };

    // A turn asks for the permission its prompt describes, then reports the answer.
    class ScriptedPermissionSession extends TestAgentSession {
      override readonly capabilities = capabilities;
      readonly receivedResponses: AgentPermissionResponse[] = [];
      private readonly pending = new Map<
        string,
        { request: AgentPermissionRequest; resolve: (response: AgentPermissionResponse) => void }
      >();

      constructor(config: AgentSessionConfig) {
        super(config);
        // Held but never announced. Answering one lets the turn go on to ask again.
        for (const [index, scripted] of pendingAtOpen.entries()) {
          const request = { ...scripted, id: `restored-${index}`, provider: this.provider };
          const askAgain = () => {
            const next = { ...request, id: `next-${index}` };
            this.pending.set(next.id, { request: next, resolve: () => {} });
            this.pushEvent({
              type: "permission_requested",
              provider: this.provider,
              request: next,
            });
          };
          this.pending.set(request.id, { request, resolve: askAgain });
        }
      }

      override getPendingPermissions(): AgentPermissionRequest[] {
        return Array.from(this.pending.values(), (entry) => entry.request);
      }

      override async respondToPermission(
        requestId: string,
        response: AgentPermissionResponse,
      ): Promise<void> {
        const entry = this.pending.get(requestId);
        if (!entry) {
          throw new Error(`No pending permission '${requestId}'`);
        }
        this.pending.delete(requestId);
        this.receivedResponses.push(response);
        this.pushEvent({
          type: "permission_resolved",
          provider: this.provider,
          requestId,
          resolution: response,
        });
        entry.resolve(response);
      }

      override async startTurn(prompt: string): Promise<{ turnId: string }> {
        const scripted: ScriptedRequest = JSON.parse(prompt);
        const turnId = `turn-${randomUUID()}`;
        const request: AgentPermissionRequest = {
          ...scripted,
          id: `perm-${turnId}`,
          provider: this.provider,
        };
        setTimeout(async () => {
          this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
          const response = await new Promise<AgentPermissionResponse>((resolve) => {
            this.pending.set(request.id, { request, resolve });
            this.pushEvent({
              type: "permission_requested",
              provider: this.provider,
              request,
              turnId,
            });
          });
          this.pushEvent({
            type: "timeline",
            provider: this.provider,
            turnId,
            item: { type: "assistant_message", text: response.behavior },
          });
          this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
        }, 0);
        return { turnId };
      }
    }

    class ScriptedPermissionClient extends TestAgentClient {
      override readonly capabilities = capabilities;

      override async createSession(
        config: AgentSessionConfig,
        launchContext?: { agentId?: string },
      ): Promise<AgentSession> {
        const session = new ScriptedPermissionSession(config);
        if (launchContext?.agentId) sessions.set(launchContext.agentId, session);
        return session;
      }
    }

    const manager = new AgentManager({
      clients: { codex: new ScriptedPermissionClient() },
      registry: storage,
      logger,
      onAgentAttention: ({ agentId, reason }) => {
        attentionReasons.push({ agentId, reason });
      },
    });

    async function createAgent(
      toolPolicy?: AgentSessionConfig["toolPolicy"],
      labels?: Record<string, string>,
    ) {
      return manager.createAgent(
        { provider: "codex", cwd: workdir, mcpServers: testMcp, toolPolicy },
        undefined,
        { workspaceId: undefined, labels },
      );
    }

    /** Runs a turn the policy answers, and reports what clients could have seen of the prompt. */
    async function runAnswered(agentId: string, request: ScriptedRequest) {
      const permissionEvents: string[] = [];
      let showedPending = false;
      const unsubscribe = manager.subscribe(
        (event) => {
          if (event.type === "agent_state" && event.agent.pendingPermissions.size > 0) {
            showedPending = true;
          }
          if (event.type === "agent_stream" && event.event.type.startsWith("permission_")) {
            permissionEvents.push(event.event.type);
          }
        },
        { agentId, replayState: false },
      );
      const result = await manager.runAgent(agentId, JSON.stringify(request));
      await manager.flush();
      unsubscribe();
      return {
        outcome: result.finalText,
        response: sessions.get(agentId)?.receivedResponses.at(-1),
        permissionEvents,
        showedPending,
        permissionAttention: attentionReasons.filter(
          (entry) => entry.agentId === agentId && entry.reason === "permission",
        ),
      };
    }

    /** Runs a turn that waits for a person, answers it, and returns what the person saw. */
    async function runPrompted(agentId: string, request: ScriptedRequest) {
      const run = manager.runAgent(agentId, JSON.stringify(request));
      const wait = await manager.waitForAgentEvent(agentId, { waitForActive: true });
      const pending = manager.getAgent(agentId)?.pendingPermissions.size;
      await manager.respondToPermission(agentId, wait.permission!.id, { behavior: "allow" });
      await run;
      return { permission: wait.permission, pending };
    }

    return {
      manager,
      createAgent,
      runAnswered,
      runPrompted,
      /** Sessions opened from now on already hold this request. */
      openWithPending(request: ScriptedRequest) {
        pendingAtOpen.push(request);
      },
      responses: (agentId: string) => sessions.get(agentId)?.receivedResponses,
      async cleanup() {
        await manager.flush();
        await storage.flush();
        rmSync(workdir, { recursive: true, force: true });
      },
    };
  }

  const unseen = { permissionEvents: [], showedPending: false, permissionAttention: [] };

  test.each(["claude", "codex", "opencode", "pi"])(
    "creates a %s agent with both kinds of approval",
    async (provider) => {
      const workdir = mkdtempSync(join(tmpdir(), "agent-manager-tool-policy-create-"));
      const definition = buildProviderRegistry(logger)[provider];
      const manager = new AgentManager({
        clients: { [provider]: new TestAgentClient(provider) },
        providerDefinitions: { [provider]: definition },
        logger,
      });
      const toolPolicy = {
        preapproved: [{ kind: "mcp" as const, server: "paseo", tool: "speak" }, bash],
        unmatched: "deny" as const,
      };
      try {
        const agent = await manager.createAgent({ provider, cwd: workdir, toolPolicy }, undefined, {
          workspaceId: undefined,
        });

        expect(agent.config.toolPolicy).toEqual(toolPolicy);
        await manager.closeAgent(agent.id);
      } finally {
        rmSync(workdir, { recursive: true, force: true });
      }
    },
  );

  test.each([
    ["an MCP tool", { kind: "mcp", server: "test_mcp", tool: "echo_ping" } as const, echoPing],
    ["a native tool", { kind: "tool", name: "Bash" } as const, bash],
  ])("approves a preapproved %s without showing a prompt", async (_label, grant, request) => {
    const h = createPermissionPromptHarness();
    try {
      const agent = await h.createAgent({ preapproved: [grant] });

      const run = await h.runAnswered(agent.id, request);

      expect(run).toEqual({ ...unseen, outcome: "allow", response: { behavior: "allow" } });
    } finally {
      await h.cleanup();
    }
  });

  test.each([
    ["a tool the policy does not list", bash],
    [
      "the same tool on another MCP server",
      { ...echoPing, mcp: { server: "other", tool: "echo_ping" } },
    ],
    ["an MCP tool whose native name is listed as a plain tool", echoPing],
    ["a question", question],
  ])("leaves %s to a person by default", async (_label, request) => {
    const h = createPermissionPromptHarness();
    try {
      const agent = await h.createAgent({
        preapproved: [
          { kind: "mcp", server: "test_mcp", tool: "other_tool" },
          { kind: "tool", name: "mcp__test_mcp__echo_ping" },
        ],
      });

      const prompted = await h.runPrompted(agent.id, request);

      expect(prompted.permission).toMatchObject(request);
      expect(prompted.pending).toBe(1);
    } finally {
      await h.cleanup();
    }
  });

  test.each([
    ["denies it and the next one when unmatched is deny", "deny" as const, ["deny", "deny"], 0],
    ["leaves it to a person by default", "ask" as const, [], 1],
  ])(
    "for a request already pending when the session opens, %s",
    async (_label, unmatched, answers, stillPending) => {
      const h = createPermissionPromptHarness();
      try {
        h.openWithPending(bash);

        const agent = await h.createAgent({ preapproved: [], unmatched });

        expect(h.responses(agent.id)?.map((response) => response.behavior)).toEqual(answers);
        expect(h.manager.getAgent(agent.id)?.pendingPermissions.size).toBe(stillPending);
      } finally {
        await h.cleanup();
      }
    },
  );

  test.each([
    ["a tool permission", bash],
    ["a question", question],
  ])("denies %s the policy does not cover when unmatched is deny", async (_label, request) => {
    const h = createPermissionPromptHarness();
    try {
      const agent = await h.createAgent({ preapproved: [], unmatched: "deny" });

      const run = await h.runAnswered(agent.id, request);

      expect(run).toEqual({
        ...unseen,
        outcome: "deny",
        response: { behavior: "deny", message: expect.stringContaining("no person") },
      });
    } finally {
      await h.cleanup();
    }
  });

  test.each([
    ["the policy's own message", "Skip it.", "Skip it."],
    ["the default message when the policy's is blank", "  ", expect.stringContaining("no person")],
  ])("denies with %s", async (_label, denyMessage, message) => {
    const h = createPermissionPromptHarness();
    try {
      const agent = await h.createAgent({ preapproved: [], unmatched: "deny", denyMessage });

      const run = await h.runAnswered(agent.id, bash);

      expect(run.response).toEqual({ behavior: "deny", message });
    } finally {
      await h.cleanup();
    }
  });

  test("a subagent of an agent that denies unmatched requests denies them too", async () => {
    const h = createPermissionPromptHarness();
    try {
      const root = await h.createAgent({
        preapproved: [{ kind: "tool", name: "Bash" }],
        unmatched: "deny",
        denyMessage: "Skip it.",
      });
      const child = await h.createAgent(undefined, { [PARENT_AGENT_ID_LABEL]: root.id });
      await h.manager.closeAgent(root.id);
      const grandchild = await h.createAgent(
        { preapproved: [], unmatched: "ask" },
        { [PARENT_AGENT_ID_LABEL]: child.id },
      );

      // Only the refusal is inherited; the parent's approvals are its own.
      for (const agent of [child, grandchild]) {
        const run = await h.runAnswered(agent.id, bash);
        expect(run.response).toEqual({ behavior: "deny", message: "Skip it." });
      }
    } finally {
      await h.cleanup();
    }
  });

  test("a subagent of an agent without a refusal still asks a person", async () => {
    const h = createPermissionPromptHarness();
    try {
      const root = await h.createAgent({ preapproved: [{ kind: "tool", name: "Bash" }] });
      const child = await h.createAgent(undefined, { [PARENT_AGENT_ID_LABEL]: root.id });

      const prompted = await h.runPrompted(child.id, bash);

      expect(prompted.pending).toBe(1);
    } finally {
      await h.cleanup();
    }
  });
});

test("concurrent archiveAgent calls are idempotent while session close is in flight", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-concurrent-archive-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const closeStarted = deferred<void>();
  const closeAllowed = deferred<void>();
  let closeCalls = 0;

  class SlowCloseClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          closeCalls += 1;
          closeStarted.resolve();
          await closeAllowed.promise;
        }
      })(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new SlowCloseClient() },
    registry: storage,
    logger,
  });

  try {
    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Slow close agent" },
      undefined,
      { workspaceId: undefined },
    );

    const firstArchive = manager.archiveAgent(agent.id);
    await closeStarted.promise;
    const secondArchive = manager.archiveAgent(agent.id);

    closeAllowed.resolve();
    const [firstResult, secondResult] = await Promise.all([firstArchive, secondArchive]);

    expect(firstResult.archivedAt).toEqual(expect.any(String));
    expect(secondResult).toEqual(firstResult);
    expect(closeCalls).toBe(1);
    expect(manager.getAgent(agent.id)).toBeNull();
    expect((await storage.get(agent.id))?.archivedAt).toBe(firstResult.archivedAt);
  } finally {
    closeAllowed.resolve();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("concurrent archiveAgent calls on an internal agent are idempotent while close is in flight", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-concurrent-archive-internal-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const closeStarted = deferred<void>();
  const closeAllowed = deferred<void>();
  let closeCalls = 0;

  class SlowCloseClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          closeCalls += 1;
          closeStarted.resolve();
          await closeAllowed.promise;
        }
      })(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new SlowCloseClient() },
    registry: storage,
    logger,
  });

  try {
    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Internal slow close", internal: true },
      undefined,
      { workspaceId: undefined },
    );

    const firstArchive = manager.archiveAgent(agent.id);
    await closeStarted.promise;
    const secondArchive = manager.archiveAgent(agent.id);

    closeAllowed.resolve();
    const [firstResult, secondResult] = await Promise.all([firstArchive, secondArchive]);

    expect(firstResult.archivedAt).toEqual(expect.any(String));
    expect(secondResult).toEqual(firstResult);
    expect(closeCalls).toBe(1);
    expect(manager.getAgent(agent.id)).toBeNull();
    expect(await storage.get(agent.id)).toBeNull();
  } finally {
    closeAllowed.resolve();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("archiveAgent queued behind closeAgent archives the stored snapshot", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-after-close-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const closeStarted = deferred<void>();
  const closeAllowed = deferred<void>();

  class SlowCloseClient extends TestAgentClient {
    override async createSession(config: AgentSessionConfig): Promise<AgentSession> {
      return new (class extends TestAgentSession {
        override async close(): Promise<void> {
          closeStarted.resolve();
          await closeAllowed.promise;
        }
      })(config);
    }
  }

  const manager = new AgentManager({
    clients: { codex: new SlowCloseClient() },
    registry: storage,
    logger,
  });

  try {
    const agent = await manager.createAgent(
      { provider: "codex", cwd: workdir, title: "Close before archive" },
      undefined,
      { workspaceId: undefined },
    );

    const closeOp = manager.closeAgent(agent.id);
    await closeStarted.promise;
    const archiveOp = manager.archiveAgent(agent.id);

    closeAllowed.resolve();
    await closeOp;
    const result = await archiveOp;

    expect(result.archivedAt).toEqual(expect.any(String));
    expect(manager.getAgent(agent.id)).toBeNull();
    expect((await storage.get(agent.id))?.archivedAt).toBe(result.archivedAt);
  } finally {
    closeAllowed.resolve();
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("archiveAgent still rejects unknown agent ids", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-manager-archive-missing-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({
    clients: { codex: new TestAgentClient() },
    registry: storage,
    logger,
  });

  try {
    await expect(manager.archiveAgent("00000000-0000-4000-8000-000000000404")).rejects.toThrow(
      "Unknown agent '00000000-0000-4000-8000-000000000404'",
    );
  } finally {
    await storage.flush();
    rmSync(workdir, { recursive: true, force: true });
  }
});

test.each([
  {
    event: { type: "thread_started", provider: "codex", sessionId: randomUUID() },
    expectedUsage: undefined,
  },
  {
    event: { type: "usage_updated", provider: "codex", usage: { contextWindowUsedTokens: 175 } },
    expectedUsage: { contextWindowUsedTokens: 175 },
  },
] satisfies Array<{ event: AgentStreamEvent; expectedUsage: ManagedAgent["lastUsage"] }>)(
  "reopening a Codex agent preserves last activity on $event.type",
  async ({ event, expectedUsage }) => {
    const workdir = mkdtempSync(join(tmpdir(), "agent-manager-resume-updated-at-"));
    const storage = new AgentStorage(join(workdir, "agents"), logger);
    const initialSession = new TestAgentSession({ provider: "codex", cwd: workdir });
    const resumedSession = new (class extends TestAgentSession {
      override subscribe(callback: Parameters<TestAgentSession["subscribe"]>[0]): () => void {
        const unsubscribe = super.subscribe(callback);
        callback(event);
        return unsubscribe;
      }
    })({ provider: "codex", cwd: workdir });
    const client = new (class extends TestAgentClient {
      override async createSession(): Promise<AgentSession> {
        return initialSession;
      }

      override async resumeSession(): Promise<AgentSession> {
        return resumedSession;
      }
    })();
    const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
    const historicalActivity = "2026-10-31T02:59:32.574Z";
    let agentId: string | undefined;
    try {
      const created = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
        workspaceId: undefined,
      });
      agentId = created.id;
      await manager.closeAgent(agentId);
      await storage.flush();
      const record = await storage.get(agentId);
      expect(record).not.toBeNull();
      await storage.upsert({
        ...record!,
        updatedAt: historicalActivity,
        lastActivityAt: historicalActivity,
      });

      const reopened = await ensureAgentLoaded(agentId, {
        agentManager: manager,
        agentStorage: storage,
        logger,
      });
      await storage.flush();

      expect(reopened.updatedAt.toISOString()).toBe(historicalActivity);
      expect(await storage.get(agentId)).toMatchObject({
        updatedAt: historicalActivity,
        lastActivityAt: historicalActivity,
      });
      expect(reopened.lastUsage).toEqual(expectedUsage);

      await manager.runAgent(agentId, "Continue this conversation");
      expect(manager.getAgent(agentId)?.updatedAt.getTime()).toBeGreaterThan(
        Date.parse(historicalActivity),
      );
    } finally {
      if (agentId) await manager.closeAgent(agentId);
      await storage.flush();
      rmSync(workdir, { recursive: true, force: true });
    }
  },
);

test("streamAgent throws AgentTurnBusyError and non-replacing steerOrReplaceActiveTurn returns busy without replacing an active turn", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-non-replacing-steer-"));
  class RejectingSteerSession extends SteeringTestSession {
    cancelCalls = 0;
    override async steerActiveTurn() {
      return { status: "unavailable" as const };
    }
    override async cancelRun() {
      this.cancelCalls += 1;
      await super.cancelRun();
    }
  }
  const session = new RejectingSteerSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const providerStarted = new Promise<void>((resolve) => {
    const unsubscribe = session.subscribe((event) => {
      if (event.type === "turn_started") {
        unsubscribe();
        resolve();
      }
    });
  });
  try {
    await startAgentRun(manager, agent.id, "initial turn", logger);
    await manager.waitForAgentRunStart(agent.id);
    await providerStarted;

    expect(() => manager.streamAgent(agent.id, "competing turn")).toThrow(AgentTurnBusyError);

    const steerResult = await manager.steerOrReplaceActiveTurn(agent.id, "mid-turn steer", {
      allowReplace: false,
    });
    expect(steerResult).toEqual({ status: "busy" });
    expect(session.cancelCalls).toBe(0);
    expect(session.startPrompts).toEqual(["initial turn"]);

    await expect(
      sendPreparedPromptToAgent({
        agentManager: manager,
        agentStorage: storage,
        agentId: agent.id,
        prompt: "mid-turn steer",
        activeTurnBehavior: "steer",
        replaceRunning: false,
        logger,
      }),
    ).rejects.toBeInstanceOf(AgentTurnBusyError);

    session.pushEvent({ type: "turn_completed", provider: "codex", turnId: "active-turn-1" });
    await vi.waitFor(() => expect(manager.hasInFlightRun(agent.id)).toBe(false));

    await expect(
      manager.steerOrReplaceActiveTurn(agent.id, "after settle", { allowReplace: false }),
    ).resolves.toEqual({ status: "inactive" });
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("a provider question raised during a conversation rewind reaches the agent and its answer finishes the rewind", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-rewind-question-"));
  class QuestioningRewindSession extends SteeringTestSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsRewindConversation: true,
    };
    private answered: (() => void) | null = null;
    override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
      this.startPrompts.push(prompt);
      const turnId = `active-turn-${++this.startCount}`;
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "timeline",
          provider: this.provider,
          turnId,
          item: {
            type: "user_message",
            text: "first prompt",
            messageId: "provider-msg-1",
            clientMessageId: "user-1",
          },
        });
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }
    async revertConversation(): Promise<{ kind: "at_target" }> {
      const answered = new Promise<void>((resolve) => {
        this.answered = resolve;
      });
      this.pushEvent({
        type: "permission_requested",
        provider: this.provider,
        request: {
          id: "ui-1",
          provider: this.provider,
          name: "Pi select",
          kind: "question",
          title: "Restore Options",
          input: { questions: [] },
        },
      });
      await answered;
      return { kind: "at_target" };
    }
    override async respondToPermission(): Promise<void> {
      this.answered?.();
    }
  }
  const session = new QuestioningRewindSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    await startAgentRun(manager, agent.id, "first prompt", logger, {
      runOptions: { clientMessageId: "user-1" },
    });
    await manager.waitForAgentRunStart(agent.id);
    await vi.waitFor(() => expect(manager.hasInFlightRun(agent.id)).toBe(false));

    const rewind = manager.rewind(agent.id, "user-1", "conversation");
    await vi.waitFor(() =>
      expect([...(manager.getAgent(agent.id)?.pendingPermissions.keys() ?? [])]).toEqual(["ui-1"]),
    );
    await manager.respondToPermission(agent.id, "ui-1", { behavior: "allow" });
    await rewind;
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("bundled user messages keep distinct row messageIds while preserving outer providerMessageId for rewind", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-bundled-rewind-"));
  const rewindMessageIds: string[] = [];
  class BundledRewindSession extends SteeringTestSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsRewindFiles: true,
    };
    readonly history: AgentStreamEvent[] = [];
    override async startTurn(prompt: AgentPromptInput): Promise<{ turnId: string }> {
      this.startPrompts.push(prompt);
      const turnId = `active-turn-${++this.startCount}`;
      const text = typeof prompt === "string" ? prompt : "structured";
      this.history.push({
        type: "timeline",
        provider: this.provider,
        item: { type: "user_message", text, messageId: "provider-msg-bundle" },
      });
      setTimeout(() => {
        this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
        this.pushEvent({
          type: "timeline",
          provider: this.provider,
          turnId,
          item: {
            type: "user_message",
            text,
            messageId: "provider-msg-bundle",
            clientMessageId: "user-1",
          },
        });
        this.pushEvent({ type: "turn_completed", provider: this.provider, turnId });
      }, 0);
      return { turnId };
    }
    override async *streamHistory() {
      for (const event of this.history) yield event;
    }
    override async revertFiles({ messageId }: { messageId: string }) {
      rewindMessageIds.push(messageId);
    }
  }
  const session = new BundledRewindSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    const bundled = [
      formatAgentMessage({ id: "user-1", source: null, text: "First bundled prompt" }),
      formatAgentMessage({ id: "user-2", source: null, text: "Second bundled prompt" }),
    ].join("\n\n");
    await startAgentRun(manager, agent.id, bundled, logger, {
      runOptions: { clientMessageId: "user-1" },
    });
    await manager.waitForAgentRunStart(agent.id);
    await vi.waitFor(() => expect(manager.hasInFlightRun(agent.id)).toBe(false));

    const rows = (await manager.getTimeline(agent.id)).filter(
      (item): item is Extract<typeof item, { type: "user_message" }> =>
        item.type === "user_message",
    );
    expect(rows.map((item) => ({ messageId: item.messageId, text: item.text }))).toEqual([
      { messageId: "user-1", text: "First bundled prompt" },
      { messageId: "user-2", text: "Second bundled prompt" },
    ]);

    await manager.rewind(agent.id, "user-2", "files");
    expect(rewindMessageIds).toEqual(["provider-msg-bundle"]);

    session.history.push(
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", text: "Third prompt", messageId: "provider-msg-3" },
      },
      {
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "Third reply" },
      },
    );
    expect(await manager.reconcileProviderHistory(agent.id)).toEqual({ kind: "appended" });
    const reconciledTexts = (await manager.getTimeline(agent.id))
      .filter((item) => item.type === "user_message" || item.type === "assistant_message")
      .map((item) => item.text);
    expect(reconciledTexts).toEqual([
      "First bundled prompt",
      "Second bundled prompt",
      "Third prompt",
      "Third reply",
    ]);
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("initialTimeline preserves outer providerMessageId across split bundled user messages for rewind and history sync", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "agent-imported-bundled-rewind-"));
  const rewindMessageIds: string[] = [];
  const bundled = [
    formatAgentMessage({ id: "user-1", source: null, text: "First imported prompt" }),
    formatAgentMessage({ id: "user-2", source: null, text: "Second imported prompt" }),
  ].join("\n\n");
  const history: AgentStreamEvent[] = [
    {
      type: "timeline",
      provider: "codex",
      item: { type: "user_message", text: bundled, messageId: "provider-imported-bundle" },
    },
    {
      type: "timeline",
      provider: "codex",
      item: { type: "assistant_message", text: "Imported reply" },
    },
  ];
  class ImportedBundledSession extends TestAgentSession {
    override readonly capabilities = {
      ...TEST_CAPABILITIES,
      supportsRewindFiles: true,
    };
    readonly initialTimeline = history.flatMap((event) =>
      event.type === "timeline" ? [{ item: event.item }] : [],
    );
    override async *streamHistory() {
      for (const event of history) yield event;
    }
    override async revertFiles({ messageId }: { messageId: string }) {
      rewindMessageIds.push(messageId);
    }
  }
  const session = new ImportedBundledSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const manager = new AgentManager({ clients: { codex: client }, registry: storage, logger });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  try {
    const importedRows = (await manager.getTimeline(agent.id)).filter(
      (item): item is Extract<typeof item, { type: "user_message" }> =>
        item.type === "user_message",
    );
    expect(
      importedRows.map((item) => ({
        messageId: item.messageId,
        clientMessageId: item.clientMessageId,
        text: item.text,
      })),
    ).toEqual([
      {
        messageId: "provider-imported-bundle",
        clientMessageId: "user-1",
        text: "First imported prompt",
      },
      {
        messageId: "provider-imported-bundle",
        clientMessageId: "user-2",
        text: "Second imported prompt",
      },
    ]);

    await manager.rewind(agent.id, "provider-imported-bundle", "files");
    expect(rewindMessageIds).toEqual(["provider-imported-bundle"]);

    history.push(
      {
        type: "timeline",
        provider: "codex",
        item: { type: "user_message", text: "Next prompt", messageId: "provider-next" },
      },
      {
        type: "timeline",
        provider: "codex",
        item: { type: "assistant_message", text: "Next reply" },
      },
    );
    expect(await manager.reconcileProviderHistory(agent.id)).toEqual({ kind: "appended" });
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("streamAgent broadcasts canonical user_message before turn_started and isolates per-row images", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "paseo-agent-order-"));
  const testLogger = createTestLogger();
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), testLogger);
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger: testLogger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  const observed: string[] = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type === "agent_stream") {
        observed.push(
          event.event.type === "timeline"
            ? `timeline:${event.event.item.type}:${event.event.item.type === "user_message" ? (event.event.item.clientMessageId ?? "") : ""}`
            : event.event.type,
        );
      }
    },
    { agentId: agent.id, replayState: false },
  );

  try {
    const batchedPrompt = [
      formatAgentMessage({ id: "msg-1", source: null, text: "With image" }),
      formatAgentMessage({ id: "msg-2", source: null, text: "Text only" }),
    ].join("\n\n");
    const img = {
      id: "img-1",
      fileName: "shot.png",
      mimeType: "image/png",
      size: 42,
      path: "/tmp/shot.png",
    };

    const stream = manager.streamAgent(agent.id, batchedPrompt, {
      clientMessageId: "msg-1",
      uploadedImages: [img],
      uploadedImagesByMessageId: new Map([
        ["msg-1", [img]],
        ["msg-2", []],
      ]),
    });
    const firstYielded = await stream.next();
    expect(firstYielded.value?.type).toBe("turn_started");

    const firstUserIdx = observed.indexOf("timeline:user_message:msg-1");
    const secondUserIdx = observed.indexOf("timeline:user_message:msg-2");
    const turnStartedIdx = observed.indexOf("turn_started");
    expect(firstUserIdx).toBeGreaterThanOrEqual(0);
    expect(secondUserIdx).toBeGreaterThan(firstUserIdx);
    expect(turnStartedIdx).toBeGreaterThan(secondUserIdx);

    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: firstYielded.value?.type === "turn_started" ? firstYielded.value.turnId : undefined,
    });
    for await (const _ of stream) {
      // drain
    }

    const userRows = (await manager.getTimeline(agent.id)).filter(
      (item): item is Extract<typeof item, { type: "user_message" }> =>
        item.type === "user_message",
    );
    expect(userRows).toHaveLength(2);
    expect(userRows.find((r) => r.clientMessageId === "msg-1")?.images).toMatchObject([
      { id: "img-1" },
    ]);
    expect(userRows.find((r) => r.clientMessageId === "msg-2")?.images ?? []).toEqual([]);

    // Rejected multi-row batches must also isolate uploaded images per queued message ID (#12499).
    session.startTurn = async () => {
      throw new Error("provider refused batch");
    };
    const rejectedPrompt = [
      formatAgentMessage({ id: "rej-1", source: null, text: "Rejected with image" }),
      formatAgentMessage({ id: "rej-2", source: null, text: "Rejected text only" }),
    ].join("\n\n");
    const rejectedStream = manager.streamAgent(agent.id, rejectedPrompt, {
      clientMessageId: "rej-1",
      uploadedImages: [img],
      uploadedImagesByMessageId: new Map([
        ["rej-1", [img]],
        ["rej-2", []],
      ]),
    });
    await expect(rejectedStream.next()).rejects.toThrow("provider refused batch");
    const allUserRows = (await manager.getTimeline(agent.id)).filter(
      (item): item is Extract<typeof item, { type: "user_message" }> =>
        item.type === "user_message",
    );
    expect(allUserRows.find((r) => r.clientMessageId === "rej-1")?.images).toMatchObject([
      { id: "img-1" },
    ]);
    expect(allUserRows.find((r) => r.clientMessageId === "rej-2")?.images ?? []).toEqual([]);
  } finally {
    unsubscribe();
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("finalizeForegroundTurn claims the next turn via pendingTurnClaim with truthful raw lifecycle, nextTurnPending stream continuity, and releasePendingTurnClaim cleanup", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "paseo-agent-queued-claim-"));
  const testLogger = createTestLogger();
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), testLogger);
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger: testLogger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  let readyFollowUp = true;
  let notifiedCount = 0;
  const order: string[] = [];
  manager.setQueuedFollowUpHook({
    hasReadyFollowUp: () => readyFollowUp,
    onForegroundTurnFinalized: () => {
      notifiedCount += 1;
      order.push("follow_up_notified");
    },
  });

  const lifecycles: string[] = [];
  const completedEvents: Array<{ nextTurnPending?: boolean }> = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type === "agent_state") {
        lifecycles.push(event.agent.lifecycle);
      } else if (event.type === "agent_stream" && event.event.type === "turn_completed") {
        order.push("turn_completed_dispatched");
        completedEvents.push({ nextTurnPending: event.event.nextTurnPending });
      }
    },
    { agentId: agent.id, replayState: false },
  );

  try {
    const stream = manager.streamAgent(agent.id, "Turn 1", { clientMessageId: "t1" });
    const started = await stream.next();
    expect(started.value?.type).toBe("turn_started");

    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: started.value?.type === "turn_started" ? started.value.turnId : undefined,
    });
    for await (const _ of stream) {
      // drain
    }

    expect(notifiedCount).toBe(1);
    expect(order).toEqual(["turn_completed_dispatched", "follow_up_notified"]);
    expect(completedEvents).toEqual([{ nextTurnPending: true }]);
    expect(lifecycles).not.toContain("idle");
    // Raw lifecycle is truthful ("idle", not in-flight) while wire snapshot projects continuity.
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(manager.hasInFlightRun(agent.id)).toBe(false);
    expect(manager.hasPendingTurnWork(agent.id)).toBe(false);
    const snapshotPayload = toAgentPayload(manager.getAgent(agent.id)!);
    expect(snapshotPayload.status).toBe("running");
    expect(snapshotPayload.activeTurn).toBeNull();
    expect(snapshotPayload.nextTurnPending).toBe(true);

    readyFollowUp = false;
    manager.releasePendingTurnClaim(agent.id);
    expect(lifecycles.at(-1)).toBe("idle");
    const settledPayload = toAgentPayload(manager.getAgent(agent.id)!);
    expect(settledPayload.status).toBe("idle");
    expect(settledPayload.nextTurnPending).toBeUndefined();
  } finally {
    unsubscribe();
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("cancelAgentRun during a queued follow-up turn claim stops cleanly without inventing an autonomous run", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "paseo-agent-queued-stop-"));
  const testLogger = createTestLogger();
  let interruptCalls = 0;
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  session.interrupt = async () => {
    interruptCalls += 1;
  };
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), testLogger);
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger: testLogger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  let readyFollowUp = true;
  let stoppedAgentId: string | null = null;
  manager.onStop((id) => {
    stoppedAgentId = id;
    readyFollowUp = false;
  });
  manager.setQueuedFollowUpHook({
    hasReadyFollowUp: () => readyFollowUp,
    onForegroundTurnFinalized: () => {},
  });

  try {
    const stream = manager.streamAgent(agent.id, "Turn 1", { clientMessageId: "t1" });
    const started = await stream.next();
    expect(started.value?.type).toBe("turn_started");

    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: started.value?.type === "turn_started" ? started.value.turnId : undefined,
    });
    for await (const _ of stream) {
      // drain
    }

    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(toAgentPayload(manager.getAgent(agent.id)!).nextTurnPending).toBe(true);

    const cancelResult = await manager.cancelAgentRun(agent.id);
    expect(cancelResult).toEqual({ status: "settled" });
    expect(stoppedAgentId).toBe(agent.id);
    expect(interruptCalls).toBe(0);
    expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle");
    expect(toAgentPayload(manager.getAgent(agent.id)!).nextTurnPending).toBeUndefined();
  } finally {
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("wired AgentManager + AgentMessageDelivery keeps user_message before queue removal under slow startTurn and releases claims on withdrawPending, clearRecipient, and collecting quiet window", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "paseo-agent-delivery-wired-"));
  const testLogger = createTestLogger();
  let startGate: (() => void) | null = null;
  let startCount = 0;
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  const baseStartTurn = session.startTurn.bind(session);
  session.startTurn = async (prompt, options) => {
    startCount += 1;
    if (startCount === 2) {
      await new Promise<void>((resolve) => {
        startGate = resolve;
      });
    }
    return baseStartTurn(prompt, options);
  };
  const client = new (class extends TestAgentClient {
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const storage = new AgentStorage(join(workdir, "agents"), testLogger);
  const manager = new AgentManager({
    clients: { codex: client },
    registry: storage,
    logger: testLogger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  const timelineOrder: string[] = [];
  const baseStore = createMemoryAgentMessageQueueStore();
  let holdMarkDispatching: (() => void) | null = null;
  let markDispatchingEntered: (() => void) | null = null;
  const store = {
    ...baseStore,
    markDispatching: async (recipientId: string, ids: readonly string[], at: string) => {
      if (markDispatchingEntered) {
        const notify = markDispatchingEntered;
        markDispatchingEntered = null;
        notify();
      }
      if (holdMarkDispatching) {
        await new Promise<void>((resolve) => {
          holdMarkDispatching = resolve;
        });
      }
      return baseStore.markDispatching(recipientId, ids, at);
    },
    remove: async (recipientId: string, ids: readonly string[]) => {
      timelineOrder.push(`queue_remove:${ids.join(",")}`);
      return baseStore.remove(recipientId, ids);
    },
  };
  const timers: Array<{ delayMs: number; callback: () => void; canceled: boolean }> = [];
  const delivery = createAgentMessageDelivery({
    store,
    schedule: (delayMs, callback) => {
      const entry = { delayMs, callback, canceled: false };
      timers.push(entry);
      return () => {
        entry.canceled = true;
      };
    },
    isRunning: (agentId) => manager.hasInFlightRun(agentId),
    canSteer: (agentId) => manager.canSteer(agentId),
    hasPendingPermission: (agentId) => manager.hasPendingPermissions(agentId),
    subscribe: (notify) =>
      manager.subscribe(
        (event) => {
          if (event.type === "agent_state") notify(event.agent.id);
        },
        { replayState: false },
      ),
    onStop: (notify) => manager.onStop(notify),
    onFollowUpCleared: (agentId) => manager.releasePendingTurnClaim(agentId),
    dispatch: async (batch) => {
      const dispatched = await sendPreparedPromptToAgent({
        agentManager: manager,
        agentStorage: storage,
        agentId: batch.recipientId,
        prompt: batch.prompt,
        activeTurnBehavior: batch.activeTurnBehavior,
        idleOnly: batch.idleOnly,
        admit: batch.admit,
        clearPendingPermissions: batch.clearPendingPermissions,
        unarchive: batch.unarchive,
        replaceRunning: batch.replaceRunning,
        sessionMode: batch.sessionMode,
        runOptions: { clientMessageId: batch.messageIds[0] },
        logger: testLogger,
      });
      if (dispatched.disposition === "turn_started") {
        await dispatched.started;
      }
      return dispatched.disposition;
    },
    onError: (err) => {
      throw err;
    },
  });
  manager.setQueuedFollowUpHook({
    hasReadyFollowUp: (agentId) => delivery.hasReadyFollowUp(agentId),
    onForegroundTurnFinalized: (agentId) => delivery.notifyTurnEnded(agentId),
  });

  const completedNextPending: Array<boolean | undefined> = [];
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type === "agent_stream") {
        if (event.event.type === "timeline" && event.event.item.type === "user_message") {
          timelineOrder.push(`user_message:${event.event.item.clientMessageId ?? ""}`);
        } else if (event.event.type === "turn_completed") {
          completedNextPending.push(event.event.nextTurnPending);
        }
      }
    },
    { agentId: agent.id, replayState: false },
  );

  try {
    // 1. Slow startTurn: Turn 1 ends -> nextTurnPending holds continuity, and Turn 2's
    // user_message strictly precedes queue_remove.
    const turn1 = manager.streamAgent(agent.id, "Turn 1", { clientMessageId: "t1" });
    const started1 = await turn1.next();
    expect(started1.value?.type).toBe("turn_started");

    const queued2 = await delivery.enqueue({
      recipientId: agent.id,
      messageId: "q2",
      text: "Queued Turn 2",
      activeTurnBehavior: "queue",
    });

    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: started1.value?.type === "turn_started" ? started1.value.turnId : undefined,
    });
    for await (const _ of turn1) {
      // drain Turn 1
    }

    expect(completedNextPending.at(-1)).toBe(true);
    expect(toAgentPayload(manager.getAgent(agent.id)!).nextTurnPending).toBe(true);

    await vi.waitFor(() => expect(startGate).not.toBeNull());
    // While Turn 2's slow startTurn is blocked, queue_remove has NOT fired yet.
    expect(timelineOrder.filter((entry) => entry.startsWith("queue_remove:"))).toEqual([]);

    startGate!();
    await expect(queued2.dispatched).resolves.toBe("turn_started");
    expect(timelineOrder.indexOf("user_message:q2")).toBeGreaterThanOrEqual(0);
    expect(timelineOrder.indexOf("queue_remove:q2")).toBeGreaterThan(
      timelineOrder.indexOf("user_message:q2"),
    );

    // Finish Turn 2 cleanly with a collecting agent notification queued: it must NOT claim
    // nextTurnPending or wake before the 2s quiet window.
    await delivery.enqueue({
      recipientId: agent.id,
      messageId: "notif-collect",
      source: { kind: "agent-notification", agentId: "worker-1", event: "finished" },
      text: "Worker finished",
      activeTurnBehavior: "queue",
    });
    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: manager.getAgent(agent.id)?.activeTurnId ?? undefined,
    });
    await vi.waitFor(() => expect(manager.getAgent(agent.id)?.lifecycle).toBe("idle"));
    expect(completedNextPending.at(-1)).toBeUndefined();
    expect(toAgentPayload(manager.getAgent(agent.id)!).nextTurnPending).toBeUndefined();
    expect((await delivery.list(agent.id)).items.map((item) => item.id)).toEqual(["notif-collect"]);

    // 2. withdrawPending releases an active queued_follow_up claim deterministically.
    await delivery.clearRecipient(agent.id, "archived");
    const turn3 = manager.streamAgent(agent.id, "Turn 3", { clientMessageId: "t3" });
    const started3 = await turn3.next();
    await delivery.enqueue({
      recipientId: agent.id,
      messageId: "peer-1",
      source: { kind: "agent-message", agentId: "peer-agent" },
      text: "From peer",
      activeTurnBehavior: "queue",
    });
    // Advance the quiet window so peer-1 is in waiting phase when Turn 3 finishes.
    for (const timer of timers.splice(0)) {
      if (!timer.canceled) timer.callback();
    }
    expect(delivery.hasReadyFollowUp(agent.id)).toBe(true);

    // Pause store.markDispatching so Turn 3 finalizes with an active queued_follow_up claim
    // while peer-1 is still queued in memory.
    let markEntered = false;
    markDispatchingEntered = () => {
      markEntered = true;
    };
    holdMarkDispatching = () => undefined;
    session.pushEvent({
      type: "turn_completed",
      provider: "codex",
      turnId: started3.value?.type === "turn_started" ? started3.value.turnId : undefined,
    });
    for await (const _ of turn3) {
      // drain Turn 3
    }
    await vi.waitFor(() => expect(markEntered).toBe(true));
    expect(toAgentPayload(manager.getAgent(agent.id)!).nextTurnPending).toBe(true);

    // Withdrawing the waiting peer message while queued_follow_up is claimed releases the claim.
    const removedCount = delivery.withdrawPending(
      agent.id,
      (source) => source.kind === "agent-message" && source.agentId === "peer-agent",
    );
    expect(removedCount).toBe(1);
    expect(toAgentPayload(manager.getAgent(agent.id)!).nextTurnPending).toBeUndefined();
    const releaseMark = holdMarkDispatching;
    holdMarkDispatching = null;
    releaseMark?.();
  } finally {
    unsubscribe();
    await delivery.close();
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("provider availability caches positive and negative probes, deduplicates in flight, and respects forceRefresh and invalidation", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(1_000_000);
    let claudeAvailable = true;
    let codexAvailable = false;
    let resolveClaudeProbe: ((available: boolean) => void) | null = null;
    const isAvailableCalls = { claude: 0, codex: 0 };

    const claudeClient: AgentClient = {
      provider: "claude",
      capabilities: TEST_CAPABILITIES,
      async isAvailable() {
        isAvailableCalls.claude += 1;
        if (resolveClaudeProbe) {
          return new Promise<boolean>((resolve) => {
            resolveClaudeProbe = resolve;
          });
        }
        return claudeAvailable;
      },
      async createSession() {
        throw new Error("not implemented");
      },
      async resumeSession() {
        throw new Error("not implemented");
      },
      async listCommands() {
        return [{ name: "compact", description: "Compact" }];
      },
      async listControls() {
        return { controls: [] };
      },
    };

    const codexClient: AgentClient = {
      provider: "codex",
      capabilities: TEST_CAPABILITIES,
      async isAvailable() {
        isAvailableCalls.codex += 1;
        return codexAvailable;
      },
      async createSession() {
        throw new Error("not implemented");
      },
      async resumeSession() {
        throw new Error("not implemented");
      },
    };

    const manager = new AgentManager({
      clients: {
        claude: claudeClient,
        codex: codexClient,
      },
      logger,
    });

    // Sequential listProviderAvailability, listDraftCommands, and listDraftControls reuse cached probes.
    await expect(manager.listProviderAvailability()).resolves.toEqual([
      { provider: "claude", available: true, error: null },
      { provider: "codex", available: false, error: null },
    ]);
    await expect(manager.listProviderAvailability()).resolves.toEqual([
      { provider: "claude", available: true, error: null },
      { provider: "codex", available: false, error: null },
    ]);
    await expect(
      manager.listDraftCommands({ provider: "claude", cwd: tmpdir(), model: "sonnet" }),
    ).resolves.toEqual([{ name: "compact", description: "Compact" }]);
    await expect(
      manager.listDraftControls({ provider: "claude", cwd: tmpdir(), model: "sonnet" }),
    ).resolves.toEqual({ controls: [] });
    expect(isAvailableCalls).toEqual({ claude: 1, codex: 1 });

    // Negative cache stays active across repeated probes until TTL expires or forceRefresh bypasses it.
    codexAvailable = true;
    await expect(manager.getProviderAvailability("codex")).resolves.toEqual({
      provider: "codex",
      available: false,
      error: null,
    });
    expect(isAvailableCalls.codex).toBe(1);

    await expect(manager.listProviderAvailability({ forceRefresh: true })).resolves.toEqual([
      { provider: "claude", available: true, error: null },
      { provider: "codex", available: true, error: null },
    ]);
    expect(isAvailableCalls).toEqual({ claude: 2, codex: 2 });

    // registerClient / replaceClients immediately invalidates the cached provider.
    claudeAvailable = false;
    manager.registerClient("claude", claudeClient);
    await expect(manager.getProviderAvailability("claude")).resolves.toEqual({
      provider: "claude",
      available: false,
      error: null,
    });
    expect(isAvailableCalls.claude).toBe(3);

    // Concurrent calls coalesce onto one single-flight probe.
    claudeAvailable = true;
    resolveClaudeProbe = () => {};
    let finishConcurrent!: (available: boolean) => void;
    const overriddenClient: AgentClient = {
      ...claudeClient,
      async isAvailable() {
        isAvailableCalls.claude += 1;
        return new Promise<boolean>((resolve) => {
          finishConcurrent = resolve;
        });
      },
    };
    manager.registerClient("claude", overriddenClient);
    const p1 = manager.getProviderAvailability("claude");
    const p2 = manager.getProviderAvailability("claude");
    expect(isAvailableCalls.claude).toBe(4);
    finishConcurrent(true);
    await expect(Promise.all([p1, p2])).resolves.toEqual([
      { provider: "claude", available: true, error: null },
      { provider: "claude", available: true, error: null },
    ]);

    // After TTL expiration, availability refreshes on next call.
    vi.advanceTimersByTime(61_000);
    manager.registerClient("claude", claudeClient);
    resolveClaudeProbe = null;
    await expect(manager.getProviderAvailability("claude")).resolves.toEqual({
      provider: "claude",
      available: true,
      error: null,
    });
    vi.advanceTimersByTime(61_000);
    claudeAvailable = false;
    await expect(manager.getProviderAvailability("claude")).resolves.toEqual({
      provider: "claude",
      available: false,
      error: null,
    });
  } finally {
    vi.useRealTimers();
  }
});

test("direct streamAgent publishes canonical user_message before turn_started and before any turn output", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "paseo-direct-send-order-"));
  const testLogger = createTestLogger();
  const observed: Array<{ label: string; turnId?: string }> = [];
  const session = new TestAgentSession({ provider: "codex", cwd: workdir });
  let turnSeq = 0;
  session.startTurn = async () => {
    turnSeq += 1;
    const turnId = `direct-turn-${turnSeq}`;
    session.pushEvent({ type: "turn_started", provider: "codex", turnId });
    session.pushEvent({
      type: "timeline",
      provider: "codex",
      turnId,
      item: { type: "assistant_message", text: `Immediate output ${turnSeq}` },
    });
    return { turnId };
  };
  const client = new (class extends TestAgentClient {
    override readonly provider = "codex" as const;
    override async createSession(): Promise<AgentSession> {
      return session;
    }
  })();
  const manager = new AgentManager({
    clients: { codex: client },
    logger: testLogger,
  });
  const agent = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  const unsubscribe = manager.subscribe(
    (event) => {
      if (event.type !== "agent_stream" || event.agentId !== agent.id) return;
      if (event.event.type === "turn_started") {
        observed.push({ label: "turn_started", turnId: event.event.turnId });
      } else if (event.event.type === "timeline" && event.event.item.type === "user_message") {
        observed.push({
          label: `user_message:${event.event.item.clientMessageId}`,
          turnId: event.event.turnId,
        });
      } else if (event.event.type === "timeline" && event.event.item.type === "assistant_message") {
        observed.push({
          label: `assistant_message:${event.event.item.text}`,
          turnId: event.event.turnId,
        });
      }
    },
    { agentId: agent.id, replayState: false },
  );

  try {
    const stream = manager.streamAgent(agent.id, "Direct follow-up", {
      clientMessageId: "direct-msg-1",
    });
    const firstYielded = await stream.next();
    expect(firstYielded.value?.type).toBe("turn_started");
    const turnId =
      firstYielded.value?.type === "turn_started" ? firstYielded.value.turnId : undefined;
    expect(turnId).toBe("direct-turn-1");

    await expect
      .poll(() => observed.some((entry) => entry.label === "assistant_message:Immediate output 1"))
      .toBe(true);
    await expect
      .poll(() => observed.some((entry) => entry.label === "user_message:direct-msg-1"))
      .toBe(true);

    const userIdx = observed.findIndex((entry) => entry.label === "user_message:direct-msg-1");
    const startIdx = observed.findIndex((entry) => entry.label === "turn_started");
    const outputIdx = observed.findIndex(
      (entry) => entry.label === "assistant_message:Immediate output 1",
    );
    expect(userIdx).toBeGreaterThanOrEqual(0);
    expect(startIdx).toBeGreaterThan(userIdx);
    expect(outputIdx).toBeGreaterThan(startIdx);
    expect(observed[userIdx]?.turnId).toBe(turnId);
    expect(observed[startIdx]?.turnId).toBe(turnId);

    session.pushEvent({ type: "turn_completed", provider: "codex", turnId });
    for await (const _ of stream) {
      // drain
    }
  } finally {
    unsubscribe();
    await manager.closeAgent(agent.id);
    rmSync(workdir, { recursive: true, force: true });
  }
});

test("activity reads wait for a running child being persisted", async () => {
  const writing = deferred<void>();
  class WritingBackend extends DeferredTimelineBackend {
    override setChild(...args: Parameters<DeferredTimelineBackend["setChild"]>) {
      writing.resolve();
      return super.setChild(...args);
    }
  }
  const client = new SessionRecordingAgentClient();
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
    timeline: new AgentTimeline(new WritingBackend()),
  });
  const parent = await manager.createAgent({ provider: "codex", cwd: process.cwd() }, undefined, {
    workspaceId: undefined,
  });
  try {
    client.sessions[0]!.pushEvent({
      type: "provider_subagent",
      provider: "codex",
      event: { type: "upsert", id: "child", title: "Child", status: "running" },
    });
    await writing.promise;
    expect(await manager.listProviderSubagentActivity()).toMatchObject([
      { id: "child", parentAgentId: parent.id },
    ]);
  } finally {
    await manager.closeAgent(parent.id);
  }
});

test("activity reads drop a closed parent while a later batch is pending", async () => {
  const reading = deferred<void>();
  const resume = deferred<void>();
  class ReadingBackend extends DeferredTimelineBackend {
    override async child(scope: Parameters<DeferredTimelineBackend["child"]>[0]) {
      if (scope.subagentId === "child-128" && paused) {
        reading.resolve();
        await resume.promise;
      }
      return super.child(scope);
    }
  }
  let paused = false;
  const client = new SessionRecordingAgentClient();
  const manager = new AgentManager({
    clients: { codex: client },
    logger,
    timeline: new AgentTimeline(new ReadingBackend()),
  });
  try {
    const parents: string[] = [];
    for (let i = 0; i < 129; i++) {
      const parent = await manager.createAgent(
        { provider: "codex", cwd: process.cwd() },
        undefined,
        { workspaceId: undefined },
      );
      parents.push(parent.id);
      client.sessions[i]!.pushEvent({
        type: "provider_subagent",
        provider: "codex",
        event: { type: "upsert", id: "child-" + i, title: "Child", status: "running" },
      });
    }
    await manager.flush();
    paused = true;
    const activity = manager.listProviderSubagentActivity();
    await reading.promise;
    await manager.closeAgent(parents[0]!);
    resume.resolve();
    expect((await activity).map((child) => child.parentAgentId)).toEqual(parents.slice(1));
  } finally {
    resume.resolve();
    await Promise.all(manager.listAgents().map((agent) => manager.closeAgent(agent.id)));
  }
>>>>>>> refs/remotes/upstream/tags/v0.22.4
});
