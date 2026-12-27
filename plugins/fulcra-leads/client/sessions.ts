import type { PluginAgentSnapshot } from "@getpaseo/plugin";

type Chat = Pick<
  PluginAgentSnapshot,
  "ref" | "title" | "status" | "pendingPermissionCount" | "backgroundWork" | "background"
>;

function rank(chat: Chat) {
  if (chat.status === "running" || chat.status === "initializing") return 0;
  if (chat.backgroundWork.count || (chat.pendingPermissionCount ?? 0) > 0) return 1;
  return 2;
}

function title(chat: Chat) {
  return chat.title?.trim() || "Untitled session";
}

function state(chat: Chat) {
  if ((chat.pendingPermissionCount ?? 0) > 0) return "Needs input";
  if (chat.status === "running") return "Working";
  if (chat.status === "initializing") return "Starting";
  if (chat.status === "error") return "Failed";
  const jobs = chat.backgroundWork.count;
  return jobs ? `Working in background (${jobs} job${jobs === 1 ? "" : "s"})` : "Idle";
}

export function sessionText(chat: Chat) {
  return { title: title(chat), state: state(chat) };
}

// The SDK returns stable refs. Separate groups keep counts and the cut reactive
// even when a status change leaves the order unchanged.
export const sessions = {
  where: (chat: Chat) => !chat.background && chat.status !== "closed",
  orderBy: (a: Chat, b: Chat) =>
    rank(a) - rank(b) || title(a).localeCompare(title(b)) || a.ref.key.localeCompare(b.ref.key),
  groupBy(chat: Chat) {
    const host = chat.ref.hostId;
    const priority = rank(chat);
    let count = chat.backgroundWork.count ? "background" : "idle";
    if (priority === 0) count = "running";
    if ((chat.pendingPermissionCount ?? 0) > 0) count = "input";
    const keys = ["host:" + host, count];
    if (priority < 2) keys.push("priority:" + host);
    return keys;
  },
};

export function previewSize(priority: number) {
  return Math.max(8, priority);
}
