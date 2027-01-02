import type { AgentSnapshotPayload } from "@getpaseo/protocol/messages";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import type { AgentPromptSource } from "../agent-messages/index.js";
import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import { openSubscriptionObservation } from "./internal/observation-stream.js";
import {
  createHostObservationResolver,
  type ToolHosts,
  HostObservationError,
} from "../host-operations/index.js";
import {
  createAgentSubscriptions,
  createMemoryAgentSubscriptionStore,
  type AgentSubscriptions,
  type LocalTargetInfo,
  type SubscriptionMessages,
  type SubscriptionObservationSession,
} from "./index.js";
import type { SubscriptionObservationEvent } from "./internal/observation-buffer.js";
import type { ReportTracker } from "./internal/report-tracker.js";
import type { AgentSubscription } from "./store.js";

const clock = vi.hoisted(() => ({
  pause: undefined as ((ms: number, signal: AbortSignal) => Promise<void>) | undefined,
}));
vi.mock("node:timers/promises", async (importOriginal) => {
  const timers = await importOriginal<typeof import("node:timers/promises")>();
  return {
    ...timers,
    setTimeout(ms: number, value: undefined, options?: { signal?: AbortSignal }) {
      if (clock.pause && options?.signal) return clock.pause(ms, options.signal);
      return timers.setTimeout(ms, value, options);
    },
  };
});

function makeSnapshot(
  id: string,
  overrides: Partial<AgentSnapshotPayload> = {},
): AgentSnapshotPayload {
  return {
    id,
    provider: "codex",
    cwd: "/tmp/work",
    status: "idle",
    createdAt: "2026-12-14T10:00:00.000Z",
    updatedAt: "2026-12-14T10:00:00.000Z",
    title: id,
    labels: {},
    metadata: {},
    availableModes: [],
    currentModeId: null,
    pendingPermissions: [],
    capabilities: {
      supportsStreaming: true,
      supportsSessionPersistence: true,
      supportsDynamicModes: false,
      supportsMcpServers: true,
      supportsReasoningStream: false,
      supportsToolInvocations: true,
    },
    ...overrides,
  } as AgentSnapshotPayload;
}

function makeChildSnapshot(
  id: string,
  parentId: string,
  overrides: Partial<AgentSnapshotPayload> = {},
): AgentSnapshotPayload {
  return makeSnapshot(id, {
    ...overrides,
    labels: { "paseo.parent-agent-id": parentId, ...overrides.labels },
  });
}

/** `lastMessage` is the reply a read of that turn returns. */
type FakeObservationEvent = SubscriptionObservationEvent & { lastMessage?: string };

class FakeObservationStream implements SubscriptionObservationSession {
  private readonly queue: SubscriptionObservationEvent[] = [];
  private waiter: ((value: SubscriptionObservationEvent) => void) | null = null;
  private rejectWaiter: ((error: unknown) => void) | null = null;
  private failure: unknown;
  private readonly replies = new Map<string | undefined, string>();
  closed = false;

  constructor(private readonly reportTracker?: Pick<ReportTracker, "onActivity">) {}

  async readTurnReply(turnId?: string): Promise<string | null> {
    return this.replies.get(turnId) ?? null;
  }

  push(event: FakeObservationEvent): void {
    if (event.kind === "outcome") {
      if (event.lastMessage) this.replies.set(event.turnId, event.lastMessage);
      this.reportTracker?.onActivity({ type: "turn_ended", turnId: event.turnId });
    }
    if (this.waiter) {
      const resolve = this.waiter;
      this.waiter = null;
      this.rejectWaiter = null;
      resolve(event);
      return;
    }
    this.queue.push(event);
  }

  /** Resolves once the watch has handled every pushed event and waits for another. */
  async handled(): Promise<void> {
    await vi.waitFor(() => expect(this.waiter).not.toBeNull());
  }

  fail(error: unknown): void {
    if (this.rejectWaiter) {
      const reject = this.rejectWaiter;
      this.waiter = null;
      this.rejectWaiter = null;
      reject(error);
      return;
    }
    this.failure = error;
  }

  async next(): Promise<SubscriptionObservationEvent> {
    if (this.queue.length > 0) return this.queue.shift()!;
    if (this.failure !== undefined) {
      const err = this.failure;
      this.failure = undefined;
      throw err;
    }
    return new Promise<SubscriptionObservationEvent>((resolve, reject) => {
      this.waiter = resolve;
      this.rejectWaiter = reject;
    });
  }

  async close(): Promise<void> {
    this.closed = true;
    this.fail(new DOMException("Closed", "AbortError"));
  }
}

interface DeliveredNotice {
  recipientId: string;
  messageId?: string;
  text: string;
  source?: AgentPromptSource;
}

