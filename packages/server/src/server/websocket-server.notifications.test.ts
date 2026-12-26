import type { AgentAttentionEvent } from "./agent/agent-manager.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationKind,
} from "@getpaseo/protocol/notification-preferences";
import { createWorkspaceRuntimeStore } from "./workspace-runtime-store/index.js";
import { SessionDelivery } from "./session/owned-subscriptions/index.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Server as HTTPServer } from "http";
import type pino from "pino";
import type { AgentManager } from "./agent/agent-manager.js";
import type { AgentStorage } from "./agent/agent-storage.js";
import type { DownloadTokenStore } from "./file-download/token-store.js";
import type { DaemonConfigStore } from "./daemon-config-store.js";
import type { ScheduleService } from "./schedule/service.js";
import type { CheckoutDiffManager } from "./checkout-diff-manager.js";
import { asInternals, createStub } from "./test-utils/class-mocks.js";
import { createProviderSnapshotManagerStub } from "./test-utils/session-stubs.js";
import {
  createPushNotifications,
  type PushNotificationSender,
  type PushPayload,
} from "./push/index.js";
import type { WorkspaceAutoName } from "./workspace-auto-name.js";

const WORKSPACE_ID = "workspace-1";

const wsModuleMock = vi.hoisted(() => {
  class MockWebSocketServer {
    readonly handlers = new Map<string, (...args: unknown[]) => void>();

    on(event: string, handler: (...args: unknown[]) => void) {
      this.handlers.set(event, handler);
      return this;
    }

    close() {
      // no-op
    }
  }

  return { MockWebSocketServer };
});

vi.mock("ws", () => ({
  WebSocketServer: wsModuleMock.MockWebSocketServer,
}));

vi.mock("./session.js", () => ({
  Session: function Session() {
    return {};
  },
}));

import { createTestProjectConfigResources } from "./test-utils/session-stubs.js";
import { VoiceAssistantWebSocketServer } from "./websocket-server.js";

interface WebSocketServerInternals {
  sessions: Map<unknown, unknown>;
<<<<<<< HEAD
  buildServerInfoStatusPayload(
    session: { getPermissions(): unknown },
    capable?: boolean,
  ): { features?: { notificationPolicy?: boolean; pooledAccountUsageObservation?: boolean } };
  broadcastAgentAttention(params: {
    agentId: string;
    reason: string;
    preview?: string;
    providerId?: string;
    timestamp?: string;
  }): Promise<void>;
=======
  broadcastAgentAttention(params: AgentAttentionEvent): Promise<void>;
>>>>>>> refs/remotes/upstream/tags/v0.22.2
}

