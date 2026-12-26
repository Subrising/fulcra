import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { installGitHooks } from "./install-git-hooks.mjs";

const script = fileURLToPath(new URL("./install-git-hooks.mjs", import.meta.url));

// A fake runner: records each command and answers from a table.
function fake(answers) {
  const calls = [];
  const run = (command, args) => {
    calls.push([command, ...args].join(" "));
    return answers[[command, ...args].join(" ")] ?? { status: 0, stdout: "" };
  };
  return { calls, run };
}

test("skips lefthook install when core.hooksPath is set", () => {
  const lines = [];
  const { calls, run } = fake({
    "git config core.hooksPath": { status: 0, stdout: "/guards/git\n" },
  });
  assert.equal(installGitHooks({ run, log: (l) => lines.push(l) }), 0);
  assert.deepEqual(calls, ["git rev-parse --git-dir", "git config core.hooksPath"]);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /core\.hooksPath is set/);
});

test("runs plain lefthook install (no --force) when core.hooksPath is unset", () => {
  const { calls, run } = fake({ "git config core.hooksPath": { status: 1, stdout: "" } });
  assert.equal(installGitHooks({ run, log() {} }), 0);
  assert.equal(calls.at(-1), "lefthook install");
  assert.ok(!calls.some((c) => c.includes("--force")));
});

test("passes on a failure of lefthook install, and skips when lefthook is missing", () => {
  const failing = fake({
    "git config core.hooksPath": { status: 1 },
    "lefthook install": { status: 3 },
  });
  assert.equal(installGitHooks({ run: failing.run, log() {} }), 3);
  const missing = fake({
    "git config core.hooksPath": { status: 1 },
    "lefthook install": { error: new Error("ENOENT") },
  });
  assert.equal(installGitHooks({ run: missing.run, log() {} }), 0);
});

test("does nothing, and exits 0, outside a git checkout", () => {
  const { calls, run } = fake({ "git rev-parse --git-dir": { status: 128 } });
  assert.equal(installGitHooks({ run, log() {} }), 0);
  assert.deepEqual(calls, ["git rev-parse --git-dir"]);
});

test("real git: a global-style hooksPath is kept, and a non-checkout exits 0", () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "install-hooks-")));
  try {
    const repo = path.join(root, "repo");
    const guards = path.join(root, "guards");
    fs.mkdirSync(repo);
    fs.mkdirSync(guards);
    fs.writeFileSync(path.join(guards, "pre-commit"), "#!/bin/sh\n# guard\n", { mode: 0o755 });
    execFileSync("git", ["init", "-q"], { cwd: repo });
    execFileSync("git", ["config", "core.hooksPath", guards], { cwd: repo });
    const result = spawnSync("node", [script], { cwd: repo, encoding: "utf8" });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /core\.hooksPath is set/);
    assert.equal(fs.readFileSync(path.join(guards, "pre-commit"), "utf8"), "#!/bin/sh\n# guard\n");
    assert.equal(fs.existsSync(path.join(repo, ".git", "hooks", "pre-commit")), false);
    const outside = path.join(root, "tarball");
    fs.mkdirSync(outside);
    const plain = spawnSync("node", [script], { cwd: outside, encoding: "utf8" });
    assert.equal(plain.status, 0);
    assert.match(plain.stdout, /not a git checkout/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("real git: a global core.hooksPath folder does not change, and without one lefthook installs", () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "install-hooks-global-")));
  try {
    const repo = path.join(root, "repo");
    const guards = path.join(root, "guards");
    const bin = path.join(root, "bin");
    for (const directory of [repo, guards, bin]) fs.mkdirSync(directory);
    fs.writeFileSync(path.join(guards, "dispatch"), "#!/bin/sh\n# guard\n", { mode: 0o755 });
    fs.symlinkSync("dispatch", path.join(guards, "pre-commit"));
    // A stand-in for lefthook: it writes a hook where git looks for hooks, as "lefthook install" does.
    fs.writeFileSync(
      path.join(bin, "lefthook"),
      '#!/bin/sh\n[ "$*" = install ] || exit 9\necho lefthook > "$(git rev-parse --git-path hooks)/pre-commit"\n',
      { mode: 0o755 },
    );
    const globalConfig = path.join(root, "gitconfig");
    fs.writeFileSync(globalConfig, "");
    const env = {
      ...process.env,
      GIT_CONFIG_GLOBAL: globalConfig,
      GIT_CONFIG_NOSYSTEM: "1",
      PATH: `${bin}${path.delimiter}${process.env.PATH}`,
    };
    const state = () =>
      fs.readdirSync(guards).map((name) => {
        const info = fs.lstatSync(path.join(guards, name));
        return [
          name,
          info.mtimeMs,
          info.isSymbolicLink(),
          fs.readFileSync(path.join(guards, name), "utf8"),
        ];
      });
    execFileSync("git", ["init", "-q"], { cwd: repo, env });
    const hook = path.join(repo, ".git", "hooks", "pre-commit");
    fs.mkdirSync(path.dirname(hook), { recursive: true });

    execFileSync("git", ["config", "--global", "core.hooksPath", guards], { env });
    const before = state();
    const guarded = spawnSync("node", [script], { cwd: repo, env, encoding: "utf8" });
    assert.equal(guarded.status, 0, guarded.stderr);
    assert.deepEqual(state(), before);
    assert.equal(fs.existsSync(hook), false);

    execFileSync("git", ["config", "--global", "--unset", "core.hooksPath"], { env });
    const plain = spawnSync("node", [script], { cwd: repo, env, encoding: "utf8" });
    assert.equal(plain.status, 0, plain.stderr);
    assert.equal(fs.readFileSync(hook, "utf8"), "lefthook\n");
    assert.deepEqual(state(), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("package.json prepares the hooks with this script and nothing calls lefthook install directly", () => {
  const { scripts } = JSON.parse(
    fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  assert.equal(scripts.prepare, "node scripts/install-git-hooks.mjs");
  for (const [name, command] of Object.entries(scripts))
    assert.doesNotMatch(command, /lefthook/, name);
});
