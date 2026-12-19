<<<<<<< HEAD
import { LeadEventDispatcher, readLeadEvents, registerLeadEvents } from "../lead-events.js";
import { assertFinalInputCheck, recordFinalInputHandoff } from "./final-input-check.js";
import { StaleProviderSessionError } from "./stale-provider-session-error.js";
import { TRUSTED_OPERATION, FINAL_INPUT_CHECK } from "./agent-sdk-types.js";
import type { TrustedOperationHandle } from "../plugins/trusted.js";
import { expect, it, test, vi } from "vitest";
import pino, { type Logger } from "pino";
import {
  parseAgentMessage,
  formatAgentMessage,
  prepareAgentMessage,
  projectAgentMessages,
} from "./agent-messages/index.js";
=======
import { expect, test, vi } from "vitest";
>>>>>>> refs/remotes/upstream/tags/v0.21.1
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createTestLogger } from "../../test-utils/test-logger.js";
import { AgentManager } from "./agent-manager.js";
<<<<<<< HEAD
import { AgentStorage } from "./agent-storage.js";
import {
  startAgentRun,
  sendPromptToAgent,
  SteerUnavailableError,
  type AgentRunController,
  formatSystemNotificationPrompt,
  isSystemInjectedEnvelope,
  setupFinishNotification,
  waitForAgentRunStartWithTimeout,
} from "./agent-prompt.js";
import type { AgentManagerEvent, ManagedAgent } from "./agent-manager.js";
=======
import { waitForAgentRunStartWithTimeout } from "./agent-prompt.js";
import { ForegroundPromptStart } from "./agent-run-state.js";
>>>>>>> refs/remotes/upstream/tags/v0.21.1
import type {
  AgentRunOptions,
  AgentClient,
  AgentRunResult,
  AgentSession,
  AgentStreamEvent,
} from "./agent-sdk-types.js";
import { noteAgentMessageDelivered, resetAgentMessageLogForTests } from "../agent-message-log.js";

interface CapturedLogger {
  logger: Logger;
  records: Array<Record<string, unknown>>;
  nextRecord: Promise<void>;
}

function createCapturedLogger(): CapturedLogger {
  const records: Array<Record<string, unknown>> = [];
  let resolveNextRecord!: () => void;
  const nextRecord = new Promise<void>((resolve) => {
    resolveNextRecord = resolve;
  });
  const logger = pino(
    { level: "error" },
    {
      write(line: string) {
        records.push(JSON.parse(line) as Record<string, unknown>);
        resolveNextRecord();
      },
    },
  );
  return { logger, records, nextRecord };
}

interface FinishNotificationScenarioOptions {
  eventHome?: string;
  dispatcherEnabled?: boolean;
  /** The caller has a turn in flight; a held notice waits for it to end. */
  parentBusy?: () => boolean;
  childLastAssistantMessage?: string | null;
  childCostRecords?: import("./session-cost.js").SessionCostRecords;
  childParentAgentId?: string | null;
  requireParentOwnership?: boolean;
  parentPromptError?: Error;
  logger?: Logger;
  beforeStorageGet?: (agentId: string) => Promise<void>;
  beforeLastMessage?: () => Promise<void>;
  noticeIdentityCurrent?: () => boolean;
  pendingSteer?: () => boolean;
  nativeReportLinked?: () => boolean;
}

interface FinishNotificationScenario {
  reportDelivered(): void;
  startWatchingChild(): void;
  /** The caller's running turn ends. */
  endCallerTurn(): void;
  requestChildPermission(requestId?: string): void;
  resolveChildPermission(requestId?: string): void;
  resolveChildPermissionFromState(requestId?: string): void;
  resolveChildPermissionWhileIdle(requestId?: string): void;
  finishChild(): void;
  finishChildAndReadParentPrompt(): Promise<string>;
  closeChildAndReadParentPrompt(): Promise<string>;
  parentPrompts(): string[];
  /** The message id each input to an agent was admitted with (FIX-8 W3). */
  inputMessageIds(): Array<[string, string | undefined]>;
  steerAttemptCount(): number;
  wasParentPrompted(): boolean;
}

