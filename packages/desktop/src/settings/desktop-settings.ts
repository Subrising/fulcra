import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import type { AppReleaseChannel } from "../features/app-update-types.js";

export type DesktopUpdateMode = "automatic" | "notify" | "off";

export const DIGEST_MINUTES = [5, 15, 30, 60] as const;
export type DigestMinutes = (typeof DIGEST_MINUTES)[number];

export interface DesktopSettings {
  releaseChannel: AppReleaseChannel;
  updates: {
    mode: DesktopUpdateMode;
  };
  notifications: {
    playSound: boolean;
    delivery: "immediate" | "digest";
    /** How often a digest of finished sessions is shown. */
    digestMinutes: DigestMinutes;
  };
  daemon: {
    manageBuiltInDaemon: boolean;
    keepRunningAfterQuit: boolean;
    commandCentreEnabled?: boolean;
  };
}

interface DesktopSettingsPatch {
  releaseChannel?: AppReleaseChannel;
  updates?: Partial<DesktopSettings["updates"]>;
  notifications?: Partial<DesktopSettings["notifications"]>;
  daemon?: Partial<DesktopSettings["daemon"]>;
}

export interface DesktopSettingsStore {
  get(): Promise<DesktopSettings>;
  patch(patch: unknown): Promise<DesktopSettings>;
  migrateLegacyRendererSettings(legacySettings: unknown): Promise<DesktopSettings>;
}

export const DEFAULT_DESKTOP_SETTINGS: DesktopSettings = {
  releaseChannel: "stable",
  updates: {
    mode: "automatic",
  },
  notifications: {
    playSound: true,
    delivery: "immediate",
    digestMinutes: 15,
  },
  daemon: {
    // Orca connects to its existing controller; opening the app must not start Paseo.
    manageBuiltInDaemon: false,
    keepRunningAfterQuit: false,
    commandCentreEnabled: false,
  },
};

const DESKTOP_SETTINGS_FILENAME = "desktop-settings.json";

// Beta was retired for Nightly. A stored "beta" falls back to Stable, so former
// Beta users stay on Stable until they choose Nightly.
interface StoredDesktopSettings extends DesktopSettings {
  [key: string]: unknown;
}

<<<<<<< HEAD
const NotificationsSchema = z
  .looseObject({
    playSound: z.boolean().catch(DEFAULT_DESKTOP_SETTINGS.notifications.playSound),
    delivery: z
      .enum(["immediate", "digest"])
      .catch(DEFAULT_DESKTOP_SETTINGS.notifications.delivery),
    digestMinutes: z
      .union([z.literal(5), z.literal(15), z.literal(30), z.literal(60)])
      .catch(DEFAULT_DESKTOP_SETTINGS.notifications.digestMinutes),
  })
  .catch(() => ({ ...DEFAULT_DESKTOP_SETTINGS.notifications }));

const DaemonSchema = z
  .looseObject({
    commandCentreEnabled: z.boolean().catch(false),
    manageBuiltInDaemon: z.boolean().catch(DEFAULT_DESKTOP_SETTINGS.daemon.manageBuiltInDaemon),
    keepRunningAfterQuit: z.boolean().catch(DEFAULT_DESKTOP_SETTINGS.daemon.keepRunningAfterQuit),
  })
  .catch(() => ({ ...DEFAULT_DESKTOP_SETTINGS.daemon, commandCentreEnabled: false }));

const DesktopSettingsSchema = z
  .looseObject({
    releaseChannel: ReleaseChannelSchema.catch(DEFAULT_DESKTOP_SETTINGS.releaseChannel),
    notifications: NotificationsSchema,
    daemon: DaemonSchema,
  })
  .catch(() => buildDefaultSettings());

const MigrationsSchema = z
  .looseObject({
    legacyRendererSettingsImported: z.boolean().catch(false),
    daemonStopOnQuitDefaultApplied: z.boolean().catch(false),
  })
  .catch(() => ({
    legacyRendererSettingsImported: false,
    daemonStopOnQuitDefaultApplied: false,
  }));

const PersistedDocumentSchema = z
  .looseObject({
    version: z.literal(1).catch(1),
    settings: DesktopSettingsSchema,
    migrations: MigrationsSchema,
  })
  .catch(() => buildDefaultDocument());

