import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tmpdir } from "node:os";
import { createTempGithubRepo, hasGithubDeleteScope } from "./github-fixtures";

let bin: string;

function fakeGh(script: string): void {
  const file = path.join(bin, "gh");
  writeFileSync(file, `#!/bin/sh\n${script}\n`);
  chmodSync(file, 0o755);
}

beforeEach(() => {
  bin = mkdtempSync(path.join(tmpdir(), "fake-gh-"));
  vi.stubEnv("PATH", bin);
  vi.stubEnv("GH_HOST", "other.invalid");
  writeFileSync(path.join(bin, "git"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(bin, { recursive: true, force: true });
});

// The fake is a shell script, which Windows cannot start as "gh".
const posixTest = test.skipIf(process.platform === "win32");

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

posixTest("missing delete_repo prevents creation", async () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: repo" ;;
    "api --hostname github.com user"*) echo owner ;;
    "api --hostname github.com -X POST user/repos "*) : > "$0.created"; exit 1 ;;
  esac`);
  await expect(createTempGithubRepo({ category: "test" })).rejects.toThrow(/delete_repo/);
  expect(existsSync(path.join(bin, "gh.created"))).toBe(false);
});

posixTest("reports both setup and deletion errors", async () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo" ;;
    "api --hostname github.com user"*) echo owner ;;
    "api --hostname github.com -X POST user/repos "*) exit 0 ;;
    "auth token --hostname github.com") echo "setup failed" >&2; exit 1 ;;
    "repo delete github.com/owner/paseotmp-"*" --yes") echo "deletion denied" >&2; exit 1 ;;
    *) exit 1 ;;
  esac`);
  await expect(createTempGithubRepo({ category: "test" })).rejects.toThrow(
    /setup failed[\s\S]*owner\/paseotmp-test-[\s\S]*deletion denied/,
  );
});

posixTest("missing gh denies creation", () => {
  expect(hasGithubDeleteScope()).toBe(false);
});

posixTest("reports deletion failure after successful setup", async () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo" ;;
    "api --hostname github.com user"*) echo owner ;;
    "repo delete github.com/owner/paseotmp-"*" --yes") echo "deletion denied"; exit 1 ;;
  esac`);
  const repo = await createTempGithubRepo({ category: "test" });
  await expect(repo.cleanup()).rejects.toThrow(/owner\/paseotmp-test-[\s\S]*deletion denied/);
});

posixTest("a rejected POST does not delete an existing repository", async () => {
  fakeGh(`case "$*" in
    "api --hostname github.com -i user") echo "X-OAuth-Scopes: delete_repo" ;;
    "api --hostname github.com user --jq .login") echo owner ;;
    "api --hostname github.com -X POST user/repos "*) echo "HTTP 422: already exists" >&2; exit 1 ;;
    "repo delete "*) : > "$0.deleted" ;;
  esac`);
  await expect(createTempGithubRepo({ category: "test" })).rejects.toThrow(
    /HTTP 422: already exists/,
  );
  expect(existsSync(path.join(bin, "gh.deleted"))).toBe(false);
});
