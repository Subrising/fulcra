import { TrustedPlugins } from "../../plugins/trusted.js";
import type { TrustedInputKind } from "@getpaseo/plugin/server";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";

import { createTestLogger } from "../../../test-utils/test-logger.js";
import { createTestAgentClients } from "../../test-utils/fake-agent-client.js";
import { createProviderSnapshotManagerStub } from "../../test-utils/session-stubs.js";
import { AgentManager } from "../agent-manager.js";
import { AgentStorage } from "../agent-storage.js";
import type { CreatePaseoWorktreeWorkflowResult } from "../../worktree-session.js";
import { createAgentCommand } from "./create.js";
import { ForegroundPromptStart } from "../agent-run-state.js";
import type { ManagedAgent } from "../agent-manager.js";
import type { AgentSessionConfig } from "../agent-sdk-types.js";

const logger = createTestLogger();
const noOperation = () => undefined;

function createRealAgentManager(storage: AgentStorage): AgentManager {
  return new AgentManager({
    clients: createTestAgentClients(),
    registry: storage,
    logger,
  });
}

async function removeRealAgentManagerWorkdir({
  agentManager,
  storage,
  workdir,
}: {
  agentManager: AgentManager;
  storage: AgentStorage;
  workdir: string;
}): Promise<void> {
  agentManager.prepareForShutdown();
  await Promise.all(agentManager.listAgents().map((agent) => agentManager.closeAgent(agent.id)));
  await agentManager.flushForShutdown();
  await storage.flush();
  rmSync(workdir, { recursive: true, force: true });
}

// Creates a worktree directory under repoRoot and reports it back as a fresh
// workspace so the command can stamp the agent with it (mirrors the production
// worktree service).
function fakeWorktreeCreator(args: { repoRoot: string; createdWorkspaceId: string }) {
  const worktreePath = join(args.repoRoot, "worktree");
  const workspaceCwd = join(worktreePath, "packages", "app");
  mkdirSync(workspaceCwd, { recursive: true });
  return async (): Promise<CreatePaseoWorktreeWorkflowResult> =>
    ({
      worktree: { worktreePath },
      intent: {},
      workspace: { workspaceId: args.createdWorkspaceId, cwd: workspaceCwd },
      repoRoot: args.repoRoot,
      created: true,
    }) as unknown as CreatePaseoWorktreeWorkflowResult;
}

test("session create forwards clientMessageId to the initial prompt run options", async () => {
  const snapshot = {
    id: "agent-1",
    provider: "codex",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const streamAgent = vi.fn(() => (async function* noop() {})());
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      withInput: <T>(
        id: string,
        kind: TrustedInputKind,
        messageId: string | undefined,
        operation: () => T,
      ) => new TrustedPlugins().input({ ...snapshot, id }, kind, messageId, operation),
      createAgent: vi.fn(async () => snapshot),
      getAgent: vi.fn(() => snapshot),
      tryRunOutOfBand: vi.fn(() => false),
      hasInFlightRun: vi.fn(() => false),
      reloadStalePluginSession: async () => {},
      streamAgent,
      waitForAgentRunStart: vi.fn(async () => undefined),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createTestLogger(),
    providerSnapshotManager: createProviderSnapshotManagerStub().manager,
  };

  await createAgentCommand(dependencies, {
    kind: "session",
    config: { provider: "codex", cwd: "/tmp/paseo-create-test" },
    workspaceId: "ws-create-test",
    initialPrompt: "hello from create",
    clientMessageId: "msg-create-1",
    labels: {},
    provisionalTitle: null,
    firstAgentContext: { attachments: [] },
  });

  expect(streamAgent).toHaveBeenCalledWith(
    "agent-1",
    "hello from create",
    { clientMessageId: "msg-create-1" },
    expect.any(ForegroundPromptStart),
  );
});

