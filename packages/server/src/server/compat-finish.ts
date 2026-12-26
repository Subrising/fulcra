// Temporary bridge for existing reporting lines during the mixed-version rollout.
// Only an exact, configured parent on a verified destination can receive a notice.
// Never enable this in a copy harness. No credentials and no transcripts go into the receipt.
import { createHash } from "node:crypto";
import { mkdir, open, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SendAgentMessageRequest } from "@getpaseo/protocol/messages";
import { readSendRoute, readRemoteSendHost, sshSend } from "./compat-send-route.js";
import { reportsTo, type LineAgent } from "./reporting-lines.js";
import { wakesOwningLead } from "./finish-notice-filter.js";

const address = /^([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})@([A-Za-z0-9_-]{1,200})$/i;
export function remoteLead(id: string) {
  const match = address.exec(id);
  return match ? { agentId: match[1]!, serverId: match[2]! } : null;
}
export function relayEnabled() {
  return process.env.FULCRA_ROLLOUT_SENDS === "1" && process.env.PASEO_RELAY_ENABLED !== "false";
}
export function subscriberFor(
  sender: NonNullable<SendAgentMessageRequest["sender"]>,
  localId?: string,
) {
  if (!sender.serverId || sender.serverId === localId) return sender.agentId;
  const key = sender.agentId + "@" + sender.serverId;
  return localId && relayEnabled() && remoteLead(key) ? key : null;
}

export interface ForwardNotice {
  subscriberAgentId: string;
  targetAgentId: string;
  messageId: string;
  text: string;
  event: "finished" | "errored" | "permission-required" | "closed";
}

export function holdForwardedFinish(event: ForwardNotice["event"] | undefined, text: string) {
  if (event !== "finished") return false;
  const response = text.split("\n<agent-response>\n", 2)[1]?.split("\n</agent-response>", 1)[0];
  // The caller has already checked the route and forwarded header. Older peers send plain text.
  return !wakesOwningLead(response ?? text.slice(text.indexOf("\n") + 1));
}
type Sender = typeof sshSend;
interface Transport {
  route: typeof readSendRoute;
  host: typeof readRemoteSendHost;
  send: Sender;
}
export function createNoticeBridge(
  home: string,
  serverId: string,
  lookup: (id: string) => Promise<LineAgent | null>,
  transport: Transport = { route: readSendRoute, host: readRemoteSendHost, send: sshSend },
) {
  return async (notice: ForwardNotice) => {
    const parent = remoteLead(notice.subscriberAgentId);
    const worker = notice.targetAgentId;
    if (
      !parent ||
      parent.serverId === serverId ||
      !address.test(worker + "@" + serverId) ||
      !notice.messageId
    )
      throw new Error("Invalid cross-host subscription.");
    const dir = join(home, "rollout-notices");
    const id = createHash("sha256")
      .update(JSON.stringify([worker, notice.subscriberAgentId, notice.messageId]))
      .digest("hex");
    const path = join(dir, id);
    const prior = await readFile(path, "utf8").catch((err: NodeJS.ErrnoException) => {
      if (err.code === "ENOENT") return null;
      throw err;
    });
    if (prior !== null) {
      if (/^pending\n(?:sent|held|queued)\n$/.test(prior)) return;
      throw new Error("Check the earlier notice receipt before sending again.");
    }
    const route = await transport.route(parent.agentId);
    if (!route || route.agentId !== parent.agentId)
      throw new Error("Missing route to the reporting lead.");
    const destination = await transport.host(route.route);
    if (destination.serverId !== parent.serverId)
      throw new Error("The notice route points to a different host.");
    const record = await lookup(worker);
    if (!record || record.archivedAt || reportsTo(record) !== notice.subscriberAgentId)
      throw new Error("The worker no longer reports to this lead.");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    // Reserve before SSH. An ambiguous response must never cause a second send on recovery.
    const file = await open(path, "wx", 0o600).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "EEXIST")
        throw new Error("Check the earlier notice receipt before sending again.");
      throw error;
    });
    try {
      await file.writeFile("pending\n");
      await file.sync();
      const sender = {
        agentId: worker,
        serverId,
        outboundParent: notice.subscriberAgentId,
        outboundServerOnly: parent.serverId,
      };
      const prompt =
        "[notice forwarded from host " +
        serverId +
        ", session " +
        worker +
        "] " +
        notice.event +
        "\n" +
        notice.text;
      const receipt = await transport.send({
        ...route,
        sender,
        prompt,
        localServerId: serverId,
        localHost: "source",
        options: { notifyOnFinish: false, steer: true },
      });
      if (receipt.status === "refused" || receipt.agentId !== parent.agentId)
        throw new Error("No accepted notice receipt.");
      await file.writeFile(receipt.status + "\n");
      await file.sync();
    } finally {
      await file.close();
    }
  };
}

// The reporting check runs first. A quoted header in an ordinary message has no effect.
export function forwardedEvent(
  msg: SendAgentMessageRequest,
  recipient: string,
  serverId: string | undefined,
): ForwardNotice["event"] | undefined {
  const sender = msg.sender;
  if (
    !sender?.serverId ||
    !serverId ||
    sender.serverId === serverId ||
    msg.notifyOnFinish !== false ||
    sender.outboundParent !== recipient + "@" + serverId ||
    sender.outboundServerOnly !== serverId
  )
    return;
  const header =
    "[notice forwarded from host " + sender.serverId + ", session " + sender.agentId + "] ";
  if (!msg.text.startsWith(header)) return;
  const event = msg.text.slice(header.length).split("\n", 1)[0];
  if (
    event === "finished" ||
    event === "errored" ||
    event === "permission-required" ||
    event === "closed"
  )
    return event;
}
