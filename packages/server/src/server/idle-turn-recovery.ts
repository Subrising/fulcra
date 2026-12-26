import {
  PARENT_AGENT_ID_LABEL,
  REPORTS_TO_LABEL,
  SEAT_LABEL,
} from "@getpaseo/protocol/agent-labels";
import type { Logger } from "pino";
import type { AgentManager } from "./agent/agent-manager.js";
import type { AgentStorage } from "./agent/agent-storage.js";
import type { AgentTimelineItem } from "./agent/agent-sdk-types.js";
import { isArchiveLead } from "./agent/archive-policy.js";
import { LIMIT_RESUME_AT_LABEL, LIMIT_RESUME_OPT_OUT_LABEL } from "./limit-resume/service.js";
import { finishNoticeWanted } from "./finish-notice-filter.js";

const PREVIOUS_NUDGE = "check your background job output now and finish in the foreground";
export const IDLE_TURN_PROMPT =
  "Fulcra notice. Your turn ended without a result. Check your last tool output. Check job output only if you started a background job. Finish the work in the foreground.";

const WAITING_LINE = /^[ \t]*(?:\*\*|__|`)?WAITING\b/m;

// FULCRA(FU-657): since upstream v0.15 a prompt from another agent is in the timeline as an
// "agent_message" tool call, not as a user message. It starts a turn; it is not the turn's own work.
function isTurnPrompt(item: AgentTimelineItem): boolean {
  return (
    item.type === "user_message" || (item.type === "tool_call" && item.name === "agent_message")
  );
}

function promptTextOf(item: AgentTimelineItem | undefined): string | undefined {
  if (item?.type === "user_message") return item.text;
  if (item?.type === "tool_call") return item.agentMessage?.text;
  return undefined;
}

/** Only the latest turn counts. A result from an older turn cannot close current work. */
export function unfinishedIdleTurn(
  items: readonly AgentTimelineItem[],
): { retried: boolean } | null {
  const start = items.findLastIndex(isTurnPrompt);
  const turn = items.slice(start + 1);
  if (turn.some((item) => item.type === "assistant_message" && finishNoticeWanted(item.text)))
    return null;
  // A deliberate "WAITING <job>" line means the session waits for a job or worker event on purpose.
  if (turn.some((item) => item.type === "assistant_message" && WAITING_LINE.test(item.text)))
    return null;
  const last = turn.findLast(
    (item) =>
      item.type === "tool_call" ||
      (item.type === "assistant_message" && item.text.trim().length > 0),
  );
  const waiting =
    last?.type === "assistant_message" &&
    /\b(?:I(?:['’]ll| will)\s+wait|waiting)\s+(?:for|until)\b[^\n]{0,300}\b(?:background|job|notice|notification|callback|worker|subagent)\b/i.test(
      last.text,
    );
  if (last?.type !== "tool_call" && !waiting) return null;
  const user = items[start];
  return { retried: [IDLE_TURN_PROMPT, PREVIOUS_NUDGE].includes(promptTextOf(user)?.trim() ?? "") };
}

type Reader = Pick<
  AgentManager,
  "getLoadedTimelineHead" | "fetchTimeline" | "getLastAssistantMessage"
>;
type Result = "continued" | "duplicate" | { blocked: string } | undefined;

export class IdleTurnRecovery {
  private readonly handled = new Map<string, string>();
  private readonly leadLimits = new Map<string, number>();
  constructor(
    private readonly manager: Reader,
    private readonly logger: Logger,
  ) {}

  // Call only for a lead with open work. An unreadable answer cannot clear a previous limit.
  async allowLeadNudge(id: string, now: number, interval: number): Promise<boolean> {
    const prior = this.leadLimits.get(id);
    if (prior !== undefined && now - prior < interval) return false;
    try {
      const answer = await this.manager.getLastAssistantMessage(id);
      if (
        !answer ||
        WAITING_LINE.test(answer) ||
        finishNoticeWanted(answer) ||
        prior !== this.leadLimits.get(id)
      )
        return false;
      this.leadLimits.set(id, now);
      return true;
    } catch {
      this.logger.warn({ agentId: id }, "Could not read the lead answer");
      return false;
    }
  }

  // oxlint-disable-next-line complexity -- one ordered sequence of checks, kept as it runs
  async handle(
    id: string,
    eligible: () => boolean,
    resume: (receipt: string) => Promise<void>,
  ): Promise<Result> {
    if (!eligible()) return;
    let key: string | undefined;
    try {
      const head = await this.manager.getLoadedTimelineHead(id);
      if (!head) return;
      key = JSON.stringify([head.epoch, head.seq]);
      if (this.handled.get(id) === key) return "duplicate";
      const pages: AgentTimelineItem[][] = [];
      let page = await this.manager.fetchTimeline(id, { limit: 256 });
      for (;;) {
        if (page.epoch !== head.epoch || page.reset || page.staleCursor)
          throw new Error("Stale idle page");
        const items = page.rows.map((r) => r.item);
        pages.push(items);
        if (items.some(isTurnPrompt) || !page.hasOlder) break;
        if (page.startSeq === null) throw new Error("Missing page cursor");
        const cursor = { epoch: head.epoch, seq: page.startSeq };
        page = await this.manager.fetchTimeline(id, { direction: "before", cursor, limit: 256 });
        if (page.startSeq === null || page.startSeq >= cursor.seq)
          throw new Error("Nonmoving page cursor");
      }
      const unfinished = unfinishedIdleTurn(pages.toReversed().flat());
      if (!unfinished) return;
      const latest = await this.manager.getLoadedTimelineHead(id);
      if (latest?.epoch !== head.epoch || latest.seq !== head.seq || !eligible()) return;
      if (this.handled.get(id) === key) return "duplicate";
      this.handled.set(id, key);
      if (unfinished.retried)
        return { blocked: "BLOCKED The worker stopped after one automatic continuation." };
      await resume("idle-" + id + "-" + head.epoch + "-" + head.seq);
      return "continued";
    } catch {
      this.logger.warn({ agentId: id }, "Could not safely continue the idle turn");
      if (!key || !eligible()) return;
      this.handled.set(id, key);
      return { blocked: "BLOCKED The daemon could not safely continue the idle turn." };
    }
  }
}

export function workerRecovery(manager: AgentManager, storage: AgentStorage, logger: Logger) {
  const recovery = new IdleTurnRecovery(manager, logger);
  return async (id: string, lead: string, turn: string, signal: AbortSignal) => {
    const binding = manager.getLimitResumeBinding(id);
    if (!binding) return;
    const record = await storage.get(id);
    if (!record || record.archivedAt || record.internal || record.owner) return;
    const valid = () => {
      const agent = manager.getAgent(id);
      if (
        !agent ||
        agent.owner ||
        agent.internal ||
        isArchiveLead(agent) ||
        agent.labels[SEAT_LABEL]
      )
        return false;
      return (
        !signal.aborted &&
        agent.lastSettledTurnId === turn &&
        (agent.labels[REPORTS_TO_LABEL] ?? agent.labels[PARENT_AGENT_ID_LABEL]) === lead &&
        !agent.labels["fulcra.hold"] &&
        !agent.labels[LIMIT_RESUME_AT_LABEL] &&
        agent.labels[LIMIT_RESUME_OPT_OUT_LABEL] !== "off" &&
        manager.getLimitResumeBinding(id) === binding
      );
    };
    const eligible = () =>
      valid() &&
      manager.getAgent(id)?.lifecycle === "idle" &&
      !manager.capturePreClosureActiveState(id).wasActive;
    return recovery.handle(id, eligible, async (clientMessageId) => {
      await new Promise<void>((resolve, reject) => {
        let sent = false;
        void manager
          .runAgent(id, IDLE_TURN_PROMPT, {
            clientMessageId,
            beforeResumeHandoff: () => {
              if (sent || !valid()) throw new Error("Worker state changed");
              sent = true;
              resolve();
            },
          })
          .then(() => resolve(), reject);
      });
    });
  };
}