function createHarness(options?: {
  forwardNotice?: Parameters<typeof createAgentSubscriptions>[0]["forwardNotice"];
  serverId?: string;
  retryDelayMs?: number;
  openRemote?: Parameters<typeof createAgentSubscriptions>[0]["open"];
  openHook?: (record: AgentSubscription, attempt: number) => FakeObservationStream | Error;
  beforeEnqueue?: () => void;
}) {
  const store = createMemoryAgentSubscriptionStore();
  const logger = createTestLogger();
  const serverId = options?.serverId ?? "srv_local";

  const delivered: DeliveredNotice[] = [];
  const activeCallers = new Set<string>(["parent", "grandparent", "peer", "a", "b", "c", "child"]);
  const localRootWork = new Map<string, boolean>();
  const notificationOnlyTurnSources = new Map<string, Set<string>>();
  const localInfos = new Map<string, LocalTargetInfo>();
  const streams = new Map<string, FakeObservationStream>();
  const openAttempts = new Map<string, number>();

  const enqueuedListeners = new Set<
    (msg: { recipientId: string; id: string; source: AgentPromptSource | null }) => void
  >();
  const changeListeners = new Set<(recipientId: string) => void>();
  const localActivityListeners = new Set<(agentId: string) => void>();

  const messages: SubscriptionMessages = {
    async enqueue(message) {
      options?.beforeEnqueue?.();
      const id = message.messageId ?? `msg-${delivered.length + 1}`;
      delivered.push({
        recipientId: message.recipientId,
        messageId: id,
        text: message.text,
        source: message.source,
      });
      for (const listener of enqueuedListeners) {
        listener({ recipientId: message.recipientId, id, source: message.source ?? null });
      }
      return {
        status: "queued",
        messageId: id,
        activeTurnBehavior: message.activeTurnBehavior ?? "steer",
        guidance: "Queued",
        dispatched: Promise.resolve("turn_started" as const),
      };
    },
    hasPending() {
      return false;
    },
    onEnqueued(listener) {
      enqueuedListeners.add(listener);
      return () => enqueuedListeners.delete(listener);
    },
    onChange(listener) {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },
  };

  function makeSubscriptions(existingStore = store): AgentSubscriptions {
    return createAgentSubscriptions({
      store: existingStore,
      forwardNotice: options?.forwardNotice,
      serverId,
      logger,
      retryDelayMs: options?.retryDelayMs ?? 10,
      maxRetryDelayMs: 50,
      messages: () => messages,
      callerIsActive: async (agentId) => activeCallers.has(agentId),
<<<<<<< HEAD
      async open(record, signal, tracker) {
        if (options?.openRemote) return options.openRemote(record, signal, tracker);
=======
      async open(record, _signal, reportTracker) {
>>>>>>> refs/remotes/upstream/tags/v0.23.3
        const key = `${record.subscriberAgentId}->${record.targetAgentId}@${record.targetServerId ?? ""}`;
        const attempt = (openAttempts.get(key) ?? 0) + 1;
        openAttempts.set(key, attempt);
        if (options?.openHook) {
          const custom = options.openHook(record, attempt);
          if (custom instanceof Error) throw custom;
          streams.set(key, custom);
          return custom;
        }
        const stream = new FakeObservationStream(reportTracker);
        streams.set(key, stream);
        return stream;
      },
      hasLocalRootWork(agentId) {
        return localRootWork.get(agentId) ?? false;
      },
      wasTurnTriggeredOnlyByNotificationFrom(targetAgentId, turnId, subscriberAgentId) {
        if (!turnId) return false;
        return (
          notificationOnlyTurnSources.get(`${targetAgentId}:${turnId}`)?.has(subscriberAgentId) ??
          false
        );
      },
      async getLocalTargetInfo(agentId) {
        return (
          localInfos.get(agentId) ?? {
            title: agentId,
            status: localRootWork.get(agentId) ? "running" : "idle",
            waitingOn: 0,
            archived: false,
            lastSettledTurnId: null,
          }
        );
      },
      subscribeLocalActivity(listener) {
        localActivityListeners.add(listener);
        return () => localActivityListeners.delete(listener);
      },
    });
  }

  function setRootWork(agentId: string, active: boolean) {
    localRootWork.set(agentId, active);
    for (const listener of localActivityListeners) listener(agentId);
  }

  function streamFor(
    subscriber: string,
    target: string,
    targetServerId = "",
  ): FakeObservationStream {
    const key = `${subscriber}->${target}@${targetServerId}`;
    const stream = streams.get(key);
    if (!stream) throw new Error(`No open stream for ${key}`);
    return stream;
  }

  return {
    store,
    delivered,
    activeCallers,
    localRootWork,
    notificationOnlyTurnSources,
    localInfos,
    streams,
    openAttempts,
    enqueuedListeners,
    setRootWork,
    streamFor,
    makeSubscriptions,
  };
}

describe("AgentSubscriptions durable lifecycle", () => {
  const activeInstances: AgentSubscriptions[] = [];

  afterEach(async () => {
    clock.pause = undefined;
    for (const sub of activeInstances.splice(0)) {
      await sub.close();
    }
  });

  test("rollout notices suppress progress and forward a DONE turn once", async () => {
    const subscriberAgentId = "11111111-1111-4111-8111-111111111111@old";
    const forwardNotice = vi.fn().mockResolvedValue(undefined);
    const h = createHarness({ forwardNotice });
    h.activeCallers.add(subscriberAgentId);
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();
    await subs.subscribe({
      subscriberAgentId,
      targetAgentId: "child",
      initiallyActive: true,
      awaitingInitialRun: true,
    });
    await vi.waitFor(() => h.streamFor(subscriberAgentId, "child"));
    const stream = h.streamFor(subscriberAgentId, "child");
    for (const [turnId, lastMessage] of [
      ["progress", "Still working"],
      ["final", "DONE all checks passed"],
    ] as const) {
      stream.push({
        kind: "activity",
        snapshot: makeSnapshot("child", { status: "running" }),
        turnId,
      });
      stream.push({
        kind: "outcome",
        status: "idle",
        final: makeSnapshot("child"),
        lastMessage,
        error: null,
        turnId,
      });
    }
    await vi.waitFor(() => expect(forwardNotice).toHaveBeenCalledTimes(1));
    expect(forwardNotice).toHaveBeenCalledWith(
      expect.objectContaining({
        subscriberAgentId,
        event: "finished",
        text: expect.stringContaining("DONE"),
      }),
    );
    expect(h.delivered).toHaveLength(0);
  });

  test("durable subscription survives Turn 1 and notifies again on Turn 2, while idle targets do not inflate waitingOn", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "starting" },
    });
    expect(subs.awaitedCount("parent")).toBe(1);

    await vi.waitFor(() => h.streamFor("parent", "child"));
    const stream = h.streamFor("parent", "child");

    // Turn 1 starts and completes with waitingOn === 0.
    stream.push({
      kind: "activity",
      snapshot: makeChildSnapshot("child", "parent", { status: "running" }),
    });
    h.setRootWork("child", false);
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Turn 1 complete",
      error: null,
      turnId: "t1",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("Turn 1 complete");
    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(true);
    // Idle subscribed target must NOT inflate waitingOn!
    expect(subs.awaitedCount("parent")).toBe(0);

    // Later, Turn 2 runs on the same child -> waitingOn flips 0 -> 1 -> 0 and parent is notified again.
    h.setRootWork("child", true);
    stream.push({
      kind: "activity",
      snapshot: makeChildSnapshot("child", "parent", { status: "running" }),
    });
    expect(subs.awaitedCount("parent")).toBe(1);

    h.setRootWork("child", false);
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Turn 2 complete",
      error: null,
      turnId: "t2",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(2));
    expect(h.delivered[1]?.text).toContain("Turn 2 complete");
    expect(subs.awaitedCount("parent")).toBe(0);
  });

  test("child with active PR watch stays waiting after Turn 1, does not notify parent prematurely, and notifies once PR watch clears", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "starting" },
    });
    await vi.waitFor(() => h.streamFor("parent", "child"));
    const stream = h.streamFor("parent", "child");

    // Turn 1 ends, but PR watch keeps localRootWork("child") === true (waitingOn = 1).
    stream.push({
      kind: "activity",
      snapshot: makeChildSnapshot("child", "parent", { status: "running" }),
    });
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle", waitingOn: 1 }),
      lastMessage: "Opened PR #42 and subscribed to checks.",
      error: null,
      turnId: "t1",
    });

    // Parent must NOT be notified and waitingOn stays 1.
    await stream.handled();
    expect(h.delivered).toHaveLength(0);
    expect(subs.awaitedCount("parent")).toBe(1);
    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(true);

    // PR check passes, child wakes for Turn 2, merges PR, unsubscribes PR watch -> localRootWork = false.
    stream.push({
      kind: "activity",
      snapshot: makeChildSnapshot("child", "parent", { status: "running" }),
    });
    h.setRootWork("child", false);
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle", waitingOn: 0 }),
      lastMessage: "PR #42 merged.",
      error: null,
      turnId: "t2",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("PR #42 merged.");
    expect(subs.awaitedCount("parent")).toBe(0);
    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(true);
  });

  test("external wait clearing while child has no active turn (waiting -> idle) wakes parent", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "active" },
    });
    await vi.waitFor(() => h.streamFor("parent", "child"));
    const stream = h.streamFor("parent", "child");

    stream.push({
      kind: "activity",
      snapshot: makeChildSnapshot("child", "parent", { status: "running" }),
    });
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle", waitingOn: 1 }),
      lastMessage: "Waiting on PR watch",
      error: null,
      turnId: "t1",
    });
    await stream.handled();
    expect(h.delivered).toHaveLength(0);

    // Human stops PR watch in UI without starting another turn.
    h.setRootWork("child", false);
    stream.push({
      kind: "state_change",
      snapshot: makeChildSnapshot("child", "parent", { status: "idle", waitingOn: 0 }),
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("Waiting on PR watch");
    expect(subs.awaitedCount("parent")).toBe(0);
  });

  test("human detach eagerly removes boundToParent subscriptions while preserving explicit peer subscriptions", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "active" },
    });
    await subs.subscribe({
      subscriberAgentId: "peer",
      targetAgentId: "child",
      boundToParent: false,
      initialState: { kind: "active" },
    });
    expect(subs.awaitedCount("parent")).toBe(1);
    expect(subs.awaitedCount("peer")).toBe(1);

    await subs.onAgentDetached("child");

    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(false);
    expect(subs.awaitedCount("parent")).toBe(0);
    // Explicit peer subscription survives detach!
    expect(subs.isSubscribed({ subscriberAgentId: "peer", targetAgentId: "child" })).toBe(true);
    expect(subs.awaitedCount("peer")).toBe(1);
  });

  test("waitingOn prevents mutual-subscription deadlocks (A <-> B) and tracks 3-level trees cleanly", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    // Mutual subscription A <-> B
    await subs.subscribe({
      subscriberAgentId: "a",
      targetAgentId: "b",
      initialState: { kind: "created" },
    });
    await subs.subscribe({
      subscriberAgentId: "b",
      targetAgentId: "a",
      initialState: { kind: "created" },
    });
    expect(subs.awaitedCount("a")).toBe(0);
    expect(subs.awaitedCount("b")).toBe(0);

    // When A runs, B awaits A (1), while A does NOT await B (0, because B only reaches A).
    h.setRootWork("a", true);
    expect(subs.awaitedCount("b")).toBe(1);
    expect(subs.awaitedCount("a")).toBe(0);

    h.setRootWork("a", false);
    expect(subs.awaitedCount("b")).toBe(0);
    expect(subs.awaitedCount("a")).toBe(0);

    // 3-level tree: grandparent -> parent -> child
    await subs.subscribe({
      subscriberAgentId: "grandparent",
      targetAgentId: "parent",
      initialState: { kind: "created" },
    });
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      initialState: { kind: "created" },
    });
    h.setRootWork("child", true);
    expect(subs.awaitedCount("parent")).toBe(1);
    expect(subs.awaitedCount("grandparent")).toBe(1);
    expect(subs.listAwaitedAgentIds().sort()).toEqual(["grandparent", "parent"]);

    h.setRootWork("child", false);
    expect(subs.awaitedCount("parent")).toBe(0);
    expect(subs.awaitedCount("grandparent")).toBe(0);
    expect(subs.listAwaitedAgentIds()).toEqual([]);
  });

  test("loop suppression: turn triggered solely by agent-notification from S never emits idle back to S, while third-party C still hears it and errors still deliver to S", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    await subs.subscribe({
      subscriberAgentId: "a",
      targetAgentId: "b",
      initialState: { kind: "created" },
    });
    await subs.subscribe({
      subscriberAgentId: "c",
      targetAgentId: "b",
      initialState: { kind: "created" },
    });
    await vi.waitFor(() => h.streamFor("a", "b") && h.streamFor("c", "b"));

    // B runs a turn triggered solely by an agent-notification from A.
    h.notificationOnlyTurnSources.set("b:t-notif", new Set(["a"]));
    h.setRootWork("b", true);
    h.streamFor("a", "b").push({
      kind: "activity",
      snapshot: makeSnapshot("b", { status: "running" }),
    });
    h.streamFor("c", "b").push({
      kind: "activity",
      snapshot: makeSnapshot("b", { status: "running" }),
    });

    h.setRootWork("b", false);
    const outcome: SubscriptionObservationEvent = {
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("b", { status: "idle" }),
      lastMessage: "Acked A's notification",
      error: null,
      turnId: "t-notif",
    };
    h.streamFor("a", "b").push(outcome);
    h.streamFor("c", "b").push(outcome);

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    // Third-party C receives it; A does NOT!
    expect(h.delivered[0]?.recipientId).toBe("c");

    // Errors on B still notify A (and include error detail #11105).
    h.setRootWork("b", true);
    h.streamFor("a", "b").push({
      kind: "activity",
      snapshot: makeSnapshot("b", { status: "running" }),
    });
    h.setRootWork("b", false);
    h.streamFor("a", "b").push({
      kind: "outcome",
      status: "error",
      final: makeSnapshot("b", { status: "error", lastError: "Rate limit exceeded (429)" }),
      error: "Rate limit exceeded (429)",
      turnId: "t-err",
    });

    const isErrorNoticeForA = (n: DeliveredNotice) =>
      n.recipientId === "a" &&
      n.source?.kind === "agent-notification" &&
      n.source.event === "errored";
    await vi.waitFor(() => expect(h.delivered.some(isErrorNoticeForA)).toBe(true));
    const errNotice = h.delivered.find((n) => n.recipientId === "a");
    expect(errNotice?.text).toContain("Error: Rate limit exceeded (429)");
  });

  test("ReportTracker suppresses duplicate idle notice while keeping durable subscription alive", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "active" },
    });
    await vi.waitFor(() => h.streamFor("parent", "child"));
    const stream = h.streamFor("parent", "child");

    // Child directly messages parent via send_agent_prompt during Turn 1.
    for (const listener of h.enqueuedListeners) {
      listener({
        recipientId: "parent",
        id: "direct-report-1",
        source: { kind: "agent-message", agentId: "child" },
      });
    }

    h.setRootWork("child", false);
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Sent report",
      error: null,
      turnId: "t1",
    });

    await stream.handled();
    expect(h.delivered).toHaveLength(0);
    // Subscription MUST remain alive!
    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(true);

    // Turn 2 finishes without direct send_agent_prompt -> parent IS notified.
    h.setRootWork("child", true);
    stream.push({
      kind: "activity",
      snapshot: makeChildSnapshot("child", "parent", { status: "running" }),
    });
    h.setRootWork("child", false);
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Turn 2 reply",
      error: null,
      turnId: "t2",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("Turn 2 reply");
  });

  test("archive/delete rules: self-archive silent, already-idle silent, active notifies closed, unsubscribed queued prompt gets #13284 receipt", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    // 1. Self-initiated archive of active child -> silent for actor, notifies other subscriber!
    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      initialState: { kind: "active" },
    });
    await subs.subscribe({
      subscriberAgentId: "peer",
      targetAgentId: "child",
      initialState: { kind: "active" },
    });
    await subs.onAgentClosed({
      agentId: "child",
      reason: "archived",
      actorAgentId: "parent",
      title: "Child Worker",
      wasActive: true,
    });

    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(false);
    expect(subs.isSubscribed({ subscriberAgentId: "peer", targetAgentId: "child" })).toBe(false);
    expect(h.delivered).toHaveLength(1);
    expect(h.delivered[0]?.recipientId).toBe("peer");
    expect(h.delivered[0]?.source).toMatchObject({
      kind: "agent-notification",
      event: "closed",
      title: "Child Worker",
    });
    expect(h.delivered[0]?.text).toContain("was archived.");

    // 2. Already-idle target archived by someone else -> silent for durable subscribers!
    h.delivered.length = 0;
    h.setRootWork("b", false);
    await subs.subscribe({
      subscriberAgentId: "a",
      targetAgentId: "b",
      initialState: { kind: "created" },
    });
    await subs.onAgentClosed({
      agentId: "b",
      reason: "archived",
      title: "Idle B",
      wasActive: false,
    });
    expect(subs.isSubscribed({ subscriberAgentId: "a", targetAgentId: "b" })).toBe(false);
    expect(h.delivered).toHaveLength(0);

    // 3. Unsubscribed queued send_agent_prompt dropped on delete -> #13284 delivery-failure receipt!
    await subs.onQueuedMessageDropped({
      recipientId: "gone-target",
      messageId: "queued-msg-42",
      reason: "deleted",
      source: { kind: "agent-message", agentId: "peer" },
    });
    expect(h.delivered).toHaveLength(1);
    expect(h.delivered[0]?.recipientId).toBe("peer");
    expect(h.delivered[0]?.text).toBe(
      "Agent gone-target was deleted before your queued message (queued-msg-42) was delivered.\n\nServer: srv_local",
    );
  });

  test("daemon restart preserves subscription without replaying already-notified turn, and catches up missed turn", async () => {
    const h = createHarness();
    const first = h.makeSubscriptions();
    activeInstances.push(first);
    await first.start();

    h.setRootWork("child", true);
    await first.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "active" },
    });
    await vi.waitFor(() => h.streamFor("parent", "child"));
    h.setRootWork("child", false);
    h.localInfos.set("child", {
      title: "Child",
      status: "idle",
      waitingOn: 0,
      archived: false,
      lastSettledTurnId: "t1",
    });
    h.streamFor("parent", "child").push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Turn 1 done",
      error: null,
      turnId: "t1",
    });
    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    await first.close();
    activeInstances.pop();

    // Restart 1: same lastSettledTurnId ("t1") -> NO duplicate replay!
    const second = h.makeSubscriptions();
    activeInstances.push(second);
    await second.start();
    await vi.waitFor(() => h.streamFor("parent", "child"));
    h.streamFor("parent", "child").push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Turn 1 done",
      error: null,
      turnId: "t1",
      fromInitial: true,
    });
    await h.streamFor("parent", "child").handled();
    expect(h.delivered).toHaveLength(1);
    await second.close();
    activeInstances.pop();

    // Restart 2: a newer turn ("t2") settled before crash without notifying -> catches up once!
    h.localInfos.set("child", {
      title: "Child",
      status: "idle",
      waitingOn: 0,
      archived: false,
      lastSettledTurnId: "t2",
    });
    const third = h.makeSubscriptions();
    activeInstances.push(third);
    await third.start();
    await vi.waitFor(() => h.streamFor("parent", "child"));
    h.streamFor("parent", "child").push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Missed Turn 2",
      error: null,
      turnId: "t2",
      fromInitial: true,
    });
    await vi.waitFor(() => expect(h.delivered).toHaveLength(2));
    expect(h.delivered[1]?.text).toContain("Missed Turn 2");
  });

  test("cross-host durable subscription retries past 3 unreachable blips and cleans up only on host removed", async () => {
    let streamAfterReconnect: FakeObservationStream | null = null;
    const h = createHarness({
      retryDelayMs: 5,
      openHook(_record, attempt) {
        if (attempt <= 4) {
          return new HostObservationError("unreachable");
        }
        if (attempt === 5) {
          streamAfterReconnect = new FakeObservationStream();
          return streamAfterReconnect;
        }
        return new HostObservationError("removed");
      },
    });
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "remote-child",
      targetServerId: "srv_remote",
      initialState: { kind: "active" },
    });

    // Must survive 4 consecutive unreachable failures and connect on attempt 5!
    await vi.waitFor(() => expect(streamAfterReconnect).not.toBeNull(), { timeout: 3000 });
    expect(
      subs.isSubscribed({
        subscriberAgentId: "parent",
        targetAgentId: "remote-child",
        targetServerId: "srv_remote",
      }),
    ).toBe(true);

    streamAfterReconnect!.push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("remote-child", { status: "idle", waitingOn: 0 }),
      lastMessage: "Remote work done",
      error: null,
      turnId: "rt1",
    });
    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("Remote work done");

    // Now simulate permanent host removal -> notifies and removes subscription.
    streamAfterReconnect!.fail(new HostObservationError("removed"));
    await vi.waitFor(() =>
      expect(
        subs.isSubscribed({
          subscriberAgentId: "parent",
          targetAgentId: "remote-child",
          targetServerId: "srv_remote",
        }),
      ).toBe(false),
    );
    await vi.waitFor(() => expect(h.delivered).toHaveLength(2));
    expect(h.delivered[1]?.text).toContain("Host srv_remote was removed.");
  });

  test("delivers live turn_completed even if a fast turn settled before activity was processed", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    await subs.subscribe({
      subscriberAgentId: "peer",
      targetAgentId: "b",
      initialState: { kind: "idle", settled: { lastSettledTurnId: "t0" } },
    });
    await vi.waitFor(() => h.streamFor("peer", "b"));
    const stream = h.streamFor("peer", "b");

    // Fast turn already finished before activity frame is processed: hasLocalRootWork("b") is false.
    h.setRootWork("b", false);
    stream.push({
      kind: "activity",
      snapshot: makeSnapshot("b", { status: "running" }),
    });
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("b", { status: "idle" }),
      lastMessage: "Fast reply",
      error: null,
      turnId: "t1",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("Fast reply");
  });

  test("remote turn_started activity (snapshot: null) does not treat target as deleted and delivers Turn 2", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "remote-child",
      targetServerId: "srv_remote",
      initialState: { kind: "idle", settled: { lastSettledTurnId: "remote-turn-1" } },
    });
    await vi.waitFor(() => h.streamFor("parent", "remote-child", "srv_remote"));
    const stream = h.streamFor("parent", "remote-child", "srv_remote");

    // turn_started arrives with snapshot: null -> must NOT trigger handleRemoteClosure!
    stream.push({ kind: "activity", snapshot: null });
    stream.push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("remote-child", {
        status: "idle",
        waitingOn: 0,
        updatedAt: "2026-12-14T10:01:00.000Z",
      }),
      lastMessage: "Remote Turn 2 reply",
      error: null,
      turnId: "remote-turn-2",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    expect(h.delivered[0]?.text).toContain("Remote Turn 2 reply");
    expect(
      subs.isSubscribed({
        subscriberAgentId: "parent",
        targetAgentId: "remote-child",
        targetServerId: "srv_remote",
      }),
    ).toBe(true);
  });

  test("idempotent subscribe without boundToParent preserves an existing parent-bound subscription across detach", async () => {
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    const created = await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "active" },
    });
    expect(created.boundToParent).toBe(true);

    // Re-subscribing explicitly (as subscribe_agent does, omitting boundToParent) must not clear boundToParent.
    const resubscribed = await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      initialState: { kind: "active" },
    });
    expect(resubscribed.boundToParent).toBe(true);

    await subs.onAgentDetached("child");
    expect(subs.isSubscribed({ subscriberAgentId: "parent", targetAgentId: "child" })).toBe(false);
  });

