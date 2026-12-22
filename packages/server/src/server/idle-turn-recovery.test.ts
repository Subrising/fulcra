import { expect, test, vi } from "vitest";
import type { AgentManager } from "./agent/agent-manager.js";
import { FINAL_INPUT_CHECK, type AgentTimelineItem } from "./agent/agent-sdk-types.js";
import {
  assertFinalInputCheck,
  failFinalInputHandoff,
  recordFinalInputHandoff,
} from "./agent/final-input-check.js";
import { createTestLogger } from "../test-utils/test-logger.js";
import { IDLE_TURN_PROMPT, IdleTurnRecovery, unfinishedIdleTurn } from "./idle-turn-recovery.js";

const user = (text = "finish the work"): AgentTimelineItem => ({ type: "user_message", text });
const text = (value: string): AgentTimelineItem => ({ type: "assistant_message", text: value });
const tool: AgentTimelineItem = {
  type: "tool_call",
  callId: "job",
  name: "shell",
  status: "completed",
  error: null,
  detail: { type: "unknown", output: "job started" },
};

test("unfinishedIdleTurn detects tool or waiting endings and excludes current-turn result lines", () => {
  expect(unfinishedIdleTurn([user(), tool])).toEqual({ retried: false });
  expect(unfinishedIdleTurn([user(), text("I'll wait for the background job notice.")])).toEqual({
    retried: false,
  });
  expect(unfinishedIdleTurn([user(IDLE_TURN_PROMPT), tool])).toEqual({ retried: true });
  for (const result of ["DONE", "BLOCKED", "DECISION", "QUESTION", "RISK"]) {
    expect(unfinishedIdleTurn([user(), text(`${result}: result`), tool])).toBeNull();
  }
  expect(unfinishedIdleTurn([user(), text("The answer is 42.")])).toBeNull();
  expect(unfinishedIdleTurn([user(), text("I will wait for your approval.")])).toBeNull();
  expect(unfinishedIdleTurn([user(), text("DONE old task"), user(), tool])).toEqual({
    retried: false,
  });
  expect(unfinishedIdleTurn([])).toBeNull();
  // FU-657: a prompt from another agent is an "agent_message" tool call. It starts the turn; it is not
  // the turn's own unfinished tool work.
  const agentPrompt = (body: string): AgentTimelineItem => ({
    type: "tool_call",
    callId: "paseo-agent-message:m1",
    name: "agent_message",
    status: "completed",
    error: null,
    detail: { type: "plain_text", text: body, icon: "bot" },
    agentMessage: { event: "message", sender: { id: "lead" }, text: body },
  });
  expect(unfinishedIdleTurn([agentPrompt("fixture child work")])).toBeNull();
  expect(unfinishedIdleTurn([user(), tool, agentPrompt("next task")])).toBeNull();
  expect(unfinishedIdleTurn([agentPrompt("next task"), tool])).toEqual({ retried: false });
  expect(unfinishedIdleTurn([agentPrompt(IDLE_TURN_PROMPT), tool])).toEqual({ retried: true });
  // FU-611: a deliberate WAITING line is not an unfinished turn, also when a tool call follows.
  expect(unfinishedIdleTurn([user(), text("WAITING for the worker job q123"), tool])).toBeNull();
  expect(unfinishedIdleTurn([user(), text("**WAITING** q123")])).toBeNull();
});

function fixture() {
  const live = {
    id: "worker",
    instanceId: "instance",
    lifecycle: "idle",
    internal: false,
    archivedAt: undefined as string | undefined,
    lastUserMessageAt: new Date("2026-10-25T00:00:00Z"),
    labels: {} as Record<string, string>,
  };
  let items = [user(), tool];
  let allowed = true;
  let stopped = false;
  const pending: Array<{ id: string }> = [];
  const blocked = vi.fn(async (_id: string, _reason: string) => {});
  const manager = {
    getAgent: () => live,
    getLiveTimeline: () => items.slice(-128),
    getTimelinePosition: () => ({ epoch: "sample", seq: items.length }),
    fetchTimeline: async (
      _id: string,
      { cursor, limit }: { cursor?: { seq: number }; limit: number },
    ) => {
      const end = cursor ? cursor.seq - 1 : items.length;
      const start = Math.max(0, end - limit);
      return {
        epoch: "sample",
        rows: items.slice(start, end).map((item) => ({ item })),
        hasOlder: start > 0,
        startSeq: start + 1,
      };
    },
    hasInFlightRun: () => false,
    canRunUnscopedLimitResume: () => allowed,
    getPendingPermissions: () => pending,
    runAgent: vi.fn(async (_id, _prompt, options) => {
      assertFinalInputCheck(options[FINAL_INPUT_CHECK]);
      recordFinalInputHandoff(options[FINAL_INPUT_CHECK]);
      return {} as never;
    }),
  };
  const deps = {
    agentManager: manager as unknown as AgentManager,
    logger: createTestLogger(),
    stopped: () => stopped,
    blocked,
  };
  return {
    live,
    manager,
    deps,
    blocked,
    pending,
    setItems: (next: AgentTimelineItem[]) => {
      items = next;
    },
    setAllowed: (next: boolean) => {
      allowed = next;
    },
    stop: () => {
      stopped = true;
    },
  };
}

