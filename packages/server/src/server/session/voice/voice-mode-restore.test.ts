import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import { AgentManager } from "../../agent/agent-manager.js";
import { ensureAgentLoaded } from "../../agent/agent-loading.js";
<<<<<<< HEAD
import { AgentStorage, parseStoredAgentRecord } from "../../agent/agent-storage.js";
=======
import { TestAgentStorage as AgentStorage } from "../../test-utils/agent-storage.js";
>>>>>>> refs/remotes/upstream/tags/v0.23.0
import { createTestAgentClient } from "../../test-utils/fake-agent-client.js";
import type { SpeechToTextProvider } from "../../speech/speech-provider.js";
import type { TurnDetectionProvider } from "../../speech/turn-detection-provider.js";
import { buildVoiceModeSystemPrompt } from "../../voice-config.js";
import { VoiceSession } from "./voice-session.js";

const logger = createTestLogger();

class IdleSession extends EventEmitter {
  readonly requiredSampleRate = 16000;
  async connect(): Promise<void> {}
  appendPcm16(): void {}
  flush(): void {}
  reset(): void {}
  commit(): void {}
  clear(): void {}
  close(): void {}
}

async function setup(beforeTurnComplete?: () => Promise<void>) {
  const workdir = mkdtempSync(join(tmpdir(), "voice-mode-restore-"));
  onTestFinished(() => rmSync(workdir, { recursive: true, force: true }));
  const storage = new AgentStorage(join(workdir, "agents"), logger);
  let providerDropped = false;
  const resume = vi.fn(async () => {
    if (providerDropped) throw new Error("Provider session closed");
  });
  const active = new Set<string>();
  const open = (registry: AgentStorage) =>
    new AgentManager({
      clients: {
        codex: createTestAgentClient("codex", {
          supportsMcpServers: true,
          beforeResumeSession: resume,
          beforeTurnComplete,
        }),
      },
      mcpBaseUrl: "http://localhost.invalid/_internal/mcp/agents",
      paseoToolsEnabled: false,
      hasActiveVoiceTools: (id) => active.has(id),
      registry,
      logger,
    });
  const manager = open(storage);
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, systemPrompt: "Base instructions." },
    undefined,
    { workspaceId: undefined },
  );
  const voiceFor = (owner: AgentManager, disk: AgentStorage) =>
    new VoiceSession({
      voiceBridge: {
        registerVoiceCallerContext: (id) => {
          active.add(id);
        },
        unregisterVoiceCallerContext: (id) => {
          active.delete(id);
        },
      },
      host: {
        emit: () => {},
        loadAgent: (agentId) =>
          ensureAgentLoaded(agentId, {
            agentManager: owner,
            agentStorage: disk,
            logger,
          }),
        reloadAgentSession: (agentId, overrides, options) =>
          owner.reloadAgentSession(agentId, overrides, options),
        cancelVoiceRestore: (id, config) => owner.cancelVoiceRestore(id, config),
        restoreVoiceConfig: (options) => owner.restoreVoiceConfig(options),
        sendSpokenInput: async () => {},
        interruptAgentIfRunning: async () => {},
        hasActiveAgentRun: () => false,
      },
      logger,
      sessionId: "voice-restore-test",
      sttLanguage: "en",
      tts: null,
      stt: {
        id: "local",
        createSession: vi.fn(() => new IdleSession()),
      } as SpeechToTextProvider,
      voice: {
        turnDetection: {
          id: "local",
          createSession: vi.fn(() => new IdleSession()),
        } as unknown as TurnDetectionProvider,
      },
    });

  const voiceSession = voiceFor(manager, storage);
  await voiceSession.handleSetVoiceMode(true, agent.id, "req-on");
  expect((await storage.get(agent.id))?.config?.systemPrompt).not.toBe("Base instructions.");

  const id = agent.id;
  const shell = (owner: AgentManager, running: boolean) => {
    const items = owner["backgroundWork"].apply(
      id,
      running ? [{ id: "job", kind: "shell", description: "build" }] : [],
    );
    owner["publishBackgroundWork"](id, items);
  };
  const start = (owner = manager) => shell(owner, true);
  const finish = async (owner = manager) => {
    shell(owner, false);
    await owner.flush();
  };
  const off = () => voiceSession.handleSetVoiceMode(false, id);
  const restart = () => {
    const disk = new AgentStorage(join(workdir, "agents"), logger);
    return { agentManager: open(disk), agentStorage: disk, logger };
  };
  resume.mockClear();
  return {
    id,
    manager,
    storage,
    voiceSession,
    voiceFor,
    workdir,
    resume,
    start,
    finish,
    off,
    restart,
    drop: (value: boolean) => {
      providerDropped = value;
    },
  };
}

