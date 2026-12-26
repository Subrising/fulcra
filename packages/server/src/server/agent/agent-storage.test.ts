import { describe, expect, test, beforeEach, afterEach, vi } from "vitest";
import os from "node:os";
import path from "node:path";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { promises as fs } from "node:fs";
import { Session as InspectorSession } from "node:inspector/promises";
import type { HeapProfiler } from "node:inspector";

import { createTestLogger } from "../../test-utils/test-logger.js";
import { writeJsonFileAtomic } from "../atomic-file.js";
import { AgentStorage, type StoredAgentRecord } from "./agent-storage.js";
import { buildConfigOverrides, buildSessionConfig } from "../persistence-hooks.js";
import type { ManagedAgent } from "./agent-manager.js";
import type {
  AgentPermissionRequest,
  AgentProvider,
  AgentSession,
  AgentSessionConfig,
} from "./agent-sdk-types.js";

type ManagedAgentOverrides = Omit<
  Partial<ManagedAgent>,
  "config" | "pendingPermissions" | "session" | "activeForegroundTurnId"
> & {
  config?: Partial<AgentSessionConfig>;
  pendingPermissions?: Map<string, AgentPermissionRequest>;
  session?: AgentSession | null;
  activeForegroundTurnId?: string | null;
  runtimeInfo?: ManagedAgent["runtimeInfo"];
  attention?: ManagedAgent["attention"];
};

function buildManagedAgentConfig(
  provider: AgentProvider,
  cwd: string,
  configOverrides: Partial<AgentSessionConfig>,
): AgentSessionConfig {
  const config: AgentSessionConfig = {
    provider,
    cwd,
    title: configOverrides.title,
    modeId: configOverrides.modeId ?? "plan",
    model: configOverrides.model ?? "gpt-5.1",
    thinkingOptionId: configOverrides.thinkingOptionId,
    providerOptions: configOverrides.providerOptions,
    toolPolicy: configOverrides.toolPolicy,
    systemPrompt: configOverrides.systemPrompt,
    mcpServers: configOverrides.mcpServers,
  };
  return config;
}

function buildDefaultCapabilities() {
  return {
    supportsStreaming: true,
    supportsSessionPersistence: true,
    supportsDynamicModes: true,
    supportsMcpServers: true,
    supportsReasoningStream: true,
    supportsToolInvocations: true,
  };
}

function buildDefaultRuntimeInfo(params: {
  provider: AgentProvider;
  config: AgentSessionConfig;
  sessionId: string;
}) {
  return {
    provider: params.provider,
    sessionId: params.sessionId,
    model: params.config.model ?? null,
    modeId: params.config.modeId ?? null,
  };
}

interface ManagedAgentCore {
  provider: AgentProvider;
  cwd: string;
  lifecycle: ManagedAgent["lifecycle"];
  config: AgentSessionConfig;
  session: AgentSession | null;
  activeForegroundTurnId: string | null;
  now: Date;
}

function resolveManagedAgentCore(overrides: ManagedAgentOverrides): ManagedAgentCore {
  const now = overrides.updatedAt ?? new Date("2025-01-01T00:00:00.000Z");
  const provider = overrides.provider ?? "claude";
  const cwd = overrides.cwd ?? "/tmp/project";
  const lifecycle = overrides.lifecycle ?? "idle";
  const config = buildManagedAgentConfig(provider, cwd, overrides.config ?? {});
  const session = lifecycle === "closed" ? null : (overrides.session ?? ({} as AgentSession));
  const activeForegroundTurnId =
    overrides.activeForegroundTurnId ?? (lifecycle === "running" ? "test-turn-id" : null);
  return { provider, cwd, lifecycle, config, session, activeForegroundTurnId, now };
}

function createManagedAgent(overrides: ManagedAgentOverrides = {}): ManagedAgent {
  const core = resolveManagedAgentCore(overrides);
  return {
    id: overrides.id ?? "agent-test",
    provider: core.provider,
    cwd: core.cwd,
    workspaceId: overrides.workspaceId,
    session: core.session,
    capabilities: overrides.capabilities ?? buildDefaultCapabilities(),
    config: core.config,
    lifecycle: core.lifecycle,
    createdAt: overrides.createdAt ?? core.now,
    updatedAt: overrides.updatedAt ?? core.now,
    availableModes: overrides.availableModes ?? [],
    currentModeId: overrides.currentModeId ?? core.config.modeId ?? null,
    pendingPermissions: overrides.pendingPermissions ?? new Map<string, AgentPermissionRequest>(),
    activeForegroundTurnId: core.activeForegroundTurnId,
    foregroundTurnWaiters: new Set(),
    unsubscribeSession: null,
    timeline: overrides.timeline ?? [],
    attention: overrides.attention ?? { requiresAttention: false },
    runtimeInfo:
      overrides.runtimeInfo ??
      buildDefaultRuntimeInfo({
        provider: core.provider,
        config: core.config,
        sessionId: overrides.sessionId ?? "session-123",
      }),
    persistence: overrides.persistence ?? null,
    lastUserMessageAt: overrides.lastUserMessageAt ?? core.now,
    lastUsage: overrides.lastUsage,
    sessionMetrics: overrides.sessionMetrics,
    lastError: overrides.lastError,
    owner: overrides.owner,
  };
}

function findRecordFile(baseDir: string, agentId: string): string {
  for (const entry of readdirSync(baseDir, { withFileTypes: true })) {
    const candidate = path.join(baseDir, entry.name, `${agentId}.json`);
    if (entry.isDirectory() && existsSync(candidate)) return candidate;
  }
  throw new Error(`No stored record for ${agentId}`);
}
<<<<<<< HEAD
=======

