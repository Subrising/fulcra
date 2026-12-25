import path from "node:path";
import type { Logger } from "pino";
import {
  accountStatus,
  isRefusedAccountLine,
  markAccountRevoked,
  readAccountsAsync,
} from "@getpaseo/server/fulcra-accounts";
import type { AgentManager } from "./agent-manager.js";

type Manager = Pick<
  AgentManager,
  | "subscribe"
  | "getAgent"
  | "getLastAssistantMessage"
  | "matchesDispatchAccount"
  | "hasInFlightRun"
  | "reloadAgentSession"
>;

/**
 * FU-112 and FU-898: a turn that ends with a revoked token or a refused plan takes its account out of the pool.
 * When another account is ready, the idle session is opened again, so that its next turn uses that account.
 * The stopped turn is not sent again.
 */
export function startAccountRefusal(input: {
  agentManager: Manager;
  home: string;
  logger: Pick<Logger, "warn">;
}): () => void {
  const { agentManager: manager, logger } = input;
  const root = path.join(input.home, "command-centre");
  const toMove = new Set<string>();

  async function move(agentId: string) {
    const agent = manager.getAgent(agentId);
    if (!agent || manager.hasInFlightRun(agentId) || agent.pendingPermissions.size) return;
    if (!toMove.delete(agentId)) return;
    await manager.reloadAgentSession(agentId);
  }

  async function refused(agentId: string, line: string) {
    const pool = await readAccountsAsync(root);
    const binding = pool.assignments[agentId];
    // Only the account that the running session was opened with: a stored assignment can be newer.
    if (binding?.provider !== "claude" || binding.ended) return;
    if (!manager.matchesDispatchAccount(agentId, binding.accountId)) return;
    await markAccountRevoked(root, binding.accountId, { note: line });
    const spare = (await readAccountsAsync(root)).accounts.some(
      (account) => account.provider === "claude" && accountStatus(account).state === "ok",
    );
    if (!spare) return;
    toMove.add(agentId);
    await move(agentId);
  }

  const failed = () => logger.warn("fulcra_account_refusal_failed");
  return manager.subscribe(
    (event) => {
      if (event.type === "agent_state") {
        if (toMove.has(event.agent.id)) void move(event.agent.id).catch(failed);
        return;
      }
      if (event.type !== "agent_stream") return;
      const { agentId, event: turn } = event;
      if (turn.type === "turn_failed") {
        const line = turn.error.trim();
        if (isRefusedAccountLine(line)) void refused(agentId, line).catch(failed);
      } else if (turn.type === "turn_completed" && turn.turnId) {
        void manager
          .getLastAssistantMessage(agentId, turn.turnId)
          .then((text) => (isRefusedAccountLine(text) ? refused(agentId, text!.trim()) : undefined))
          .catch(failed);
      }
    },
    { replayState: false },
  );
}