function createLogger() {
  const logger = {
    child: vi.fn(() => logger),
    trace: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
  return logger;
}

function createWorkspaceAutoNameStub(): WorkspaceAutoName {
  return createStub<WorkspaceAutoName>({
    scheduleForWorktree: () => {},
    scheduleForDirectory: () => {},
  });
}

class RecordingPushNotificationSender implements PushNotificationSender {
  readonly sent: PushPayload[] = [];
  readonly sentWithKind: Array<{ payload: PushPayload; kind?: NotificationKind }> = [];

  async send(payload: PushPayload, kind?: NotificationKind): Promise<void> {
    this.sent.push(payload);
    this.sentWithKind.push({ payload, kind });
  }
}

function createServer(
  agentManagerOverrides?: Record<string, unknown>,
<<<<<<< HEAD
  notificationMode: "all" | "primes" | "off" = "all",
=======
  customPushSender?: PushNotificationSender,
>>>>>>> refs/remotes/upstream/tags/v0.22.2
) {
  const pushNotifications = new RecordingPushNotificationSender();
  const sender = customPushSender ?? pushNotifications;
  const agentManager = {
    subscribe: vi.fn(() => () => {}),
    onStop: () => () => {},
    setQueuedFollowUpHook: vi.fn(),
    releasePendingTurnClaim: vi.fn(),
    setAgentAttentionCallback: vi.fn(),
    setNativeMessageReceipts: vi.fn(),
    getAgent: vi.fn(() => ({
      config: { title: null },
      workspaceId: WORKSPACE_ID,
      pendingPermissions: new Map(),
    })),
    listAgents: vi.fn(() => []),
    getLastAssistantMessage: vi.fn(async () => null),
    getMetricsSnapshot: vi.fn(() => ({
      total: 0,
      byLifecycle: {},
      withActiveForegroundTurn: 0,
      timelineStats: {
        totalItems: 0,
        maxItemsPerAgent: 0,
      },
    })),
    ...agentManagerOverrides,
  };
  const daemonConfigStore = {
    onApply: vi.fn(() => () => {}),
    onChange: vi.fn(() => () => {}),
    get: vi.fn(() => ({ notificationMode })),
  };

  const server = new VoiceAssistantWebSocketServer(
    createStub<HTTPServer>({}),
    createStub<pino.Logger>(createLogger()),
    "srv-test",
    createStub<AgentManager>(agentManager),
    createStub<AgentStorage>({ onRecordChange: () => () => {} }),
    createStub<DownloadTokenStore>({}),
    "/tmp/paseo-test",
    createStub<DaemonConfigStore>(daemonConfigStore),
    null,
    { allowedOrigins: new Set(), ...createTestProjectConfigResources() },
    createWorkspaceAutoNameStub(),
    createWorkspaceRuntimeStore(),
    undefined,
    undefined,
    undefined,
    undefined,
    "1.2.3-test",
    undefined,
    undefined,
    undefined,
    createStub<ScheduleService>({}),
    createStub<CheckoutDiffManager>({
      subscribe: vi.fn(),
      scheduleRefreshForCwd: vi.fn(),
      getMetrics: vi.fn(() => ({
        checkoutDiffTargetCount: 0,
        checkoutDiffSubscriptionCount: 0,
        checkoutDiffWatcherCount: 0,
        checkoutDiffFallbackRefreshTargetCount: 0,
      })),
      dispose: vi.fn(),
    }),
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    sender,
    createProviderSnapshotManagerStub().manager,
  );

  return { server, agentManager, pushNotifications };
}

function createOpenSocket() {
  return {
    readyState: 1,
    send: vi.fn(),
    close: vi.fn(),
    on: vi.fn(),
    once: vi.fn(),
  };
}

function createSessionWithActivity(
  activity: {
    deviceType: "web" | "mobile";
    focusedAgentId: string | null;
    lastActivityAt: Date;
    appVisible: boolean;
    appVisibilityChangedAt?: Date;
  } | null,
  subscribed = true,
  supportsAgentWorkspace = true,
) {
  return {
    getClientActivity: vi.fn(() => activity),
    supports: () => false,
    supportsForSource: () => false,
    supportsAgentWorkspaceForSource: vi.fn(async () => supportsAgentWorkspace),
    subscribesToAgent: vi.fn(async () => subscribed),
  };
}

function connectClient(
  server: VoiceAssistantWebSocketServer,
  activity: {
    deviceType: "web" | "mobile";
    focusedAgentId: string | null;
    lastActivityAt: Date;
    appVisible: boolean;
    appVisibilityChangedAt?: Date;
  } | null,
  options: { subscribed?: boolean; supportsAgentWorkspace?: boolean } = {},
) {
  const ws = createOpenSocket();
  const delivery = new SessionDelivery(() => {});
  delivery.attach(ws, false);
  asInternals<WebSocketServerInternals>(server).sessions.set(ws, {
    kind: "trusted",
    session: {
      ...createSessionWithActivity(
        activity,
        options.subscribed ?? true,
        options.supportsAgentWorkspace ?? true,
      ),
      delivery,
      wantsSourceNotification: () => true,
    },
    clientId: "client-test",
    appVersion: null,
    connectionLogger: createLogger(),
    sockets: new Set([ws]),
    externalDisconnectCleanupTimeout: null,
  });
  return ws;
}

function readAttentionRequiredMessage(ws: ReturnType<typeof createOpenSocket>) {
  const rawMessage = ws.send.mock.calls[0]?.[0];
  expect(typeof rawMessage).toBe("string");
  if (typeof rawMessage !== "string") throw new Error("Expected string WebSocket frame");
  const message = JSON.parse(rawMessage);
  expect(message.type).toBe("session");
  expect(message.message.type).toBe("agent_stream");
  expect(message.message.payload.event.type).toBe("attention_required");
  return message.message.payload.event;
}

describe("VoiceAssistantWebSocketServer notification payloads", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("does not emit attention or include presence without an agent-directory subscription", async () => {
    const { server, pushNotifications } = createServer();
    const now = new Date();
    const unsubscribed = connectClient(
      server,
      {
        deviceType: "web",
        appVisible: true,
        focusedAgentId: "agent-1",
        lastActivityAt: now,
      },
      { subscribed: false },
    );

    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-1",
      provider: "claude",
      reason: "finished",
      attentionTimestamp: new Date(),
    });

    expect(unsubscribed.send).not.toHaveBeenCalled();
    expect(pushNotifications.sent).toHaveLength(0);
  });