>>>>>>> refs/remotes/upstream/tags/v0.22.4
describe("AgentStorage", () => {
  let tmpDir: string;
  let storagePath: string;
  let storage: AgentStorage;
  const logger = createTestLogger();

  beforeEach(() => {
    tmpDir = mkdtempSync(path.join(os.tmpdir(), "agent-registry-"));
    storagePath = path.join(tmpDir, "agents");
    storage = new AgentStorage(storagePath, logger);
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  test("preserves records after saving and reloading a directory with different capitalization", async () => {
    const cwd = path.join(tmpDir, "Work");
    const alternateCwd = path.join(tmpDir, "work");
    await fs.mkdir(cwd);
    const needsAlias = !existsSync(alternateCwd);
    if (needsAlias) await fs.symlink(cwd, alternateCwd, "junction");
    const timestamp = "2026-01-01T00:00:00.000Z";
    const first = {
      id: "first",
      provider: "codex",
      cwd,
      workspaceId: "one",
      createdAt: timestamp,
      updatedAt: timestamp,
      labels: {},
    };
    const second = { ...first, id: "second", workspaceId: "two" };
    await storage.upsert(first);
    await storage.upsert(second);

    // An existing record can use one cwd spelling in JSON and another in its path.
    const recordPath = findRecordFile(storagePath, first.id);
    if (needsAlias) {
      // Exercise the same on-disk alias on case-sensitive CI filesystems.
      const recordDir = path.dirname(recordPath);
      await fs.symlink(recordDir, recordDir.replace(/Work$/, "work"), "junction");
    }
    await fs.writeFile(recordPath, JSON.stringify({ ...first, cwd: alternateCwd }));
    const loaded = new AgentStorage(storagePath, logger);
    const saved = { ...first, cwd: alternateCwd, title: "Updated conversation" };
    await loaded.upsert(saved);

    const restarted = new AgentStorage(storagePath, logger);
    await expect(restarted.listByWorkspace("one")).resolves.toMatchObject([saved]);
    await expect(restarted.listByWorkspace("two")).resolves.toMatchObject([second]);
    expect((await fs.readdir(path.dirname(recordPath))).sort()).toEqual([
      `${first.id}.json`,
      `${second.id}.json`,
    ]);
  });

  test("removes the previous record file when the cwd moves to a distinct directory", async () => {
    const id = "moved-agent";
    await storage.applySnapshot(createManagedAgent({ id, cwd: "/tmp/first-project" }));
    const previousPath = findRecordFile(storagePath, id);
    await storage.applySnapshot(createManagedAgent({ id, cwd: "/tmp/second-project" }));

    expect(existsSync(previousPath)).toBe(false);
    await expect(new AgentStorage(storagePath, logger).get(id)).resolves.toMatchObject({
      id,
      cwd: "/tmp/second-project",
    });
  });

<<<<<<< HEAD
  test("finish owner and delivery state survive snapshot writes and restart", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const childId = "22222222-2222-4222-8222-222222222222";
    const child = createManagedAgent({ id: childId });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    await expect(storage.armFinishNotice(child, childId, "native")).rejects.toThrow(
      "Finish notice ownership changed",
    );
    const beforeArm = Date.now();
    const armed = await storage.armFinishNotice(child, parentId, "native");
    expect(armed.armedAt).toBeGreaterThanOrEqual(beforeArm);
    expect(armed.armedAt).toBeLessThanOrEqual(Date.now());
    await storage.applySnapshot(child);
    const cost = {
      totalUsd: 17.52,
      lastTurnUsd: 7.87,
      recordedTurns: 2,
      accounts: [{ accountId: null, totalUsd: 17.52 }],
    };
    expect(await storage.recordFinishNotice(childId, "turn-1", "finished", cost)).toMatchObject({
      sessionCost: cost,
      armedAt: armed.armedAt,
      owner: "native",
      parentId,
      messageId: armed.messageId,
      status: "pending",
      turnId: "turn-1",
    });
    const recovered = new AgentStorage(storagePath, logger);
    expect(await recovered.getFinishNotice(childId)).toMatchObject({
      sessionCost: cost,
      armedAt: armed.armedAt,
      owner: "native",
      status: "pending",
      messageId: armed.messageId,
    });
    await recovered.settleFinishNotice(childId, armed.messageId, "delivered", "report-up");
    expect(await new AgentStorage(storagePath, logger).getFinishNotice(childId)).toMatchObject({
      status: "delivered",
      deliveredBy: "report-up",
    });
  });

  test("an upsert of a stale copy keeps the stored finish notice and logs no removal", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    const info = vi.spyOn(logger, "info");
    await storage.applySnapshot(child);
    const stale = (await storage.get(child.id))!;
    const armed = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.applySnapshot(child);
    expect(info).not.toHaveBeenCalledWith(
      expect.anything(),
      "Finish notice removed by record write",
    );
    await storage.upsert({ ...stale, title: "stale copy" });
    expect(await storage.getFinishNotice(child.id)).toMatchObject({ messageId: armed.messageId });
    expect(info).not.toHaveBeenCalledWith(
      expect.anything(),
      "Finish notice removed by record write",
    );
    info.mockRestore();
  });

  test("a stopped turn keeps one pending notice across restart", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const armed = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.recordFinishNotice(child.id, "stopped-turn", "stopped");
    const recovered = new AgentStorage(storagePath, logger);
    expect(await recovered.getFinishNotice(child.id)).toMatchObject({
      status: "pending",
      reason: "stopped",
      messageId: armed.messageId,
    });
    expect(await recovered.recordFinishNotice(child.id, "different-turn", "stopped")).toBeNull();
    await recovered.settleFinishNotice(child.id, armed.messageId, "delivered", "report-up");
    expect(await recovered.recordFinishNotice(child.id, "stopped-turn", "stopped")).toBeNull();
  });

  test("a cancelled finish notice survives restart and permits rearming without dropping pending results", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const first = await storage.armFinishNotice(child, parentId, "report-up");
    expect(await storage.recordFinishNotice(child.id, "cancelled-turn", "cancelled")).toMatchObject(
      { status: "cancelled", messageId: first.messageId },
    );
    expect(await storage.recordFinishNotice(child.id, "cancelled-turn", "finished")).toBeNull();
    const recovered = new AgentStorage(storagePath, logger);
    expect(await recovered.getFinishNotice(child.id)).toMatchObject({
      status: "cancelled",
      messageId: first.messageId,
    });
    const next = (await recovered.rearmFinishNotice(child.id, parentId))!;
    expect(next.status).toBe("armed");
    expect(next.messageId).not.toBe(first.messageId);
    await recovered.recordFinishNotice(child.id, "finished-turn", "finished");
    expect(await recovered.recordFinishNotice(child.id, "cancelled-turn", "cancelled")).toBeNull();
    expect(await recovered.getFinishNotice(child.id)).toMatchObject({
      status: "pending",
      messageId: next.messageId,
      turnId: "finished-turn",
    });
    await recovered.settleFinishNotice(child.id, next.messageId, "delivered", "report-up");
    expect(await recovered.recordFinishNotice(child.id, "finished-turn", "cancelled")).toBeNull();
    expect(await recovered.getFinishNotice(child.id)).toMatchObject({
      status: "delivered",
      messageId: next.messageId,
    });
  });

  test("parent prompt arming creates one saved notice and reuses it within a turn", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    await storage.armFinishNotice(child, parentId, "native");
    const [first, second] = await Promise.all([
      storage.rearmFinishNotice(child.id, parentId, true),
      storage.rearmFinishNotice(child.id, parentId, true),
    ]);
    expect(first).toMatchObject({ status: "armed", parentId });
    expect(second?.messageId).toBe(first?.messageId);
    await storage.recordFinishNotice(child.id, "turn-1", "finished");
    await expect(storage.rearmFinishNotice(child.id, parentId, true)).rejects.toMatchObject({
      code: "FINISH_NOTICE_PENDING",
    });
    expect((await storage.getFinishNotice(child.id))?.messageId).toBe(first?.messageId);
    expect(await storage.rearmFinishNotice(child.id, child.id, true)).toBeNull();
  });

  test("FU-519 reusing an armed notice keeps its time, while a new notice gets a new time", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      const first = await storage.armFinishNotice(child, parentId, "report-up");
      expect(first.armedAt).toBe(now);
      clock.mockReturnValue(now + 100);
      expect(await storage.rearmFinishNotice(child.id, parentId, true)).toEqual(first);
      await storage.recordFinishNotice(child.id, "turn-1", "finished");
      const next = await storage.rearmFinishNotice(child.id, parentId, true);
      expect(next?.armedAt).toBe(now + 100);
      expect(next?.messageId).not.toBe(first.messageId);
      expect(await new AgentStorage(storagePath, logger).getFinishNotice(child.id)).toEqual(next);
    } finally {
      clock.mockRestore();
    }
  });

  test("FU-334 a finished reviewer retains its report when its parent sends another request", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const first = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.recordFinishNotice(child.id, "review-turn", "finished");
    const next = await storage.rearmFinishNotice(child.id, parentId, true);
    expect(next).toMatchObject({ status: "armed", parentId });
    expect(next?.messageId).not.toBe(first.messageId);
    await storage.applySnapshot(child);
    const recovered = new AgentStorage(storagePath, logger);
    expect(await recovered.getFinishNotice(child.id, first.messageId)).toMatchObject({
      status: "pending",
      turnId: "review-turn",
    });
    await recovered.markFinishNoticeSending(child.id, first.messageId);
    await recovered.settleFinishNotice(child.id, first.messageId, "delivered", "report-up");
    expect(await recovered.getFinishNotice(child.id)).toEqual(next);
    expect(await recovered.getFinishNotice(child.id, first.messageId)).toMatchObject({
      status: "delivered",
      deliveredBy: "report-up",
    });
  });

  test("FU-468 an archive built from an earlier copy keeps a notice settled since then", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const armed = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.recordFinishNotice(child.id, "turn-1", "finished");
    await storage.markFinishNoticeSending(child.id, armed.messageId);
    const copyBeforeArchive = await storage.get(child.id);
    await storage.settleFinishNotice(child.id, armed.messageId, "delivered", "report-up");
    await storage.upsert({
      ...copyBeforeArchive!,
      archivedAt: new Date().toISOString(),
      lastStatus: "closed",
    });
    const recovered = new AgentStorage(storagePath, logger);
    expect(await recovered.get(child.id)).toMatchObject({ lastStatus: "closed" });
    expect(await recovered.getFinishNotice(child.id, armed.messageId)).toMatchObject({
      status: "delivered",
      deliveredBy: "report-up",
    });
  });

  test("FU-468 a title patch built from an earlier copy keeps a notice settled since then", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const armed = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.recordFinishNotice(child.id, "turn-1", "finished");
    await storage.markFinishNoticeSending(child.id, armed.messageId);
    const copyBeforePatch = await storage.get(child.id);
    await storage.settleFinishNotice(child.id, armed.messageId, "delivered", "report-up");
    await storage.upsert({ ...copyBeforePatch!, title: "Patched" });
    const recovered = new AgentStorage(storagePath, logger);
    expect(await recovered.get(child.id)).toMatchObject({ title: "Patched" });
    expect(await recovered.getFinishNotice(child.id, armed.messageId)).toMatchObject({
      status: "delivered",
      deliveredBy: "report-up",
    });
  });

  test("FU-334 retained sending notices become unknown after restart without replacing the active notice", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const first = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.recordFinishNotice(child.id, "first-turn", "finished");
    await storage.markFinishNoticeSending(child.id, first.messageId);
    const next = await storage.rearmFinishNotice(child.id, parentId, true);
    const recovered = new AgentStorage(storagePath, logger);
    await recovered.markFinishNoticeUnknown(child.id, first.messageId);
    expect(await recovered.getFinishNotice(child.id, first.messageId)).toMatchObject({
      status: "unknown",
    });
    expect(await recovered.getFinishNotice(child.id)).toEqual(next);
    await expect(
      recovered.settleFinishNotice(child.id, first.messageId, "delivered", "report-up"),
    ).rejects.toThrow("Finish notice already settled");
  });

  test("FU-424 an unknown notice resolves to pending with the same id, or to delivered", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const armed = await storage.armFinishNotice(child, parentId, "report-up");
    await storage.recordFinishNotice(child.id, "turn-1", "finished");
    expect(
      await storage.resolveUnknownFinishNotice(child.id, armed.messageId, { status: "pending" }),
    ).toBeNull();
    await storage.markFinishNoticeSending(child.id, armed.messageId);
    await storage.markFinishNoticeUnknown(child.id, armed.messageId);
    const recovered = new AgentStorage(storagePath, logger);
    expect(
      await recovered.resolveUnknownFinishNotice(child.id, armed.messageId, { status: "pending" }),
    ).toMatchObject({ status: "pending", retryAfterRefusal: true, messageId: armed.messageId });
    await recovered.markFinishNoticeSending(child.id, armed.messageId);
    await recovered.markFinishNoticeUnknown(child.id, armed.messageId);
    await recovered.resolveUnknownFinishNotice(child.id, armed.messageId, {
      status: "delivered",
      deliveredBy: "report-up",
    });
    expect(await new AgentStorage(storagePath, logger).getFinishNotice(child.id)).toMatchObject({
      status: "delivered",
      deliveredBy: "report-up",
      messageId: armed.messageId,
    });
  });

  test("FU-334 a full result queue refuses new work without losing pending results", async () => {
    const parentId = "11111111-1111-4111-8111-111111111111";
    const child = createManagedAgent({ id: "22222222-2222-4222-8222-222222222222" });
    child.labels = { "paseo.parent-agent-id": parentId };
    await storage.applySnapshot(child);
    const first = await storage.armFinishNotice(child, parentId, "report-up");
    for (let index = 0; index < 50; index++) {
      await storage.recordFinishNotice(child.id, `turn-${index}`, "finished");
      if (index < 49) await storage.rearmFinishNotice(child.id, parentId, true);
    }
    const before = await storage.get(child.id);
    await expect(storage.rearmFinishNotice(child.id, parentId, true)).rejects.toMatchObject({
      code: "HELD_QUEUE_FULL",
    });
    expect(await storage.get(child.id)).toEqual(before);
    await storage.settleFinishNotice(child.id, first.messageId, "delivered", "report-up");
    expect(await storage.rearmFinishNotice(child.id, parentId, true)).toMatchObject({
      status: "armed",
    });
  });

  test("actual snapshot persistence omits live recorded usage across restart", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "usage-wire-only",
        lastUsage: {
          inputTokens: 100,
          recorded: {
            provider: "codex",
            source: "codex-app-server-token-usage",
            observedAt: "2026-10-04T00:00:00Z",
            latest: { scope: "unknown", tokens: { inputNew: 70, cacheRead: 30 } },
          },
        },
      }),
    );
    const fresh = new AgentStorage(storagePath, logger);
    const record = await fresh.get("usage-wire-only");
    expect(record).not.toHaveProperty("lastUsage");
    expect(JSON.stringify(record)).not.toContain("recorded");
  });

  test("runtime MCP credentials stay out of new and archived records", async () => {
    const internal = {
      type: "http" as const,
      url: "http://127.0.0.1:6767/mcp/agents?callerAgentId=fixture",
      headers: { Authorization: "fixture-credential", "X-Paseo-Report-Origin": "fixture-witness" },
    };
    const external = { type: "stdio" as const, command: "fixture-mcp" };
    const agent = createManagedAgent({
      id: "runtime-mcp",
      config: { mcpServers: { paseo: internal, external } },
      persistence: {
        provider: "claude",
        sessionId: "fixture-session",
        metadata: { cwd: "/tmp/project", mcpServers: { paseo: internal, external } },
      },
    });
    await storage.applySnapshot(agent);
    const record = await storage.get(agent.id);
    expect(record?.config?.mcpServers).toEqual({ external });
    expect(record?.persistence?.metadata?.mcpServers).toEqual({ external });
    await storage.upsert({ ...record!, archivedAt: "2026-10-15T00:00:00Z" });
    const [project] = await fs.readdir(storagePath);
    const content = await fs.readFile(path.join(storagePath, project, `${agent.id}.json`), "utf8");
    expect(content.includes("fixture-credential")).toBe(false);
    expect(content.includes("fixture-witness")).toBe(false);
    expect(agent.persistence?.metadata?.mcpServers).toHaveProperty("paseo");
  });

  test.each([false, true])(
    "load rewrites legacy runtime MCP credentials; archived=%s",
    async (archived) => {
      const project = path.join(storagePath, "legacy");
      await fs.mkdir(project, { recursive: true });
      const file = path.join(project, "legacy-agent.json");
      const internal = {
        type: "sse",
        url: "http://127.0.0.1:6767/mcp/agents",
        headers: { authorization: "fixture-old-credential" },
      };
      const finishNotice = archived
        ? {
            parentId: "00000000-0000-4000-8000-000000000001",
            owner: "report-up" as const,
            status: "pending" as const,
            messageId: "fixture-finish-notice",
          }
        : undefined;
      await fs.writeFile(
        file,
        JSON.stringify({
          id: "legacy-agent",
          provider: "claude",
          cwd: "/tmp/legacy-project",
          createdAt: "2026-10-01T00:00:00Z",
          updatedAt: "2026-10-01T00:00:00Z",
          archivedAt: archived ? "2026-10-02T00:00:00Z" : null,
          finishNotice,
          config: { mcpServers: { paseo: internal } },
          persistence: {
            provider: "claude",
            sessionId: "legacy-session",
            metadata: { cwd: "/tmp/legacy-project", mcpServers: { paseo: internal } },
          },
        }),
      );
      const fresh = new AgentStorage(storagePath, logger);
      const record = await fresh.get("legacy-agent");
      expect(record?.finishNotice).toEqual(finishNotice);
      expect((await fs.stat(file)).mode & 0o777).toBe(0o600);
      expect(record?.config?.mcpServers).toBeUndefined();
      expect(record?.persistence?.metadata).toEqual({ cwd: "/tmp/legacy-project" });
      const rewritten = await fs.readFile(file, "utf8");
      expect(rewritten.includes("fixture-old-credential")).toBe(false);
      expect(JSON.parse(rewritten).updatedAt).toBe("2026-10-01T00:00:00Z");
    },
  );
