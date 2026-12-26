import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import type { fork } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, test, vi } from "vitest";
import { inspectOutOfProcess } from "./directory-access.js";
import { PluginCompiler } from "./plugins/compiler.js";
import { createTempDirSync } from "../test-utils/temp-dir.js";
import { launchTerminalWorker } from "../terminal/terminal-worker-launch.js";
import { resolveWorkerExecArgv as pluginHostExecArgv } from "./plugins/runtime.js";
import { resolveWorkerExecArgv as speechWorkerExecArgv } from "./speech/providers/local/worker-client.js";

// FULCRA(security): no child of the daemon opens a Node inspector on SIGUSR1 (FU-466 of 0.2.48).

const launched = vi.hoisted(() => ({ args: [] as string[] }));
vi.mock("./paseo-env.js", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  buildSelfNodeCommand: (args: string[]) => {
    launched.args = args;
    return { command: process.execPath, args: ["-e", "process.exit(1)"], env: process.env };
  },
}));

const packagedUrl = pathToFileURL("/app/dist/server/server/module.js").href;
const sourceUrl = pathToFileURL("/repo/packages/server/src/server/plugins/module.ts").href;

describe("daemon children start without a SIGUSR1 inspector", () => {
  test.each([
    ["plugin host", pluginHostExecArgv],
    ["speech worker", speechWorkerExecArgv],
  ])("%s", (_name, execArgv) => {
    expect(execArgv(packagedUrl)).toEqual(["--disable-sigusr1"]);
    expect(execArgv(sourceUrl).slice(0, 2)).toEqual([
      "--disable-sigusr1",
      "--experimental-strip-types",
    ]);
  });

  test("plugin compiler", async () => {
    let execArgv: string[] = [];
    const compiler = new PluginCompiler(((_url: URL, _args: string[], options: object) => {
      execArgv = (options as { execArgv: string[] }).execArgv;
      throw new Error("made-up fork");
    }) as unknown as typeof fork);
    await expect(compiler.run({ kind: "prepare" } as never)).rejects.toThrow("made-up fork");
    expect(execArgv[0]).toBe("--disable-sigusr1");
  });

  test.skipIf(process.platform === "win32")("folder check child", async () => {
    const dir = createTempDirSync("child-argv-check-");
    const record = path.join(dir, "args");
    const fake = path.join(dir, "fake-node");
    writeFileSync(fake, `#!/bin/sh\nprintf '%s' "$1" > "${record}"\n`);
    chmodSync(fake, 0o700);
    await inspectOutOfProcess([dir], { timeoutMs: 5000, execPath: fake });
    expect(readFileSync(record, "utf8")).toBe("--disable-sigusr1");
  });

  // Ways to start the daemon that do not go through the command line or the desktop app.
  test.each([
    ["npm start", "packages/server/package.json", /"start": "node --disable-sigusr1 dist/],
    [
      "Nix wrapper",
      "nix/package.nix",
      /--add-flags "--disable-sigusr1 \$out[^"]*supervisor-entrypoint/,
    ],
    [
      "Docker entrypoint",
      "docker/base/rootfs/usr/local/bin/paseo-docker-entrypoint",
      /exec gosu paseo node --disable-sigusr1 "\$entry"[\s\S]*exec node --disable-sigusr1 "\$entry"/,
    ],
  ])("%s", (_name, file, expected) => {
    const root = fileURLToPath(new URL("../../../../", import.meta.url));
    expect(readFileSync(path.join(root, file), "utf8")).toMatch(expected);
  });

  // The launcher starts the worker with its own Node flags, so the worker gets the flag too.
  test("terminal worker launcher", async () => {
    const home = createTempDirSync("child-argv-");
    await expect(
      launchTerminalWorker({
        paseoHome: home,
        paseoVersion: "0.0.0",
        entry: { scriptPath: "worker.mjs", execArgv: [] },
      }),
    ).rejects.toThrow("Terminal worker failed to start");
    expect(launched.args.slice(0, 2)).toEqual(["--disable-sigusr1", "worker.mjs"]);
  });
});