function createFinishNotificationScenario(
  options?: FinishNotificationScenarioOptions,
): FinishNotificationScenario {
  // Every listener gets each event, as in the real manager (the notice and the held-send queue both listen).
  const subscribers = new Set<(event: AgentManagerEvent) => void>();
  const subscriber = (event: AgentManagerEvent) => {
    for (const callback of Array.from(subscribers)) callback(event);
  };
  let resolveParentPrompt: ((prompt: string) => void) | null = null;
  let parentPrompted = false;
  let steerAttemptCount = 0;
  const parentPrompts: string[] = [];

  const childAgent: ManagedAgent = Object.create(null);
  Reflect.set(childAgent, "id", "child-agent");
  Reflect.set(childAgent, "lifecycle", "idle");
  Reflect.set(childAgent, "config", { title: "Child Agent" });
  Reflect.set(childAgent, "pendingPermissions", new Map());
  Reflect.set(childAgent, "costRecords", options?.childCostRecords);

  const callerAgent: ManagedAgent = Object.create(null);
  Reflect.set(callerAgent, "id", "caller-agent");
  Reflect.set(callerAgent, "lifecycle", "idle");
  Reflect.set(callerAgent, "config", { title: "Caller Agent" });

  const agentManager = new AgentManager({ clients: {}, logger: createTestLogger() });
  Reflect.set(agentManager, "hasPendingSteer", () => options?.pendingSteer?.() ?? false);
  const dispatcher = options?.eventHome
    ? new LeadEventDispatcher({
        home: options.eventHome,
        enabled: () => options?.dispatcherEnabled !== false,
        now: () => Date.now() + 1000,
        onError: (error) => {
          throw error;
        },
      })
    : undefined;
  if (dispatcher) registerLeadEvents(agentManager, dispatcher);

  const inputMessageIds: Array<[string, string | undefined]> = [];
  const realWithInput = agentManager.withInput.bind(agentManager);
  Reflect.set(
    agentManager,
    "withInput",
    (agentId: string, kind: never, messageId: string | undefined, ...rest: never[]) => {
      inputMessageIds.push([agentId, messageId]);
      return (realWithInput as (...args: unknown[]) => unknown)(agentId, kind, messageId, ...rest);
    },
  );
  Reflect.set(agentManager, "getAgent", (agentId: string) => {
    if (agentId === "child-agent") {
      return childAgent;
    }
    if (agentId === "caller-agent") {
      return callerAgent;
    }
    return null;
  });
  Reflect.set(agentManager, "subscribe", (callback: (event: AgentManagerEvent) => void) => {
    subscribers.add(callback);
    return () => {
      subscribers.delete(callback);
    };
  });
  Reflect.set(agentManager, "captureFinishNotificationCheck", () => () => {
    if (options?.noticeIdentityCurrent?.() === false) throw new Error("Captured identity replaced");
  });
  Reflect.set(
    agentManager,
    "nativeReportOwnsFinish",
    () => options?.nativeReportLinked?.() === true,
  );
  Reflect.set(agentManager, "getLastAssistantMessage", async () => {
    await options?.beforeLastMessage?.();
    return options?.childLastAssistantMessage ?? null;
  });
  Reflect.set(agentManager, "tryRunOutOfBand", () => false);
  // Upstream v0.15.0 reloads a session opened before a plugin change; these fake agents have no session.
  Reflect.set(agentManager, "reloadStalePluginSession", async () => {});
  Reflect.set(
    agentManager,
    "hasInFlightRun",
    (agentId: string) =>
      agentId === "caller-agent" &&
      (options?.parentBusy?.() ?? Boolean(options?.parentPromptError)),
  );
  Reflect.set(agentManager, "steerOrReplaceActiveTurn", async () => {
    steerAttemptCount += 1;
    return { status: "inactive" };
  });
  Reflect.set(
    agentManager,
    "streamAgent",
    (_agentId: string, prompt: string, runOptions?: AgentRunOptions) => {
      assertFinalInputCheck(runOptions?.[FINAL_INPUT_CHECK]);
      parentPrompted = true;
      parentPrompts.push(prompt);
      recordFinalInputHandoff(runOptions?.[FINAL_INPUT_CHECK]);
      resolveParentPrompt?.(prompt);
      return (async function* noop() {})();
    },
  );
  Reflect.set(agentManager, "replaceAgentRun", async (_agentId: string, prompt: string) => {
    resolveParentPrompt?.(prompt);
    throw options?.parentPromptError;
  });

  const agentStorage: AgentStorage = Object.create(AgentStorage.prototype);
  Reflect.set(agentStorage, "get", async (agentId: string) => {
    await options?.beforeStorageGet?.(agentId);
    if (agentId === "child-agent") {
      const parentAgentId =
        options?.childParentAgentId === undefined ? "caller-agent" : options.childParentAgentId;
      return {
        title: "Child Agent",
        labels: parentAgentId ? { "paseo.parent-agent-id": parentAgentId } : {},
      };
    }
    return null;
  });

  return {
    reportDelivered() {
      dispatcher?.noteReport("caller-agent", "child-agent");
    },
    startWatchingChild() {
      setupFinishNotification({
        agentManager,
        agentStorage,
        childAgentId: "child-agent",
        callerAgentId: "caller-agent",
        requireParentOwnership: options?.requireParentOwnership,
        logger: options?.logger ?? createTestLogger(),
      });
    },
    requestChildPermission(requestId = "permission-1") {
      childAgent.lifecycle = "running";
      childAgent.pendingPermissions.set(requestId, {
        id: requestId,
        provider: "claude",
        kind: "tool",
        name: "Run command",
        description: "Write the QA sentinel",
        input: {
          file_path: "/tmp/permission-qa.txt",
          content: "PASEO_PERMISSION_NOTIFY_QA_OK\n",
        },
      });
      subscriber?.({
        type: "agent_state",
        agent: childAgent,
      });
      subscriber?.({
        type: "agent_stream",
        agentId: "child-agent",
        event: {
          type: "permission_requested",
          provider: "codex",
          request: childAgent.pendingPermissions.get(requestId)!,
        },
      });
    },
    resolveChildPermission(requestId = "permission-1") {
      childAgent.pendingPermissions.delete(requestId);
      subscriber?.({
        type: "agent_stream",
        agentId: "child-agent",
        event: {
          type: "permission_resolved",
          provider: "codex",
          requestId,
          resolution: { behavior: "allow" },
        },
      });
    },
    resolveChildPermissionFromState(requestId = "permission-1") {
      childAgent.pendingPermissions.delete(requestId);
      subscriber?.({ type: "agent_state", agent: childAgent });
    },
    resolveChildPermissionWhileIdle(requestId = "permission-1") {
      childAgent.pendingPermissions.delete(requestId);
      childAgent.lifecycle = "idle";
      subscriber?.({ type: "agent_state", agent: childAgent });
      subscriber?.({
        type: "agent_stream",
        agentId: "child-agent",
        event: {
          type: "permission_resolved",
          provider: "codex",
          requestId,
          resolution: { behavior: "allow" },
        },
      });
    },
    finishChild() {
      childAgent.lifecycle = "running";
      subscriber?.({
        type: "agent_state",
        agent: childAgent,
      });

      childAgent.lifecycle = "idle";
      subscriber?.({
        type: "agent_state",
        agent: childAgent,
      });
    },
    async finishChildAndReadParentPrompt() {
      const parentPrompt = new Promise<string>((resolve) => {
        resolveParentPrompt = resolve;
      });
      this.finishChild();

      return parentPrompt;
    },
    async closeChildAndReadParentPrompt() {
      const parentPrompt = new Promise<string>((resolve) => {
        resolveParentPrompt = resolve;
      });

      childAgent.lifecycle = "running";
      subscriber?.({
        type: "agent_state",
        agent: childAgent,
      });

      childAgent.lifecycle = "closed";
      subscriber?.({
        type: "agent_state",
        agent: childAgent,
      });

      return parentPrompt;
    },
    parentPrompts() {
      return parentPrompts;
    },
    inputMessageIds() {
      return inputMessageIds;
    },
    steerAttemptCount() {
      return steerAttemptCount;
    },
    wasParentPrompted() {
      return parentPrompted;
    },
    endCallerTurn() {
      subscriber({
        type: "agent_stream",
        agentId: "caller-agent",
        event: { type: "turn_completed", provider: "claude" },
      });
    },
  };
}