=======
  test("workspace and active queries follow updates, removal, and reload", async () => {
    const base = {
      provider: "codex",
      cwd: tmpDir,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      labels: {},
    };
    await storage.upsert({
      ...base,
      id: "a",
      workspaceId: "one",
      lastUserMessageAt: base.createdAt,
    });
    await storage.upsert({ ...base, id: "b", workspaceId: "two", archivedAt: base.createdAt });
    expect((await storage.listActive()).map((r) => r.id)).toEqual(["a"]);
    await storage.upsert({
      ...base,
      id: "a",
      workspaceId: "two",
      lastUserMessageAt: base.updatedAt,
    });
    expect(await storage.listByWorkspaces(["one"])).toEqual([]);
    expect((await storage.listByWorkspaces(["two"])).map((r) => r.id)).toEqual(["a"]);
    expect(
      (await storage.listByWorkspaces(["two"], { includeArchived: true })).map((r) => r.id).sort(),
    ).toEqual(["a", "b"]);
    expect(await storage.lastUserMessageAtByWorkspace(["one", "two"])).toEqual(
      new Map([["two", base.createdAt]]),
    );
    await storage.flush();
    const reloaded = new AgentStorage(storagePath, createTestLogger());
    expect((await reloaded.listActive()).map((r) => r.id)).toEqual(["a"]);
    expect(
      await reloaded.lastUserMessageAtByWorkspace(["two"], { excludeAgentIds: ["a"] }),
    ).toEqual(new Map());
    await reloaded.remove("a");
    expect(await reloaded.listActive()).toEqual([]);
    expect(await reloaded.lastUserMessageAtByWorkspace(["two"])).toEqual(new Map());
  });

  test("record changes report the stored and the removed record once the cache holds them", async () => {
    const base = {
      provider: "codex",
      cwd: tmpDir,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      labels: {},
    };
    const titleOf = (record: StoredAgentRecord | null) => record?.title ?? null;
    const seen: { previous: string | null; next: string | null; stored: Promise<string | null> }[] =
      [];
    storage.onRecordChange(({ previous, next }) => {
      const id = (next ?? previous)!.id;
      seen.push({
        previous: previous?.title ?? null,
        next: next?.title ?? null,
        // What a reader that the listener wakes finds in the store.
        stored: storage.get(id).then(titleOf),
      });
    });

    await storage.upsert({ ...base, id: "a", workspaceId: "one", title: "First" });
    await storage.upsert({ ...base, id: "a", workspaceId: "one", title: "Second" });
    await storage.remove("a");

    expect(seen.map(({ previous, next }) => ({ previous, next }))).toEqual([
      { previous: null, next: "First" },
      { previous: "First", next: "Second" },
      { previous: "Second", next: null },
    ]);
    expect(await Promise.all(seen.map(({ stored }) => stored))).toEqual(["First", "Second", null]);
  });

  test("a listener that throws does not fail the write", async () => {
    storage.onRecordChange(() => {
      throw new Error("listener broke");
    });
    const record = {
      id: "a",
      provider: "codex",
      cwd: tmpDir,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      labels: {},
    };

    await storage.upsert(record);

    await expect(storage.get("a")).resolves.toMatchObject({ id: "a" });
  });

  test("single-agent lookups keep allocations bounded with a large stored history", async () => {
    await fs.mkdir(storagePath, { recursive: true });
    const record = {
      id: "history-0",
      provider: "codex",
      cwd: tmpDir,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      labels: {},
      lastStatus: "idle",
    };
    for (let offset = 0; offset < 2048; offset += 64) {
      await Promise.all(
        Array.from({ length: 64 }, (_, index) => {
          const id = `history-${offset + index}`;
          return fs.writeFile(
            path.join(storagePath, `${id}.json`),
            JSON.stringify({ ...record, id }),
          );
        }),
      );
    }
    await storage.initialize();
    expect(await storage.listAll()).toHaveLength(2048);
    const expected = await storage.get(record.id);
    expect(expected).toMatchObject(record);

    const inspector = new InspectorSession();
    inspector.connect();
    let allocatedBytes = 0;
    let matches = 0;
    try {
      await inspector.post("HeapProfiler.startSampling", {
        samplingInterval: 16384,
        includeObjectsCollectedByMajorGC: true,
        includeObjectsCollectedByMinorGC: true,
      });
      for (let index = 0; index < 1000; index++) {
        if ((await storage.get(record.id)) === expected) matches++;
      }
      const { profile } = await inspector.post("HeapProfiler.stopSampling");
      const sum = (node: HeapProfiler.SamplingHeapProfileNode): number =>
        node.selfSize + node.children.reduce((bytes, child) => bytes + sum(child), 0);
      allocatedBytes = sum(profile.head);
    } finally {
      inspector.disconnect();
    }

    expect(matches).toBe(1000);
    // Copying this history on every lookup allocates >16 MiB. Allow generous
    // sampling/runtime overhead without relying on the host's execution speed.
    expect(allocatedBytes).toBeLessThan(4 * 1024 * 1024);
  });
