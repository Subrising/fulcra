import { QueryObserver, skipToken } from "@tanstack/react-query";
import appPackage from "../../package.json";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DaemonClient } from "@getpaseo/client/internal/daemon-client";
import { pluginExecutionApprovals } from "./execution-approval";
import { pluginRegistry as registry } from "./registry";

const audio = { play: async () => 0 };

vi.mock("./navigation", () => ({
  createPluginNavigation: () => ({}),
}));
vi.mock("./client-runtime", () => ({
  createPluginClientRuntime: () => ({
    paseo: { dispose: async () => {} },
    rpc: async () => undefined,
    openSurface: () => undefined,
    openPanel: () => undefined,
    addComposerPill: () => ({ update() {}, remove() {} }),
    addHeaderButton: () => ({ update() {}, remove() {} }),
  }),
}));

const daemonClient = {} as DaemonClient;
const pluginRegistry = {
  getSnapshot: registry.getSnapshot,
  subscribe: registry.subscribe,
  removeHost: registry.removeHost.bind(registry),
  installCatalog(
    serverId: string,
    catalog: Parameters<typeof registry.installCatalog>[1],
    options: { replacePluginId?: string; client?: DaemonClient } = {},
  ) {
    for (const entry of catalog) {
      pluginExecutionApprovals.setDecision(serverId, entry.id, "approved");
    }
    return registry.installCatalog(
      serverId,
      catalog.map((entry) => ({ ...entry, requirements: { paseo: `>=${appPackage.version}` } })),
      { client: daemonClient, ...options, audio },
    );
  },
};

function bundle(marker: string): string {
  return `(function() {
    const module = { exports: {} };
    module.exports.default = function(plugin) {
      function Surface() { return ${JSON.stringify(marker)}; }
      plugin.addSurface("main", Surface);
      plugin.addSidebarItem({ id: "main", title: "Example", icon: "Blocks", surface: "main" });
      plugin.addWorkspacePanel({ id: "review", title: "Review", icon: "Blocks", context: "workspace", Component: Surface });
      plugin.addCommandCenterItem({ id: "open-review", title: "Open review", icon: "Blocks", context: "workspace", onSelect() {} });
      return function() { globalThis.__pluginCleanups = (globalThis.__pluginCleanups || 0) + 1; };
    };
    return module.exports;
  })`;
}

function timelineBundle(marker: string): string {
  return `(function() {
    return { default: function(plugin) {
      plugin.addTimelineTransformer({
        id: "report",
        query: { itemType: "tool_call" },
        transform() { return ${JSON.stringify(marker)} ? { items: [] } : undefined; },
      });
      return function() {};
    } };
  })`;
}

function installedPluginIds(): string[] {
  return pluginRegistry.getSnapshot().map(({ id }) => id);
}

afterEach(() => {
  pluginRegistry.removeHost("host-a");
  pluginRegistry.removeHost("host-b");
  pluginExecutionApprovals.clearHost("host-a");
  pluginExecutionApprovals.clearHost("host-b");
  Reflect.deleteProperty(globalThis, "__pluginCleanups");
});

