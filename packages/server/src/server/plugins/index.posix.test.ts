import { execFileSync } from "node:child_process";
<<<<<<< HEAD
import { randomUUID } from "node:crypto";
import {
  cp,
  rename,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
=======
import { writeFile } from "node:fs/promises";
>>>>>>> refs/remotes/upstream/tags/v0.22.4
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createTempDir } from "../../test-utils/temp-dir.js";
import { BuiltinPluginLoader } from "./builtin/index.js";
<<<<<<< HEAD
import { ManagedPluginSources } from "./managed-source.js";
import {
  startNpmRegistry,
  npmPluginPackages,
} from "../../../../../scripts/test-support/npm-registry.mjs";
import { runGitCommand } from "../../utils/run-git-command.js";

const roots: string[] = [];
type TestPluginRuntime = NonNullable<ConstructorParameters<typeof PluginService>[3]["runtime"]>;

const emptyUsageRuntime = {
  getUsageSourceRegistrations: () => [],
  fetchUsage: async () => undefined,
  discoverUsage: async () => [],
} satisfies Pick<TestPluginRuntime, "getUsageSourceRegistrations" | "fetchUsage" | "discoverUsage">;

async function createPlugin(id: string, source: string): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "paseo-plugin-service-"));
  roots.push(directory);
  await writeFile(path.join(directory, "paseo-plugin.json"), JSON.stringify({ id }));
  await writeFile(path.join(directory, "index.server.ts"), source);
  return directory;
}

function createStore(
  home: string,
  plugins: Record<string, { source: "directory"; path: string; enabled?: boolean }> = {},
): DaemonConfigStore {
  return new DaemonConfigStore(home, {
    mcp: { injectIntoAgents: true },
    browserTools: { enabled: false },
    providers: {},
    metadataGeneration: { providers: [] },
    autoArchiveAfterMerge: false,
    notificationMode: "primes",
    enableTerminalAgentHooks: false,
    autoResumeOnLimit: true,
    appendSystemPrompt: "",
    pluginsEnabled: true,
    plugins,
  });
}

function createService(
  home: string,
  plugins: Record<string, { source: "directory"; path: string; enabled?: boolean }> = {},
  dependencies: ConstructorParameters<typeof PluginService>[3] = {},
): PluginService {
  return bindTestSessionHost(
    new PluginService(pino({ level: "silent" }), createStore(home, plugins), "0.4.0", dependencies),
  );
}

function bindTestSessionHost(service: PluginService): PluginService {
  service.bindPaseoSessionHost({
    async attachPluginSocket(_pluginId, socket) {
      const closed = new Promise<void>((resolve) => socket.once("close", resolve));
      socket.on("message", (data) => {
        if (typeof data !== "string") return;
        const message = JSON.parse(data);
        if (message.type !== "hello") return;
        socket.send(
          JSON.stringify({
            type: "session",
            message: {
              type: "status",
              payload: {
                status: "server_info",
                serverId: "plugin-service-test",
                hostname: "plugin-service-test",
                version: "0.4.0",
                features: {},
              },
            },
          }),
        );
      });
      return { closed };
    },
  });
  return service;
}