>>>>>>> refs/remotes/upstream/tags/v0.22.4

  test("applySnapshot persists configs and snapshot metadata", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "agent-1",
        cwd: "/tmp/project",
        currentModeId: "coding",
        lifecycle: "idle",
        config: {
          title: "Initial title",
          modeId: "coding",
          model: "gpt-5.1",
          systemPrompt: "Be terse and explicit.",
          providerOptions: { allowedTools: ["Read"] },
          mcpServers: {
            paseo: {
              type: "stdio",
              command: "node",
              args: ["/tmp/mcp-stdio-socket-bridge-cli.mjs", "--socket", "/tmp/test.sock"],
            },
          },
        },
      }),
    );

    const records = await storage.listAll();
    expect(records).toHaveLength(1);
    const [record] = records;
    expect(record.provider).toBe("claude");
    expect(record.config?.modeId).toBe("coding");
    expect(record.config?.model).toBe("gpt-5.1");
    expect(record.config?.systemPrompt).toBe("Be terse and explicit.");
    expect(record.config?.mcpServers).toEqual({
      paseo: {
        type: "stdio",
        command: "node",
        args: ["/tmp/mcp-stdio-socket-bridge-cli.mjs", "--socket", "/tmp/test.sock"],
      },
    });
    expect(record.lastModeId).toBe("coding");
    expect(record.lastStatus).toBe("idle");

    const reloaded = new AgentStorage(storagePath, createTestLogger());
    const [persisted] = await reloaded.listAll();
    expect(persisted.cwd).toBe("/tmp/project");
    expect(persisted.config?.providerOptions).toEqual({ allowedTools: ["Read"] });
  });

  test("applySnapshot stores and reloads composer values as providerOptions", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "agent-provider-options",
        config: { providerOptions: { fast_mode: true } },
      }),
    );

    const reloaded = new AgentStorage(storagePath, createTestLogger());
    const persisted = await reloaded.get("agent-provider-options");
    expect(persisted?.config?.providerOptions).toEqual({ fast_mode: true });
    expect(buildSessionConfig(persisted!).providerOptions).toEqual({ fast_mode: true });
    expect(buildConfigOverrides(persisted!)).toMatchObject({
      cwd: "/tmp/project",
      providerOptions: { fast_mode: true },
    });
  });

  test("session metrics survive a daemon restart and follow the latest snapshot", async () => {
    const sessionMetrics = [
      { label: "Cost", value: "$1.23" },
      { label: "Cache", value: "82%", tone: "ok" as const },
    ];
    await storage.applySnapshot(createManagedAgent({ id: "agent-metrics", sessionMetrics }));

    const reloaded = new AgentStorage(storagePath, createTestLogger());
    expect((await reloaded.get("agent-metrics"))?.sessionMetrics).toEqual(sessionMetrics);

    await reloaded.applySnapshot(createManagedAgent({ id: "agent-metrics" }));
    const cleared = new AgentStorage(storagePath, createTestLogger());
    expect(await cleared.get("agent-metrics")).not.toHaveProperty("sessionMetrics");
  });

  test("a record stored with featureValues loads them in providerOptions", async () => {
    await storage.applySnapshot(createManagedAgent({ id: "agent-legacy" }));
    const file = findRecordFile(storagePath, "agent-legacy");
    const stored = JSON.parse(await fs.readFile(file, "utf8"));
    stored.config.providerOptions = { allowedTools: ["Read"], fast_mode: false };
    stored.config.featureValues = { fast_mode: true, service_tier: "fast" };
    delete stored.controls;
    stored.features = [
      { type: "toggle", id: "fast_mode", label: "Fast mode", value: true },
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
    ];
    await fs.writeFile(file, JSON.stringify(stored));

    const reloaded = new AgentStorage(storagePath, createTestLogger());
    const persisted = await reloaded.get("agent-legacy");

    // An explicit providerOptions key wins over the same featureValues key.
    expect(persisted?.config?.providerOptions).toEqual({
      allowedTools: ["Read"],
      fast_mode: false,
      service_tier: "fast",
    });
    expect(persisted?.config).not.toHaveProperty("featureValues");
    expect(persisted).not.toHaveProperty("features");
    expect(persisted?.controls).toEqual([
      { type: "toggle", key: "fast_mode", label: "Fast mode" },
      {
        type: "select",
        key: "service_tier",
        label: "Speed",
        defaultValue: "default",
        choices: [
          { value: "default", label: "Normal" },
          { value: "fast", label: "Fast" },
        ],
      },
    ]);

    await reloaded.applySnapshot(createManagedAgent({ id: "agent-legacy" }));
    const rewritten = JSON.parse(await fs.readFile(file, "utf8"));
    expect(rewritten.config).not.toHaveProperty("featureValues");
    expect(rewritten).not.toHaveProperty("features");
  });

  test("applySnapshot stores and reloads a whole tool policy", async () => {
    const toolPolicy = {
      preapproved: [
        { kind: "mcp" as const, server: "hub", tool: "reply" },
        { kind: "tool" as const, name: "Bash" },
      ],
      unmatched: "deny" as const,
      denyMessage: "Nobody is here.",
    };

    await storage.applySnapshot(createManagedAgent({ id: "agent-policy", config: { toolPolicy } }));

    const reloaded = await new AgentStorage(storagePath, logger).get("agent-policy");
    expect(reloaded?.config?.toolPolicy).toEqual(toolPolicy);
  });

  test.each([
    ["no policy", undefined, []],
    [
      "grants only",
      { preapproved: [{ kind: "mcp" as const, server: "hub", tool: "reply" }] },
      [{ kind: "mcp", server: "hub", tool: "reply" }],
    ],
  ])(
    "keeps refusing a daemon-owned agent stored with %s",
    async (_label, toolPolicy, preapproved) => {
      await storage.applySnapshot(
        createManagedAgent({
          id: "agent-owned",
          owner: { kind: "daemon", daemonId: "daemon", executionId: "execution" },
          config: { toolPolicy },
        }),
      );

      const reloaded = await new AgentStorage(storagePath, logger).get("agent-owned");
      expect(reloaded?.config?.toolPolicy).toEqual({ preapproved, unmatched: "deny" });
    },
  );

  test("applySnapshot preserves original createdAt timestamp", async () => {
    const agentId = "agent-created-at";
    const firstTimestamp = new Date("2025-01-01T00:00:00.000Z");
    await storage.applySnapshot(createManagedAgent({ id: agentId, createdAt: firstTimestamp }));

    const initialRecord = await storage.get(agentId);
    expect(initialRecord?.createdAt).toBe(firstTimestamp.toISOString());

    await storage.applySnapshot(
      createManagedAgent({
        id: agentId,
        createdAt: new Date("2025-02-01T00:00:00.000Z"),
        updatedAt: new Date("2025-02-01T00:00:00.000Z"),
        lifecycle: "running",
      }),
    );

    const updatedRecord = await storage.get(agentId);
    expect(updatedRecord?.createdAt).toBe(firstTimestamp.toISOString());
    expect(updatedRecord?.lastStatus).toBe("running");
  });

  test("applySnapshot preserves archivedAt (soft-delete) status", async () => {
    const agentId = "agent-archived";
    await storage.applySnapshot(
      createManagedAgent({
        id: agentId,
        lifecycle: "idle",
      }),
    );

    const archivedAt = "2025-01-03T00:00:00.000Z";
    const recordBeforeArchive = await storage.get(agentId);
    expect(recordBeforeArchive).not.toBeNull();
    await storage.upsert({ ...recordBeforeArchive!, archivedAt });

    await storage.applySnapshot(
      createManagedAgent({
        id: agentId,
        lifecycle: "running",
        updatedAt: new Date("2025-01-04T00:00:00.000Z"),
      }),
    );

    const recordAfterSnapshot = await storage.get(agentId);
    expect(recordAfterSnapshot?.archivedAt).toBe(archivedAt);
  });

  test("stores titles independently of snapshots", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "agent-2",
        provider: "codex",
        cwd: "/tmp/second",
      }),
    );
    await storage.setTitle("agent-2", "Fix Login Bug");

    const current = await storage.get("agent-2");
    expect(current?.title).toBe("Fix Login Bug");

    const reloaded = new AgentStorage(storagePath, createTestLogger());
    const persisted = await reloaded.get("agent-2");
    expect(persisted?.title).toBe("Fix Login Bug");
  });

  test("setTitle throws when the agent record does not exist", async () => {
    await expect(storage.setTitle("missing-agent", "Impossible")).rejects.toThrow(
      "Agent missing-agent not found",
    );
  });

  test("applySnapshot accepts explicit title overrides", async () => {
    const agentId = "agent-override";
    await storage.applySnapshot(createManagedAgent({ id: agentId }), { title: "Provided Title" });

    const record = await storage.get(agentId);
    expect(record?.title).toBe("Provided Title");
  });

  test("applySnapshot preserves custom titles while updating metadata", async () => {
    const agentId = "agent-3";
    await storage.applySnapshot(
      createManagedAgent({
        id: agentId,
        lifecycle: "idle",
        currentModeId: "plan",
      }),
    );
    await storage.setTitle(agentId, "Important Bug Fix");

    await storage.applySnapshot(
      createManagedAgent({
        id: agentId,
        lifecycle: "running",
        currentModeId: "build",
        updatedAt: new Date("2025-01-02T00:00:00.000Z"),
      }),
    );

    const record = await storage.get(agentId);
    expect(record?.title).toBe("Important Bug Fix");
    expect(record?.lastModeId).toBe("build");
    expect(record?.lastStatus).toBe("running");
  });

  test("applySnapshot projects metadata after in-flight archival writes", async () => {
    const agentId = "agent-pending-write";
    await storage.applySnapshot(createManagedAgent({ id: agentId }));
    const initialRecord = await storage.get(agentId);
    expect(initialRecord).not.toBeNull();

    let releasePendingWrite: (() => void) | null = null;
    const pendingWrite = new Promise<void>((resolve) => {
      releasePendingWrite = resolve;
    });

    const storageInternals = storage as unknown as {
      pendingWrites: Map<string, Promise<void>>;
      cache: Map<string, unknown>;
    };
    storageInternals.pendingWrites.set(agentId, pendingWrite);

    const applySnapshotPromise = storage.applySnapshot(
      createManagedAgent({
        id: agentId,
        lifecycle: "running",
        updatedAt: new Date("2025-01-02T00:00:00.000Z"),
      }),
    );

    storageInternals.cache.set(agentId, {
      ...initialRecord!,
      title: "Generated title",
      archivedAt: "2025-01-03T00:00:00.000Z",
    });
    releasePendingWrite?.();

    await applySnapshotPromise;
    const record = await storage.get(agentId);
    expect(record?.title).toBe("Generated title");
    expect(record?.archivedAt).toBe("2025-01-03T00:00:00.000Z");
  });

  // Regression seam for queue-poisoning: a writer whose next write can be
  // gated. `gateNextWrite()` arms ONE write: its `started` promise resolves
  // when that write begins (never on earlier seed writes), and the write
  // stays pending until the test calls `fail()` (rejects it) or `release()`
  // (lets it land through the real atomic writer). Tests therefore observe
  // and control the exact interleaving instead of racing microtasks.
  function createControlledWriter() {
    interface GatedWrite {
      started: Promise<void>;
      fail: () => void;
      release: () => void;
    }
    let armed: {
      started: PromiseWithResolvers<void>;
      pending: PromiseWithResolvers<void>;
    } | null = null;
    return {
      gateNextWrite(): GatedWrite {
        const started = Promise.withResolvers<void>();
        const pending = Promise.withResolvers<void>();
        armed = { started, pending };
        return {
          started: started.promise,
          fail: () => pending.reject(new Error("Simulated write failure")),
          release: () => pending.resolve(),
        };
      },
      writeRecord: async (filePath: string, record: StoredAgentRecord) => {
        if (armed) {
          const current = armed;
          armed = null;
          current.started.resolve();
          await current.pending.promise;
        }
        await writeJsonFileAtomic(filePath, record);
      },
    };
  }

  test("a failed write does not drop the snapshot queued behind it", async () => {
    const writer = createControlledWriter();
    const controlled = new AgentStorage(storagePath, logger, { writeRecord: writer.writeRecord });
    const agentId = "agent-poisoned-queue";
    const cwd = "/tmp/b2project";
    await controlled.applySnapshot(createManagedAgent({ id: agentId, cwd }), { title: "Seed" });

    // Gate the FIRST title write: it starts, stays pending, then fails. The
    // second snapshot queues behind it and must still land.
    const gated = writer.gateNextWrite();
    const first = controlled.applySnapshot(
      createManagedAgent({
        id: agentId,
        cwd,
        lifecycle: "running",
        updatedAt: new Date("2025-01-02T00:00:00.000Z"),
      }),
      { title: "First" },
    );
    await gated.started;
    const second = controlled.applySnapshot(
      createManagedAgent({
        id: agentId,
        cwd,
        lifecycle: "running",
        updatedAt: new Date("2025-01-03T00:00:00.000Z"),
      }),
      { title: "Second" },
    );

    gated.fail();
    await expect(first).rejects.toThrow("Simulated write failure");
    await expect(second).resolves.toBeUndefined();
    await controlled.flush();

    await expect(controlled.get(agentId)).resolves.toMatchObject({ title: "Second" });
    const reloaded = await new AgentStorage(storagePath, logger).get(agentId);
    expect(reloaded?.title).toBe("Second");
    expect(reloaded?.lastStatus).toBe("running");
  });

  test("remove completes when the pending write fails and keeps the success-path fence", async () => {
    const writer = createControlledWriter();
    const controlled = new AgentStorage(storagePath, logger, { writeRecord: writer.writeRecord });
    const agentId = "agent-poisoned-remove";
    const cwd = "/tmp/b2removeproject";
    await controlled.applySnapshot(createManagedAgent({ id: agentId, cwd }), { title: "Seed" });
    const recordPath = findRecordFile(storagePath, agentId);

    // The doomed write STARTS (already inside the writer) before remove()
    // fences: the fence cannot skip it, so it runs to its rejection and
    // remove()'s caught tail must absorb it. Restoring the old uncaught
    // wait here makes remove() reject and this test fail.
    const gated = writer.gateNextWrite();
    const failing = controlled.applySnapshot(
      createManagedAgent({
        id: agentId,
        cwd,
        lifecycle: "running",
        updatedAt: new Date("2025-01-02T00:00:00.000Z"),
      }),
      { title: "Doomed" },
    );
    await gated.started;

    const failingRejects = expect(failing).rejects.toThrow("Simulated write failure");
    const removal = controlled.remove(agentId);
    gated.fail();

    await failingRejects;
    await expect(removal).resolves.toBeUndefined();

    expect(existsSync(recordPath)).toBe(false);
    await expect(controlled.get(agentId)).resolves.toBeNull();

    // remove() never clears the deleting fence, on success either: a later
    // write for the removed id is a no-op, while a new agent id works.
    const record: StoredAgentRecord = {
      id: agentId,
      provider: "codex",
      cwd,
      createdAt: "2025-01-01T00:00:00.000Z",
      updatedAt: "2025-01-01T00:00:00.000Z",
      labels: {},
    };
    await expect(controlled.upsert(record)).resolves.toBeUndefined();
    await expect(controlled.get(agentId)).resolves.toBeNull();
    expect(existsSync(recordPath)).toBe(false);

    await controlled.upsert({ ...record, id: "agent-after-remove" });
    await expect(controlled.get("agent-after-remove")).resolves.toMatchObject({
      id: "agent-after-remove",
    });
    expect(() => findRecordFile(storagePath, "agent-after-remove")).not.toThrow();
  });

  test("list returns all agents including internal ones", async () => {
    // Create a normal agent
    await storage.applySnapshot(
      createManagedAgent({
        id: "normal-agent",
        cwd: "/tmp/project",
      }),
    );

    // Create an internal agent
    await storage.applySnapshot(
      createManagedAgent({
        id: "internal-agent",
        cwd: "/tmp/project",
        config: { internal: true },
      }),
      { internal: true },
    );

    // Registry should return all agents - filtering is done at the manager level
    const records = await storage.listAll();
    expect(records).toHaveLength(2);
  });

  test("get returns internal agents by ID", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "internal-agent",
        cwd: "/tmp/project",
        config: { internal: true },
      }),
      { internal: true },
    );

    const record = await storage.get("internal-agent");
    expect(record).not.toBeNull();
    expect(record?.internal).toBe(true);
  });

  test("queries agents by provider session and native handle", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "matching-session",
        provider: "codex",
        persistence: {
          provider: "codex",
          sessionId: "session-1",
          nativeHandle: "thread-1",
        },
      }),
    );
    await storage.applySnapshot(
      createManagedAgent({
        id: "other-session",
        provider: "codex",
        persistence: { provider: "codex", sessionId: "session-2" },
      }),
    );

    await expect(storage.listByProviderSession("codex", "session-1")).resolves.toMatchObject([
      { id: "matching-session" },
    ]);
    await expect(storage.listByProviderSession("codex", "thread-1")).resolves.toMatchObject([
      { id: "matching-session" },
    ]);
  });

  test("queries agents by workspace", async () => {
    await storage.applySnapshot(
      createManagedAgent({ id: "workspace-agent", workspaceId: "workspace-1" }),
    );
    await storage.applySnapshot(
      createManagedAgent({ id: "other-workspace-agent", workspaceId: "workspace-2" }),
    );

    await expect(storage.listByWorkspace("workspace-1")).resolves.toMatchObject([
      { id: "workspace-agent" },
    ]);
  });

  test("internal flag is persisted and reloaded", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "internal-agent",
        cwd: "/tmp/project",
        config: { internal: true },
      }),
      { internal: true },
    );

    // Reload the registry from disk
    const reloaded = new AgentStorage(storagePath, createTestLogger());
    const record = await reloaded.get("internal-agent");
    expect(record?.internal).toBe(true);

    // Registry returns all agents - filtering happens at manager level
    const records = await reloaded.listAll();
    expect(records).toHaveLength(1);
    expect(records[0]?.internal).toBe(true);
  });

  test("Windows drive-letter paths produce valid directory names", async () => {
    await storage.applySnapshot(
      createManagedAgent({
        id: "win-agent",
        cwd: "D:\\Users\\dev\\MyProject",
      }),
    );

    const record = await storage.get("win-agent");
    expect(record).not.toBeNull();

    // The persisted directory must not contain a colon (invalid on Windows)
    const dirs = readdirSync(storagePath);
    expect(dirs).toHaveLength(1);
    expect(dirs[0]).not.toContain(":");
    expect(dirs[0]).toBe("D-Users-dev-MyProject");
  });

  test("remove deletes all duplicate record files across project directories", async () => {
    const agentId = "agent-duplicate";

    // Create a valid record file in two different project directories to simulate
    // storage migrations/duplication. Only one copy will be referenced in-memory,
    // but deletion should remove *all* copies on disk.
    const recordA = await (async () => {
      await storage.applySnapshot(
        createManagedAgent({
          id: agentId,
          cwd: "/tmp/project-a",
          provider: "codex",
        }),
      );
      const record = await storage.get(agentId);
      expect(record).not.toBeNull();
      return record!;
    })();

    const projectDirB = path.join(storagePath, "tmp-project-b");
    await fs.mkdir(projectDirB, { recursive: true });
    const duplicatePathB = path.join(projectDirB, `${agentId}.json`);
    await fs.writeFile(
      duplicatePathB,
      JSON.stringify({ ...recordA, cwd: "/tmp/project-b" }, null, 2),
      "utf8",
    );

    // Force a reload so the registry has to discover from disk (and may choose either copy).
    const reloaded = new AgentStorage(storagePath, createTestLogger());
    const before = await reloaded.listAll();
    expect(before.map((r) => r.id)).toContain(agentId);

    await reloaded.remove(agentId);

    const hasAnyRecordFile = async () => {
      const projects = await fs
        .readdir(storagePath, { withFileTypes: true })
        .catch(() => [] as Awaited<ReturnType<typeof fs.readdir>>);
      const exists = await Promise.all(
        projects
          .filter((project) => project.isDirectory())
          .map(async (project) => {
            const candidate = path.join(storagePath, project.name, `${agentId}.json`);
            try {
              await fs.access(candidate);
              return true;
            } catch {
              return false;
            }
          }),
      );
      return exists.some((present) => present);
    };

    expect(await hasAnyRecordFile()).toBe(false);

    const afterReload = new AgentStorage(storagePath, createTestLogger());
    const after = await afterReload.listAll();
    expect(after.some((r) => r.id === agentId)).toBe(false);
  });
});

