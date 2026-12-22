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
  // Presentation only. These markers never grant permissions.
  if (
    item.clientMessageId?.startsWith("fulcra-composer:") ||
    item.clientMessageId?.endsWith(":initial-message")
  )
    return;
  if (item.clientMessageId?.startsWith("paseo-notify:")) return "Agent";

  const text = item.text.trimEnd();
  const agent = /^\[from ([^\]\n]+?) \([\da-f]{8}\), [^\]\n]+\]\s+/i.exec(text);
  if (agent) return agent[1];
  const lead = /^From the ([^()\r\n]+? lead) \([a-f\d]{8}\)(?=[:.,\s]|$)/i.exec(text);
  if (lead) return lead[1];
  if (/^\[from script on [^\]\r\n]+\](?:\s|$)/i.test(text)) return "Script";
  if (/^\[notice forwarded from host [^,\n]+, session [^\]\n]+\]\s+/.test(text))
    return "Forwarded notice";
  if (
    /^Fulcra (?:update to version \d+\.\d+\.\d+ starts in five minutes|restart done, version \d+\.\d+\.\d+)\.(?: |$)/.test(
      text,
    )
  )
    return "Fulcra";
  if (
    /^\[Image: original \d+x\d+, displayed at \d+x\d+(?:\. Multiply coordinates by \d+(?:\.\d+)? to map to original image\.)?\]$/.test(
      text,
    ) ||
    /^\[Image: source: [^\]\r\n]+\]$/.test(text)
  )
    return "Image service";
}