describe("PluginRegistry", () => {
  it("publishes synchronous setup once after storing the installation", () => {
    const snapshots: string[][] = [];
    const unsubscribe = pluginRegistry.subscribe(() => {
      snapshots.push(installedPluginIds());
    });

    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    unsubscribe();

    expect(snapshots).toEqual([["example"]]);
  });

  // The app keeps painting a stored plugin theme until the host's catalog reaches "ready", and
  // resets status when the host is removed.
  it("tracks host catalog status through ready and host removal", () => {
    expect(registry.getCatalogStatus("host-a")).toBe("loading");

    registry.setCatalogStatus("host-a", "ready");
    expect(registry.getCatalogStatus("host-a")).toBe("ready");

    registry.removeHost("host-a");
    expect(registry.getCatalogStatus("host-a")).toBe("loading");
  });

  it("reports timeline contribution changes", () => {
    const first = timelineBundle("one");
    expect(pluginRegistry.installCatalog("host-a", [{ id: "reports", clientBundle: first }])).toBe(
      true,
    );
    expect(pluginRegistry.installCatalog("host-a", [{ id: "reports", clientBundle: first }])).toBe(
      false,
    );
    expect(
      pluginRegistry.installCatalog("host-a", [
        { id: "reports", clientBundle: timelineBundle("two") },
      ]),
    ).toBe(true);
    expect(pluginRegistry.installCatalog("host-a", [])).toBe(true);
  });

  it("preserves a plugin query cache when the same bundle reconnects", () => {
    const clientBundle = bundle("one");
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }]);
    const first = pluginRegistry.getSnapshot()[0];
    first?.queryClient.setQueryData(["counter"], 3);

    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }]);

    const second = pluginRegistry.getSnapshot()[0];
    expect(second).toBe(first);
    expect(second?.queryClient).toBe(first?.queryClient);
    expect(second?.queryClient.getQueryData(["counter"])).toBe(3);
  });

  it("keeps one query client and one cache per query key across reinstalls and reconnects", () => {
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    const first = pluginRegistry.getSnapshot()[0]!;
    const observers: Array<{ destroy(): void }> = [];
    for (let round = 0; round < 10; round++) {
      const current = pluginRegistry.getSnapshot()[0]!;
      expect(current.queryClient).toBe(first.queryClient);
      const observer = new QueryObserver(current.queryClient, {
        queryKey: ["orca-fleet", "host-a"],
        queryFn: async () => ({ round }),
      });
      observer.subscribe(() => undefined);
      observers.push(observer);
      if (round % 2) registry.suspendHost("host-a");
      pluginRegistry.installCatalog("host-a", [
        { id: "example", clientBundle: bundle(String(round)) },
      ]);
    }
    const last = new QueryObserver(first.queryClient, {
      queryKey: ["orca-fleet", "host-a"],
      queryFn: async () => ({ round: 10 }),
    });
    observers.push(last);
    last.subscribe(() => undefined);
    expect(first.queryClient.getQueryCache().findAll({ queryKey: ["orca-fleet"] })).toHaveLength(1);
    expect(pluginRegistry.getSnapshot()[0]?.queryClient).toBe(first.queryClient);
    for (const observer of observers) observer.destroy();
  });

  it("drops the query client when the host is removed", () => {
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    const first = pluginRegistry.getSnapshot()[0]!;
    pluginRegistry.removeHost("host-a");
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    expect(pluginRegistry.getSnapshot()[0]?.queryClient).not.toBe(first.queryClient);
  });

  it("keeps the snapshot when the same catalog is installed again", () => {
    const clientBundle = timelineBundle("one");
    pluginRegistry.installCatalog("host-a", [{ id: "reports", clientBundle }]);
    const snapshot = pluginRegistry.getSnapshot();
    const transformers = snapshot[0]?.timelineTransformers;
    const listener = vi.fn();
    const unsubscribe = pluginRegistry.subscribe(listener);

    pluginRegistry.installCatalog("host-a", [{ id: "reports", clientBundle }]);
    unsubscribe();

    expect(pluginRegistry.getSnapshot()).toBe(snapshot);
    expect(pluginRegistry.getSnapshot()[0]?.timelineTransformers).toBe(transformers);
    expect(listener).not.toHaveBeenCalled();
  });

  it("preserves an unchanged bundle and query cache when a host swaps DaemonClient", () => {
    const clientBundle = bundle("one");
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }]);
    const first = pluginRegistry.getSnapshot()[0];
    first?.queryClient.setQueryData(["counter"], 9);

    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }], {
      client: {} as DaemonClient,
    });

    const second = pluginRegistry.getSnapshot()[0];
    expect(second).toBe(first);
    expect(first?.lifetime.signal.aborted).toBe(false);
    expect(second?.queryClient).toBe(first?.queryClient);
    expect(second?.queryClient.getQueryData(["counter"])).toBe(9);
    expect(Reflect.get(globalThis, "__pluginCleanups")).toBeUndefined();
  });

  it("clears the query cache but keeps the client when the plugin bundle changes", () => {
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    const first = pluginRegistry.getSnapshot()[0];
    first?.queryClient.setQueryData(["counter"], 3);

    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("two") }]);

    const second = pluginRegistry.getSnapshot()[0];
    expect(second?.queryClient).toBe(first?.queryClient);
    expect(second?.queryClient.getQueryData(["counter"])).toBeUndefined();
    expect(first?.queryClient.getQueryData(["counter"])).toBeUndefined();
    expect(Reflect.get(globalThis, "__pluginCleanups")).toBe(1);
  });

  it("isolates query caches between hosts", () => {
    const clientBundle = bundle("same");
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }]);
    pluginRegistry.installCatalog("host-b", [{ id: "example", clientBundle }]);
    const [hostA, hostB] = pluginRegistry.getSnapshot();
    hostA?.queryClient.setQueryData(["counter"], 3);

    expect(hostB?.queryClient.getQueryData(["counter"])).toBeUndefined();
  });

  it("cleans up the old installation before evaluating its replacement", () => {
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    const replacement = `(function() { return { default: function(plugin) {
      globalThis.__cleanupSeenByReplacement = globalThis.__pluginCleanups || 0;
      plugin.addSurface("main", function() { return null; });
      return function() {};
    } }; })`;

    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: replacement }]);

    expect(Reflect.get(globalThis, "__cleanupSeenByReplacement")).toBe(1);
    Reflect.deleteProperty(globalThis, "__cleanupSeenByReplacement");
  });

  it("replaces an unchanged bundle when explicit reload names the plugin", () => {
    const clientBundle = bundle("same");
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }]);
    const first = pluginRegistry.getSnapshot()[0];
    first?.queryClient.setQueryData(["attachment-search"], "cached");

    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle }], {
      replacePluginId: "example",
    });

    const second = pluginRegistry.getSnapshot()[0];
    expect(second).not.toBe(first);
    expect(second?.workspacePanels.map((panel) => panel.id)).toEqual(["review"]);
    expect(second?.commandCenterItems.map((item) => item.id)).toEqual(["open-review"]);
    expect(first?.queryClient.getQueryData(["attachment-search"])).toBeUndefined();
    expect(Reflect.get(globalThis, "__pluginCleanups")).toBe(1);
  });

  it.each(["disable", "remove"])("cleans a catalog entry exactly once on %s", () => {
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);

    pluginRegistry.installCatalog("host-a", []);
    pluginRegistry.installCatalog("host-a", []);

    expect(Reflect.get(globalThis, "__pluginCleanups")).toBe(1);
    expect(pluginRegistry.getSnapshot()).toEqual([]);
  });

  it("cancels an in-flight attachment query during teardown", async () => {
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: bundle("one") }]);
    const plugin = pluginRegistry.getSnapshot()[0];
    if (!plugin) throw new Error("Expected installed plugin");
    let observeAbort: () => void = () => undefined;
    const aborted = new Promise<void>((resolve) => {
      observeAbort = resolve;
    });
    void plugin.queryClient
      .fetchQuery({
        queryKey: ["plugin-attachment-search", "example"],
        queryFn: ({ signal }) =>
          new Promise<never>((_resolve, reject) => {
            signal.addEventListener("abort", () => {
              observeAbort();
              reject(new Error("aborted"));
            });
          }),
      })
      .catch(() => undefined);

    pluginRegistry.installCatalog("host-a", []);

    await aborted;
    expect(plugin.queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it("continues host teardown when cleanup throws", () => {
    const throwing = `(function() { return { default: function(plugin) {
      plugin.addSurface("main", function() { return null; });
      return function() { throw new Error("cleanup exploded"); };
    } }; })`;
    pluginRegistry.installCatalog("host-a", [{ id: "example", clientBundle: throwing }]);
    pluginRegistry.getSnapshot()[0]?.queryClient.setQueryData(["counter"], 3);

    expect(() => pluginRegistry.removeHost("host-a")).not.toThrow();
    expect(pluginRegistry.getSnapshot()).toEqual([]);
  });
});