const restored = buildVoiceModeSystemPrompt("Base instructions.", false);

test("OFF leaves the active turn running and restores on completion", async () => {
  let release!: () => void;
  let ready!: () => void;
  const started = new Promise<void>((resolve) => {
    ready = resolve;
  });
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { id, manager, storage, off, resume } = await setup(async () => {
    ready();
    await held;
  });
  const run = manager.runAgent(id, "hello");
  await started;
  try {
    await off();
    expect(manager.hasInFlightRun(id)).toBe(true);
    expect((await storage.get(id))?.voiceRestorePending).toMatchObject({ systemPrompt: restored });
    expect(resume).not.toHaveBeenCalled();
  } finally {
    release();
  }
  expect((await run).canceled).toBe(false);
  await manager.flush();
  expect((await storage.get(id))?.config?.systemPrompt).toBe(restored);
  expect((await storage.get(id))?.voiceRestorePending).toBeUndefined();
});

test("ON again while the mark is set cancels restoration without reload", async () => {
  const { id, storage, voiceSession, start, finish, off, resume } = await setup();
  start();
  await off();
  expect((await storage.get(id))?.voiceRestorePending).toMatchObject({ systemPrompt: restored });
  await voiceSession.handleSetVoiceMode(true, id);
  expect((await storage.get(id))?.voiceRestorePending).toBeUndefined();
  await finish();
  expect(resume).not.toHaveBeenCalled();
});

test("a restart of the service while background work runs preserves the mark", async () => {
  const { id, start, finish, off, restart, resume } = await setup();
  start();
  await off();
  const deps = restart();
  start(deps.agentManager);
  await ensureAgentLoaded(id, deps);
  await deps.agentManager.flush();
  expect((await deps.agentStorage.get(id))?.voiceRestorePending).toMatchObject({
    systemPrompt: restored,
  });
  resume.mockClear();
  await finish(deps.agentManager);
  expect(resume).toHaveBeenCalledTimes(1);
  expect((await deps.agentStorage.get(id))?.config?.systemPrompt).toBe(restored);
});

test("old records without a voice restore mark keep their settings", () => {
  const record = {
    id: "11111111-1111-4111-8111-111111111111",
    provider: "codex",
    cwd: "/tmp",
    createdAt: "2026-10-06T10:00:00.000Z",
    updatedAt: "2026-10-06T10:00:00.000Z",
    config: { systemPrompt: "Base instructions." },
  };
  const parsed = parseStoredAgentRecord(record);
  expect(parsed).toMatchObject(record);
  expect(parsed.voiceRestorePending).toBeUndefined();
});

test("archive keeps the mark and unarchive restores once when idle", async () => {
  const { id, manager, storage, start, finish, off, resume } = await setup();
  const apply = vi.spyOn(storage, "applyClosedVoiceRestore");
  start();
  await off();
  await manager.archiveAgentForClient(id);
  await finish();
  const archived = await storage.get(id);
  expect(archived?.archivedAt).toBeTruthy();
  expect(archived?.voiceRestorePending).toMatchObject({ systemPrompt: restored });
  expect(apply).not.toHaveBeenCalled();
  expect(resume).not.toHaveBeenCalled();

  expect(await manager.unarchiveSnapshot(id)).toBe(true);
  await manager.flush();
  const stored = await storage.get(id);
  expect(stored?.config?.systemPrompt).toBe(restored);
  expect(stored?.voiceRestorePending).toBeUndefined();
  expect(apply).toHaveBeenCalledExactlyOnceWith(id, false);
  expect(resume).not.toHaveBeenCalled();
});

