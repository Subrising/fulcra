import { expect, test } from "vitest";
import { isRefusedAccountLine } from "@getpaseo/server/fulcra-accounts";
import { createTestLogger } from "../../../../test-utils/test-logger.js";
import { collectSessionTurnEvents } from "../test-utils/session-stream-adapter.js";
import { ClaudeAgentClient } from "./agent.js";
import type { ClaudeQueryFactory } from "./query.js";

const LIMIT = "You've hit your session limit · resets 5:20pm (Asia/Singapore)";

interface ScriptedTurn {
  // An API error reply as Claude Code writes it: a synthetic assistant message with `error`.
  errorReply?: string;
  // Assistant text the model wrote before or after it.
  before?: string;
  after?: string;
  isError: boolean;
  stopReason?: string;
  subtype?:
    | "error_max_turns"
    | "error_during_execution"
    | "error_max_budget_usd"
    | "error_max_structured_output_retries";
  usage?: {
    inputTokens: number;
    cachedInputTokens: number;
    outputTokens: number;
    totalCostUsd: number;
  };
}

// A query dependency that speaks Claude Code's stream interface, one scripted turn per prompt.
function resultText(turn: ScriptedTurn) {
  return turn.isError ? (turn.errorReply ?? "") : (turn.after ?? turn.errorReply ?? "");
}
function scriptedQuery(turns: ScriptedTurn[]): ClaudeQueryFactory {
  return ({ prompt }) => {
    let index = 0;
    const assistant = (id: string, text: string, error?: string) => ({
      type: "assistant",
      session_id: "error-session",
      parent_tool_use_id: null,
      uuid: id,
      message: {
        id,
        role: "assistant",
        model: error ? "<synthetic>" : "claude-opus-5-5",
        content: [{ type: "text", text }],
        stop_reason: "stop_sequence",
        usage: { input_tokens: 0, output_tokens: 0 },
      },
      ...(error ? { error } : {}),
    });
    const messages = (async function* () {
      if (typeof prompt === "string") throw new Error("Expected streaming input");
      for await (const _message of prompt) {
        const turn = turns[index];
        index += 1;
        yield {
          type: "system",
          subtype: "init",
          session_id: "error-session",
          permissionMode: "default",
          model: "claude-opus-5-5",
        };
        if (turn.before) yield assistant(`before-${index}`, turn.before);
        if (turn.errorReply) yield assistant(`error-${index}`, turn.errorReply, "rate_limit");
        if (turn.after) yield assistant(`after-${index}`, turn.after);
        yield {
          type: "result",
          subtype: turn.subtype ?? "success",
          session_id: "error-session",
          duration_ms: 1,
          duration_api_ms: 0,
          is_error: turn.isError,
          ...(turn.subtype ? { errors: ["Reached maximum number of turns (1)"] } : {}),
          num_turns: 1,
          result: resultText(turn),
          stop_reason: turn.stopReason ?? "stop_sequence",
          total_cost_usd: turn.usage?.totalCostUsd ?? 0,
          usage: {
            input_tokens: turn.usage?.inputTokens ?? 0,
            output_tokens: turn.usage?.outputTokens ?? 0,
            cache_read_input_tokens: turn.usage?.cachedInputTokens ?? 0,
          },
          modelUsage: {},
          permission_denials: [],
          uuid: `result-${index}`,
        };
      }
    })();
    return Object.assign(messages, {
      close: () => {
        void messages.return();
      },
      interrupt: async () => undefined,
      setModel: async () => undefined,
      setPermissionMode: async () => undefined,
      supportedModels: async () => [],
      supportedCommands: async () => [],
    }) as ReturnType<ClaudeQueryFactory>;
  };
}

async function runTurns(turns: ScriptedTurn[]) {
  const client = new ClaudeAgentClient({
    logger: createTestLogger(),
    queryFactory: scriptedQuery(turns),
    resolveBinary: async () => process.execPath,
  });
  const session = await client.createSession({
    provider: "claude",
    cwd: process.cwd(),
  });
  try {
    const results = [];
    for (const [index] of turns.entries()) {
      results.push(await collectSessionTurnEvents(session, `turn ${index + 1}`));
    }
    return results;
  } finally {
    await session.close();
  }
}

function assistantTexts(events: Awaited<ReturnType<typeof runTurns>>[number]): string[] {
  return events.flatMap((event) =>
    event.type === "timeline" && event.item.type === "assistant_message" ? [event.item.text] : [],
  );
}

function terminal(events: Awaited<ReturnType<typeof runTurns>>[number]) {
  return events.find(
    (event) =>
      event.type === "turn_completed" ||
      event.type === "turn_failed" ||
      event.type === "turn_canceled",
  );
}

