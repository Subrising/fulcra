import type { AnswerBody } from "../../shared/for-you/card.mjs";
export interface OutboxEntry extends AnswerBody {
  id: string;
  cardId: string;
  /** What the undo line says: "Blue cover". */
  label: string;
  undoUntil: number;
  attempted: boolean;
  sent: boolean;
  undone: boolean;
}
export interface DeviceStorage {
  get(key: string): string | null | Promise<string | null>;
  set(key: string, value: string): void | Promise<void>;
}
interface Reply {
  ok: boolean;
  message: string | null;
}
export interface Refused {
  entry: OutboxEntry;
  message: string | null;
  /** The answer itself was sent; only the undo came too late. */
  sent?: boolean;
}
export interface Outbox {
  loaded: Promise<void>;
  entries(): OutboxEntry[];
  hides(cardId: string, listReadAt?: number): boolean;
  waiting(): number;
  offline(): boolean;
  storageFailed(): boolean;
  add(entry: AnswerBody & { id: string; cardId: string; label: string }): OutboxEntry;
  undo(id: string): boolean;
  flush(): Promise<Refused[]>;
  settled(): Promise<unknown>;
}
export declare const OUTBOX_KEY: string;
export declare const CARDS_KEY: string;
export declare function createOutbox(options: {
  storage: DeviceStorage;
  scope: string;
  remote: {
    answer(entry: AnswerBody & { id: string; cardId: string; undoMs: number }): Promise<Reply>;
    undo(id: string): Promise<Reply>;
  };
  now?: () => number;
  onChange?: () => void;
}): Outbox;