test("session create logs the first prompt under the id it records when the client sent none", async () => {
  const snapshot = {
    id: "agent-1",
    provider: "codex",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const streamAgent = vi.fn(() => (async function* noop() {})());
  const baseLogger = createTestLogger();
  const childBindings: Array<Record<string, unknown>> = [];
  const spyLogger = {
    ...baseLogger,
    child: (bindings: Record<string, unknown>) => {
      childBindings.push(bindings);
      return baseLogger.child(bindings);
    },
  } as typeof baseLogger;
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      createAgent: vi.fn(async () => snapshot),
      getAgent: vi.fn(() => snapshot),
      tryRunOutOfBand: vi.fn(() => false),
      hasInFlightRun: vi.fn(() => false),
      reloadStalePluginSession: async () => {},
      streamAgent,
      waitForAgentRunStart: vi.fn(async () => undefined),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: spyLogger,
    providerSnapshotManager: createProviderSnapshotManagerStub().manager,
  };

  await createAgentCommand(dependencies, {
    kind: "session",
    config: { provider: "codex", cwd: "/tmp/paseo-create-test" },
    workspaceId: "ws-create-test",
    initialPrompt: "hello from create",
    labels: {},
    provisionalTitle: null,
    firstAgentContext: { attachments: [] },
  });

  const recordedId = (
    streamAgent.mock.calls[0] as unknown as [string, unknown, { clientMessageId: string }]
  )[2].clientMessageId;
  expect(recordedId).toEqual(expect.any(String));
  expect(childBindings).toContainEqual({ clientMessageId: recordedId });
});

