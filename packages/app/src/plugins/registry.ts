// FULCRA(trusted-bundle): configured routing preserves verified bundle/principal/lifetime admission.
import {
  controllerPluginIdFromTrustedReports,
  LEGACY_CONTROLLER_PLUGIN_ID,
  reportedControllerPluginId,
} from "@getpaseo/protocol/bundled-controller";
import { isPluginBundleTrusted, PLUGIN_TRUST_EXPLANATION } from "./bundle-trust";
import { PluginTranslationRuntime } from "@getpaseo/plugin/client/host";
import { i18n } from "@/i18n/i18next";
import type { AudioEngine } from "@/audio";
import { useMemo, useSyncExternalStore } from "react";
import { QueryClient } from "@tanstack/react-query";
import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import { assertPluginCompatibility } from "@getpaseo/protocol/plugin-requirements";
import { resolveAppVersion } from "@/utils/app-version";
import { createPluginClientRuntime } from "./client-runtime";
import {
  createMutableServerChannel,
  createServerPaseoApi,
  createServerPluginInvoke,
  type MutableServerChannel,
  type ServerChannel,
} from "./server-channel";
import { createPluginSubscribe } from "./subscriptions";
import { runPluginClientBundle } from "./evaluate";
<<<<<<< HEAD
import type { InstalledPlugin, UntrustedPlugin } from "./types";
import { PluginReconnectState } from "./reconnect-state";
import { IntercomSettingsSection } from "@/screens/settings/intercom-section";
import {
  activeConnectionOfClient,
  CommandCentreNeedsDirectConnectionError,
  needsDirectConnection,
} from "./command-centre-connection";

type TrustedCatalogPlugins = Awaited<
  ReturnType<DaemonClient["getPluginCatalog"]>
>["trustedPlugins"];
export type HostInputPolicy = "unknown" | "owner-controls-required" | "standalone";
function catalogInputPolicy(trustedPlugins: TrustedCatalogPlugins): HostInputPolicy {
  if (trustedPlugins === undefined) return "unknown";
  return trustedPlugins.some((plugin) => plugin.hooks.includes("input"))
    ? "owner-controls-required"
    : "standalone";
}

type CatalogPlugin = Awaited<ReturnType<DaemonClient["getPluginCatalog"]>>["plugins"][number];
=======
import { pluginExecutionApprovals } from "./execution-approval";
import type { InstalledPlugin } from "./types";

type CatalogPlugin = Awaited<ReturnType<DaemonClient["getPluginCatalog"]>>[number];
export type PluginCatalogStatus = "loading" | "ready" | "error";
>>>>>>> refs/remotes/upstream/tags/v0.21.1

export class PluginRegistry {
  private readonly reconnectState = new PluginReconnectState();
  private readonly byHost = new Map<string, InstalledPlugin[]>();
  private readonly listeners = new Set<() => void>();
  private snapshot: InstalledPlugin[] = [];
  private readonly untrusted = new Map<string, UntrustedPlugin>();
  private untrustedSnapshot: UntrustedPlugin[] = [];
  private readonly disposed = new WeakSet<InstalledPlugin>();
  // FU-407: one client per host and plugin for the life of the app. A new client per install left
  // one query cache (and its fleet payload) behind for every reinstall while sidebar rows were mounted.
  private readonly queryClients = new Map<string, QueryClient>();
  private readonly evaluationErrors = new Map<string, string>();
<<<<<<< HEAD
  // Hosts whose catalog question has been answered, however it was answered: loaded, declared
  // unsupported, or asked and failed. Routing needs "we do not know yet" to be distinct from
  // "there is nothing", and it must not stay unknown forever on a host that will never reply.
  private readonly catalogSettled = new Set<string>();
  // Metadata is about a particular live catalog, not an evaluated UI bundle or a host label.
  private readonly hostInputPolicies = new Map<
    string,
    { client: DaemonClient; trustedPlugins: TrustedCatalogPlugins }
  >();
  /** The client each host's installations were bound to; their Paseo API and RPCs call it. */
  private readonly clientByHost = new Map<string, DaemonClient>();
=======
  private readonly catalogStatuses = new Map<string, PluginCatalogStatus>();
  /** Server-anchored transport per host; outlives DaemonClient disconnects and swaps. */
  private readonly channels = new Map<string, ServerChannel>();
  private readonly directChannels = new Map<string, MutableServerChannel>();
>>>>>>> refs/remotes/upstream/tags/v0.21.1

