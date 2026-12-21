import { describe, expect, it } from "vitest";
import type { AgentTimelineRow } from "./agent-timeline-store-types.js";
import { buildTimelinePromptIndex } from "./timeline-prompt-index.js";

describe("buildTimelinePromptIndex", () => {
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

it("keeps the jump position of an update and protects an owner quote", () => {
  const timestamp = "2026-01-01T00:00:00.000Z";
  const text = "Fulcra restart done, version 1.2.3.";
  const result = buildTimelinePromptIndex("example", [
    { seq: 1, timestamp, item: { type: "user_message", text, promptOrigin: "owner" } },
    { seq: 2, timestamp, item: { type: "user_message", text: "Done", promptOrigin: "script" } },
    {
      seq: 3,
      timestamp,
      item: {
        type: "tool_call",
        name: "agent_message",
        callId: "example",
        status: "completed",
        error: null,
        detail: { type: "plain_text", text: "Ready", icon: "bot" },
        agentMessage: { event: "message", sender: { id: "source" }, text: "Ready" },
      },
    },
  ]);
  expect(result.prompts).toEqual([
    { seq: 1, timestamp, preview: text },
    { seq: 2, timestamp, preview: "Done", update: true },
    { seq: 3, timestamp, preview: "Ready", update: true },
  ]);
});
