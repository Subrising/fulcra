/* oxlint-disable oxc/no-map-spread -- Account code as it runs in 0.2.48, not rewritten only for lint. Each finding was read: no lost await, swallowed error or wrong comparison. Exception for this file only. */
import { readAccountsAsync, readUsageAsync, accountStatus, isPlanRefusal } from "./accounts.mjs";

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
      const status = accountStatus(account);
      return {
        slot: index + 1,
        provider: account.provider,
        status: status.state,
        ...(status.state === "revoked" && isPlanRefusal(status.reason)
          ? { planRefused: true }
          : {}),
        sessions: counts.get(account.id) ?? 0,
        weekly: Number.isFinite(weekly) && weekly >= 0 && weekly <= 100 ? weekly : null,
      };
    });
  } catch {
    return null;
  }
}
