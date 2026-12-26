import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The For you tests use node:test. CI runs them with node --test.
    exclude: [...configDefaults.exclude, "fulcra-inbox/*/for-you/*.test.mjs"],
  },
});