// Orca R3a (DESIGN-R R-M18). Boot normalisation of dead turns, and the durable interruption marker.
describe("interrupted-turn normalisation", () => {
  let dir: string;
  const logger = createTestLogger();
  const at = "2026-09-23T22:10:00.000Z";
  const userAt = "2026-09-23T22:09:00.000Z";
  const marker = { detectedAt: "2026-09-23T22:30:00.000Z", bootId: "boot-2" };
  const seed = (id: string, extra: Record<string, unknown>) => ({
    id,
    provider: "claude",
    cwd: "/tmp/project",
    createdAt: at,
    updatedAt: at,
    lastActivityAt: at,
    lastUserMessageAt: userAt,
    title: null,
    labels: {},
    lastStatus: "running",
    lastModeId: null,
    config: null,
    ...extra,
  });
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "paseo-interrupted-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  test("R-M18: only non-archived, non-internal running/initializing records change, with timestamps byte-identical", async () => {
    const storage = new AgentStorage(dir, logger);
    const records = [
      seed("run", {}),
      seed("init", { lastStatus: "initializing" }),
      seed("archived", { archivedAt: at }),
      seed("internal", { internal: true }),
      seed("idle", { lastStatus: "idle" }),
      seed("loaded", {}),
    ];
    for (const record of records) await storage.upsert(record as never);
    const before = new Map((await storage.list()).map((r) => [r.id, structuredClone(r)]));
    const changed = await storage.normalizeInterruptedTurns(marker, (id) => id === "loaded");
    expect(changed).toEqual(["init", "run"]);
    const after = new Map((await new AgentStorage(dir, logger).list()).map((r) => [r.id, r]));
    for (const id of ["run", "init"]) {
      const r = after.get(id)!,
        b = before.get(id)!;
      expect(r.lastStatus).toBe("idle");
      expect(r.interruptedTurn).toEqual({
        previousStatus: b.lastStatus,
        detectedAt: marker.detectedAt,
        bootId: "boot-2",
        lastUserMessageAt: userAt,
      });
      expect(r.updatedAt).toBe(b.updatedAt);
      expect(r.lastUserMessageAt).toBe(b.lastUserMessageAt);
      expect({ ...r, lastStatus: b.lastStatus, interruptedTurn: undefined }).toEqual({
        ...b,
        interruptedTurn: undefined,
      });
    }
    for (const id of ["archived", "internal", "idle", "loaded"])
      expect(after.get(id)).toEqual(before.get(id));
    // Idempotent: a second pass finds nothing to do.
    await expect(
      storage.normalizeInterruptedTurns(marker, (id) => id === "loaded"),
    ).resolves.toEqual([]);
  });

  test("the marker survives snapshot flushes until the agent receives a new user message", async () => {
    const storage = new AgentStorage(dir, logger);
    await storage.upsert(seed("agent-1", {}) as never);
    await storage.normalizeInterruptedTurns(marker);
    await storage.applySnapshot(
      createManagedAgent({
        id: "agent-1",
        cwd: "/tmp/project",
        lifecycle: "idle",
        lastUserMessageAt: new Date(userAt),
      }),
    );
    expect((await storage.get("agent-1"))?.interruptedTurn?.previousStatus).toBe("running");
    await storage.applySnapshot(
      createManagedAgent({
        id: "agent-1",
        cwd: "/tmp/project",
        lifecycle: "running",
        lastUserMessageAt: new Date("2026-09-24T08:00:00.000Z"),
      }),
    );
    const next = await storage.get("agent-1");
    expect(next?.interruptedTurn).toBeUndefined();
    expect(next?.lastStatus).toBe("running");
  });

  test("a turn running at daemon shutdown keeps its interruption marker through the closed write", async () => {
    const storage = new AgentStorage(dir, logger);
    await storage.upsert(seed("agent-3", {}) as never);
    const shutdown = {
      previousStatus: "running" as const,
      detectedAt: marker.detectedAt,
      bootId: "shutdown-1",
      lastUserMessageAt: userAt,
    };
    await storage.markShutdownInterruption("agent-3", shutdown);
    await storage.applySnapshot(
      createManagedAgent({
        id: "agent-3",
        cwd: "/tmp/project",
        lifecycle: "closed",
        lastUserMessageAt: new Date(userAt),
      }),
    );
    const stored = await new AgentStorage(dir, logger).get("agent-3");
    expect(stored?.lastStatus).toBe("closed");
    expect(stored?.interruptedTurn).toEqual(shutdown);
  });

  test("single-agent normalisation never touches an agent that was loaded in the meantime", async () => {
    const storage = new AgentStorage(dir, logger);
    await storage.upsert(seed("agent-2", {}) as never);
    await expect(
      storage.normalizeInterruptedTurn("agent-2", marker, () => false),
    ).resolves.toBeNull();
    expect((await storage.get("agent-2"))?.lastStatus).toBe("running");
    await expect(
      storage.normalizeInterruptedTurn("agent-2", marker, () => true),
    ).resolves.toMatchObject({ lastStatus: "idle" });
  });
});

