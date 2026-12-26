const fs = require("node:fs");
const path = require("node:path");
const pkg = require("./package.json");
const withAndroidAsyncStorageSize = require("./plugins/with-android-async-storage-size");
const withAndroidDisableViewPreallocation = require("./plugins/with-android-disable-view-preallocation");
const withAndroidIgnoreBoldText = require("./plugins/with-android-ignore-bold-text");
const withAndroidOptionalCamera = require("./plugins/with-android-optional-camera");
const withAndroidProfileable = require("./plugins/with-android-profileable");
const withAndroidSplashWindowBackground = require("./plugins/with-android-splash-window-background");
const withAndroidTransparentNavigationBar = require("./plugins/with-android-transparent-navigation-bar");
const withFdroidAutolinking = require("./plugins/with-fdroid-autolinking");
const withPasteInput = require("./plugins/with-paste-input");
const withPersonalDeviceIos = require("./plugins/with-personal-device-ios");
const withAndroidScroll = require("./modules/paseo-scroll/app.plugin");
<<<<<<< HEAD
const { getNativeReleaseVersion } = require("./native-release-version");
const appVariant = process.env.APP_VARIANT ?? "production";
const isPrivatePreview = appVariant === "private-preview";
const isPersonalDeviceIos = process.env.ORCA_IOS_PERSONAL_DEVICE === "1";
const isFdroidBuild = isPrivatePreview || process.env.PASEO_FDROID_BUILD === "1";
const isWatchdogBuild = process.env.PASEO_WATCHDOG_BUILD === "1";
const isProfileBuild = process.env.PASEO_PROFILE_BUILD === "1";

const buildProfile = isFdroidBuild
  ? {
      androidPermissions: [
        "RECORD_AUDIO",
        "android.permission.RECORD_AUDIO",
        "android.permission.MODIFY_AUDIO_SETTINGS",
      ],
      cameraPlugins: [],
      fdroidPlugins: [withFdroidAutolinking],
      notificationPlugins: [],
    }
  : {
      androidPermissions: [
        "RECORD_AUDIO",
        "android.permission.RECORD_AUDIO",
        "android.permission.MODIFY_AUDIO_SETTINGS",
        "CAMERA",
        "android.permission.CAMERA",
      ],
      cameraPlugins: [
        [
          "expo-camera",
          {
            cameraPermission:
              "Allow $(PRODUCT_NAME) to access your camera to scan pairing QR codes.",
          },
        ],
      ],
      fdroidPlugins: [],
      notificationPlugins: [
        [
          "expo-notifications",
          {
            icon: "./assets/images/fulcra-v1/mark.png",
            color: "#20744A",
          },
        ],
      ],
    };
=======
const withAndroidDisplayMetrics = require("./modules/paseo-display-metrics/app.plugin");
const withAndroidSavedState = require("./modules/paseo-saved-state/app.plugin");
const { getAppConfigVersion } = require("./native-release-version");

