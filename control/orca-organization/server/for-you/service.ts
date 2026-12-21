// For you, server side: one list from three sources (cards that agents file, Command Centre decisions, held messages),
// and one delivery path. Every delivery runs inside a live management invocation, because a plain message to a
// session that the controller manages would end its delegation; without an invocation this code cannot know that.
import type { PaseoApi } from "@getpaseo/client";
import type { ContractInput, ContractOutput } from "../../shared/rpc-contract";
import type { DecisionPacket, heldMessageRpc } from "../../shared/cc/decision";
import type { CardView } from "../../shared/for-you/card.mjs";
import type {
  FinishedItem,
  forYouAnswerRpc,
  forYouDeliverRpc,
  forYouFinishedRpc,
  forYouListRpc,
} from "../../shared/for-you/rpc";
import type { createInbox } from "../inbox";
import type { ProjectDirectory } from "../../shared/projects";
import { ownerMessage } from "../../shared/for-you/card.mjs";
import { FREE_TEXT_OPTION } from "../../shared/cc/decision-rules.mjs";
import type { AnswerRoute, ForYouStore, StoredAnswer } from "./store.mjs";

type Inbox = Pick<
  ReturnType<typeof createInbox>,
  "inbox" | "decision" | "choose" | "held" | "heldRead" | "heldReply" | "heldRelease"