<<<<<<< HEAD
  it("uses assistant preview text for desktop attention with markdown removed", async () => {
=======
  it("does not emit agent_attention_required when session suppresses the agent workspace", async () => {
    const { server } = createServer();
    const unsupported = connectClient(
      server,
      {
        deviceType: "web",
        appVisible: true,
        focusedAgentId: "agent-1",
        lastActivityAt: new Date(),
      },
      { supportsAgentWorkspace: false },
    );

    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-1",
      provider: "claude",
      reason: "finished",
      attentionTimestamp: new Date(),
    });

    expect(unsupported.send).not.toHaveBeenCalled();
  });

  it("uses assistant preview text for push notifications with markdown removed", async () => {
>>>>>>> refs/remotes/upstream/tags/v0.22.2
    const getLastAssistantMessage = vi.fn(
      async () => "**Done**. Updated `README.md` and [link](https://example.com).",
    );
    const { server, pushNotifications } = createServer({
      getAgent: vi.fn(() => ({
        config: { title: null },
        cwd: "/tmp/worktree",
        workspaceId: WORKSPACE_ID,
        pendingPermissions: new Map(),
      })),
      getLastAssistantMessage,
    });

    const ws = connectClient(server, {
      deviceType: "web",
      appVisible: false,
      focusedAgentId: null,
      lastActivityAt: new Date(),
    });
    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-1",
      provider: "claude",
      reason: "finished",
      finishedTurnId: "turn-1",
      attentionTimestamp: new Date(),
    });

    expect(readAttentionRequiredMessage(ws).notification).toEqual({
      title: "Agent finished",
      body: "Done. Updated README.md and link.",
      data: {
        serverId: "srv-test",
        workspaceId: WORKSPACE_ID,
        agentId: "agent-1",
        reason: "finished",
      },
<<<<<<< HEAD
    });
    expect(pushNotifications.sent).toEqual([]);
    expect(getLastAssistantMessage).toHaveBeenCalledWith("agent-1");
