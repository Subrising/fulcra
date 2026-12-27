import { FOR_YOU_ENABLED } from "./shared/for-you/enabled.js";
import path from "node:path";
import { centreRpc } from "./shared/centre.js";
import { poolSummary, sessionSummary } from "./server/centre.js";
import type { PluginServerContext } from "@getpaseo/plugin/server";
import { createForYouStore, type ForYouStore } from "./server/for-you/store.mjs";
import { ownerMessage } from "./shared/for-you/card.mjs";
import {
  forYouAnswerRpc,
  forYouAskRpc,
  forYouListRpc,
  forYouDeliverRpc,
  forYouFinishedRpc,
  forYouUndoRpc,
} from "./shared/for-you/rpc.js";

function stateRoot() {
  const home = process.env.PASEO_HOME;
  const root = process.env.ORCA_HOME ?? (home && path.join(home, "command-centre"));
  if (!root || !path.isAbsolute(root) || path.resolve(root) !== root)
    throw new Error("Missing Fulcra home");
  return root;
}

export function registerInbox(
  server: PluginServerContext,
  store: ForYouStore,
  enabled = FOR_YOU_ENABLED,
) {
  server.handle(centreRpc, async (_, { paseo }) => {
    const { entries } = await paseo.agents.list();
    return {
      accounts: await poolSummary(stateRoot),
      sessions: entries.flatMap(({ agent }) =>
        agent && !agent.background && !agent.archivedAt ? [sessionSummary(agent)] : [],
      ),
    };
  });
  if (!enabled) return;
  const running = new Set<string>();
  const counts = () => ({
    waiting: store.due().length,
    unclear: store.answered().filter((a) => a.delivery?.state === "unknown").length,
  });
  server.handle(forYouAskRpc, ({ cards }) => store.ask(cards));
  server.handle(forYouListRpc, () => ({
    observedAt: new Date().toISOString(),
    cards: store
      .cards()
      .map(({ owner, source: _source, ...card }) =>
        Object.assign(card, { owner: { name: owner.name } }),
      ),
    more: 0,
    needDevice: 0,
    ...counts(),
    gap: null,
  }));
  server.handle(forYouAnswerRpc, ({ cardId, ...answer }) => {
    const card = store.card(cardId);
    const prior = store.get(answer.id);
    if (prior && prior.cardId !== cardId)
      return { ok: false, message: "Answer belongs to another question." };
    if (!card && !prior) return { ok: false, message: "This question is no longer open." };
    return store.answer({
      ...answer,
      card,
      route: prior?.route ?? { type: "session", sessionId: card!.owner.sessionId },
    });
  });
  server.handle(forYouUndoRpc, ({ id }) => store.undo(id));
  server.handle(forYouDeliverRpc, async (_, { paseo }) => {
    let delivered = 0;
    const deadline = Date.now() + 11000;
    do {
      for (const answer of store.due()) {
        if (running.has(answer.id)) continue;
        if (answer.route.type !== "session" || answer.delivery?.state === "sending") {
          store.record(answer.id, "unknown", {
            reason: "Check the previous delivery before sending again.",
          });
          continue;
        }
        running.add(answer.id);
        try {
          store.record(answer.id, "sending", { path: "send" });
          await paseo.agents.ref(answer.route.sessionId).send(ownerMessage(answer.card, answer), {
            messageId: answer.id,
            activeTurnBehavior: "steer",
          });
          store.record(answer.id, "delivered", { path: "send" });
          delivered++;
        } catch {
          store.record(answer.id, "unknown", {
            reason: "The host could not confirm delivery.",
            path: "send",
          });
        } finally {
          running.delete(answer.id);
        }
      }
      const next = store.nextDue();
      if (next === null || next > deadline) break;
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, next - Date.now()) + 20));
    } while (Date.now() < deadline);
    return { delivered, ...counts() };
  });
  server.handle(forYouFinishedRpc, async (_, { paseo }) => {
    const items = store
      .answered()
      .slice(0, 200)
      .map((a) => ({
        id: a.id,
        kind: "answer" as const,
        title: a.card.question,
        project: a.card.project,
        at: a.at,
        media: a.card.options.find((option) => option.key === a.choice)?.media ?? a.card.media[0],
      }));
    try {
      const { entries } = await paseo.agents.list();
      const sessions = entries
        .flatMap(({ agent }) =>
          agent?.title && agent.status === "idle"
            ? [
                {
                  id: "session-" + agent.id,
                  kind: "session" as const,
                  title: agent.title.slice(0, 300),
                  project: null,
                  at: String(agent.updatedAt),
                  agentId: agent.id,
                },
              ]
            : [],
        )
        .slice(0, 400);
      return { items: [...items, ...sessions], gap: null };
    } catch {
      return { items, gap: "Could not read finished chats." };
    }
  });
}

export default function contribute(server: PluginServerContext) {
  registerInbox(server, createForYouStore({ root: stateRoot }));
  return () => {};
}
