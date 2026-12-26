const fs = require("node:fs/promises");
const path = require("node:path");
const { withAppBuildGradle, withDangerousMod } = require("expo/config-plugins");
const { FDROID_ABI_VERSION_CODE_SUFFIXES } = require("../native-release-version");

const EXCLUDED_ANDROID_MODULES = [
  "expo-camera",
  "expo-notifications",
  "expo-dev-client",
  "expo-dev-launcher",
  "expo-dev-menu",
  "expo-dev-menu-interface",
];

// Generated from the shared suffix table so the Groovy literal can never drift
// from the version codes the F-Droid changelog filenames are derived from.
const FDROID_ABI_VERSION_CODE_ENTRIES = Object.entries(FDROID_ABI_VERSION_CODE_SUFFIXES)
  .map(([abi, suffix]) => `    "${abi}": ${suffix},`)
  .join("\n");

const FDROID_ABI_VERSION_CODE_BLOCK = `// Paseo F-Droid single-ABI version codes
def paseoAbiVersionCodes = [
${FDROID_ABI_VERSION_CODE_ENTRIES}
]
def paseoArchitectures = (findProperty("reactNativeArchitectures") ?: "")
    .toString()
    .split(",")
    .collect { it.trim() }
    .findAll { !it.isEmpty() }

if (paseoArchitectures.size() == 1) {
    def paseoAbi = paseoArchitectures[0]
    def paseoAbiVersionCode = paseoAbiVersionCodes[paseoAbi]
    if (paseoAbiVersionCode == null) {
        throw new GradleException("Unsupported Paseo Android ABI: " + paseoAbi)
    }
    android.defaultConfig.versionCode = android.defaultConfig.versionCode * 10 + paseoAbiVersionCode
}
`;

function mergeUniqueStrings(existing, additions) {
  const base = Array.isArray(existing) ? existing.filter((item) => typeof item === "string") : [];
  return [...base, ...additions.filter((item) => !base.includes(item))];
}

function configureFdroidAppBuildGradle(contents) {
  let configuredContents = contents;

  if (!configuredContents.includes("dependenciesInfo {")) {
    const androidBlock = "android {";
    if (!configuredContents.includes(androidBlock)) {
      throw new Error("Could not disable F-Droid dependency metadata in app/build.gradle");
    }

    configuredContents = configuredContents.replace(
      androidBlock,
      `${androidBlock}\n    dependenciesInfo {\n        includeInApk = false\n        includeInBundle = false\n    }`,
    );
  }

  if (!configuredContents.includes("// Paseo F-Droid single-ABI version codes")) {
    configuredContents = `${configuredContents.trimEnd()}\n\n${FDROID_ABI_VERSION_CODE_BLOCK}`;
  }

  return configuredContents;
}

<<<<<<< HEAD
// The overlay becomes Expo autolinking's project root, and local native modules are looked up in `./modules` relative
// to that root. Without an explicit nativeModulesDir the app's own modules (paseo-scroll, paseo-device-key) are never
// linked, and MainApplication's PaseoScrollPackage reference fails to compile (J9, private-preview APK).
function fdroidAutolinkingPackageJson(packageJson, projectRoot, overlayRoot) {
  const expo = packageJson.expo ?? {};
  const autolinking = expo.autolinking ?? {};
  const android = autolinking.android ?? {};
  return {
    ...packageJson,
    expo: {
      ...expo,
      autolinking: {
        ...autolinking,
        android: {
          ...android,
          buildFromSource: [".*"],
          exclude: EXCLUDED_ANDROID_MODULES,
          nativeModulesDir: path.relative(overlayRoot, path.join(projectRoot, "modules")),
        },
      },
    },
  };
}

=======
// Expo autolinking reads Android buildFromSource only from package.json at the app root.
// Write F-Droid settings into the build copy's packages/app/package.json so both builds
// keep packages/app as the single Expo root and discover ./modules without a separate root.
>>>>>>> refs/remotes/upstream/tags/v0.22.1
function withFdroidAutolinking(config) {
  config = withDangerousMod(config, [
    "android",
    async (modConfig) => {
<<<<<<< HEAD
      const projectRoot = modConfig.modRequest.projectRoot;
      const packageJsonPath = path.join(projectRoot, "package.json");
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf8"));
      const overlayRoot = path.join(modConfig.modRequest.platformProjectRoot, "fdroid-autolinking");
      const fdroidPackageJson = fdroidAutolinkingPackageJson(packageJson, projectRoot, overlayRoot);
=======
      const packageJsonPath = path.join(modConfig.modRequest.projectRoot, "package.json");
      const raw = await fs.readFile(packageJsonPath, "utf8");
      const packageJson = JSON.parse(raw);
      const expo = packageJson.expo ?? {};
      const autolinking = expo.autolinking ?? {};
      const android = autolinking.android ?? {};
      const updated = {
        ...packageJson,
        expo: {
          ...expo,
          autolinking: {
            ...autolinking,
            android: {
              ...android,
              buildFromSource: mergeUniqueStrings(android.buildFromSource, [".*"]),
              exclude: mergeUniqueStrings(android.exclude, EXCLUDED_ANDROID_MODULES),
            },
          },
        },
      };
      const nextRaw = `${JSON.stringify(updated, null, 2)}\n`;

      if (nextRaw !== raw) {
        await fs.writeFile(packageJsonPath, nextRaw);
      }
>>>>>>> refs/remotes/upstream/tags/v0.22.1

      return modConfig;
    },
  ]);

  return withAppBuildGradle(config, (modConfig) => {
    modConfig.modResults.contents = configureFdroidAppBuildGradle(modConfig.modResults.contents);
    return modConfig;
  });
}

module.exports = withFdroidAutolinking;
module.exports.fdroidAutolinkingPackageJson = fdroidAutolinkingPackageJson;
