import type { PluginServerContext } from "@getpaseo/plugin/server";
import { inputSchema } from "./shared/input.js";
import { createMistralVibeProvider } from "./server/provider.js";
import { discover, fetchUsage } from "./server/usage.js";

<<<<<<< HEAD
=======
const VIBE_LOCATOR_ENV_KEYS = [
  "VIBE_HOME",
  "VIBE_TOKEN_STORE",
  "VIBE_AUTH_MECHANISM",
  "VIBE_CLI_OIDC_ENABLED",
  "VIBE_CLI_OIDC_ISSUER",
  "VIBE_CLI_OIDC_CLIENT_ID",
  "VIBE_CLI_OIDC_AUDIENCE",
  "VIBE_CLI_OIDC_ORGANIZATION_ID",
  "VIBE_CLI_OIDC_WORKSPACE_ID",
] as const;

>>>>>>> refs/remotes/upstream/tags/v0.23.3
export default function contribute(server: PluginServerContext) {
  server.registerUsageSource({
    id: "mistral-vibe",
    label: "Mistral Vibe",
    icon: "icon.svg",
<<<<<<< HEAD
    providers: ["mistral-vibe"],
    input: inputSchema,
    discover: (scope) => (scope.kind === "global" ? discover() : Promise.resolve([])),
=======
    provider: "mistral-vibe",
    providers: ["mistral-vibe"],
    locatorEnvKeys: VIBE_LOCATOR_ENV_KEYS,
    input: inputSchema,
    discover: (scope) => discover(scope),
>>>>>>> refs/remotes/upstream/tags/v0.23.3
    fetch: fetchUsage,
  });
  server.registerProvider(createMistralVibeProvider());
  return () => {};
}