  constructor(
    private readonly dependencies: {
      localeSource: import("@getpaseo/plugin/client/host").PluginLocaleSource;
      version: string | null;
      createRuntime: typeof createPluginClientRuntime;
      /**
       * Checks whether `(serverId, pluginId)` is approved to evaluate client code.
       * Required so no caller can omit the gate; pass `null` only in unit tests that
       * exercise unrelated registry mechanics.
       */
      isExecutionApproved: ((serverId: string, pluginId: string) => boolean) | null;
    },
  ) {}

  isCompatible(entry: Pick<CatalogPlugin, "id" | "requirements">): boolean {
    try {
      assertPluginCompatibility({ ...entry, version: this.dependencies.version, runtime: "app" });
      return true;
    } catch {
      return false;
    }
  }

  private isAllowed(serverId: string, pluginId: string): boolean {
    return this.dependencies.isExecutionApproved === null
      ? true
      : this.dependencies.isExecutionApproved(serverId, pluginId);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): InstalledPlugin[] => this.snapshot;
  getUntrustedSnapshot = (): UntrustedPlugin[] => this.untrustedSnapshot;

  isCatalogSettled(serverId: string): boolean {
    return this.catalogSettled.has(serverId);
  }

  markCatalogSettled(serverId: string): void {
    if (this.catalogSettled.has(serverId)) return;
    this.catalogSettled.add(serverId);
    this.publish();
  }

  getHostInputPolicy(serverId: string, client: DaemonClient | null): HostInputPolicy {
    const current = this.hostInputPolicies.get(serverId);
    return client && current?.client === client
      ? catalogInputPolicy(current.trustedPlugins)
      : "unknown";
  }

  clearHostInputPolicy(serverId: string, client: DaemonClient): void {
    if (this.hostInputPolicies.get(serverId)?.client !== client) return;
    this.hostInputPolicies.delete(serverId);
    this.publish();
  }

  /** The bundled controller this host is configured with (legacy ID until its catalog arrives). */
  controllerPluginId(serverId: string): string {
    return controllerPluginIdFromTrustedReports(
      this.hostInputPolicies.get(serverId)?.trustedPlugins,
    );
  }

  /** The controller this host's catalog actually reports; null before its catalog or without one. */
  reportedControllerPluginId(serverId: string): string | null {
    return reportedControllerPluginId(this.hostInputPolicies.get(serverId)?.trustedPlugins);
  }

  /** Whether any connected host is configured with this controller ID (presentation only). */
  isControllerPluginId(pluginId: string): boolean {
    if (pluginId === LEGACY_CONTROLLER_PLUGIN_ID) return true;
    for (const serverId of this.hostInputPolicies.keys())
      if (this.controllerPluginId(serverId) === pluginId) return true;
    return false;
  }

  getEvaluationError(serverId: string, pluginId: string): string | undefined {
    return this.evaluationErrors.get(`${serverId}/${pluginId}`);
  }

<<<<<<< HEAD
  // oxlint-disable-next-line complexity -- FULCRA: upstream body plus the named core patch seams; split on the next upstream merge.
=======
  getCatalogStatus(serverId: string): PluginCatalogStatus {
    return this.catalogStatuses.get(serverId) ?? "loading";
  }

  setCatalogStatus(serverId: string, status: PluginCatalogStatus): void {
    if (this.catalogStatuses.get(serverId) === status) return;
    this.catalogStatuses.set(serverId, status);
    for (const listener of this.listeners) listener();
  }

