import type { AnswerBody, Card, CardView } from "../../shared/for-you/card.mjs";
export type AnswerRoute =
  | { type: "session"; sessionId: string }
  | { type: "decision"; id: string; revision: number; destructive: string[] }
  | {
      type: "held";
      channelId: string;
      messageId: string;
      seatRevision: number | null;
      holderGeneration: number | null;
    };
export type DeliveryState = "sending" | "retry" | "delivered" | "unknown" | "returned";
export interface StoredAnswer extends AnswerBody {
  id: string;
  cardId: string;
  at: string;
  undoUntil: number;
  via: string | null;
  route: AnswerRoute;
  card: Pick<Card, "id" | "project" | "kind" | "question" | "options"> & {
    media: NonNullable<Card["media"]>;
  };
  undone: boolean;
  delivery: {
    state: DeliveryState;
    at: string;
    reason: string | null;
    path: "queue" | "send" | "record" | null;
  } | null;
}
export interface ForYouStore {
  cards(): Card[];
  card(id: string): Card | null;
  ask(cards: unknown[]): { ok: boolean; refused: { card: string; reasons: string[] }[] };
  answer(
    input: AnswerBody & {
      id: string;
      card: (Omit<CardView, "owner"> & { owner?: unknown }) | null;
      route: AnswerRoute;
      undoMs?: number;
      via?: string | null;
    },
  ): { ok: boolean; message: string | null; undoUntil?: number };
  undo(id: string): { ok: boolean; message: string | null };
  due(): StoredAnswer[];
  nextDue(): number | null;
  record(
    id: string,
    state: DeliveryState,
    detail?: { reason?: string | null; path?: "queue" | "send" | "record" | null },
  ): void;
  get(id: string): StoredAnswer | null;
  answered(): StoredAnswer[];
  liveAnswer(cardId: string): StoredAnswer | null;
}
export declare const MAX_CARDS: number;
export declare function createForYouStore(options: {
  root: string | (() => string);
  now?: () => number;
}): ForYouStore;
