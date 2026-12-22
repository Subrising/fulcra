import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  loadPersistedConfig,
  loadPersistedConfigAsync,
  readPersistedConfig,
} from "./persisted-config.js";
import { AgentStorage, parseStoredAgentRecord } from "./agent/agent-storage.js";
import { createTestLogger } from "../test-utils/test-logger.js";
import { createRestartRecovery } from "./agent/restart-recovery/index.js";

const legacy = {
  memoryGuard: { enabled: true, freeMemoryPercent: 19 },
  idleLeadNudgeMinIntervalMinutes: 45,
};
function copy(config: unknown) {
  const home = mkdtempSync(join(tmpdir(), "fulcra-migrate-"));
  const file = join(home, "config.json");
  writeFileSync(file, JSON.stringify(config));
  return { home, read: () => readFileSync(file, "utf8") };
}
it.each([loadPersistedConfig, loadPersistedConfigAsync])(
  "Fulcra migration validates then saves once with %s",
  async (load) => {
    const data = { app: { baseUrl: null }, daemon: { ...legacy, listen: "127.0.0.1:12345" } };
    const { home, read } = copy(data);
    expect(readPersistedConfig(home)).toMatchObject({ fulcra: legacy });
    expect(JSON.parse(read())).toEqual(data);
    await load(home);
    const persisted = read();
    expect(JSON.parse(persisted)).toEqual({
      app: {},
      daemon: { listen: data.daemon.listen },
      fulcra: legacy,
    });
    await load(home);
    expect(read()).toBe(persisted);
  },
);
it.each([
  { unexpected: true },
  { memoryGuard: { freeMemoryPercent: 0 } },
  { idleLeadNudgeMinIntervalMinutes: -1 },
])("Fulcra migration refuses invalid input without replacing the copy", (bad) => {
  const data = { app: { baseUrl: null }, daemon: { ...legacy, ...bad } };
  const { home, read } = copy(data);
  expect(() => loadPersistedConfig(home)).toThrow();
  expect(JSON.parse(read())).toEqual(data);
});
it("Fulcra migration uses explicit settings before old values and retains an app URL", () => {
  const data = {
    app: { baseUrl: "https://example.org" },
    daemon: legacy,
    fulcra: { memoryGuard: { enabled: false } },
  };
  const { home } = copy(data);
  expect(loadPersistedConfig(home)).toMatchObject({
    app: data.app,
    fulcra: {
      memoryGuard: { enabled: false, freeMemoryPercent: 19 },
      idleLeadNudgeMinIntervalMinutes: 45,
    },
  });
});
it("Fulcra migration only resumes the same interrupted turn once and leaves archived records untouched", async () => {
  const home = mkdtempSync(join(tmpdir(), "fulcra-resume-"));
  const storage = new AgentStorage(home, createTestLogger());
  const now = new Date().toISOString();
  const interruptedTurn = {
    previousStatus: "running",
    detectedAt: now,
    bootId: null,
    lastUserMessageAt: now,
  };
  for (const id of ["open", "stale", "archive"]) {
    await storage.upsert(
      parseStoredAgentRecord({
        id,
        provider: "codex",
        cwd: home,
        updatedAt: now,
        createdAt: now,
        lastUserMessageAt: id === "stale" ? null : now,
        interruptedTurn,
        lastStatus: id === "archive" ? "running" : "idle",
        ...(id === "archive" ? { archivedAt: now } : {}),
      }),
    );
  }
  const archived = await storage.get("archive");
  const calls: string[] = [];
  for (let boot = 0; boot < 2; boot++) {
    const recovery = createRestartRecovery({
      storage,
      settings: () => ({ enabled: true, prompt: "continue" }),
      eligible: async () => true,
      dispatch: async (id) => calls.push(id),
      report: () => {
        throw new Error("recovery failed");
      },
    });
    await recovery.prepareStartup();
    recovery.resumePending();
    await recovery.waitForResume("open", AbortSignal.timeout(2000));
  }
  expect(calls).toEqual(["open"]);
  expect(await storage.get("archive")).toEqual(archived);
});