type StoredDesktopSettings = z.output<typeof DesktopSettingsSchema>;
type PersistedDesktopSettingsDocument = z.output<typeof PersistedDocumentSchema>;
=======
interface PersistedDesktopSettingsDocument {
  version: 1;
  settings: StoredDesktopSettings;
  migrations: {
    legacyRendererSettingsImported: boolean;
    daemonStopOnQuitDefaultApplied: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}
>>>>>>> refs/remotes/upstream/tags/v0.22.0

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function coerceReleaseChannel(value: unknown): AppReleaseChannel | null {
  return value === "stable" || value === "nightly" ? value : null;
}

function coerceUpdateMode(value: unknown): DesktopUpdateMode | null {
  return value === "automatic" || value === "notify" || value === "off" ? value : null;
}

function coerceBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function parseStoredSettings(raw: unknown): StoredDesktopSettings {
  if (!isRecord(raw)) return buildDefaultSettings();
  const rawUpdates = isRecord(raw.updates) ? raw.updates : undefined;
  const rawNotifications = isRecord(raw.notifications) ? raw.notifications : undefined;
  const rawDaemon = isRecord(raw.daemon) ? raw.daemon : undefined;
  const releaseChannel =
    coerceReleaseChannel(raw.releaseChannel) ?? DEFAULT_DESKTOP_SETTINGS.releaseChannel;
  const updateMode =
    (rawUpdates ? coerceUpdateMode(rawUpdates.mode) : null) ??
    DEFAULT_DESKTOP_SETTINGS.updates.mode;
  const playSound =
    (rawNotifications ? coerceBoolean(rawNotifications.playSound) : null) ??
    DEFAULT_DESKTOP_SETTINGS.notifications.playSound;
  const manageBuiltInDaemon =
    (rawDaemon ? coerceBoolean(rawDaemon.manageBuiltInDaemon) : null) ??
    DEFAULT_DESKTOP_SETTINGS.daemon.manageBuiltInDaemon;
  const keepRunningAfterQuit =
    (rawDaemon ? coerceBoolean(rawDaemon.keepRunningAfterQuit) : null) ??
    DEFAULT_DESKTOP_SETTINGS.daemon.keepRunningAfterQuit;

  return {
    ...raw,
    releaseChannel,
    updates: {
      ...rawUpdates,
      mode: updateMode,
    },
    notifications: {
      ...rawNotifications,
      playSound,
    },
    daemon: {
      ...rawDaemon,
      manageBuiltInDaemon,
      keepRunningAfterQuit,
    },
  };
}

function parseMigrations(raw: unknown): PersistedDesktopSettingsDocument["migrations"] {
  if (!isRecord(raw)) {
    return {
      legacyRendererSettingsImported: false,
      daemonStopOnQuitDefaultApplied: false,
    };
  }
  return {
    ...raw,
    legacyRendererSettingsImported: coerceBoolean(raw.legacyRendererSettingsImported) ?? false,
    daemonStopOnQuitDefaultApplied: coerceBoolean(raw.daemonStopOnQuitDefaultApplied) ?? false,
  };
}

function parsePersistedDocument(raw: unknown): PersistedDesktopSettingsDocument {
  if (!isRecord(raw)) return buildDefaultDocument();
  return {
    ...raw,
    version: 1,
    settings: parseStoredSettings(raw.settings),
    migrations: parseMigrations(raw.migrations),
  };
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error;
}

function buildDefaultSettings(): StoredDesktopSettings {
  return {
    releaseChannel: DEFAULT_DESKTOP_SETTINGS.releaseChannel,
    updates: { ...DEFAULT_DESKTOP_SETTINGS.updates },
    notifications: { ...DEFAULT_DESKTOP_SETTINGS.notifications },
    daemon: { ...DEFAULT_DESKTOP_SETTINGS.daemon, commandCentreEnabled: false },
  };
}

function buildDefaultDocument(): PersistedDesktopSettingsDocument {
  return {
    version: 1,
    settings: buildDefaultSettings(),
    migrations: {
      legacyRendererSettingsImported: false,
      daemonStopOnQuitDefaultApplied: true,
    },
  };
}

function toDesktopSettings(stored: StoredDesktopSettings): DesktopSettings {
  return {
    releaseChannel: stored.releaseChannel,
<<<<<<< HEAD
    notifications: {
      playSound: stored.notifications.playSound,
      delivery: stored.notifications.delivery,
      digestMinutes: stored.notifications.digestMinutes,
    },
=======
    updates: { mode: stored.updates.mode },
    notifications: { playSound: stored.notifications.playSound },
>>>>>>> refs/remotes/upstream/tags/v0.22.0
    daemon: {
      manageBuiltInDaemon: stored.daemon.commandCentreEnabled || stored.daemon.manageBuiltInDaemon,
      keepRunningAfterQuit:
        stored.daemon.commandCentreEnabled || stored.daemon.keepRunningAfterQuit,
      commandCentreEnabled: stored.daemon.commandCentreEnabled,
    },
  };
}

function coerceDesktopSettingsPatch(input: unknown): DesktopSettingsPatch {
  if (!isRecord(input)) {
    return {};
  }

  const patch: DesktopSettingsPatch = {};
  const releaseChannel = coerceReleaseChannel(input.releaseChannel);
  if (releaseChannel) {
    patch.releaseChannel = releaseChannel;
  }

  if (isRecord(input.updates)) {
    const mode = coerceUpdateMode(input.updates.mode);
    if (mode) {
      patch.updates = { mode };
    }
  }

  if (isRecord(input.notifications)) {
    const notificationPatch: Partial<DesktopSettings["notifications"]> = {};
    const delivery = input.notifications.delivery;
    if (delivery === "immediate" || delivery === "digest") notificationPatch.delivery = delivery;
    const digestMinutes = input.notifications.digestMinutes;
    if (DIGEST_MINUTES.includes(digestMinutes as DigestMinutes))
      notificationPatch.digestMinutes = digestMinutes as DigestMinutes;
    const playSound = coerceBoolean(input.notifications.playSound);
    if (playSound !== null) {
      notificationPatch.playSound = playSound;
    }
    if (Object.keys(notificationPatch).length > 0) patch.notifications = notificationPatch;
  }

  if (isRecord(input.daemon)) {
    const daemonPatch: Partial<DesktopSettings["daemon"]> = {};
    const commandCentreEnabled = coerceBoolean(input.daemon.commandCentreEnabled);
    if (commandCentreEnabled !== null) daemonPatch.commandCentreEnabled = commandCentreEnabled;
    const manageBuiltInDaemon = coerceBoolean(input.daemon.manageBuiltInDaemon);
    if (manageBuiltInDaemon !== null) {
      daemonPatch.manageBuiltInDaemon = manageBuiltInDaemon;
    }
    const keepRunningAfterQuit = coerceBoolean(input.daemon.keepRunningAfterQuit);
    if (keepRunningAfterQuit !== null) {
      daemonPatch.keepRunningAfterQuit = keepRunningAfterQuit;
    }
    if (Object.keys(daemonPatch).length > 0) {
      patch.daemon = daemonPatch;
    }
  }

  return patch;
}

function pickDesktopSettingsFromLegacyRendererSettings(
  legacySettings: unknown,
): DesktopSettingsPatch {
  if (!isRecord(legacySettings)) {
    return {};
  }

  const patch: DesktopSettingsPatch = {};
  const releaseChannel = coerceReleaseChannel(legacySettings.releaseChannel);
  if (releaseChannel) {
    patch.releaseChannel = releaseChannel;
  }

  const manageBuiltInDaemon = coerceBoolean(legacySettings.manageBuiltInDaemon);
  if (manageBuiltInDaemon !== null) {
    patch.daemon = { manageBuiltInDaemon };
  }

  return patch;
}

function mergeDesktopSettings(
  current: StoredDesktopSettings,
  patch: DesktopSettingsPatch,
): StoredDesktopSettings {
  return {
    ...current,
    releaseChannel: patch.releaseChannel ?? current.releaseChannel,
    updates: { ...current.updates, ...patch.updates },
    notifications: { ...current.notifications, ...patch.notifications },
    daemon: { ...current.daemon, ...patch.daemon },
  };
}

function hasLegacyRendererOwnedPatch(patch: DesktopSettingsPatch): boolean {
  return patch.releaseChannel !== undefined || patch.daemon?.manageBuiltInDaemon !== undefined;
}

function applyDaemonStopOnQuitDefault(
  document: PersistedDesktopSettingsDocument,
): PersistedDesktopSettingsDocument {
  return {
    ...document,
    settings: {
      ...document.settings,
      daemon: {
        ...document.settings.daemon,
        keepRunningAfterQuit: DEFAULT_DESKTOP_SETTINGS.daemon.keepRunningAfterQuit,
      },
    },
    migrations: { ...document.migrations, daemonStopOnQuitDefaultApplied: true },
  };
}

export function createDesktopSettingsStore({
  userDataPath,
}: {
  userDataPath: string;
}): DesktopSettingsStore {
  const filePath = path.join(userDataPath, DESKTOP_SETTINGS_FILENAME);
  let cachedDocument: PersistedDesktopSettingsDocument | null = null;
  let operationQueue: Promise<void> = Promise.resolve();

  function enqueueOperation<T>(operation: () => Promise<T>): Promise<T> {
    const result = operationQueue.then(operation, operation);
    operationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function writeDocument(document: PersistedDesktopSettingsDocument): Promise<void> {
    await mkdir(userDataPath, { recursive: true });
    const tempFilePath = `${filePath}.tmp.${process.pid}.${randomUUID()}`;
    await writeFile(tempFilePath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
    await rename(tempFilePath, filePath);
    cachedDocument = document;
  }

  async function loadDocumentUnlocked({
    recoverUnreadable = false,
  } = {}): Promise<PersistedDesktopSettingsDocument> {
    if (cachedDocument) {
      return cachedDocument;
    }

    let document: PersistedDesktopSettingsDocument;
    try {
      const raw = await readFile(filePath, "utf8");
      document = parsePersistedDocument(JSON.parse(raw));
    } catch (error) {
      if (!recoverUnreadable && (!isNodeError(error) || error.code !== "ENOENT")) {
        throw error;
      }
      const defaults = buildDefaultDocument();
      await writeDocument(defaults);
      return defaults;
    }

    if (!document.migrations.daemonStopOnQuitDefaultApplied) {
      const migrated = applyDaemonStopOnQuitDefault(document);
      await writeDocument(migrated);
      return migrated;
    }

    cachedDocument = document;
    return document;
  }

  return {
    async get(): Promise<DesktopSettings> {
      const document = await enqueueOperation(() => loadDocumentUnlocked());
      return toDesktopSettings(document.settings);
    },

    async patch(patch: unknown): Promise<DesktopSettings> {
<<<<<<< HEAD
      const current = await loadDocument();
      const coercedPatch = coerceDesktopSettingsPatch(patch);
      // The stored quit preference remains the value to restore after disabling.
      if (current.settings.daemon.commandCentreEnabled && coercedPatch.daemon) {
        delete coercedPatch.daemon.keepRunningAfterQuit;
        delete coercedPatch.daemon.manageBuiltInDaemon;
      }
      const next = mergeDesktopSettings(current.settings, coercedPatch);
      await persistDocument({
        ...current,
        settings: next,
        migrations: {
          ...current.migrations,
          legacyRendererSettingsImported:
            current.migrations.legacyRendererSettingsImported ||
            hasLegacyRendererOwnedPatch(coercedPatch),
        },
=======
      return enqueueOperation(async () => {
        const current = await loadDocumentUnlocked();
        const coercedPatch = coerceDesktopSettingsPatch(patch);
        const next = mergeDesktopSettings(current.settings, coercedPatch);
        await writeDocument({
          ...current,
          settings: next,
          migrations: {
            ...current.migrations,
            legacyRendererSettingsImported:
              current.migrations.legacyRendererSettingsImported ||
              hasLegacyRendererOwnedPatch(coercedPatch),
          },
        });
        return toDesktopSettings(next);
>>>>>>> refs/remotes/upstream/tags/v0.22.0
      });
    },

    async migrateLegacyRendererSettings(legacySettings: unknown): Promise<DesktopSettings> {
      return enqueueOperation(async () => {
        const current = await loadDocumentUnlocked({ recoverUnreadable: true });
        if (current.migrations.legacyRendererSettingsImported) {
          return toDesktopSettings(current.settings);
        }

        const next = mergeDesktopSettings(
          current.settings,
          pickDesktopSettingsFromLegacyRendererSettings(legacySettings),
        );
        await writeDocument({
          ...current,
          settings: next,
          migrations: {
            ...current.migrations,
            legacyRendererSettingsImported: true,
          },
        });
        return toDesktopSettings(next);
      });
    },
  };
}
