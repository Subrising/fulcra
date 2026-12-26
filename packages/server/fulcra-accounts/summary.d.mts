import type { AccountStatus, Account } from "./accounts.mjs";

export function poolSummary(root: () => string): Promise<Array<{
  slot: number;
  provider: Account["provider"];
  status: AccountStatus["state"];
  sessions: number;
  weekly: number | null;
}> | null>;
