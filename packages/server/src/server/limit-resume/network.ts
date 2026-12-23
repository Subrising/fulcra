import { createHash } from "node:crypto";
import type { Logger } from "pino";
import { PARENT_SERVER_ID_LABEL, REPORTS_TO_LABEL } from "@getpaseo/protocol/agent-labels";
import type { AgentStorage } from "../agent/agent-storage.js";
import type { AgentSubscriptions } from "../agent/agent-subscriptions/index.js";
import type { AgentMessageDelivery } from "../agent/agent-messages/index.js";
import { remoteLead, type ForwardNotice } from "../compat-finish.js";
import { reportsTo, soleHolder } from "../reporting-lines.js";

export const ACCOUNT_MOVE_NOTICE =
  "Fulcra notice. This chat changed Claude accounts. It lost its earlier thinking.";
export type StopSource = "failed" | "finished" | "legacy" | "refusal" | "account";
export function writeMoveNotice(
  manager: Pick<import("../agent/agent-manager.js").AgentManager, "appendTimelineItem">,
  id: string,
) {
  return manager.appendTimelineItem(id, {
    type: "notification",
    level: "warning",
    message: ACCOUNT_MOVE_NOTICE,
  });
}

function noticeDetails(kind: StopSource, reason?: string) {
  if (kind === "account") return { prefix: "move-", notice: ACCOUNT_MOVE_NOTICE };
  if (kind === "refusal")
    return {
      prefix: "limit-",
      notice:
        "BLOCKED Fulcra could not resume this worker after a usage limit. Reason: " +
        (reason ?? "refused"),
    };
  return {
    prefix: "network-",
    notice: "BLOCKED Fulcra detected a network error. Automatic network retry is off.",
  };
}
export function networkReporter(input: {
  storage: AgentStorage;
  serverId: string;
  logger: Logger;
  subscriptions: Pick<AgentSubscriptions, "isSubscribed">;
  delivery: () => AgentMessageDelivery;
  lastReply?: (id: string) => Promise<string | null>;
  forwardNotice?: (notice: ForwardNotice) => Promise<void>;
}) {
  async function resolveLead(workerId: string) {
    const worker = await input.storage.get(workerId);
    if (!worker || worker.archivedAt || worker.internal || worker.owner) return;
    const line = reportsTo(worker);
    if (!line) return;
    const qualified = remoteLead(line);
    const parentHost = worker.labels[PARENT_SERVER_ID_LABEL];
    if (!worker.labels[REPORTS_TO_LABEL] && parentHost && parentHost !== input.serverId) return;
    const remote = qualified && qualified.serverId !== input.serverId;
    const recipientId = remote
      ? line
      : (qualified?.agentId ??
        (line.startsWith("role:")
          ? soleHolder(await input.storage.listActive(), line.slice(5))
          : line));
    if (!recipientId || recipientId === workerId) return;
    return { remote, recipientId };
  }
  return async (workerId: string, key: string, kind: StopSource, reason?: string) => {
    const leadRoute = await resolveLead(workerId);
    if (!leadRoute) return;
    const { remote, recipientId } = leadRoute;
    // A failed turn already has a durable notification on an active subscription.
    if (
      kind === "failed" &&
      input.subscriptions.isSubscribed({ subscriberAgentId: recipientId, targetAgentId: workerId })
    )
      return;
    const { prefix, notice } = noticeDetails(kind, reason);
    const messageId =
      prefix +
      createHash("sha256")
        .update(JSON.stringify([workerId, key]))
        .digest("hex");
    const line = await input.lastReply?.(workerId).catch(() => null);
    const last = line?.trim().split("\n").at(-1)?.slice(0, 1000);

    const text = notice + (last ? "\nLast worker line (quoted): " + JSON.stringify(last) : "");
    if (remote) {
      if (!input.forwardNotice) throw new Error("No remote notice path.");
      return input.forwardNotice({
        subscriberAgentId: recipientId,
        targetAgentId: workerId,
        messageId,
        event: "errored",
        text,
      });
    }
    const lead = await input.storage.get(recipientId);
    if (!lead || lead.internal || lead.archivedAt) return;
    const receipt = await input.delivery().enqueue({
      recipientId,
      messageId,
      text,
      unarchive: false,
      activeTurnBehavior: "steer",
      source: {
        kind: "agent-notification",
        agentId: workerId,
        serverId: input.serverId,
        title: "Worker",
        event: "errored",
      },
    });
    void receipt.dispatched.catch(() =>
      input.logger.warn("Network stop notice delivery uncertain"),
    );
  };
}