test("session create logs whether it armed a finish notice", async () => {
  const parentId = "11111111-1111-4111-8111-111111111111";
  const snapshot = {
    id: "agent-1",
    provider: "codex",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const notice = { parentId, owner: "report-up", status: "armed", messageId: "paseo-notify:1" };
  const createLogger = createTestLogger();
  const info = vi.spyOn(createLogger, "info");
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      withInput: <T>(
        id: string,
        kind: TrustedInputKind,
        messageId: string | undefined,
        operation: () => T,
      ) => new TrustedPlugins().input({ ...snapshot, id }, kind, messageId, operation),
      createAgent: vi.fn(async () => snapshot),
      getAgent: vi.fn(() => snapshot),
      tryRunOutOfBand: vi.fn(() => false),
      hasInFlightRun: vi.fn(() => false),
      streamAgent: vi.fn(() => (async function* noop() {})()),
      waitForAgentRunStart: vi.fn(async () => undefined),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {
      armFinishNotice: vi.fn(async () => notice),
      getFinishNotice: vi.fn(async () => null),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createLogger,
    providerSnapshotManager: createProviderSnapshotManagerStub().manager,
  };
  const input = {
    kind: "session" as const,
    config: { provider: "codex", cwd: "/tmp/paseo-create-test" },
    workspaceId: "ws-create-test",
    initialPrompt: "hello from create",
    labels: {},
    provisionalTitle: null,
    firstAgentContext: { attachments: [] },
    buildSessionConfig: async (config: AgentSessionConfig) => ({ sessionConfig: config }),
  };

  await createAgentCommand(dependencies, { ...input, parentAgentId: parentId });
  expect(info).toHaveBeenCalledWith(
    { agentId: "agent-1", parentId, owner: "report-up", messageId: "paseo-notify:1" },
    "Finish notice armed",
  );

  await createAgentCommand(dependencies, input);
  expect(info).toHaveBeenCalledWith(
    { agentId: "agent-1", reason: "no parent" },
    "Finish notice not armed",
  );
});

test("session create validates the requested mode against the provider's modes", async () => {
  const snapshot = {
    id: "agent-1",
    provider: "opencode",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const createAgent = vi.fn(async () => snapshot);
  const stub = createProviderSnapshotManagerStub();
  stub.resolveCreateConfig.mockRejectedValue(
    new Error("Invalid mode 'plan' for provider 'opencode'. Available modes: build, myplan"),
  );
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      createAgent,
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createTestLogger(),
    providerSnapshotManager: stub.manager,
  };

  await expect(
    createAgentCommand(dependencies, {
      kind: "session",
      config: { provider: "opencode", cwd: "/tmp/paseo-create-test", modeId: "plan" },
      workspaceId: "ws-create-test",
      labels: {},
      provisionalTitle: null,
      firstAgentContext: { attachments: [] },
    }),
  ).rejects.toThrow("Invalid mode 'plan'");

  expect(stub.resolveCreateConfig).toHaveBeenCalledWith(
    expect.objectContaining({
      provider: "opencode",
      cwd: "/tmp/paseo-create-test",
      requestedMode: "plan",
    }),
  );
  expect(createAgent).not.toHaveBeenCalled();
});

test("session create applies the resolved mode from the provider create config", async () => {
  const snapshot = {
    id: "agent-1",
    provider: "opencode",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const createAgent = vi.fn(async () => snapshot);
  const stub = createProviderSnapshotManagerStub();
  stub.resolveCreateConfig.mockResolvedValue({
    modeId: "build",
    providerOptions: { auto_accept: true },
  });
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      createAgent,
      getAgent: vi.fn(() => snapshot),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createTestLogger(),
    providerSnapshotManager: stub.manager,
  };

  await createAgentCommand(dependencies, {
    kind: "session",
    config: { provider: "opencode", cwd: "/tmp/paseo-create-test", modeId: "build" },
    workspaceId: "ws-create-test",
    labels: {},
    provisionalTitle: null,
    firstAgentContext: { attachments: [] },
  });

  expect(createAgent).toHaveBeenCalledWith(
    expect.objectContaining({
      modeId: "build",
      providerOptions: { auto_accept: true },
    }),
    undefined,
    expect.anything(),
  );
});

test("mcp create accepts provider-only internal input and leaves model undefined", async () => {
  const snapshot = {
    id: "agent-1",
    provider: "claude",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const createAgent = vi.fn(async () => snapshot);
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      createAgent,
      getAgent: vi.fn(() => snapshot),
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createTestLogger(),
    providerSnapshotManager: {
      resolveCreateConfig: vi.fn(async (input) => {
        expect(input.provider).toBe("claude");
        return {};
      }),
    } as Parameters<typeof createAgentCommand>[0]["providerSnapshotManager"],
  };

  await createAgentCommand(dependencies, {
    kind: "mcp",
    provider: "claude",
    cwd: "/tmp/paseo-create-test",
    workspaceId: "ws-create-test",
    title: "provider default",
    initialPrompt: "hello",
    subscribe: false,
  });

  expect(createAgent).toHaveBeenCalledWith(
    expect.objectContaining({
      provider: "claude",
      model: undefined,
    }),
    undefined,
    expect.objectContaining({
      workspaceId: "ws-create-test",
    }),
  );
});

test("session create stamps the requested workspaceId when no worktree setup runs", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "create-agent-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const agentManager = createRealAgentManager(storage);

  try {
    const { snapshot } = await createAgentCommand(
      {
        agentManager,
        agentStorage: storage,
        logger,
        providerSnapshotManager: createProviderSnapshotManagerStub().manager,
      },
      {
        kind: "session",
        config: { provider: "codex", cwd: workdir },
        workspaceId: "ws-source",
        labels: {},
        provisionalTitle: null,
        firstAgentContext: { attachments: [] },
      },
    );

    const stored = await storage.get(snapshot.id);
    expect(stored?.workspaceId).toBe("ws-source");
  } finally {
    await removeRealAgentManagerWorkdir({ agentManager, storage, workdir });
  }
});