=======
    ]);
    expect(getLastAssistantMessage).toHaveBeenCalledWith("agent-1", "turn-1");
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  });

  it("notifies a prime reply under the session title and suppresses a worker reply", async () => {
    const agentFor = (labels: Record<string, string>) =>
      vi.fn(() => ({
        config: { title: "Release prime" },
        cwd: "/tmp/worktree",
        workspaceId: WORKSPACE_ID,
        labels,
        pendingPermissions: new Map(),
      }));
    const getLastAssistantMessage = vi.fn(async () => "Shipped v0.2.1 candidate.");
    const prime = createServer(
      { getAgent: agentFor({ "fulcra.role": "orchestration" }), getLastAssistantMessage },
      "primes",
    );
    const worker = createServer(
      { getAgent: agentFor({ "fulcra.role": "implementation" }), getLastAssistantMessage },
      "primes",
    );

    const sockets = [prime, worker].map(({ server }) =>
      connectClient(server, {
        deviceType: "web",
        appVisible: false,
        focusedAgentId: null,
        lastActivityAt: new Date(),
      }),
    );
    for (const { server } of [prime, worker]) {
      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "finished",
      });
    }

    expect(readAttentionRequiredMessage(sockets[0]).shouldNotify).toBe(true);
    expect(readAttentionRequiredMessage(sockets[0]).notification).toEqual(
      expect.objectContaining({ title: "Release prime", body: "Shipped v0.2.1 candidate." }),
    );
    expect(readAttentionRequiredMessage(sockets[1]).shouldNotify).toBe(false);
    expect(prime.pushNotifications.sent).toHaveLength(0);
    expect(worker.pushNotifications.sent).toHaveLength(0);
  });

  it("notifies a pinned worker in primes mode and not an unpinned one", async () => {
    const getAgent = vi.fn(() => ({
      config: { title: "Pinned" },
      workspaceId: WORKSPACE_ID,
      labels: { "fulcra.role": "implementation" },
      pendingPermissions: new Map(),
    }));
    const pinned = createServer({ getAgent }, "primes");
    const unpinned = createServer({ getAgent }, "primes");
    Object.assign(pinned.server, {
      workspaceRegistry: { get: async () => ({ pinnedAt: "2026-10-01T00:00:00.000Z" }) },
    });

    const sockets = [pinned, unpinned].map(({ server }) =>
      connectClient(server, {
        deviceType: "web",
        appVisible: false,
        focusedAgentId: null,
        lastActivityAt: new Date(),
      }),
    );
    for (const { server } of [pinned, unpinned]) {
      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "finished",
      });
    }

    expect(readAttentionRequiredMessage(sockets[0]).shouldNotify).toBe(true);
    expect(readAttentionRequiredMessage(sockets[1]).shouldNotify).toBe(false);
    expect(pinned.pushNotifications.sent).toHaveLength(0);
    expect(unpinned.pushNotifications.sent).toHaveLength(0);
  });

  it("notifies a worker that has children and honours the per-session off toggle", async () => {
    const base = {
      config: { title: "Lead" },
      workspaceId: WORKSPACE_ID,
      pendingPermissions: new Map(),
    };
    const parent = createServer(
      {
        getAgent: vi.fn(() => ({ ...base, labels: { "fulcra.role": "implementation" } })),
        listAgents: vi.fn(() => [{ labels: { "paseo.parent-agent-id": "agent-1" } }]),
      },
      "primes",
    );
    const muted = createServer(
      {
        getAgent: vi.fn(() => ({
          ...base,
          labels: { "fulcra.role": "orchestration", "fulcra.notify": "off" },
        })),
      },
      "primes",
    );

    const sockets = [parent, muted].map(({ server }) =>
      connectClient(server, {
        deviceType: "web",
        appVisible: false,
        focusedAgentId: null,
        lastActivityAt: new Date(),
      }),
    );
    for (const { server } of [parent, muted]) {
      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "finished",
      });
    }

    expect(readAttentionRequiredMessage(sockets[0]).shouldNotify).toBe(true);
    expect(readAttentionRequiredMessage(sockets[1]).shouldNotify).toBe(false);
    expect(parent.pushNotifications.sent).toHaveLength(0);
    expect(muted.pushNotifications.sent).toHaveLength(0);
  });

  it("never sends agent attention to mobile push regardless of UI label presence", async () => {
    const getLastAssistantMessage = vi.fn(async () => "Done.");
    const { server, pushNotifications } = createServer({
      getAgent: vi.fn(() => ({
        config: { title: null },
        cwd: "/tmp/worktree",
        workspaceId: WORKSPACE_ID,
        labels: {},
        pendingPermissions: new Map(),
      })),
      getLastAssistantMessage,
    });

    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-2",
      provider: "claude",
      reason: "finished",
      finishedTurnId: "turn-2",
      attentionTimestamp: new Date(),
    });

<<<<<<< HEAD
    expect(pushNotifications.sent).toHaveLength(0);
    expect(getLastAssistantMessage).toHaveBeenCalledWith("agent-2");
=======
    expect(pushNotifications.sent).toHaveLength(1);
    expect(getLastAssistantMessage).toHaveBeenCalledWith("agent-2", "turn-2");
