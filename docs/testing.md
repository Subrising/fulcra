# Testing

Tests prove user-visible or API-visible behavior. Work in vertical TDD slices (one test, one implementation, repeat), keep assertions deterministic (`toEqual`, no `toBeDefined` or conditional branches), and fix flaky tests instead of deleting them.

## Two test categories

1. **Unit tests with ports and adapters:** Inject external dependencies (DB, HTTP, process, clock, randomness, filesystem) and wire a typed in-memory fake. Do not use `vi.mock`, `vi.hoisted`, `vi.spyOn` on own exports, JSDOM, `@testing-library` component mounting, or the RN test renderer.
2. **Real end-to-end tests:** Real daemon, real network, and a real browser or isolated server.

## Fallible user actions

Every action that can fail must show pending, success, and actionable failure states in rendered UI. React Native Web's `Alert.alert()` is a no-op, so browser and Electron failures must use rendered UI. Failure tests assert what the user sees and can do next, not internal fields or logs.

## Packaged desktop smoke

The smoke harness is an external observer of the production launch path. Do not add a smoke-only branch to Electron main or start the daemon from the harness.

Linux CI runs on Ubuntu 24.04 twice: once with AppArmor user namespace restrictions enabled, once with user namespaces available. It tests `.deb`, AppImage (`--appimage-extract-and-run`), extracted tar, and RPM (`rpm --install --nodeps`, verifying payload and postinstall). Never `chmod 4755 chrome-sandbox` in the harness; run installers as root and launches as an ordinary user so restricted-host regressions stay visible.

```bash
PASEO_DESKTOP_SMOKE=1 PASEO_DESKTOP_SMOKE_ARTIFACT_DIR=/tmp/paseo-desktop-smoke \
  npm run build:desktop -- --publish never --linux --x64 --dir
```

### Undeclared peer dependencies break `app.asar`

`electron-builder` only walks declared production `dependencies`. A package importing a `peerDependency` passes hoisted workspace tests and then throws `ERR_MODULE_NOT_FOUND` inside `app.asar`. `packages/highlight/src/__tests__/dependency-closure.test.ts` catches this statically for `@getpaseo/highlight`. Keep web editor grammars under `packages/app/src/file-panels/source/editor/language/` (`.web` imports only), vendoring editor-extension parsers when needed.

## Desktop browser regression

On Linux, install `xvfb`, `xauth`, and `xdotool` (required for `Ctrl+W` delivery). Run:

```bash
npm run test:e2e:browser-tabs --workspace=@getpaseo/desktop
```

Set `PASEO_DESKTOP_BROWSER_PROFILES_ONLY=1` to run only the per-tab profile journey, and `PASEO_DESKTOP_BROWSER_E2E_ARTIFACT_DIR` to keep artifacts.

## File naming

| Suffix                | Purpose                                                                |
| --------------------- | ---------------------------------------------------------------------- |
| `*.test.ts(x)`        | Unit test (fast, no daemon)                                            |
| `*.posix.test.ts`     | POSIX-only unit test (skipped on Windows)                              |
| `*.browser.test.ts`   | Vitest browser mode test (Playwright, headless Chromium)               |
| `*.e2e.test.ts`       | Real-daemon E2E test                                                   |
| `*.real.e2e.test.ts`  | Real-provider E2E test (CI uses `OPENROUTER_API_KEY` only)             |
| `*.local.e2e.test.ts` | Local-only E2E test (local models, CLI logins, or non-OpenRouter APIs) |

## Real-provider tests and agent auth

Agent providers handle their own authentication. Never add auth checks, environment gates, or conditional skips to tests.

`packages/server/src/server/daemon-e2e/real-provider-test-config.ts` routes Claude, Codex, OpenCode, Pi, and OMP through `OPENROUTER_API_KEY` (the only provider secret CI permits, enforced by `scripts/ci-workflow.test.mjs`). Local-only exceptions:

- **Voice STT (`daemon-client.e2e.test.ts`):** OpenRouter expects a JSON body with base64 audio rather than the multipart upload the OpenAI SDK sends.
- **Codex MultiAgentV2:** OpenRouter rejects Codex collaboration-history items on parent follow-ups.
- **Pi and OMP:** When `~/.codex/auth.json` has tokens, those tests use that login instead of OpenRouter.

## Running tests locally