describe("stored-agent projection backstop", () => {
  test("R-M18: an agent no process has loaded never projects running; the marker travels with it", async () => {
    const { buildStoredAgentPayload } = await import("./agent-projections.js");
    const base = {
      id: "agent-x",
      provider: "claude",
      cwd: "/tmp/project",
      createdAt: "2026-09-23T22:10:00.000Z",
      updatedAt: "2026-09-23T22:10:00.000Z",
      lastUserMessageAt: null,
      title: null,
      labels: {},
      lastModeId: null,
      config: null,
    } as const;
    for (const lastStatus of ["running", "initializing"] as const)
      expect(buildStoredAgentPayload({ ...base, lastStatus } as never, ["claude"]).status).toBe(
        "idle",
      );
    for (const lastStatus of ["idle", "error", "closed"] as const)
      expect(buildStoredAgentPayload({ ...base, lastStatus } as never, ["claude"]).status).toBe(
        lastStatus,
      );
    const marker = {
      previousStatus: "running",
      detectedAt: "2026-09-23T22:30:00.000Z",
      bootId: "b",
      lastUserMessageAt: null,
    } as const;
    expect(
      buildStoredAgentPayload({ ...base, lastStatus: "idle", interruptedTurn: marker } as never, [
        "claude",
      ]).interruptedTurn,
    ).toEqual(marker);
    expect(
      "interruptedTurn" in
        buildStoredAgentPayload({ ...base, lastStatus: "idle" } as never, ["claude"]),
    ).toBe(false);
  });
});

