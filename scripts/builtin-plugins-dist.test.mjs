import assert from "node:assert/strict";
<<<<<<< HEAD
import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
=======
import { mkdtemp, readFile, rm } from "node:fs/promises";
>>>>>>> refs/remotes/upstream/tags/v0.23.1
import path from "node:path";
import os from "node:os";
import test from "node:test";
import { fileURLToPath } from "node:url";
import pino from "pino";
import {
  builtinPlugins,
  resolveBuiltinPluginsRoot,
} from "../packages/server/dist/server/server/plugins/builtin/index.js";
import { compileDirectoryPlugin } from "../packages/server/dist/server/server/plugins/compiler.js";
import { readPluginProviderIcon } from "../packages/server/dist/server/server/plugins/provider-icon.js";
import { PluginRuntime } from "../packages/server/dist/server/server/plugins/runtime.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packagedRoot = path.join(repoRoot, "packages/server/dist/server/builtin-plugins");

<<<<<<< HEAD
async function findEntry(directory, names) {
  for (const name of names) {
    const entry = path.join(directory, name);
    if ((await stat(entry).catch(() => null))?.isFile()) return entry;
  }
  return null;
}

test("built output compiles and starts every listed built-in", async (t) => {
=======
test("built output starts every listed built-in from its prebuilt bundles", async () => {
>>>>>>> refs/remotes/upstream/tags/v0.23.1
  assert.equal(resolveBuiltinPluginsRoot(), packagedRoot);
  const { version } = JSON.parse(
    await readFile(path.join(repoRoot, "packages/server/package.json"), "utf8"),
  );
  const settingsDirectory = await mkdtemp(path.join(os.tmpdir(), "builtin-dist-settings-"));
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "builtin-dist-data-"));
  const runtime = new PluginRuntime(pino({ level: "silent" }), version, {
    settingsDirectory,
    dataDirectory,
    compileBuiltinSource: (directory) => assert.fail(`${directory} was compiled at startup`),
  });
  runtime.bindPaseoSessionHost({
    describeHost: () => ({ id: "builtin-dist-test", label: "builtin-dist-test" }),
    async attachPluginSocket(_pluginId, socket) {
      const closed = new Promise((resolve) => socket.once("close", resolve));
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
                serverId: "builtin-dist-test",
                hostname: "builtin-dist-test",
                version,
                features: {},
              },
            },
          }),
        );
      });
      return { closed };
    },
  });
  try {
    const shipped = await readdir(packagedRoot, { withFileTypes: true });
    assert.deepEqual(
      shipped.flatMap((entry) => (entry.isDirectory() ? [entry.name] : [])).sort(),
      [...builtinPlugins].sort(),
      "the built folder and the built-in list must name the same plugins",
    );
    // One subtest for each plugin, so that one failure does not hide the next one.
    for (const id of builtinPlugins) {
<<<<<<< HEAD
      await t.test(id, () =>
        loadBuiltin(runtime, id).catch((error) => {
          throw new Error(`built-in plugin ${id} did not load: ${error.message}`, { cause: error });
        }),
      );
=======
      const directory = path.join(packagedRoot, id);
      const prebuilt = JSON.parse(
        await readFile(path.join(directory, "paseo-plugin.bundles.json"), "utf8"),
      );
      const { serverBundle, clientBundle } = await compileDirectoryPlugin(directory, version, id);
      assert.deepEqual(prebuilt, { serverBundle, clientBundle }, `${id} prebuilt bundles differ`);
      await runtime.startBuiltinPlugin({ id, directory });
      for (const { iconPath } of runtime.getProviderRegistrations(id)) {
        if (iconPath) await readPluginProviderIcon(directory, iconPath);
      }
      assert.ok(runtime.catalog().some((plugin) => plugin.id === id));
      if (id.endsWith("-usage-source")) {
        const sourceId = id.slice(0, -"-usage-source".length);
        assert.ok(
          runtime.getUsageSourceRegistrations(id).some((source) => source.id === sourceId),
          `${id} must register usage source ${sourceId}`,
        );
      }
>>>>>>> refs/remotes/upstream/tags/v0.23.1
    }
  } finally {
    await runtime.stopAll();
    await rm(settingsDirectory, { recursive: true, force: true });
    await rm(dataDirectory, { recursive: true, force: true });
  }
});

async function loadBuiltin(runtime, id) {
  const directory = path.join(packagedRoot, id);
  assert.equal((await readPluginManifest(directory)).id, id);
  const bundles = await compilePlugin({
    server: await findEntry(directory, ["index.server.ts", "index.server.tsx"]),
    client: await findEntry(directory, ["index.client.ts", "index.client.tsx"]),
  });
  assert.ok(bundles.serverBundle, `${id} must compile a server bundle`);
  await runtime.startBuiltinPlugin({ id, directory });
  assert.ok(runtime.catalog().some((plugin) => plugin.id === id));
  if (id.endsWith("-usage-source")) {
    const sourceId = id.slice(0, -"-usage-source".length);
    assert.ok(
      runtime.getUsageSourceRegistrations(id).some((source) => source.id === sourceId),
      `${id} must register usage source ${sourceId}`,
    );
  }
}
