import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { AgentStorage, parseStoredAgentRecord } from "../agent/agent-storage.js";
import { createTestLogger } from "../../test-utils/test-logger.js";
import { createDaemonTestContext } from "../test-utils/daemon-test-context.js";

const stamp = "2026-12-20T01:00:00.000Z";

test("one history that does not import does not stop the daemon or its timers", async () => {
  const root = createTempDirSync("legacy-history-");
  const work = createTempDirSync("legacy-history-work-");
  onTestFinished(() => {
    removeTempDirSync(root);
    removeTempDirSync(work);
  });
  const home = path.join(root, ".paseo");
  const journals = path.join(home, "native-timeline-journal");
  mkdirSync(journals, { recursive: true });
  const journal = (id: string) =>
    path.join(journals, createHash("sha256").update(id).digest("hex") + ".jsonl");
  const ids = Array.from({ length: 5 }, () => randomUUID());
  const bad = ids[0]!;
  const storage = new AgentStorage(path.join(home, "agents"), createTestLogger());
  const contents = new Map<string, string>();
  for (const id of ids) {
    await storage.upsert(
      parseStoredAgentRecord({
        id,
        provider: "codex",
        cwd: work,
        createdAt: stamp,
        updatedAt: stamp,
        persistence: { provider: "codex", sessionId: "made-up-" + id },
        // The bad chat was in a turn, so the start also tries to resume it.
        ...(id === bad ? { lastStatus: "running", resumeOnStartup: true } : {}),
      }),
    );
    const rows = [
      { seq: 1, timestamp: stamp, item: { type: "user_message", text: "one\u2028two" } },
    ];
    const lines = [
      { version: 1, agentId: id, epoch: randomUUID() },
      { op: "append", rows },
    ];
    contents.set(id, lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
    writeFileSync(journal(id), contents.get(id)!);
  }
  writeFileSync(journal(bad), contents.get(bad)! + "{");

  const options = { paseoHomeRoot: root, workDir: work, cleanup: false, resumeOnStartup: true };
  const first = await createDaemonTestContext(options);
  const timer = await first.client.scheduleCreate({
    prompt: "made-up timer",
    cadence: { type: "cron", expression: "0 9 1 1 *" },
    target: { type: "agent", agentId: bad },
  });
  expect(timer.error).toBeNull();
  for (const id of ids.slice(1)) {
    const page = await first.client.fetchAgentTimeline(id, { limit: 0 });
    expect(page.entries.map((entry) => entry.item)).toEqual([
      { type: "user_message", text: "one\u2028two" },
    ]);
  }
  await expect(first.client.fetchAgentTimeline(bad, { limit: 0 })).rejects.toThrow(
    "cannot be imported",
  );
  await expect(first.client.sendAgentMessage(bad, "new message")).rejects.toThrow(
    "cannot be imported",
  );
  // The timer fires into the bad chat: the run fails, the timer stays.
  await first.client.scheduleRunOnce({ id: timer.schedule!.id });
  const fired = await first.client.scheduleInspect({ id: timer.schedule!.id });
  expect(fired.schedule?.status).toBe("active");
  expect(fired.schedule?.runs.map((run) => run.status)).toEqual(["failed"]);
  expect(fired.schedule?.runs[0]!.error).toContain("cannot be imported");
  await first.cleanup();
  expect(readFileSync(journal(bad), "utf8")).toBe(contents.get(bad)! + "{");

  writeFileSync(journal(bad), contents.get(bad)!);
  const second = await createDaemonTestContext(options);
  onTestFinished(() => second.cleanup());
  const page = await second.client.fetchAgentTimeline(bad, { limit: 0 });
  expect(page.entries.map((entry) => entry.item)).toEqual([
    { type: "user_message", text: "one\u2028two" },
  ]);
  const listed = await second.client.scheduleList();
  expect(listed.schedules.map((schedule) => schedule.status)).toEqual(["active"]);
});
