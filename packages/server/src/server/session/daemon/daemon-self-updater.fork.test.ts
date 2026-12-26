import { expect, it, vi } from "vitest";
import { daemonSelfUpdater } from "./daemon-self-updater.js";

it.each([false, true])("never installs from npm (desktop managed: %s)", async (desktopManaged) => {
  const onProgress = vi.fn();
  const logger = { error: vi.fn(), warn: vi.fn() };
  await expect(
    daemonSelfUpdater.update({ daemonVersion: "0.22.2", desktopManaged, onProgress, logger }),
  ).resolves.toEqual({
    success: false,
    error: "This app is updated by its owner.",
    newVersion: null,
  });
  expect(onProgress).not.toHaveBeenCalled();
});