<<<<<<< HEAD
  const remote = {
    subscriberAgentId: "parent",
    targetAgentId: "child",
    targetServerId: "srv_remote",
  };
  const drain = () => new Promise<void>((resolve) => setImmediate(resolve));

  function controlRetries() {
    const waits: { ms: number; signal: AbortSignal; resume: () => void }[] = [];
    clock.pause = (ms, signal) =>
      new Promise<void>((resolve) => {
        waits.push({ ms, signal, resume: resolve });
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    return waits;
  }

  async function watchingChild(
    startIdle = false,
    afterTimeout: AgentSnapshotPayload["status"] = "idle",
  ) {
    const waits = controlRetries();
    let snapshot = makeSnapshot("child", { status: startIdle ? "idle" : "running" });
    let stream!: (message: unknown) => void;
    let disconnect!: (state: unknown) => void;
    let fetches = 0;
    let reads = 0;
    const initial = Promise.withResolvers<{
      status: "idle";
      final: AgentSnapshotPayload;
      lastMessage: string;
    }>();
    const subscription = {
      ready: Promise.resolve(),
      release: async () => {},
      subscribe(observer: { update: (message: unknown) => void }) {
        stream = observer.update;
        return () => {};
      },
    };
    const client = {
      observeTimeline: () => subscription,
      observeAgents: () => subscription,
      supportsBackgroundWorkspaces: () => true,
      subscribeConnectionStatus(listener: typeof disconnect) {
        disconnect = listener;
        return () => {};
      },
      on: () => () => {},
      close: async () => {},
      fetchAgent: async () => {
        fetches++;
        return { agent: snapshot };
      },
      async waitForFinish(_id: string, ms: number) {
        if (!ms) return initial.promise;
        reads++;
        if (reads === 1) {
          const final = snapshot;
          snapshot = { ...snapshot, status: afterTimeout };
          return { status: "timeout", final, lastMessage: null };
        }
        return { status: "idle", final: snapshot, lastMessage: "child answer" };
      },
    };
    const unexpected = async () => {
      throw new Error("Unexpected local observation");
    };
    const resolver = createHostObservationResolver({
      serverId: "srv_local",
      local: { observe: unexpected, wait: unexpected },
      hosts: () => ({
        directory: async () =>
          ({ hosts: [{ serverId: "srv_remote", status: "online" }] }) as Awaited<
            ReturnType<ToolHosts["directory"]>
          >,
        use: (_id, action) => action(client as unknown as DaemonClient),
      }),
    });
    const h = createHarness({
      openRemote: (record, signal, reportTracker) =>
        openSubscriptionObservation({ resolver, record, signal, reportTracker }),
    });
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();
    await subs.subscribe({ ...remote, initiallyActive: true });
    await drain();
    function emit(type: string) {
      snapshot = { ...snapshot, status: "idle" };
      stream({
        type: "agent_stream",
        payload: {
          agentId: "child",
          event: { type, turnId: "one", provider: "codex", requestId: "request", error: "failed" },
        },
      });
    }
    return {
      ...h,
      subs,
      waits,
      emit,
      reads: () => reads,
      fetches: () => fetches,
      drop: () => disconnect({ status: "disconnected" }),
      answer: () =>
        initial.resolve({ status: "idle", final: snapshot, lastMessage: "child answer" }),
    };
  }

  test.each(["alone", "opening wait", "late permission"] as const)(
    "idle timeout delivers one finish (%s)",
    async (mode) => {
      const h = await watchingChild();
      h.emit("turn_completed");
      if (mode === "opening wait") h.answer();
      if (mode === "late permission") h.emit("permission_resolved");
      await drain();
      expect(h.delivered).toHaveLength(1);
      expect(h.delivered[0]?.source).toMatchObject({ event: "finished" });
      if (mode !== "opening wait")
        expect(h.delivered[0]?.text).toBe("Agent child (child) finished.\n\nServer: srv_remote");
      expect(h.fetches()).toBe(mode === "late permission" ? 4 : 3);
      expect(h.reads()).toBe(mode === "late permission" ? 2 : 1);
      expect((await h.store.list())[0]?.lastNotifiedTurnId).toBe("remote:2026-12-14T10:00:00.000Z");
      if (mode === "alone") {
        h.drop();
        await drain();
        h.waits[0]!.resume();
        await drain();
        h.answer();
        await drain();
        expect(h.reads()).toBe(2);
        expect(h.delivered).toHaveLength(1);
      }
    },
  );

  test.each(["turn_canceled", "turn_failed", "initial refresh"] as const)(
    "idle timeout releases parent on %s",
    async (type) => {
      const h = await watchingChild(type === "initial refresh");
      if (type !== "initial refresh") h.emit(type);
      await drain();
      expect(h.delivered).toHaveLength(1);
      const expected = {
        turn_canceled: "was canceled.",
        turn_failed: "errored.",
        "initial refresh": "finished.",
      };
      expect(h.delivered[0]?.text).toContain(expected[type]);
      expect(h.subs.awaitedCount("parent")).toBe(0);
    },
  );

  test.each(["running", "closed", "error"] as const)(
    "timeout when child status is %s does not report a finish",
    async (status) => {
      const h = await watchingChild(false, status);
      h.emit("turn_completed");
      await drain();
      expect(h.reads()).toBe(1);
      expect(h.delivered).toHaveLength(0);
    },
  );

  test.each(["unsubscribe", "shutdown"] as const)("offline backoff stops on %s", async (stop) => {
    const waits = controlRetries();
    let opens = 0;
    const h = createHarness({
      openHook: () =>
        ++opens === 1 ? new FakeObservationStream() : new HostObservationError("unreachable"),
    });
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();
    await subs.subscribe({ ...remote, initiallyActive: true });
    h.streamFor("parent", "child", "srv_remote").fail(new HostObservationError("unreachable"));
    for (const [index, ms] of [10, 20, 40, 50, 50].entries()) {
      await drain();
      expect(opens).toBe(index + 1);
      expect(waits).toHaveLength(opens);
      expect(waits[index]?.ms).toBe(ms);
      if (index < 4) waits[index]!.resume();
    }
    if (stop === "unsubscribe") await subs.unsubscribe(remote);
    else await subs.close();
    expect(waits[4]?.signal.aborted).toBe(true);
    await drain();
    expect(opens).toBe(5);
    expect(subs.isSubscribed(remote)).toBe(false);
    expect(await h.store.list()).toHaveLength(stop === "shutdown" ? 1 : 0);
  });

  test.each(["archived", "deleted"] as const)("reopen ends on %s", async (reason) => {
    const waits = controlRetries();
    const h = createHarness();
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();
    await subs.subscribe({ ...remote, initiallyActive: true });
    const original = h.streamFor("parent", "child", "srv_remote");
    original.fail(new HostObservationError("unreachable"));
    await drain();
    waits[0]!.resume();
    await drain();
    const reopened = h.streamFor("parent", "child", "srv_remote");
    const snapshot =
      reason === "deleted"
        ? null
        : makeSnapshot("child", { archivedAt: "2026-12-14T10:01:00.000Z" });
    reopened.push({ kind: "state_change", snapshot, lastMessage: null });
    reopened.push({
      kind: "outcome",
      status: "idle",
      final: snapshot,
      lastMessage: null,
      error: null,
      fromInitial: true,
    });
    await drain();
    expect(original.closed && reopened.closed).toBe(true);
    expect(subs.isSubscribed(remote)).toBe(false);
    expect(await h.store.list()).toEqual([]);
    expect(waits).toHaveLength(1);
    expect(h.delivered).toHaveLength(1);
    expect(h.delivered[0]?.source).toMatchObject({ event: "closed" });
    expect(h.delivered[0]?.text).toContain(`was ${reason}.`);
    expect(h.delivered[0]?.text).toContain("Your subscription to this agent has been removed.");
  });

  test("remote finish uses consistent updatedAt token across live completion and restart without replaying", async () => {
    const h = createHarness();
    const first = h.makeSubscriptions();
    activeInstances.push(first);
    await first.start();

    await first.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "remote-child",
      targetServerId: "srv_remote",
      initiallyActive: true,
    });
    await vi.waitFor(() => h.streamFor("parent", "remote-child", "srv_remote"));
    const settledAt = "2026-12-14T11:00:00.000Z";
    h.streamFor("parent", "remote-child", "srv_remote").push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("remote-child", { status: "idle", waitingOn: 0, updatedAt: settledAt }),
      lastMessage: "Remote Turn 1 done",
      error: null,
      turnId: "provider-turn-1",
    });
    await vi.waitFor(() => expect(h.delivered).toHaveLength(1));
    await first.close();
    activeInstances.pop();

    // Restart: recovered initial snapshot has no provider turnId, only updatedAt -> must NOT replay!
    const second = h.makeSubscriptions();
    activeInstances.push(second);
    await second.start();
    await vi.waitFor(() => h.streamFor("parent", "remote-child", "srv_remote"));
    h.streamFor("parent", "remote-child", "srv_remote").push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("remote-child", { status: "idle", waitingOn: 0, updatedAt: settledAt }),
      lastMessage: "Remote Turn 1 done",
      error: null,
      fromInitial: true,
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(h.delivered).toHaveLength(1);
  });