  private resolveHostChannel(
    serverId: string,
    options: { client?: DaemonClient; channel?: ServerChannel },
  ): ServerChannel {
    if (options.channel) {
      const existingDirect = this.directChannels.get(serverId);
      if (existingDirect) {
        existingDirect.dispose();
        this.directChannels.delete(serverId);
      }
      this.channels.set(serverId, options.channel);
      return options.channel;
    }
    let direct = this.directChannels.get(serverId);
    if (!direct) {
      direct = createMutableServerChannel(serverId, options.client ?? null);
      this.directChannels.set(serverId, direct);
      this.channels.set(serverId, direct);
    } else if (options.client !== undefined) {
      direct.setClient(options.client);
    }
    return direct;
  }

>>>>>>> refs/remotes/upstream/tags/v0.21.1
  installCatalog(
    serverId: string,
    catalog: CatalogPlugin[],
    options: {
      replacePluginId?: string;
<<<<<<< HEAD
      client: DaemonClient;
      trustedPlugins?: TrustedCatalogPlugins;
      // FULCRA(plugin-host): optional so a catalog can install where no audio engine is mounted.
      audio?: Pick<AudioEngine, "play">;
=======
      client?: DaemonClient;
      channel?: ServerChannel;
      audio: Pick<AudioEngine, "play">;
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    },
  ): boolean {
    const priorPolicy = this.hostInputPolicies.get(serverId);
    const policyChanged =
      !priorPolicy ||
      priorPolicy.client !== options.client ||
      JSON.stringify(priorPolicy.trustedPlugins) !== JSON.stringify(options.trustedPlugins);
    this.hostInputPolicies.set(serverId, {
      client: options.client,
      trustedPlugins: options.trustedPlugins,
    });
    const previous = this.byHost.get(serverId) ?? [];
    const previousUntrustedKey = JSON.stringify([...this.untrusted.values()]);
    const previousUntrusted = new Map(this.untrusted);
    for (const [key, item] of this.untrusted)
      if (item.serverId === serverId) this.untrusted.delete(key);
    for (const entry of catalog) {
      if (!entry.clientBundle || isPluginBundleTrusted(entry)) continue;
      const key = `${serverId}/${entry.id}`;
      // FULCRA(plugin-host): a refused bundle is never evaluated; say so, or the plugin just seems missing.
      console.warn(`[Plugins] Bundle not trusted, not evaluated: ${key}`);
      const prior = previous.find((plugin) => plugin.id === entry.id) ?? previousUntrusted.get(key);
      // Keep only safe presentation fields from previously verified contributions. Never inspect/eval refused code.
      const priorItems =
        prior && "untrusted" in prior ? prior.sidebarItems : prior?.legacySidebarItems;
      const sidebarItems = priorItems?.map(({ id, title, icon, surface }) => ({
        id,
        title,
        icon,
        surface,
      }));
      this.untrusted.set(key, {
        id: entry.id,
        serverId,
        untrusted: true,
        sidebarItems: sidebarItems?.length
          ? sidebarItems
          : [
              {
                id: entry.id === this.controllerPluginId(serverId) ? "organization" : "untrusted",
                title: entry.id === this.controllerPluginId(serverId) ? "Command Centre" : entry.id,
                icon: "ShieldAlert",
                surface: "untrusted",
              },
            ],
      });
    }

    const previousErrors = this.hostEvaluationErrors(serverId);
    const channel = this.resolveHostChannel(serverId, options);
    const previousTimelineBundles = previous
      .filter((plugin) => plugin.timelineTransformers.length > 0)
      .map((plugin) => `${plugin.id}\0${plugin.clientBundle}`);
    const preserved = catalog.flatMap((entry) => {
<<<<<<< HEAD
      if (!sameClient || !isPluginBundleTrusted(entry)) return [];
=======
      if (!this.isAllowed(serverId, entry.id)) return [];
>>>>>>> refs/remotes/upstream/tags/v0.21.1
      const existing = previous.find(
        (plugin) =>
          plugin.id !== options.replacePluginId &&
          plugin.id === entry.id &&
          plugin.clientBundle === entry.clientBundle &&
          plugin.requirements?.paseo === entry.requirements?.paseo &&
          plugin.requirements?.app === entry.requirements?.app,
      );
      return existing ? [existing] : [];
    });
    const removed = previous.filter((plugin) => !preserved.includes(plugin));
    if (removed.length > 0) {
      this.byHost.set(serverId, preserved);
      this.publish();
      for (const plugin of removed) this.dispose(plugin);
    }
<<<<<<< HEAD
    const installed = catalog.flatMap((entry) => {
      const key = `${serverId}/${entry.id}`;
      let installation: InstalledPlugin | undefined;
      try {
        if (!entry.clientBundle) return [];
        if (!isPluginBundleTrusted(entry)) throw Error(PLUGIN_TRUST_EXPLANATION);
        assertPluginCompatibility({ ...entry, version: this.dependencies.version, runtime: "app" });
        const existing = preserved.find(
          (plugin) => plugin.id === entry.id && plugin.clientBundle === entry.clientBundle,
        );
        if (existing) {
          this.evaluationErrors.delete(key);
          return [existing];
        }
        const client = options.client;
        installation = {
          lifetime: new AbortController(),
          locale: this.dependencies.localeSource.getLocale(),
          i18n: new PluginTranslationRuntime(this.dependencies.localeSource),
          paseo: createPaseoApi(client),
          invoke: (method, input) =>
            // L46: never send a Command Centre read the relay cannot authenticate; say why instead.
            needsDirectConnection(entry.id, activeConnectionOfClient(client), client, method)
              ? Promise.reject(new CommandCentreNeedsDirectConnectionError())
              : client.invokePluginRpc(entry.id, method, input),
          id: entry.id,
          serverId,
          clientBundle: entry.clientBundle,
          requirements: entry.requirements,
          queryClient: this.queryClientFor(key),
          cleanup: () => undefined,
          surfaces: [],
          settingsScreens: [],
          sidebarItems: { header: [], footer: [] },
          legacySidebarItems: [],
          filePanels: [],
          workspacePanels: [],
          commandCenterItems: [],
          clientSlashCommands: [],
          attachmentSources: [],
          themes: [],
          timelineTransformers: [],
          timelineRenderers: [],
        };
        if (entry.id !== options.replacePluginId) {
          this.reconnectState.restore(
            serverId,
            entry.id,
            entry.clientBundle,
            entry.requirements?.paseo,
            installation.queryClient,
          );
        }
        const unsubscribeTranslations = installation.i18n.subscribe(() => this.publish());
        installation.lifetime.signal.addEventListener("abort", unsubscribeTranslations, {
          once: true,
        });
        const runtime = this.dependencies.createRuntime(
          installation,
          options.audio ?? SILENT_AUDIO,
        );
        const evaluated = runPluginClientBundle(entry.id, entry.clientBundle, runtime, () =>
          this.publish(),
        );
        Object.assign(installation, evaluated);
        // App-owned screen uses this already verified host/plugin RPC boundary; it grants no owner rights.
        if (
          entry.id === this.controllerPluginId(serverId) &&
          !installation.settingsScreens.some((screen) => screen.id === "intercom")
        ) {
          installation.settingsScreens = [
            ...installation.settingsScreens,
            {
              id: "intercom",
              title: "Intercom",
              icon: "MessagesSquare",
              Component: IntercomSettingsSection,
            },
          ];
        }
        const paseo = installation.paseo;
        installation.cleanup = async () => {
          const results = await Promise.allSettled([paseo.dispose(), evaluated.cleanup()]);
          const failures = results.filter((result) => result.status === "rejected");
          if (failures.length)
            throw new AggregateError(
              failures.map((result) => result.reason),
              "Plugin cleanup failed",
            );
        };
        this.evaluationErrors.delete(key);
        return [installation];
      } catch (error) {
        installation?.lifetime.abort();
        installation?.i18n.dispose();
        void installation?.paseo
          .dispose()
          .catch((failure) => console.warn(`[Plugins] API cleanup failed for ${key}`, failure));
        this.evaluationErrors.set(key, error instanceof Error ? error.message : String(error));
        console.warn(`[Plugins] Failed to evaluate ${serverId}/${entry.id}`, error);
        return [];
      }
    });
=======
    const installed = catalog.flatMap((entry) =>
      this.installPlugin({
        serverId,
        entry,
        preserved,
        channel,
        audio: options.audio,
      }),
    );
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    const configuredIds = new Set(catalog.map((entry) => entry.id));
    for (const key of this.evaluationErrors.keys()) {
      if (key.startsWith(`${serverId}/`) && !configuredIds.has(key.slice(serverId.length + 1))) {
        this.evaluationErrors.delete(key);
      }
    }
    this.reconnectState.removeHost(serverId);
    this.byHost.set(serverId, installed);
    const wasSettled = this.catalogSettled.has(serverId);
    this.catalogSettled.add(serverId);
    // An unchanged catalog keeps the snapshot, so timeline projections cached against the
    // installed transformers stay valid across a reconnect.
    const unchanged =
      wasSettled &&
      installed.length === previous.length &&
      installed.every((plugin, index) => plugin === previous[index]) &&
      this.hostEvaluationErrors(serverId) === previousErrors &&
      !policyChanged &&
      JSON.stringify([...this.untrusted.values()]) === previousUntrustedKey;
    if (!unchanged) this.publish();
    const installedTimelineBundles = installed
      .filter((plugin) => plugin.timelineTransformers.length > 0)
      .map((plugin) => `${plugin.id}\0${plugin.clientBundle}`);
    return (
      previousTimelineBundles.length !== installedTimelineBundles.length ||
      previousTimelineBundles.some((bundle, index) => bundle !== installedTimelineBundles[index])
    );
  }

<<<<<<< HEAD
  suspendHost(serverId: string): void {
    // Disconnected: whatever we knew is torn down and nothing will arrive until reconnect.
    this.catalogSettled.delete(serverId);
    for (const plugin of this.byHost.get(serverId) ?? []) {
      this.reconnectState.save(
        serverId,
        plugin.id,
        plugin.clientBundle,
        plugin.requirements?.paseo,
        plugin.queryClient,
      );
    }
    this.teardownHost(serverId);
  }

