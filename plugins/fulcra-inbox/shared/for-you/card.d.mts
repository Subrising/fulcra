export type CardKind = "pick" | "review" | "decide" | "do";
export interface CardMedia {
  kind: "video" | "audio" | "image" | "link";
  url: string;
  seconds?: number;
  label?: string;
}
export interface CardOption {
  key: string;
  label: string;
  result: string;
  recommended?: boolean;
  media?: CardMedia;
}
export interface Card {
  id: string;
  project: string;
  kind: CardKind;
  question: string;
  why?: string;
  options: CardOption[];
  media?: CardMedia[];
  ifSkipped: string;
  /** It can wait. It shows only after the important ones, and only when the person asks for it. */
  later?: true;
  seconds: number;
  askedAt: string;
  owner: { sessionId: string; name: string };
  source: { ledger?: string; board?: string; evidence: string };
}
/** What the screen reads: the card without its agent-only fields, plus what an adapted question needs. */
export interface CardView extends Omit<Card, "owner" | "source"> {
  owner: { name: string };
  /** A longer text to read first (a held message, a decision's situation). */
  detail?: string;
  /** Words are a note on a choice here, not an answer alone. */
  wordsNeedChoice?: boolean;
  wordsMax?: number;
  /** The place that stores these words refuses file paths, host names and email addresses. */
  plainWordsOnly?: boolean;
  /** Why an earlier answer came back. */
  returned?: string;
}
export interface Mark {
  mediaUrl: string;
  atSeconds: number;
  words: string;
}
export interface AnswerBody {
  choice: string | null;
  words: string | null;
  marks: Mark[];
}
export declare const CARD_KINDS: readonly CardKind[];
export declare const CARD_LIMITS: Readonly<
  Record<
    | "question"
    | "why"
    | "label"
    | "result"
    | "ifSkipped"
    | "project"
    | "mediaLabel"
    | "options"
    | "media"
    | "seconds"
    | "words"
    | "marks"
    | "markWords",
    number
  >
>;
export declare const NEITHER: "neither";
export declare const UNDO_MS: number;
export declare function checkCard(card: unknown): string[];
export declare function clockTime(seconds: number): string;
export declare function needsYou(cards: readonly { seconds: number; later?: true }[]): string;
export declare function smallOnes(cards: readonly { seconds: number }[]): string;
export declare function asksForWords(option: Pick<CardOption, "result">): boolean;
export declare function choiceLabel(
  card: Pick<CardView, "options">,
  choice: string | null | undefined,
): string | null;
export declare function answerProblem(
  card: Pick<CardView, "kind" | "options" | "wordsNeedChoice" | "wordsMax" | "plainWordsOnly">,
  answer: AnswerBody,
): string | null;
export declare function ownerMessage(
  card: Pick<CardView, "id" | "question" | "options" | "media">,
  answer: AnswerBody,
): string;
