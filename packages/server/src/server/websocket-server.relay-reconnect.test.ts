import { EventEmitter } from "node:events";
import { DeviceRegistry } from "./pairing/device-registry.js";
import { RELAY_DEVICE_DEFAULT_PERMISSIONS } from "./authorization/index.js";
import { createControllerService } from "./plugins/controller-service.js";
const deviceAdmission = {
  deviceId: "dev_testdevice000001",
  principalId: "device:dev_testdevice000001",
  permissions: RELAY_DEVICE_DEFAULT_PERMISSIONS,
};
import { AccountActionsAudit } from "./plugins/account-actions.js";
import { createWorkspaceRuntimeStore } from "./workspace-runtime-store/index.js";
import { SessionDelivery } from "./session/owned-subscriptions/index.js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Server as HTTPServer } from "http";
import type pino from "pino";
import type { AgentManager } from "./agent/agent-manager.js";
import type { AgentStorage } from "./agent/agent-storage.js";
import type { DownloadTokenStore } from "./file-download/token-store.js";
import type { DaemonConfigStore } from "./daemon-config-store.js";
import type { ScheduleService } from "./schedule/service.js";
import type { CheckoutDiffManager } from "./checkout-diff-manager.js";
import type { WorkspaceAutoName } from "./workspace-auto-name.js";
import { asInternals, createStub } from "./test-utils/class-mocks.js";
import { createProviderSnapshotManagerStub } from "./test-utils/session-stubs.js";
import {
  asUint8Array,
  decodeTerminalStreamFrame,
  encodeTerminalStreamFrame,
  TerminalStreamOpcode,
} from "@getpaseo/protocol/terminal-stream-protocol";
import { CLIENT_CAPS } from "@getpaseo/protocol/client-capabilities";
import { APPLICATION_SOCKET_LEASE_MS } from "./websocket/physical-socket.js";

type SocketListener = (...args: unknown[]) => void;

