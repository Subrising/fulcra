#!/usr/bin/env node
// Opens one "Sync <upstream> <version>" PR per new upstream release. Never merges.
// Usage: node scripts/upstream-watch.mjs [--dry-run] [--only paseo|radius|archify]
// Needs the gh CLI with GH_TOKEN (contents: write, pull-requests: write) and a full-history checkout.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MANIFEST = ".github/upstream-watch.json";
const ORIGIN = process.env.WATCH_ORIGIN || "origin";
const BASE = process.env.WATCH_BASE_BRANCH || "main";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : "";

function run(cmd, cmdArgs, { allowFail = false } = {}) {
  try {
    return execFileSync(cmd, cmdArgs, {
      encoding: "utf8",
      // PR bodies can exceed Node's default buffer when listing release history.
      maxBuffer: 16 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch (error) {
    if (allowFail) return null;
    throw new Error(`${cmd} ${cmdArgs.join(" ")} failed: ${error.stderr || error.message}`, {
      cause: error,
    });
  }
}
const git = (...a) => run("git", a);
const gitTry = (...a) => run("git", a, { allowFail: true });
const gh = (...a) => run("gh", a);
const ghTry = (...a) => run("gh", a, { allowFail: true });
const log = (m) => console.log(`[upstream-watch] ${m}`);

const strip = (tag) => tag.replace(/^v/, "");

function versionParts(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  return parts.every(Number.isSafeInteger) ? parts : null;
}

export function compareVersions(left, right) {
  const a = versionParts(left),
    b = versionParts(right);
  if (!a || !b) throw new Error("A stable upstream version is required");
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

export function stableTagsSince(refs, baseline) {
  return [
    ...new Set(
      refs.split("\n").flatMap((line) => {
        const tag = /\trefs\/tags\/([^\s]+)$/.exec(line)?.[1];
        return tag &&
          versionParts(tag) &&
          SAFE_VERSION.test(strip(tag)) &&
          compareVersions(tag, baseline) > 0
          ? [tag]
          : [];
      }),
    ),
  ].sort(compareVersions);
}

function releaseForTag(repo, tag) {
  const raw = ghTry("api", `repos/${repo}/releases/tags/${tag}`);
  const release = raw ? JSON.parse(raw) : null;
  return {
    tag,
    version: strip(tag),
    body: release?.body ?? "",
    url: release?.html_url ?? `https://github.com/${repo}/tree/${tag}`,
  };
}

function pendingReleases(cfg) {
  // Package versions retain the Paseo base, independently of the Fulcra app release.
  const baseline =
    cfg.kind === "merge"
      ? JSON.parse(git("show", `${ORIGIN}/${BASE}:package.json`)).version
      : cfg.version;
  const refs = git("ls-remote", "--tags", `https://github.com/${cfg.repo}.git`);
  return stableTagsSince(refs, baseline).map((tag) => releaseForTag(cfg.repo, tag));
}

// sync/* branches are bot-owned: a leftover branch without a PR (e.g. PR creation was refused) is re-pushed, not skipped.
function alreadyHandled(_branch, title, marker) {
  // Listing PRs avoids search-index delays after creation and also finds manual intake PRs.
  const prs = JSON.parse(
    gh("pr", "list", "--state", "all", "--limit", "1000", "--json", "number,title,body"),
  );
  const existing = prs.find((pr) => pr.title === title || (marker && pr.body?.includes(marker)));
  return existing ? `PR #${existing.number} already covers this tag` : null;
}

const trim = (s, n = 3500) =>
  s.length > n ? `${s.slice(0, n)}\n\n_(truncated)_` : s || "_No changelog published._";

// Returns the PR URL, or null when the repository forbids Actions from opening PRs. In that case
// the branch is already pushed, so say how to open the PR by hand and name the setting that fixes it.
function openPr({ branch, title, body, draft }) {
  git("push", "--force", ORIGIN, branch);
  const a = ["pr", "create", "--base", BASE, "--head", branch, "--title", title, "--body", body];
  if (draft) a.push("--draft");
  try {
    return gh(...a);
  } catch (error) {
    if (!/Resource not accessible by integration|not permitted to create/i.test(error.message))
      throw error;
    const repo = process.env.GITHUB_REPOSITORY || "<owner>/<repo>";
    const server = process.env.GITHUB_SERVER_URL || "https://github.com";
    const compare = `${server}/${repo}/compare/${BASE}...${branch}?expand=1`;
    console.log(
      `::warning title=Upstream watch could not open "${title}"::Branch ${branch} is pushed. ` +
        `Open the PR at ${compare}, or enable Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests".`,
    );
    return null;
  }
}

function setupGit() {
  // The address that the merge gate accepts (scripts/check-commit-identity.mjs).
  git("config", "user.name", "Subrising");
  git("config", "user.email", "9071774+Subrising@users.noreply.github.com");
}

// GITHUB_TOKEN cannot push changes under .github/workflows, so keep ours and report upstream's.
function holdWorkflowsAt(baseRef) {
  const changed =
    gitTry("diff", "--name-only", baseRef, "--", ".github/workflows")
      ?.split("\n")
      .filter(Boolean) ?? [];
  for (const file of changed) {
    if (gitTry("cat-file", "-e", `${baseRef}:${file}`) !== null)
      git("checkout", baseRef, "--", file);
    else gitTry("rm", "-f", "--quiet", file);
  }
  return changed;
}

function setOutputs(values) {
  if (!process.env.GITHUB_OUTPUT) return;
  for (const [k, v] of Object.entries(values))
    appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
}

// Tags and branch names come from third parties: accept only plain version strings.
const SAFE_VERSION = /^[0-9A-Za-z][0-9A-Za-z._-]{0,63}$/;

function syncPaseo(cfg, rel) {
  const title = `Sync paseo ${rel.version}`;
  const branch = `sync/paseo-${rel.version}`;
  gitTry("remote", "add", "upstream", `https://github.com/${cfg.repo}.git`);
  const ref = `refs/remotes/upstream/tags/${rel.tag}`;
  git("fetch", "--no-tags", "upstream", `refs/tags/${rel.tag}:${ref}`);
  const merged = gitTry("merge-base", "--is-ancestor", `${ref}^{commit}`, `${ORIGIN}/${BASE}`);
  if (merged !== null) return log(`paseo ${rel.version}: already in ${BASE}`);
  const marker = `<!-- upstream-watch:paseo:${rel.tag} -->`;
  const skip = alreadyHandled(branch, title, marker);
  if (skip) return log(`paseo ${rel.version}: skipped, ${skip}`);
  const ahead = git("rev-list", "--count", `${ORIGIN}/${BASE}..${ref}`);
  const stat = git("diff", "--shortstat", `${ORIGIN}/${BASE}...${ref}`);
  const dirs = [
    ...new Set(
      git("diff", "--name-only", `${ORIGIN}/${BASE}...${ref}`)
        .split("\n")
        .map((f) => f.split("/").slice(0, 2).join("/")),
    ),
  ].slice(0, 25);
  if (dryRun)
    return log(`[dry-run] would merge paseo ${rel.tag} (${ahead} commits, ${stat}) into ${branch}`);

  git("checkout", "-B", branch, `${ORIGIN}/${BASE}`);
  gitTry("merge", "--no-ff", "--no-commit", ref);
  const conflicts = git("diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean);
  const heldWorkflows = holdWorkflowsAt(`${ORIGIN}/${BASE}`);
  git("add", "-A");
  git(
    "commit",
    "--no-verify",
    "-m",
    `Sync paseo ${rel.version}${conflicts.length ? " (unresolved conflicts)" : ""}`,
  );

  const body = `${marker}
## Sync paseo ${rel.version}

Upstream release: ${rel.url}
${ahead} upstream commits not yet in Fulcra. ${stat}.

### Upstream changelog
${trim(rel.body)}

### Conflicts
${conflicts.length ? "Branch contains conflict markers. Resolve before merging.\n" + conflicts.map((f) => `- \`${f}\``).join("\n") : "None."}

### What's new / what it replaces in Fulcra
Paseo is the fork base: this merge replaces Fulcra's copy of the upstream daemon, app, CLI and relay code. Areas touched: ${dirs.map((d) => `\`${d}\``).join(", ")}. Fulcra-side changes (branding, orchestration, accounts, Radius surfaces) must be re-checked wherever the files above overlap them.
${heldWorkflows.length ? `\n### Upstream workflow changes not applied\n\`GITHUB_TOKEN\` cannot modify \`.github/workflows\`. Fulcra's versions were kept; review these upstream changes by hand:\n${heldWorkflows.map((f) => `- \`${f}\``).join("\n")}\n` : ""}
### Checks
\`npm ci\`, \`build:client\` and \`typecheck\` run in a separate read-only job; the result is posted as a comment. Full CI runs once a maintainer pushes to this branch or reopens the PR (PRs opened with \`GITHUB_TOKEN\` do not trigger workflows).

_Opened by the upstream watcher. Never auto-merged._

🤖 Generated with [Claude Code](https://claude.com/claude-code)`;
  const url = openPr({ branch, title, body, draft: conflicts.length > 0 });
  if (!url) return log(`pushed ${branch}; PR not opened (see warning)`);
  log(`opened ${url}`);
  setOutputs({ paseo_branch: conflicts.length ? "" : branch, paseo_pr: url });
}

function syncPin(name, cfg, rel) {
  const title = `Sync ${name} ${rel.version}`;
  const branch = `sync/${name}-${rel.version}`;
  if (rel.version === cfg.version) return log(`${name} ${rel.version}: already pinned`);
  const marker = `<!-- upstream-watch:${name}:${rel.tag} -->`;
  const skip = alreadyHandled(branch, title, marker);
  if (skip) return log(`${name} ${rel.version}: skipped, ${skip}`);
  if (dryRun)
    return log(`[dry-run] would bump ${name} ${cfg.version} -> ${rel.version} on ${branch}`);

  git("checkout", "-B", branch, `${ORIGIN}/${BASE}`);
  // Read the manifest from the branch just checked out so another upstream's bump on a previous
  // branch cannot leak into this one, and keep the old version for the PR body.
  const from = cfg.version;
  const branchManifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  branchManifest.upstreams[name].version = rel.version;
  writeFileSync(MANIFEST, `${JSON.stringify(branchManifest, null, 2)}\n`);
  git("add", MANIFEST);
  git("commit", "--no-verify", "-m", `Sync ${name} ${rel.version}`);
  const body = `${marker}
## Sync ${name} ${rel.version}

Tracked version moves from \`${from}\` to \`${rel.version}\`. Upstream: ${rel.url}

### Upstream changelog
${trim(rel.body)}

### Conflicts
None. This is a version-pin bump in \`${MANIFEST}\`; no upstream code is vendored.

### What's new / what it replaces in Fulcra
${cfg.role}
Nothing is replaced automatically. A maintainer should check the changelog for format or schema changes that affect the paths above (for Archify, \`packages/app/src/architecture-map/\`; for Radius, the fixtures and plugin surfaces), update fixtures if needed, then merge to record the new baseline.

_Opened by the upstream watcher. Never auto-merged._

🤖 Generated with [Claude Code](https://claude.com/claude-code)`;
  const url = openPr({ branch, title, body, draft: false });
  log(url ? `opened ${url}` : `pushed ${branch}; PR not opened (see warning)`);
}

export function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
  if (!dryRun) {
    setupGit();
    git("fetch", "--no-tags", ORIGIN, BASE);
  }
  for (const [name, cfg] of Object.entries(manifest.upstreams)) {
    if (only && only !== name) continue;
    try {
      const releases = pendingReleases(cfg);
      if (!releases.length) {
        log(`${name}: no new stable tags`);
        continue;
      }
      for (const rel of releases) {
        if (!SAFE_VERSION.test(rel.version))
          throw new Error(`unsafe version string ${JSON.stringify(rel.version)}`);
        log(`${name}: pending stable tag ${rel.tag}`);
        if (cfg.kind === "merge") syncPaseo(cfg, rel);
        else syncPin(name, cfg, rel);
      }
    } catch (error) {
      console.error(`[upstream-watch] ${name} failed: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
