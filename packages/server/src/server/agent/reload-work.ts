import type { AgentManager } from "./agent-manager.js";
import { isDaemonBackgroundWorkItem } from "./background-work/index.js";

type Manager = Pick<AgentManager, "getAgent" | "listAgentBackgroundWork" | "listProviderSubagents">;

// Descriptions come from the provider: no control or direction characters, and a bounded length.
const shown = (text: string) => text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, " ").slice(0, 120);

/**
 * A refused reload. `message` is safe for a log; only `detail`, for the person who asked, names
 * the work. `work` is not enumerable, so the log serializer does not copy it.
 */
export class ReloadRefusedError extends Error {
  declare readonly work: readonly string[];

  constructor(work: readonly string[]) {
    super("This session has background work that a reload ends. Use --force to end it.");
    Object.defineProperty(this, "work", { value: work });
  }

  get detail(): string {
    return `This session has background work that a reload ends: ${this.work.join(", ")}. Wait until it ends, stop it, or use --force.`;
  }
}

export function reloadEndsItem(item: { id: string }): boolean {
  return !isDaemonBackgroundWorkItem(item);
}

/**
 * FULCRA(FU-496): what a reload of this session would end. It closes the provider process, and its
 * shells and subagents with it. Daemon-owned items, such as heartbeats, outlive the session.
 */
export async function listWorkEndedByReload(manager: Manager, agentId: string): Promise<string[]> {
  const agent = manager.getAgent(agentId);
  if (!agent || agent.internal) return [];
  const items = manager
    .listAgentBackgroundWork(agentId)
    .filter(reloadEndsItem)
    .map((item) => `${item.kind} "${shown(item.description ?? item.id)}"`);
  const subagents = (await manager.listProviderSubagents(agentId)).filter(
    (child) => child.status === "running",
  ).length;
  return subagents > 0 ? [...items, `${subagents} running subagent(s)`] : items;
}
