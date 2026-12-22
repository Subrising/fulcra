import { readAccountsAsync, readUsageAsync, accountStatus } from "./accounts.mjs";

export async function poolSummary(root) {
  try {
    const directory = root();
    const pool = await readAccountsAsync(directory);
    const usage = await readUsageAsync(directory);
    const counts = new Map();
    for (const binding of Object.values(pool.assignments)) {
      if (!binding.ended) counts.set(binding.accountId, (counts.get(binding.accountId) ?? 0) + 1);
    }
    return pool.accounts.map((account, index) => {
      const weekly = usage[account.id];
      if (account.provider !== "claude" && account.provider !== "codex")
        throw new Error("Invalid provider");
      return {
        slot: index + 1,
        provider: account.provider,
        status: accountStatus(account).state,
        sessions: counts.get(account.id) ?? 0,
        weekly: Number.isFinite(weekly) && weekly >= 0 && weekly <= 100 ? weekly : null,
      };
    });
  } catch {
    return null;
  }
}
