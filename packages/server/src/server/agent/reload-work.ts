import type { AgentManager } from "./agent-manager.js";
import { isDaemonBackgroundWorkItem } from "./background-work/index.js";

type Manager = Pick<AgentManager, "getAgent" | "listAgentBackgroundWork" | "listProviderSubagents">;

/**
 * FULCRA(FU-496): what a reload of this session would end. It closes the provider process, and its
 * shells and subagents with it. Daemon-owned items, such as heartbeats, outlive the session.
 */
export async function listWorkEndedByReload(manager: Manager, agentId: string): Promise<string[]> {
  const agent = manager.getAgent(agentId);
  if (!agent || agent.internal) return [];
  const items = manager
    .listAgentBackgroundWork(agentId)
    .filter((item) => !isDaemonBackgroundWorkItem(item))
    .map((item) => `${item.kind} "${item.description ?? item.id}"`);
  const subagents = (await manager.listProviderSubagents(agentId)).filter(
    (child) => child.status === "running",
  ).length;
  return subagents > 0 ? [...items, `${subagents} running subagent(s)`] : items;
}
