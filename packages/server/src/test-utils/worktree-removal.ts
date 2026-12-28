import { execFileSync } from "node:child_process";

import { beforeEach, onTestFinished, vi } from "vitest";
import * as files from "../utils/worktree-open-files.js";

// Only the fixture suites that exercise successful disposal need this answer.
export const cannotInspectFiles =
  process.platform === "win32" || (process.platform === "linux" && process.getuid?.() !== 0);
beforeEach(({ task }) => {
  if (!task.file.name.endsWith(".e2e.test.ts")) return mockOpenFiles();
});

function mockOpenFiles() {
  if (!cannotInspectFiles) return;
  const spy = vi.spyOn(files, "checkOpenFiles").mockResolvedValue(undefined);
  return () => spy.mockRestore();
}

// E2E fixtures opt in only at the point where they need to reach disposal.
export function allowCleanRemoval(cwd?: string) {
  if (cwd) localMain(cwd);
  const restore = mockOpenFiles();
  if (restore) onTestFinished(restore);
}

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
