import path from "node:path";
import { defineConfig } from "vitest/config";

const isWindows = process.platform === "win32";
const ciMaxWorkers = isWindows ? 2 : "100%";

export default defineConfig({
  resolve: {
    alias: {
      "@server": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    // Same guard as the root config: protocol resolves through its built dist, and running
    // vitest from inside this package uses this config rather than the root one.
    globalSetup: [path.resolve(__dirname, "../../scripts/vitest-global-setup.mjs")],
    // Fake-timer suites freeze p-throttle's clock, so a real per-second cap deadlocks them.
    env: {
      PASEO_GIT_MAX_PROCESSES_PER_SECOND: "10000",
    },
    testTimeout: 30000,
    hookTimeout: 60000,
    globals: true,
    environment: "node",
    setupFiles: [path.resolve(__dirname, "./src/test-utils/vitest-setup.ts")],
    pool: "forks",
    fileParallelism: false,
<<<<<<< HEAD
    // Windows runners intermittently starve subprocess-heavy Git tests at the
    // default worker count, leaving child processes alive past their deadlines.
    maxWorkers: process.platform === "win32" ? 1 : undefined,
=======
    // On 4-CPU CI runners: non-Windows uses 100% of cores; Windows caps at 2 fork workers
    // so 2 vCPUs remain free for spawned git/daemon/ConPTY/OS I/O. CLI --maxWorkers overrides this.
    maxWorkers: process.env.CI ? ciMaxWorkers : undefined,
>>>>>>> refs/remotes/upstream/tags/v0.22.0
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.claude/**",
      "**/.dev/**",
<<<<<<< HEAD
      // Controller private-store tests require POSIX ownership and file modes.
      ...(process.platform === "win32" ? ["**/*.posix.test.ts"] : []),
=======
      ...(isWindows ? ["**/*.posix.test.ts"] : []),
>>>>>>> refs/remotes/upstream/tags/v0.22.0
    ],
  },
});
