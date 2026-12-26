import { expect, it } from "vitest";
import { mkdir, writeFile, readFile, lstat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readUsageAsync, readAccountsAsync, choose } from "@getpaseo/server/fulcra-accounts";
import { createTempDir } from "../../test-utils/temp-dir.js";
import { recordPoolUsage } from "./pool-usage.js";
import { readCodexRateLimitUsage } from "./providers/codex/rate-limit-usage.js";
import { readClaudeRateLimitUsage } from "./providers/claude/rate-limit-usage.js";

const now = Date.now();
const resetsAt = Math.floor(now / 1000) + 3600;
const codex = (usedPercent = 91) => ({
  type: "usage_observed" as const,
  provider: "codex" as const,
  sourceId: "codex",
  windows: readCodexRateLimitUsage({
    secondary: { usedPercent, windowDurationMins: 10080, resetsAt },
  })!.windows,
  planLabel: "omit-me",
});
const claude = {
  type: "usage_observed" as const,
  provider: "claude" as const,
  sourceId: "claude",
  windows: readClaudeRateLimitUsage({ rateLimitType: "seven_day", utilization: 0.4, resetsAt })!,
};
async function fixture() {
  const root = await createTempDir("pool-use-");
  const dir = path.join(root, "accounts");
  await mkdir(dir);
  const [a, b, c, d] = Array.from({ length: 4 }, () => randomUUID());
  const accounts = [a, b, c, d].map((id, i) => ({
    id,
    provider: i < 2 ? "codex" : "claude",
    enabled: true,
    priority: i,
    auth: "ok",
    credentialKind: i < 3 ? "subscription" : "api-key",
  }));
  const assignments = Object.fromEntries(
    accounts.map(({ id, provider }) => [id, { provider, accountId: id, ended: false }]),
  );
  await writeFile(path.join(dir, "accounts.json"), JSON.stringify({ v: 1, accounts, assignments }));
  return { a, b, c, d, root, file: path.join(dir, "usage.json") };
}
it("keeps both providers, uses the launch cap and expires the observation", async () => {
  const { root, a, b, c, file } = await fixture();
  await Promise.all([
    recordPoolUsage(root, a, a, codex(), now),
    recordPoolUsage(root, c, c, claude, now),
  ]);
  const usage = await readUsageAsync(root, now);
  expect(usage[a] === 91 && usage[c] === 40).toBe(true);
  expect(choose(await readAccountsAsync(root), "codex", now, [], usage)?.id === b).toBe(true);
  expect(Object.keys(await readUsageAsync(root, resetsAt * 1000))).toHaveLength(0);
  expect((await readFile(file, "utf8")).includes("omit-me")).toBe(false);
});
it("ignores a switched session, an API account and an unrelated source", async () => {
  const { root, a, b, d, file } = await fixture();
  await recordPoolUsage(root, a, b, codex());
  await recordPoolUsage(root, d, d, claude);
  await recordPoolUsage(root, a, a, { ...codex(), sourceId: "other" });
  await recordPoolUsage(root, a, a, claude);
  await expect(lstat(file)).rejects.toMatchObject({ code: "ENOENT" });
});
it("does not let late or malformed readings reset the launch cap", async () => {
  const { root, a } = await fixture();
  await recordPoolUsage(root, a, a, codex());
  await recordPoolUsage(root, a, a, codex(2));
  const w = codex().windows[0];
  for (const patch of [
    { usedPct: NaN },
    { usedPct: 101 },
    { id: "extra:weekly" },
    { resetsAt: "invalid" },
    { resetsAt: new Date(0).toISOString() },
    { durationSeconds: 3600 },
  ]) {
    await recordPoolUsage(root, a, a, { ...codex(), windows: [{ ...w, usedPct: 97, ...patch }] });
  }
  expect((await readUsageAsync(root))[a] === 91).toBe(true);
});
it("preserves a malformed snapshot for recovery", async () => {
  const { root, a, file } = await fixture();
  await writeFile(file, "{");
  await expect(recordPoolUsage(root, a, a, codex())).rejects.toThrow();
  expect((await readFile(file, "utf8")) === "{").toBe(true);
});