test("mcp create stamps the new worktree's workspaceId, not the parent's", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "create-agent-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const agentManager = createRealAgentManager(storage);
  const providerSnapshotManager = createProviderSnapshotManagerStub().manager;

  try {
    const { snapshot: parent } = await createAgentCommand(
      { agentManager, agentStorage: storage, logger, providerSnapshotManager },
      {
        kind: "session",
        config: { provider: "codex", cwd: workdir },
        workspaceId: "ws-parent",
        labels: { project: "fixture-project", "fulcra.project": "fixture-project" },
        provisionalTitle: null,
        firstAgentContext: { attachments: [] },
      },
    );

    const { snapshot: child } = await createAgentCommand(
      {
        agentManager,
        agentStorage: storage,
        logger,
        providerSnapshotManager,
        createPaseoWorktree: fakeWorktreeCreator({
          repoRoot: workdir,
          createdWorkspaceId: "ws-new-worktree",
        }),
      },
      {
        kind: "mcp",
        provider: "codex/gpt-5.4",
        title: "child",
        initialPrompt: "do the thing",
        subscribe: false,
        callerAgentId: parent.id,
        worktree: { worktreeName: "feature", baseBranch: "main" },
      },
    );

    const storedChild = await storage.get(child.id);
    expect(storedChild?.workspaceId).toBe("ws-new-worktree");
    expect(storedChild?.labels).toMatchObject({
      project: "fixture-project",
      "fulcra.project": "fixture-project",
      "paseo.parent-agent-id": parent.id,
    });
    expect(child.cwd).toBe(join(workdir, "worktree", "packages", "app"));
  } finally {
    await removeRealAgentManagerWorkdir({ agentManager, storage, workdir });
  }
});

test("mcp create exposes the created worktree before dispatching the initial prompt", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "create-agent-worktree-callback-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const agentManager = createRealAgentManager(storage);
  const createdWorktree = await fakeWorktreeCreator({
    repoRoot: workdir,
    createdWorkspaceId: "ws-created-worktree",
  })();
  let observed:
    | {
        createdWorktree: CreatePaseoWorktreeWorkflowResult | null;
        lifecycle: ManagedAgent["lifecycle"] | null;
      }
    | undefined;

  try {
    await createAgentCommand(
      {
        agentManager,
        agentStorage: storage,
        logger,
        providerSnapshotManager: {
          async resolveCreateConfig() {
            return {};
          },
        },
        createPaseoWorktree: async () => createdWorktree,
      },
      {
        kind: "mcp",
        provider: "codex",
        cwd: workdir,
        title: "worktree callback",
        initialPrompt: "Say done.",
        subscribe: false,
        worktree: { worktreeName: "feature", baseBranch: "main" },
        onCreated: ({ agentId, createdWorktree: callbackWorktree }) => {
          observed = {
            createdWorktree: callbackWorktree,
            lifecycle: agentManager.getAgent(agentId)?.lifecycle ?? null,
          };
        },
      },
    );

    expect(observed).toEqual({ createdWorktree, lifecycle: "idle" });
  } finally {
    await removeRealAgentManagerWorkdir({ agentManager, storage, workdir });
  }
});

test("session create keeps the prompt title after the initial prompt settles", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "create-agent-title-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const agentManager = createRealAgentManager(storage);
  const title = "Implement auth retries with backoff";

  try {
    const { snapshot } = await createAgentCommand(
      {
        agentManager,
        agentStorage: storage,
        logger,
        providerSnapshotManager: createProviderSnapshotManagerStub().manager,
      },
      {
        kind: "session",
        config: { provider: "codex", cwd: workdir },
        workspaceId: "ws-title-source",
        initialPrompt: `${title}\n\ninclude tests`,
        labels: {},
        provisionalTitle: title,
        firstAgentContext: { attachments: [] },
      },
    );

    const created = await storage.get(snapshot.id);
    expect(created?.title).toBe(title);

    await agentManager.waitForAgentEvent(snapshot.id, { waitForActive: true });

    const settled = await storage.get(snapshot.id);
    expect(settled?.title).toBe(title);
  } finally {
    await removeRealAgentManagerWorkdir({ agentManager, storage, workdir });
  }
});