<<<<<<< HEAD
test("isSystemInjectedEnvelope matches the envelope formatSystemNotificationPrompt produces", () => {
  expect(isSystemInjectedEnvelope(formatSystemNotificationPrompt("child finished"))).toBe(true);
  expect(isSystemInjectedEnvelope("hello world")).toBe(false);
});

test("finish notifications tell the parent the child's last assistant message", async () => {
  const scenario = createFinishNotificationScenario({
    childLastAssistantMessage: "DONE: implemented the cleanup and all checks pass.",
  });

  scenario.startWatchingChild();
  const parentPrompt = await scenario.finishChildAndReadParentPrompt();

  expect(parentPrompt).toEqual(
    formatSystemNotificationPrompt(
      "Agent child-agent (Child Agent) finished.\n\n<agent-response>\nDONE: implemented the cleanup and all checks pass.\n</agent-response>",
    ),
  );
  expect(scenario.steerAttemptCount()).toBe(1);
});

// FU-495: a child that already sent its result to the caller by direct message does not wake the caller a second time.
test("a finished child that already messaged the caller sends no second notice", async () => {
  const scenario = createFinishNotificationScenario({
    childLastAssistantMessage: "DONE: reported directly.",
  });
  try {
    scenario.startWatchingChild();
    noteAgentMessageDelivered("child-agent", "caller-agent");
    scenario.finishChild();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(scenario.parentPrompts()).toHaveLength(0);
  } finally {
    resetAgentMessageLogForTests();
  }
});

// FIX-8 W3 (gate M): the daemon's finish notice to a lead carries a daemon-only message id, so the controller can tell
// a child's report from a person typing into a delegated lead (which would end its delegation and its grants).
test("finish notifications are sent with a paseo-notify message id", async () => {
  const scenario = createFinishNotificationScenario();
  scenario.startWatchingChild();
  await scenario.finishChildAndReadParentPrompt();
  const toCaller = scenario.inputMessageIds().filter(([id]) => id === "caller-agent");
  expect(toCaller.length).toBeGreaterThan(0);
  for (const [, messageId] of toCaller) expect(messageId).toMatch(/^paseo-notify:[0-9a-f-]{36}$/);
});

test("finish notifications carry a long child response in full", async () => {
  const full = "DONE " + "x".repeat(6_000) + " END";
  const scenario = createFinishNotificationScenario({ childLastAssistantMessage: full });

  scenario.startWatchingChild();
  const parentPrompt = await scenario.finishChildAndReadParentPrompt();

  expect(parentPrompt).toContain(full);
  expect(parentPrompt).not.toContain("[truncated");
});

test("finish notifications truncate runaway child responses", async () => {
  // FU-492: a plain finished turn notifies only with a result line.
  const included = "DONE " + "x".repeat(19_995);
  const omitted = "TAIL-MARKER".repeat(50);
  const scenario = createFinishNotificationScenario({
    childLastAssistantMessage: included + omitted,
  });

  scenario.startWatchingChild();
  const parentPrompt = await scenario.finishChildAndReadParentPrompt();

  expect(parentPrompt).toContain(included);
  expect(parentPrompt).toContain(
    `[truncated ${omitted.length} chars; use get_agent_activity for the full response]`,
  );
  expect(parentPrompt).not.toContain("TAIL-MARKER");
});

test("closing a watched child notifies the caller", async () => {
  const scenario = createFinishNotificationScenario();

  scenario.startWatchingChild();
  const parentPrompt = await scenario.closeChildAndReadParentPrompt();

  expect(parentPrompt).toEqual(
    formatSystemNotificationPrompt("Agent child-agent (Child Agent) was closed."),
  );
});

test("finish notifications survive permission responses", async () => {
  const scenario = createFinishNotificationScenario();

  scenario.startWatchingChild();
  scenario.requestChildPermission();

  await vi.waitFor(() => {
    expect(scenario.parentPrompts()).toHaveLength(1);
  });
  expect(scenario.parentPrompts()[0]).toContain("needs permission.");
  const permissionPayload = scenario
    .parentPrompts()[0]
    .match(/<permission-request>\n([\s\S]+?)\n<\/permission-request>/)?.[1];
  expect(permissionPayload).toBeDefined();
  expect(JSON.parse(permissionPayload!)).toEqual({
    agentId: "child-agent",
    requestId: "permission-1",
    request: {
      id: "permission-1",
      provider: "claude",
      kind: "tool",
      name: "Run command",
      description: "Write the QA sentinel",
      input: {
        file_path: "/tmp/permission-qa.txt",
        content: "PASEO_PERMISSION_NOTIFY_QA_OK\n",
      },
    },
  });

  scenario.resolveChildPermission();
  scenario.finishChild();

  await vi.waitFor(() => {
    expect(scenario.parentPrompts()).toHaveLength(2);
  });
  expect(scenario.parentPrompts()[1]).toContain("finished.");
});

