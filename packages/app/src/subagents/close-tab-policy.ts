import type { Agent } from "@/stores/session-store";
import { isWorkspaceRootAgent } from "./workspace-root-policy";

export type CloseAgentTabPolicy = { kind: "archive-on-close" } | { kind: "layout-only" };

export function resolveCloseAgentTabPolicy(
  agent:
    | (Parameters<typeof isWorkspaceRootAgent>[0] & Partial<Pick<Agent, "archivedAt" | "labels">>)
    | null
    | undefined,
  parentAgent?: Pick<Agent, "workspaceId" | "archivedAt">,
): CloseAgentTabPolicy {
  if (!agent) {
    return { kind: "archive-on-close" };
  }
  const role = agent.labels?.["fulcra.role"]?.trim();
  if (
    agent.labels?.["fulcra.seat"] === "main-assistant" ||
    ["planning", "orchestration", "prime", "lead", "owner"].includes(role ?? "")
  )
    return { kind: "layout-only" };
  if (agent.archivedAt != null) {
    return { kind: "layout-only" };
  }
  if (isWorkspaceRootAgent(agent, parentAgent)) {
    return { kind: "archive-on-close" };
  }
  if (!parentAgent || parentAgent.archivedAt != null) {
    return { kind: "archive-on-close" };
  }
  return { kind: "layout-only" };
}
