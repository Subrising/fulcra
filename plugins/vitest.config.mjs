import { configDefaults, defineConfig, mergeConfig } from "vitest/config";
import root from "../vitest.config";

// This file must extend the root config: the plugin tests load app code that uses the `@/` alias.
export default mergeConfig(
  root,
  defineConfig({
    test: {
      // The For you tests use node:test. CI runs them with node --test.
      exclude: [...configDefaults.exclude, "fulcra-inbox/*/for-you/*.test.mjs"],
    },
  }),
);
