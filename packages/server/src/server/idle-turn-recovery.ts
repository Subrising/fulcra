import { LIMIT_RESUME_AT_LABEL, LIMIT_RESUME_OPT_OUT_LABEL } from "@getpaseo/protocol/limit-resume";
import type { Logger } from "pino";
import type { AgentManager } from "./agent/agent-manager.js";
import { FINAL_INPUT_CHECK, type AgentTimelineItem } from "./agent/agent-sdk-types.js";
import {
  createFinalInputCheck,
  FinalInputWithdrawnError,
  waitForFinalInputHandoff,
} from "./agent/final-input-check.js";
import { finishNoticeWanted } from "./finish-notice-filter.js";

export const IDLE_TURN_PROMPT = "check your background job output now and finish in the foreground";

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
  return { retried: promptTextOf(user)?.trim() === IDLE_TURN_PROMPT };
}

export class IdleTurnRecovery {
  private readonly handled = new Map<string, string>();

  constructor(
    private readonly deps: {
      agentManager: AgentManager;
      logger: Logger;
      stopped: () => boolean;
      blocked: (id: string, reason: string) => Promise<void>;
    },
  ) {}

  private async readLastTurn(id: string): Promise<AgentTimelineItem[] | null> {
    const manager = this.deps.agentManager;
    const pages: AgentTimelineItem[][] = [];
    let page = await manager.fetchTimeline(id, { limit: 256 });
    for (;;) {
      const entries = page.rows.map((row) => row.item);
      pages.push(entries);
      if (entries.some(isTurnPrompt) || !page.hasOlder || page.startSeq === null) break;
      const cursor = { epoch: page.epoch, seq: page.startSeq };
      page = await manager.fetchTimeline(id, { direction: "before", cursor, limit: 256 });
      if (page.reset || (page.startSeq !== null && page.startSeq >= cursor.seq)) return null;
    }
    return pages.toReversed().flat();
  }

  private idleWorker(id: string) {
    const agent = this.deps.agentManager.getAgent(id);
    return !this.deps.stopped() &&
      agent &&
      !agent.internal &&
      !agent.archivedAt &&
      agent.lifecycle === "idle"
      ? agent
      : null;
  }

  /** One action per observed idle turn. The recovery prompt in history prevents a second continuation. */
  async handle(id: string): Promise<boolean> {
    // A terminal event precedes the manager's run cleanup. Let that cleanup finish first.
    await new Promise<void>((resolve) => setImmediate(resolve));
    const { agentManager: manager } = this.deps;
    const live = this.idleWorker(id);
    if (!live) return false;
    let items = manager.getLiveTimeline?.(id) ?? [];
    if (!items.length) return false;
    const { epoch, seq } = manager.getTimelinePosition(id);
    // A long turn can hide its recovery prompt or WAITING line beyond the live tail.
    if (!items.some(isTurnPrompt) && unfinishedIdleTurn(items)) {
      const turn = await this.readLastTurn(id).catch((err) => {
        this.deps.logger.warn(
          { err, agentId: id },
          "Could not read the unfinished turn. Continue with finish reporting.",
        );
        return null;
      });
      if (!turn) return false;
      items = turn;
      const current = this.idleWorker(id);
      if (!current) return false;
      const position = manager.getTimelinePosition(id);
      if (
        position.epoch !== epoch ||
        position.seq !== seq ||
        current.instanceId !== live.instanceId ||
        current.lastUserMessageAt !== live.lastUserMessageAt
      )
        return false;
    }
    const unfinished = unfinishedIdleTurn(items);
    if (!unfinished) return false;
    const stamp = JSON.stringify([live.instanceId, live.lastUserMessageAt, epoch, seq]);
    if (this.handled.get(id) === stamp) return true;
    this.handled.set(id, stamp);
    if (unfinished.retried) {
      await this.deps.blocked(
        id,
        "the session stopped unfinished again after one automatic continuation",
      );
      return true;
    }
    try {
      await this.continueOne(id);
    } catch (error) {
      // FU-611: a safety refusal is a deliberate decision, not a failure. It must not wake the parent.
      if (error instanceof FinalInputWithdrawnError) {
        this.deps.logger.info(
          { agentId: id, reason: error.reason },
          "Idle turn continuation withdrawn by safety check",
        );
        return true;
      }
      this.deps.logger.warn({ err: error, agentId: id }, "Idle turn continuation failed");
      await this.deps.blocked(id, "the unfinished idle turn could not be continued safely");
    }
    return true;
  }

  private async continueOne(id: string): Promise<void> {
    const { agentManager: manager } = this.deps;
    const live = manager.getAgent(id);
    if (!live || manager.hasInFlightRun(id))
      throw new FinalInputWithdrawnError("Idle turn recovery refused", "session busy or missing");
    const cutAt = live.lastUserMessageAt?.toISOString() ?? null;
    const instanceId = live.instanceId;
    const check = () => {
      const current = manager.getAgent(id);
      if (
        this.deps.stopped() ||
        !current ||
        current.instanceId !== instanceId ||
        current.archivedAt ||
        (current.lastUserMessageAt?.toISOString() ?? null) !== cutAt ||
        !manager.canRunUnscopedLimitResume(id) ||
        manager.getPendingPermissions(id).length > 0 ||
        ["paused", "blocked", "done"].includes(current.labels["fulcra.hold"]) ||
        current.labels[LIMIT_RESUME_OPT_OUT_LABEL] === "off" ||
        Date.parse(current.labels[LIMIT_RESUME_AT_LABEL] ?? "") > Date.now()
      )
        throw new FinalInputWithdrawnError(
          "Idle turn recovery refused",
          "session safety check changed",
        );
    };
    check();
    const finalCheck = createFinalInputCheck(check);
    void manager
      .runAgent(id, IDLE_TURN_PROMPT, { [FINAL_INPUT_CHECK]: finalCheck })
      .catch((error) => {
        this.deps.logger.warn({ err: error, agentId: id }, "Idle turn continuation failed");
      });
    await waitForFinalInputHandoff(finalCheck);
  }
}
