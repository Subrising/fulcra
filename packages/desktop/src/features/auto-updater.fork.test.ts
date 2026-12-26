// The fork has no update feed. Every public entry point must stop before electron-updater.
import { describe, expect, it, vi } from "vitest";

const { autoUpdaterMock, appName } = vi.hoisted(() => ({
  appName: { value: "Orca" },
  autoUpdaterMock: {
    checkForUpdates: vi.fn(),
    downloadUpdate: vi.fn(),
    quitAndInstall: vi.fn(),
    setFeedURL: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
  },
}));

vi.mock("electron", () => ({
  app: {
    getName: () => appName.value,
    getPath: vi.fn(),
    getVersion: () => "0.22.2",
    isPackaged: true,
  },
  autoUpdater: undefined,
  BrowserWindow: { getAllWindows: () => [] },
}));
vi.mock("../settings/desktop-settings-electron.js", () => ({
  getDesktopSettingsStore: () => ({ get: async () => ({ updates: { mode: "automatic" } }) }),
}));
vi.mock("electron-updater", () => ({ autoUpdater: autoUpdaterMock }));

import { configureAppUpdateFeed } from "./app-update-feed";
import {
  checkForAppUpdate,
  downloadAndInstallUpdate,
  installAppUpdateOnQuit,
} from "./auto-updater";

const UPSTREAM_CALLS = [
  "checkForUpdates",
  "downloadUpdate",
  "quitAndInstall",
  "setFeedURL",
] as const;

// "Orca" is the name that main.ts sets; "Fulcra" is the product name.
describe.each(["Orca", "Fulcra"])("an installed app with the name %s", (name) => {
  it.each(["stable", "nightly"] as const)("never reaches a feed on %s", async (releaseChannel) => {
    appName.value = name;
    const current = { currentVersion: "0.22.2", releaseChannel };
    for (const intent of ["automatic", "manual"] as const) {
      await expect(
        checkForAppUpdate({ ...current, intent, autoDownload: true }),
      ).resolves.toMatchObject({
        hasUpdate: false,
        readyToInstall: false,
        downloading: false,
        latestVersion: "0.22.2",
        errorMessage: "This app is updated by its owner.",
      });
    }
    await expect(downloadAndInstallUpdate(current)).resolves.toEqual({
      installed: false,
      version: null,
      message: "This app is updated by its owner.",
    });
    await expect(
      installAppUpdateOnQuit({ ...current, signal: new AbortController().signal }),
    ).resolves.toBe(false);
    for (const call of UPSTREAM_CALLS) expect(autoUpdaterMock[call]).not.toHaveBeenCalled();
  });
});

describe("the update feed", () => {
  it.each(["stable", "nightly"] as const)("has no default repository on %s", (channel) => {
    const updater = {
      setFeedURL: vi.fn(),
      allowPrerelease: false,
      channel: null,
      allowDowngrade: false,
    };
    expect(() => configureAppUpdateFeed(updater, channel)).toThrow("No update feed is configured.");
    expect(updater.setFeedURL).not.toHaveBeenCalled();
  });
});