test("moving voice keeps the first session and its work running", async () => {
  const { id, manager, storage, voiceSession, start, finish, workdir, resume } = await setup();
  const other = await manager.createAgent({ provider: "codex", cwd: workdir }, undefined, {
    workspaceId: undefined,
  });
  start();
  const session = manager.getAgent(id)?.session;
  await voiceSession.handleSetVoiceMode(true, other.id);
  expect(manager.getAgent(id)?.session).toBe(session);
  expect(manager.listAgentBackgroundWork(id)).toHaveLength(1);
  expect((await storage.get(id))?.voiceRestorePending).toMatchObject({ systemPrompt: restored });
  expect(resume).toHaveBeenCalledTimes(1);
  await finish();
  expect((await storage.get(id))?.config?.systemPrompt).toBe(restored);
});

test("failed restore logs once and retries on the next idle session", async () => {
  const { id, manager, storage, start, finish, off, resume, drop } = await setup();
  const warn = vi.spyOn(manager["logger"], "warn");
  onTestFinished(() => {
    warn.mockRestore();
  });
  start();
  await off();
  drop(true);
  await finish();
  expect((await storage.get(id))?.voiceRestorePending).toMatchObject({ systemPrompt: restored });
  expect(resume).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls.filter((args) => args[1] === "Voice restore failed")).toHaveLength(1);
  expect((await storage.get(id))?.config?.systemPrompt).toBe(restored);
  drop(false);
  await ensureAgentLoaded(id, { agentManager: manager, agentStorage: storage, logger });
  await manager.flush();
  const stored = await storage.get(id);
  expect(stored?.voiceRestorePending).toBeUndefined();
  expect(stored?.config?.systemPrompt).toBe(restored);
  expect(stored?.config?.toolPolicy).toBeUndefined();
});

test("repeated idle notifications do not retry or log another restore failure", async () => {
  const { id, manager, storage, start, finish, off, resume } = await setup();
  const warn = vi.spyOn(manager["logger"], "warn");
  onTestFinished(() => {
    warn.mockRestore();
  });
  start();
  await off();
  const check = vi.spyOn(manager, "listProviderSubagents").mockRejectedValueOnce(new Error("busy"));
  await finish();
  manager.notifyAgentState(id);
  manager.notifyAgentState(id);
  await manager.flush();
  expect(check).toHaveBeenCalledTimes(1);
  expect(resume).not.toHaveBeenCalled();
  expect(warn.mock.calls.filter((args) => args[1] === "Voice restore failed")).toHaveLength(1);
  expect((await storage.get(id))?.voiceRestorePending).toBeDefined();

  start();
  await finish();
  expect(resume).toHaveBeenCalledTimes(1);
  expect((await storage.get(id))?.voiceRestorePending).toBeUndefined();
});

test("A heartbeat survives restore", async () => {
  const { id, manager, off, storage } = await setup();
  manager.setDaemonBackgroundWork({
    agentId: id,
    namespace: "heartbeat",
    id: "watch",
    kind: "heartbeat",
    description: "Check build",
    startedAt: new Date().toISOString(),
    stop: async () => {},
  });
  await off();
  await manager.flush();
  expect((await storage.get(id))?.config?.systemPrompt).toBe(restored);
  expect(manager.listAgentBackgroundWork(id)).toHaveLength(1);
});

