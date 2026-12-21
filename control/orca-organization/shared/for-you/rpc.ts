// For you RPCs. The app reads cards, sends an answer (or takes it back) and asks for due answers to be delivered.
import { z } from "zod";
import { defineContract } from "../rpc-contract";
import { CARD_LIMITS as L } from "./card.mjs";

const id = z.string().uuid();
const cardId = z.string().min(1).max(200);
const media = z
  .object({
    kind: z.enum(["video", "audio", "image", "link"]),
    url: z.string().max(2000),
    seconds: z.number().positive().optional(),
    label: z.string().max(200).optional(),
  })
  .strip();
export const cardView = z.object({
  id: cardId,
  project: z.string().max(200),
  kind: z.enum(["pick", "review", "decide", "do"]),
  question: z.string().max(400),
  why: z.string().max(1000).optional(),
  detail: z.string().max(20000).optional(),
  options: z
    .array(
      z.object({
        key: z.string().max(80),
        label: z.string().max(120),
        result: z.string().max(600),
        recommended: z.boolean().optional(),
        media: media.optional(),
      }),
    )
    .max(L.options),
  media: z.array(media).max(L.media).optional(),
  ifSkipped: z.string().max(400),
  later: z.literal(true).optional(),
  seconds: z.number().positive(),
  askedAt: z.string().max(40),
  owner: z.object({ name: z.string().max(200) }),
  wordsNeedChoice: z.boolean().optional(),
  wordsMax: z.number().int().positive().optional(),
  plainWordsOnly: z.boolean().optional(),
  returned: z.string().max(500).optional(),
});
const result = { ok: z.boolean(), message: z.string().max(500).nullable() };
const count = z.number().int().nonnegative();
export const forYouListRpc = defineContract({
  name: "organization.for-you.list",
  input: z.object({}).strict(),
  output: z.object({
    observedAt: z.string(),
    cards: z.array(cardView).max(300),
    /** Questions that exist and are not in this list yet. */
    more: count,
    /** Approvals that only a paired device can give. */
    needDevice: count,
    /** Answers that are saved here and have not reached their owner yet, and answers with an unclear result. */
    waiting: count,
    unclear: count,
    /** A part that could not be read, in plain words. */
    gap: z.string().max(300).nullable(),
  }),
});
export const forYouAnswerRpc = defineContract({
  name: "organization.for-you.answer",
  input: z
    .object({
      id,
      cardId,
      choice: z.string().max(80).nullable(),
      words: z.string().max(L.words).nullable(),
      marks: z
        .array(
          z
            .object({
              mediaUrl: z.string().max(2000),
              atSeconds: z.number().nonnegative().max(1_000_000),
              words: z.string().max(L.markWords),
            })
            .strict(),
        )
        .max(L.marks),
      /** What is left of the undo time. An answer that waited on the phone has none left. */
      undoMs: z.number().nonnegative().max(60_000),
      via: z.string().max(40).optional(),
    })
    .strict(),
  output: z.object({ ...result, undoUntil: z.number().optional() }),
});
export const forYouUndoRpc = defineContract({
  name: "organization.for-you.undo",
  input: z.object({ id }).strict(),
  output: z.object(result),
});
/** Waits for the end of the undo time, then delivers every due answer. It goes on when the phone locks. */
export const forYouDeliverRpc = defineContract({
  name: "organization.for-you.deliver",
  input: z.object({}).strict(),
  output: z.object({ delivered: count, waiting: count, unclear: count }),
});
export const finishedItem = z.object({
  id: z.string().max(300),
  kind: z.enum(["answer", "update", "session"]),
  title: z.string().max(400),
  project: z.string().max(200).nullable(),
  at: z.string().nullable(),
  media: media.optional(),
  agentId: z.string().max(200).optional(),
});
export type FinishedItem = z.infer<typeof finishedItem>;
export const forYouFinishedRpc = defineContract({
  name: "organization.for-you.finished",
  input: z.object({}).strict(),
  output: z.object({ items: z.array(finishedItem).max(800), gap: z.string().max(300).nullable() }),
});
/** For agents (`fulcra ask-david`). The gate runs here, so every caller gets the same reasons. */
export const forYouAskRpc = defineContract({
  name: "organization.for-you.ask",
  input: z.object({ cards: z.array(z.unknown()).min(1).max(100) }).strict(),
  output: z.object({
    ok: z.boolean(),
    refused: z.array(z.object({ card: z.string(), reasons: z.array(z.string()) })),
  }),
});