>;
type Call = (method: string, input?: unknown) => Promise<any>;
type Held = NonNullable<ContractOutput<typeof heldMessageRpc>["message"]>;
interface Routed {
  view: CardView;
  route: AnswerRoute;
}
// One invocation has 32 controller calls and one inbox read, so each source is bounded; the rest is counted.
export const MAX_DECISIONS = 12;
export const MAX_HELD = 8;
const MAX_BRIEFS = 12;
/** The host ends an invocation after 30 s. A wait for the undo time must leave room for the delivery. */
const MAX_WAIT_MS = 11_000;
const RETRY_GAP_MS = 5000;

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`);
const words = (e: unknown) => (e instanceof Error ? e.message : String(e));
const code = (e: unknown) => (e as { code?: unknown } | null)?.code;
/** Refusals that are known to have sent nothing (the host's own list, held-sends.ts, and the controller's). */
const SENT_NOTHING = new Set([
  "AGENT_TURN_CHANGED",
  "HELD_QUEUE_FULL",
  "PROVENANCE_REFUSED",
  "QUEUED_RECEIVER_CLOSED",
  "SEND_REQUEST_EXPIRED",
  "management_unavailable",
]);
const UNAVAILABLE =
  /Management (?:unavailable|invocation expired)|timed out|ECONN|socket|did not finish/i;

export function decisionCard(p: DecisionPacket): Routed | null {
  if (p.state !== "open" || p.askedOf !== "human" || p.action.type !== "none") return null;
  const open = !p.options.length;
  return {
    route: {
      type: "decision",
      id: p.id,
      revision: p.revision,
      destructive: p.options.filter((o) => o.destructive).map((o) => o.id),
    },
    view: {
      id: `decision-${p.id}`,
      project: "Fulcra",
      kind: "decide",
      question: p.title,
      detail: p.situation,
      ...(p.recommendation ? { why: p.recommendation.why } : {}),
      options: p.options.map((o) => ({
        key: o.id,
        label: o.title,
        result: o.destructive ? `${o.summary} This is hard to undo.` : o.summary,
        ...(p.recommendation?.optionId === o.id ? { recommended: true } : {}),
      })),
      ifSkipped: "The session that asked waits for you.",
      seconds: 30,
      askedAt: p.createdAt,
      owner: { name: "the session that asked" },
      ...(open ? {} : { wordsNeedChoice: true }),
      wordsMax: 500,
      plainWordsOnly: true,
    },
  };
}
export function heldCard(m: Held): Routed {
  return {
    route: {
      type: "held",
      channelId: m.channelId,
      messageId: m.messageId,
      seatRevision: m.pins?.seatRevision ?? null,
      holderGeneration: m.pins?.holderGeneration ?? null,
    },
    view: {
      id: `held-${m.messageId}`,
      project: clip(m.fromSeat, 40),
      kind: "decide",
      question: `A message from ${clip(m.fromSeat, 40)} waits for you`,
      detail: m.untrustedText,
      options: [
        { key: "read", label: "I read it", result: "The message is marked as read." },
        ...(m.canRelease && m.pins
          ? [
              {
                key: "release",
                label: "Let messages through",
                result: `${clip(m.toSeat, 40)} gets its messages without you from now on.`,
              },
            ]
          : []),
      ],
      ifSkipped: "The message stays here.",
      seconds: 20,
      askedAt: m.at,
      owner: { name: m.fromSeat },
      ...(m.canReply && m.pins ? {} : { wordsNeedChoice: true }),
      plainWordsOnly: true,
    },
  };
}

export function createForYou({
  store,
  inbox,
  call,
  projects,
  sessions,
  now = Date.now,
  sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
}: {
  store: ForYouStore;
  inbox: Inbox;
  call: Call;
  projects: () => Promise<Pick<ProjectDirectory, "projects">>;
  sessions: (paseo: PaseoApi) => Promise<{ id: string; title: string; at: string | null }[]>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}) {
  // The routes of the adapted cards from the last list, so an answer costs no second read of every source.
  const adapted = new Map<string, Routed>();
  const tried = new Map<string, number>();
  const running = new Set<string>();

  async function adapt() {
    const read = await inbox.inbox();
    const refs = read.items.filter((i) => i.source === "decision" && i.urgency !== "fyi");
    const held = read.items.filter((i) => i.source === "held" && !store.liveAnswer(heldId(i.key)));
    let needDevice = 0;
    const decisions = await Promise.all(
      refs
        .filter((i) => !store.liveAnswer(`decision-${i.ref?.slice("decision:".length)}`))
        .slice(0, MAX_DECISIONS)
        .map(async (i) => {
          const { decision } = await inbox.decision({ id: i.ref!.slice("decision:".length) });
          if (decision?.state === "open" && decision.action.type !== "none") needDevice++;
          return decision ? decisionCard(decision as DecisionPacket) : null;
        }),
    );
    const messages = await Promise.all(
      held.slice(0, MAX_HELD).map(async (i) => {
        const channelId = i.key.slice(5, 41),
          messageId = i.key.slice(42);
        const { message } = await inbox.held({ channelId, messageId });
        return message && !message.read ? heldCard(message as Held) : null;
      }),
    );
    const routed = [...decisions, ...messages].filter((r): r is Routed => r !== null);
    adapted.clear();
    for (const r of routed) adapted.set(r.view.id, r);
    return {
      views: routed.map((r) => r.view),
      needDevice,
      more: Math.max(0, refs.length - MAX_DECISIONS) + Math.max(0, held.length - MAX_HELD),
      gap:
        read.stale || read.partial
          ? "Some questions could not be read. More may wait for you."
          : null,
    };
  }
  const counts = () => {
    const open = store.due();
    return {
      waiting: open.length,
      unclear: store.answered().filter((a) => a.delivery?.state === "unknown").length,
    };
  };

  /** One attempt. The log has "sending" before the send, so a crash here is seen as an attempt with no result. */
  async function deliverOne(a: StoredAnswer, paseo: PaseoApi): Promise<void> {
    const retry = (reason: string, path: "queue" | "send" | "record" | null = null) =>
      store.record(a.id, "retry", { reason: clip(reason, 300), path });
    if (a.route.type !== "session") {
      const r = await record(a);
      if (r.ok) store.record(a.id, "delivered", { path: "record" });
      else if (UNAVAILABLE.test(r.message ?? "")) retry(r.message ?? "", "record");
      else
        store.record(a.id, "returned", {
          reason: clip(r.message ?? "The answer was not accepted.", 300),
          path: "record",
        });
      return;
    }
    const { sessionId } = a.route;
    const rows = await call("list");
    const row = (Array.isArray(rows) ? rows : []).find((r: { id: string }) => r.id === sessionId);
    const managed = row?.mode === "delegated";
    const path = managed ? "queue" : "send";
    // An earlier attempt has no clear result, and the other route keeps other records: a second try could be a copy.
    if (a.delivery?.state === "sending" && a.delivery.path !== path) {
      store.record(a.id, "unknown", { reason: "The owner changed hands during the send.", path });
      return;
    }
    store.record(a.id, "sending", { path });
    const text = ownerMessage(a.card, a);
    try {
      if (managed) {
        const reply = await call("operator-native-queue", {
          sessionId,
          messageId: a.id,
          text,
          expectedGeneration: row.generation,
        });
        const state = reply?.result?.nativeReceipt?.state ?? reply?.state;
        if (["delivered", "queued", "dispatching"].includes(state))
          store.record(a.id, "delivered", { path });
        else store.record(a.id, "unknown", { reason: `The queue answered: ${state}`, path });
        return;
      }
      // "steer" joins a turn that runs; the default would stop the owner's work to deliver one answer.
      await paseo.agents.ref(sessionId).send(text, {
        messageId: a.id,
        activeTurnBehavior: "steer",
        ...(sessionId.includes("@") ? { issuedAt: Date.parse(a.at) } : {}),
      });
      store.record(a.id, "delivered", { path });
    } catch (e) {
      const why = words(e);
      if (why.includes("agent_request_outcome_unknown"))
        store.record(a.id, "unknown", { reason: "The host cannot tell if it arrived.", path });
      else if (SENT_NOTHING.has(String(code(e))) || /Agent not found|Control changed/i.test(why))
        retry(why, path);
      // Any other failure stays "sending": the next try uses the same id on the same route, and the host drops a copy.
    }
  }
  async function record(a: StoredAnswer): Promise<{ ok: boolean; message: string | null }> {
    const note = a.words ?? "";
    if (a.route.type === "decision")
      return inbox.choose({
        messageId: a.id,
        id: a.route.id,
        expectedRevision: a.route.revision,
        optionId: a.choice ?? FREE_TEXT_OPTION,
        note,
        confirmDestructive: a.choice !== null && a.route.destructive.includes(a.choice),
        ...(a.via ? { via: a.via as "app-web" } : {}),
      });
    if (a.route.type !== "held") return { ok: false, message: "This answer has no owner." };
    const { channelId, messageId, seatRevision, holderGeneration } = a.route;
    if (note && seatRevision !== null && holderGeneration !== null) {
      const replied = await inbox.heldReply({
        channelId,
        inReplyTo: messageId,
        messageId: a.id,
        text: note,
        expectedSeatRevision: seatRevision,
        expectedHolderGeneration: holderGeneration,
      });
      if (!replied.ok) return replied;
    }
    if (a.choice === "release" && seatRevision !== null) {
      const released = await inbox.heldRelease({
        channelId,
        messageId,
        expectedSeatRevision: seatRevision,
      });
      if (!released.ok) return released;
    }
    return inbox.heldRead({ channelId, messageId });
  }
  async function flush(paseo: PaseoApi) {
    let delivered = 0;
    for (const a of store.due()) {
      if (running.has(a.id) || now() - (tried.get(a.id) ?? -Infinity) < RETRY_GAP_MS) continue;
      running.add(a.id);
      tried.set(a.id, now());
      try {
        await deliverOne(a, paseo);
        if (store.get(a.id)?.delivery?.state === "delivered") delivered++;
      } catch {
        /* the log keeps the answer; the next call tries it again */
      } finally {
        running.delete(a.id);
      }
    }
    return delivered;
  }

  return {
    async list(): Promise<ContractOutput<typeof forYouListRpc>> {
      const filed = store.cards().map(({ owner, source: _source, ...card }) => ({
        ...card,
        owner: { name: owner.name },
      }));
      const other = await adapt().catch(() => ({
        views: [] as CardView[],
        needDevice: 0,
        more: 0,
        gap: "Some questions could not be read. More may wait for you.",
      }));
      const returned = new Map(
        store
          .answered()
          .filter((a) => a.delivery?.state === "returned")
          .map((a) => [a.cardId, a.delivery?.reason]),
      );
      return {
        observedAt: new Date(now()).toISOString(),
        cards: [...filed, ...other.views].map((card) => {
          const reason = returned.get(card.id);
          return reason ? { ...card, returned: reason } : card;
        }),
        more: other.more,
        needDevice: other.needDevice,
        ...counts(),
        gap: other.gap,
      };
    },
    async answer(input: ContractInput<typeof forYouAnswerRpc>) {
      let card: CardView | null = null,
        route: AnswerRoute | null = null;
      const filed = store.card(input.cardId);
      if (filed) {
        card = filed;
        route = { type: "session", sessionId: filed.owner.sessionId };
      } else if (!store.get(input.id)) {
        // After a restart the list was not read yet.
        if (!adapted.has(input.cardId)) await adapt();
        const found = adapted.get(input.cardId);
        card = found?.view ?? null;
        route = found?.route ?? null;
      }
      return store.answer({
        id: input.id,
        card,
        route: route ?? { type: "session", sessionId: "" },
        choice: input.choice,
        words: input.words,
        marks: input.marks,
        undoMs: input.undoMs,
        via: input.via ?? null,
      });
    },
    undo: (id: string) => store.undo(id),
    async deliver(paseo: PaseoApi): Promise<ContractOutput<typeof forYouDeliverRpc>> {
      const until = now() + MAX_WAIT_MS;
      let delivered = await flush(paseo);
      for (;;) {
        const next = store.nextDue();
        if (next === null || next > until) break;
        await sleep(Math.max(0, next - now()) + 20);
        delivered += await flush(paseo);
        if (now() >= until) break;
      }
      return { delivered, ...counts() };
    },
    ask: (cards: unknown[]) => store.ask(cards),
    async finished(paseo: PaseoApi): Promise<ContractOutput<typeof forYouFinishedRpc>> {
      const [updates, chats] = await Promise.allSettled([shipped(), sessions(paseo)]);
      const items: FinishedItem[] = store
        .answered()
        .slice(0, 200)
        .flatMap((a) => {
          const chosen = a.card.options.find((o) => o.key === a.choice)?.media ?? a.card.media[0];
          return chosen
            ? [
                {
                  id: a.id,
                  kind: "answer" as const,
                  title: a.card.question,
                  project: a.card.project,
                  at: a.at,
                  media: chosen,
                },
              ]
            : [];
        });
      if (updates.status === "fulfilled") items.push(...updates.value);
      if (chats.status === "fulfilled")
        items.push(
          ...chats.value.slice(0, 400).map((s) => ({
            id: `session-${s.id}`,
            kind: "session" as const,
            title: clip(s.title, 300),
            project: null,
            at: s.at,
            agentId: s.id,
          })),
        );
      const failed = [updates, chats].some((r) => r.status === "rejected");
      return { items, gap: failed ? "Some results could not be read." : null };
    },
  };
  async function shipped(): Promise<FinishedItem[]> {
    const directory = await projects();
    const read = await Promise.all(
      directory.projects.slice(0, MAX_BRIEFS).map(async (p) => {
        const { brief } = await call("briefs-read", { projectId: p.id });
        return (Array.isArray(brief?.shipped) ? brief.shipped : []).map(
          (s: { text: string }, i: number) => ({
            id: `update-${p.id}-${i}`,
            kind: "update" as const,
            title: clip(String(s.text), 300),
            project: clip(p.name, 160),
            at: brief.writtenAt ?? null,
          }),
        );
      }),
    );
    return read.flat();
  }
}
const heldId = (key: string) => `held-${key.slice(42)}`;
