import type { PluginRequirements } from "./messages.js";
import parse from "semver/functions/parse.js";
import validRange from "semver/ranges/valid.js";
import satisfies from "semver/functions/satisfies.js";

export function validatePluginRequirements(requirements: PluginRequirements | undefined): void {
  for (const key of ["paseo", "app"] as const) {
    const range = requirements?.[key];
    if (range !== undefined && (!range.trim() || validRange(range) === null)) {
      throw new Error(
        `Invalid requirements.${key}: ${JSON.stringify(range)}. Use an npm semver range such as ">=0.8.0".`,
      );
    }
  }
}

interface PluginCompatibilityInput {
  id: string;
  requirements?: PluginRequirements;
  version: string | null;
  runtime: "daemon" | "app";
}

export function assertPluginCompatibility(input: PluginCompatibilityInput): void {
  validatePluginRequirements(input.requirements);
  // `requirements.app` splits the plugin's requirements: `paseo` then applies to the daemon only.
  const appRange = input.runtime === "app" ? input.requirements?.app : undefined;
  // COMPAT(plugin-requirements): added in v0.8.0-beta.1; remove after 2027-03-07 once pre-0.8 plugins and catalogs are unsupported. The legacy range excludes 0.8 prereleases and their stable core.
  const range = appRange ?? input.requirements?.paseo ?? "<0.8.0";
  const version = input.version ? parse(input.version) : null;
  if (!version) {
    throw new Error(
      `Cannot check plugin "${input.id}" requirements: Fulcra ${input.runtime} version is unknown. Update the ${input.runtime}.`,
    );
  }
  const stableCore = `${version.major}.${version.minor}.${version.patch}`;
  if (satisfies(version, range) || satisfies(stableCore, range)) return;
  const action =
<<<<<<< HEAD
    input.requirements?.paseo === undefined
      ? "This plugin has no requirements.paseo and was written for the plugin API before 0.8. Ask its author to migrate it."
=======
    appRange === undefined && input.requirements?.paseo === undefined
      ? "This plugin has no requirements.paseo and targets Paseo before 0.8. Ask its author to migrate it: https://paseo.sh/docs/plugins/migration"
>>>>>>> refs/remotes/upstream/tags/v0.20.3
      : `Use a compatible plugin version or update the ${input.runtime}.`;
  const subject = appRange === undefined ? "Paseo" : "Paseo app";
  throw new Error(
<<<<<<< HEAD
    `Plugin "${input.id}" requires Fulcra ${range}. Your ${input.runtime} is ${input.version}. ${action}`,
=======
    `Plugin "${input.id}" requires ${subject} ${range}. Your ${input.runtime} is ${input.version}. ${action}`,
>>>>>>> refs/remotes/upstream/tags/v0.20.3
  );
}
