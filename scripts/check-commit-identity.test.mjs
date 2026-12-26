import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { wrongFields } from "./check-commit-identity.mjs";

const script = fileURLToPath(new URL("./check-commit-identity.mjs", import.meta.url));
const owner = "Subrising <9071774+Subrising@users.noreply.github.com>";
const fulcra = "Fulcra <fulcra@users.noreply.github.com>";
const refused = [
  "Subrising <person@mail.invalid>",
  "Somebody <1234567+somebody@users.noreply.github.com>",
  "Subrising <1234567+Subrising@users.noreply.github.com>",
  "Subrising <Subrising@users.noreply.github.com>",
  "Somebody <9071774+Subrising@users.noreply.github.com>",
  "Subrising <9071774+Subrising@users.noreply.github.com.mail.invalid>",
  "Fulcra <noreply@fulcra.ai>",
  "GitHub <noreply@github.com>",
];

test("the owner address and the old Fulcra address are accepted as author and as committer", () => {
  for (const author of [owner, fulcra])
    for (const committer of [owner, fulcra]) assert.deepEqual(wrongFields(author, committer), []);
});

test("each other address is refused as author, as committer and as both", () => {
  for (const other of refused) {
    assert.deepEqual(wrongFields(other, owner), ["author"], other);
    assert.deepEqual(wrongFields(owner, other), ["committer"], other);
    assert.deepEqual(wrongFields(other, other), ["author", "committer"], other);
  }
});

test("the bot is accepted only as the author of a merge that GitHub committed", () => {
  const bot = "github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>";
  assert.deepEqual(wrongFields(bot, "GitHub <noreply@github.com>"), []);
  assert.deepEqual(wrongFields(bot, bot), ["author", "committer"]);
  assert.deepEqual(wrongFields(bot, owner), ["author"]);
});

test("the command names the commit and the field, never the address", () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commit-identity-")));
  try {
    const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    const commit = (author, committer) => {
      const [, an, ae] = /^(.*) <(.*)>$/.exec(author);
      const [, cn, ce] = /^(.*) <(.*)>$/.exec(committer);
      execFileSync(realGit, ["commit", "-q", "--allow-empty", "--no-verify", "-m", "Fixture"], {
        cwd: root,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: an,
          GIT_AUTHOR_EMAIL: ae,
          GIT_COMMITTER_NAME: cn,
          GIT_COMMITTER_EMAIL: ce,
        },
      });
      return execFileSync(realGit, ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
    };
    execFileSync(realGit, ["init", "-q"], { cwd: root });
    // The upstream server is a fixture with one final release tag.
    commit(fulcra, fulcra);
    const upstream = path.join(root, "upstream.git");
    execFileSync(realGit, ["tag", "v1.0.0"], { cwd: root });
    execFileSync(realGit, ["clone", "-q", "--bare", root, upstream]);
    const run = (range) =>
      spawnSync("node", [script, range], {
        cwd: root,
        encoding: "utf8",
        env: {
          ...process.env,
          GIT_CONFIG_COUNT: "1",
          GIT_CONFIG_KEY_0: `url.${upstream}.insteadOf`,
          GIT_CONFIG_VALUE_0: "https://github.com/getpaseo/paseo.git",
        },
      });
    commit(owner, owner);
    const pass = run("v1.0.0..HEAD");
    assert.equal(pass.status, 0, pass.stderr);
    const bad = commit("Somebody <person@mail.invalid>", owner);
    const fail = run("v1.0.0..HEAD");
    assert.equal(fail.status, 1);
    assert.match(fail.stderr, new RegExp(`commit ${bad.slice(0, 12)}: author not on the list`));
    assert.doesNotMatch(fail.stderr + fail.stdout, /mail\.invalid|Somebody/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