test("a recovery prompt outside the live tail still prevents another continuation", async () => {
  const f = fixture();
  f.setItems([user(IDLE_TURN_PROMPT), ...Array(320).fill(tool)]);
  expect(await new IdleTurnRecovery(f.deps).handle(f.live.id)).toBe(true);
  expect(f.blocked).toHaveBeenCalledTimes(1);
  expect(f.manager.runAgent).not.toHaveBeenCalled();
});

test("handle continues once, ignores duplicate endings, and retains the retry fence through service recreation", async () => {
  const f = fixture();
  const recovery = new IdleTurnRecovery(f.deps);
  expect(await recovery.handle("worker")).toBe(true);
  expect(await recovery.handle("worker")).toBe(true);
  expect(f.manager.runAgent).toHaveBeenCalledTimes(1);
  expect(f.manager.runAgent.mock.calls[0]![1]).toBe(IDLE_TURN_PROMPT);
  f.setItems([user(), tool, user(IDLE_TURN_PROMPT), text("I will wait for the background job.")]);
  const restarted = new IdleTurnRecovery(f.deps);
  await restarted.handle("worker");
  await restarted.handle("worker");
  expect(f.manager.runAgent).toHaveBeenCalledTimes(1);
  expect(f.blocked).toHaveBeenCalledTimes(1);
  expect(f.blocked.mock.calls[0]![1]).toContain("after one automatic continuation");
});

test("continueOne withdraws at the final write when input safety changes during provider preparation, without a BLOCKED notice", async () => {
  for (const change of [
    "message",
    "instance",
    "archive",
    "owner",
    "permission",
    "hold",
    "limit",
    "stop",
  ]) {
    const f = fixture();
    f.manager.runAgent.mockImplementation(async (_id, _prompt, options) => {
      switch (change) {
        case "message":
          f.live.lastUserMessageAt = new Date("2026-10-25T00:01:00Z");
          break;
        case "instance":
          f.live.instanceId = "replacement";
          break;
        case "archive":
          f.live.archivedAt = "now";
          break;
        case "owner":
          f.setAllowed(false);
          break;
        case "permission":
          f.pending.push({ id: "request" });
          break;
        case "hold":
          f.live.labels["fulcra.hold"] = "paused";
          break;
        case "limit":
          f.live.labels["fulcra.limit-resume"] = "off";
          break;
        case "stop":
          f.stop();
          break;
      }
      assertFinalInputCheck(options[FINAL_INPUT_CHECK]);
      recordFinalInputHandoff(options[FINAL_INPUT_CHECK]);
      return {} as never;
    });
    expect(await new IdleTurnRecovery(f.deps).handle("worker")).toBe(true);
    expect(f.blocked).not.toHaveBeenCalled();
  }
});

test("FU-611: an idle lead whose continuation the safety check refuses gets no BLOCKED notice", async () => {
  for (const ending of [tool, text("I will wait for the worker to finish the job.")]) {
    const f = fixture();
    f.setItems([user(), ending]);
    f.setAllowed(false);
    expect(await new IdleTurnRecovery(f.deps).handle("worker")).toBe(true);
    expect(f.manager.runAgent).not.toHaveBeenCalled();
    expect(f.blocked).not.toHaveBeenCalled();
  }
});

test("FU-611: a real failure of an allowed continuation still sends BLOCKED", async () => {
  const f = fixture();
  f.manager.runAgent.mockImplementation(async (_id, _prompt, options) => {
    failFinalInputHandoff(options[FINAL_INPUT_CHECK], new Error("transport closed"));
    return {} as never;
  });
  await new IdleTurnRecovery(f.deps).handle("worker");
  expect(f.blocked).toHaveBeenCalledTimes(1);
  expect(f.blocked.mock.calls[0]![1]).toContain("could not be continued safely");
});

test("live tail review: equal tail lengths distinguish new sequences and epochs", async () => {
  const f = fixture();
  const recovery = new IdleTurnRecovery(f.deps);
  f.setItems([user(), ...Array(127).fill(tool)]);
  for (const [epoch, seq] of [
    ["first", 300],
    ["first", 428],
    ["second", 428],
  ]) {
    Object.assign(f.manager, { getTimelinePosition: () => ({ epoch, seq }) });
    await recovery.handle("worker");
    await recovery.handle("worker");
  }
  expect(f.manager.runAgent).toHaveBeenCalledTimes(3);
});