>>>>>>> refs/remotes/upstream/tags/v0.22.2
  });

  it("routes a hidden stale focused browser tab's notification to the present Electron web client", async () => {
    const { server, pushNotifications } = createServer();
    const nowMs = Date.now();
    const electronWs = connectClient(server, {
      deviceType: "web",
      appVisible: false,
      focusedAgentId: "agent-Y",
      lastActivityAt: new Date(nowMs - 5_000),
    });
    const firefoxWs = connectClient(server, {
      deviceType: "web",
      appVisible: false,
      focusedAgentId: "agent-X",
      lastActivityAt: new Date(nowMs - 300_000),
    });

    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-X",
      provider: "claude",
      reason: "finished",
      attentionTimestamp: new Date(),
    });

    expect(readAttentionRequiredMessage(electronWs).shouldNotify).toBe(true);
    expect(readAttentionRequiredMessage(firefoxWs).shouldNotify).toBe(false);
    expect(pushNotifications.sent).toEqual([]);
  });

  it("keeps non-error attention off mobile push even without a client heartbeat", async () => {
    const { server, pushNotifications } = createServer();
    const ws = connectClient(server, null);

    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-no-heartbeat",
      provider: "claude",
      reason: "finished",
      attentionTimestamp: new Date(),
    });

    expect(readAttentionRequiredMessage(ws).shouldNotify).toBe(false);
    expect(pushNotifications.sent).toHaveLength(0);
  });

<<<<<<< HEAD
  it.each(["finished", "permission", "error"])(
    "does not push %s attention when the only connected client has never sent a heartbeat",
    async (reason) => {
      const { server, pushNotifications } = createServer();
      const ws = connectClient(server, null);

      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-no-heartbeat",
        provider: "claude",
        reason,
      });

      expect(readAttentionRequiredMessage(ws).shouldNotify).toBe(false);
      expect(pushNotifications.sent).toEqual([]);
    },
  );
