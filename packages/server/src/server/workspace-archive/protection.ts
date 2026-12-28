import { ArchiveRefusal, withArchiveRead } from "../agent/archive-guard.js";
import type { ArchiveWorkspaceContentsDependencies } from "../workspace-archive-service.js";

export async function checkWorkspaces(
  deps: ArchiveWorkspaceContentsDependencies,
  ids: readonly string[],
) {
  return withArchiveRead(async () => {
    const names = new Map<string, string>();
    for (const agent of deps.agentManager.listAgents({ includeInternal: true })) {
      if (agent.workspaceId && ids.includes(agent.workspaceId))
        names.set(agent.id, agent.config.title || agent.id);
    }
    for (const id of ids) {
      try {
        for (const record of await deps.agentStorage.listByWorkspace(id)) {
          if (!record.archivedAt) names.set(record.id, record.title || record.id);
        }
      } catch (error) {
        throw new ArchiveRefusal(["Cannot list chats in " + id + ": " + String(error)]);
      }
    }
    const reasons: string[] = [];
    for (const [id, name] of names) {
      try {
        await deps.agentManager.preflightArchiveDescendants?.(id);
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