it.each(["reconnect", "remove", "uninstall", "reload", "changed", "expired"])(
  "disposes runtime but restores only eligible choices on %s",
  async (mode) => {
    vi.useFakeTimers();
    try {
      const entry = { id: "example", clientBundle: bundle("one") };
      pluginRegistry.installCatalog("host-a", [entry]);
      const first = registry.getSnapshot()[0]!;
      const observer = new QueryObserver(first.queryClient, {
        queryKey: ["view"],
        queryFn: skipToken,
        enabled: false,
        meta: { paseoLocalView: true },
        initialData: { selected: "saved" },
      });
      expect(observer.getCurrentResult().data).toEqual({ selected: "saved" });
      first.queryClient.setQueryData(["activity"], { permission: "stale" });
      const aborted = vi.fn();
      const pending = first.queryClient
        .fetchQuery({
          queryKey: ["pending"],
          queryFn: ({ signal }) =>
            new Promise((_resolve, reject) =>
              signal.addEventListener("abort", () => {
                aborted();
                reject(new Error("cancelled"));
              }),
            ),
        })
        .catch(() => undefined);
      registry.suspendHost("host-a");
      await pending;
      expect(aborted).toHaveBeenCalledOnce();
      expect(first.queryClient.getQueryCache().getAll()).toEqual([]);
      expect(registry.getSnapshot()).toEqual([]);
      expect(Reflect.get(globalThis, "__pluginCleanups")).toBe(1);
      vi.advanceTimersByTime(20 * 60 * 1000);
      registry.suspendHost("host-a");
      if (mode === "expired") vi.advanceTimersByTime(11 * 60 * 1000);
      if (mode === "remove") registry.removeHost("host-a");
      if (mode === "uninstall") pluginRegistry.installCatalog("host-a", []);
      pluginRegistry.installCatalog(
        "host-a",
        [mode === "changed" ? { ...entry, clientBundle: bundle("two") } : entry],
        mode === "reload" ? { replacePluginId: "example" } : {},
      );
      const current = registry.getSnapshot()[0]!;
      if (mode === "remove") expect(current.queryClient).not.toBe(first.queryClient);
      else expect(current.queryClient).toBe(first.queryClient);
      expect(current.queryClient.getQueryData(["view"])).toEqual(
        mode === "reconnect" ? { selected: "saved" } : undefined,
      );
      expect(current.queryClient.getQueryData(["activity"])).toBeUndefined();
      expect(Reflect.get(globalThis, "__pluginCleanups")).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  },
);

describe("current host catalog input policy", () => {
  const observed = [
    { id: "orca-organization-next", contract: "1.1" as const, hooks: ["input", "mcp"] },
  ];
  it("keeps actual Mini and Book hook reports separate even for the same displayed host name", () => {
    const hosts = [
      { serverId: "host-a", label: "Shared host name" },
      { serverId: "host-b", label: "Shared host name" },
    ];
    const clients = [{} as DaemonClient, {} as DaemonClient];
    for (let index = 0; index < hosts.length; index++)
      registry.installCatalog(hosts[index].serverId, [], {
        client: clients[index],
        trustedPlugins: observed,
      });
    expect(registry.getHostInputPolicy("host-a", clients[0])).toBe("owner-controls-required");
    expect(registry.getHostInputPolicy("host-b", clients[1])).toBe("owner-controls-required");
    registry.installCatalog("host-a", [], { client: clients[0], trustedPlugins: [] });
    expect(registry.getHostInputPolicy("host-a", clients[0])).toBe("standalone");
    expect(registry.getHostInputPolicy("host-b", clients[1])).toBe("owner-controls-required");
  });
  it("missing, suspended or failed catalogs never mean an observer-free host", () => {
    registry.installCatalog("host-a", [], { client: daemonClient });
    expect(registry.getHostInputPolicy("host-a", daemonClient)).toBe("unknown");
    registry.installCatalog("host-a", [], { client: daemonClient, trustedPlugins: [] });
    expect(registry.getHostInputPolicy("host-a", daemonClient)).toBe("standalone");
    registry.suspendHost("host-a");
    registry.markCatalogSettled("host-a");
    expect(registry.getHostInputPolicy("host-a", daemonClient)).toBe("unknown");
  });
  it("replacement clients need fresh policy and an old cleanup cannot erase it", () => {
    const replacement = {} as DaemonClient;
    registry.installCatalog("host-a", [], { client: daemonClient, trustedPlugins: [] });
    expect(registry.getHostInputPolicy("host-a", replacement)).toBe("unknown");
    registry.clearHostInputPolicy("host-a", daemonClient);
    expect(registry.getHostInputPolicy("host-a", daemonClient)).toBe("unknown");
    registry.installCatalog("host-a", [], { client: replacement, trustedPlugins: observed });
    registry.clearHostInputPolicy("host-a", daemonClient);
    expect(registry.getHostInputPolicy("host-a", replacement)).toBe("owner-controls-required");
    expect(registry.getHostInputPolicy("host-a", daemonClient)).toBe("unknown");
  });
  it("publishes policy invalidation for an empty client bundle catalog", () => {
    registry.installCatalog("host-a", [], { client: daemonClient, trustedPlugins: [] });
    let changes = 0;
    const unsubscribe = registry.subscribe(() => changes++);
    try {
      registry.suspendHost("host-a");
      expect(changes).toBe(1);
      expect(registry.getHostInputPolicy("host-a", daemonClient)).toBe("unknown");
    } finally {
      unsubscribe();
    }
  });
});
