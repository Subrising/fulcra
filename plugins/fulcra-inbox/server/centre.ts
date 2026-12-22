import { readAccountsAsync, readUsageAsync, accountStatus } from "@getpaseo/server/fulcra-accounts";

export async function poolSummary(root: () => string) {
  try {
    const directory = root();
    const pool = await readAccountsAsync(directory);
    const usage = await readUsageAsync(directory);
    const counts = new Map<string, number>();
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

const roles = new Set(["lead", "owner", "planning", "orchestration", "prime"]);
export function sessionSummary(agent: {
  id: string;
  title?: string | null;
  status: string;
  labels?: Readonly<Record<string, string>> | null;
}) {
  const labels = agent.labels ?? {};
  const main = labels["fulcra.seat"] === "main-assistant";
  const lead = main || roles.has(labels["fulcra.role"]?.trim() ?? "");
  const fallback = lead ? "Lead" : "Untitled chat";
  return {
    id: agent.id,
    title: agent.title?.trim() || (main ? "Main assistant" : fallback),
    status: agent.status,
    main,
    lead,
    reportsTo: labels["fulcra.reports-to"]?.split("@")[0] || null,
  };
}