function readTrimmedEnv(key) {
  const value = process.env[key];
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
>>>>>>> refs/remotes/upstream/tags/v0.22.3

function resolveSecretFile(params) {
  const fromEnv = readTrimmedEnv(params.envKey);
  if (fromEnv) {
    return fromEnv;
  }

  const fallbackAbsolutePath = path.resolve(__dirname, params.fallbackRelativePath);
  if (fs.existsSync(fallbackAbsolutePath)) {
    return params.fallbackRelativePath;
  }

  return undefined;
}

<<<<<<< HEAD
const variants = {
  "private-preview": {
    name: "Fulcra Preview",
    packageId: "dev.orca.workspace.preview",
  },
  production: {
    name: "Fulcra",
    packageId: "dev.orca.workspace",
    googleServicesFile: resolveSecretFile({
      envKey: "ORCA_GOOGLE_SERVICES_FILE_PROD",
      fallbackRelativePath: "./.secrets/orca-google-services.prod.json",
    }),
    googleServiceInfoPlist: resolveSecretFile({
      envKey: "ORCA_GOOGLE_SERVICE_INFO_PLIST_PROD",
      fallbackRelativePath: "./.secrets/Orca-GoogleService-Info.prod.plist",
    }),
  },
  development: {
    name: "Fulcra Debug",
    packageId: "dev.orca.workspace.debug",
    googleServicesFile: resolveSecretFile({
      envKey: "ORCA_GOOGLE_SERVICES_FILE_DEBUG",
      fallbackRelativePath: "./.secrets/orca-google-services.debug.json",
    }),
    googleServiceInfoPlist: resolveSecretFile({
      envKey: "ORCA_GOOGLE_SERVICE_INFO_PLIST_DEBUG",
      fallbackRelativePath: "./.secrets/Orca-GoogleService-Info.debug.plist",
    }),
  },
};

const variant = variants[appVariant] ?? variants.production;
const nativeReleaseVersion = getNativeReleaseVersion(
  pkg.version,
  process.env.FULCRA_DISPLAY_VERSION,
);
=======
function resolveBuildProfile(isFdroidBuild) {
  if (isFdroidBuild) {
    return {
      androidPermissions: [
        "RECORD_AUDIO",
        "android.permission.RECORD_AUDIO",
        "android.permission.MODIFY_AUDIO_SETTINGS",
      ],
      cameraPlugins: [],
      fdroidPlugins: [withFdroidAutolinking],
      notificationPlugins: [],
    };
  }

  return {
    androidPermissions: [
      "RECORD_AUDIO",
      "android.permission.RECORD_AUDIO",
      "android.permission.MODIFY_AUDIO_SETTINGS",
      "CAMERA",
      "android.permission.CAMERA",
    ],
    cameraPlugins: [
      [
        "expo-camera",
        {
          cameraPermission: "Allow $(PRODUCT_NAME) to access your camera to scan pairing QR codes.",
        },
      ],
    ],
    fdroidPlugins: [],
    notificationPlugins: [
      [
        "expo-notifications",
        {
          icon: "./assets/images/notification-icon.png",
          color: "#20744A",
        },
      ],
    ],
  };
}
>>>>>>> refs/remotes/upstream/tags/v0.22.3

function resolveVariant(appVariant, isAndroidNightly) {
  if (isAndroidNightly) {
    return {
      name: "Paseo Nightly",
      packageId: "sh.paseo.nightly",
      googleServicesFile: resolveSecretFile({
        envKey: "GOOGLE_SERVICES_FILE_NIGHTLY",
        fallbackRelativePath: "./.secrets/google-services.nightly.json",
      }),
      googleServiceInfoPlist: undefined,
    };
  }

  const variants = {
    production: {
      name: "Paseo",
      packageId: "sh.paseo",
      googleServicesFile: resolveSecretFile({
        envKey: "GOOGLE_SERVICES_FILE_PROD",
        fallbackRelativePath: "./.secrets/google-services.prod.json",
      }),
      googleServiceInfoPlist: resolveSecretFile({
        envKey: "GOOGLE_SERVICE_INFO_PLIST_PROD",
        fallbackRelativePath: "./.secrets/GoogleService-Info.prod.plist",
      }),
    },
    development: {
      name: "Paseo Debug",
      packageId: "sh.paseo.debug",
      googleServicesFile: resolveSecretFile({
        envKey: "GOOGLE_SERVICES_FILE_DEBUG",
        fallbackRelativePath: "./.secrets/google-services.debug.json",
      }),
      googleServiceInfoPlist: resolveSecretFile({
        envKey: "GOOGLE_SERVICE_INFO_PLIST_DEBUG",
        fallbackRelativePath: "./.secrets/GoogleService-Info.debug.plist",
      }),
    },
  };

  return variants[appVariant] ?? variants.production;
}

module.exports = ({ config } = {}) => {
  const appVariant = process.env.APP_VARIANT ?? "production";
  const isFdroidBuild = process.env.PASEO_FDROID_BUILD === "1";
  const isWatchdogBuild = process.env.PASEO_WATCHDOG_BUILD === "1";
  const isProfileBuild = process.env.PASEO_PROFILE_BUILD === "1";
  const isIosNightly = process.env.PASEO_IOS_NIGHTLY === "1";
  const isAndroidNightly = process.env.PASEO_ANDROID_NIGHTLY === "1";
  const isMobileNightly = isIosNightly || isAndroidNightly;

  const nightlyVersionInput = isMobileNightly
    ? (readTrimmedEnv("PASEO_NIGHTLY_VERSION") ?? config?.version ?? pkg.version)
    : (config?.version ?? pkg.version);
  const nightlyCommit = readTrimmedEnv("PASEO_NIGHTLY_COMMIT");

  const buildProfile = resolveBuildProfile(isFdroidBuild);
  const variant = resolveVariant(appVariant, isAndroidNightly);
  const appConfigVersion = getAppConfigVersion(nightlyVersionInput, {
    iosNightly: isIosNightly,
    androidNightly: isAndroidNightly,
  });

  return {
    name: variant.name,
<<<<<<< HEAD
    slug: "orca",
    version: nativeReleaseVersion.appVersion,
=======
    slug: "voice-mobile",
    version: appConfigVersion.version,
>>>>>>> refs/remotes/upstream/tags/v0.22.3
    orientation: "default",
    icon: "./assets/images/fulcra-v1/icon.png",
    // `fulcra` carries sign-in return links (fulcra://oauth/<flowId>, CONTRACTS §7.2); `orca` stays for existing links.
    scheme: ["orca", "fulcra"],
    userInterfaceStyle: isPrivatePreview ? "dark" : "automatic",
    newArchEnabled: true,
    ios: {
      icon: "./assets/images/Paseo.icon",
      supportsTablet: true,
      infoPlist: {
        NSMicrophoneUsageDescription: "This app needs access to the microphone for voice commands.",
        NSFaceIDUsageDescription:
          "Fulcra uses Face ID to confirm that you are the one answering a decision on this device.",
        ITSAppUsesNonExemptEncryption: false,
      },
      bundleIdentifier: isPersonalDeviceIos
        ? process.env.ORCA_IOS_BUNDLE_IDENTIFIER || variant.packageId
        : variant.packageId,
      ...(variant.googleServiceInfoPlist
        ? { googleServicesFile: variant.googleServiceInfoPlist }
        : {}),
      ...(appConfigVersion.native?.iosBuildNumber
        ? { buildNumber: appConfigVersion.native.iosBuildNumber }
        : {}),
    },
    android: {
      adaptiveIcon: {
<<<<<<< HEAD
        foregroundImage: "./assets/images/fulcra-v1/adaptive-foreground.png",
        backgroundColor: "#181B1A",
=======
        backgroundColor: "#000000",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      softwareKeyboardLayoutMode: "resize",
      // Allow HTTP connections for local network hosts (required for release builds)
      usesCleartextTraffic: true,
      permissions: buildProfile.androidPermissions,
      ...(isFdroidBuild ? { blockedPermissions: ["android.permission.CAMERA"] } : {}),
      package: variant.packageId,
      ...(appConfigVersion.native?.androidVersionCode != null
        ? { versionCode: appConfigVersion.native.androidVersionCode }
        : {}),
      ...(variant.googleServicesFile ? { googleServicesFile: variant.googleServicesFile } : {}),
    },
    web: {
      output: "single",
      favicon: "./assets/images/fulcra-v1/icon.png",
    },
    autolinking: {
      searchPaths: ["../../node_modules", "./node_modules"],
    },
    plugins: [
      "./modules/paseo-hardware-keyboard/app.plugin",
      "expo-router",
      withPasteInput,
      withAndroidScroll,
      withAndroidDisplayMetrics,
      withAndroidSavedState,
      withAndroidDisableViewPreallocation,
      withAndroidIgnoreBoldText,
      [withAndroidAsyncStorageSize, 64],
      ...buildProfile.cameraPlugins,
      withAndroidOptionalCamera,
      [
        "expo-image-picker",
        {
          photosPermission: "Allow $(PRODUCT_NAME) to attach photos to your chats.",
          cameraPermission: "Allow $(PRODUCT_NAME) to take photos to attach to your chats.",
        },
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/images/fulcra-v1/icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#181B1A",
          dark: {
            backgroundColor: "#000000",
          },
        },
      ],
<<<<<<< HEAD
      ...(isPersonalDeviceIos ? [] : buildProfile.notificationPlugins),
=======
      withAndroidSplashWindowBackground,
      withAndroidTransparentNavigationBar,
      ...buildProfile.notificationPlugins,
>>>>>>> refs/remotes/upstream/tags/v0.22.3
      "expo-audio",
      [
        "expo-gradle-jvmargs",
        {
          xmx: "4096m",
          maxMetaspace: "1024m",
        },
      ],
      [
        "expo-build-properties",
        {
          ios: { enableSceneSupport: true },
          android: {
            minSdkVersion: 29,
            kotlinVersion: "2.1.20",
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            // Allow HTTP connections for local network hosts in release builds
            usesCleartextTraffic: true,
          },
        },
      ],
      ...buildProfile.fdroidPlugins,
      ...(isProfileBuild || isWatchdogBuild ? [withAndroidProfileable] : []),
      ...(isPersonalDeviceIos ? [withPersonalDeviceIos] : []),
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
      autolinkingModuleResolution: true,
    },
    extra: {
      fdroidBuild: isFdroidBuild,
      profileBuild: isProfileBuild,
      watchdogBuild: isWatchdogBuild,
      ...(appConfigVersion.nightlyVersion
        ? { nightlyVersion: appConfigVersion.nightlyVersion }
        : {}),
      ...(nightlyCommit ? { nightlyCommit } : {}),
      diagnosticRevision: process.env.PASEO_DIAGNOSTIC_REVISION,
      diagnosticBuildTime: process.env.PASEO_DIAGNOSTIC_BUILD_TIME,
      router: {},
    },
<<<<<<< HEAD
  },
=======
    owner: "getpaseo",
  };
>>>>>>> refs/remotes/upstream/tags/v0.22.3
};
