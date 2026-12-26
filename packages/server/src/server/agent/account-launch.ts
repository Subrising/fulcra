import { lstat } from "node:fs/promises";
import path from "node:path";
import { createWindowsKeychain, sessionOpenHook } from "@getpaseo/server/fulcra-accounts";

export function createAccountLaunch(
  home: string,
  onMove?: (x: { session: string; eventId: string }) => void,
) {
  const root = path.join(home, "command-centre");
  const hook = sessionOpenHook({
    root: () => root,
    onMove,
    env: { ...process.env, PASEO_HOME: home, ORCA_HOME: root },
    ...(process.platform === "win32"
      ? { keychain: createWindowsKeychain({ dir: path.join(root, "accounts", "secrets") }) }
      : {}),
  });
  return async (agentId: string, provider: string, env: Record<string, string>) => {
    if (provider !== "claude" && provider !== "codex") {
      // A named account is never dropped without a word.
      if (env.FULCRA_ACCOUNT_REQUEST) throw new Error(`${provider} has no pooled accounts`);
      return env;
    }
    try {
      const stat = await lstat(path.join(root, "accounts", "accounts.json"));
      if (!stat.isFile()) throw new Error("Invalid account store");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT" && !env.FULCRA_ACCOUNT_REQUEST)
        return env;
      throw new Error("The local account pool is unavailable", { cause: error });
    }
    const result = await hook({ request: { agentId, provider, purpose: "interactive", env } });
    if (env.FULCRA_ACCOUNT_REQUEST && !result.env.FULCRA_ACCOUNT_ID) {
      throw new Error("The requested account is unavailable");
    }
    return result.env;
  };
}