test("session create keeps an explicit title after the initial prompt settles", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "create-agent-explicit-title-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const agentManager = createRealAgentManager(storage);
  const title = "Explicit override";

  try {
    const { snapshot } = await createAgentCommand(
      {
        agentManager,
        agentStorage: storage,
        logger,
        providerSnapshotManager: createProviderSnapshotManagerStub().manager,
      },
      {
        kind: "session",
        config: { provider: "codex", cwd: workdir, title },
        workspaceId: "ws-explicit-title-source",
        initialPrompt: "Implement auth retries with backoff",
        labels: {},
        provisionalTitle: title,
        firstAgentContext: { attachments: [] },
      },
    );

    const created = await storage.get(snapshot.id);
    expect(created?.title).toBe(title);

    await agentManager.waitForAgentEvent(snapshot.id, { waitForActive: true });

    const settled = await storage.get(snapshot.id);
    expect(settled?.title).toBe(title);
  } finally {
    await removeRealAgentManagerWorkdir({ agentManager, storage, workdir });
  }
});

test("controller-created session attributes its first prompt to an agent-bound token", async () => {
  const authority = new TrustedPlugins();
  let sdk!: import("@getpaseo/plugin/server").LegacyTrustedPluginServer;
  const seen: import("@getpaseo/plugin/server").TrustedInput[] = [];
  authority.register("fixture-controller", true, (server) => {
    sdk = server;
    server.admission.onInput((_agent, input) => {
      seen.push(input);
      return input.source === "plugin" || input.source === "daemon" ? "allow" : "deny";
    });
  });
  const workdir = mkdtempSync(join(tmpdir(), "attributed-create-"));
  const storage = new AgentStorage(workdir, logger);
  const manager = new AgentManager({
    clients: createTestAgentClients(),
    registry: storage,
    logger,
    trustedPlugins: authority,
  });
  const agentId = "11111111-2222-4333-8444-555555555555";
  const unsubscribe = manager.subscribe(
    () => {
      authority.input(
        { id: "fixture-parent", provider: "codex" },
        "prompt",
        undefined,
        () => undefined,
      );
    },
    { replayState: false },
  );
  try {
    const token = sdk.issueProvenance({ agentId, kind: "prompt", messageId: "first-prompt" });
    const result = await authority.rpc(token, () =>
      createAgentCommand(
        {
          agentManager: manager,
          agentStorage: storage,
          logger,
          providerSnapshotManager: createProviderSnapshotManagerStub().manager,
        },
        {
          kind: "session",
          agentId,
          config: { provider: "codex", cwd: workdir },
          workspaceId: "fixture-workspace",
          initialPrompt: "Fixture plan",
          clientMessageId: "first-prompt",
          labels: {},
          provisionalTitle: null,
          firstAgentContext: { attachments: [] },
          buildSessionConfig: async (config) => ({ sessionConfig: config }),
        },
      ),
    );
    expect(result.snapshot.id).toBe(agentId);
    expect(result.initialPromptStarted).toBe(true);
    expect(
      seen.some(
        (input) => input.kind === "prompt" && input.provenance?.pluginId === "fixture-controller",
      ),
    ).toBe(true);
    expect(authority.sequence(agentId).humanAt).toBe(0);
    expect(authority.sequence("fixture-parent").humanAt).toBe(0);
    expect(seen.some((input) => input.source === "daemon")).toBe(true);
    expect(() =>
      authority.rpc(token, () =>
        authority.input(result.snapshot, "prompt", "first-prompt", noOperation),
      ),
    ).toThrow(/provenance/);
  } finally {
    unsubscribe();
    await removeRealAgentManagerWorkdir({ agentManager: manager, storage, workdir });
    authority.close();
  }
});