=======
  it("pushes error attention with agent error NotificationKind when the only connected client has never sent a heartbeat", async () => {
    const { server, pushNotifications } = createServer();
    const ws = connectClient(server, null);

    await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
      agentId: "agent-no-heartbeat",
      provider: "claude",
      reason: "error",
      attentionTimestamp: new Date(),
    });

    expect(readAttentionRequiredMessage(ws).shouldNotify).toBe(false);
    expect(pushNotifications.sentWithKind).toEqual([
      {
        payload: {
          title: "Agent needs attention",
          body: "Encountered an error.",
          data: {
            serverId: "srv-test",
            workspaceId: WORKSPACE_ID,
            agentId: "agent-no-heartbeat",
            reason: "error",
          },
        },
        kind: { kind: "agent", reason: "error" },
      },
    ]);
  });

  it("filters agent finished, permission, and error pushes per token preferences", async () => {
    const home = mkdtempSync(path.join(tmpdir(), "paseo-ws-agent-prefs-"));
    try {
      const deliveries: Array<{ tokens: string[]; payload: PushPayload }> = [];
      const realPush = createPushNotifications({
        logger: createStub<pino.Logger>(createLogger()),
        filePath: path.join(home, "push-tokens.json"),
        deliver: async (tokens, payload) => {
          deliveries.push({ tokens, payload });
        },
      });
      // Phone A: explicit default preferences (permission: true, error: true, finished: false)
      realPush.renew("ExponentPushToken[phone-default]", DEFAULT_NOTIFICATION_PREFERENCES);
      // Phone B: finished enabled, error disabled
      realPush.renew("ExponentPushToken[phone-finished-only]", {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        events: {
          ...DEFAULT_NOTIFICATION_PREFERENCES.events,
          agentPermission: false,
          agentError: false,
          agentFinished: true,
        },
      });

      const { server } = createServer(undefined, realPush);

      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "finished",
        attentionTimestamp: new Date(1_000),
      });
      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "permission",
        attentionTimestamp: new Date(2_000),
      });
      await asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "error",
        attentionTimestamp: new Date(3_000),
      });

      expect(deliveries.map((d) => ({ tokens: d.tokens, reason: d.payload.data.reason }))).toEqual([
        { tokens: ["ExponentPushToken[phone-finished-only]"], reason: "finished" },
        { tokens: ["ExponentPushToken[phone-default]"], reason: "permission" },
        { tokens: ["ExponentPushToken[phone-default]"], reason: "error" },
      ]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
  it("notifies once while an agent's finish stays unread", async () => {
    const { server, pushNotifications } = createServer();
    const broadcast = (attentionTimestamp: Date) =>
      asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "finished",
        attentionTimestamp,
      });
    const firstUnreadFinish = new Date(1_000);

    await broadcast(firstUnreadFinish);
    await broadcast(firstUnreadFinish);
    await broadcast(firstUnreadFinish);
    expect(pushNotifications.sent).toHaveLength(1);

    // After the user reads the agent (or marks it unread), its next unread finish is new.
    await broadcast(new Date(2_000));
    expect(pushNotifications.sent).toHaveLength(2);
  });

  it("notifies a repeated finish when the user had the agent on screen for the first one", async () => {
    const { server, pushNotifications } = createServer();
    const activity = {
      deviceType: "web" as const,
      appVisible: true,
      focusedAgentId: "agent-1" as string | null,
      lastActivityAt: new Date(),
    };
    connectClient(server, activity);
    const unreadFinish = new Date(1_000);
    const broadcast = () =>
      asInternals<WebSocketServerInternals>(server).broadcastAgentAttention({
        agentId: "agent-1",
        provider: "claude",
        reason: "finished",
        attentionTimestamp: unreadFinish,
      });

    await broadcast();
    expect(pushNotifications.sent).toEqual([]);

    // The user leaves; the agent keeps finishing turns it starts on its own.
    activity.appVisible = false;
    activity.focusedAgentId = null;
    activity.lastActivityAt = new Date(Date.now() - 600_000);
    await broadcast();
    await broadcast();
    expect(pushNotifications.sent).toHaveLength(1);
  });

  it("bounds notifiedUnreadFinishAt and clears entries when an agent is evicted", async () => {
    const { server, pushNotifications } = createServer();
    const internals = asInternals<
      WebSocketServerInternals & {
        notifiedUnreadFinishAt: { size: number };
      }
    >(server);
    const serverWithEvict = server as unknown as {
      evictAgentNotificationState?: (agentId: string) => void;
    };

    const unreadFinish = new Date(1_000);
    const CAP = 2048;
    for (let i = 0; i < CAP + 5; i++) {
      await internals.broadcastAgentAttention({
        agentId: `agent-${i}`,
        provider: "claude",
        reason: "finished",
        attentionTimestamp: unreadFinish,
      });
    }
    expect(internals.notifiedUnreadFinishAt.size).toBe(CAP);
    expect(pushNotifications.sent).toHaveLength(CAP + 5);

    // Most recent agent is still deduplicated.
    await internals.broadcastAgentAttention({
      agentId: `agent-${CAP + 4}`,
      provider: "claude",
      reason: "finished",
      attentionTimestamp: unreadFinish,
    });
    expect(pushNotifications.sent).toHaveLength(CAP + 5);

    // Oldest agent was evicted by the cap, so re-broadcasting notifies again.
    await internals.broadcastAgentAttention({
      agentId: "agent-0",
      provider: "claude",
      reason: "finished",
      attentionTimestamp: unreadFinish,
    });
    expect(pushNotifications.sent).toHaveLength(CAP + 6);

    // Explicit lifecycle eviction removes the agent immediately.
    serverWithEvict.evictAgentNotificationState?.(`agent-${CAP + 4}`);
    expect(internals.notifiedUnreadFinishAt.size).toBe(CAP - 1);
    await internals.broadcastAgentAttention({
      agentId: `agent-${CAP + 4}`,
      provider: "claude",
      reason: "finished",
      attentionTimestamp: unreadFinish,
    });
    expect(pushNotifications.sent).toHaveLength(CAP + 7);
  });
>>>>>>> refs/remotes/upstream/tags/v0.22.2
});

it.each(["all", "primes", "off"] as const)(
  "advertises host AND session policy independently of %s mode",
  (mode) => {
    const { server } = createServer(undefined, mode);
    const payload = asInternals<WebSocketServerInternals>(server).buildServerInfoStatusPayload({
      getPermissions: () => [],
      getHostSourceId: () => "fixture-source",
    });
    expect(payload.features?.notificationPolicy).toBe(true);
    expect(payload.features?.pooledAccountUsageObservation).toBe(true);
  },
);