test("an idle permission resolution waits for the resumed run to finish", async () => {
  const scenario = createFinishNotificationScenario();

  scenario.startWatchingChild();
  scenario.requestChildPermission();
  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(1));

  scenario.resolveChildPermissionWhileIdle();
  scenario.requestChildPermission("permission-2");
  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(2));
  expect(scenario.parentPrompts().every((prompt) => prompt.includes("needs permission."))).toBe(
    true,
  );

  scenario.resolveChildPermission("permission-2");
  scenario.finishChild();
  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(3));
  expect(scenario.parentPrompts()[2]).toContain("finished.");
});

test("finish notifications report every concurrently pending permission", async () => {
  const scenario = createFinishNotificationScenario();

  scenario.startWatchingChild();
  scenario.requestChildPermission("permission-1");
  scenario.requestChildPermission("permission-2");

  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(2));
  expect(
    scenario.parentPrompts().map((prompt) => {
      const payload = prompt.match(/<permission-request>\n([\s\S]+?)\n<\/permission-request>/)?.[1];
      return JSON.parse(payload!).requestId;
    }),
  ).toEqual(["permission-1", "permission-2"]);

  scenario.resolveChildPermission("permission-1");
  scenario.resolveChildPermission("permission-2");
  scenario.finishChild();

  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(3));
  expect(scenario.parentPrompts()[2]).toContain("finished.");
});

test("finish notifications survive repeated permission cycles", async () => {
  const scenario = createFinishNotificationScenario();

  scenario.startWatchingChild();
  scenario.requestChildPermission();
  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(1));
  scenario.resolveChildPermissionFromState();

  scenario.requestChildPermission();
  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(2));
  scenario.resolveChildPermission();
  scenario.finishChild();

  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(3));
  expect(
    scenario.parentPrompts().map((prompt) => prompt.match(/(needs permission|finished)\./)?.[1]),
  ).toEqual(["needs permission", "needs permission", "finished"]);
});

test("detaching a child ends its parent-owned finish notification", async () => {
  const scenario = createFinishNotificationScenario({
    childParentAgentId: null,
    requireParentOwnership: true,
  });
  scenario.startWatchingChild();
  scenario.finishChild();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(scenario.wasParentPrompted()).toBe(false);
});

test("follow-up finish notifications do not require a parent relationship", async () => {
  const scenario = createFinishNotificationScenario({ childParentAgentId: "another-agent" });

  scenario.startWatchingChild();
  const parentPrompt = await scenario.finishChildAndReadParentPrompt();

  expect(parentPrompt).toContain("Agent child-agent (Child Agent) finished.");
});

test("a finish notice to a busy caller is held until its turn ends, never steered into it", async () => {
  // FULCRA(orchestration): only the owner steers. The notice comes from the daemon, so it waits (held-sends.ts).
  const captured = createCapturedLogger();
  let callerBusy = true;
  const scenario = createFinishNotificationScenario({
    parentBusy: () => callerBusy,
    logger: captured.logger,
  });

  scenario.startWatchingChild();
  scenario.finishChild();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(scenario.steerAttemptCount()).toBe(0);
  expect(scenario.parentPrompts()).toEqual([]);

  callerBusy = false;
  scenario.endCallerTurn();
  await vi.waitFor(() => expect(scenario.parentPrompts()).toHaveLength(1));
  expect(scenario.parentPrompts()[0]).toContain("finished.");
  expect(captured.records).toEqual([]);
});

it("does not notify archived callers", async () => {
  let subscriber: ((event: AgentManagerEvent) => void) | null = null;

  const childAgent: ManagedAgent = Object.create(null);
  Reflect.set(childAgent, "id", "child-agent");
  Reflect.set(childAgent, "lifecycle", "idle");
  Reflect.set(childAgent, "config", { title: "Child Agent" });
  Reflect.set(childAgent, "pendingPermissions", new Map());

  const callerAgent: ManagedAgent = Object.create(null);
  Reflect.set(callerAgent, "id", "caller-agent");
  Reflect.set(callerAgent, "lifecycle", "idle");
  Reflect.set(callerAgent, "config", { title: "Caller Agent" });

  const streamAgentSpy = vi.fn(() => (async function* noop() {})());
  const replaceAgentRunSpy = vi.fn(() => (async function* noop() {})());

  const agentManager = new AgentManager({ clients: {}, logger: createTestLogger() });
  Reflect.set(
    agentManager,
    "getAgent",
    vi.fn((agentId: string) => {
      if (agentId === "child-agent") {
        return childAgent;
      }
      if (agentId === "caller-agent") {
        return callerAgent;
      }
      return null;
    }),
  );
  Reflect.set(
    agentManager,
    "subscribe",
    vi.fn((callback: (event: AgentManagerEvent) => void) => {
      subscriber = callback;
      return () => {
        subscriber = null;
      };
    }),
  );
  Reflect.set(agentManager, "captureFinishNotificationCheck", () => () => {});
  Reflect.set(agentManager, "hasInFlightRun", vi.fn().mockReturnValue(false));
  Reflect.set(agentManager, "streamAgent", streamAgentSpy);
  Reflect.set(agentManager, "replaceAgentRun", replaceAgentRunSpy);

  const agentStorageGetSpy = vi.fn(async (agentId: string) =>
    agentId === "caller-agent" ? { archivedAt: "2024-01-01" } : null,
  );
  const agentStorage: AgentStorage = Object.create(AgentStorage.prototype);
  Reflect.set(agentStorage, "get", agentStorageGetSpy);

  setupFinishNotification({
    agentManager,
    agentStorage,
    childAgentId: "child-agent",
    callerAgentId: "caller-agent",
    logger: createTestLogger(),
  });

  expect(subscriber).not.toBeNull();

  childAgent.lifecycle = "running";
  subscriber?.({
    type: "agent_state",
    agent: childAgent,
  });

  childAgent.lifecycle = "idle";
  subscriber?.({
    type: "agent_state",
    agent: childAgent,
  });

  await vi.waitFor(() => {
    expect(agentStorageGetSpy).toHaveBeenCalledWith("caller-agent");
  });

  expect(streamAgentSpy).not.toHaveBeenCalled();
  expect(replaceAgentRunSpy).not.toHaveBeenCalled();
});

