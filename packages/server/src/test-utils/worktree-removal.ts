import { execFileSync } from "node:child_process";

// Use the fixture's own main as an offline remote for clean removal tests.
export function localMain(cwd: string) {
  execFileSync("git", ["config", "remote.origin.url", cwd], { cwd });
  execFileSync("git", ["update-ref", "refs/remotes/origin/main", "main"], { cwd });
}
export function removalProof(cwd: string | null) {
  if (cwd) localMain(cwd);
  return {
    agentManager: { listAgents: () => [] },
    agentStorage: { listAll: async () => [] },
  };
}
