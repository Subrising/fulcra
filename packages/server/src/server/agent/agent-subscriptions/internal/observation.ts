import type { AgentSnapshotPayload } from "@getpaseo/protocol/messages";
import { countedBackgroundWork } from "@getpaseo/protocol/agent-state-bucket";
import type { Logger } from "pino";
import type { AgentManager } from "../../agent-manager.js";
import type { AgentStorage } from "../../agent-storage.js";
import { type AgentProjector, resolveAgentTitle, toAgentPayload } from "../../agent-projections.js";
import { isTurnTerminalEvent } from "../../agent-sdk-types.js";
import {
  createHostObservationResolver,
  observeAgent,
  type ObservedAgent,
  streamEventFrame,
  type ToolHosts,
} from "../../host-operations/index.js";
import type { SubscriptionMessages, SubscriptionObservation } from "../index.js";
import { openSubscriptionObservation } from "./observation-stream.js";

function observeLocalAgent(snapshot: AgentSnapshotPayload): ObservedAgent {
  return observeAgent(snapshot, snapshot.waitingOn ?? 0);
}

export function createSubscriptionObservation(input: {
  agentManager: AgentManager;
  agentStorage: AgentStorage;
  agentProjector: AgentProjector;
  /** A target chosen for restart recovery reports its state only after its resume was sent. */
  waitForResume(agentId: string, signal: AbortSignal): Promise<void>;
  messages(): SubscriptionMessages;
  hosts(): ToolHosts;
  serverId: string;
  logger: Logger;
  /** Whether a plugin may answer permissions, so subscribers are told only after a grace period. */
  holdPermissionNotices?: () => boolean;
}): SubscriptionObservation {
<<<<<<< HEAD
  const { agentManager, agentStorage } = input;
  async function readAnswer(agentId: string) {
    try {
      return await agentManager.getLastAssistantMessage(agentId);
    } catch {
      input.logger.warn({ agentId }, "Could not read the worker answer");
      return "RISK The daemon could not read the worker answer.";
    }
  }
=======
  const { agentManager, agentStorage, agentProjector } = input;
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  const resolver = createHostObservationResolver({
    serverId: input.serverId,
    hosts: input.hosts,
    local: {
<<<<<<< HEAD
      async wait(agentId, signal) {
        await input.waitForResume(agentId, signal);
        signal.throwIfAborted();
        const live = agentManager.getAgent(agentId);
        if (!live) {
          const stored = await agentStorage.get(agentId);
          return {
            status: stored?.lastStatus === "error" ? "error" : "idle",
            final: stored
              ? buildStoredAgentPayload(stored, [stored.provider], (provider, own) =>
                  agentManager.effectiveOptionsFor(provider, own),
                )
              : null,
            lastMessage: await readAnswer(agentId),
            error: stored?.lastError ?? null,
          };
        }
        return {
          status: resolveLiveWaitStatus(live),
          final: toAgentPayload(live),
          lastMessage: await readAnswer(agentId),
          error: live.lastError ?? null,
        };
      },
      async observe(agentId, handler, signal, onError) {
        await input.waitForResume(agentId, signal);
        const stored = await agentStorage.get(agentId);
        let updates = Promise.resolve();
        const publish = (snapshot: AgentSnapshotPayload | null, event?: AgentStreamEvent) => {
          updates = updates
            .then(async () => handler(snapshot, event, await readAnswer(agentId)))
            .catch(onError);
        };
=======
      async observe(agentId, handler, signal) {
        await input.waitForResume(agentId, signal);
        const stored = await agentStorage.get(agentId);
        signal.throwIfAborted();
>>>>>>> refs/remotes/upstream/tags/v0.23.3
        const snapshotWithWaiting = (
          current: NonNullable<ReturnType<AgentManager["getAgent"]>>,
        ): AgentSnapshotPayload => ({
          ...toAgentPayload(current, { title: stored?.title }),
          waitingOn: agentManager.getAgentWaitingOn(agentId),
          localWaitingOn: agentManager.getAgentLocalWaitingOn(agentId),
        });
        const observeLive = (): ObservedAgent | null => {
          const live = agentManager.getAgent(agentId);
          return live && observeLocalAgent(snapshotWithWaiting(live));
        };
        const readCurrent = (): ObservedAgent | null => {
          const agent =
            observeLive() ?? (stored && observeLocalAgent(agentProjector.projectStored(stored)));
          if (!agent) return null;
          const hasQueuedWork =
            agentManager.hasInFlightRun(agentId) ||
            agentManager.hasPendingWakeup(agentId) ||
            input.messages().hasPending(agentId);
          return hasQueuedWork
            ? observeLocalAgent({ ...agent.snapshot, status: "running" })
            : agent;
        };
        const unsubscribe = agentManager.subscribe(
          (event) => {
            if (event.type === "agent_state") {
              // The event that ends a turn reports the agent as idle, with the outcome.
              if (event.agent.lifecycle === "idle" || event.agent.lifecycle === "closed") return;
              const agent = observeLocalAgent(snapshotWithWaiting(event.agent));
              handler({ kind: "state", agent });
            } else if (event.type === "background_work" || event.type === "waiting_on") {
              const agent = observeLive();
              if (agent) handler({ kind: "waits_changed", agent });
            } else if (event.type === "out_of_band_completed") {
              const agent = observeLive();
              if (agent)
                handler({ kind: "out_of_band_completed", commandId: event.commandId, agent });
            } else if (event.type === "agent_stream") {
              const frame = streamEventFrame(event.event, observeLive);
              if (frame) handler(frame);
            }
          },
          { agentId, replayState: false },
        );
        const stop = () => unsubscribe();
        signal.addEventListener("abort", stop, { once: true });
        return {
          current: readCurrent(),
          readTurnReply: (turnId) => agentManager.getLastAssistantMessage(agentId, turnId),
          release: async () => {
            signal.removeEventListener("abort", stop);
            unsubscribe();
          },
        };
      },
    },
  });

<<<<<<< HEAD
  async function readInitialLocal(
    agentId: string,
    signal: AbortSignal,
  ): Promise<SubscriptionObservationEvent | null> {
    await input.waitForResume(agentId, signal);
    signal.throwIfAborted();
    const live = agentManager.getAgent(agentId);
    const stored = await agentStorage.get(agentId);
    if (!live && !stored) {
      return {
        kind: "outcome",
        status: "idle",
        final: null,
        lastMessage: null,
        error: null,
        fromInitial: true,
      };
    }
    const waitingOn = agentManager.getAgentWaitingOn(agentId);
    const snapshot: AgentSnapshotPayload = live
      ? { ...toAgentPayload(live, { title: stored?.title }), waitingOn }
      : buildStoredAgentPayload(
          stored!,
          [stored!.provider],
          (provider, own) => agentManager.effectiveOptionsFor(provider, own),
          agentManager.getAgentBackgroundWorkSummary(agentId),
          waitingOn,
        );
    const lastMessage = await readAnswer(agentId);
    if (live && live.pendingPermissions.size > 0) {
      return { kind: "permission", snapshot, lastMessage };
    }
    if (
      (live && (live.lifecycle === "running" || live.lifecycle === "initializing")) ||
      agentManager.hasInFlightRun(agentId) ||
      waitingOn > 0 ||
      agentManager.hasPendingWakeup(agentId) ||
      input.messages().hasPending(agentId)
    ) {
      return { kind: "activity", snapshot };
    }
    const turnId = live?.lastSettledTurnId ?? stored?.lastSettledTurnId ?? undefined;
    return {
      kind: "outcome",
      status: snapshot.status === "error" ? "error" : "idle",
      final: snapshot,
      lastMessage,
      error: snapshot.lastError ?? null,
      turnId,
      fromInitial: true,
    };
  }

=======
>>>>>>> refs/remotes/upstream/tags/v0.23.3
  return {
    open: (record, signal, reportTracker) =>
      openSubscriptionObservation({
        resolver,
        record,
        signal,
        reportTracker,
        holdPermissionNotices: input.holdPermissionNotices,
      }),

    hasLocalRootWork(agentId, excludedNotificationFrom) {
      if (agentManager.hasInFlightRun(agentId)) {
        if (
          !excludedNotificationFrom ||
          !agentManager.isRunTriggeredOnlyByNotificationFrom(agentId, excludedNotificationFrom)
        ) {
          return true;
        }
      }
      if (countedBackgroundWork(agentManager.getAgentBackgroundWorkSummary(agentId)) > 0) {
        return true;
      }
      if (agentManager.hasPendingActivity(agentId)) {
        return true;
      }
      if (
        input.messages().hasPending(agentId, {
          excludeNotificationFrom: excludedNotificationFrom,
        })
      ) {
        return true;
      }
      return false;
    },

    wasTurnTriggeredOnlyByNotificationFrom(targetAgentId, turnId, subscriberAgentId) {
      if (!turnId) return false;
      return agentManager.wasTurnTriggeredOnlyByNotificationFrom(
        targetAgentId,
        turnId,
        subscriberAgentId,
      );
    },

    async getLocalTargetInfo(agentId) {
      const live = agentManager.getAgent(agentId);
      const stored = await agentStorage.get(agentId);
      if (!live && !stored) return null;
      const status = live ? live.lifecycle : (stored!.lastStatus ?? "closed");
      return {
        title: resolveAgentTitle(stored, live),
        status,
        waitingOn: agentManager.getAgentWaitingOn(agentId),
        archived: Boolean(stored?.archivedAt),
        lastSettledTurnId: live?.lastSettledTurnId ?? stored?.lastSettledTurnId ?? null,
      };
    },

    subscribeLocalActivity(listener) {
      const unsubManager = agentManager.subscribe(
        (event) => {
          if (event.type === "agent_state") {
            listener(event.agent.id);
          } else if (event.type === "background_work" || event.type === "waiting_on") {
            listener(event.agentId, "settled");
          } else if (event.type === "agent_stream" && isTurnTerminalEvent(event.event)) {
            listener(event.agentId, "settled");
          } else if (
            event.type === "agent_stream" &&
            (event.event.type === "turn_started" ||
              event.event.type === "permission_requested" ||
              event.event.type === "permission_resolved")
          ) {
            listener(event.agentId);
          }
        },
        { replayState: false, includeInternal: true },
      );
      return unsubManager;
    },
  };
}