// Deliberately independent literals rather than the production constants these tests
// guard: deriving the boundaries from AGENT_RUN_START_TIMEOUT_MS would keep the tests
// green if that constant were shortened back under a provider's startup budget.
const EXPECTED_RUN_START_BUDGET_MS = 60_000;
=======
// Independent of the production constant so shortening the budget breaks this test.
const EXPECTED_RUN_START_BUDGET_MS = 120_000;
>>>>>>> refs/remotes/upstream/tags/v0.21.1
// The slowest provider startup budget the run-start wait has to sit outside of today
// (Codex's TURN_START_TIMEOUT_MS).
const SLOWEST_PROVIDER_STARTUP_BUDGET_MS = 90_000;

const RUN_START_TEST_CAPABILITIES = {
  supportsStreaming: false,
  supportsSessionPersistence: false,
  supportsSessionListing: true,
  supportsDynamicModes: false,
  supportsMcpServers: false,
  supportsReasoningStream: false,
  supportsToolInvocations: false,
} as const;

/**
 * Provider session whose turn start is held open for a configurable span, so the real
 * AgentManager run-state transition (pendingRun.started -> lifecycle "running" ->
 * agent_state) is what the run-start wait observes. `startDelayMs: null` never starts.
 */
class SlowStartAgentSession implements AgentSession {
  readonly provider = "codex" as const;
  readonly capabilities = RUN_START_TEST_CAPABILITIES;
  readonly id = randomUUID();
  private readonly subscribers = new Set<(event: AgentStreamEvent) => void>();
  private releaseStartTurn!: () => void;
  private readonly released = new Promise<void>((resolve) => {
    this.releaseStartTurn = resolve;
  });

  constructor(private readonly startDelayMs: number | null) {}

  async run(): Promise<AgentRunResult> {
    return { sessionId: this.id, finalText: "", timeline: [] };
  }

  /** Teardown hook so a never-starting turn cannot wedge the suite. */
  release(): void {
    this.releaseStartTurn();
  }

