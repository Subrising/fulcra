import {
  ArchiveRefusal,
  withArchiveRead,
  refreshArchiveRead,
  checkWorkspaceChat,
} from "../agent/archive-guard.js";
import type { ArchiveWorkspaceContentsDependencies } from "../workspace-archive-service.js";

export async function workspaceChats(
  storage: ArchiveWorkspaceContentsDependencies["agentStorage"],
  id: string,
) {
  if ("listByWorkspace" in storage && storage.listByWorkspace) return storage.listByWorkspace(id);
  if ("listByWorkspaces" in storage && storage.listByWorkspaces)
    return storage.listByWorkspaces([id], { includeArchived: true });
  if (storage.listAll)
    return (await storage.listAll()).filter((record) => record.workspaceId === id);
  throw new Error("Chat storage cannot list workspace records");
}

export async function checkWorkspaces(
  deps: ArchiveWorkspaceContentsDependencies,
  ids: readonly string[],
  fresh = false,
) {
  return withArchiveRead(async () => {
    if (fresh) refreshArchiveRead();
    const chats = await collectChats(deps, ids);
    const reasons: string[] = [];
    for (const chat of chats.values()) {
      const { id, title: name } = chat;
      try {
        if (
          "preflightArchiveDescendants" in deps.agentManager &&
          deps.agentManager.preflightArchiveDescendants
        )
          await deps.agentManager.preflightArchiveDescendants(id);
        else await checkWorkspaceChat(chat, (message) => deps.sessionLogger?.warn(message));
      } catch (error) {
        reasons.push(
          name +
            " (" +
            id.slice(0, 8) +
            "): " +
            (error instanceof ArchiveRefusal ? error.reasons.join(" ") : String(error)),
        );
      }
    }
    if (reasons.length) throw new ArchiveRefusal(reasons);
  });
}

async function collectChats(deps: ArchiveWorkspaceContentsDependencies, ids: readonly string[]) {
  const chats = new Map<string, { id: string; title: string; labels: Record<string, string> }>();
  for (const agent of deps.agentManager.listAgents({ includeInternal: true })) {
    if (agent.workspaceId && ids.includes(agent.workspaceId))
      chats.set(agent.id, {
        id: agent.id,
        title:
          agent.config?.title ||
          ("title" in agent && typeof agent.title === "string" ? agent.title : agent.id),
        labels: agent.labels ?? {},
      });
  }
  for (const id of ids) {
    try {
      for (const record of await workspaceChats(deps.agentStorage, id)) {
        if (!record.archivedAt && !chats.has(record.id))
          chats.set(record.id, {
            id: record.id,
            title: record.title || record.id,
            labels: record.labels ?? {},
          });
      }
    } catch (error) {
      throw new ArchiveRefusal(["Cannot list chats in " + id + ": " + String(error)]);
    }
  }
  return chats;
}