const wsModuleMock = vi.hoisted(() => {
  class MockWebSocketServer {
    static instances: MockWebSocketServer[] = [];
    readonly handlers = new Map<string, (...args: unknown[]) => void>();

    constructor(_options: unknown) {
      MockWebSocketServer.instances.push(this);
    }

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

const sessionMock = vi.hoisted(() => {
  const instances: MockSession[] = [];

  class MockSession {
    readonly delivery = new SessionDelivery((source, message) => {
      const send = this.args.onMessageToSource as (source: object, message: unknown) => void;
      send(source, message);
    });
    cleanup = vi.fn(async () => {
      await this.delivery.close();
    });
    admitAgentCallerSource = vi.fn();
    admitManagementSource = vi.fn();
    revokeManagementSource = vi.fn();
    handleMessage = vi.fn(async () => {});
    handleBinaryFrame = vi.fn((_frame: unknown) => {});
    supports = vi.fn((capability: string) => this.args.clientCapabilities?.[capability] === true);
    updateClientCapabilities = vi.fn(
      (capabilities: Record<string, unknown> | null, source: object) => {
        this.args.clientCapabilities = capabilities;
        this.delivery.attach(source, capabilities?.owned_subscriptions === true);
      },
    );
    clearAgentTimelineSubscription = vi.fn((source: object) => {
      void this.delivery.detach(source);
    });
    getClientActivity = vi.fn(() => null);
    wantsSourceEvent = (source: object) => !this.delivery.isModern(source);
    getSessionId = vi.fn(() => "mock-session-id");
    getPermissions = vi.fn(() => this.args.permissions as string[]);
    setPermissions = (permissions: string[]) => {
      this.args.permissions = permissions;
    };
    private routed = false;
    setRouted = (routed: boolean) => {
      this.routed = routed;
    };
    isRouted = () => this.routed;
    setHostSource = (sourceId: string) => {
      this.args.sourceId = sourceId;
    };
    getHostSourceId = () => this.args.sourceId as string;
    allowsInbound = vi.fn(() => true);
    allowsPermission = vi.fn(() => true);
    publish = vi.fn((message: unknown) => {
      const onMessage = this.args.onMessage as ((message: unknown) => void) | undefined;
      onMessage?.(message);
    });
    resetPeakInflight = vi.fn(() => {});
    getRuntimeMetrics = vi.fn(() => ({
      checkoutDiffTargetCount: 0,
      checkoutDiffSubscriptionCount: 0,
      checkoutDiffWatcherCount: 0,
      checkoutDiffFallbackRefreshTargetCount: 0,
      terminalDirectorySubscriptionCount: 0,
      terminalSubscriptionCount: 0,
      inflightRequests: 0,
      peakInflightRequests: 0,
    }));
    readonly args: Record<string, unknown>;

    constructor(args: Record<string, unknown>) {
      this.args = args;
      instances.push(this);
    }
  }

  return { MockSession, instances };
});

vi.mock("ws", () => ({
  WebSocketServer: wsModuleMock.MockWebSocketServer,
}));

vi.mock("./session.js", () => ({
  Session: sessionMock.MockSession,
}));

const inviteOffer = vi.hoisted(() => ({
  generate: vi.fn(async () => ({
    relayEnabled: true,
    url: "fulcra://pair#offer=invite",
    qr: null,
  })),
}));
vi.mock("./pairing-offer.js", () => ({ generateLocalPairingOffer: inviteOffer.generate }));

vi.mock("./push/index.js", () => ({
  createPushNotifications: () => ({
    renew: () => undefined,
    revoke: () => undefined,
    send: async () => undefined,
  }),
}));

import { z } from "zod";
import { VoiceAssistantWebSocketServer } from "./websocket-server";
import { parseServerInfoStatusPayload } from "./messages.js";
import type { SpeechReadinessSnapshot } from "./speech/speech-runtime.js";

interface WebSocketServerInternals {
  attachSocket(ws: unknown, req: unknown): Promise<void>;
}

const TEST_DAEMON_VERSION = "1.2.3-test";

const WireEnvelopeSchema = z.object({
  type: z.string().optional(),
  message: z
    .object({
      type: z.string().optional(),
      payload: z.unknown().optional(),
    })
    .optional(),
});

function parseSentEnvelope(data: unknown): z.infer<typeof WireEnvelopeSchema> {
  if (typeof data !== "string") throw new Error("Expected string frame");
  return WireEnvelopeSchema.parse(JSON.parse(data));
}

function sentEnvelopes(socket: MockSocket): z.infer<typeof WireEnvelopeSchema>[] {
  return socket.sent.filter((data) => typeof data === "string").map(parseSentEnvelope);
}

function sentSessionMessages(socket: MockSocket) {
  return sentEnvelopes(socket).map((envelope) => envelope.message);
}

function sentServerInfoEnvelopes(socket: MockSocket): z.infer<typeof WireEnvelopeSchema>[] {
  return sentEnvelopes(socket).filter(
    (envelope) => parseServerInfoStatusPayload(envelope.message?.payload) !== null,
  );
}

function sentBinaryFrames(socket: MockSocket): Uint8Array[] {
  return socket.sent.map(asUint8Array).filter((frame): frame is Uint8Array => frame !== null);
}

function sentTerminalFrames(
  socket: MockSocket,
): NonNullable<ReturnType<typeof decodeTerminalStreamFrame>>[] {
  return sentBinaryFrames(socket)
    .map(decodeTerminalStreamFrame)
    .filter(
      (frame): frame is NonNullable<ReturnType<typeof decodeTerminalStreamFrame>> => frame !== null,
    );
}

const BinaryFrameSchema = z.object({
  kind: z.literal("terminal"),
  frame: z.object({
    opcode: z.number(),
    slot: z.number(),
    payload: z.instanceof(Uint8Array),
  }),
});

class MockSocket {
  readyState = 1;
  bufferedAmount = 0;
  sent: unknown[] = [];
  private listeners = new Map<string, SocketListener[]>();

  on(event: "message" | "close" | "error", listener: SocketListener): void {
    const handlers = this.listeners.get(event) ?? [];
    handlers.push(listener);
    this.listeners.set(event, handlers);
  }

  once(event: "close" | "error", listener: SocketListener): void {
    const wrapped: SocketListener = (...args) => {
      this.off(event, wrapped);
      listener(...args);
    };
    this.on(event, wrapped);
  }

  send(data: unknown): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.readyState = 3;
    this.emit("close", code ?? 1000, reason ?? "");
  }

  emit(event: "message" | "close" | "error", ...args: unknown[]): void {
    const handlers = this.listeners.get(event) ?? [];
    for (const handler of handlers.slice()) {
      handler(...args);
    }
  }

  private off(event: "close" | "error", listener: SocketListener): void {
    const handlers = this.listeners.get(event) ?? [];
    this.listeners.set(
      event,
      handlers.filter((handler) => handler !== listener),
    );
  }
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

function createServer(options?: {
  speechReadiness?: SpeechReadinessSnapshot | null;
  logger?: ReturnType<typeof createLogger>;
  startPaused?: boolean;
  httpServer?: HTTPServer;
  auth?: { password?: string; localCredential: () => string | null };
}) {
  const speechReadiness = options?.speechReadiness ?? null;
  const daemonConfigStore = {
    onApply: vi.fn(() => () => {}),
    onChange: vi.fn(() => () => {}),
  };
  const logger = options?.logger ?? createLogger();
  return new VoiceAssistantWebSocketServer(
    options?.httpServer ?? createStub<HTTPServer>({}),
    createStub<pino.Logger>(logger),
    "srv_test",
    createStub<AgentManager>({
      subscribe: vi.fn(() => () => {}),
      onStop: () => () => {},
      setQueuedFollowUpHook: vi.fn(),
      releasePendingTurnClaim: vi.fn(),
      setAgentAttentionCallback: vi.fn(),
      setNativeMessageReceipts: vi.fn(),
      getAgent: vi.fn(() => null),
      getMetricsSnapshot: vi.fn(() => ({
        totalAgents: 0,
        idleAgents: 0,
        runningAgents: 0,
        pendingPermissionAgents: 0,
        erroredAgents: 0,
      })),
    }),
    createStub<AgentStorage>({}),
    createStub<DownloadTokenStore>({}),
    "/tmp/paseo-test",
    createStub<DaemonConfigStore>(daemonConfigStore),
    null,
    { allowedOrigins: new Set(), startPaused: options?.startPaused },
    createWorkspaceAutoNameStub(),
    createWorkspaceRuntimeStore(),
    options?.auth,
    speechReadiness
      ? {
          resolveStt: () => null,
          resolveSttLanguage: () => "en",
          resolveTts: () => null,
          resolveTurnDetection: () => null,
          resolveDictationStt: () => null,
          resolveDictationSttLanguage: () => "en",
          getReadiness: () => speechReadiness,
          onReadinessChange: vi.fn(() => () => {}),
          start: vi.fn(),
          stop: vi.fn(),
          ready: Promise.resolve(),
        }
      : undefined,
    undefined,
    undefined,
    TEST_DAEMON_VERSION,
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
    undefined,
    createProviderSnapshotManagerStub().manager,
  );
}

function createReadySpeechReadinessSnapshot(): SpeechReadinessSnapshot {
  return {
    generatedAt: "2026-02-14T00:00:00.000Z",
    requiredLocalModelIds: [],
    missingLocalModelIds: [],
    download: {
      inProgress: false,
      error: null,
    },
    dictation: {
      enabled: true,
      available: true,
      reasonCode: "ready",
      message: "Dictation is ready.",
      retryable: false,
      missingModelIds: [],
    },
    realtimeVoice: {
      enabled: true,
      available: true,
      reasonCode: "ready",
      message: "Realtime voice is ready.",
      retryable: false,
      missingModelIds: [],
    },
    voiceFeature: {
      enabled: true,
      available: true,
      reasonCode: "ready",
      message: "Voice features are ready.",
      retryable: false,
      missingModelIds: [],
    },
  };
}

function createDownloadInProgressSpeechReadinessSnapshot(): SpeechReadinessSnapshot {
  return {
    generatedAt: "2026-02-14T00:00:00.000Z",
    requiredLocalModelIds: ["parakeet-tdt-0.6b-v2-int8"],
    missingLocalModelIds: ["parakeet-tdt-0.6b-v2-int8"],
    download: {
      inProgress: true,
      error: null,
    },
    dictation: {
      enabled: true,
      available: false,
      reasonCode: "stt_unavailable",
      message: "Dictation is unavailable: speech-to-text service is not ready.",
      retryable: false,
      missingModelIds: [],
    },
    realtimeVoice: {
      enabled: true,
      available: false,
      reasonCode: "stt_unavailable",
      message: "Realtime voice is unavailable: speech-to-text service is not ready.",
      retryable: false,
      missingModelIds: [],
    },
    voiceFeature: {
      enabled: true,
      available: false,
      reasonCode: "model_download_in_progress",
      message:
        "Voice features are unavailable while models download in the background (parakeet-tdt-0.6b-v2-int8).",
      retryable: true,
      missingModelIds: ["parakeet-tdt-0.6b-v2-int8"],
    },
  };
}

function createHelloMessage(
  clientId: string,
  options?: { capabilities?: Record<string, boolean> },
) {
  return {
    type: "hello" as const,
    clientId,
    clientType: "cli" as const,
    protocolVersion: 1,
    ...(options?.capabilities ? { capabilities: options.capabilities } : {}),
  };
}

function createDirectRequest(
  remoteAddress: string | null = "127.0.0.1",
  extraHeaders?: Record<string, string>,
) {
  return {
    headers: {
      host: "localhost:6767",
      origin: "http://localhost:6767",
      "user-agent": "vitest",
      ...extraHeaders,
    },
    socket: remoteAddress !== null ? { remoteAddress } : {},
    url: "/ws",
  };
}

async function attachRelayAndHello(params: {
  server: VoiceAssistantWebSocketServer;
  socket: MockSocket;
  clientId: string;
}) {
  await params.server.attachExternalSocket(params.socket, {
    transport: "relay",
    admission: deviceAdmission,
  });
  params.socket.emit("message", JSON.stringify(createHelloMessage(params.clientId)));
  await vi.waitFor(() => expect(params.socket.sent.length).toBeGreaterThan(0));
  const envelope = parseSentEnvelope(params.socket.sent[0]);
  expect(envelope.type).toBe("session");
  const serverInfo = parseServerInfoStatusPayload(envelope.message?.payload);
  expect(envelope.message?.type).toBe("status");
  expect(serverInfo).not.toBeNull();
  return serverInfo!;
}

async function attachDirectAndHello(params: {
  server: VoiceAssistantWebSocketServer;
  socket: MockSocket;
  clientId: string;
}) {
  await asInternals<WebSocketServerInternals>(params.server).attachSocket(
    params.socket,
    createDirectRequest(),
  );
  params.socket.emit("message", JSON.stringify(createHelloMessage(params.clientId)));
  await vi.waitFor(() => expect(params.socket.sent.length).toBeGreaterThan(0));
  const envelope = parseSentEnvelope(params.socket.sent[0]);
  expect(envelope.type).toBe("session");
  const serverInfo = parseServerInfoStatusPayload(envelope.message?.payload);
  expect(envelope.message?.type).toBe("status");
  expect(serverInfo).not.toBeNull();
  return serverInfo!;
}

function holdNextSessionMessage(session: (typeof sessionMock.instances)[number]): {
  finish: () => void;
} {
  let finish = () => {};
  session.handleMessage.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  return {
    finish: () => finish(),
  };
}

function holdSessionCleanup(session: (typeof sessionMock.instances)[number]): {
  finish: () => void;
} {
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  session.cleanup.mockImplementationOnce(() => pending);
  return { finish };
}

const PLUGIN_DENIAL: Record<string, string> = {
  "daemon.set_relay_endpoint.request": "Use a local owner connection to change the relay address",
  "daemon.pairing.invite.request": "This device may not invite new devices to this Mac",
  "daemon.pairing.invite.allow.request": "Choose who can invite devices from this Mac",
};

describe("relay external socket reconnect behavior", () => {
  test("refuses relay endpoint changes from a device despite daemon.manage", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({ server, socket, clientId: "cid-endpoint" });
    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "daemon.set_relay_endpoint.request",
          requestId: "endpoint-denial",
          endpoint: "hostile.example.com:443",
        },
      }),
    );
    await Promise.resolve();
    const replies = sentEnvelopes(socket);
    expect(
      replies.some(
        (reply) =>
          reply.type === "session" &&
          reply.message.type === "rpc_error" &&
          reply.message.payload.requestId === "endpoint-denial",
      ),
    ).toBe(true);
    expect(sessionMock.instances[0].handleMessage).not.toHaveBeenCalled();
    await server.close();
  });
  test.each([
    { type: "daemon.get_pairing_offer.request" },
    { type: "daemon.list_paired_devices.request" },
    { type: "daemon.revoke_paired_device.request", deviceId: "dev_AAAAAAAAAAAAAAAA" },
    { type: "daemon.set_relay_endpoint.request", endpoint: "relay.example.com:443" },
    { type: "daemon.pairing.invite.request" },
    { type: "daemon.pairing.invite.allow.request", deviceId: "dev_AAAAAAAAAAAAAAAA", allow: true },
  ])("refuses plugin service RPC $type", async (rpc) => {
    // These RPCs must be denied before storage; do not touch the shared mock home.
    const list = vi.spyOn(DeviceRegistry.prototype, "list").mockReturnValue([]);
    const revoke = vi.spyOn(DeviceRegistry.prototype, "revoke").mockResolvedValue(undefined);
    const server = createServer();
    const socket = new MockSocket();
    const attachment = await server.attachPluginSocket("pairing-test", socket);
    socket.emit("message", JSON.stringify(createHelloMessage("plugin:pairing-test")));
    socket.emit(
      "message",
      JSON.stringify({ type: "session", message: { ...rpc, requestId: "plugin-denied" } }),
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(sessionMock.instances[0].handleMessage).not.toHaveBeenCalled();
    const denial = sentEnvelopes(socket).find(
      (reply) =>
        reply.type === "session" &&
        reply.message.type === "rpc_error" &&
        reply.message.payload.requestId === "plugin-denied",
    );
    expect(denial).toMatchObject({
      message: {
        payload: {
          error: PLUGIN_DENIAL[rpc.type] ?? "Pair new devices from this Mac",
        },
      },
    });
    expect(list).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();
    socket.emit("close", 1000, "done");
    await attachment.closed;
    await server.close();
    list.mockRestore();
    revoke.mockRestore();
  });
  // Pair once, see every Mac: a device may ask for an invite only when this Mac's owner allowed it, and a device
  // can never grant that itself.
  async function inviteFromDevice(canInvite: boolean, rpc: Record<string, unknown>) {
    const can = vi.spyOn(DeviceRegistry.prototype, "canInvite").mockReturnValue(canInvite);
    const set = vi.spyOn(DeviceRegistry.prototype, "setInvites").mockReturnValue(undefined);
    inviteOffer.generate.mockClear();
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({ server, socket, clientId: `cid-invite-${String(canInvite)}` });
    socket.emit(
      "message",
      JSON.stringify({ type: "session", message: { ...rpc, requestId: "invite" } }),
    );
    for (let i = 0; i < 6; i++) await Promise.resolve();
    const reply = sentEnvelopes(socket).find(
      (r) =>
        r.type === "session" &&
        (r.message.payload as { requestId?: string })?.requestId === "invite",
    );
    await server.close();
    // Snapshot the calls: mockRestore() clears them.
    const result = {
      reply,
      canCalls: [...can.mock.calls],
      setCalls: [...set.mock.calls],
      handled: sessionMock.instances[0].handleMessage,
    };
    can.mockRestore();
    set.mockRestore();
    return result;
  }
  test("refuses a pairing invite from a device the owner has not allowed", async () => {
    const { reply, canCalls, handled } = await inviteFromDevice(false, {
      type: "daemon.pairing.invite.request",
    });
    expect(canCalls).toEqual([[deviceAdmission.deviceId]]);
    expect(reply).toMatchObject({
      message: {
        type: "rpc_error",
        payload: { error: "This device may not invite new devices to this Mac" },
      },
    });
    expect(inviteOffer.generate).not.toHaveBeenCalled();
    expect(handled).not.toHaveBeenCalled();
  });
  test("gives an allowed device a fresh short-lived offer for a new device", async () => {
    const { reply } = await inviteFromDevice(true, { type: "daemon.pairing.invite.request" });
    expect(reply).toMatchObject({
      message: {
        type: "daemon.pairing.invite.response",
        payload: { url: "fulcra://pair#offer=invite" },
      },
    });
    expect(inviteOffer.generate).toHaveBeenCalledOnce();
    expect(inviteOffer.generate.mock.calls[0]?.[0]).toMatchObject({
      pairingOfferTtlSeconds: 300,
      includeQr: false,
    });
  });
  test("a device can never allow invites, even for itself", async () => {
    const { reply, setCalls } = await inviteFromDevice(true, {
      type: "daemon.pairing.invite.allow.request",
      deviceId: deviceAdmission.deviceId,
      allow: true,
    });
    expect(reply).toMatchObject({
      message: {
        type: "rpc_error",
        payload: { error: "Choose who can invite devices from this Mac" },
      },
    });
    expect(setCalls).toEqual([]);
  });
  // U7: accounts.manage is granted, and its audit read, only by this Mac's owner; a device can never do either.
  test("accounts-manage: a device can never allow account management or read its audit, even for itself", async () => {
    const set = vi
      .spyOn(DeviceRegistry.prototype, "setAccountsManage")
      .mockResolvedValue(undefined);
    const audit = vi.spyOn(AccountActionsAudit.prototype, "list");
    try {
      for (const [rpc, error] of [
        [
          {
            type: "daemon.pairing.accounts_manage.allow.request",
            deviceId: deviceAdmission.deviceId,
            allow: true,
          },
          "Choose which devices can manage accounts from this Mac",
        ],
        [
          { type: "daemon.accounts_audit.list.request" },
          "Only this Mac's owner can see account activity",
        ],
      ] as const) {
        const { reply } = await inviteFromDevice(true, rpc);
        expect(reply).toMatchObject({ message: { type: "rpc_error", payload: { error } } });
      }
      expect(set).not.toHaveBeenCalled();
      expect(audit).not.toHaveBeenCalled();
    } finally {
      set.mockRestore();
      audit.mockRestore();
    }
  });
  test("accounts-manage: this Mac's owner allows it, sees it on the device list, and reads the audit", async () => {
    const set = vi
      .spyOn(DeviceRegistry.prototype, "setAccountsManage")
      .mockResolvedValue(undefined);
    const has = vi.spyOn(DeviceRegistry.prototype, "hasAccountsManage").mockReturnValue(true);
    const list = vi.spyOn(DeviceRegistry.prototype, "list").mockReturnValue([
      {
        deviceId: "dev_AAAAAAAAAAAAAAAA",
        publicKeyB64: "key",
        name: "Phone",
        createdAt: "2026-09-29T00:00:00.000Z",
        lastSeenAt: null,
        permissions: [],
      },
    ]);
    const audit = vi.spyOn(AccountActionsAudit.prototype, "list").mockReturnValue([
      {
        at: "2026-09-30T01:00:00.000Z",
        deviceId: "dev_AAAAAAAAAAAAAAAA",
        action: "switch",
        accountLabel: "Work",
      },
    ]);
    const server = createServer();
    const socket = new MockSocket();
    try {
      await asInternals<WebSocketServerInternals>(server).attachSocket(
        socket,
        createDirectRequest(),
      );
      socket.emit(
        "message",
        JSON.stringify(
          createHelloMessage("owner-app", { capabilities: { owned_subscriptions: true } }),
        ),
      );
      await vi.waitFor(() => expect(sentServerInfoEnvelopes(socket)).toHaveLength(1));
      await vi.waitFor(() => expect(sentServerInfoEnvelopes(socket)).toHaveLength(1));
      const send = (message: Record<string, unknown>) =>
        socket.emit("message", JSON.stringify({ type: "session", message }));
      send({
        type: "daemon.pairing.accounts_manage.allow.request",
        requestId: "am-1",
        deviceId: "dev_AAAAAAAAAAAAAAAA",
        allow: true,
      });
      send({ type: "daemon.list_paired_devices.request", requestId: "list-1" });
      send({ type: "daemon.accounts_audit.list.request", requestId: "audit-1" });
      await vi.waitFor(() => {
        const replies = sentSessionMessages(socket);
        expect(replies).toContainEqual(
          expect.objectContaining({
            type: "daemon.pairing.accounts_manage.allow.response",
            payload: { requestId: "am-1", deviceId: "dev_AAAAAAAAAAAAAAAA", allow: true },
          }),
        );
        expect(replies).toContainEqual(
          expect.objectContaining({
            type: "daemon.list_paired_devices.response",
            payload: expect.objectContaining({
              devices: [
                expect.objectContaining({ deviceId: "dev_AAAAAAAAAAAAAAAA", accountsManage: true }),
              ],
            }),
          }),
        );
        expect(replies).toContainEqual(
          expect.objectContaining({
            type: "daemon.accounts_audit.list.response",
            payload: {
              requestId: "audit-1",
              entries: [
                {
                  at: "2026-09-30T01:00:00.000Z",
                  deviceId: "dev_AAAAAAAAAAAAAAAA",
                  deviceName: "Phone",
                  action: "switch",
                  accountLabel: "Work",
                },
              ],
            },
          }),
        );
      });
      expect(set).toHaveBeenCalledWith("dev_AAAAAAAAAAAAAAAA", true, expect.any(Function));
    } finally {
      socket.emit("close", 1000, "done");
      await server.close();
      set.mockRestore();
      has.mockRestore();
      list.mockRestore();
      audit.mockRestore();
    }
  });
  // L42: a modern client's socket drops any session message without the request's delivery proof, so replies
  // sent straight to the socket left `devices list` (and the pairing modal's device list) waiting forever.
  test("answers a modern local owner's pairing and invite RPCs, replies and errors alike", async () => {
    const setInvites = vi.spyOn(DeviceRegistry.prototype, "setInvites").mockReturnValue(undefined);
    const list = vi.spyOn(DeviceRegistry.prototype, "list").mockReturnValue([
      {
        deviceId: "dev_AAAAAAAAAAAAAAAA",
        publicKeyB64: "key",
        name: "Phone",
        createdAt: "2026-09-29T00:00:00.000Z",
        lastSeenAt: null,
        permissions: [],
      },
    ]);
    const server = createServer();
    const socket = new MockSocket();
    await asInternals<WebSocketServerInternals>(server).attachSocket(socket, createDirectRequest());
    socket.emit(
      "message",
      JSON.stringify(
        createHelloMessage("owner-app", { capabilities: { owned_subscriptions: true } }),
      ),
    );
    await vi.waitFor(() => expect(sentServerInfoEnvelopes(socket)).toHaveLength(1));
    const send = (message: Record<string, unknown>) =>
      socket.emit("message", JSON.stringify({ type: "session", message }));
    send({ type: "daemon.list_paired_devices.request", requestId: "list-1" });
    // The test config store cannot set a relay address, so this request fails inside the handler.
    send({
      type: "daemon.set_relay_endpoint.request",
      requestId: "relay-1",
      endpoint: "relay.example.com:443",
    });
    send({
      type: "daemon.pairing.invite.allow.request",
      requestId: "allow-1",
      deviceId: "dev_AAAAAAAAAAAAAAAA",
      allow: true,
    });
    await vi.waitFor(() => {
      const replies = sentSessionMessages(socket);
      expect(replies).toContainEqual(
        expect.objectContaining({
          type: "daemon.pairing.invite.allow.response",
          payload: expect.objectContaining({ requestId: "allow-1", allow: true }),
        }),
      );
      expect(replies).toContainEqual(
        expect.objectContaining({
          type: "daemon.list_paired_devices.response",
          payload: expect.objectContaining({
            requestId: "list-1",
            devices: [
              expect.objectContaining({ deviceId: "dev_AAAAAAAAAAAAAAAA", connected: false }),
            ],
          }),
        }),
      );
      expect(replies).toContainEqual(
        expect.objectContaining({
          type: "rpc_error",
          payload: expect.objectContaining({
            requestId: "relay-1",
            requestType: "daemon.set_relay_endpoint.request",
          }),
        }),
      );
    });
    socket.emit("close", 1000, "done");
    await server.close();
    list.mockRestore();
    setInvites.mockRestore();
  });
  test("closes only a hello socket when post-admission setup throws", async () => {
    const server = createServer();
    class ThrowOnceSocket extends MockSocket {
      private firstClose = true;
      override close(code?: number, reason?: string): void {
        if (this.firstClose) {
          this.firstClose = false;
          throw new Error("socket close failed during hello");
        }
        super.close(code, reason);
      }
    }
    const failed = new ThrowOnceSocket();
    const relayMetadata = { transport: "relay", admission: deviceAdmission } as const;
    try {
      await server.attachExternalSocket(failed, relayMetadata);
      failed.emit("message", JSON.stringify(createHelloMessage("plugin:not-a-plugin")));
      await vi.waitFor(() => expect(failed.readyState).toBe(3));
      const initiallyFailed = new ThrowOnceSocket();
      await server.attachExternalSocket(
        initiallyFailed,
        relayMetadata,
        undefined,
        createHelloMessage("plugin:initially-invalid"),
      );
      await vi.waitFor(() => expect(initiallyFailed.readyState).toBe(3));
      const healthy = new MockSocket();
      await attachRelayAndHello({ server, socket: healthy, clientId: "still-running" });
    } finally {
      await server.close();
    }
  });

  test("does not log malformed pre-admission credential frames", async () => {
    const logger = createLogger();
    const server = createServer({ logger });
    const socket = new MockSocket();
    try {
      await server.attachExternalSocket(socket, { transport: "relay", admission: deviceAdmission });
      socket.emit("message", '{"type":"hello","auth":{"kind":"password","password":"log-secret"},');
      await vi.waitFor(() => expect(socket.readyState).toBe(3));
      expect(JSON.stringify(logger.error.mock.calls)).not.toContain("log-secret");
    } finally {
      await server.close();
    }
  });

  test("refuses anonymous relay admission", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await server.attachExternalSocket(socket, { transport: "relay" });
    expect(socket.readyState).toBe(3);
    expect(sessionMock.instances).toHaveLength(0);
    await server.close();
  });
