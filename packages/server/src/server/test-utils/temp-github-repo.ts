import { execFileSync, spawnSync } from "node:child_process";

// Single namespace for temporary GitHub repos created by Paseo tests.
// Bulk cleanup relies on this prefix being unmistakable — never reuse `paseo-`
// (collides with real repos like `paseo`, `paseo-website`).
export const TEMP_GITHUB_REPO_PREFIX = "paseotmp-";

const deleteScopeReason = "Cannot confirm the delete_repo scope for the active GitHub token.";

export function hasGithubDeleteScope(): boolean {
  const result = spawnSync("gh", ["api", "--hostname", "github.com", "-i", "user"], {
    encoding: "utf8",
  });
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

export function prepareGithubRepo(category: string) {
  const repoName = createTempGithubRepoName(category);
  const owner = execFileSync("gh", ["api", "--hostname", "github.com", "user", "--jq", ".login"], {
    encoding: "utf8",
    stdio: "pipe",
  }).trim();
  const repoFullName = `${owner}/${repoName}`;
  assertTempGithubRepo(repoFullName);
  return { repoName, repoFullName };
}

export function failedGithubCreation(fullName: string, error: unknown): never {
  let failure = new Error(`Failed to create ${fullName}: ${error}`, { cause: error });
  // A rejected POST may name an existing repository. Only undo uncertain writes.
  if (/\bHTTP(?:\/[\d.]+)? 4\d\d\b/i.test(String(error))) throw failure;
  try {
    deleteTempGithubRepo(fullName);
  } catch (cleanupError) {
    if (!/\bHTTP(?:\/[\d.]+)? 404\b|\b404 not found\b/i.test(String(cleanupError))) {
      failure = new AggregateError([failure, cleanupError], `${failure.message}\n${cleanupError}`, {
        cause: failure,
      });
    }
  }
  throw failure;
}

export function createPrivateGithubRepo(category: string) {
  const repo = prepareGithubRepo(category);
  try {
    execFileSync(
      "gh",
      [
        "api",
        "--hostname",
        "github.com",
        "-X",
        "POST",
        "user/repos",
        "-f",
        `name=${repo.repoName}`,
        "-F",
        "private=true",
      ],
      { stdio: "pipe" },
    );
  } catch (error) {
    failedGithubCreation(repo.repoFullName, error);
  }
  return repo;
}

export function createTempGithubRepoName(category: string): string {
  if (!hasGithubDeleteScope()) throw new Error(deleteScopeReason);
  const rand = Math.random().toString(16).slice(2, 8);
  return `${TEMP_GITHUB_REPO_PREFIX}${category}-${Date.now()}-${rand}`;
}

function assertTempGithubRepo(fullName: string): void {
  const tempRepo = new RegExp(`^\\w[\\w-]*/${TEMP_GITHUB_REPO_PREFIX}[\\w.-]+$`);
  if (!tempRepo.test(fullName)) {
    throw new Error(`${fullName} is not a temporary test repository`);
  }
}

export function deleteTempGithubRepo(fullName: string): void {
  assertTempGithubRepo(fullName);
  const result = spawnSync("gh", ["repo", "delete", `github.com/${fullName}`, "--yes"], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    const reason = result.error?.message || result.stderr?.trim() || result.stdout?.trim();
    throw new Error(`Failed to delete ${fullName}: ${reason || result.signal || result.status}`);
  }
}
