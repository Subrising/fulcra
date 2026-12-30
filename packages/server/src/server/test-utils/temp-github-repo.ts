import { execFileSync, spawnSync } from "node:child_process";

// Single namespace for temporary GitHub repos created by Paseo tests.
// Bulk cleanup relies on this prefix being unmistakable — never reuse `paseo-`
// (collides with real repos like `paseo`, `paseo-website`).
export const TEMP_GITHUB_REPO_PREFIX = "paseotmp-";

const deleteScopeReason = "Cannot confirm the delete_repo scope for the active GitHub token.";

export function hasGithubDeleteScope(): boolean {
  // The watch fixture explicitly targets github.com.
  if (process.env.GH_HOST && process.env.GH_HOST !== "github.com") return false;
  const result = spawnSync("gh", ["api", "-i", "user"], { encoding: "utf8" });
  if (result.status !== 0 || result.error) return false;
  const [headers] = result.stdout.split(/\r?\n\r?\n/, 1);
  const scopes = /^x-oauth-scopes:[ \t]*([^\r\n]*)/im.exec(headers)?.[1];
  return scopes?.split(",").some((scope) => scope.trim() === "delete_repo") ?? false;
}

export function skipTempGithubRepo(): boolean {
  if (hasGithubDeleteScope()) return false;
  console.warn(`Skipping GitHub test. ${deleteScopeReason}`);
  return true;
}

export function createPrivateGithubRepo(category: string) {
  const repoName = createTempGithubRepoName(category);
  const repoFullName = execFileSync(
    "gh",
    [
      "api",
      "-X",
      "POST",
      "user/repos",
      "-f",
      `name=${repoName}`,
      "-f",
      "private=true",
      "--jq",
      ".full_name",
    ],
    { encoding: "utf8", stdio: "pipe" },
  ).trim();
  return { repoName, repoFullName };
}

export function createTempGithubRepoName(category: string): string {
  if (!hasGithubDeleteScope()) throw new Error(deleteScopeReason);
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