  removeHost(serverId: string): void {
    this.reconnectState.removeHost(serverId);
    // Plugins are unsupported here. That is an answer, not a pending one.
    this.catalogSettled.add(serverId);
    this.teardownHost(serverId);
    for (const [key, client] of this.queryClients) {
      if (!key.startsWith(`${serverId}/`)) continue;
      client.clear();
      this.queryClients.delete(key);
    }
  }

  private teardownHost(serverId: string): void {
    const removedPolicy = this.hostInputPolicies.delete(serverId);
    let removedUntrusted = false;
    for (const [key, item] of this.untrusted)
      if (item.serverId === serverId) {
        this.untrusted.delete(key);
        this.evaluationErrors.delete(key);
        removedUntrusted = true;
      }
    const installed = this.byHost.get(serverId);
    if (!installed) {
      if (removedUntrusted || removedPolicy) this.publish();
=======
  /** Disposes any active installations for `serverId` that are no longer approved (e.g. blocked offline). */
  pruneDisallowed(serverId: string): void {
    const previous = this.byHost.get(serverId);
    if (!previous || previous.length === 0) return;
    const kept = previous.filter((plugin) => this.isAllowed(serverId, plugin.id));
    const removed = previous.filter((plugin) => !this.isAllowed(serverId, plugin.id));
    if (removed.length === 0) return;
    for (const plugin of removed) {
      this.evaluationErrors.delete(`${serverId}/${plugin.id}`);
    }
    this.byHost.set(serverId, kept);
    this.publish();
    for (const plugin of removed) this.dispose(plugin);
  }

  removeHost(serverId: string): void {
    const hadCatalog = this.catalogStatuses.delete(serverId);
    const installed = this.byHost.get(serverId);
    if (!installed) {
      this.directChannels.get(serverId)?.dispose();
      this.directChannels.delete(serverId);
      this.channels.delete(serverId);
      if (hadCatalog) {
        for (const listener of this.listeners) listener();
      }
>>>>>>> refs/remotes/upstream/tags/v0.21.1
      return;
    }
    for (const plugin of installed) this.dispose(plugin);
    for (const key of this.evaluationErrors.keys()) {
      if (key.startsWith(`${serverId}/`)) this.evaluationErrors.delete(key);
    }
    this.byHost.delete(serverId);
    this.directChannels.get(serverId)?.dispose();
    this.directChannels.delete(serverId);
    this.channels.delete(serverId);
    this.publish();
  }

<<<<<<< HEAD
  private queryClientFor(key: string): QueryClient {
    let client = this.queryClients.get(key);
    if (!client) {
      client = new QueryClient();
      this.queryClients.set(key, client);
    }
    return client;
=======
  // Keep the closures for one installation out of the scope that holds the previous catalog.
  private installPlugin({
    serverId,
    entry,
    preserved,
    channel,
    audio,
  }: {
    serverId: string;
    entry: CatalogPlugin;
    preserved: InstalledPlugin[];
    channel: ServerChannel;
    audio: Pick<AudioEngine, "play">;
  }): InstalledPlugin[] {
    const key = `${serverId}/${entry.id}`;
    let installation: InstalledPlugin | undefined;
    try {
      if (!entry.clientBundle) return [];
      assertPluginCompatibility({ ...entry, version: this.dependencies.version, runtime: "app" });
      if (!this.isAllowed(serverId, entry.id)) {
        this.evaluationErrors.delete(key);
        return [];
      }
      const existing = preserved.find(
        (plugin) => plugin.id === entry.id && plugin.clientBundle === entry.clientBundle,
      );
      if (existing) {
        this.evaluationErrors.delete(key);
        return [existing];
      }
      const lifetime = new AbortController();
      installation = {
        lifetime,
        locale: this.dependencies.localeSource.getLocale(),
        i18n: new PluginTranslationRuntime(this.dependencies.localeSource),
        paseo: createServerPaseoApi({ channel, signal: lifetime.signal }),
        invoke: createServerPluginInvoke({
          channel,
          pluginId: entry.id,
          lifetime: lifetime.signal,
        }),
        subscribe: createPluginSubscribe({
          channel,
          pluginId: entry.id,
          lifetime: lifetime.signal,
        }),
        id: entry.id,
        serverId,
        clientBundle: entry.clientBundle,
        requirements: entry.requirements,
        queryClient: new QueryClient(),
        cleanup: () => undefined,
        surfaces: [],
        settingsScreens: [],
        sidebarViews: [],
        sidebarItems: { header: [], footer: [] },
        legacySidebarItems: [],
        workspaceRowBadgeItems: [],
        filePanels: [],
        composerItems: [],
        composerPillItems: [],
        newWorkspaceItems: [],
        workspacePanels: [],
        actions: [],
        keybindings: [],
        commandCenterItems: [],
        clientSlashCommands: [],
        attachmentSources: [],
        themes: [],
        chatFooterItems: [],
        timelineTransformers: [],
        timelineRenderers: [],
        notificationOpenHandlers: [],
      };
      const unsubscribeTranslations = installation.i18n.subscribe(() => this.publish());
      installation.lifetime.signal.addEventListener("abort", unsubscribeTranslations, {
        once: true,
      });
      const runtime = this.dependencies.createRuntime(installation, audio);
      const evaluated = runPluginClientBundle(
        { serverId, pluginId: entry.id },
        entry.clientBundle,
        runtime,
        () => this.publish(),
      );
      Object.assign(installation, evaluated);
      const paseo = installation.paseo;
      installation.cleanup = async () => {
        const results = await Promise.allSettled([paseo.dispose(), evaluated.cleanup()]);
        const failures = results.filter((result) => result.status === "rejected");
        if (failures.length)
          throw new AggregateError(
            failures.map((result) => result.reason),
            "Plugin cleanup failed",
          );
      };
      this.evaluationErrors.delete(key);
      return [installation];
    } catch (error) {
      installation?.lifetime.abort();
      installation?.i18n.dispose();
      void installation?.paseo
        .dispose()
        .catch((failure) => console.warn(`[Plugins] API cleanup failed for ${key}`, failure));
      this.evaluationErrors.set(key, error instanceof Error ? error.message : String(error));
      console.warn(`[Plugins] Failed to evaluate ${serverId}/${entry.id}`, error);
      return [];
    }
>>>>>>> refs/remotes/upstream/tags/v0.21.1
  }

  private hostEvaluationErrors(serverId: string): string {
    const prefix = `${serverId}/`;
    return JSON.stringify(
      [...this.evaluationErrors].filter(([key]) => key.startsWith(prefix)).sort(),
    );
  }

  private dispose(plugin: InstalledPlugin): void {
    if (this.disposed.has(plugin)) return;
    this.disposed.add(plugin);
    plugin.lifetime.abort();
    plugin.i18n.dispose();
    plugin.queryClient.clear();
    try {
      void Promise.resolve(plugin.cleanup()).catch((error) => {
        console.warn(`[Plugins] Cleanup failed for ${plugin.serverId}/${plugin.id}`, error);
      });
    } catch (error) {
      console.warn(`[Plugins] Cleanup failed for ${plugin.serverId}/${plugin.id}`, error);
    }
  }

  private publish(): void {
    this.untrustedSnapshot = [...this.untrusted.values()];
    this.snapshot = [...this.byHost.values()]
      .flat()
      // A new presentation snapshot invalidates label selectors without replacing the installation lifetime.
      // eslint-disable-next-line no-map-spread
      .map((plugin) => ({ ...plugin, locale: plugin.i18n.locale }))
      .sort((left, right) =>
        `${left.serverId}/${left.id}`.localeCompare(`${right.serverId}/${right.id}`),
      );
    for (const listener of this.listeners) listener();
  }
}

const SILENT_AUDIO: Pick<AudioEngine, "play"> = { play: async () => 0 };

export const pluginRegistry = new PluginRegistry({
  localeSource: {
    getLocale: () => i18n.resolvedLanguage ?? i18n.language,
    subscribe: (listener) => {
      i18n.on("languageChanged", listener);
      return () => {
        i18n.off("languageChanged", listener);
      };
    },
  },
  version: resolveAppVersion(),
  createRuntime: createPluginClientRuntime,
  isExecutionApproved: (serverId, pluginId) =>
    pluginExecutionApprovals.isApproved(serverId, pluginId),
});

export function useInstalledPlugins(): InstalledPlugin[] {
  return useSyncExternalStore(
    pluginRegistry.subscribe,
    pluginRegistry.getSnapshot,
    pluginRegistry.getSnapshot,
  );
}

export function useHostCatalogSettled(serverId: string): boolean {
  return useSyncExternalStore(
    pluginRegistry.subscribe,
    () => pluginRegistry.isCatalogSettled(serverId),
    () => pluginRegistry.isCatalogSettled(serverId),
  );
}

// Evaluation failures can change without installing a plugin. Subscribe to that
// value explicitly so the compiled surface cannot memoize an imperative lookup.
export function usePluginEvaluationError(serverId: string, pluginId: string): string | undefined {
  return useSyncExternalStore(
    pluginRegistry.subscribe,
    () => pluginRegistry.getEvaluationError(serverId, pluginId),
    () => pluginRegistry.getEvaluationError(serverId, pluginId),
  );
}

export function useInstalledPlugin(serverId: string, pluginId: string): InstalledPlugin | null {
  return (
    useInstalledPlugins().find(
      (plugin) => plugin.serverId === serverId && plugin.id === pluginId,
    ) ?? null
  );
}

<<<<<<< HEAD
/** The installed bundled controller on one host, by that host's configured ID. */
export function useControllerPlugin(serverId: string): InstalledPlugin | null {
  return (
    useInstalledPlugins().find(
      (plugin) =>
        plugin.serverId === serverId && plugin.id === pluginRegistry.controllerPluginId(serverId),
    ) ?? null
  );
}

/** Every host's installed bundled controller, each by its own configured ID. */
export function useControllerInstallations(): InstalledPlugin[] {
  const installed = useInstalledPlugins();
  return useMemo(
    () =>
      installed.filter(
        (plugin) => plugin.id === pluginRegistry.controllerPluginId(plugin.serverId),
      ),
    [installed],
  );
=======
export function usePluginCatalogStatus(serverId: string | null | undefined): PluginCatalogStatus {
  return useSyncExternalStore(
    pluginRegistry.subscribe,
    () => (serverId ? pluginRegistry.getCatalogStatus(serverId) : "loading"),
    () => (serverId ? pluginRegistry.getCatalogStatus(serverId) : "loading"),
  );
}

/** Why the app could not run the plugin's client bundle, updated when the host's catalog changes. */
export function usePluginEvaluationError(serverId: string, pluginId: string): string | undefined {
  const read = () => pluginRegistry.getEvaluationError(serverId, pluginId);
  return useSyncExternalStore(pluginRegistry.subscribe, read, read);
>>>>>>> refs/remotes/upstream/tags/v0.21.1
}

export function usePluginInstallations(pluginId: string): InstalledPlugin[] {
  const installed = useInstalledPlugins();
  return useMemo(() => installed.filter((plugin) => plugin.id === pluginId), [installed, pluginId]);
}

export function useUntrustedPlugins(): UntrustedPlugin[] {
  return useSyncExternalStore(
    pluginRegistry.subscribe,
    pluginRegistry.getUntrustedSnapshot,
    pluginRegistry.getUntrustedSnapshot,
  );
}

export function useHostInputPolicy(serverId: string, client: DaemonClient | null): HostInputPolicy {
  return useSyncExternalStore(
    pluginRegistry.subscribe,
    () => pluginRegistry.getHostInputPolicy(serverId, client),
    () => pluginRegistry.getHostInputPolicy(serverId, client),
  );
}
