import path from "node:path";
import { lstat, readFile } from "node:fs/promises";
import { z } from "zod";
import {
  accountsDir,
  isApiAccount,
  readAccountsAsync,
  withStoreLock,
} from "@getpaseo/server/fulcra-accounts";
import { writePrivateFileAtomic } from "../private-files.js";
import type { UsageObservedListener } from "./agent-manager.js";

type Observation = Parameters<UsageObservedListener>[1];
const savedUsage = z.object({
  v: z.literal(1),
  accounts: z.record(
    z.string().uuid(),
    z.object({
      provider: z.enum(["claude", "codex"]),
      weeklyUsedPct: z.number().finite().min(0).max(100),
      weeklyResetsAt: z.string().datetime({ offset: true }).nullable(),
    }),
  ),
});

async function prior(file: string) {
  const info = await lstat(file).catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return null;
    throw err;
  });
  if (!info) return savedUsage.parse({ v: 1, accounts: {} });
  if (!info.isFile() || info.size > 2_000_000) throw new Error("Invalid usage snapshot");
  return savedUsage.parse(JSON.parse(await readFile(file, "utf8")));
}

// Record only unscoped weekly observations from a locally bound launch.
// Never start a provider, read a credential or store the raw event.
export async function recordPoolUsage(
  root: string,
  agentId: string,
  accountId: string,
  event: Observation,
  now = Date.now(),
) {
  const provider = event.provider;
  if (
    (provider !== "claude" && provider !== "codex") ||
    provider !== event.sourceId ||
    !z.string().uuid().safeParse(accountId).success
  )
    return;
  const weekly = event.windows.filter((w) => w.id === "weekly");
  if (weekly.length !== 1) return;
  const { usedPct, resetsAt, durationSeconds } = weekly[0];
  if (
    typeof usedPct !== "number" ||
    !Number.isFinite(usedPct) ||
    usedPct < 0 ||
    usedPct > 100 ||
    durationSeconds !== 604800 ||
    !resetsAt ||
    !Number.isFinite(Date.parse(resetsAt)) ||
    Date.parse(resetsAt) <= now ||
    Date.parse(resetsAt) > now + 605100000
  )
    return;
  if (!(await lstat(root)).isDirectory() || !(await lstat(accountsDir(root))).isDirectory())
    throw new Error("Invalid pool directory");
  await withStoreLock(root, async () => {
    const pool = await readAccountsAsync(root);
    const binding = pool.assignments[agentId];
    const account = pool.accounts.find((a) => a.id === accountId && a.provider === provider);
    if (
      !account?.enabled ||
      isApiAccount(account) ||
      account.localRevoked ||
      account.revoked ||
      !binding ||
      binding.ended ||
      binding.accountId !== accountId ||
      binding.provider !== provider
    )
      return;
    const file = path.join(accountsDir(root), "usage.json");
    const snapshot = await prior(file);
    const prev = snapshot.accounts[accountId];
    const reset = Date.parse(resetsAt);
    if (prev?.weeklyResetsAt && Date.parse(prev.weeklyResetsAt) > reset) return;
    if (
      prev?.weeklyResetsAt &&
      Date.parse(prev.weeklyResetsAt) === reset &&
      prev.weeklyUsedPct >= usedPct
    )
      return;
    snapshot.accounts[accountId] = {
      provider,
      weeklyUsedPct: usedPct,
      weeklyResetsAt: new Date(reset).toISOString(),
    };
    await writePrivateFileAtomic(file, JSON.stringify(snapshot) + "\n");
  });
}
