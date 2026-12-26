import path from "node:path";
import type { Logger } from "pino";
import type { AgentManager } from "../agent/agent-manager.js";
import type { AgentStorage } from "../agent/agent-storage.js";
import type { AgentMessageDelivery } from "../agent/agent-messages/delivery.js";
import type { BoundCreateAgentCommand } from "../agent/create-agent/create.js";
import { isArchiveLead } from "../agent/archive-policy.js";
import { defaultLedgerDir, readOpenLedgerRows } from "../ledger-items.js";
import { readPersistedConfig } from "../persisted-config.js";
import { IdleTurnRecovery } from "../idle-turn-recovery.js";
import { LedgerRoutingService } from "./service.js";
import { LedgerDirectoryWatch } from "./watch.js";

interface Dependencies {
  daemonHome: string;
  hostId: string;
  agentManager: AgentManager;
  agentStorage: AgentStorage;
  messages: AgentMessageDelivery;
  logger: Logger;
  createAgent: BoundCreateAgentCommand;
  ensureWorkspace: (cwd: string) => Promise<string>;
}

export function startLedgerDispatch(deps: Dependencies) {
  // The shared ledger uses POSIX file locks. Never launch a worker without this lock.
  if (process.platform === "win32" || process.env.FULCRA_LEDGER_DISPATCH !== "1") return;
  const { daemonHome, agentManager: manager, logger } = deps;
  const settings = () => readPersistedConfig(daemonHome).fulcra;
  const enabled = () => settings()?.ledgerDispatchEnabled === true;
  if (!enabled()) return;
  const ledgerDir = defaultLedgerDir();
  const recovery = new IdleTurnRecovery(manager, logger);
  const failed = () => logger.warn("Ledger dispatch needs attention");
  const notify = async (id: string, text: string, messageId: string) => {
    if (!enabled()) return;
    const receipt = await deps.messages.enqueue({
      recipientId: id,
      text,
      messageId,
      unarchive: false,
      holdForIdle: true,
      source: { kind: "agent-notification", agentId: id, title: "Ledger", event: "finished" },
    });
    void receipt.dispatched.catch(failed);
  };
  const service = new LedgerRoutingService({
    ...deps,
    ledgerDir,
    enabled,
    notify,
    statePath: path.join(daemonHome, "ledger-routing.json"),
    config: () => settings()?.projectDispatch ?? {},
    prepareLedger: () => watcher.refresh(),
    observesProject: (project) => watcher.covers(project),
  });
  const changed = () => {
    void service.changed().catch(failed);
  };
  const watcher = new LedgerDirectoryWatch(ledgerDir, changed, failed);
  void watcher.ready.then(changed).catch(failed);
  const off = manager.subscribe(
    (event) => {
      if (event.type !== "agent_stream") return;
      const agent = manager.getAgent(event.agentId);
      if (!agent || agent.internal || agent.owner) return;
      const turn = event.event;
      if (turn.type === "turn_started") {
        service.begin(agent);
        return;
      }
      if (turn.type !== "turn_completed" && turn.type !== "turn_failed") return;
      const eventId = turn.turnId ?? agent.lastSettledTurnId;
      if (!eventId) return;
      void (async () => {
        if (service.tracks(agent)) {
          const text = await manager.getLastAssistantMessage(agent.id, eventId);
          await service.observeEnd({
            worker: agent,
            eventId,
            text,
            failed: turn.type !== "turn_completed",
            fromNotice: false,
          });
        } else if (
          isArchiveLead(agent) &&
          agent.lifecycle === "idle" &&
          service.enabledForLead(agent.id)
        ) {
          const config = settings();
          if (config?.idleLeadNudge !== true || agent.labels["fulcra.hold"]) return;
          const open = (await readOpenLedgerRows(ledgerDir, true)).filter(
            (r) =>
              r.owner.includes(agent.id) &&
              !isNudgeOwnerSkipped(r.owner, config.idleLeadNudgeSkipOwners) &&
              config.projectDispatch?.[r.project]?.leadId === agent.id,
          );
          if (
            !open.length ||
            !(await recovery.allowLeadNudge(
              agent.id,
              Date.now(),
              (config.idleLeadNudgeMinIntervalMinutes ?? 60) * 60000,
            ))
          )
            return;
          const current = manager.getAgent(agent.id);
          if (
            current?.lastSettledTurnId !== eventId ||
            current.lifecycle !== "idle" ||
            current.labels["fulcra.hold"] ||
            manager.capturePreClosureActiveState(agent.id).wasActive
          )
            return;
          await notify(
            agent.id,
            "Open ledger items include " +
              open
                .slice(0, 8)
                .map((r) => r.id)
                .join(", "),
            "ledger-idle:" + eventId,
          );
        }
      })().catch(failed);
    },
    { replayState: false },
  );
  return async () => {
    off();
    watcher.close();
    await service.stop();
  };
}

/** `idleLeadNudgeSkipOwners`, as in 0.2.48: the whole owner field, without regard to case. */
export function isNudgeOwnerSkipped(owner: string, skipOwners: readonly string[] = []): boolean {
  const normalized = owner.trim().toLowerCase();
  return skipOwners.some((entry) => entry.trim().toLowerCase() === normalized);
}