// Update-7 W3, R1 P-8 (re-check 2): `paseo run` from inside a session creates through the SESSION path. The caller must
// reach the provider's create config as `parent`, so a restricted session's children start restricted before any host
// hook sees them. Here the stub runs the real Claude/Codex resolver, and resolves the parent as the snapshot manager does.
test("paseo run from a Claude plan/default session: Codex and Claude children start restricted", async () => {
  const { resolveOwnDefaultCreateConfig } = await import("../create-agent-mode.js");
  const MODES: Record<string, Array<{ id: string; label: string; isUnattended?: boolean }>> = {
    claude: [
      { id: "default", label: "default" },
      { id: "acceptEdits", label: "acceptEdits" },
      { id: "plan", label: "plan" },
      { id: "auto", label: "auto" },
      { id: "bypassPermissions", label: "bypassPermissions", isUnattended: true },
    ],
    codex: [
      { id: "auto", label: "auto" },
      { id: "auto-review", label: "auto-review" },
      { id: "full-access", label: "full-access", isUnattended: true },
    ],
  };
  const started = async (callerMode: string | null, provider: "claude" | "codex") => {
    const lead = {
      id: "lead-1",
      provider: "claude",
      currentModeId: callerMode,
      cwd: "/tmp/paseo-create-test",
    } as unknown as ManagedAgent;
    const createAgent = vi.fn(
      async (config: { provider: string }) =>
        ({
          id: "child-1",
          provider: config.provider,
          cwd: "/tmp/paseo-create-test",
          runtimeInfo: null,
        }) as unknown as ManagedAgent,
    );
    const stub = createProviderSnapshotManagerStub();
    stub.resolveCreateConfig.mockImplementation(async (input) => {
      const parent = input.parent
        ? {
            provider: input.parent.provider,
            modeId: input.parent.currentModeId ?? null,
            isUnattended: false,
          }
        : null;
      return resolveOwnDefaultCreateConfig({
        provider: input.provider,
        requestedMode: input.requestedMode,
        featureValues: input.featureValues,
        parent,
        unattended: input.unattended,
        availableModes: MODES[input.provider],
      });
    });
    await createAgentCommand(
      {
        agentManager: {
          createAgent,
          getAgent: vi.fn((id: string) => (id === "lead-1" ? lead : null)),
        } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
        agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
        logger: createTestLogger(),
        providerSnapshotManager: stub.manager,
      },
      {
        kind: "session",
        config: { provider, cwd: "/tmp/paseo-create-test" },
        workspaceId: "ws-create-test",
        labels: { "paseo.parent-agent-id": "lead-1" },
        parentAgentId: "lead-1",
        provisionalTitle: null,
        firstAgentContext: { attachments: [] },
        buildSessionConfig: async (config) => ({ sessionConfig: config }),
      },
    );
    const call = createAgent.mock.calls[0] as [{ modeId?: string }] | undefined;
    return call?.[0].modeId;
  };
  expect(await started("plan", "codex")).toBe("auto-review");
  expect(await started("plan", "claude")).toBe("plan");
  expect(await started("default", "codex")).toBe("auto-review");
  expect(await started("default", "claude")).toBe("default");
  // An automatic caller's child is left to the host default (Fulcra's hook applies the owner default and its cap).
  expect(await started("auto", "codex")).toBeUndefined();
});

