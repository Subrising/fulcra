import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { expect } from "@playwright/test";

export const deleteScopeReason =
  "Cannot confirm the delete_repo scope for the active GitHub token.";

export function hasGithubDeleteScope(): boolean {
  const result = spawnSync("gh", ["api", "--hostname", "github.com", "-i", "user"], {
    encoding: "utf8",
  });
  if (result.status !== 0 || result.error) return false;
  const [headers] = result.stdout.split(/\r?\n\r?\n/, 1);
  const scopes = /^x-oauth-scopes:[ \t]*([^\r\n]*)/im.exec(headers)?.[1];
  return scopes?.split(",").some((scope) => scope.trim() === "delete_repo") ?? false;
}

function resolveGithubConfigDir(): string {
  const configured = process.env.GH_CONFIG_DIR?.trim();
  if (configured) return configured;

  const xdgConfigHome = process.env.XDG_CONFIG_HOME?.trim();
  if (xdgConfigHome) return path.join(xdgConfigHome, "gh");

  if (process.platform === "win32") {
    const appData = process.env.APPDATA?.trim();
    if (appData) return path.join(appData, "GitHub CLI");
  }

  return path.join(homedir(), ".config", "gh");
}

/**
 * Probes `gh auth status` once and returns only the GitHub CLI auth env vars an
 * isolated test daemon needs, or `null` when GitHub CLI auth is unavailable.
 * Callers use the single result for both skipping and daemon configuration so
 * collection never runs two separate probes.
 */
export function resolveGithubDaemonAuthEnv(): Record<string, string> | null {
  if (!hasGithubAuth()) return null;
  const env: Record<string, string> = { GH_CONFIG_DIR: resolveGithubConfigDir() };
  if (process.env.GH_TOKEN) env.GH_TOKEN = process.env.GH_TOKEN;
  if (process.env.GITHUB_TOKEN) env.GITHUB_TOKEN = process.env.GITHUB_TOKEN;
  return env;
}

export interface PrSpec {
  title: string;
  state: "open" | "merged" | "closed" | "draft";
}

export interface IssueSpec {
  title: string;
  body?: string;
  labels?: string[];
  state?: "open" | "closed";
}

export interface GhPrFixture {
  number: number;
  title: string;
  url: string;
  branch: string;
  localPath: string;
}

export interface GhIssueFixture {
  number: number;
  title: string;
  url: string;
}

export interface GhRepoFixture {
  owner: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  prs: GhPrFixture[];
  issues: GhIssueFixture[];
  cleanup(): Promise<void>;
}

export interface GhDefaultBranchClone {
  path: string;
  cleanup(): Promise<void>;
}

export interface LocalGhPrFixture {
  pr: GhPrFixture;
  mainCheckout: GhDefaultBranchClone;
  cleanup(): Promise<void>;
}

