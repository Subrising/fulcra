import { expect, type Page } from "@playwright/test";
import { gotoAppShell, openSettings } from "./app";

/**
 * Poses as the desktop app so Settings shows its update controls. The bridge
 * keeps the desktop settings in memory.
 */
export async function openDesktopUpdateSettings(page: Page): Promise<void> {
  const serverId = process.env.E2E_SERVER_ID;
  if (!serverId) {
    throw new Error("E2E_SERVER_ID is not set");
  }
  await page.addInitScript(
    (input: { serverId: string }) => {
      const state = {
        settings: {
          releaseChannel: "stable",
          updates: { mode: "notify" },
          notifications: { playSound: true },
          daemon: { manageBuiltInDaemon: true, keepRunningAfterQuit: true },
        } as Record<string, unknown>,
      };
      (window as unknown as { __desktopUpdates: typeof state }).__desktopUpdates = state;
      const commands: Record<string, (args: Record<string, unknown>) => unknown> = {
        desktop_daemon_status: () => ({
          serverId: input.serverId,
          status: "running",
          listen: null,
          hostname: null,
          pid: null,
          home: "",
          version: null,
          desktopManaged: true,
          error: null,
        }),
        get_desktop_settings: () => state.settings,
        patch_desktop_settings: (patch) => {
          state.settings = { ...state.settings, ...patch };
          return state.settings;
        },
        check_app_update: () => ({
          hasUpdate: false,
          readyToInstall: false,
          currentVersion: "0.21.3",
        }),
        desktop_get_runtime_info: () => ({ appVersion: "0.21.3" }),
      };
      commands.start_desktop_daemon = commands.desktop_daemon_status;
      (window as unknown as { paseoDesktop: unknown }).paseoDesktop = {
        platform: "linux",
        invoke: async (command: string, args: Record<string, unknown> = {}) =>
          commands[command]?.(args) ?? null,
        dialog: { ask: async () => true },
        getPendingOpenProject: async () => null,
        events: { on: async () => () => undefined },
      };
    },
    { serverId },
  );
  await gotoAppShell(page);
  await openSettings(page);
  await page.getByRole("button", { name: "About", exact: true }).click();
  await expect(page.getByText("App updates", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
}