function catalogIds(service: PluginService): string[] {
  return service
    .catalog()
    .map(({ id }) => id)
    .sort();
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function createPausedRuntime() {
  let releaseStart = () => undefined;
  let markStarted = () => undefined;
  const startGate = new Promise<void>((resolve) => {
    releaseStart = resolve;
  });
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  const running = new Set<string>();
  const runtime: TestPluginRuntime = {
    ...emptyUsageRuntime,
    catalog: () => [...running].map((id) => ({ id, clientBundle: "bundle" })),
    invoke: async () => undefined,
    getLogs: () => [],
    clearLogs: () => undefined,
    startPlugin: async (pluginId, _path, canPublish) => {
      markStarted();
      await startGate;
      if (!canPublish()) throw new Error(`Plugin start cancelled: ${pluginId}`);
      running.add(pluginId);
    },
    stopPluginById: async (pluginId) => running.delete(pluginId),
    stopAll: async () => {
      running.clear();
    },
    subscribe: () => () => undefined,
    bindPaseoSessionHost: () => undefined,
  };
  return { runtime, started, releaseStart };
}

function createPluginSelectivePausedRuntime(pausedPluginId: string) {
  let releaseStart = () => undefined;
  let markStarted = () => undefined;
  const startGate = new Promise<void>((resolve) => {
    releaseStart = resolve;
  });
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  const starts: string[] = [];
  const running = new Set<string>();
  const runtime: TestPluginRuntime = {
    ...emptyUsageRuntime,
    catalog: () => [...running].map((id) => ({ id, clientBundle: "bundle" })),
    invoke: async () => undefined,
    getLogs: () => [],
    clearLogs: () => undefined,
    startPlugin: async (pluginId, _path, canPublish) => {
      starts.push(pluginId);
      if (pluginId === pausedPluginId) {
        markStarted();
        await startGate;
      }
      if (!canPublish()) throw new Error(`Plugin start cancelled: ${pluginId}`);
      running.add(pluginId);
    },
    stopPluginById: async (pluginId) => running.delete(pluginId),
    stopAll: async () => {
      running.clear();
    },
    subscribe: () => () => undefined,
    bindPaseoSessionHost: () => undefined,
  };
  return { runtime, started, releaseStart, starts };
}

describe("PluginService", () => {
  it.skipIf(process.platform === "win32")(
    "reaps compiler children after starting and reloading a client-only directory plugin",
    async () => {
      const directory = await mkdtemp(path.join(tmpdir(), "paseo-plugin-reaping-"));
      roots.push(directory);
      const id = "client-only-reaping";
      await writeFile(path.join(directory, "paseo-plugin.json"), JSON.stringify({ id }));
      await writeFile(
        path.join(directory, "index.client.ts"),
        "export default function contribute() {}",
      );
      const service = createService(
        directory,
        { [id]: { source: "directory", path: directory } },
        { builtinPlugins: new BuiltinPluginLoader(directory, []) },
      );
      const compilerChildren = () =>
        execFileSync("ps", ["-axo", "ppid=,stat=,command="], { encoding: "utf8" })
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => {
            const [parent, state, ...command] = line.split(/\s+/);
            return (
              parent === String(process.pid) &&
              (state?.startsWith("Z") || /esbuild|compiler-worker/.test(command.join(" ")))
            );
          });
      try {
        await service.start();
        expect(service.catalog()[0]?.id).toBe(id);
        await expect.poll(compilerChildren, { timeout: 5_000 }).toEqual([]);
        await service.reloadPlugin(id);
        expect(service.catalog()[0]?.id).toBe(id);
        await expect.poll(compilerChildren, { timeout: 5_000 }).toEqual([]);
      } finally {
        await service.stopAllPlugins();
      }
    },
    20_000,
  );

  it.each([
    { shadow: false, runtime: "subprocess" },
    { shadow: true, runtime: "subprocess" },
    { shadow: false, runtime: "builtin" },
    { shadow: true, runtime: "builtin" },
  ])(
    "publishes status and launch metadata through $runtime despite a configured provider (extends: $shadow)",
    async ({ shadow, runtime }) => {
      const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
      roots.push(home);
      const directory = await createPlugin(
        "provider-status",
        `export default function contribute(server) {
      server.registerProvider({ id: "plugin-agent", label: "Plugin agent", command: ["agent", "serve"],
        async status({ launch }) { return launch.env.LOGIN === "yes" ? { available: true } : { available: false, diagnostic: "Sign in" }; },
        async getCatalogCacheKey({ launch }) { return launch.command + ":" + launch.env.LOGIN; },
        async connect({ launch }) {
          if (launch.command !== process.execPath || launch.env.LOGIN !== "no") throw new Error("Unexpected launch");
          return { version: 1, capabilities: [], async send() {}, onEvent() { return () => {}; }, async close() {} };
        },
      });
      return () => {};
    }`,
      );
      const store = createStore(home);
      await store.patch({
        providers: {
          "plugin-agent": shadow
            ? { extends: "acp", label: "Own provider", command: ["own-agent"] }
            : { command: ["configured-agent"], enabled: false },
        },
      });
      const builtinRoot = path.join(home, "builtins");
      if (runtime === "builtin") {
        await mkdir(builtinRoot);
        await cp(directory, path.join(builtinRoot, "provider-status"), { recursive: true });
      }
      const builtinPlugins = new BuiltinPluginLoader(
        builtinRoot,
        runtime === "builtin" ? ["provider-status"] : [],
      );
      const service = bindTestSessionHost(
        new PluginService(pino({ level: "silent" }), store, "0.4.0", { builtinPlugins }),
      );
      await service.start();
      try {
        if (runtime === "subprocess") await service.installDirectory({ path: directory });
        const [registration] = service.getProviderRegistrations();
        expect(registration).toMatchObject({
          id: "plugin-agent",
          command: ["agent", "serve"],
          status: expect.any(Function),
        });
        const launch = { command: process.execPath, args: [], env: { LOGIN: "no" } };
        expect(await registration!.getCatalogCacheKey!({ scope: "global", launch })).toBe(
          process.execPath + ":no",
        );
        expect(await registration!.status!({ launch })).toEqual({
          available: false,
          diagnostic: "Sign in",
        });
        expect(
          await registration!.status!({ launch: { ...launch, env: { LOGIN: "yes" } } }),
        ).toEqual({ available: true });
        const connection = await registration!.connect({ versions: [1], capabilities: [], launch });
        await connection.close();
      } finally {
        await service.stopAllPlugins();
      }
    },
  );

  it("resolves a provider icon path to sanitized inline SVG", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const directory = await createPlugin(
      "provider-icon",
      `export default function contribute(server) {
  server.registerProvider({
    id: "plugin-agent",
    label: "Plugin agent",
    icon: "icon.svg",
    async getCatalogCacheKey(options) { return options.scope === "workspace" ? "runtime:" + options.cwd : undefined; },
    async connect() { throw new Error("not opened by this test"); },
  });
  return () => {};
}`,
    );
    const iconSvg = '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z" /></svg>';
    await writeFile(path.join(directory, "icon.svg"), iconSvg);
    const service = createService(home);

    await service.start();
    await service.installDirectory({ path: directory });

    expect(service.getProviderRegistrations()).toMatchObject([
      { id: "plugin-agent", icon: iconSvg, getCatalogCacheKey: expect.any(Function) },
    ]);
    const provider = service.getProviderRegistrations()[0]!;
    expect(await provider.getCatalogCacheKey!({ scope: "workspace", cwd: "/project-a" })).toBe(
      "runtime:/project-a",
    );
    expect(
      await provider.getCatalogCacheKey!({ scope: "workspace", cwd: "/project-b", force: true }),
    ).toBe("runtime:/project-b");
    expect(await provider.getCatalogCacheKey!({ scope: "global" })).toBeUndefined();
  });

  it("publishes provider registrations only while their plugin is running", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const directory = await createPlugin(
      "provider-lifecycle",
      `export default function contribute(server) {
  server.registerProvider({
    id: "plugin-agent",
    label: "Plugin agent",
    async connect() { throw new Error("not opened by this test"); },
  });
  return () => {};
}`,
    );
    const service = createService(home);

    await service.start();
    await service.installDirectory({ path: directory });
    expect(service.getProviderRegistrations()).toMatchObject([
      { id: "plugin-agent", label: "Plugin agent" },
    ]);

    await service.disablePlugin("provider-lifecycle");
    expect(service.getProviderRegistrations()).toEqual([]);
  });

  it("retains logs when disabled and clears them only when removed", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const entries = [
      {
        sequence: 1,
        timestamp: "2026-08-16T12:00:00.000Z",
        stream: "stdout" as const,
        message: "ready",
      },
    ];
    const cleared: string[] = [];
    const runtime: TestPluginRuntime = {
      ...emptyUsageRuntime,
      catalog: () => [],
      invoke: async () => undefined,
      getLogs: () => entries,
      clearLogs: (pluginId) => {
        cleared.push(pluginId);
        entries.length = 0;
      },
      startPlugin: async () => undefined,
      stopPluginById: async () => false,
      stopAll: async () => undefined,
      subscribe: () => () => undefined,
      bindPaseoSessionHost: () => undefined,
    };
    const service = createService(
      home,
      { example: { source: "directory", path: "/plugins/example", enabled: false } },
      { runtime },
    );

    expect(service.getLogs("example")).toEqual(entries);
    await service.disablePlugin("example");
    expect(service.getLogs("example")).toEqual(entries);
    expect(cleared).toEqual([]);

    await service.removePlugin("example");
    expect(cleared).toEqual(["example"]);
    expect(entries).toEqual([]);
  });

  it("publishes each configured plugin after its startup state settles", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const first = await createPlugin(
      "startup-first",
      `export default function contribute(plugin: unknown) { void plugin; return () => undefined; }`,
    );
    const second = await createPlugin(
      "startup-second",
      `export default function contribute(plugin: unknown) { void plugin; return () => undefined; }`,
    );
    const service = createService(home, {
      "startup-first": { source: "directory", path: first },
      "startup-second": { source: "directory", path: second },
    });
    const snapshots: string[][] = [];
    service.subscribe(() => snapshots.push(catalogIds(service)));

    await service.start();

    expect(snapshots).toEqual([["startup-first"], ["startup-first", "startup-second"]]);
    await service.stopAllPlugins();
  }, 20_000);

  it("uses an explicit config key, exposes reload failure, and retries from disk", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const directory = await createPlugin(
      "manifest-default",
      `export default function contribute(plugin: unknown) { void plugin; return () => undefined; }`,
    );
    const store = createStore(home);
    const service = bindTestSessionHost(
      new PluginService(pino({ level: "silent" }), store, "0.4.0"),
    );
    await service.start();

    await expect(
      service.installDirectory({ path: directory, id: "work-plugin" }),
    ).resolves.toMatchObject({
      id: "work-plugin",
      status: "running",
    });
    await expect(service.installDirectory({ path: directory, id: "work-plugin" })).rejects.toThrow(
      "choose another ID with --id",
    );

    await writeFile(path.join(directory, "index.server.ts"), "export default broken syntax !!!");
    await expect(service.reloadPlugin("work-plugin")).rejects.toThrow();
    expect(service.catalog()).toEqual([]);
    expect(await service.listPlugins()).toMatchObject([
      expect.objectContaining({ id: "work-plugin", status: "failed", error: expect.any(String) }),
    ]);
=======
import { createPluginTestService } from "./test-fixtures/plugin-service-harness.js";
>>>>>>> refs/remotes/upstream/tags/v0.22.4

describe.skipIf(process.platform === "win32")("PluginService POSIX-only", () => {
  // Inspects POSIX process table (`ps -axo ppid=,stat=,command=`) for zombie/lingering children.
  it("reaps compiler children after starting and reloading a client-only directory plugin", async () => {
    const directory = await createTempDir("paseo-plugin-reaping-");
    const id = "client-only-reaping";
    await writeFile(path.join(directory, "paseo-plugin.json"), JSON.stringify({ id }));
    await writeFile(
      path.join(directory, "index.client.ts"),
      "export default function contribute() {}",
    );
    const service = createPluginTestService(
      directory,
      { [id]: { source: "directory", path: directory } },
      { builtinPlugins: new BuiltinPluginLoader(directory, []) },
    );
    const compilerChildren = () =>
      execFileSync("ps", ["-axo", "ppid=,stat=,command="], { encoding: "utf8" })
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => {
          const [parent, state, ...command] = line.split(/\s+/);
          return (
            parent === String(process.pid) &&
            (state?.startsWith("Z") || /esbuild|compiler-worker/.test(command.join(" ")))
          );
<<<<<<< HEAD
      } finally {
        await service.stopAllPlugins();
      }
    },
    60_000,
  );

  it("keeps the running commit when a Git update build command fails", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const repository = await mkdtemp(path.join(tmpdir(), "paseo-plugin-repository-"));
    roots.push(repository);
    await runGitCommand(["init", "-b", "main"], { cwd: repository });
    await runGitCommand(["config", "user.name", "Paseo Tests"], { cwd: repository });
    await runGitCommand(["config", "user.email", "paseo@example.test"], { cwd: repository });
    await writeFile(
      path.join(repository, "paseo-plugin.json"),
      JSON.stringify({ id: "git-update" }),
    );
    await writeFile(
      path.join(repository, "index.server.ts"),
      "export default function contribute(plugin: unknown) { void plugin; return () => undefined; }",
    );
    await runGitCommand(["add", "-A"], { cwd: repository });
    await runGitCommand(["commit", "-m", "initial"], { cwd: repository });

    const store = createStore(home);
    const service = bindTestSessionHost(
      new PluginService(pino({ level: "silent" }), store, "0.4.0", {
        managedSources: new ManagedPluginSources(home),
      }),
    );
    await service.start();
    const installed = await service.installSource({ source: pathToFileURL(repository).href });
    const installedPath = installed.path;
    const installedCommit = installed.commit;

    await writeFile(
      path.join(repository, "paseo-plugin.json"),
      JSON.stringify({
        id: "git-update",
        build: [
          [process.execPath, "-e", 'process.stderr.write("build exploded") ; process.exit(1)'],
        ],
      }),
    );
    await writeFile(
      path.join(repository, "index.server.ts"),
      'export default function contribute(plugin: unknown) { void plugin; throw new Error("broken update"); }',
    );
    await runGitCommand(["add", "-A"], { cwd: repository });
    await runGitCommand(["commit", "-m", "broken update"], { cwd: repository });

    expect(await applyReviewedUpdate(service, "git-update")).toMatchObject([
      { outcome: "error", error: expect.stringContaining("build exploded") },
    ]);
    expect(await readdir(path.join(home, "plugins", ".staging"))).toEqual([]);
    expect(service.catalog()).toEqual([
      expect.objectContaining({ id: "git-update", clientBundle: expect.any(String) }),
    ]);
    expect(await service.listPlugins()).toMatchObject([
      expect.objectContaining({
        id: "git-update",
        path: installedPath,
        commit: installedCommit,
        status: "running",
      }),
    ]);
    await service.stopAllPlugins();
  }, 30_000);

  it("runs Git build commands in staging before validation and activation on install and update", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const repository = await mkdtemp(path.join(tmpdir(), "paseo-plugin-repository-"));
    roots.push(repository);
    await runGitCommand(["init", "-b", "main"], { cwd: repository });
    await runGitCommand(["config", "user.name", "Paseo Tests"], { cwd: repository });
    await runGitCommand(["config", "user.email", "paseo@example.test"], { cwd: repository });
    await writeFile(
      path.join(repository, "paseo-plugin.json"),
      JSON.stringify({
        id: "prepared-git-plugin",
        build: [
          [
            process.execPath,
            "-e",
            'require("node:fs").writeFileSync(process.argv[1], "prepared")',
            "build-marker;touch shell-injection",
          ],
        ],
      }),
    );
    await writeFile(path.join(repository, "index.server.ts"), "export default () => () => {};\n");
    await runGitCommand(["add", "-A"], { cwd: repository });
    await runGitCommand(["commit", "-m", "initial"], { cwd: repository });

    const events: string[] = [];
    const running = new Set<string>();
    const runtime: TestPluginRuntime = {
      ...emptyUsageRuntime,
      catalog: () => [...running].map((id) => ({ id, clientBundle: "bundle" })),
      invoke: async () => undefined,
      getLogs: () => [],
      clearLogs: () => undefined,
      validatePlugin: async (directory) => {
        events.push(
          `validate:${await readFile(path.join(directory, "build-marker;touch shell-injection"), "utf8")}`,
        );
      },
      startPlugin: async (pluginId) => {
        events.push("start");
        running.add(pluginId);
      },
      stopPluginById: async (pluginId) => running.delete(pluginId),
      stopAll: async () => running.clear(),
      subscribe: () => () => undefined,
      bindPaseoSessionHost: () => undefined,
    };
    const service = createService(
      home,
      {},
      {
        runtime,
        managedSources: new ManagedPluginSources(home),
      },
    );
    await service.start();

    const installed = await service.installSource({ source: pathToFileURL(repository).href });

    expect(events).toEqual(["validate:prepared", "start"]);
    await expect(stat(path.join(installed.path, "shell-injection"))).rejects.toThrow();

    await writeFile(
      path.join(repository, "paseo-plugin.json"),
      JSON.stringify({
        id: "prepared-git-plugin",
        build: [
          [
            process.execPath,
            "-e",
            'require("node:fs").writeFileSync("build-marker;touch shell-injection", "updated")',
          ],
        ],
      }),
    );
    await runGitCommand(["add", "-A"], { cwd: repository });
    await runGitCommand(["commit", "-m", "prepared update"], { cwd: repository });

    await expect(applyReviewedUpdate(service, "prepared-git-plugin")).resolves.toEqual([
      expect.objectContaining({ id: "prepared-git-plugin", outcome: "updated" }),
    ]);
    expect(events).toEqual(["validate:prepared", "start", "validate:updated", "start"]);
    await service.stopAllPlugins();
  }, 30_000);

  it("activates an update when the enabled plugin previously failed to start", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const repository = await mkdtemp(path.join(tmpdir(), "paseo-plugin-repository-"));
    roots.push(repository);
    await runGitCommand(["init", "-b", "main"], { cwd: repository });
    await runGitCommand(["config", "user.name", "Paseo Tests"], { cwd: repository });
    await runGitCommand(["config", "user.email", "paseo@example.test"], { cwd: repository });
    await writeFile(
      path.join(repository, "paseo-plugin.json"),
      JSON.stringify({ id: "failed-update" }),
    );
    await writeFile(path.join(repository, "index.server.ts"), "export default () => () => {};\n");
    await runGitCommand(["add", "-A"], { cwd: repository });
    await runGitCommand(["commit", "-m", "initial"], { cwd: repository });

    const managedSources = new ManagedPluginSources(home);
    let initial = await managedSources.prepareInstall({
      source: pathToFileURL(repository).href,
    });
    initial = await managedSources.place("failed-update", initial);
    managedSources.commit("failed-update", initial.record);

    const running = new Set<string>();
    const starts: string[] = [];
    let failNextStart = true;
    const runtime: TestPluginRuntime = {
      ...emptyUsageRuntime,
      catalog: () => [...running].map((id) => ({ id, clientBundle: "bundle" })),
      invoke: async () => undefined,
      getLogs: () => [],
      clearLogs: () => undefined,
      validatePlugin: async () => undefined,
      startPlugin: async (pluginId, sourcePath, canPublish) => {
        starts.push(sourcePath);
        if (failNextStart) {
          failNextStart = false;
          throw new Error("initial start failed");
        }
        if (canPublish()) running.add(pluginId);
      },
      stopPluginById: async (pluginId) => running.delete(pluginId),
      stopAll: async () => running.clear(),
      subscribe: () => () => undefined,
      bindPaseoSessionHost: () => undefined,
    };
    const store = createStore(home, {
      "failed-update": { source: "directory", path: initial.directory, enabled: true },
    });
    const service = new PluginService(pino({ level: "silent" }), store, "0.4.0", {
      runtime,
      managedSources,
    });
    await service.start();
    expect(await service.listPlugins()).toMatchObject([
      expect.objectContaining({ id: "failed-update", status: "failed" }),
    ]);

    await writeFile(
      path.join(repository, "index.server.ts"),
      "export default () => () => { new Date(); };\n",
    );
    await runGitCommand(["add", "-A"], { cwd: repository });
    await runGitCommand(["commit", "-m", "fixed"], { cwd: repository });

    await expect(applyReviewedUpdate(service, "failed-update")).resolves.toEqual([
      expect.objectContaining({ id: "failed-update", outcome: "updated" }),
    ]);
    expect(starts).toHaveLength(2);
    expect(starts[1]).not.toBe(initial.directory);
    expect(await service.listPlugins()).toMatchObject([
      expect.objectContaining({ id: "failed-update", path: starts[1], status: "running" }),
    ]);
    await service.stopAllPlugins();
  }, 30_000);

  it.each([false, true])(
    "cleans a failed update when restoration also fails=%s",
    async (failRestore) => {
      const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-recovery-"));
      roots.push(home);
      const repository = await createPlugin("recovery", "export default () => () => {};\n");
      for (const args of [
        ["init", "-b", "main"],
        ["add", "."],
        ["-c", "user.name=Test", "-c", "user.email=test@example.test", "commit", "-m", "initial"],
      ])
        await runGitCommand(args, { cwd: repository });
      const running = new Set<string>();
      let starts = 0;
      const runtime: TestPluginRuntime = {
        ...emptyUsageRuntime,
        catalog: () => [...running].map((id) => ({ id, clientBundle: "bundle" })),
        invoke: async () => undefined,
        getLogs: () => [],
        clearLogs: () => undefined,
        validatePlugin: async () => undefined,
        startPlugin: async (id) => {
          starts++;
          if (starts === 2) throw new Error("candidate activation failed");
          if (starts === 3 && failRestore) throw new Error("prior activation failed");
          running.add(id);
        },
        stopPluginById: async (id) => running.delete(id),
        stopAll: async () => running.clear(),
        subscribe: () => () => undefined,
        bindPaseoSessionHost: () => undefined,
      };
      const service = createService(
        home,
        {},
        { runtime, managedSources: new ManagedPluginSources(home) },
      );
      await service.start();
      const installed = await service.installSource({ source: pathToFileURL(repository).href });
      await writeFile(path.join(repository, "revision.txt"), "new");
      for (const args of [
        ["add", "."],
        ["-c", "user.name=Test", "-c", "user.email=test@example.test", "commit", "-m", "update"],
      ])
        await runGitCommand(args, { cwd: repository });
      const result = await applyReviewedUpdate(service, "recovery");
      expect(result).toMatchObject([
        {
          outcome: "error",
          error: expect.stringContaining(
            failRestore ? "restoring previous plugin also failed" : "candidate activation failed",
          ),
        },
      ]);
      expect(await service.listPlugins()).toMatchObject([
        {
          path: installed.path,
          enabled: true,
          status: failRestore ? "failed" : "running",
          installation: installed.installation,
        },
      ]);
      expect(await readdir(path.join(home, "plugins", "recovery"))).toEqual([
        path.basename(path.dirname(installed.path)),
      ]);
      expect(await readdir(path.join(home, "plugins", ".staging"))).toEqual([]);
      await service.stopAllPlugins();
    },
    30_000,
  );

  it("disables and removes a plugin without touching its source directory", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const cleanupFile = path.join(home, "cleanup.txt");
    const directory = await createPlugin(
      "cleanup-plugin",
      `import { writeFileSync } from "node:fs";
export default function contribute(plugin: unknown) {
  void plugin;
  return () => writeFileSync(${JSON.stringify(cleanupFile)}, "cleaned");
}`,
    );
    const store = createStore(home);
    const service = bindTestSessionHost(
      new PluginService(pino({ level: "silent" }), store, "0.4.0"),
    );
    await service.start();
    await service.installDirectory({ path: directory });

    await expect(service.disablePlugin("cleanup-plugin")).resolves.toMatchObject({
      status: "disabled",
    });
    expect(await readFile(cleanupFile, "utf8")).toBe("cleaned");
    await service.removePlugin("cleanup-plugin");

    expect(await service.listPlugins()).toMatchObject([]);
    await expect(stat(directory)).resolves.toMatchObject({});
    await service.stopAllPlugins();
  }, 20_000);

  it("detaches every plugin synchronously when the global switch turns off and recovers", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const first = await createPlugin(
      "first",
      `export default function contribute(plugin: unknown) { void plugin; return () => undefined; }`,
    );
    const second = await createPlugin(
      "second",
      `export default function contribute(plugin: unknown) { void plugin; return () => undefined; }`,
    );
    // Hold cleanup open so synchronous detach and queued recovery are tested
    // independently of compiler/process startup speed on the runner.
    let finishCleanup = () => undefined;
    const cleanup = new Promise<void>((resolve) => {
      finishCleanup = resolve;
    });
    const running = new Set<string>();
    const runtime: TestPluginRuntime = {
      ...emptyUsageRuntime,
      catalog: () => [...running].map((id) => ({ id, clientBundle: "bundle" })),
      invoke: async (pluginId) => {
        if (!running.has(pluginId)) throw new Error(`Plugin is not available: ${pluginId}`);
        return pluginId;
      },
      getLogs: () => [],
      clearLogs: () => undefined,
      startPlugin: async (pluginId, _path, canPublish) => {
        if (!canPublish()) throw new Error(`Plugin start cancelled: ${pluginId}`);
        running.add(pluginId);
      },
      stopPluginById: async (pluginId) => {
        const existed = running.delete(pluginId);
        await cleanup;
        return existed;
      },
      stopAll: async () => running.clear(),
      subscribe: () => () => undefined,
      bindPaseoSessionHost: () => undefined,
    };
    const store = createStore(home);
    const service = bindTestSessionHost(
      new PluginService(pino({ level: "silent" }), store, "0.4.0", { runtime }),
    );
    try {
      await service.start();
      await service.installDirectory({ path: first });
      await service.installDirectory({ path: second });
      expect(catalogIds(service)).toEqual(["first", "second"]);
      await store.patch({ pluginsEnabled: false });

      expect(service.catalog()).toEqual([]);
      await expect(service.invokePluginRpc("second", "anything", {})).rejects.toThrow(
        "Plugin is not available",
      );
      await store.patch({ pluginsEnabled: true });
      expect(service.catalog()).toEqual([]);
      finishCleanup();
      // Observe recovery itself. Reloading here restarts a healthy plugin and
      // would also conceal a failure to restart it after the global enable.
      await expect
        .poll(() => service.listPlugins(), { timeout: 10_000 })
        .toMatchObject([
          { id: "first", status: "running" },
          { id: "second", status: "running" },
        ]);
    } finally {
      finishCleanup();
      await service.stopAllPlugins();
    }
  }, 20_000);

  it("does not publish an in-flight start after a later global disable", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const store = createStore(home, {
      slow: { source: "directory", path: "/plugins/slow", enabled: true },
    });
    await store.patch({ pluginsEnabled: false });
    const paused = createPausedRuntime();
    const service = new PluginService(pino({ level: "silent" }), store, "0.4.0", {
      runtime: paused.runtime,
    });
    await service.start();

    await store.patch({ pluginsEnabled: true });
    await paused.started;
    await store.patch({ pluginsEnabled: false });
    paused.releaseStart();
    await service.stopAllPlugins();

    expect(service.catalog()).toEqual([]);
    expect(await service.listPlugins()).toMatchObject([
      { id: "slow", path: "/plugins/slow", enabled: true, status: "disabled" },
    ]);
  });

  it("persists overlapping enable and disable without losing either source mutation", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const store = createStore(home, {
      a: { source: "directory", path: "/plugins/a", enabled: false },
      b: { source: "directory", path: "/plugins/b", enabled: true },
    });
    const paused = createPluginSelectivePausedRuntime("unused");
    const service = new PluginService(pino({ level: "silent" }), store, "0.4.0", {
      runtime: paused.runtime,
    });
    await service.start();
    await Promise.all([service.enablePlugin("a"), service.disablePlugin("b")]);
    expect(store.get().plugins).toEqual({
      a: { source: "directory", path: "/plugins/a", enabled: true },
      b: { source: "directory", path: "/plugins/b", enabled: false },
    });
    await service.stopAllPlugins();
  });

  it("clears a failed disable intent so the previous enabled state can publish", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const store = createStore(home, {
      slow: { source: "directory", path: "/plugins/slow", enabled: false },
    });
    const paused = createPausedRuntime();
    const service = new PluginService(pino({ level: "silent" }), store, "0.4.0", {
      runtime: paused.runtime,
    });
    await service.start();
    const enabling = service.enablePlugin("slow");
    await paused.started;
    await writeFile(path.join(home, "config.json"), "invalid JSON");
    await expect(service.disablePlugin("slow")).rejects.toThrow("Invalid JSON");
    paused.releaseStart();
    await expect(enabling).resolves.toMatchObject({ enabled: true, status: "running" });
    expect(service.catalog()).toEqual([{ id: "slow", clientBundle: "bundle" }]);
    await service.stopAllPlugins();
  });

  it("does not publish an in-flight enable after a later plugin disable", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const store = createStore(home, {
      slow: { source: "directory", path: "/plugins/slow", enabled: false },
    });
    const paused = createPausedRuntime();
    const service = new PluginService(pino({ level: "silent" }), store, "0.4.0", {
      runtime: paused.runtime,
    });
    await service.start();

    const enabling = expect(service.enablePlugin("slow")).rejects.toThrow(
      "Plugin start cancelled: slow",
    );
    await paused.started;
    const disabling = service.disablePlugin("slow");
    paused.releaseStart();

    await enabling;
    await expect(disabling).resolves.toMatchObject({ status: "disabled" });
    expect(service.catalog()).toEqual([]);
  });

  it("keeps a later disable authoritative over an enable waiting behind another plugin", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const store = createStore(home, {
      occupier: { source: "directory", path: "/plugins/occupier", enabled: false },
      slow: { source: "directory", path: "/plugins/slow", enabled: false },
    });
    const paused = createPluginSelectivePausedRuntime("occupier");
    const service = new PluginService(pino({ level: "silent" }), store, "0.4.0", {
      runtime: paused.runtime,
    });
    await service.start();

    const occupying = service.enablePlugin("occupier");
    await paused.started;
    const enabling = service.enablePlugin("slow");
    const disabling = service.disablePlugin("slow");
    paused.releaseStart();

    await occupying;
    await expect(enabling).resolves.toMatchObject({
      id: "slow",
      enabled: false,
      status: "disabled",
    });
    await expect(disabling).resolves.toMatchObject({
      id: "slow",
      enabled: false,
      status: "disabled",
    });
    expect(paused.starts).toEqual(["occupier"]);
    expect(service.catalog()).toEqual([{ id: "occupier", clientBundle: "bundle" }]);
  });

  it("notifies exactly once after successful and failed configured installs", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const successful = await createPlugin(
      "successful-install",
      `export default function contribute(plugin: unknown) { void plugin; return () => undefined; }`,
    );
    const failed = await createPlugin(
      "failed-install",
      `export default function contribute(plugin: unknown) { void plugin; throw new Error("startup exploded"); }`,
    );
    const service = createService(home);
    const events: string[] = [];
    service.subscribe((pluginId) => events.push(pluginId));
    await service.start();

    await service.installDirectory({ path: successful });
    expect(events).toEqual(["successful-install"]);

    events.length = 0;
    await expect(service.installDirectory({ path: failed })).rejects.toThrow("startup exploded");
    expect(events).toEqual(["failed-install"]);
    await service.stopAllPlugins();
  });

  it("reports invalid manifests, missing entries, and startup failures", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const invalid = await createPlugin("valid-before-corruption", "export default () => () => {};");
    await writeFile(path.join(invalid, "paseo-plugin.json"), JSON.stringify({}));
    const missingEntry = await createPlugin("missing-entry", "export default () => () => {};");
    await rm(path.join(missingEntry, "index.server.ts"));
    const legacy = await createPlugin("legacy-plugin", "export default () => () => {};");
    await rm(path.join(legacy, "index.server.ts"));
    await writeFile(path.join(legacy, "index.ts"), "export default () => () => {};");
    const startupFailure = await createPlugin(
      "startup-failure",
      `export default function contribute(plugin: unknown) { void plugin; throw new Error("startup exploded"); }`,
    );
    const service = createService(home);
    await service.start();

    await expect(service.installDirectory({ path: invalid })).rejects.toThrow();
    await expect(service.installDirectory({ path: missingEntry })).rejects.toThrow(
      "Plugin entry points are missing",
    );
    await expect(service.installDirectory({ path: legacy })).rejects.toThrow(
      "This plugin was made for the plugin API before 0.8 and cannot run on this version of Fulcra. Ask its author to update it.",
    );
    await expect(service.installDirectory({ path: startupFailure })).rejects.toThrow(
      "startup exploded",
    );
    expect(await service.listPlugins()).toMatchObject([
      expect.objectContaining({
        id: "legacy-plugin",
        status: "failed",
        error:
          "This plugin was made for the plugin API before 0.8 and cannot run on this version of Fulcra. Ask its author to update it.",
      }),
      expect.objectContaining({
        id: "missing-entry",
        status: "failed",
        error: expect.stringContaining("Plugin entry points are missing"),
      }),
      expect.objectContaining({
        id: "startup-failure",
        status: "failed",
        error: "startup exploded",
      }),
    ]);
    await service.stopAllPlugins();
  });

  it("contains cleanup errors and invokes server cleanup once per stopped installation", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-plugin-home-"));
    roots.push(home);
    const cleanupFile = path.join(home, "cleanups.txt");
    const directory = await createPlugin(
      "cleanup-count",
      `import { appendFileSync } from "node:fs";
export default function contribute(plugin: unknown) {
  void plugin;
  return () => {
    appendFileSync(${JSON.stringify(cleanupFile)}, "cleanup\\n");
    throw new Error("cleanup exploded");
  };
}`,
    );
    const service = createService(home);
    await service.start();
    await service.installDirectory({ path: directory });
    await service.reloadPlugin("cleanup-count");
    await service.disablePlugin("cleanup-count");
    await service.enablePlugin("cleanup-count");
    await service.removePlugin("cleanup-count");
    await service.installDirectory({ path: directory });
    await service.stopAllPlugins();

    expect((await readFile(cleanupFile, "utf8")).trim().split("\n")).toHaveLength(4);
  });
});

