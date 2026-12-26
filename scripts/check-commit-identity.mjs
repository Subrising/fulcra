#!/usr/bin/env node
// FULCRA: refuses a commit whose author or committer is not on the list below. The "Merge PR" workflow and
// the machine-data job use this one list. A commit of a final upstream Paseo release (vX.Y.Z) is accepted too.
// The output names the commit and the wrong field only, never the address.
// Usage: node scripts/check-commit-identity.mjs <rev-range>
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// GitHub links this address to the owner's account. New commits use it (decided 27 Dec 2026).
export const OWNER_IDENTITY = "Subrising <9071774+Subrising@users.noreply.github.com>";
const PEOPLE = new Set([OWNER_IDENTITY, "Fulcra <fulcra@users.noreply.github.com>"]);
const BOT_AUTHOR = "github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>";
const BOT_COMMITTER = "GitHub <noreply@github.com>";
const UPSTREAM = "https://github.com/getpaseo/paseo.git";
const VERIFIED = "refs/verified-paseo-release-tags/";

/** The fields that are not on the list: [], ["author"], ["committer"] or both. */
export function wrongFields(author, committer) {
  if (author === BOT_AUTHOR && committer === BOT_COMMITTER) return [];
  return [
    ...(PEOPLE.has(author) ? [] : ["author"]),
    ...(PEOPLE.has(committer) ? [] : ["committer"]),
  ];
}

const git = (args, input) =>
  execFileSync("git", args, {
    encoding: "utf8",
    input,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["pipe", "pipe", "inherit"],
  });
const lines = (text) => text.split("\n").filter(Boolean);
const refsIn = (namespace) => lines(git(["for-each-ref", "--format=%(refname)", namespace]));

// Rebuild the namespace from the upstream server. Tags of this repository never establish trust.
function upstreamReleaseCommits() {
  for (const ref of refsIn(VERIFIED)) git(["update-ref", "-d", ref]);
  git(["fetch", "--quiet", "--no-tags", UPSTREAM, `+refs/tags/v*:${VERIFIED}v*`]);
  const final = refsIn(VERIFIED).filter((ref) =>
    /^v\d+\.\d+\.\d+$/.test(ref.slice(VERIFIED.length)),
  );
  if (!final.length) throw new Error("No final upstream release tag found");
  return new Set(lines(git(["rev-list", "--stdin"], `${final.join("\n")}\n`)));
}

export function checkRange(range) {
  const unknown = [];
  let count = 0;
  for (const line of lines(git(["log", "--format=%H%x00%an <%ae>%x00%cn <%ce>", range, "--"]))) {
    count += 1;
    const [commit, author, committer] = line.split("\0");
    const fields = wrongFields(author, committer);
    if (fields.length) unknown.push({ commit, fields });
  }
  if (!unknown.length) return { count, refused: [] };
  const upstream = upstreamReleaseCommits();
  return { count, refused: unknown.filter(({ commit }) => !upstream.has(commit)) };
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])
) {
  const range = process.argv[2];
  if (!range || range.startsWith("-")) throw new Error("A revision range is required");
  const { count, refused } = checkRange(range);
  for (const { commit, fields } of refused)
    console.error(`commit ${commit.slice(0, 12)}: ${fields.join(" and ")} not on the list`);
  if (refused.length) process.exitCode = 1;
  else console.log(`Commit identities: PASS (${count} commits)`);
}