Never run full workspace test suites or the full Playwright suite locally. Run only the targeted file (`npx vitest run <path> --bail=1`) and leave broad sweeps to CI.

Playwright notes:

- Wait for Metro `/status` to return `packager-status:running` and fetch the document's scripts before running specs. Set `EXPO_UNSTABLE_HEADLESS=1` so Expo does not download the native DevTools shell into temporary homes.
- On Windows, spawn Node entrypoints through `process.execPath`, not `npx` or `.cmd` shims, and kill the process tree on teardown. The `asdf`-backed local Elixir relay stays POSIX-only.
- Tests that create projects or workspaces must delete those daemon records on close; deleting the temp directory alone leaks the record.

## Ad-hoc daemon testing

Use `createTestPaseoDaemon` and `DaemonClient` from `packages/server/src/server/test-utils/` to drive an isolated in-process daemon in tests. Never restart the main daemon on port `6767` or the dev daemon on port `6768`.

- Pass `appVersion: "0.1.45"` or newer to `DaemonClient` when testing non-legacy providers; older or missing versions hide them.
- Call `client.fetchAgents({ subscribe: {} })` when a test needs agent subscriptions; `daemon-test-context.ts` runs it automatically.
- Pass `providerOverrides` on `createTestPaseoDaemon` to override provider configuration in isolation.
- `createTestPaseoDaemon` is test-only. Executable daemon processes boot through `scripts/supervisor-entrypoint.ts` (which launches `daemon-worker.ts` and calls `createPaseoDaemon`).

<<<<<<< HEAD
## Server end-to-end tests that CI does not run

`npm run test:integration` names the server end-to-end files that CI runs. For some files it runs only the tests that its filter names. The rest starts only by hand, so nobody sees when a test goes red. In a run with main of 31 December 2026 these 28 tests were red. The files are in `packages/server/src`.

| File                                                           | Red tests | First error                                                         |
| -------------------------------------------------------------- | --------- | ------------------------------------------------------------------- |
| `server/agent/opencode-reasoning.e2e.test.ts`                  | 1         | No event from the provider                                          |
| `server/daemon-client.e2e.test.ts`                             | 7         | 4 times "Agent is archived"; voice, image upload and restore differ |
| `server/daemon-e2e/agent-basics.e2e.test.ts`                   | 1         | No answer from the provider                                         |
| `server/daemon-e2e/agent-operations.e2e.test.ts`               | 1         | The mode is empty                                                   |
| `server/daemon-e2e/checkout-ship.e2e.test.ts`                  | 1         | The base commit is not in the branch after the merge                |
| `server/daemon-e2e/git-operations.e2e.test.ts`                 | 1         | The folder is still there after archive                             |
| `server/daemon-e2e/images.e2e.test.ts`                         | 2         | No answer from the provider                                         |
| `server/daemon-e2e/terminal.e2e.test.ts`                       | 2         | The list has more fields than the test expects                      |
| `server/daemon-e2e/tool-calls.e2e.test.ts`                     | 6         | No tool call from the provider                                      |
| `server/daemon-e2e/wait-for-idle.e2e.test.ts`                  | 1         | No answer from the provider                                         |
| `server/session.create-agent-worktree-autoarchive.e2e.test.ts` | 1         | Archive is refused, because workers are live                        |
| `server/websocket-server.network-tunnel.e2e.test.ts`           | 1         | A broadcast does not come in time                                   |
| `server/workspace-same-cwd-isolation.e2e.test.ts`              | 3         | "Provider mock is not configured", and another status               |

A test that needs a provider cannot pass without a login, so its red says nothing about the product. Repair or remove a test before you add its file to CI. PR proof lists such a test as "already red on main" and does not stop.

## Agent authentication in tests
=======
## Server integration tests on Windows
>>>>>>> refs/remotes/upstream/tags/v0.23.2

CI runs the files in `test:integration:files` (`packages/server/package.json`). Ubuntu runs all of them plus `test:integration:named`; Windows runs the same list minus the `--exclude` entries in `.github/workflows/ci.yml` plus `test:integration:named:windows`.

A new file runs on Windows by default. Exclude a file only when every assertion is OS-independent WebSocket, RPC, or JSON behavior. Keep it on Windows when it covers process spawning or shutdown, PTYs, Git or worktrees, paths, file watching, or shells, when it caught a Windows-only bug, or when you are unsure.
