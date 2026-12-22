import { z } from "zod";
import {
  PARENT_AGENT_ID_LABEL,
  PARENT_SERVER_ID_LABEL,
  REPORTS_TO_LABEL,
} from "@getpaseo/protocol/agent-labels";
import type { AgentMcpCaller } from "../auth.js";
import type { WorkAcceptanceStore } from "./work-acceptance.js";
import type { AgentStorage } from "./agent-storage.js";

export type WorkActor = { kind: "owner" } | { kind: "agent"; id: string };

export function authenticatedWorkActor(
  caller: AgentMcpCaller,
  localIpc: boolean,
  hasCallerQuery: boolean,
): WorkActor | undefined {
  if (hasCallerQuery) return;
  if (caller.kind === "agent" && caller.agentId) return { kind: "agent", id: caller.agentId };
  if (caller.kind === "owner" && localIpc && caller.callerAgentId === undefined)
    return { kind: "owner" };
}

const text = z.string().trim().min(1);
export const workInputs = {
  work_assign: z.strictObject({
    item: text,
    project: text,
    workerId: text,
    goal: text,
    acceptance: z.array(text).default([]),
    approvalClass: z.enum(["routine", "milestone", "creative"]).default("routine"),
    requestId: text,
    turnLimit: z.number().int().positive().optional(),
  }),
  work_submit: z.strictObject({
    item: text,
    candidateKind: z.enum(["commit", "artifact"]),
    candidateId: text,
    candidatePath: text.optional(),
    passed: z.boolean(),
    checks: z.array(z.strictObject({ command: text, exitCode: z.number().int() })),
    evidence: text,
  }),
  work_review: z.strictObject({
    item: text,
    approve: z.boolean(),
    candidateId: text.optional(),
    evidenceDigest: text.optional(),
    milestone: text.optional(),
    findings: text.optional(),
  }),
  work_cancel: z.strictObject({ item: text, reason: text }),
  work_raise_limit: z.strictObject({
    item: text,
    turnLimit: z.number().int().positive(),
    reason: text,
  }),
};
export type WorkAction = keyof typeof workInputs;
export interface WorkContext {
  actor?: WorkActor;
  storage: Pick<AgentStorage, "get">;
  store: WorkAcceptanceStore;
  serverId?: string;
}

export async function executeWorkAction(ctx: WorkContext, action: WorkAction, args: unknown) {
  const { actor, storage, store } = ctx;
  if (!actor) throw new Error("Work requires an authenticated session or the local owner.");
  const parsed = workInputs[action].safeParse(args);
  if (!parsed.success) throw new Error("Invalid work request. Do not supply a caller identity.");
  const input = parsed.data;
  const existing = store.get(input.item);
  const id = "workerId" in input ? input.workerId : existing?.workerId;
  if (!id) throw new Error("No assignment for this item.");
  const worker = await storage.get(id);
  if (!worker || worker.archivedAt || worker.internal || worker.owner)
    throw new Error("Worker unavailable.");
  if ("candidateKind" in input) {
    if (actor.kind !== "agent" || actor.id !== id || store.forWorker(id)?.item !== input.item)
      throw new Error("Only the assigned worker can submit.");
    return store.submit(
      id,
      { kind: input.candidateKind, id: input.candidateId, path: input.candidatePath },
      { passed: input.passed, checks: input.checks, evidence: input.evidence },
    );
  }
  if (actor.kind === "agent") {
    const lead = await storage.get(actor.id);
    const reports = worker.labels[REPORTS_TO_LABEL]?.trim();
    const parentHost = worker.labels[PARENT_SERVER_ID_LABEL]?.trim();
    const matches = reports
      ? reports === actor.id || (!!ctx.serverId && reports === actor.id + "@" + ctx.serverId)
      : (!parentHost || parentHost === ctx.serverId) &&
        worker.labels[PARENT_AGENT_ID_LABEL] === actor.id;
    if (
      !lead ||
      lead.archivedAt ||
      lead.internal ||
      lead.id === worker.id ||
      !matches ||
      (existing && (existing.workerId !== id || existing.leadId !== actor.id))
    )
      throw new Error("Only the owning lead or the local owner can manage this assignment.");
  }
  const by = actor.kind === "agent" ? { kind: "lead" as const, id: actor.id } : actor;
  if ("workerId" in input) {
    if (existing && existing.workerId !== id)
      throw new Error("Assignment belongs to another worker.");
    return store.open({
      ...input,
      leadId: actor.kind === "agent" ? actor.id : undefined,
      cwd: worker.cwd,
    });
  }
  if ("approve" in input) {
    if (!input.approve) {
      if (!input.findings) throw new Error("Give findings for the worker.");
      return store.reject(input.item, by, input.findings);
    }
    const { candidateId, evidenceDigest, milestone } = input;
    if (!candidateId || !evidenceDigest || !milestone)
      throw new Error("Identify the candidate, evidence and milestone.");
    return store.approve(input.item, by, { candidateId, evidenceDigest, milestone });
  }
  if ("turnLimit" in input && typeof input.turnLimit === "number")
    return store.raiseTurnLimit(input.item, by, input.turnLimit, input.reason);
  return store.cancel(input.item, by, input.reason);
}