test.each(["wake-up", "shell report"])("Restore waits for a pending %s", async (kind) => {
  const { id, manager, off, start, finish, resume, storage } = await setup();
  const pending = vi.spyOn(manager, "hasPendingWakeup").mockReturnValue(true);
  if (kind === "shell report") start();
  await off();
  if (kind === "shell report") await finish();
  await manager.flush();
  expect(resume).not.toHaveBeenCalled();
  expect((await storage.get(id))?.voiceRestorePending).toMatchObject({ toolPolicy: null });
  pending.mockReturnValue(false);
  manager.notifyAgentState(id);
  await manager.flush();
  expect(resume).toHaveBeenCalledTimes(1);
});

test("ON allows a planned wake-up", async () => {
  const { id, manager, voiceSession, off, resume } = await setup();
  await off();
  await manager.flush();
  resume.mockClear();
  vi.spyOn(manager, "hasPendingWakeup").mockReturnValue(true);
  await voiceSession.handleSetVoiceMode(true, id);
  expect(voiceSession.isActiveForAgent(id)).toBe(true);
  expect(resume).toHaveBeenCalledTimes(1);
});

test("A turn starting during ON does not cause an error", async () => {
  const { id, manager, voiceSession, off } = await setup();
  await off();
  await manager.flush();
  const live = manager["agents"].get(id)!;
  // Start after the initial run check, while the reload awaits its timeline.
  vi.spyOn(manager, "hasInFlightRun").mockImplementationOnce(() => {
    queueMicrotask(() => {
      live.lifecycle = "running";
    });
    return false;
  });
  await voiceSession.handleSetVoiceMode(true, id, "on");
  expect(manager.getAgent(id)?.lifecycle).not.toBe("error");
  expect(voiceSession.isActiveForAgent(id)).toBe(true);
});

test("ON after restart requires speak", async () => {
  const { id, start, off, restart, voiceFor, resume } = await setup();
  start();
  await off();
  const deps = restart();
  const owner = deps.agentManager;
  vi.spyOn(owner, "hasPendingWakeup").mockReturnValue(true);
  await ensureAgentLoaded(id, deps);
  const voice = voiceFor(owner, deps.agentStorage);
  expect(owner.getAgentMcpToken(id)).toBeFalsy();
  expect((await deps.agentStorage.get(id))?.voiceRestorePending).toBeDefined();
  resume.mockClear();
  await voice.handleSetVoiceMode(true, id);
  expect(resume).toHaveBeenCalledTimes(1);
  expect(owner.getAgentMcpToken(id)).toBeTruthy();
  expect((await deps.agentStorage.get(id))?.voiceRestorePending).toBeUndefined();
});

test("OFF wins during ON", async () => {
  const { id, manager, storage, voiceSession, off, resume } = await setup();
  await off();
  await manager.flush();
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let ready!: () => void;
  const started = new Promise<void>((resolve) => {
    ready = resolve;
  });
  resume.mockImplementationOnce(async () => {
    ready();
    await held;
  });
  const enabling = voiceSession.handleSetVoiceMode(true, id);
  await started;
  await off();
  release();
  await enabling;
  await manager.flush();
  expect(voiceSession.isActiveForAgent(id)).toBe(false);
  expect((await storage.get(id))?.config?.systemPrompt).toBe(restored);
});

test("A damaged mark keeps both settings", async () => {
  const { id, manager, storage, restart } = await setup();
  await manager.flush();
  const record = await storage.get(id);
  const file = storage["pathById"].get(id)!;
  writeFileSync(file, JSON.stringify({ ...record, voiceRestorePending: {} }));
  const disk = restart().agentStorage;
  const warn = vi.spyOn(disk["logger"], "warn");
  const read = await disk.get(id);
  expect(read?.voiceRestorePending).toBeUndefined();
  expect(read?.config).toEqual(record?.config);
  expect(JSON.parse(readFileSync(file, "utf8"))).not.toHaveProperty("voiceRestorePending");
  expect(warn).toHaveBeenCalledTimes(1);
});
