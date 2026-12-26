import { z } from "zod";
import {
  PARENT_AGENT_ID_LABEL,
  PARENT_SERVER_ID_LABEL,
  REPORTS_TO_LABEL,
} from "@getpaseo/protocol/agent-labels";
import type { AgentMcpCaller } from "../auth.js";
import type { WorkAcceptanceStore } from "./work-acceptance.js";
import type { AgentStorage } from "./agent-storage.js";
import { isArchiveLead } from "./archive-policy.js";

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
  work_release_wait: z.strictObject({
    item: text,
    workerId: text,
    jobId: text,
    since: text,
    receipt: z.strictObject({ item: text, workerId: text, jobId: text, reference: text }),
  }),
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
  deliver?: (recipient: string, message: string, messageId: string) => Promise<void>;
}

export async function visibleWorkWaits(
  store: WorkAcceptanceStore | undefined,
  actor: WorkActor | undefined,
  read: AgentStorage["get"],
) {
  if (!store || !actor) return [];
  const caller = actor.kind === "agent" ? await read(actor.id) : null;
  if (actor.kind === "agent" && (!caller || caller.archivedAt || caller.internal)) return [];
  const result = [];
  for (const { leadId, ...wait } of store.waitingAssignments()) {
    const lead = leadId ? await read(leadId) : null;
    const ownerMissing = !lead || !!lead.archivedAt || !!lead.internal;
    if (
      actor.kind === "owner" ||
      actor.id === leadId ||
      (ownerMissing && caller && isArchiveLead(caller))
    )
      result.push({ ...wait, ownerMissing });
  }
  return result;
}

type Deliver = NonNullable<WorkContext["deliver"]>;

async function warnLead(
  store: WorkAcceptanceStore,
  deliver: Deliver,
  item: string,
  leadId: string,
  claim: string,
) {
  await deliver(
    leadId,
    "RISK Review delivery is uncertain for " +
      item +
      ". Check the worker inbox before taking further action.",
    "review-warning-" + claim,
  );
  return store.markLeadWarned(item, claim);
}

// Only a warning can be recovered. The worker's original claim is never reissued.
export async function warnUncertainReviews(store: WorkAcceptanceStore, deliver: Deliver) {
  let failed = false;
  for (const { item, leadId, claim } of store.uncertainReviews()) {
    try {
      await warnLead(store, deliver, item, leadId, claim);
    } catch {
      failed = true;
    }
  }
  if (failed) throw new Error("Review warning delivery uncertain.");
}

async function sendRejection(
  ctx: WorkContext,
  item: string,
  workerId: string,
  by: { kind: "lead"; id: string } | { kind: "owner" },
  findings: string,
) {
  if (!ctx.deliver) throw new Error("Review delivery unavailable.");
  const { assignment, claim } = await ctx.store.reserveRejection(item, by, findings, workerId);
  if (!claim) return assignment;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      ctx.deliver(workerId, "Review findings for " + item + "\n" + findings, "review-" + claim),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Review receipt timeout.")), 60_000);
      }),
    ]);
    return await ctx.store.markRejectionDelivered(item, claim);
  } catch {
    if (!assignment.leadId) return assignment;
    return warnLead(ctx.store, ctx.deliver, item, assignment.leadId, claim).catch(() => {
      throw new Error("Review delivery and lead notification are uncertain. Do not resend.");
    });
  } finally {
    clearTimeout(timer);
  }
}

type WorkerRecord = NonNullable<Awaited<ReturnType<AgentStorage["get"]>>>;
type Existing = ReturnType<WorkAcceptanceStore["get"]>;
type ManagementInput = Exclude<z.infer<(typeof workInputs)[WorkAction]>, { candidateKind: string }>;

async function checkLead(
  ctx: WorkContext,
  actor: WorkActor,
  worker: WorkerRecord,
  existing: Existing,
) {
  const { storage } = ctx;
  const id = worker.id;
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
}

function manageWork(
  ctx: WorkContext,
  actor: WorkActor,
  worker: WorkerRecord,
  existing: Existing,
  input: ManagementInput,
) {
  const { store } = ctx;
  const id = worker.id;
  const by = actor.kind === "agent" ? { kind: "lead" as const, id: actor.id } : actor;
  if ("receipt" in input) return store.releaseWait(input, by);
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
      return sendRejection(ctx, input.item, id, by, input.findings);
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
  if (!worker || worker.id !== id || worker.archivedAt || worker.internal || worker.owner)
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
  await checkLead(ctx, actor, worker, existing);
  return manageWork(ctx, actor, worker, existing, input);
}
