import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createTestLogger } from "../../../test-utils/test-logger.js";
import { AgentStorage, parseStoredAgentRecord } from "../agent-storage.js";
import { createRestartRecovery } from "./index.js";

test("recover 20 agents at most two at once and release a slot after failure", async () => {
  const root = await mkdtemp(join(tmpdir(), "resume-limit-"));
  try {
    const storage = new AgentStorage(root, createTestLogger());
    const ids = Array.from({ length: 20 }, (_, i) => `worker-${i}`);
    const now = new Date().toISOString();
    for (const id of ids) {
      await storage.upsert(
        parseStoredAgentRecord({
          id,
          lastStatus: "running",
          provider: "codex",
          cwd: root,
          createdAt: now,
          updatedAt: now,
        }),
      );
    }
    const started: string[] = [];
    const failed: string[] = [];
    let active = 0;
    let peak = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const recovery = createRestartRecovery({
      storage,
      settings: () => ({ enabled: true, prompt: "Continue" }),
      eligible: async () => true,
      dispatch: async (id) => {
        started.push(id);
        peak = Math.max(peak, ++active);
        if (started.length === 2) release();
        try {
          await gate;
          await new Promise((resolve) => setTimeout(resolve, 20));
          if (id === ids[0]) throw new Error("provider unavailable");
        } finally {
          active--;
        }
      },
      report: (id) => failed.push(id),
    });
    await recovery.prepareStartup();
    recovery.resumePending();
    recovery.resumePending();
    const signal = AbortSignal.timeout(10000);
    await Promise.all(ids.map((id) => recovery.waitForResume(id, signal)));
    expect(peak).toBe(2);
    expect(started.sort()).toEqual(ids.sort());
    expect(failed).toEqual(["worker-0"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
