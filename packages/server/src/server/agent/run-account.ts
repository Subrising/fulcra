import path from "node:path";
import {
  accountStatus,
  publicAccountText,
  readAccountsAsync,
} from "@getpaseo/server/fulcra-accounts";

// FULCRA(accounts): `fulcra run --account`, as in 0.2.48. The launch pins the session to the named
// account and never takes another one; this check gives the plain reason before anything is created.

export interface RunAccountCheck {
  name: string | null;
  error: { code: string; message: string } | null;
}

const refuse = (code: string, message: string): RunAccountCheck => ({
  name: null,
  error: { code, message },
});

export async function checkRunAccount(
  paseoHome: string,
  input: { provider: string; account: string },
): Promise<RunAccountCheck> {
  const asked = input.account.trim();
  const wanted = asked.toLowerCase();
  if (!wanted) return refuse("INVALID_ACCOUNT", "--account needs an account name");
  const state = await readAccountsAsync(path.join(paseoHome, "command-centre"));
  const found = state.accounts.find(
    (a) =>
      a.provider === input.provider &&
      (a.name.toLowerCase() === wanted || a.id.toLowerCase() === wanted),
  );
  if (!found) {
    return refuse("ACCOUNT_NOT_FOUND", `No ${input.provider} account is named "${asked}"`);
  }
  const status: { state: string; until?: string; reason?: string } = accountStatus(found);
  if (status.state === "ok") return { name: found.name, error: null };
  const until = status.until ? ` until ${status.until}` : "";
  const reason = status.reason ? `: ${publicAccountText(status.reason, "Not usable")}` : "";
  return refuse(
    status.state === "limited" ? "ACCOUNT_LIMITED" : "ACCOUNT_UNAVAILABLE",
    `Account "${found.name}" cannot be used now (${status.state}${until}${reason})`,
  );
}
