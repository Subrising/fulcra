import type { Logger } from "pino";
import type { AgentManager, AgentManagerEvent } from "./agent/agent-manager.js";

// FULCRA(orchestration): callback deliveries and unavailable human steers wait for the current turn.
// Each callback keeps its own admission context and lifecycle fences. This queue is in memory.
// Plain agent messages use the durable combined queue in queued-agent-messages.ts.

export type HeldDelivery = () => Promise<void>;

/** Messages one target can have waiting. A chat in a loop gets a clear refusal instead of filling memory. */
export const MAX_HELD_PER_TARGET = 50;

export class HeldQueueFullError extends Error {
  readonly code = "HELD_QUEUE_FULL";
  constructor(readonly agentId: string) {
    super(
      `Agent ${agentId} is busy and already has ${MAX_HELD_PER_TARGET} messages waiting. Send again after its turn ends.`,
    );
    this.name = "HeldQueueFullError";
  }
}

/** A plugin message the busy chat cannot take as a steer. Nothing was sent, so its receipt is cleared like a full queue. */
export class ProvenanceRefusedError extends Error {
  readonly code = "PROVENANCE_REFUSED";
  constructor(options?: { cause?: unknown }) {
    super(
      "This message came from a plugin and the chat is busy. It was not queued, because a queued message loses the plugin as its source. Send it again when the chat is idle.",
      options,
    );
    this.name = "ProvenanceRefusedError";
  }
}

/** Refusals that are known to have sent nothing. A retry with the same message ID is tried again. */
export const SENT_NOTHING_CODES: ReadonlySet<string> = new Set([
  "AGENT_TURN_CHANGED",
  "HELD_QUEUE_FULL",
  "PROVENANCE_REFUSED",
  "QUEUED_RECEIVER_CLOSED",
  "SEND_REQUEST_EXPIRED",
]);

const isRequeue = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "STEER_UNAVAILABLE";

/**
 * A chat's held message: the reporting line is checked again when it is delivered, because the line can change
 * while the message waits. A refusal, or a delivery that fails, tells the sender why; a held message is never
 * dropped without a word.
 */
export function deliveryWithReceipt(input: {
  recheck: () => Promise<string | null>;
  deliver: HeldDelivery;
  tellSender: (reason: string) => void;
}): HeldDelivery {
  return async () => {
    const refusal = await input.recheck();
    if (refusal) {
      input.tellSender(refusal);
      return;
    }
    try {
      await input.deliver();
    } catch (error) {
      if (isRequeue(error)) throw error;
      input.tellSender(error instanceof Error ? error.message : String(error));
    }
  };
}

interface HeldSendsDeps {
  isBusy: (agentId: string) => boolean;
  subscribe: (listener: (event: AgentManagerEvent) => void) => () => void;
  logger: Pick<Logger, "warn" | "info">;
}

export class HeldSends {
  private readonly queues = new Map<string, HeldDelivery[]>();
  private readonly draining = new Set<string>();
  private readonly unsubscribe: () => void;

  constructor(private readonly deps: HeldSendsDeps) {
    this.unsubscribe = deps.subscribe((event) => {
      const agentId = event.type === "agent_state" ? event.agent.id : null;
      const streamId =
        event.type === "agent_stream" &&
        ["turn_completed", "turn_failed", "turn_canceled"].includes(event.event.type)
          ? event.agentId
          : null;
      const id = agentId ?? streamId;
      if (!id || !this.queues.has(id)) return;
      void this.drain(id);
      // The run can leave its in-flight state just after the event; look once more.
      if (streamId) setTimeout(() => void this.drain(streamId), 100).unref?.();
    });
  }

  /** Queues a delivery for the target; it runs now when the target is idle and nothing waits before it. */
  hold(targetId: string, deliver: HeldDelivery): number {
    const queue = this.queues.get(targetId) ?? [];
    if (queue.length >= MAX_HELD_PER_TARGET) throw new HeldQueueFullError(targetId);
    queue.push(deliver);
    this.queues.set(targetId, queue);
    const position = queue.length;
    void this.drain(targetId);
    return position;
  }

  /** Like hold, and settles when this delivery has run: resolved when it was sent, rejected when it failed. */
  holdAndWait(targetId: string, deliver: HeldDelivery): Promise<void> {
    return new Promise((resolve, reject) => {
      this.hold(targetId, async () => {
        try {
          await deliver();
          resolve();
        } catch (error) {
          if (isRequeue(error)) throw error;
          reject(error);
        }
      });
    });
  }

  archivePending(targetId: string): number {
    return (this.queues.get(targetId)?.length ?? 0) + Number(this.draining.has(targetId));
  }

  pending(targetId: string): number {
    return this.queues.get(targetId)?.length ?? 0;
  }

  close(): void {
    this.unsubscribe();
    this.queues.clear();
  }

  private async drain(targetId: string): Promise<void> {
    if (this.draining.has(targetId)) return;
    this.draining.add(targetId);
    try {
      for (;;) {
        const queue = this.queues.get(targetId);
        if (!queue?.length) {
          this.queues.delete(targetId);
          return;
        }
        if (this.deps.isBusy(targetId)) return;
        const next = queue.shift()!;
        try {
          await next();
        } catch (error) {
          // The target became busy between the check and the send: keep the message first in line.
          if (isRequeue(error)) {
            queue.unshift(next);
            return;
          }
          this.deps.logger.warn({ err: error, agentId: targetId }, "Held send failed");
        }
      }
    } finally {
      this.draining.delete(targetId);
    }
  }
}

const perManager = new WeakMap<AgentManager, HeldSends>();

/** The daemon's one held-send queue set for this agent manager. */
export function heldSendsFor(
  agentManager: AgentManager,
  logger: Pick<Logger, "warn" | "info">,
): HeldSends {
  let held = perManager.get(agentManager);
  if (!held) {
    held = new HeldSends({
      isBusy: (agentId) => agentManager.hasInFlightRun(agentId),
      subscribe: (listener) => agentManager.subscribe(listener, { replayState: false }),
      logger,
    });
    perManager.set(agentManager, held);
  }
  return held;
}
