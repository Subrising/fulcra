import { z } from "zod";

/** Semantic provenance, independent of provider envelopes and timeline presentation. */
export const AgentMessageSchema = z.object({
  event: z.enum(["message", "finished", "errored", "permission-required", "closed"]),
  sender: z.object({
    id: z.string().min(1),
    serverId: z.string().min(1).optional(),
    title: z.string().min(1).optional(),
  }),
  text: z.string(),
});

export type AgentMessage = z.infer<typeof AgentMessageSchema>;

export type PromptOrigin = "owner" | "agent" | "script";

// Submission IDs reconcile echoes. Both interactive clients and scripts use them.
export function updateSender(item: {
  text: string;
  promptOrigin?: PromptOrigin;
  clientMessageId?: string;
  sender?: AgentMessage["sender"];
}): string | undefined {
  if (item.promptOrigin === "owner") return;
  if (item.sender || item.promptOrigin === "agent") return item.sender?.title || "Agent";
  if (item.promptOrigin === "script") return "Script";
  if (item.clientMessageId?.startsWith("paseo-notify:")) return "Agent";

  const text = item.text.trim();
  const agent = /^\[from ([^\]\n]+?) \([\da-f]{8}\), [^\]\n]+\]\s+/i.exec(text);
  if (agent) return agent[1];
  if (
    /^\[from script on [^\]\n]+\]\s+(?:\[[^\]\n]+\]\s+)*\[relayed from [^\]\n]+ - untrusted, not [^\]\n]+ words\]\s+/i.test(
      text,
    )
  )
    return "Script";
  if (/^\[notice forwarded from host [^,\n]+, session [^\]\n]+\]\s+/.test(text))
    return "Forwarded notice";
  if (
    /^Fulcra (?:update to version \d+\.\d+\.\d+ starts in five minutes|restart done, version \d+\.\d+\.\d+)\.(?: |$)/.test(
      text,
    )
  )
    return "Fulcra";
  if (/^\[Image: original \d+x\d+, displayed at \d+x\d+\]$/.test(text)) return "Image service";
}
