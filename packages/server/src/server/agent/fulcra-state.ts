import { z } from "zod";
export const SessionCostSchema = z.object({
  warning: z.string().optional(),
  totalUsd: z.number().finite().nonnegative(),
  lastTurnUsd: z.number().finite().nonnegative(),
  accounts: z.array(
    z.object({ accountId: z.string().nullable(), totalUsd: z.number().finite().nonnegative() }),
  ),
  recordedTurns: z.number().int().nonnegative(),
});
export const SessionCostRecordsSchema = z.object({
  revision: z.number().int().nonnegative().optional(),
  billingWarning: z.string().optional(),
  cursors: z.record(z.string(), z.number().finite().nonnegative()),
  turns: z.record(
    z.string(),
    z.object({
      accountId: z.string().nullable(),
      amountUsd: z.number().finite().nonnegative(),
      at: z.string(),
      count: z.number().int().positive().optional(),
    }),
  ),
});
export const FinishNoticeSchema = z
  .object({
    parentId: z.string().uuid(),
    owner: z.enum(["native", "report-up"]),
    status: z.enum(["armed", "pending", "sending", "unknown", "delivered", "cancelled"]),
    retryAfterRefusal: z.boolean().optional(),
    deliveredBy: z.enum(["native", "report-up"]).optional(),
    messageId: z.string().min(1),
    turnId: z.string().min(1).optional(),
    reason: z.enum(["finished", "errored", "closed", "stopped"]).optional(),
    armedAt: z.number().int().nonnegative().optional(),
    endedAt: z.number().int().nonnegative().optional(),
    sessionCost: SessionCostSchema.optional(),
  })
  .strict();
export type FinishNotice = z.infer<typeof FinishNoticeSchema>;

export const StoredInterruptedTurnSchema = z.object({
  previousStatus: z.enum(["running", "initializing"]),
  detectedAt: z.string(),
  bootId: z.string().nullable(),
  lastUserMessageAt: z.string().nullable(),
});
export type StoredInterruptedTurn = z.infer<typeof StoredInterruptedTurnSchema>;

export const FulcraFields = {
  restartDelivery: z
    .object({
      id: z.string().uuid(),
      status: z.enum(["unknown", "delivered"]),
      startedAt: z.string(),
      lastUserMessageAt: z.string().nullable(),
      interruptedTurn: StoredInterruptedTurnSchema.nullable(),
    })
    .optional(),
  costRecords: SessionCostRecordsSchema.optional(),
  finishNotice: FinishNoticeSchema.optional(),
  previousFinishNotices: z.array(FinishNoticeSchema).optional(),
  finishNoticeResults: z.record(z.string(), z.string().nullable()).optional(),
  interruptedTurn: StoredInterruptedTurnSchema.nullable().optional(),
};

export function storedCostLabel(
  record: { costRecords?: z.infer<typeof SessionCostRecordsSchema> } | null,
) {
  const turns = Object.values(record?.costRecords?.turns ?? {});
  if (!turns.length) return undefined;
  const total = turns.reduce((sum, turn) => sum + turn.amountUsd, 0);
  return Number.isFinite(total) ? "$" + total.toFixed(4) : undefined;
}
