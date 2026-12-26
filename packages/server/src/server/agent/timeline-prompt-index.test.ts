import { describe, expect, it } from "vitest";
import type { AgentTimelineRow } from "./agent-timeline-store-types.js";
import { buildTimelinePromptIndex } from "./timeline-prompt-index.js";

describe("buildTimelinePromptIndex", () => {
  it("separates peer messages and old script updates from owner quotes", () => {
    const timestamp = "2026-01-01T00:00:00.000Z";
    const text = "[from script on test] Ready";
    const { prompts } = buildTimelinePromptIndex("test", [
      {
        seq: 1,
        timestamp,
        item: { type: "user_message", text, clientMessageId: "fulcra-composer:1" },
      },
      { seq: 2, timestamp, item: { type: "user_message", text } },
      { seq: 3, timestamp, item: { type: "user_message", text, promptOrigin: "owner" } },
      {
        seq: 4,
        timestamp,
        item: {
          type: "tool_call",
          name: "agent_message",
          callId: "peer",
          agentMessage: { event: "message", text: "Done", sender: { id: "worker" } },
          status: "completed",
          error: null,
          detail: { type: "plain_text", text: "Done" },
        },
      },
    ]);
    expect(prompts.map((p) => p.update)).toEqual([undefined, true, undefined, true]);
    expect(prompts[3]?.preview).toBe("Done");
  });
  it("indexes every canonical user prompt with a stable timeline position", () => {
    const rows: AgentTimelineRow[] = [
      {
        seq: 3,
        timestamp: "2026-01-01T00:00:00.000Z",
        item: { type: "user_message", text: "  First\n\n   prompt  " },
      },
      {
        seq: 4,
        timestamp: "2026-01-01T00:00:01.000Z",
        item: { type: "assistant_message", text: "response" },
      },
      {
        seq: 8,
        timestamp: "2026-01-01T00:00:02.000Z",
        item: { type: "user_message", text: "Second prompt" },
      },
    ];

    expect(buildTimelinePromptIndex("epoch-1", rows)).toEqual({
      epoch: "epoch-1",
      prompts: [
        { seq: 3, timestamp: "2026-01-01T00:00:00.000Z", preview: "First prompt" },
        { seq: 8, timestamp: "2026-01-01T00:00:02.000Z", preview: "Second prompt" },
      ],
    });
  });

  it("bounds previews without indexing assistant rows", () => {
    const rows: AgentTimelineRow[] = [
      {
        seq: 1,
        timestamp: "2026-01-01T00:00:00.000Z",
        item: { type: "user_message", text: "x".repeat(200) },
      },
      {
        seq: 2,
        timestamp: "2026-01-01T00:00:01.000Z",
        item: { type: "assistant_message", text: "ignored" },
      },
    ];

    const result = buildTimelinePromptIndex("epoch-1", rows);

    expect(result.prompts).toHaveLength(1);
    expect(result.prompts[0]?.preview).toHaveLength(120);
    expect(result.prompts[0]?.preview.endsWith("…")).toBe(true);
  });
});