<<<<<<< HEAD
  test("revocation immediately detaches a live device socket", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({ server, socket, clientId: "cid-revoke" });
    expect(sessionMock.instances[0].getPermissions()).not.toContain("access.manage");
    expect(sessionMock.instances[0].getPermissions()).not.toContain("command-centre.manage");
    server.closeDeviceSockets(deviceAdmission.deviceId);
    expect(socket.readyState).toBe(3);
    expect(sessionMock.instances[0].cleanup).toHaveBeenCalledOnce();
    expect(sessionMock.instances[0].revokeManagementSource).toHaveBeenCalledWith(socket);
    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: { type: "daemon.get_pairing_offer.request", requestId: "late" },
      }),
    );
    expect(sessionMock.instances[0].handleMessage).not.toHaveBeenCalled();
    await server.close();
  });

  test("revocation cleans a disconnected principal without waiting for reconnect grace", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({ server, socket, clientId: "cid-revoke-disconnected" });
    socket.emit("close", 1006, "network lost");
    expect(sessionMock.instances[0].cleanup).not.toHaveBeenCalled();
    server.closeDeviceSockets(deviceAdmission.deviceId);
    expect(sessionMock.instances[0].cleanup).toHaveBeenCalledOnce();
    await server.close();
  });

=======

  test("rejects localCredential on relay and non-loopback direct transports while admitting loopback and local IPC", async () => {
    const protectedServer = createServer({
      auth: {
        password: "$2b$12$OLxyuuP9uLK30Uzc4wQX0O6liuU/Q1t5P2b0Ebf36mULvpVK3DRZW",
        localCredential: () => "local-token",
      },
    });
    const passwordlessServer = createServer({
      auth: {
        localCredential: () => "local-token",
      },
    });
    const tcpProtectedServer = createServer({
      httpServer: createStub<HTTPServer>({
        address: () => ({ address: "127.0.0.1", family: "IPv4", port: 6767 }),
      }),
      auth: {
        password: "$2b$12$OLxyuuP9uLK30Uzc4wQX0O6liuU/Q1t5P2b0Ebf36mULvpVK3DRZW",
        localCredential: () => "local-token",
      },
    });
    try {
      const helloWithLocalCredential = (clientId: string) =>
        JSON.stringify({
          ...createHelloMessage(clientId),
          auth: { kind: "localCredential", token: "local-token" },
        });

      // Relay transport is rejected on both password-protected and passwordless daemons.
      for (const [label, server] of [
        ["protected", protectedServer],
        ["passwordless", passwordlessServer],
      ] as const) {
        const relaySocket = new MockSocket();
        await server.attachExternalSocket(relaySocket, { transport: "relay" });
        relaySocket.emit("message", helloWithLocalCredential(`relay-${label}`));
        await vi.waitFor(() => expect(relaySocket.readyState).toBe(3));
        expect(sentServerInfoEnvelopes(relaySocket)).toHaveLength(0);
        expect(relaySocket.sent).toContain(
          JSON.stringify({
            type: "hello.rejected",
            reason: "incorrect_password",
            accepts: label === "protected" ? ["password"] : [],
          }),
        );
      }

      // Non-loopback direct TCP peers are rejected on both password-protected and passwordless daemons.
      for (const [label, server] of [
        ["protected", protectedServer],
        ["passwordless", passwordlessServer],
      ] as const) {
        const remoteTcpSocket = new MockSocket();
        await asInternals<WebSocketServerInternals>(server).attachSocket(
          remoteTcpSocket,
          createDirectRequest("192.168.1.50"),
        );
        remoteTcpSocket.emit("message", helloWithLocalCredential(`remote-tcp-${label}`));
        await vi.waitFor(() => expect(remoteTcpSocket.readyState).toBe(3));
        expect(sentServerInfoEnvelopes(remoteTcpSocket)).toHaveLength(0);
        expect(remoteTcpSocket.sent).toContain(
          JSON.stringify({
            type: "hello.rejected",
            reason: "incorrect_password",
            accepts: label === "protected" ? ["password"] : [],
          }),
        );
      }

      // A TCP listener with an unavailable remoteAddress must not be classified as local IPC.
      const unavailablePeerSocket = new MockSocket();
      await asInternals<WebSocketServerInternals>(tcpProtectedServer).attachSocket(
        unavailablePeerSocket,
        createDirectRequest(null),
      );
      unavailablePeerSocket.emit("message", helloWithLocalCredential("tcp-missing-peer"));
      await vi.waitFor(() => expect(unavailablePeerSocket.readyState).toBe(3));
      expect(sentServerInfoEnvelopes(unavailablePeerSocket)).toHaveLength(0);

      // Same-machine reverse-proxied requests forwarding remote clients are rejected.
      for (const [label, server] of [
        ["protected", protectedServer],
        ["passwordless", passwordlessServer],
      ] as const) {
        for (const [headerName, headerValue] of [
          ["x-forwarded-for", "203.0.113.9"],
          ["forwarded", "for=203.0.113.9;proto=https"],
        ] as const) {
          const proxiedSocket = new MockSocket();
          await asInternals<WebSocketServerInternals>(server).attachSocket(
            proxiedSocket,
            createDirectRequest("127.0.0.1", { [headerName]: headerValue }),
          );
          proxiedSocket.emit("message", helloWithLocalCredential(`proxied-${label}-${headerName}`));
          await vi.waitFor(() => expect(proxiedSocket.readyState).toBe(3));
          expect(sentServerInfoEnvelopes(proxiedSocket)).toHaveLength(0);
          expect(proxiedSocket.sent).toContain(
            JSON.stringify({
              type: "hello.rejected",
              reason: "incorrect_password",
              accepts: label === "protected" ? ["password"] : [],
            }),
          );
        }
      }

      // Loopback IPv4, IPv6, IPv4-mapped IPv6, and local IPC (Unix socket / named pipe) succeed.
      for (const [label, remoteAddress] of [
        ["ipv4-loopback", "127.0.0.1"],
        ["ipv6-loopback", "::1"],
        ["ipv4-mapped-loopback", "::ffff:127.0.0.1"],
        ["local-ipc", null],
      ] as const) {
        const localSocket = new MockSocket();
        await asInternals<WebSocketServerInternals>(protectedServer).attachSocket(
          localSocket,
          createDirectRequest(remoteAddress),
        );
        localSocket.emit("message", helloWithLocalCredential(`local-${label}`));
        await vi.waitFor(() => expect(sentServerInfoEnvelopes(localSocket)).toHaveLength(1));
        const info = parseServerInfoStatusPayload(
          sentServerInfoEnvelopes(localSocket)[0]?.message?.payload,
        );
        expect(info?.localCredentialAuth).toBe(true);
      }
    } finally {
      await protectedServer.close();
      await passwordlessServer.close();
      await tcpProtectedServer.close();
    }
  });
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  beforeEach(() => {
    sessionMock.instances.length = 0;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("keeps the same session when relay reconnects within grace window", async () => {
    const server = createServer();
    const clientId = "cid-relay-reconnect";

    const socket1 = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: socket1,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];

    socket1.emit("close", 1006, "");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(session.cleanup).not.toHaveBeenCalled();

    const socket2 = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: socket2,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(20_000);
    expect(session.cleanup).not.toHaveBeenCalled();

    await server.close();
  });

  test("gives every plugin socket an exclusively owned session and cleans it immediately", async () => {
    const server = createServer();
    const firstSocket = new MockSocket();
    const firstAttachment = await server.attachPluginSocket("exclusive", firstSocket);
    firstSocket.emit("message", JSON.stringify(createHelloMessage("plugin:exclusive")));

    const secondSocket = new MockSocket();
    const secondAttachment = await server.attachPluginSocket("exclusive", secondSocket);
    secondSocket.emit("message", JSON.stringify(createHelloMessage("plugin:exclusive")));

    await vi.waitFor(() => expect(sessionMock.instances).toHaveLength(2));
    firstSocket.emit("close", 1000, "plugin stopped");
    await firstAttachment.closed;
    expect(sessionMock.instances[0]?.cleanup).toHaveBeenCalledOnce();
    expect(sessionMock.instances[1]?.cleanup).not.toHaveBeenCalled();

    secondSocket.emit("close", 1000, "plugin stopped");
    await secondAttachment.closed;
    expect(sessionMock.instances[1]?.cleanup).toHaveBeenCalledOnce();
    await server.close();
  });

  test("keeps a plugin socket whose heartbeat stalls past the application lease", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await server.attachPluginSocket("stalled", socket);
    socket.emit("message", JSON.stringify(createHelloMessage("plugin:stalled")));
    await vi.waitFor(() => expect(sentServerInfoEnvelopes(socket)).toHaveLength(1));
    socket.emit("message", JSON.stringify({ type: "ping" }));

    // Event loop starved past the lease: no further ping arrives.
    await vi.advanceTimersByTimeAsync(APPLICATION_SOCKET_LEASE_MS * 2);

    expect(socket.readyState).toBe(1);
    await server.close();
  });

  test("still reaps an ordinary socket whose heartbeat stalls past the application lease", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({ server, socket, clientId: "cid-stalled" });
    socket.emit("message", JSON.stringify({ type: "ping" }));

    await vi.advanceTimersByTimeAsync(APPLICATION_SOCKET_LEASE_MS * 2);

    expect(socket.readyState).toBe(3);
    await server.close();
  });

  test("rejects ordinary sockets that claim the reserved plugin client id", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await server.attachExternalSocket(socket, { transport: "relay", admission: deviceAdmission });
    socket.emit("message", JSON.stringify(createHelloMessage("plugin:not-a-plugin")));

    await vi.waitFor(() => expect(socket.readyState).toBe(3));
    expect(sessionMock.instances).toHaveLength(0);
    await server.close();
  });

  test("passes hello capabilities through to the created session", async () => {
    const server = createServer();
    const socket = new MockSocket();

    await asInternals<WebSocketServerInternals>(server).attachSocket(socket, createDirectRequest());
    socket.emit(
      "message",
      JSON.stringify(
        createHelloMessage("client-capabilities", {
          capabilities: { [CLIENT_CAPS.reasoningMergeEnum]: true },
        }),
      ),
    );
    await vi.waitFor(() => expect(sessionMock.instances).toHaveLength(1));
    const session = sessionMock.instances[0];
    expect(session.args.clientCapabilities).toEqual({
      [CLIENT_CAPS.reasoningMergeEnum]: true,
    });

    await server.close();
  });

  test("rejects sockets attached after shutdown begins", async () => {
    const server = createServer();
    const existingSocket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: existingSocket,
      clientId: "existing-client",
    });

    const heldCleanup = holdSessionCleanup(sessionMock.instances[0]);
    const closePromise = server.close();

    const lateSocket = new MockSocket();
    try {
      await server.attachExternalSocket(lateSocket, {
        transport: "relay",
        admission: deviceAdmission,
      });
      lateSocket.emit("message", JSON.stringify(createHelloMessage("late-client")));

      expect({
        readyState: lateSocket.readyState,
        sessionCount: sessionMock.instances.length,
      }).toEqual({
        readyState: 3,
        sessionCount: 1,
      });
    } finally {
      heldCleanup.finish();
      await closePromise;
    }
  });

  test("controller service uses the reserved plugin identity through the real hello boundary", async () => {
    const server = createServer({ startPaused: true });
    const frames: unknown[] = [];
    const revoke = vi.fn();
    const service = await createControllerService(server, {
      epoch: "11111111-1111-4111-8111-111111111111",
      emit: (frame) => frames.push(frame),
      revoke,
    });
    try {
      service.ready();
      expect(revoke).not.toHaveBeenCalled();
      expect(sessionMock.instances).toHaveLength(1);
      expect(frames).toContainEqual(expect.objectContaining({ type: "daemon-open" }));
    } finally {
      service.close();
      await server.close();
    }
  });

  test("accepts plugin startup sessions while application sessions remain paused", async () => {
    const server = createServer({ startPaused: true });
    const applicationSocket = new MockSocket();
    await server.attachExternalSocket(applicationSocket, {
      transport: "relay",
      admission: deviceAdmission,
    });
    expect(applicationSocket.readyState).toBe(3);

    const pluginSocket = new MockSocket();
    const attachment = await server.attachPluginSocket("startup", pluginSocket);
    pluginSocket.emit("message", JSON.stringify(createHelloMessage("plugin:startup")));
    await vi.waitFor(() => expect(sessionMock.instances).toHaveLength(1));

    server.beginAcceptingConnections();
    const readySocket = new MockSocket();
    await attachRelayAndHello({ server, socket: readySocket, clientId: "ready-client" });
    expect(sessionMock.instances).toHaveLength(2);

    pluginSocket.emit("close", 1000, "done");
    await attachment.closed;
    await server.close();
  });

  test("closes pending connection when hello timeout elapses", async () => {
    const server = createServer();

    const socket = new MockSocket();
    let closeCode: number | null = null;
    let closeReason = "";
    socket.on("close", (code: unknown, reason: unknown) => {
      closeCode = typeof code === "number" ? code : null;
      closeReason = typeof reason === "string" ? reason : "";
    });

    await asInternals<WebSocketServerInternals>(server).attachSocket(socket, createDirectRequest());
    await vi.advanceTimersByTimeAsync(15_000);

    expect(closeCode).toBe(4001);
    expect(closeReason).toBe("Hello timeout");
    expect(sessionMock.instances).toHaveLength(0);

    await server.close();
  });

  test("returns server_info when clientId reconnects with existing session", async () => {
    const server = createServer();
    const clientId = "cid-resume-flag";

    const firstSocket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: firstSocket,
      clientId,
    });

    firstSocket.emit("close", 1006, "");
    await vi.advanceTimersByTimeAsync(1_000);

    const secondSocket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: secondSocket,
      clientId,
    });

    await server.close();
  });

  test("returns server_info for distinct clientIds", async () => {
    const server = createServer();

    const firstSocket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: firstSocket,
      clientId: "cid-new-1",
    });

    const secondSocket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: secondSocket,
      clientId: "cid-new-2",
    });
    expect(sessionMock.instances).toHaveLength(2);

    await server.close();
  });

  test("isolates resumable sessions by principal while sharing hello bootstrap", async () => {
    const server = createServer();
    const clientId = "shared-client-id";
    const ownerSocket = new MockSocket();
    const hubSocket = new MockSocket();

    const ownerInfo = await attachRelayAndHello({ server, socket: ownerSocket, clientId });
    await server.attachExternalSocket(
      hubSocket,
      { transport: "hub", hubDaemonId: "daemon-1" },
      { principalId: "hub:daemon-1", permissions: ["hub.execute"] },
    );
    hubSocket.emit("message", JSON.stringify(createHelloMessage(clientId)));
    await vi.waitFor(() => expect(hubSocket.sent.length).toBeGreaterThan(0));
    const hubEnvelope = parseSentEnvelope(hubSocket.sent[0]);
    const hubInfo = parseServerInfoStatusPayload(hubEnvelope.message?.payload);

    expect(sessionMock.instances).toHaveLength(2);
    expect(ownerInfo.permissions).toEqual(RELAY_DEVICE_DEFAULT_PERMISSIONS);
    expect(hubInfo?.permissions).toEqual(["hub.execute"]);
    await server.close();
  });

  test("L1: a Hub session gets no directRoutes; a paired device gets the list", async () => {
    const server = createServer();
    server.enableDirectDeviceLogin({ daemonKeyPair: {} as never, deviceGate: {} as never });
    const clientId = "route-audience-client";
    const deviceSocket = new MockSocket();
    const hubSocket = new MockSocket();

    const deviceInfo = await attachRelayAndHello({ server, socket: deviceSocket, clientId });
    await server.attachExternalSocket(
      hubSocket,
      { transport: "hub", hubDaemonId: "daemon-1" },
      { principalId: "hub:daemon-1", permissions: ["hub.execute"] },
    );
    hubSocket.emit("message", JSON.stringify(createHelloMessage(clientId)));
    await vi.waitFor(() => expect(hubSocket.sent.length).toBeGreaterThan(0));
    const hubInfo = parseServerInfoStatusPayload(
      parseSentEnvelope(hubSocket.sent[0]).message?.payload,
    );

    expect(deviceInfo.features?.directDeviceLogin).toBe(true);
    expect(Array.isArray(deviceInfo.directRoutes)).toBe(true);
    expect(hubInfo?.directRoutes).toBeUndefined();
    await server.close();
  });

  test("N3: relay off detaches a direct device channel that ignores the close frame", async () => {
    const server = createServer();
    server.enableDirectDeviceLogin({ daemonKeyPair: {} as never, deviceGate: {} as never });
    const socket = new MockSocket();
    await attachRelayAndHello({ server, socket, clientId: "n3-client" });
    // attachDirectDeviceSocket tracks the admitted channel; this test registers it directly.
    asInternals<{ directDeviceChannels: Set<unknown> }>(server).directDeviceChannels.add(socket);
    const session = sessionMock.instances[0];

    server.enableDirectDeviceLogin(null);
    expect(asInternals<{ sessions: Map<unknown, unknown> }>(server).sessions.has(socket)).toBe(
      false,
    );

    // The device sends a request after relay off and never answers the close frame.
    socket.emit(
      "message",
      JSON.stringify({ type: "session", message: { type: "ping", requestId: "late" } }),
    );
    await Promise.resolve();
    expect(session.handleMessage).not.toHaveBeenCalled();
    await server.close();
  });

  test("F3: a direct device channel is tracked only while the raw socket is open, and untracked on close", async () => {
    const server = createServer();
    const internals = asInternals<{
      directDeviceChannels: Set<unknown>;
      trackDirectDeviceChannel: (ws: unknown, channel: unknown) => void;
    }>(server);
    const closedRaw = Object.assign(new EventEmitter(), { readyState: 3, OPEN: 1 });
    const closedChannel = {};
    internals.trackDirectDeviceChannel(closedRaw, closedChannel);
    expect(internals.directDeviceChannels.has(closedChannel)).toBe(false);

    const openRaw = Object.assign(new EventEmitter(), { readyState: 1, OPEN: 1 });
    const openChannel = {};
    internals.trackDirectDeviceChannel(openRaw, openChannel);
    expect(internals.directDeviceChannels.has(openChannel)).toBe(true);
    openRaw.emit("close");
    expect(internals.directDeviceChannels.has(openChannel)).toBe(false);
    await server.close();
  });

  test("F4: a direct device is not admitted when the relay went off or the socket closed during the handshake", async () => {
    const server = createServer();
    const internals = asInternals<{
      directDeviceChannels: Set<unknown>;
      admitDirectDeviceChannel: (ws: unknown, channel: unknown, meta: unknown) => Promise<void>;
    }>(server);
    const open = () => Object.assign(new EventEmitter(), { readyState: 1, OPEN: 1 });
    const meta = { transport: "relay", admission: deviceAdmission };

    // Relay off mid-handshake: login is null.
    const offChannel = new MockSocket();
    expect(() => internals.admitDirectDeviceChannel(open(), offChannel, meta)).toThrow();
    expect(internals.directDeviceChannels.size).toBe(0);
    expect(sessionMock.instances).toHaveLength(0);

    server.enableDirectDeviceLogin({ daemonKeyPair: {} as never, deviceGate: {} as never });
    // Raw socket already closing.
    const closing = Object.assign(new EventEmitter(), { readyState: 2, OPEN: 1 });
    expect(() => internals.admitDirectDeviceChannel(closing, new MockSocket(), meta)).toThrow();
    expect(internals.directDeviceChannels.size).toBe(0);

    // Open and enabled: admitted and tracked.
    const okChannel = new MockSocket();
    await internals.admitDirectDeviceChannel(open(), okChannel, meta);
    expect(internals.directDeviceChannels.has(okChannel)).toBe(true);
    await server.close();
  });

  test("rejects session messages before hello", async () => {
    const server = createServer();
    const socket = new MockSocket();
    let closeCode: number | null = null;
    let closeReason = "";
    socket.on("close", (code: unknown, reason: unknown) => {
      closeCode = typeof code === "number" ? code : null;
      closeReason = typeof reason === "string" ? reason : "";
    });

    await server.attachExternalSocket(socket, { transport: "relay", admission: deviceAdmission });
    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "ping",
        },
      }),
    );
    expect(closeCode).toBe(4002);
    expect(["Invalid hello", "Session message before hello"]).toContain(closeReason);
    expect(sessionMock.instances).toHaveLength(0);

    await server.close();
  });

  test("logs control RPCs with the socket identity", async () => {
    const logger = createLogger();
    const server = createServer({ logger });
    const socket = new MockSocket();

    await server.attachExternalSocket(socket, {
      transport: "relay",
      admission: deviceAdmission,
      relayConnectionId: "relay-conn-1",
    });
    socket.emit("message", JSON.stringify(createHelloMessage("cid-control-log")));
    await vi.waitFor(() => expect(sentServerInfoEnvelopes(socket)).toHaveLength(1));
    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "shutdown_server_request",
          requestId: "shutdown-1",
        },
      }),
    );
    await Promise.resolve();

    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionId: expect.stringMatching(/^conn_/),
        transport: "relay",
        relayConnectionId: "relay-conn-1",
        clientId: "cid-control-log",
        sessionId: "mock-session-id",
        requestType: "shutdown_server_request",
        requestId: "shutdown-1",
        reason: "client_shutdown_rpc",
      }),
      "ws_control_rpc_received",
    );

    await server.close();
  });

  test("responds to top-level ping while provider diagnostic is still running", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-ping-during-provider-diagnostic",
    });

    const session = sessionMock.instances[0];
    const providerDiagnostic = holdNextSessionMessage(session);

    const sentBeforeDiagnostic = socket.sent.length;
    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "provider_diagnostic_request",
          provider: "grok",
          requestId: "slow-provider-diagnostic",
        },
      }),
    );
    await vi.waitFor(() => {
      expect(session.handleMessage).toHaveBeenCalledTimes(1);
    });

    socket.emit("message", JSON.stringify({ type: "ping" }));
    await Promise.resolve();

    expect(sentEnvelopes(socket).slice(sentBeforeDiagnostic)).toContainEqual({ type: "pong" });

    providerDiagnostic.finish();
    await Promise.resolve();
    await server.close();
  });

  test("routes later session requests while provider diagnostic is still running", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-session-request-during-provider-diagnostic",
    });

    const session = sessionMock.instances[0];
    const providerDiagnostic = holdNextSessionMessage(session);

    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "provider_diagnostic_request",
          provider: "grok",
          requestId: "slow-provider-diagnostic",
        },
      }),
    );
    await vi.waitFor(() => {
      expect(session.handleMessage).toHaveBeenCalledTimes(1);
    });

    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "ping",
          requestId: "second-session-request",
          clientSentAt: Date.now(),
        },
      }),
    );
    await vi.waitFor(() => {
      expect(session.handleMessage).toHaveBeenCalledTimes(2);
    });

    providerDiagnostic.finish();
    await Promise.resolve();
    await server.close();
  });

  test("sends rpc_error when an async session request fails", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-session-request-failure",
    });

    const session = sessionMock.instances[0];
    session.handleMessage.mockRejectedValueOnce(new Error("handler exploded"));

    const sentBeforeRequest = socket.sent.length;
    socket.emit(
      "message",
      JSON.stringify({
        type: "session",
        message: {
          type: "provider_diagnostic_request",
          provider: "grok",
          requestId: "failing-provider-diagnostic",
        },
      }),
    );

    await vi.waitFor(() => {
      expect(sentEnvelopes(socket).slice(sentBeforeRequest)).toContainEqual({
        type: "session",
        message: {
          type: "rpc_error",
          payload: {
            requestId: "failing-provider-diagnostic",
            requestType: "provider_diagnostic_request",
            error: "Invalid message: handler exploded",
            code: "invalid_message",
          },
        },
      });
    });

    await server.close();
  });

  test("reuses direct session when same clientId reconnects within grace window", async () => {
    const server = createServer();
    const clientId = "cid-direct-reconnect";

    const socket1 = new MockSocket();
    await attachDirectAndHello({
      server,
      socket: socket1,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];

    socket1.emit("close", 1006, "");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(session.cleanup).not.toHaveBeenCalled();

    const socket2 = new MockSocket();
    await attachDirectAndHello({
      server,
      socket: socket2,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(20_000);
    expect(session.cleanup).not.toHaveBeenCalled();

    await server.close();
  });

  test("never resumes the owner session from a device with the same clientId", async () => {
    const server = createServer();
    const clientId = "cid-switch-path";

    const directSocket = new MockSocket();
    await attachDirectAndHello({
      server,
      socket: directSocket,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];

    const relaySocket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: relaySocket,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(2);

    const before = relaySocket.sent.length;
    const { onMessage } = session.args;
    expect(onMessage).toBeTypeOf("function");
    if (typeof onMessage === "function") {
      onMessage({
        type: "status",
        payload: { status: "ok" },
      });
    }

    expect(directSocket.sent.length).toBeGreaterThan(0);
    expect(relaySocket.sent.length).toBe(before);

    directSocket.emit("close", 1006, "");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(session.cleanup).not.toHaveBeenCalled();

    relaySocket.emit("close", 1006, "");
    await vi.advanceTimersByTimeAsync(90_000);
    expect(session.cleanup).toHaveBeenCalledTimes(1);

    await server.close();
  });

  test("cleans up relay session when reconnect grace expires", async () => {
    const server = createServer();
    const clientId = "cid-relay-grace-expire";

    const socket1 = new MockSocket();
    await attachRelayAndHello({
      server,
      socket: socket1,
      clientId,
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];

    socket1.emit("close", 1006, "");
    await vi.advanceTimersByTimeAsync(90_000);
    expect(session.cleanup).toHaveBeenCalledTimes(1);

    await server.close();
  });

  test("advertises current features in initial server_info", async () => {
    const server = createServer();
    const socket = new MockSocket();

    const serverInfo = await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-stable-project-identity",
    });

    expect(serverInfo.features?.stableProjectIdentity).toBe(true);
    expect(serverInfo.features?.canonicalSubmittedPrompts).toBe(true);
    expect(serverInfo.features?.providersSnapshotCwd).toBe(true);
    expect(serverInfo.features?.daemonToolsConfig).toBe(true);
    expect(serverInfo.features?.hopliteProvider).toBe(false);
    expect(serverInfo.features?.fxProvider).toBe(false);
    expect(serverInfo.features?.pluginLogs).toBe(true);
    expect(serverInfo.features?.pushNotificationPreferences).toBe(true);
    expect(serverInfo.features?.workspaceMarkUnread).toBe(true);
    expect(serverInfo.features?.["terminal-input-mode-replay"]).toBe(true);
    expect(serverInfo.features?.["terminal-size-ownership"]).toBe(true);
    expect(serverInfo.features?.["terminal-palette-ownership"]).toBe(true);
    expect(serverInfo.features?.["terminal-grapheme-widths"]).toBe(true);
    expect(serverInfo.features?.agentMessageQueue).toBe(true);
    expect(serverInfo.features?.agentTurnIdentity).toBeUndefined();
    expect(serverInfo.permissions).toEqual(RELAY_DEVICE_DEFAULT_PERMISSIONS);
    await server.close();
  });

  test("includes voice capabilities in initial server_info when speech readiness exists", async () => {
    const speechReadiness = createReadySpeechReadinessSnapshot();
    const server = createServer({ speechReadiness });

    const socket = new MockSocket();
    const serverInfo = (await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-server-info-capabilities",
    })) as {
      version?: unknown;
      capabilities?: {
        voice?: {
          dictation?: { enabled?: unknown; reason?: unknown };
          voice?: { enabled?: unknown; reason?: unknown };
        };
      };
    };
    expect(serverInfo.version).toBe(TEST_DAEMON_VERSION);
    expect(serverInfo.capabilities?.voice?.dictation?.enabled).toBe(
      speechReadiness.dictation.enabled,
    );
    expect(serverInfo.capabilities?.voice?.dictation?.reason).toBe("");
    expect(serverInfo.capabilities?.voice?.voice?.enabled).toBe(
      speechReadiness.realtimeVoice.enabled,
    );
    expect(serverInfo.capabilities?.voice?.voice?.reason).toBe("");

    await server.close();
  });

  test("broadcasts updated server_info when capabilities change", async () => {
    const server = createServer();

    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-server-info-broadcast",
    });
    expect(sentServerInfoEnvelopes(socket)).toHaveLength(1);

    const speechReadiness = createReadySpeechReadinessSnapshot();
    server.publishSpeechReadiness(speechReadiness);
    expect(sentServerInfoEnvelopes(socket)).toHaveLength(2);

    const secondEnvelope = sentServerInfoEnvelopes(socket)[1];
    const secondPayload = parseServerInfoStatusPayload(secondEnvelope.message?.payload);
    expect(secondPayload?.capabilities?.voice?.dictation.enabled).toBe(true);
    expect(secondPayload?.capabilities?.voice?.voice.enabled).toBe(true);

    // Same readiness should not produce another server_info broadcast.
    server.publishSpeechReadiness(speechReadiness);
    expect(sentServerInfoEnvelopes(socket)).toHaveLength(2);

    await server.close();
  });

  test("includes temporary retry guidance while models are downloading", async () => {
    const server = createServer();
    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-server-info-download-guidance",
    });
    expect(sentServerInfoEnvelopes(socket)).toHaveLength(1);

    server.publishSpeechReadiness(createDownloadInProgressSpeechReadinessSnapshot());
    expect(sentServerInfoEnvelopes(socket)).toHaveLength(2);

    const envelope = sentServerInfoEnvelopes(socket)[1];
    const payload = parseServerInfoStatusPayload(envelope.message?.payload);
    expect(payload?.capabilities?.voice?.dictation.enabled).toBe(true);
    expect(payload?.capabilities?.voice?.voice.enabled).toBe(true);
    expect(payload?.capabilities?.voice?.dictation.reason).toContain("Try again in a few minutes.");
    expect(payload?.capabilities?.voice?.voice.reason).toContain("Try again in a few minutes.");

    await server.close();
  });

  test("routes inbound terminal frames to session.handleBinaryFrame", async () => {
    const server = createServer();

    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-binary-inbound",
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];

    socket.emit(
      "message",
      Buffer.from(
        encodeTerminalStreamFrame({
          opcode: TerminalStreamOpcode.Input,
          slot: 9,
          payload: new TextEncoder().encode("ls\r"),
        }),
      ),
    );
    expect(session.handleBinaryFrame).toHaveBeenCalledTimes(1);
    const { frame } = BinaryFrameSchema.parse(session.handleBinaryFrame.mock.calls[0]?.[0]);
    expect(frame.opcode).toBe(TerminalStreamOpcode.Input);
    expect(frame.slot).toBe(9);
    expect(new TextDecoder().decode(frame.payload)).toBe("ls\r");

    await server.close();
  });

  test("sends status error when async binary frame handling fails", async () => {
    const server = createServer();

    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-binary-inbound-failure",
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];
    session.handleBinaryFrame.mockRejectedValueOnce(new Error("binary exploded"));

    const sentBeforeFrame = socket.sent.length;
    socket.emit(
      "message",
      Buffer.from(
        encodeTerminalStreamFrame({
          opcode: TerminalStreamOpcode.Input,
          slot: 11,
          payload: new TextEncoder().encode("pwd\r"),
        }),
      ),
    );

    await vi.waitFor(() => {
      expect(sentEnvelopes(socket).slice(sentBeforeFrame)).toContainEqual({
        type: "session",
        message: {
          type: "status",
          payload: {
            status: "error",
            message: "Invalid message: binary exploded",
          },
        },
      });
    });

    await server.close();
  });

  test("sends outbound terminal frames from session over websocket", async () => {
    const server = createServer();

    const socket = new MockSocket();
    await attachRelayAndHello({
      server,
      socket,
      clientId: "cid-binary-outbound",
    });
    expect(sessionMock.instances).toHaveLength(1);
    const session = sessionMock.instances[0];

    const { onBinaryMessage } = session.args;
    expect(onBinaryMessage).toBeTypeOf("function");
    if (typeof onBinaryMessage === "function") {
      onBinaryMessage(new Uint8Array([TerminalStreamOpcode.Output, 12, 0x6f, 0x6b]));
    }

    const terminalFrames = sentTerminalFrames(socket);
    expect(terminalFrames).toHaveLength(1);
    const frame = terminalFrames[0];
    expect(frame.opcode).toBe(TerminalStreamOpcode.Output);
    expect(frame.slot).toBe(12);
    expect(new TextDecoder().decode(frame.payload ?? new Uint8Array())).toBe("ok");

    await server.close();
  });
});
