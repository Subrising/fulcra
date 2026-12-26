import path from "node:path";
import { app, safeStorage } from "electron";
import type { DesktopCommandHandler } from "../settings/desktop-settings-commands.js";
import type { RelayIdentityStore } from "./relay-identity.js";

let store: Promise<RelayIdentityStore> | null = null;

// Loaded on the first use: the store brings zod, which the app's startup does not load.
function getElectronRelayIdentity(): Promise<RelayIdentityStore> {
  store ??= import("./relay-identity.js").then(({ createRelayIdentityStore }) =>
    createRelayIdentityStore({
      platform: process.platform,
      safeStorage,
      storePath: path.join(app.getPath("userData"), "relay-device-identity.json"),
    }),
  );
  return store;
}

// Relay device identity (FC-2): wrapped at rest in this process; the renderer migrates into it.
export function createRelayIdentityCommandHandlers(): Record<string, DesktopCommandHandler> {
  return {
    relay_identity_load: async () => (await getElectronRelayIdentity()).load(),
    relay_identity_store: async (args) => (await getElectronRelayIdentity()).store(args),
  };
}
