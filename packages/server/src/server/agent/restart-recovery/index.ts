import type { AgentStorage, StoredAgentRecord } from "../agent-storage.js";
import { randomUUID } from "node:crypto";
interface Dependencies {
  storage: AgentStorage;
  settings(): { enabled: boolean; prompt: string };
  eligible(record: StoredAgentRecord): Promise<boolean>;
  dispatch(agentId: string, prompt: string, attempt: string): Promise<unknown>;
  report(agentId: string, error: unknown): void;
}
export function createRestartRecovery(deps: Dependencies) {
  // Candidates are chosen at startup; each settles once its resume was sent or abandoned.
  const resuming = new Map<string, { promise: Promise<void>; resolve(): void }>();
  let started = false;
  async function drain(pending: ReturnType<typeof resuming.entries>) {
    for (const [agentId, settled] of pending) {
      try {
        await resume(agentId);
      } catch (error) {
        deps.report(agentId, error);
      } finally {
        resuming.delete(agentId);
        settled.resolve();
      }
    }
  }
  const eligible = async (record: StoredAgentRecord) =>
    !record.archivedAt && !record.internal && !record.owner && (await deps.eligible(record));
  async function resume(agentId: string) {
    const record = await deps.storage.get(agentId);
    if (!record?.resumeOnStartup || record.archivedAt) return;
    const marker = record.interruptedTurn;
    const eligibleNow =
      (!marker || marker.lastUserMessageAt === (record.lastUserMessageAt ?? null)) &&
      deps.settings().enabled &&
      (await eligible(record));
    const attempt = randomUUID();
    if (!(await deps.storage.claimRestart(record, attempt, eligibleNow && deps.settings().enabled)))
      return;
    const result = await deps.dispatch(agentId, deps.settings().prompt, attempt);
    if (result === "queued") return;
    await deps.storage.recordRestartDelivered(agentId, attempt);
  }
  return {
    /** Choose candidates before anything else reads or repairs persisted running status. */
    async prepareStartup() {
      // Startup recovery repairs persisted running status once before agents are restored.
      for (const record of await deps.storage.listAll()) {
        if (record.archivedAt) continue;
        const interrupted =
          record.interruptedTurn &&
          record.interruptedTurn.lastUserMessageAt === (record.lastUserMessageAt ?? null);
        const pending =
          deps.settings().enabled &&
          !(
            record.restartDelivery?.status === "unknown" &&
            record.restartDelivery.lastUserMessageAt === (record.lastUserMessageAt ?? null)
          ) &&
          (record.resumeOnStartup === true || record.lastStatus === "running" || !!interrupted) &&
          (await eligible(record));
        const lastStatus =
          record.lastStatus === "running" || record.lastStatus === "initializing"
            ? "closed"
            : record.lastStatus;
        // Each upsert is an fsync'd atomic write and the daemon does not listen until this loop
        // ends, so skip records that would not change. Large histories are mostly archived agents.
        if (Boolean(record.resumeOnStartup) !== pending || record.lastStatus !== lastStatus) {
          await deps.storage.upsert({ ...record, resumeOnStartup: pending, lastStatus });
        }
        if (pending) {
          let resolve!: () => void;
          const promise = new Promise<void>((settle) => {
            resolve = settle;
          });
          resuming.set(record.id, { promise, resolve });
        }
      }
    },
    async captureRunningAgents() {
      await deps.storage.flush();
      // Shutdown recovery captures running state once before the daemon exits.
      for (const record of await deps.storage.listAll()) {
        if (record.lastStatus === "running" && (await eligible(record)))
          await deps.storage.upsert({ ...record, resumeOnStartup: deps.settings().enabled });
      }
    },
    /** Share one iterator between two workers. Keep queued agents visible to waitForResume. */
    resumePending() {
      if (started || !resuming.size) return;
      started = true;
      const pending = resuming.entries();
      void drain(pending);
      void drain(pending);
    },
    /** Wait until this agent's resume was sent or abandoned. Others return at once. */
    async waitForResume(agentId: string, signal: AbortSignal) {
      const settled = resuming.get(agentId);
      if (!settled) return;
      let abort!: () => void;
      const aborted = new Promise<never>((_resolve, reject) => {
        abort = () => reject(signal.reason);
        if (signal.aborted) abort();
        else signal.addEventListener("abort", abort, { once: true });
      });
      try {
        await Promise.race([settled.promise, aborted]);
      } finally {
        signal.removeEventListener("abort", abort);
      }
    },
  };
}
