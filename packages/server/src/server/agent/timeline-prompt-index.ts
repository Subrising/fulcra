import { updateSender } from "@getpaseo/protocol/agent-message";
import type { AgentTimelineRow } from "./agent-timeline-store-types.js";

const PROMPT_PREVIEW_MAX_LENGTH = 120;

export interface TimelinePromptIndexEntry {
  seq: number;
  timestamp: string;
  preview: string;
  update?: boolean;
}

export interface TimelinePromptIndex {
  epoch: string;
  prompts: TimelinePromptIndexEntry[];
}

function promptPreview(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= PROMPT_PREVIEW_MAX_LENGTH) {
    return collapsed;
  }
  return `${collapsed.slice(0, PROMPT_PREVIEW_MAX_LENGTH - 1)}…`;
}

export function buildTimelinePromptIndex(
  epoch: string,
  rows: readonly AgentTimelineRow[],
): TimelinePromptIndex {
  return {
    epoch,
    prompts: rows.flatMap((row) => {
      const item = row.item;
      const received =
        item.type === "tool_call" && item.agentMessage?.event === "message"
          ? item.agentMessage
          : undefined;
      const prompt = item.type === "user_message" ? item : received;
      if (!prompt) return [];
      return [
        {
          seq: row.seq,
          timestamp: row.timestamp,
          preview: promptPreview(prompt.text),
          ...(updateSender(prompt) ? { update: true } : {}),
        },
      ];
    }),
  };
}
