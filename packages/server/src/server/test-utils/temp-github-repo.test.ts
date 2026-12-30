import { chmodSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { githubWatchFixture } from "../daemon-e2e/test-utils/github-watch-fixture.js";
import { createTempDirSync } from "../../test-utils/temp-dir.js";
import {
  createPrivateGithubRepo,
  hasGithubDeleteScope,
  deleteTempGithubRepo,
} from "./temp-github-repo.js";

let bin: string;

function fakeGh(script: string): void {
  const file = path.join(bin, "gh");
  writeFileSync(file, `#!/bin/sh\n${script}\n`);
  chmodSync(file, 0o755);
}

beforeEach(() => {
  bin = createTempDirSync("fake-gh-");
  vi.stubEnv("GH_HOST", "other.invalid");
  vi.stubEnv("PATH", bin);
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
  fakeGh('test "$*" = "repo delete github.com/someone/paseotmp-ship-1 --yes"');
  expect(() => deleteTempGithubRepo("someone/paseotmp-ship-1")).not.toThrow();
});

posixTest.each([
  ["exact scope", "x-oauth-scopes: repo, delete_repo, gist", 0, true],
  ["missing scope", "X-OAuth-Scopes: repo", 0, false],
  ["similar scope", "X-OAuth-Scopes: delete_repo_extra", 0, false],
  ["missing header", "HTTP/2 200 OK\\r\\n\\r\\nX-OAuth-Scopes: delete_repo", 0, false],
  ["failed request", "X-OAuth-Scopes: delete_repo", 1, false],
  ["second account only", "X-OAuth-Scopes: read:user", 0, false],
] as const)("checks the active token: %s", (_, header, status, allowed) => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") printf '${header}\\r\\n\\r\\n{}'; exit ${status} ;;
    "auth status"*) echo "Token scopes: delete_repo"; echo "Token scopes: read:user" ;;
    *) exit 1 ;;
  esac`);
  expect(hasGithubDeleteScope()).toBe(allowed);
});

posixTest("refuses repository creation without delete_repo", () => {
  fakeGh(
    'if test "$*" = "api --hostname github.com -i user"; then echo "X-OAuth-Scopes: repo"; else : > "$0.unexpected"; fi',
  );
  expect(() => createPrivateGithubRepo("ship")).toThrow(/delete_repo/);
  expect(existsSync(path.join(bin, "gh.unexpected"))).toBe(false);
});

posixTest("missing gh denies creation", () => {
  expect(hasGithubDeleteScope()).toBe(false);
});

posixTest("creates only after a confirmed scope and uses the active owner", () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo"; : > "$0.checked" ;;
    "api --hostname github.com user --jq .login") echo owner ;;
    "api --hostname github.com -X POST user/repos "*) test -f "$0.checked" ;;
    *) exit 1 ;;
  esac`);
  const repo = createPrivateGithubRepo("test");
  expect(repo.repoFullName).toBe(`owner/${repo.repoName}`);
});

posixTest("watch fixture keeps the setup failure when deletion fails", async () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo" ;;
    "api --hostname github.com user --jq .login") echo owner ;;
    "api --hostname github.com --include user/repos "*) printf 'HTTP/2 201 Created\\r\\n\\r\\n{"full_name":"owner/paseotmp-watch"}' ;;
    "repo delete github.com/owner/paseotmp-change-request-watch-"*" --yes") echo "deletion denied" >&2; exit 1 ;;
    *) echo "setup failed" >&2; exit 1 ;;
  esac`);
  await expect(githubWatchFixture(bin)).rejects.toThrow(
    /setup failed[\s\S]*owner\/paseotmp-change-request-watch-[\s\S]*deletion denied/,
  );
});

for (const maker of ["private", "watch"]) {
  posixTest.each(["success", "denied", "404"])(
    "%s after lost POST response for " + maker,
    async (outcome) => {
      fakeGh(`case "$*" in
      "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo" ;;
      "api --hostname github.com user --jq .login") echo owner ;;
      "api --hostname github.com "*"user/repos "*)
        for arg do case "$arg" in name=*) echo "\${arg#name=}" > "$0.name" ;; esac; done
        echo "response lost" >&2; exit 1 ;;
      "repo delete github.com/owner/"*" --yes")
        read name < "$0.name"
        test "$3" = "github.com/owner/$name" || exit 1
        : > "$0.deleted"
        case "${outcome}" in
          denied) echo "delete denied" >&2; exit 1 ;;
          404) echo "HTTP 404: Not Found" >&2; exit 1 ;;
        esac ;;
      *) exit 1 ;;
    esac`);
      const create = async () =>
        maker === "watch" ? githubWatchFixture(bin) : createPrivateGithubRepo("test");
      await expect(create()).rejects.toThrow(
        outcome === "denied"
          ? /response lost[\s\S]*owner\/paseotmp-[\s\S]*delete denied/
          : /^(?![\s\S]*404 Not Found)(?![\s\S]*HTTP 404)[\s\S]*response lost/,
      );
      expect(existsSync(path.join(bin, "gh.deleted"))).toBe(true);
    },
  );
}

posixTest("a rejected POST does not delete an existing repository", () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo" ;;
    "api --hostname github.com user --jq .login") echo owner ;;
    *"user/repos "*) echo "HTTP 422: already exists" >&2; exit 1 ;;
    "repo delete "*) : > "$0.deleted" ;;
  esac`);
  expect(() => createPrivateGithubRepo("test")).toThrow(/HTTP 422: already exists/);
  expect(existsSync(path.join(bin, "gh.deleted"))).toBe(false);
});