describe("npm plugin installation", () => {
  let registry: Awaited<ReturnType<typeof startNpmRegistry>>;

  // Give real npm fixture construction its own setup budget so it does not consume
  // the installation journey on Windows.
  beforeAll(async () => {
    const packages = npmPluginPackages();
    const fixture = packages[1];
    packages.push({ ...fixture, version: "2.0.0", tags: ["future"] });
    const failures: Array<[string, Record<string, string>]> = [
      ["bad-manifest", { "paseo-plugin.json": "{}" }],
      [
        "bad-build",
        {
          "paseo-plugin.json": JSON.stringify({
            id: "bad-build",
            requirements: { paseo: ">=0.4.0" },
            build: [[process.execPath, "-e", "throw new Error('preparation failed')"]],
          }),
        },
      ],
      [
        "bad-requirements",
        {
          "paseo-plugin.json": JSON.stringify({
            id: "bad-requirements",
            requirements: { paseo: ">=999.0.0" },
          }),
        },
      ],
      ["bad-code", { "index.server.ts": "invalid syntax !!!" }],
      [
        "bad-activation",
        { "index.server.ts": "export default () => { throw new Error('activation failed'); };" },
      ],
    ];
    const failedPackages = [];
    for (const [name, overrides] of failures) {
      failedPackages.push({ ...fixture, name, files: { ...fixture.files, ...overrides } });
    }
    registry = await startNpmRegistry([
      ...packages,
      {
        name: "paseo-prepared-plugin",
        version: "1.0.0",
        dependencies: { "paseo-fixture-dependency": "1.0.0" },
        scripts: { postinstall: "node -e \"throw new Error('npm lifecycle must not run')\"" },
        files: {
          "nested/paseo-plugin.json": JSON.stringify({
            id: "prepared",
            requirements: { paseo: ">=0.4.0" },
            build: [
              [
                process.execPath,
                "-e",
                "require('node:fs').mkdirSync('server'); require('node:fs').writeFileSync('server/generated.js', 'export default 42;');",
              ],
            ],
          }),
          "nested/index.server.ts": `import generated from "./server/generated.js";
import dependency from "paseo-fixture-dependency";
import { z } from "zod";
export default function contribute() {
  if (generated !== 42 || z.string().parse(dependency) !== "dependency loaded") throw new Error("Preparation failed");
  return () => {};
}`,
        },
      },
      ...failedPackages,
    ]);
  }, 120_000);

  it("preserves dependencies and metadata, and reloads without npm", async () => {
    const home = await mkdtemp(path.join(tmpdir(), "paseo-npm-service-"));
    roots.push(home);
    const previousConfig = process.env.npm_config_userconfig;
    const previousPath = process.env.PATH;
    process.env.npm_config_userconfig = registry.userconfig;
    const store = createStore(home);
    const open = () =>
      bindTestSessionHost(
        new PluginService(pino({ level: "silent" }), store, "0.8.0", {
          managedSources: new ManagedPluginSources(home),
        }),
      );
    let service = open();
    try {
      await service.start();
      const installed = await service.installSource({ source: "npm:paseo-fixture-plugin@^1.0.0" });
      expect(installed).toMatchObject({
        id: "npm-review",
        status: "running",
        installation: {
          identity: { kind: "npm", packageName: "paseo-fixture-plugin", pluginPath: "." },
          currentRevision: "1.1.0",
        },
      });
      expect(installed.commit).toBeUndefined();
      expect(installed.remote).toBeUndefined();
      expect(
        service
          .getLogs("npm-review")
          .map((entry) => entry.message)
          .join("\n"),
      ).toContain("dependency loaded");
      const installRoot = path.dirname(path.dirname(installed.path));
      expect(
        JSON.parse(await readFile(path.join(home, "plugins", "sources.json"), "utf8"))[
          "npm-review"
        ],
      ).toEqual({ kind: "npm" });
      expect(
        JSON.parse(await readFile(path.join(installRoot, "package-lock.json"), "utf8")).packages[
          "node_modules/paseo-fixture-dependency"
        ].version,
      ).toBe("1.0.0");
      for (const [source, id, version] of [
        ["npm:paseo-fixture-plugin@1.0.0", "exact", "1.0.0"],
        ["paseo-fixture-plugin@stable", "tag", "1.0.0"],
        ["npm:@paseo-fixture/review", "scoped", "2.0.0"],
      ]) {
        expect(await service.installSource({ source, id })).toMatchObject({
          id,
          status: "running",
          installation: { currentRevision: version },
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
        });
    try {
      await service.start();
      expect(service.catalog()[0]?.id).toBe(id);
      await expect.poll(compilerChildren, { timeout: 5_000 }).toEqual([]);
      await service.reloadPlugin(id);
      expect(service.catalog()[0]?.id).toBe(id);
      await expect.poll(compilerChildren, { timeout: 5_000 }).toEqual([]);
    } finally {
      await service.stopAllPlugins();
    }
  }, 20_000);
});
<<<<<<< HEAD

async function applyReviewedUpdate(service: PluginService, pluginId: string) {
  const [preview] = await service.previewUpdates({ pluginId });
  expect(preview?.outcome).toBe("update");
  return service.applyUpdates([preview!.proposal!]);
}

it("only the verified embedding-host path enables a trusted claimed bundle", async () => {
  const { TrustedPlugins } = await import("./trusted.js");
  const home = await mkdtemp(path.join(tmpdir(), "cc-enable-"));
  roots.push(home);
  const directory = await createPlugin("cc-bundled", "export default () => {};");
  const trusted = new TrustedPlugins();
  // Verify identity through the same trusted startup table, without granting an ordinary API override.
  Object.defineProperty(trusted, "verifyBundledDirectory", {
    value: async (id: string, candidate: string) =>
      id === "cc-bundled" && candidate === directory ? directory : undefined,
  });
  Object.defineProperty(trusted, "claimsBundle", { value: (id: string) => id === "cc-bundled" });
  const paused = createPausedRuntime();
  paused.releaseStart();
  const service = createService(
    home,
    { "cc-bundled": { source: "directory", path: directory, enabled: false } },
    { runtime: paused.runtime, trustedBundles: trusted },
  );
  try {
    await expect(service.enablePlugin("cc-bundled")).rejects.toThrow();
    await expect(service.enableBundledPlugin("cc-bundled", home)).rejects.toThrow("Verified");
    await service.enableBundledPlugin("cc-bundled", directory);
    expect(catalogIds(service)).toEqual(["cc-bundled"]);
  } finally {
    await service.stopAllPlugins();
    trusted.close();
  }
});
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.4