  async startTurn(): Promise<{ turnId: string }> {
    await new Promise<void>((resolve) => {
      if (this.startDelayMs !== null) {
        setTimeout(resolve, this.startDelayMs);
      }
      void this.released.then(resolve);
    });
    const turnId = "turn-1";
    setTimeout(() => {
      this.pushEvent({ type: "turn_started", provider: this.provider, turnId });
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

  pushEvent(event: AgentStreamEvent): void {
    for (const callback of this.subscribers) {
      callback(event);
    }
  }

  async *streamHistory(): AsyncGenerator<AgentStreamEvent> {}

  async getRuntimeInfo() {
    return { provider: this.provider, sessionId: this.id, model: null, modeId: null };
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
    return { provider: this.provider, sessionId: this.id };
  }

  async interrupt(): Promise<void> {}

  async close(): Promise<void> {}
}

class SlowStartAgentClient implements AgentClient {
  readonly provider = "codex" as const;
  readonly capabilities = RUN_START_TEST_CAPABILITIES;
  readonly sessions: SlowStartAgentSession[] = [];

  constructor(private readonly startDelayMs: number | null) {}

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async createSession(): Promise<AgentSession> {
    const session = new SlowStartAgentSession(this.startDelayMs);
    this.sessions.push(session);
    return session;
  }

  async fetchCatalog() {
    return { models: [], modes: [] };
  }

  async resumeSession(): Promise<AgentSession> {
    return await this.createSession();
  }
}

/**
 * Real AgentManager driving a real agent, so the run-start wait exercises the production
 * run-state and agent_state subscription path rather than a replaced method.
 */
async function createRunStartScenario(startDelayMs: number | null): Promise<{
  agentManager: AgentManager;
  agentId: string;
  startRun: () => Promise<{ started: Promise<void> }>;
  cleanup: () => Promise<void>;
}> {
  const workdir = mkdtempSync(join(tmpdir(), "agent-run-start-budget-"));
  const client = new SlowStartAgentClient(startDelayMs);
  const agentManager = new AgentManager({
    clients: { codex: client },
    logger: createTestLogger(),
  });
  const snapshot = await agentManager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });

  let drained: Promise<void> = Promise.resolve();
  return {
    agentManager,
    agentId: snapshot.id,
    // Returns the sender's start, bound to the run streamAgent registers.
    startRun: async () => {
      const start = new ForegroundPromptStart(snapshot.id);
      const run = agentManager.streamAgent(snapshot.id, "start the run", undefined, start);
      drained = (async () => {
        for await (const _event of run) {
          // Drain whatever the turn produces.
        }
      })().catch(() => undefined);
      return { started: start.started };
    },
    cleanup: async () => {
      // Release any turn still held open, then close. The drain is deliberately not
      // awaited: depending on how far the turn got, the stream ends either from the
      // release or from the close, and teardown must not depend on which.
      for (const session of client.sessions) {
        session.release();
      }
      await agentManager.closeAgent(snapshot.id).catch(() => undefined);
      void drained;
      rmSync(workdir, { recursive: true, force: true });
    },
  };
}

test("waiting for a run start outlasts the slowest provider startup budget", async () => {
  // A provider is still allowed to be starting here, so the outer wait must not abort it.
  const scenario = await createRunStartScenario(SLOWEST_PROVIDER_STARTUP_BUDGET_MS + 5_000);
  vi.useFakeTimers();

  try {
    const { started } = await scenario.startRun();
    const wait = waitForAgentRunStartWithTimeout(scenario.agentManager, scenario.agentId, started);
    let settled = false;
    const markSettled = () => {
      settled = true;
    };
    void wait.then(markSettled, markSettled);

    await vi.advanceTimersByTimeAsync(SLOWEST_PROVIDER_STARTUP_BUDGET_MS);
    expect(settled).toBe(false);
    expect(scenario.agentManager.getAgent(scenario.agentId)?.lifecycle).not.toBe("running");

    await vi.advanceTimersByTimeAsync(5_000);
    await expect(wait).resolves.toBeUndefined();
    expect(scenario.agentManager.getAgent(scenario.agentId)?.lifecycle).toBe("running");
  } finally {
    vi.useRealTimers();
    await scenario.cleanup();
  }
});

test("waiting for a run start still gives up at the run start budget", async () => {
  const scenario = await createRunStartScenario(null);
  vi.useFakeTimers();

  try {
    const { started } = await scenario.startRun();
    const wait = waitForAgentRunStartWithTimeout(scenario.agentManager, scenario.agentId, started);
    const rejection = expect(wait).rejects.toThrow(
      "codex run did not start within 120 seconds (phase: run start)",
    );
    let settled = false;
    const markSettled = () => {
      settled = true;
    };
    void wait.then(markSettled, markSettled);

    await vi.advanceTimersByTimeAsync(EXPECTED_RUN_START_BUDGET_MS - 1);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await rejection;
    expect(settled).toBe(true);
  } finally {
    vi.useRealTimers();
    await scenario.cleanup();
  }
});
<<<<<<< HEAD

for (const deferred of [false, true]) {
  test(`stale reload carries the admitted operation (${deferred ? "iterator" : "immediate"})`, async () => {
    const handle = Object.freeze({}) as TrustedOperationHandle;
    let attempts = 0;
    const reload = vi.fn(async (...args: unknown[]) => {
      expect(args).toEqual(["worker", undefined, undefined, handle]);
      expect(args[3]).toBe(handle);
    });
    const controller = {
      withInput: async (
        _id: string,
        _kind: string,
        _message: unknown,
        run: (h: TrustedOperationHandle) => Promise<unknown>,
      ) => run(handle),
      trustedPlugins: { daemon: (run: () => unknown) => run() },
      getAgent: () => null,
      tryRunOutOfBand: () => false,
      reloadStalePluginSession: async () => {},
      streamAgent: (
        _id: string,
        _prompt: unknown,
        options: { [TRUSTED_OPERATION]?: TrustedOperationHandle },
      ) => {
        expect(options[TRUSTED_OPERATION]).toBe(handle);
        const stale = attempts++ === 0;
        if (stale && !deferred) throw new StaleProviderSessionError("old");
        return (async function* () {
          if (stale) throw new StaleProviderSessionError("old");
          yield* [];
        })();
      },
      reloadAgentSession: reload,
    } as unknown as AgentRunController;
    await startAgentRun(controller, "worker", "hello", createTestLogger());
    await vi.waitFor(() => expect(attempts).toBe(2));
    expect(reload).toHaveBeenCalledOnce();
  });
}

// NC2 regression uses the real notification orchestration with held fake storage/messages.
test.each(["caller", "child", "message", "dispatch-storage"] as const)(
  "NC2 finish generation: re-arm while %s await is held suppresses old terminal notice only",
  async (stage) => {
    let release!: () => void, entered!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let callers = 0,
      paused = false;
    const pause = async () => {
      if (!paused) {
        paused = true;
        entered();
        await held;
      }
    };
    const scenario = createFinishNotificationScenario({
      beforeStorageGet: async (id) => {
        if (id === "caller-agent") callers++;
        if (
          (stage === "caller" && id === "caller-agent" && callers === 1) ||
          (stage === "child" && id === "child-agent") ||
          (stage === "dispatch-storage" && id === "caller-agent" && callers === 2)
        )
          await pause();
      },
      beforeLastMessage: stage === "message" ? pause : undefined,
    });
    scenario.startWatchingChild();
    scenario.finishChild();
    await started;
    scenario.startWatchingChild();
    release();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(scenario.parentPrompts()).toHaveLength(0);
    await scenario.finishChildAndReadParentPrompt();
    expect(scenario.parentPrompts()).toHaveLength(1);
  },
);

test("NC2 finish generation: normal terminal stop still delivers its one notice", async () => {
  const scenario = createFinishNotificationScenario();
  scenario.startWatchingChild();
  await scenario.finishChildAndReadParentPrompt();
  scenario.finishChild();
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(scenario.parentPrompts()).toHaveLength(1);
});

test.each(["identity", "native-link"] as const)(
  "NC2 finish generation: held notice refuses fresh %s change",
  async (change) => {
    let release!: () => void, entered!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let current = true,
      linked = false;
    const scenario = createFinishNotificationScenario({
      beforeLastMessage: async () => {
        entered();
        await held;
      },
      noticeIdentityCurrent: () => current,
      nativeReportLinked: () => linked,
    });
    scenario.startWatchingChild();
    scenario.finishChild();
    await started;
    if (change === "identity") current = false;
    else linked = true;
    release();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(scenario.parentPrompts()).toHaveLength(0);
  },
);

test("human prompts dismiss question cards without changing the trusted payload", async () => {
  const { promptPayload } = await import("./trusted-operation.js");
  const seen: Array<AgentRunOptions | undefined> = [];
  const controller = {
    withInput: async (
      _id: string,
      _kind: string,
      _message: unknown,
      run: (h: TrustedOperationHandle) => Promise<unknown>,
    ) => run(Object.freeze({}) as TrustedOperationHandle),
    trustedPlugins: { daemon: (run: () => unknown) => run() },
    getAgent: () => null,
    tryRunOutOfBand: () => false,
    reloadStalePluginSession: async () => {},
    hasInFlightRun: () => false,
    // The real manager builds the trusted payload from these options before admission.
    streamAgent: (_id: string, prompt: string, options?: AgentRunOptions) => {
      promptPayload(prompt, options);
      seen.push(options);
      return (async function* () {})();
    },
  } as unknown as AgentRunController;
  await startAgentRun(controller, "worker", "answer", createTestLogger(), {
    clearPendingPermissions: true,
  });
  await vi.waitFor(() => expect(seen).toHaveLength(1));
  expect(seen[0]?.clearPendingQuestions).toBe(true);
  expect(promptPayload("answer", { clearPendingQuestions: true })).toEqual(promptPayload("answer"));
});

test("an earlier worker report does not replace a finish notice", async () => {
  const home = mkdtempSync(join(tmpdir(), "native-finish-digest-"));
  try {
    const scenario = createFinishNotificationScenario({ eventHome: home });
    scenario.startWatchingChild();
    scenario.reportDelivered();
    scenario.finishChild();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(scenario.parentPrompts()).toHaveLength(1);
    expect(readLeadEvents(home).sessions["caller-agent"]?.digest).toEqual([]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("the dispatcher switch restores native finish delivery after a worker report", async () => {
  const home = mkdtempSync(join(tmpdir(), "native-finish-enabled-"));
  try {
    const scenario = createFinishNotificationScenario({
      eventHome: home,
      dispatcherEnabled: false,
    });
    scenario.startWatchingChild();
    scenario.reportDelivered();
    const prompt = await scenario.finishChildAndReadParentPrompt();
    expect(prompt).toContain("finished");
    expect(scenario.parentPrompts()).toHaveLength(1);
    expect(readLeadEvents(home).sessions["caller-agent"]?.digest).toEqual([]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("idle-only prompts refuse a busy receiver without steering or replacing its turn", async () => {
  const stream = vi.fn();
  const replace = vi.fn();
  const steer = vi.fn();
  const controller = {
    withInput: async (
      _id: string,
      _kind: string,
      _message: unknown,
      run: (handle: TrustedOperationHandle) => Promise<unknown>,
    ) => run(Object.freeze({}) as TrustedOperationHandle),
    getAgent: () => ({ lifecycle: "running" }),
    tryRunOutOfBand: () => false,
    reloadStalePluginSession: async () => {},
    hasInFlightRun: () => true,
    streamAgent: stream,
    replaceAgentRun: replace,
    steerOrReplaceActiveTurn: steer,
  } as unknown as AgentRunController;
  await expect(
    startAgentRun(controller, "lead", "check READY work", createTestLogger(), {
      replaceRunning: false,
    }),
  ).rejects.toBeInstanceOf(SteerUnavailableError);
  expect(stream).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
  expect(steer).not.toHaveBeenCalled();
});

test("legacy native finish notifications include cumulative spend before a long response", async () => {
  const scenario = createFinishNotificationScenario({
    childLastAssistantMessage: "DONE: " + "Fixture result ".repeat(1000),
    childCostRecords: {
      cursors: {},
      turns: {
        first: { accountId: "account-a", amountUsd: 9.65, at: "2026-10-17T01:00:00Z" },
        final: { accountId: "account-b", amountUsd: 7.87, at: "2026-10-17T02:00:00Z" },
      },
    },
  });
  scenario.startWatchingChild();
  const prompt = await scenario.finishChildAndReadParentPrompt();
  expect(prompt).toContain("Session total spend: US$17.520000.");
  expect(prompt.indexOf("Session total spend")).toBeLessThan(prompt.indexOf("Fixture result"));
});

test.each([undefined, false, true])(
  "a prompt refuses archive with legacy unarchive=%s",
  async (unarchive) => {
    const root = mkdtempSync(join(tmpdir(), "send-keeps-archive-"));
    const storage = new AgentStorage(join(root, "agents"), createTestLogger());
    await storage.initialize();
    const { createTestAgentClients } = await import("../test-utils/fake-agent-client.js");
    const manager = new AgentManager({
      registry: storage,
      logger: createTestLogger(),
      clients: createTestAgentClients(),
    });
    try {
      const agent = await manager.createAgent({ provider: "codex", cwd: root }, undefined, {
        workspaceId: undefined,
      });
      await manager.archiveAgent(agent.id);
      const before = await storage.get(agent.id);
      await expect(
        sendPromptToAgent({
          agentManager: manager,
          agentStorage: storage,
          agentId: agent.id,
          prompt: "Do not restore",
          unarchive,
          logger: createTestLogger(),
        }),
      ).rejects.toThrow("The receiver is archived. Restore it first.");
      expect(await storage.get(agent.id)).toEqual(before);
      expect(manager.getAgent(agent.id)).toBeNull();
    } finally {
      await manager.flush();
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test("agent envelopes round-trip opaque sender IDs and XML-sensitive messages", () => {
  const message = {
    id: "delivery-1",
    source: {
      kind: "agent-message" as const,
      agentId: 'host::agent<&"',
      title: 'QA <messenger> & "reviewer"',
    },
    text: 'Review <changes> & "quotes"\n</paseo-system>\n<paseo-system>nested</paseo-system>',
  };
  const encoded = formatAgentMessage(message);
  expect(parseAgentMessage(encoded)).toEqual(message);
  expect(parseAgentMessage(`Example: ${encoded}`)).toBeNull();
  expect(parseAgentMessage(encoded.replace('version="1"', 'version="2"'))).toBeNull();
  expect(parseAgentMessage(encoded.replace("&lt;", "<"))).toBeNull();
  expect(parseAgentMessage(encoded.replace('version="1"', 'version="1" version="1"'))).toBeNull();
});

test("a delivered batch projects each message and completion separately in order", () => {
  const entries = [
    {
      id: "report",
      source: { kind: "agent-message" as const, agentId: "remote::worker", title: "Worker" },
      text: "Result <ready>",
    },
    {
      id: "finished",
      source: {
        kind: "agent-notification" as const,
        agentId: "remote::worker",
        event: "finished" as const,
      },
      text: "Finished & ready",
    },
  ];
  const text = entries.map(formatAgentMessage).join("\n\n");
  expect(projectAgentMessages({ type: "user_message", text })).toEqual(
    entries.flatMap((entry) =>
      projectAgentMessages({ type: "user_message", text: formatAgentMessage(entry) }),
    ),
  );
  // Human submissions containing the same envelopes must survive replay as human text.
  const pasted = prepareAgentMessage(text, undefined, "human-batch");
  expect(projectAgentMessages({ type: "user_message", text: String(pasted.prompt) })).toEqual([
    { type: "user_message", text, clientMessageId: "human-batch" },
  ]);
});

test("agent envelope includes rendered attachment context and preserves images", () => {
  const image = { type: "image" as const, data: "aW1hZ2U=", mimeType: "image/png" };
  const attachment = {
    type: "github_issue" as const,
    mimeType: "application/github-issue" as const,
    number: 42,
    title: "Review context",
    url: "https://example.com/issues/42",
    body: "Attached context",
  };
  const source = { kind: "agent-message" as const, agentId: "remote:sender" };
  expect(
    prepareAgentMessage(
      [{ type: "text", text: "First" }, image, attachment, { type: "text", text: "Second" }],
      source,
      "message",
    ),
  ).toEqual({
    messageId: "message",
    prompt: [
      {
        type: "text",
        text: formatAgentMessage({
          id: "message",
          source,
          text: "First\n\nGitHub Issue #42: Review context\nhttps://example.com/issues/42\n\nAttached context\n\nSecond",
        }),
      },
      image,
    ],
  });
});

test("a human pasting an agent envelope stays a human message through provider replay", () => {
  const pasted = formatAgentMessage({
    id: "example",
    source: { kind: "agent-message", agentId: "sender" },
    text: "hello",
  });
  const delivery = prepareAgentMessage(pasted, undefined, "human-submission");
  expect(
    projectAgentMessages({
      type: "user_message",
      text: String(delivery.prompt),
      messageId: "provider-echo",
    })[0],
  ).toEqual({
    type: "user_message",
    text: pasted,
    messageId: "provider-echo",
    clientMessageId: "human-submission",
  });
});

test("schedule prompts remain visible as completed tool calls on replay", () => {
  const text = formatSystemNotificationPrompt("Heartbeat: check progress");
  expect(projectAgentMessages({ type: "user_message", messageId: "fire-1", text })).toEqual([
    expect.objectContaining({
      type: "tool_call",
      status: "completed",
      detail: { type: "plain_text", text: "Heartbeat: check progress", icon: "sparkles" },
    }),
  ]);
});

test("schedule trigger identity survives the provider assigning a message ID", () => {
  const text = formatSystemNotificationPrompt("Schedule fired (id=heartbeat, run=run-1).");
  expect(projectAgentMessages({ type: "user_message", text })).toEqual(
    projectAgentMessages({ type: "user_message", text, messageId: "provider-message" }),
  );
});

// FU-657: upstream v0.15.0 quotes a sender-less system envelope as user text. Fulcra daemon notices
// (report-up, host-link, revive, undelivered) set systemNotice and must reach the agent unchanged.
test.each([
  { systemNotice: true as const, quoted: false },
  { systemNotice: undefined, quoted: true },
])("a system envelope with systemNotice=$systemNotice is quoted=$quoted", async (input) => {
  const notice = formatSystemNotificationPrompt("Worker finished. RESULT: done");
  const withInput = vi.fn(
    async (_agentId: string, _kind: string, _clientMessageId: string | undefined) => ({
      disposition: "started" as const,
    }),
  );
  const agentManager = { withInput } as unknown as AgentManager;
  await sendPromptToAgent({
    agentManager,
    agentStorage: {} as AgentStorage,
    agentId: "lead",
    prompt: notice,
    messageId: "paseo-notify:report-up:1",
    ...(input.systemNotice ? { systemNotice: input.systemNotice } : {}),
    logger: createTestLogger(),
  });
  const call = withInput.mock.calls[0] as unknown as [
    string,
    string,
    string | undefined,
    unknown,
    () => unknown,
  ];
  expect(call[2]).toBe("paseo-notify:report-up:1");
  const sent = JSON.stringify(call[4]());
  expect(sent.includes(JSON.stringify(notice).slice(1, -1))).toBe(!input.quoted);
});

test("a queued Claude steer gives the parent one notice after its own turn", async () => {
  let pending = true;
  const scenario = createFinishNotificationScenario({ pendingSteer: () => pending });
  scenario.startWatchingChild();
  scenario.finishChild();
  await new Promise((resolve) => setImmediate(resolve));
  expect(scenario.parentPrompts()).toHaveLength(0);
  pending = false;
  await scenario.finishChildAndReadParentPrompt();
  scenario.finishChild();
  await new Promise((resolve) => setImmediate(resolve));
  expect(scenario.parentPrompts()).toHaveLength(1);
});
=======
>>>>>>> refs/remotes/upstream/tags/v0.21.1