test.each([
  ["a caller session", "11111111-1111-4111-8111-111111111111", 1],
  ["no caller", null, 0],
])(
  "FU-173: a CLI create from %s arms the finish notice for its lead",
  async (_label, parentAgentId, arms) => {
    const snapshot = {
      id: "agent-1",
      provider: "codex",
      cwd: "/tmp/paseo-create-test",
      runtimeInfo: null,
    } as ManagedAgent;
    const armFinishNotice = vi.fn(async () => ({
      parentId: parentAgentId,
      owner: "report-up",
      status: "armed",
      messageId: "paseo-notify:test",
    }));
    const dependencies: Parameters<typeof createAgentCommand>[0] = {
      agentManager: {
        withInput: <T>(
          id: string,
          kind: TrustedInputKind,
          messageId: string | undefined,
          operation: () => T,
        ) => new TrustedPlugins().input({ ...snapshot, id }, kind, messageId, operation),
        createAgent: vi.fn(async () => snapshot),
        getAgent: vi.fn(() => snapshot),
        tryRunOutOfBand: vi.fn(() => false),
        hasInFlightRun: vi.fn(() => false),
        streamAgent: vi.fn(() => (async function* noop() {})()),
        waitForAgentRunStart: vi.fn(async () => undefined),
      } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
      agentStorage: {
        armFinishNotice,
        getFinishNotice: vi.fn(async () => null),
        settleFinishNotice: vi.fn(async () => undefined),
      } as unknown as Parameters<typeof createAgentCommand>[0]["agentStorage"],
      logger: createTestLogger(),
      providerSnapshotManager: createProviderSnapshotManagerStub().manager,
    };

    await createAgentCommand(dependencies, {
      kind: "session",
      config: { provider: "codex", cwd: "/tmp/paseo-create-test" },
      workspaceId: "ws-create-test",
      initialPrompt: "build it",
      labels: {},
      parentAgentId,
      provisionalTitle: null,
      firstAgentContext: { attachments: [] },
      buildSessionConfig: async (config) => ({ sessionConfig: config }),
    });

    expect(armFinishNotice).toHaveBeenCalledTimes(arms);
    if (arms) expect(armFinishNotice).toHaveBeenCalledWith(snapshot, parentAgentId, "report-up");
  },
);
test("session create with an internal config skips provider session persistence", async () => {
  const snapshot = {
    id: "agent-1",
    provider: "codex",
    cwd: "/tmp/paseo-create-test",
    runtimeInfo: null,
  } as ManagedAgent;
  const createAgent = vi.fn(async () => snapshot);
  const dependencies: Parameters<typeof createAgentCommand>[0] = {
    agentManager: {
      createAgent,
    } as unknown as Parameters<typeof createAgentCommand>[0]["agentManager"],
    agentStorage: {} as Parameters<typeof createAgentCommand>[0]["agentStorage"],
    logger: createTestLogger(),
    providerSnapshotManager: createProviderSnapshotManagerStub().manager,
  };
  const input = {
    kind: "session" as const,
    workspaceId: "ws-create-test",
    labels: {},
    provisionalTitle: null,
    firstAgentContext: { attachments: [] },
  };

  await createAgentCommand(dependencies, {
    ...input,
    config: { provider: "codex", cwd: "/tmp/paseo-create-test", internal: true },
  });
  await createAgentCommand(dependencies, {
    ...input,
    config: { provider: "codex", cwd: "/tmp/paseo-create-test" },
  });

  expect(createAgent).toHaveBeenNthCalledWith(
    1,
    expect.objectContaining({ provider: "codex", internal: true }),
    undefined,
    expect.objectContaining({ persistSession: false }),
  );
  expect(createAgent.mock.calls[1]?.[0]).not.toHaveProperty("internal");
  expect(createAgent.mock.calls[1]?.[2]).not.toHaveProperty("persistSession");
});

test("session create records inline images on the first user message", async () => {
  const workdir = mkdtempSync(join(tmpdir(), "create-agent-inline-image-test-"));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  const agentManager = createRealAgentManager(storage);
  const imageBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  try {
    const { snapshot } = await createAgentCommand(
      {
        agentManager,
        agentStorage: storage,
        logger,
        paseoHome: workdir,
        providerSnapshotManager: createProviderSnapshotManagerStub().manager,
      },
      {
        kind: "session",
        config: { provider: "codex", cwd: workdir },
        workspaceId: "ws-inline-image",
        initialPrompt: "What is in this image?",
        images: [{ data: imageBytes.toString("base64"), mimeType: "image/png" }],
        labels: {},
        provisionalTitle: null,
        firstAgentContext: { attachments: [] },
      },
    );

    await vi.waitFor(async () => {
      const firstMessage = (await agentManager.getTimeline(snapshot.id)).find(
        (item) => item.type === "user_message",
      );
      expect(firstMessage?.images).toMatchObject([
        { fileName: "image.png", mimeType: "image/png" },
      ]);
    });
  } finally {
    await removeRealAgentManagerWorkdir({ agentManager, storage, workdir });
  }
});