// Orca R3a, review F1. Each normalisation re-reads the record inside the write queue; nothing may be written from the
// snapshot taken when the records were listed.
describe("interrupted-turn normalisation uses the current record", () => {
  let dir: string;
  const logger = createTestLogger();
  const at = "2026-09-23T22:10:00.000Z";
  const marker = { detectedAt: "2026-09-23T22:30:00.000Z", bootId: "boot-3" };
  const seed = (id: string) => ({
    id,
    provider: "claude",
    cwd: "/tmp/project",
    createdAt: at,
    updatedAt: at,
    lastUserMessageAt: at,
    title: null,
    labels: {},
    lastStatus: "running",
    lastModeId: null,
    config: null,
  });
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), "paseo-current-record-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  interface Internals {
    cache: Map<string, Record<string, unknown>>;
    queueRecordMutation: (id: string, mutate: unknown) => Promise<void>;
  }
  // Runs `between` after normalisation has listed and filtered its records but before its queued write reads one:
  // the window in which another write can land or a record can go away.
  function interpose(storage: AgentStorage, between: (id: string, internals: Internals) => void) {
    const internals = storage as unknown as Internals,
      queue = internals.queueRecordMutation.bind(storage);
    internals.queueRecordMutation = (id, mutate) => {
      between(id, internals);
      return queue(id, mutate);
    };
  }

  test("F1a: a change that landed after the listing is kept, not reverted from the stale snapshot", async () => {
    const storage = new AgentStorage(dir, logger);
    await storage.upsert(seed("changed") as never);
    interpose(storage, (id, i) => {
      i.cache.set(id, { ...i.cache.get(id)!, title: "Renamed meanwhile", archivedAt: null });
    });
    await expect(storage.normalizeInterruptedTurns(marker)).resolves.toEqual(["changed"]);
    const record = await new AgentStorage(dir, logger).get("changed");
    expect(record?.title).toBe("Renamed meanwhile");
    expect(record?.lastStatus).toBe("idle");
  });

  test("F1b: a record that is gone by the time of the write is not resurrected", async () => {
    const storage = new AgentStorage(dir, logger);
    await storage.upsert(seed("gone") as never);
    interpose(storage, (id, i) => {
      i.cache.delete(id);
    });
    await expect(storage.normalizeInterruptedTurns(marker)).resolves.toEqual([]);
    expect(await storage.get("gone")).toBeNull();
    // And through the real remove() (its own directory): its delete fence also refuses any queued write.
    const removedDir = path.join(dir, "removed-case");
    const other = new AgentStorage(removedDir, logger);
    await other.upsert(seed("removed") as never);
    await other.remove("removed");
    await expect(other.normalizeInterruptedTurns(marker)).resolves.toEqual([]);
    expect(await new AgentStorage(removedDir, logger).get("removed")).toBeNull();
  });

  test("F1c: the single-agent path writes from the record current at the write", async () => {
    const storage = new AgentStorage(dir, logger);
    await storage.upsert(seed("single") as never);
    interpose(storage, (id, i) => {
      i.cache.set(id, { ...i.cache.get(id)!, title: "Renamed meanwhile" });
    });
    await expect(
      storage.normalizeInterruptedTurn("single", marker, () => true),
    ).resolves.toMatchObject({ title: "Renamed meanwhile", lastStatus: "idle" });
  });
});
