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
    prompts: rows.flatMap<TimelinePromptIndexEntry>(({ item, seq, timestamp }) => {
      if (item.type === "tool_call" && item.agentMessage?.event === "message") {
        return [{ seq, timestamp, preview: promptPreview(item.agentMessage.text), update: true }];
      }
      if (item.type !== "user_message") return [];
      return [
        {
          seq,
          timestamp,
          preview: promptPreview(item.text),
          ...(updateSender(item) ? { update: true } : {}),
        },
      ];
    }),
  };
}