test.each(["refusal", "end_turn", "stop_sequence"])(
  "C16 a successful SDK result can signal a stop (%s)",
  async (reason) => {
    const [events] = await runTurns([
      { isError: false, stopReason: reason, after: reason === "refusal" ? "Declined" : undefined },
    ]);
    expect(terminal(events)?.type).toBe("turn_failed");
  },
);
test("C16 whitespace alone does not make a reply", async () => {
  const [events] = await runTurns([{ isError: false, after: "   ", stopReason: "end_turn" }]);
  expect(terminal(events)?.type).toBe("turn_failed");
});
test("C16 streamed output and tool stops are not empty replies", async () => {
  const [a, b] = await runTurns([
    { isError: false, before: "done", stopReason: "end_turn" },
    { isError: false, stopReason: "tool_use" },
  ]);
  expect(terminal(a)?.type).toBe("turn_completed");
  expect(terminal(b)?.type).toBe("turn_completed");
});
test("a turn Claude Code ends on an API error fails with the error, shown once", async () => {
  const [limited, overloaded, next] = await runTurns([
    { errorReply: LIMIT, isError: true },
    {
      before: "Checking the deploy doc.",
      errorReply: "API Error: 529 Overloaded",
      isError: true,
    },
    { after: "Done.", isError: false },
  ]);

  expect(terminal(limited)).toMatchObject({
    type: "turn_failed",
    error: LIMIT,
  });
  expect(assistantTexts(limited)).toEqual([]);

  expect(terminal(overloaded)).toMatchObject({
    type: "turn_failed",
    error: "API Error: 529 Overloaded",
  });
  expect(assistantTexts(overloaded)).toEqual(["Checking the deploy doc."]);

  // The session keeps working after a failed turn.
  expect(terminal(next)).toMatchObject({ type: "turn_completed" });
  expect(assistantTexts(next)).toEqual(["Done."]);
});

test("a failed turn retains its final token counts and cost", async () => {
  const usage = {
    inputTokens: 120,
    cachedInputTokens: 80,
    outputTokens: 30,
    totalCostUsd: 0.012,
  };
  const [failed] = await runTurns([
    { before: "Checking the deploy doc.", errorReply: LIMIT, isError: true, usage },
  ]);

  expect(failed).toContainEqual(
    expect.objectContaining({ type: "usage_updated", usage: expect.objectContaining(usage) }),
  );
  expect(terminal(failed)).toMatchObject({ type: "turn_failed", error: LIMIT });
  expect(assistantTexts(failed)).toEqual(["Checking the deploy doc."]);
});

test("an error reply the turn moves past is still shown", async () => {
  const [recovered, completed] = await runTurns([
    {
      errorReply: "API Error: 529 Overloaded",
      after: "Recovered.",
      isError: false,
    },
    { errorReply: LIMIT, isError: false },
  ]);

  expect(terminal(recovered)).toMatchObject({ type: "turn_completed" });
  expect(assistantTexts(recovered)).toEqual(["API Error: 529 Overloaded", "Recovered."]);

  expect(terminal(completed)).toMatchObject({ type: "turn_completed" });
  expect(assistantTexts(completed)).toEqual([LIMIT]);
});

test.each([
  "error_max_turns",
  "error_during_execution",
  "error_max_budget_usd",
  "error_max_structured_output_retries",
] as const)("a %s result publishes final usage before failure", async (subtype) => {
  const usage = {
    inputTokens: 2,
    cachedInputTokens: 12577,
    outputTokens: 110,
    totalCostUsd: 0.00365537,
  };
  const [failed, next] = await runTurns([
    { before: "Running the command.", isError: true, subtype, usage },
    { after: "Done.", isError: false },
  ]);

  // Collection ends at the terminal event, so this also checks ordering.
  expect(failed).toContainEqual(
    expect.objectContaining({ type: "usage_updated", usage: expect.objectContaining(usage) }),
  );
  expect(terminal(failed)).toMatchObject({
    type: "turn_failed",
    error: "Reached maximum number of turns (1)",
  });
  expect(assistantTexts(failed)).toEqual(["Running the command."]);
  expect(terminal(next)).toMatchObject({ type: "turn_completed" });
  expect(assistantTexts(next)).toEqual(["Done."]);
});

// FU-898: the pool reads the error of a failed turn. The provider code must hand on the line unchanged.
test.each([
  "Claude Code can't use your Claude subscription, usually because your plan has ended or a payment is past due · Pay or renew at https://claude.ai/settings/billing (if you just paid, try again shortly)",
  "Failed to authenticate: OAuth token revoked.",
])("FU-898 a refused account reaches the pool from a real result shape (%s)", async (line) => {
  for (const before of [undefined, "I start the work."]) {
    const [events] = await runTurns([{ isError: true, errorReply: line, before }]);
    const failed = terminal(events);
    expect(failed?.type).toBe("turn_failed");
    const error = failed?.type === "turn_failed" ? failed.error : "";
    expect(error).toBe(line);
    expect(isRefusedAccountLine(error)).toBe(true);
  }
});
