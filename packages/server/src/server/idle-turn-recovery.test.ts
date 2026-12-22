import { expect, test, vi } from "vitest";
import { createTestLogger } from "../test-utils/test-logger.js";
import { AgentTimeline } from "./agent/timeline/index.js";
import { SqliteTimelineBackend } from "./agent/timeline/internal/sqlite-backend.js";
import { openTestTimelineDatabase } from "./agent/timeline/testing.js";
import { IdleTurnRecovery, IDLE_TURN_PROMPT } from "./idle-turn-recovery.js";

function fixture() {
  const backend = new SqliteTimelineBackend(openTestTimelineDatabase());
  const timeline = new AgentTimeline(backend);
  const logger = createTestLogger();
  const warn = vi.spyOn(logger, "warn");
  const scope = { agentId: "worker" };
  const reader = {
    getLoadedTimelineHead: () => timeline.describe(scope),
    getLastAssistantMessage: () => timeline.lastAssistantMessage(scope),
    fetchTimeline: (_id: string, options?: Parameters<AgentTimeline["fetch"]>[1]) =>
      timeline.fetch(scope, options),
  };
  const recovery = new IdleTurnRecovery(reader, logger);
  const start = vi.fn(async (_receipt: string) => {});
  const handle = () => recovery.handle(scope.agentId, () => true, start);
  const seed = (epoch: string, seq: number, prompt = "do work") =>
    timeline.create(scope, {
      epoch,
      nextSeq: seq - 299,
      entries: [
        { item: { type: "user_message", text: prompt } },
        ...Array.from({ length: 299 }, (_, i) => ({
          item: {
            type: "tool_call" as const,
            callId: String(i),
            name: "read",
            status: "completed" as const,
            error: null,
            detail: { type: "read" as const, filePath: "file" },
          },
        })),
      ],
    });
  return { backend, timeline, scope, recovery, start, handle, seed, warn };
}

test("live tail review: equal tail lengths distinguish new sequences and epochs", async () => {
  const f = fixture();
  for (const [epoch, seq] of [
    ["a", 300],
    ["a", 428],
    ["b", 428],
  ] as const) {
    await f.seed(epoch, seq);
    expect(await f.handle()).toBe("continued");
    expect(await f.handle()).toBe("duplicate");
  }
  expect(f.start).toHaveBeenCalledTimes(3);
  expect(new Set(f.start.mock.calls.map((call) => call[0])).size).toBe(3);
});

test("live tail review: an older page fault still reports BLOCKED", async () => {
  const f = fixture();
  await f.seed("a", 300);
  const read = f.backend.fetch.bind(f.backend);
  vi.spyOn(f.backend, "fetch").mockImplementation((scope, o) => {
    if (o.direction === "before") throw new Error("older page unavailable");
    return read(scope, o);
  });
  const results = [await f.handle(), await f.handle()];
  expect(
    results.filter((r) => typeof r === "object" && r.blocked.startsWith("BLOCKED")),
  ).toHaveLength(1);
  expect(f.warn).toHaveBeenCalledOnce();
  expect(f.start).not.toHaveBeenCalled();
});

test("live tail review: an unreadable lead answer suppresses a nudge", async () => {
  const f = fixture();
  await f.timeline.create(f.scope, {
    entries: [{ item: { type: "assistant_message", text: "checking work" } }],
  });
  const allow = (now: number) => f.recovery.allowLeadNudge("lead", now, 60);
  expect(await allow(100)).toBe(true);
  vi.spyOn(f.backend, "lastAssistantMessage").mockImplementationOnce(() => {
    throw new Error("answer unavailable");
  });
  expect(await allow(160)).toBe(false);
  expect(await allow(159)).toBe(false);
  expect(await allow(161)).toBe(true);
});

test("a recovery prompt beyond the first page prevents a second continuation", async () => {
  const f = fixture();
  await f.seed("a", 300, IDLE_TURN_PROMPT);
  expect(await f.handle()).toMatchObject({ blocked: expect.stringContaining("BLOCKED") });
  expect(f.start).not.toHaveBeenCalled();
});

test("a deliberate wait cannot initiate recovery", async () => {
  const f = fixture();
  await f.seed("a", 300);
  await f.timeline.append(f.scope, [{ item: { type: "assistant_message", text: "WAITING job" } }]);
  expect(await f.handle()).toBeUndefined();
  expect(f.start).not.toHaveBeenCalled();
});
