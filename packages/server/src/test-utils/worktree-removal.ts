import { execFileSync } from "node:child_process";

import { beforeEach, vi } from "vitest";
import * as files from "../utils/worktree-open-files.js";

// Only the fixture suites that exercise successful disposal need this answer.
export const cannotInspectFiles =
  process.platform === "win32" || (process.platform === "linux" && process.getuid?.() !== 0);
beforeEach(() => {
  if (!cannotInspectFiles) return;
  const spy = vi.spyOn(files, "checkOpenFiles").mockResolvedValue(undefined);
  return () => spy.mockRestore();
});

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
