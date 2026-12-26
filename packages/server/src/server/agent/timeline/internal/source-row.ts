import type { AgentTimelineRow } from "../../agent-timeline-store-types.js";
import type { TimelineEntry } from "./backend.js";
import { projectedMessageIds } from "../../agent-messages/envelope.js";

/** Preserve old heartbeat and agent-message receipts when importing a journal. */
export function receiptKey(item: AgentTimelineRow["item"]): string | null {
  if (item.type === "user_message") return item.clientMessageId ?? null;
  return item.type === "tool_call" ? (projectedMessageIds(item)[0] ?? null) : null;
}

/** The source row an entry commits as, at `seq`. */
export function buildSourceRow(
  entry: TimelineEntry,
  seq: number,
  timestamp: string,
): AgentTimelineRow {
  return {
    seq,
    timestamp: entry.timestamp ?? timestamp,
    item: entry.item,
    ...(entry.provider ? { provider: entry.provider } : {}),
    ...(entry.turnId ? { turnId: entry.turnId } : {}),
    ...(entry.providerMessageId ? { providerMessageId: entry.providerMessageId } : {}),
    ...(entry.providerPromptText !== undefined
      ? { providerPromptText: entry.providerPromptText }
      : {}),
    ...(entry.rejected ? { rejected: true } : {}),
    ...(entry.turnMetrics ? { turnMetrics: entry.turnMetrics } : {}),
  };
}
