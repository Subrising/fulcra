<<<<<<< HEAD
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Tests must not read FULCRA_* settings from the shell that starts them.
    globalSetup: [path.resolve(__dirname, "../../scripts/vitest-global-setup.mjs")],
  },
});
=======
import { defineConfig, mergeConfig } from "vitest/config";
import rootConfig from "../../vitest.config";

export default mergeConfig(
  rootConfig,
  defineConfig({
    test: {
      // Each concurrent daemon lifecycle test boots supervisors, workers and many CLI processes.
      // On 4-CPU CI runners five at once stretch single tests to 50s of their 60s budgets.
      maxConcurrency: 3,
    },
  }),
);
>>>>>>> refs/remotes/upstream/tags/v0.21.3
