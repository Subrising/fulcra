import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { realpath, rename, writeFile, open } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { writeJsonFileAtomic as writeJsonQueueFile } from "../atomic-file.js";

// FULCRA(orchestration): FU-349 approve-before-close. Work acceptance is separate from runtime shutdown.
// A worker closes only when: goal met, verification passed for the candidate, and an authorised approval
// bound to that candidate and evidence. The store is host-private, durable and written before any effect.

export type WorkState =
  | "RUNNING"
  | "AWAITING_APPROVAL"
  | "APPROVED"
  | "WAITING"
  | "CLOSING"
  | "CLOSED"
  | "CANCELLED";
export type ApprovalClass = "routine" | "milestone" | "creative";
export type ApproverKind = "check" | "lead" | "owner";
export interface Approver {
  kind: ApproverKind;
  /** Session id of a lead. Absent for the check record and for the owner. */
  id?: string;
}
export interface Candidate {
  kind: "commit" | "artifact";
  /** Commit SHA, or the sha256 of the artifact file. */
  id: string;
  /** Artifact file path, used to recompute the hash before close. */
  path?: string;
}
export interface VerificationInput {
  passed: boolean;
  checks: Array<{ command: string; exitCode: number }>;
  /** Log text or any stable evidence bytes. Only its digest is stored. */
  evidence: string;
}
export interface VerificationRecord {
  passed: boolean;
  candidateId: string;
  checks: VerificationInput["checks"];
  evidenceDigest: string;
  at: string;
}
export interface ApprovalRecord {
  approver: Approver;
  candidateId: string;
  evidenceDigest: string;
  milestone: string;
  at: string;
  /** Stop-hook or goal loops the host stopped before this approval. */
  loopsStopped: number;
}
export interface Assignment {
  item: string;
  project: string;
  generation: number;
  requestId: string;
  workerId: string;
  leadId?: string;
  /** Worker working directory, used to read the live commit. */
  cwd?: string;
  goal: string;
  acceptance: string[];
  approvalClass: ApprovalClass;
  state: WorkState;
  /** Model turns allowed in the current round. Enforced by the host, not by the model. */
  turnLimit: number;
  roundTurns: number;
  /** Job the worker declared it waits for (a CI run, a PC job). Used when a loop trips. */
  pendingJob?: string;
  /** Set while WAITING. The worker starts no turns until this job completes. */
  waitingFor?: { jobId: string; since: string };
  waitReleases?: Array<{
    jobId: string;
    since: string;
    receiptDigest: string;
    by: Approver;
    at: string;
  }>;
  /** Consecutive Stop-hook or goal turns with no tool action. */
  noToolRepeats: number;
  /** Loops the host stopped. Copied into the approval record. */
  loopTrips: number;
  candidate?: Candidate;
  verification?: VerificationRecord;
  approval?: ApprovalRecord;
  rejections: Array<{
    findings: string;
    by: Approver;
    at: string;
    candidateId: string;
    /** False until the findings reached the worker. A failed send leaves them saved and pending. */
    delivered?: boolean;
    delivery?: "unknown" | "delivered";
    claim?: string;
    leadWarned?: boolean;
  }>;
  reviewNoticeKey?: string;
  nextStartClaimed?: boolean;
  cancelled?: { reason: string; by: Approver; at: string };
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export class WorkAcceptanceError extends Error {
  constructor(
    readonly code:
      | "no-assignment"
      | "not-approved"
      | "unverified"
      | "wrong-state"
      | "wrong-candidate"
      | "unauthorised"
      | "self-approval"
      | "turn-limit"
      | "waiting"
      | "awaiting-approval"
      | "duplicate-assignment"
      | "store-unavailable",
    message: string,
  ) {
    super(message);
    this.name = "WorkAcceptanceError";
  }
}

export function digest(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

const OPEN: ReadonlySet<WorkState> = new Set([
  "RUNNING",
  "WAITING",
  "AWAITING_APPROVAL",
  "APPROVED",
  "CLOSING",
]);
export const DEFAULT_TURN_LIMIT = 25;
/** Consecutive Stop-hook or goal turns with no tool action that trip the guard. */
export const STOP_REPEAT_LIMIT = 3;

/** The Stop-hook or goal prompts the provider sends back to a worker. */
export function isStopHookPrompt(text: string): boolean {
  return /^\s*(stop hook feedback|<stop-hook|goal (check|not met))/i.test(text);
}

export interface WorkAcceptanceOptions {
  file: string;
  now?: () => Date;
  /** Reads the live result identity (commit SHA or artifact hash) for a worker. */
  resolveCandidate?: (assignment: Assignment) => Promise<string | null>;
}

export interface OverrideRecord {
  at: string;
  action: "cancel" | "raise_turn_limit" | "reset_store";
  item?: string;
  reason: string;
}

interface Snapshot {
  version: 1;
  assignments: Assignment[];
  overrides?: OverrideRecord[];
}

export class WorkAcceptanceStore {
  private assignments: Assignment[] = [];
  private overrides: OverrideRecord[] = [];
  /** Set when the file is corrupt, or missing after it was written once. Every close then fails closed. */
  private unavailable: string | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly now: () => Date;
  private readonly resolveCandidate?: WorkAcceptanceOptions["resolveCandidate"];

  constructor(private readonly options: WorkAcceptanceOptions) {
    this.now = options.now ?? (() => new Date());
    this.resolveCandidate = options.resolveCandidate;
    this.load();
  }

  private get markerFile(): string {
    return `${this.options.file}.initialised`;
  }

  private load(): void {
    let text: string;
    try {
      text = readFileSync(this.options.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      // A missing file is a fresh store only if it was never written. Otherwise it was deleted: fail closed.
      let written = true;
      try {
        readFileSync(this.markerFile);
      } catch (markerError) {
        if ((markerError as NodeJS.ErrnoException).code === "ENOENT") written = false;
      }
      if (written)
        this.unavailable =
          "The work acceptance store file is missing after it was written. Closing is refused until the owner resets it.";
      return;
    }
    // A corrupt store must stop closing, not silently forget open work.
    try {
      const parsed = JSON.parse(text) as Snapshot;
      if (parsed.version !== 1 || !Array.isArray(parsed.assignments)) throw new Error("shape");
      this.assignments = parsed.assignments;
      this.overrides = parsed.overrides ?? [];
    } catch {
      this.unavailable =
        "The work acceptance store file is unreadable. Closing is refused until the owner resets it.";
    }
  }

  private requireAvailable(): void {
    if (this.unavailable) throw new WorkAcceptanceError("store-unavailable", this.unavailable);
  }

  /** The reason the store refuses closes, or null when it is healthy. */
  unavailableReason(): string | null {
    return this.unavailable;
  }

  private serial<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.chain.then(operation, operation);
    this.chain = next.catch(() => undefined);
    return next;
  }

  private async persist(): Promise<void> {
    await writeJsonQueueFile(this.options.file, {
      version: 1,
      assignments: this.assignments,
      overrides: this.overrides,
    } satisfies Snapshot);
    // The marker proves the file existed once. A later missing file is then a deletion, not a fresh start.
    await writeFile(this.markerFile, "1", "utf8");
  }

  /**
   * Owner override for a corrupt or missing store. Keeps a copy of the bad file, starts empty and records the
   * override. Only the owner route calls this.
   */
  resetStore(reason: string): Promise<void> {
    return this.serial(async () => {
      if (!this.unavailable)
        throw new WorkAcceptanceError("wrong-state", "The store is healthy; nothing to reset.");
      try {
        await rename(this.options.file, `${this.options.file}.corrupt-${Date.now()}`);
      } catch {
        /* A missing file has nothing to keep. */
      }
      this.assignments = [];
      this.overrides = [
        ...this.overrides,
        { at: this.now().toISOString(), action: "reset_store", reason },
      ];
      this.unavailable = null;
      await this.persist();
    });
  }

  /** Records an owner override that changed an assignment (cancel, turn-limit raise). */
  recordOverride(action: OverrideRecord["action"], item: string, reason: string): Promise<void> {
    return this.serial(async () => {
      this.overrides = [...this.overrides, { at: this.now().toISOString(), action, item, reason }];
      await this.persist();
    });
  }

  overrideLog(): OverrideRecord[] {
    return structuredClone(this.overrides);
  }

  /** Mutate a copy, persist, then publish. A failed write leaves memory and disk unchanged. */
  private async commit(
    item: string,
    change: (a: Assignment) => void,
    override?: Omit<OverrideRecord, "at">,
  ): Promise<Assignment> {
    const index = this.assignments.findIndex((a) => a.item === item && OPEN.has(a.state));
    if (index < 0) throw new WorkAcceptanceError("no-assignment", `No open assignment for ${item}`);
    const draft = structuredClone(this.assignments[index]);
    change(draft);
    draft.revision += 1;
    draft.updatedAt = this.now().toISOString();
    const next = [...this.assignments];
    next[index] = draft;
    const previous = this.assignments;
    const previousOverrides = this.overrides;
    this.assignments = next;
    // The override record and the change are one write: a crash cannot leave one without the other.
    if (override)
      this.overrides = [...previousOverrides, { at: this.now().toISOString(), ...override }];
    try {
      await this.persist();
    } catch (error) {
      this.assignments = previous;
      this.overrides = previousOverrides;
      throw error;
    }
    return structuredClone(draft);
  }

  get(item: string): Assignment | undefined {
    const found = this.assignments.findLast((a) => a.item === item);
    return found && structuredClone(found);
  }

  /** Every open assignment of a worker. One worker holds at most one, but a stored file may hold more. */
  forWorkerAll(workerId: string): Assignment[] {
    return this.assignments
      .filter((a) => a.workerId === workerId && OPEN.has(a.state))
      .map((a) => structuredClone(a));
  }

  /** The open assignment owned by a worker session, if any. */
  forWorker(workerId: string): Assignment | undefined {
    const found = this.assignments.find((a) => a.workerId === workerId && OPEN.has(a.state));
    return found && structuredClone(found);
  }

  // --- assignment -------------------------------------------------------------------------------------

  /** Idempotent by requestId. A second worker for an open item is refused. */
  open(input: {
    item: string;
    project: string;
    workerId: string;
    leadId?: string;
    cwd?: string;
    goal: string;
    acceptance: string[];
    approvalClass: ApprovalClass;
    requestId: string;
    turnLimit?: number;
  }): Promise<Assignment> {
    return this.serial(async () => {
      const same = this.assignments.find(
        (a) => a.item === input.item && a.requestId === input.requestId,
      );
      if (same) return structuredClone(same);
      this.requireAvailable();
      if (this.assignments.some((a) => a.workerId === input.workerId && OPEN.has(a.state)))
        throw new WorkAcceptanceError(
          "duplicate-assignment",
          `Worker ${input.workerId} already has an open assignment. Give the next item to a new worker.`,
        );
      if (this.assignments.some((a) => a.item === input.item && OPEN.has(a.state)))
        throw new WorkAcceptanceError(
          "duplicate-assignment",
          `${input.item} already has an open assignment`,
        );
      const at = this.now().toISOString();
      const assignment: Assignment = {
        item: input.item,
        project: input.project,
        generation: this.assignments.filter((a) => a.item === input.item).length + 1,
        requestId: input.requestId,
        workerId: input.workerId,
        leadId: input.leadId,
        cwd: input.cwd,
        goal: input.goal,
        acceptance: input.acceptance,
        approvalClass: input.approvalClass,
        state: "RUNNING",
        turnLimit: input.turnLimit ?? DEFAULT_TURN_LIMIT,
        roundTurns: 0,
        noToolRepeats: 0,
        loopTrips: 0,
        rejections: [],
        revision: 1,
        createdAt: at,
        updatedAt: at,
      };
      const previous = this.assignments;
      this.assignments = [...previous, assignment];
      try {
        await this.persist();
      } catch (error) {
        this.assignments = previous;
        throw error;
      }
      return structuredClone(assignment);
    });
  }

  // --- turns ------------------------------------------------------------------------------------------

  private turnRefusal(a: Assignment): WorkAcceptanceError | undefined {
    if (a.state === "WAITING")
      return new WorkAcceptanceError(
        "waiting",
        `${a.item} is WAITING for job ${a.waitingFor?.jobId ?? "unknown"}; no model turn starts until it completes.`,
      );
    if (a.state === "AWAITING_APPROVAL" || a.state === "APPROVED" || a.state === "CLOSING")
      return new WorkAcceptanceError(
        "awaiting-approval",
        `${a.item} is ${a.state}; no model turn starts until the review result arrives.`,
      );
    if (a.roundTurns >= a.turnLimit)
      return new WorkAcceptanceError(
        "turn-limit",
        `${a.item} used its ${a.turnLimit}-turn limit for this round. The lead must reject with findings or raise the limit.`,
      );
    return undefined;
  }

  /** Called before a model turn starts. Pending review starts no turns; a worker past its round limit starts none. */
  assertTurnAllowed(workerId: string): void {
    const a = this.assignments.find((x) => x.workerId === workerId && OPEN.has(x.state));
    const refusal = a && this.turnRefusal(a);
    if (refusal) throw refusal;
  }

  /**
   * Called when a turn starts, including turns the provider starts itself (stop-hook continuation, wake).
   * Counts the turn. Returns the refusal when the host must cancel the turn.
   */
  recordTurn(workerId: string): WorkAcceptanceError | undefined {
    const index = this.assignments.findIndex((x) => x.workerId === workerId && OPEN.has(x.state));
    if (index < 0) return undefined;
    const a = this.assignments[index];
    const refusal = this.turnRefusal(a);
    if (refusal) return refusal;
    // The count changes in memory at once. The write is queued; losing one count in a crash is harmless.
    const next = [...this.assignments];
    next[index] = { ...a, roundTurns: a.roundTurns + 1, revision: a.revision + 1 };
    this.assignments = next;
    void this.serial(() => this.persist()).catch(() => undefined);
    return undefined;
  }

  // --- waiting loops ----------------------------------------------------------------------------------

  private mutateNow(index: number, change: (a: Assignment) => Assignment): Assignment {
    const next = [...this.assignments];
    next[index] = change(this.assignments[index]);
    this.assignments = next;
    void this.serial(() => this.persist()).catch(() => undefined);
    return next[index];
  }

  /** The worker says what it waits for. The host uses it when a loop trips. */
  declareJob(workerId: string, jobId: string): void {
    const index = this.assignments.findIndex((x) => x.workerId === workerId && OPEN.has(x.state));
    if (index < 0)
      throw new WorkAcceptanceError("no-assignment", `No open assignment for ${workerId}`);
    this.mutateNow(index, (a) => ({ ...a, pendingJob: jobId, revision: a.revision + 1 }));
  }

  /**
   * One finished turn that answered a Stop hook or goal prompt. A repeat with no tool action counts. A repeat
   * with a tool action, or an ordinary turn, resets the count. At the limit the worker goes to WAITING with its
   * job id: no model turn starts until the job completes. Returns true when this call tripped the guard.
   */
  recordStopRepeat(workerId: string, turn: { stopHook: boolean; toolAction: boolean }): boolean {
    const index = this.assignments.findIndex((x) => x.workerId === workerId && OPEN.has(x.state));
    if (index < 0) return false;
    const a = this.assignments[index];
    if (a.state !== "RUNNING") return false;
    if (!turn.stopHook || turn.toolAction) {
      if (a.noToolRepeats > 0)
        this.mutateNow(index, (x) => ({ ...x, noToolRepeats: 0, revision: x.revision + 1 }));
      return false;
    }
    const repeats = a.noToolRepeats + 1;
    if (repeats < STOP_REPEAT_LIMIT) {
      this.mutateNow(index, (x) => ({ ...x, noToolRepeats: repeats, revision: x.revision + 1 }));
      return false;
    }
    this.mutateNow(index, (x) => ({
      ...x,
      state: "WAITING",
      noToolRepeats: 0,
      loopTrips: x.loopTrips + 1,
      waitingFor: { jobId: x.pendingJob ?? "unknown", since: this.now().toISOString() },
      revision: x.revision + 1,
      updatedAt: this.now().toISOString(),
    }));
    return true;
  }

  waitingAssignments() {
    this.requireAvailable();
    return this.assignments
      .filter((a) => a.state === "WAITING")
      .map((a) => ({
        item: a.item,
        workerId: a.workerId,
        leadId: a.leadId,
        jobId: a.waitingFor?.jobId ?? "unknown",
        since: a.waitingFor?.since ?? a.updatedAt,
      }));
  }

  // A job ID is not authority. Record the exact wait and receipt in the same durable write.
  releaseWait(
    input: {
      item: string;
      workerId: string;
      jobId: string;
      since: string;
      receipt: { item: string; workerId: string; jobId: string; reference: string };
    },
    by: Approver,
  ) {
    return this.serial(async () => {
      const a = this.open_(input.item);
      this.requireReviewer(a, by);
      const receiptDigest = digest(input.receipt.reference.trim());
      if (
        a.workerId !== input.workerId ||
        a.state !== "WAITING" ||
        !a.waitingFor ||
        a.waitingFor.since !== input.since ||
        a.waitingFor.jobId !== input.jobId ||
        input.receipt.item !== a.item ||
        input.receipt.workerId !== a.workerId ||
        input.receipt.jobId !== a.waitingFor.jobId ||
        !input.receipt.reference.trim() ||
        input.jobId === "unknown" ||
        a.waitReleases?.some((r) => r.receiptDigest === receiptDigest)
      )
        throw new WorkAcceptanceError("wrong-state", "No matching wait and completion receipt.");
      return this.commit(input.item, (d) => {
        (d.waitReleases ??= []).push({
          jobId: input.jobId,
          since: input.since,
          receiptDigest,
          by,
          at: this.now().toISOString(),
        });
        d.state = "RUNNING";
        d.waitingFor = undefined;
        d.pendingJob = undefined;
        d.noToolRepeats = 0;
      });
    });
  }

  /** An owner raise is recorded in the same write as the change. */
  raiseTurnLimit(
    item: string,
    by: Approver,
    turnLimit: number,
    reason?: string,
  ): Promise<Assignment> {
    return this.serial(async () => {
      this.requireReviewer(this.open_(item), by);
      return this.commit(
        item,
        (d) => {
          if (turnLimit > d.turnLimit) d.turnLimit = turnLimit;
        },
        by.kind === "owner"
          ? { action: "raise_turn_limit", item, reason: reason ?? "Owner raised the turn limit" }
          : undefined,
      );
    });
  }

  /** Throws unless this reviewer may review the item: its assigning lead or the owner, never the worker. */
  assertCanReview(item: string, by: Approver): void {
    this.requireReviewer(this.open_(item), by);
  }

  /** The newest rejection whose findings never reached the worker, if any. */
  pendingRejection(item: string): { findings: string; index: number } | undefined {
    const a = this.assignments.find((x) => x.item === item && OPEN.has(x.state));
    const index = a ? a.rejections.length - 1 : -1;
    const last = a?.rejections[index];
    return last && last.delivered === false ? { findings: last.findings, index } : undefined;
  }

  uncertainReviews() {
    this.requireAvailable();
    const pending: Array<{ item: string; leadId: string; claim: string }> = [];
    for (const a of this.assignments) {
      if (!OPEN.has(a.state) || !a.leadId) continue;
      for (const r of a.rejections)
        if (r.claim && r.delivery === "unknown" && !r.leadWarned)
          pending.push({ item: a.item, leadId: a.leadId, claim: r.claim });
    }
    return pending;
  }

  markLeadWarned(item: string, claim: string) {
    return this.serial(async () =>
      this.commit(item, (d) => {
        const rejection = d.rejections.find((r) => r.claim === claim);
        if (!rejection) throw new Error("No matching rejection.");
        rejection.leadWarned = true;
      }),
    );
  }

  markRejectionDelivered(item: string, claim: string): Promise<Assignment> {
    return this.serial(async () =>
      this.commit(item, (d) => {
        const rejection = d.rejections.find((r) => r.claim === claim);
        if (!claim || !rejection) throw new Error("No matching rejection.");
        rejection.delivered = true;
        rejection.delivery = "delivered";
      }),
    );
  }

  // --- evidence ---------------------------------------------------------------------------------------

  /**
   * The worker submits a result and its verification. Failed checks keep the worker RUNNING. A repeat of the
   * same candidate and evidence returns notify:false, so one completion causes one review notice.
   */
  submit(
    workerId: string,
    candidate: Candidate,
    verification: VerificationInput,
  ): Promise<{ assignment: Assignment; notify: boolean; noticeKey?: string }> {
    return this.serial(async () => {
      const current = this.assignments.find((x) => x.workerId === workerId && OPEN.has(x.state));
      if (!current)
        throw new WorkAcceptanceError("no-assignment", `No open assignment for worker ${workerId}`);
      if (current.state !== "RUNNING")
        return {
          assignment: structuredClone(current),
          notify: false,
          noticeKey: current.reviewNoticeKey,
        };
      const evidenceDigest = digest(verification.evidence);
      const passed = verification.passed && verification.checks.every((c) => c.exitCode === 0);
      const record: VerificationRecord = {
        passed,
        candidateId: candidate.id,
        checks: verification.checks,
        evidenceDigest,
        at: this.now().toISOString(),
      };
      const noticeKey = `${current.item}:${current.generation}:${candidate.id}:${evidenceDigest}`;
      const notify = passed && current.reviewNoticeKey !== noticeKey;
      const assignment = await this.commit(current.item, (d) => {
        d.candidate = candidate;
        d.verification = record;
        if (!passed) return;
        d.reviewNoticeKey = noticeKey;
        // A routine result is approved by its passing check record, never by the worker's bare claim. The record
        // needs at least one check that exited 0 and non-empty evidence. Anything weaker waits for a reviewer.
        const hasCheckRecord = record.checks.length > 0 && verification.evidence.trim().length > 0;
        if (d.approvalClass === "routine" && hasCheckRecord) {
          d.approval = {
            approver: { kind: "check" },
            candidateId: candidate.id,
            evidenceDigest,
            milestone: "routine",
            at: record.at,
            loopsStopped: d.loopTrips,
          };
          d.state = "APPROVED";
        } else d.state = "AWAITING_APPROVAL";
      });
      return { assignment, notify: notify && assignment.state === "AWAITING_APPROVAL", noticeKey };
    });
  }

  /** Any change to the result after approval cancels the approval and returns the worker to RUNNING. */
  observeCandidate(item: string, liveId: string): Promise<Assignment | undefined> {
    return this.serial(async () => {
      const a = this.assignments.find((x) => x.item === item && OPEN.has(x.state));
      if (!a || !a.candidate || a.candidate.id === liveId) return a && structuredClone(a);
      if (a.state !== "APPROVED" && a.state !== "AWAITING_APPROVAL" && a.state !== "CLOSING")
        return structuredClone(a);
      return this.commit(item, (d) => {
        d.approval = undefined;
        d.verification = undefined;
        d.reviewNoticeKey = undefined;
        d.candidate = { ...d.candidate!, id: liveId };
        d.state = "RUNNING";
      });
    });
  }

  // --- review -----------------------------------------------------------------------------------------

  private open_(item: string): Assignment {
    const a = this.assignments.find((x) => x.item === item && OPEN.has(x.state));
    if (!a) throw new WorkAcceptanceError("no-assignment", `No open assignment for ${item}`);
    return a;
  }

  private requireReviewer(a: Assignment, by: Approver): void {
    if (by.kind === "check")
      throw new WorkAcceptanceError("unauthorised", "A check record cannot review this action.");
    if (by.kind === "lead" && by.id === a.workerId)
      throw new WorkAcceptanceError("self-approval", "A worker cannot review its own work.");
    if (by.kind === "lead" && (!by.id || !a.leadId || by.id !== a.leadId))
      throw new WorkAcceptanceError(
        "unauthorised",
        "Only the assigning lead or the owner may review.",
      );
    if (a.approvalClass === "creative" && by.kind !== "owner")
      throw new WorkAcceptanceError("unauthorised", "A creative look needs the owner.");
  }

  approve(
    item: string,
    by: Approver,
    bound: { candidateId: string; evidenceDigest: string; milestone: string },
  ): Promise<Assignment> {
    return this.serial(async () => {
      const a = this.open_(item);
      this.requireReviewer(a, by);
      if (a.state !== "AWAITING_APPROVAL")
        throw new WorkAcceptanceError(
          "wrong-state",
          `${item} is ${a.state}, not awaiting approval.`,
        );
      if (!a.verification?.passed)
        throw new WorkAcceptanceError("unverified", "Verification did not pass.");
      if (
        bound.candidateId !== a.candidate?.id ||
        bound.evidenceDigest !== a.verification.evidenceDigest ||
        bound.candidateId !== a.verification.candidateId
      )
        throw new WorkAcceptanceError(
          "wrong-candidate",
          "Approval names a different result or evidence than the submitted one.",
        );
      return this.commit(item, (d) => {
        d.approval = {
          approver: by,
          ...bound,
          at: this.now().toISOString(),
          loopsStopped: d.loopTrips,
        };
        d.state = "APPROVED";
      });
    });
  }

  /** Persist the claim before handing the message to the queue. Never reclaim an ambiguous send. */
  reserveRejection(item: string, by: Approver, findings: string, expectedWorker?: string) {
    return this.serial(async () => {
      const a = this.open_(item);
      this.requireReviewer(a, by);
      if (expectedWorker && expectedWorker !== a.workerId)
        throw new Error("The assigned worker changed.");
      if (a.state === "WAITING" && a.waitingFor?.jobId !== "unknown")
        throw new WorkAcceptanceError("waiting", "A wait needs its completion receipt.");
      if (a.state === "CLOSING")
        throw new WorkAcceptanceError("wrong-state", "The assignment is closing.");
      const previous = a.rejections.at(-1);
      if (
        a.state !== "WAITING" &&
        !a.verification &&
        previous?.findings === findings &&
        previous.candidateId === (a.candidate?.id ?? "")
      )
        return { assignment: structuredClone(a), claim: null };
      const claim = digest(
        JSON.stringify([item, a.generation, a.workerId, a.rejections.length, a.createdAt]),
      );
      const assignment = await this.commit(item, (d) => {
        d.pendingJob = undefined;
        d.noToolRepeats = 0;
        d.waitingFor = undefined;
        d.rejections.push({
          findings,
          by,
          at: this.now().toISOString(),
          candidateId: d.candidate?.id ?? "",
          delivered: false,
          delivery: "unknown",
          claim,
        });
        d.approval = undefined;
        d.verification = undefined;
        d.reviewNoticeKey = undefined;
        d.roundTurns = 0;
        d.state = "RUNNING";
      });
      return { assignment, claim };
    });
  }

  async reject(item: string, by: Approver, findings: string) {
    return (await this.reserveRejection(item, by, findings)).assignment;
  }

  /** Explicit cancel records CANCELLED, never DONE. Lead or The owner only. */
  cancel(item: string, by: Approver, reason: string): Promise<Assignment> {
    return this.serial(async () => {
      const a = this.open_(item);
      if (by.kind === "check")
        throw new WorkAcceptanceError("unauthorised", "A check record cannot cancel work.");
      if (by.kind === "lead" && (by.id === a.workerId || !a.leadId || by.id !== a.leadId))
        throw new WorkAcceptanceError(
          "unauthorised",
          "Only the assigning lead or the owner may cancel.",
        );
      // An owner cancel is recorded in the same write as the change.
      return this.commit(
        item,
        (d) => {
          d.cancelled = { reason, by, at: this.now().toISOString() };
          d.state = "CANCELLED";
        },
        by.kind === "owner" ? { action: "cancel", item, reason } : undefined,
      );
    });
  }

  // --- closing ----------------------------------------------------------------------------------------

  /**
   * The close predicate: goal met, verification passed for the candidate, and an authorised approval for the
   * same candidate and evidence. Rechecks the live candidate. Throws with the reason when closing is unsafe.
   */
  /**
   * Refuses unless EVERY open assignment of the worker is approved for its live result. Refuses for every worker
   * while the store is unavailable (corrupt, or deleted after it was written). Returns the assignments to close.
   */
  async assertCanClose(workerId: string): Promise<Assignment[]> {
    this.requireAvailable();
    const checked: Assignment[] = [];
    for (const assignment of this.forWorkerAll(workerId))
      checked.push(await this.checkClosable(assignment));
    return checked;
  }

  private async checkClosable(first: Assignment): Promise<Assignment> {
    let a = first;
    if (a.state === "CLOSING") a = await this.reverify(a);
    if (!a.verification?.passed || a.verification.candidateId !== a.candidate?.id)
      throw new WorkAcceptanceError(
        "unverified",
        `${a.item} has no passing check for its current result. Archive refused.`,
      );
    if (a.state !== "APPROVED" && a.state !== "CLOSING")
      throw new WorkAcceptanceError(
        "not-approved",
        `${a.item} is ${a.state}. Archive refused until the result is approved. Cancel the assignment to stop the work.`,
      );
    const approval = a.approval;
    if (
      !approval ||
      approval.candidateId !== a.candidate?.id ||
      approval.evidenceDigest !== a.verification.evidenceDigest
    )
      throw new WorkAcceptanceError(
        "not-approved",
        `${a.item} approval does not match its result.`,
      );
    if (this.resolveCandidate) {
      a = await this.reverify(a);
      if (a.state !== "APPROVED" && a.state !== "CLOSING")
        throw new WorkAcceptanceError(
          "wrong-candidate",
          `${a.item} changed after approval. The approval is cancelled.`,
        );
    }
    return a;
  }

  private async reverify(a: Assignment): Promise<Assignment> {
    if (!this.resolveCandidate) return a;
    const live = await this.resolveCandidate(a);
    if (live === null)
      throw new WorkAcceptanceError(
        "wrong-candidate",
        "Cannot verify the current result. Archive refused.",
      );
    return (await this.observeCandidate(a.item, live)) ?? a;
  }

  /** Persist CLOSING before any archive effect. Safe to repeat after a restart. */
  beginClose(item: string): Promise<Assignment> {
    return this.serial(async () => {
      const a = this.open_(item);
      if (a.state === "CLOSING") return structuredClone(a);
      if (a.state !== "APPROVED")
        throw new WorkAcceptanceError("not-approved", `${item} is ${a.state}, not approved.`);
      return this.commit(item, (d) => {
        d.state = "CLOSING";
      });
    });
  }

  finishClose(item: string): Promise<Assignment> {
    return this.serial(async () => {
      const a = this.open_(item);
      if (a.state !== "CLOSING")
        throw new WorkAcceptanceError("wrong-state", `${item} is ${a.state}, not closing.`);
      const closed = await this.commit(item, (d) => {
        d.state = "CLOSED";
      });
      return closed;
    });
  }

  /** After a restart: a CLOSING assignment whose worker is already archived becomes CLOSED. */
  async recover(isArchived: (workerId: string) => boolean | Promise<boolean>): Promise<string[]> {
    const closed: string[] = [];
    for (const a of this.assignments.filter((x) => x.state === "CLOSING")) {
      if (await isArchived(a.workerId)) {
        await this.finishClose(a.item);
        closed.push(a.item);
      }
    }
    return closed;
  }

  /** True once per assignment: the one start of the next item after a close. */
  claimNextStart(item: string): Promise<boolean> {
    return this.serial(async () => {
      const a = this.assignments.findLast((x) => x.item === item);
      if (!a || a.state !== "CLOSED" || a.nextStartClaimed) return false;
      const index = this.assignments.indexOf(a);
      const draft = { ...structuredClone(a), nextStartClaimed: true, revision: a.revision + 1 };
      const next = [...this.assignments];
      next[index] = draft;
      const previous = this.assignments;
      this.assignments = next;
      try {
        await this.persist();
      } catch (error) {
        this.assignments = previous;
        throw error;
      }
      return true;
    });
  }
}

/** Reads the live result identity: the commit at the worker's cwd, or the artifact file hash. Null when unreadable. */
export async function liveCandidateId(a: Assignment): Promise<string | null> {
  const candidate = a.candidate;
  if (!candidate) return null;
  const cwd = a.cwd;
  if (!cwd) return null;
  if (candidate.kind === "artifact") {
    if (!candidate.path) return null;
    try {
      const root = await realpath(cwd);
      const file = await realpath(resolve(root, candidate.path));
      const name = relative(root, file);
      if (!name || name === ".." || name.startsWith(".." + sep) || isAbsolute(name)) return null;
      const handle = await open(file, "r");
      try {
        if (!(await handle.stat()).isFile()) return null;
        const hash = createHash("sha256");
        for await (const chunk of handle.createReadStream({ autoClose: false })) hash.update(chunk);
        return hash.digest("hex");
      } finally {
        await handle.close();
      }
    } catch {
      return null;
    }
  }
  return new Promise((finish) => {
    execFile("git", ["-C", cwd, "rev-parse", "HEAD"], { timeout: 10_000 }, (error, stdout) =>
      finish(error ? null : stdout.trim()),
    );
  });
}