=======
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  test("retries the same event when notification delivery throws transiently instead of dropping it", async () => {
    let attempts = 0;
    const h = createHarness({
      retryDelayMs: 5,
      beforeEnqueue() {
        attempts += 1;
        if (attempts === 1) throw new Error("Subscriber queue temporarily full");
      },
    });
    const subs = h.makeSubscriptions();
    activeInstances.push(subs);
    await subs.start();

    h.setRootWork("child", true);
    await subs.subscribe({
      subscriberAgentId: "parent",
      targetAgentId: "child",
      boundToParent: true,
      initialState: { kind: "active" },
    });
    await vi.waitFor(() => h.streamFor("parent", "child"));
    h.setRootWork("child", false);
    h.streamFor("parent", "child").push({
      kind: "outcome",
      status: "idle",
      final: makeChildSnapshot("child", "parent", { status: "idle" }),
      lastMessage: "Retried final result",
      error: null,
      turnId: "t-retry",
    });

    await vi.waitFor(() => expect(h.delivered).toHaveLength(1), { timeout: 3000 });
    expect(attempts).toBe(2);
    expect(h.delivered[0]?.text).toContain("Retried final result");
  });

  test("cross-host mutual subscription (A <-> B) returns both to waitingOn = 0 when A finishes while H1 -> H2 -> H2 still propagates localWaitingOn", async () => {
    const h1 = createHarness({ serverId: "srv_1" });
    const h2 = createHarness({ serverId: "srv_2" });
    const subs1 = h1.makeSubscriptions();
    const subs2 = h2.makeSubscriptions();
    activeInstances.push(subs1, subs2);
    await subs1.start();
    await subs2.start();

    // A on srv_1 subscribes to B on srv_2; B on srv_2 subscribes to A on srv_1.
    await subs1.subscribe({
      subscriberAgentId: "a",
      targetAgentId: "b",
      targetServerId: "srv_2",
      initialState: { kind: "created" },
    });
    await subs2.subscribe({
      subscriberAgentId: "b",
      targetAgentId: "a",
      targetServerId: "srv_1",
      initialState: { kind: "created" },
    });
    await vi.waitFor(() => h1.streamFor("a", "b", "srv_2") && h2.streamFor("b", "a", "srv_1"));
    const streamAtoB = h1.streamFor("a", "b", "srv_2");
    const streamBtoA = h2.streamFor("b", "a", "srv_1");

    // 1. A starts running on srv_1 -> B sees A running -> B.awaitedCount = 1, B.localAwaitedCount = 0!
    streamBtoA.push({
      kind: "activity",
      snapshot: makeSnapshot("a", { status: "running", waitingOn: 0, localWaitingOn: 0 }),
    });
    await vi.waitFor(() => expect(subs2.awaitedCount("b")).toBe(1));
    expect(subs2.localAwaitedCount("b")).toBe(0);

    // B's snapshot published to srv_1 has waitingOn = 1 (from remote A) and localWaitingOn = 0.
    // A must NOT treat B as active, so A stays at awaitedCount = 0!
    streamAtoB.push({
      kind: "state_change",
      snapshot: makeSnapshot("b", { status: "idle", waitingOn: 1, localWaitingOn: 0 }),
    });
    await streamAtoB.handled();
    expect(subs1.awaitedCount("a")).toBe(0);

    // 2. A finishes on srv_1 -> B receives A's finish notice and BOTH return to awaitedCount = 0!
    streamBtoA.push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("a", {
        status: "idle",
        waitingOn: 0,
        localWaitingOn: 0,
        updatedAt: "2026-12-14T12:00:00.000Z",
      }),
      lastMessage: "A finished",
      error: null,
      turnId: "a-t1",
    });
    await vi.waitFor(() => expect(h2.delivered).toHaveLength(1));
    expect(h2.delivered[0]?.text).toContain("A finished");
    await vi.waitFor(() => expect(subs2.awaitedCount("b")).toBe(0));
    expect(subs1.awaitedCount("a")).toBe(0);

    // 3. H1(A) -> H2(B) -> H2(C): when B has local work on srv_2 (localWaitingOn = 1), A DOES wait on B!
    streamAtoB.push({
      kind: "activity",
      snapshot: makeSnapshot("b", { status: "idle", waitingOn: 1, localWaitingOn: 1 }),
    });
    await vi.waitFor(() => expect(subs1.awaitedCount("a")).toBe(1));

    streamAtoB.push({
      kind: "outcome",
      status: "idle",
      final: makeSnapshot("b", {
        status: "idle",
        waitingOn: 0,
        localWaitingOn: 0,
        updatedAt: "2026-12-14T12:05:00.000Z",
      }),
      lastMessage: "B finished local C",
      error: null,
    });
    await vi.waitFor(() => expect(h1.delivered).toHaveLength(1));
    expect(h1.delivered[0]?.text).toContain("B finished local C");
    await vi.waitFor(() => expect(subs1.awaitedCount("a")).toBe(0));
  });
});
