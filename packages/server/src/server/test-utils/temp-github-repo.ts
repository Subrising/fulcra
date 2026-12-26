import { spawnSync } from "node:child_process";

// Single namespace for temporary GitHub repos created by Paseo tests.
// Bulk cleanup relies on this prefix being unmistakable — never reuse `paseo-`
// (collides with real repos like `paseo`, `paseo-website`).
export const TEMP_GITHUB_REPO_PREFIX = "paseotmp-";

export function createTempGithubRepoName(category: string): string {
  const rand = Math.random().toString(16).slice(2, 8);
  return `${TEMP_GITHUB_REPO_PREFIX}${category}-${Date.now()}-${rand}`;
}

export function deleteTempGithubRepo(fullName: string): void {
  const tempRepo = new RegExp(`^\\w[\\w-]*/${TEMP_GITHUB_REPO_PREFIX}[\\w.-]+$`);
  if (!tempRepo.test(fullName)) {
    throw new Error(`${fullName} is not a temporary test repository`);
  }
  const result = spawnSync("gh", ["repo", "delete", fullName, "--yes"], { encoding: "utf8" });
  if (result.status !== 0) {
    const reason = result.error?.message || result.stderr?.trim() || result.stdout?.trim();
    throw new Error(`Failed to delete ${fullName}: ${reason || result.signal || result.status}`);
  }
}
