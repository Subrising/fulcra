import { chmodSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createTempDirSync } from "../../test-utils/temp-dir.js";
import { deleteTempGithubRepo } from "./temp-github-repo.js";

let bin: string;

function fakeGh(script: string): void {
  const file = path.join(bin, "gh");
  writeFileSync(file, `#!/bin/sh\n${script}\n`);
  chmodSync(file, 0o755);
}

beforeEach(() => {
  bin = createTempDirSync("fake-gh-");
  vi.stubEnv("PATH", `${bin}${path.delimiter}${process.env.PATH}`);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

// The fake is a shell script, which Windows cannot start as "gh".
const posixTest = test.skipIf(process.platform === "win32");

posixTest("rejects a non-temporary repository before starting gh", () => {
  fakeGh(': > "$0.started"; exit 0');
  expect(() => deleteTempGithubRepo("someone/fulcra")).toThrow(
    "someone/fulcra is not a temporary test repository",
  );
  expect(existsSync(path.join(bin, "gh.started"))).toBe(false);
});

posixTest(
  "a repository that stays on GitHub fails the clean-up with its name and the reason",
  () => {
    fakeGh('echo "HTTP 403: needs the delete_repo scope" >&2; exit 1');
    expect(() => deleteTempGithubRepo("someone/paseotmp-ship-1")).toThrow(
      /someone\/paseotmp-ship-1[\s\S]*delete_repo/,
    );
  },
);

posixTest("a deleted repository passes, and only that repository is named", () => {
  fakeGh('test "$*" = "repo delete someone/paseotmp-ship-1 --yes"');
  expect(() => deleteTempGithubRepo("someone/paseotmp-ship-1")).not.toThrow();
});
