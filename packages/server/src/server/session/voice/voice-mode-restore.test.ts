import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import { AgentManager } from "../../agent/agent-manager.js";
import { ensureAgentLoaded } from "../../agent/agent-loading.js";
import { AgentStorage, parseStoredAgentRecord } from "../../agent/agent-storage.js";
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
  const open = (registry: AgentStorage) =>
    new AgentManager({
      clients: {
        codex: createTestAgentClient("codex", {
          beforeResumeSession: resume,
          beforeTurnComplete,
        }),
      },
      registry,
      logger,
    });
  const manager = open(storage);
  const agent = await manager.createAgent(
    { provider: "codex", cwd: workdir, systemPrompt: "Base instructions." },
    undefined,
    { workspaceId: undefined },
  );
  const voiceSession = new VoiceSession({
    host: {
      emit: () => {},
      loadAgent: (agentId) =>
        ensureAgentLoaded(agentId, {
          agentManager: manager,
          agentStorage: storage,
          logger,
        }),
      reloadAgentSession: (agentId, overrides) => manager.reloadAgentSession(agentId, overrides),
      cancelVoiceRestore: (id) => manager.cancelVoiceRestore(id),
      restoreVoiceConfig: (options) => manager.restoreVoiceConfig(options),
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

  await voiceSession.handleSetVoiceMode(true, agent.id, "req-on");
  expect((await storage.get(agent.id))?.config?.systemPrompt).not.toBe("Base instructions.");

  const id = agent.id;
  const key = { agentId: id, namespace: "heartbeat", id: "work" } as const;
  const start = (owner = manager) =>
    owner.setDaemonBackgroundWork({
      ...key,
      kind: "heartbeat",
      description: "Check build",
      startedAt: new Date().toISOString(),
      stop: async () => {},
    });
  const finish = async (owner = manager) => {
    owner.removeDaemonBackgroundWork(key);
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