function gh(args: string[], opts?: { cwd?: string }): string {
  return execFileSync("gh", args, {
    cwd: opts?.cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function git(args: string[], cwd: string): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function seedPr(args: {
  spec: PrSpec;
  branch: string;
  localPath: string;
  basePath: string;
  authedUrl: string;
  fullName: string;
  defaultBranch: string;
}): GhPrFixture {
  const { spec, branch, localPath, basePath, authedUrl, fullName, defaultBranch } = args;

  const createArgs = [
    "pr",
    "create",
    "--title",
    spec.title,
    "--base",
    defaultBranch,
    "--head",
    branch,
    "--body",
    "",
  ];
  if (spec.state === "draft") createArgs.push("--draft");

  const prUrl = gh(createArgs, { cwd: basePath });
  const prNumber = parseInt(prUrl.split("/").pop() ?? "0", 10);

<<<<<<< HEAD
  if (spec.checks && spec.checks.length > 0) {
    const sha = git(["rev-parse", branch], basePath);
    for (const check of spec.checks) {
      gh([
        "api",
        "--hostname",
        "github.com",
        `repos/${fullName}/statuses/${sha}`,
        "--method",
        "POST",
        "-f",
        `state=${check.state}`,
        "-f",
        `context=${check.context}`,
        "-f",
        `target_url=https://example.com/${encodeURIComponent(check.context)}`,
      ]);
    }
  }

  for (let j = 0; j < (spec.commentCount ?? 0); j++) {
    gh(["pr", "comment", String(prNumber), "--body", `Test comment ${j + 1}`], { cwd: basePath });
  }

=======
>>>>>>> refs/remotes/upstream/tags/v0.23.1
  if (spec.state === "merged") {
    gh(["pr", "merge", String(prNumber), "--merge"], { cwd: basePath });
  } else if (spec.state === "closed") {
    gh(["pr", "close", String(prNumber)], { cwd: basePath });
  }

  git(["clone", authedUrl, localPath, "--quiet", "-b", branch], basePath);
  // Clean remote URL (no embedded token) so gh can parse owner/repo
  git(["remote", "set-url", "origin", `https://github.com/${fullName}.git`], localPath);
  git(["config", "user.email", "e2e@paseo.test"], localPath);
  git(["config", "user.name", "Paseo E2E"], localPath);
  git(["config", "commit.gpgsign", "false"], localPath);

  return { number: prNumber, title: spec.title, url: prUrl, branch, localPath };
}

function seedIssue(args: { spec: IssueSpec; basePath: string }): GhIssueFixture {
  const { spec, basePath } = args;
  const createArgs = ["issue", "create", "--title", spec.title, "--body", spec.body ?? ""];
  for (const label of spec.labels ?? []) {
    createArgs.push("--label", label);
  }
  const issueUrl = gh(createArgs, { cwd: basePath });
  const issueNumber = parseInt(issueUrl.split("/").pop() ?? "0", 10);
  if (spec.state === "closed") {
    gh(["issue", "close", String(issueNumber)], { cwd: basePath });
  }
  return { number: issueNumber, title: spec.title, url: issueUrl };
}

// Single namespace for temporary GitHub repos created by Paseo tests.
// Bulk cleanup relies on this prefix being unmistakable — never reuse `paseo-`
// (collides with real repos like `paseo`, `paseo-website`).
const TEMP_GITHUB_REPO_PREFIX = "paseotmp-";

export async function createTempGithubRepo(options: {
  category: string;
  prs?: PrSpec[];
  issues?: IssueSpec[];
}): Promise<GhRepoFixture> {
  if (!hasGithubDeleteScope()) throw new Error(deleteScopeReason);
  const { category, prs = [], issues = [] } = options;
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const repoName = `${TEMP_GITHUB_REPO_PREFIX}${category}-${uniqueSuffix}`;
  const defaultBranch = "main";

  const owner = gh(["api", "--hostname", "github.com", "user", "--jq", ".login"]);
  const fullName = `${owner}/${repoName}`;

  // Bootstrap local git repo
  const basePath = await mkdtemp(path.join("/tmp", `${repoName}-base-`));
  const localPaths: string[] = [];
  let creation: "none" | "uncertain" | "confirmed" = "none";
  async function cleanup(): Promise<void> {
    const results = await Promise.allSettled(
      [basePath, ...localPaths].map((folder) => rm(folder, { recursive: true, force: true })),
    );
    const errors = results.flatMap((result) =>
      result.status === "rejected" ? [result.reason] : [],
    );
    try {
      const tempRepo = new RegExp(`^\\w[\\w-]*/${TEMP_GITHUB_REPO_PREFIX}[\\w.-]+$`);
      if (!tempRepo.test(fullName)) {
        throw new Error(`${fullName} is not a temporary test repository`);
      }
      if (creation !== "none") {
        const result = spawnSync("gh", ["repo", "delete", `github.com/${fullName}`, "--yes"], {
          encoding: "utf8",
        });
        if (result.status !== 0) {
          throw new Error(
            result.error?.message ||
              result.stderr?.trim() ||
              result.stdout?.trim() ||
              String(result.signal ?? result.status),
          );
        }
      }
    } catch (error) {
      if (
        creation !== "uncertain" ||
        !/\bHTTP(?:\/[\d.]+)? 404\b|\b404 not found\b/i.test(String(error))
      ) {
        errors.push(new Error(`Failed to delete ${fullName}: ${error}`));
      }
    }
    if (errors.length) throw new AggregateError(errors, errors.join("\n"));
  }

  try {
    git(["init", "-b", defaultBranch], basePath);
    git(["config", "user.email", "e2e@paseo.test"], basePath);
    git(["config", "user.name", "Paseo E2E"], basePath);
    git(["config", "commit.gpgsign", "false"], basePath);
    await writeFile(path.join(basePath, "README.md"), "# E2E Test Repo\n");
    git(["add", "README.md"], basePath);
    git(["commit", "-m", "Initial commit"], basePath);

    // Create GitHub repo and push initial commit
    creation = "uncertain";
    gh([
      "api",
      "--hostname",
      "github.com",
      "-X",
      "POST",
      "user/repos",
      "-f",
      `name=${repoName}`,
      "-F",
      "private=true",
    ]);

    creation = "confirmed";
    const token = gh(["auth", "token", "--hostname", "github.com"]);
    const authedUrl = `https://x-access-token:${token}@github.com/${fullName}.git`;

    git(["remote", "add", "origin", authedUrl], basePath);
    git(["push", "-u", "origin", defaultBranch], basePath);

    // Create a branch + commit for each PR spec
    const branches: string[] = [];
    for (let i = 0; i < prs.length; i++) {
      const branch = `pr-branch-${i + 1}`;
      branches.push(branch);
      git(["checkout", "-b", branch], basePath);
      await writeFile(path.join(basePath, `pr-${i + 1}.txt`), `PR ${i + 1}\n`);
      git(["add", `pr-${i + 1}.txt`], basePath);
      git(["commit", "-m", `Add PR ${i + 1}`], basePath);
      git(["checkout", defaultBranch], basePath);
    }

    if (branches.length > 0) {
      git(["push", "origin", ...branches], basePath);
    }

    // Create PRs, seed checks/comments, apply state changes, clone workspaces
    const prFixtures: GhPrFixture[] = [];

    for (let i = 0; i < prs.length; i++) {
      const localPath = await mkdtemp(path.join("/tmp", `${repoName}-ws-${i}-`));
      localPaths.push(localPath);
      const fixture = seedPr({
        spec: prs[i],
        branch: branches[i],
        localPath,
        basePath,
        authedUrl,
        fullName,
        defaultBranch,
      });
      prFixtures.push(fixture);
    }

    // Create issues
    const issueFixtures: GhIssueFixture[] = [];
    for (const spec of issues) {
      issueFixtures.push(seedIssue({ spec, basePath }));
    }

    return {
      owner,
      name: repoName,
      fullName,
      defaultBranch,
      prs: prFixtures,
      issues: issueFixtures,
      async cleanup() {
        try {
          await cleanup();
        } catch (error) {
          expect.soft(String(error), "GitHub fixture cleanup failed").toBe("");
        }
      },
    };
  } catch (error) {
    if (creation === "uncertain" && /\bHTTP(?:\/[\d.]+)? 4\d\d\b/i.test(String(error))) {
      creation = "none";
    }
    let failure = error;
    try {
      await cleanup();
    } catch (cleanupError) {
      failure = new AggregateError([error, cleanupError], `${error}\n${cleanupError}`, {
        cause: error,
      });
    }
    throw failure;
  }
}

export async function cloneGithubRepoDefaultBranchOnly(
  repo: Pick<GhRepoFixture, "fullName" | "name" | "defaultBranch">,
): Promise<GhDefaultBranchClone> {
  const token = gh(["auth", "token", "--hostname", "github.com"]);
  const authedUrl = `https://x-access-token:${token}@github.com/${repo.fullName}.git`;
  const clonePath = await mkdtemp(path.join("/tmp", `${repo.name}-${repo.defaultBranch}-only-`));

  execFileSync(
    "git",
    ["clone", "--quiet", "--single-branch", "--branch", repo.defaultBranch, authedUrl, clonePath],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  git(["config", "user.email", "e2e@paseo.test"], clonePath);
  git(["config", "user.name", "Paseo E2E"], clonePath);
  git(["config", "commit.gpgsign", "false"], clonePath);

  return {
    path: clonePath,
    cleanup: async () => {
      await rm(clonePath, { recursive: true, force: true });
    },
  };
}

export async function createLocalGithubPrFixture(): Promise<LocalGhPrFixture> {
  const fixtureRoot = await mkdtemp(path.join("/tmp", "paseo-e2e-local-github-pr-"));
  const basePath = path.join(fixtureRoot, "base");
  const remotePath = path.join(fixtureRoot, "remote.git");
  const checkoutPath = path.join(fixtureRoot, "main-only");
  const githubUrl = "https://github.com/paseo-e2e/local-fixture.git";
  await mkdir(basePath);

  git(["init", "-b", "main"], basePath);
  git(["config", "user.email", "e2e@paseo.test"], basePath);
  git(["config", "user.name", "Paseo E2E"], basePath);
  git(["config", "commit.gpgsign", "false"], basePath);
  await writeFile(path.join(basePath, "README.md"), "# Local GitHub fixture\n");
  git(["add", "README.md"], basePath);
  git(["commit", "-m", "Initial commit"], basePath);
  git(["checkout", "-b", "pr-branch-1"], basePath);
  await writeFile(path.join(basePath, "pr-1.txt"), "PR 1\n");
  git(["add", "pr-1.txt"], basePath);
  git(["commit", "-m", "Add PR 1"], basePath);
  git(["checkout", "main"], basePath);

  execFileSync("git", ["clone", "--quiet", "--bare", basePath, remotePath], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  git(["update-ref", "refs/pull/1/head", "refs/heads/pr-branch-1"], remotePath);
  execFileSync(
    "git",
    ["clone", "--quiet", "--single-branch", "--branch", "main", remotePath, checkoutPath],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  git(["remote", "set-url", "origin", githubUrl], checkoutPath);
  git(["config", `url.${remotePath}.insteadOf`, githubUrl], checkoutPath);
  git(["config", "user.email", "e2e@paseo.test"], checkoutPath);
  git(["config", "user.name", "Paseo E2E"], checkoutPath);
  git(["config", "commit.gpgsign", "false"], checkoutPath);

  return {
    pr: {
      number: 1,
      title: "Use pasted PR as start ref",
      url: "https://github.com/paseo-e2e/local-fixture/pull/1",
      branch: "pr-branch-1",
      localPath: basePath,
    },
    mainCheckout: {
      path: checkoutPath,
      cleanup: async () => {},
    },
    cleanup: async () => {
      await rm(fixtureRoot, { recursive: true, force: true });
    },
  };
}
