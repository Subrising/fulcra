import { z } from "zod";
export const ResultSchema = z.object({
  state: z.enum(["DONE", "BLOCKED", "DECISION"]),
  line: z.string(),
});
export type WorkerResult = z.infer<typeof ResultSchema>;
export function parseWorkerResult(text: string | null | undefined): WorkerResult | null {
  const line = text?.trim().split(/\r?\n/).at(-1)?.trim();
  const match = line?.match(
    /^(?:\*\*|__|`)?(DONE|BLOCKED|DECISION)(?:\*\*|__|`)?(?:(?:\s*[:.\-–—]\s*|\s+)(.*))?$/,
  );
  if (!match || (match[1] !== "DONE" && !match[2])) return null;
  return ResultSchema.parse({
    state: match[1],
    line: `${match[1]}${match[2] ? ` ${match[2]}` : ""}`,
  });
}
