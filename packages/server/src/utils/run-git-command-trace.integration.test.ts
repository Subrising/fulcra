import { setProcessSpawnBackend } from "@getpaseo/plugin/internal/process-backend";
<<<<<<< HEAD
import type { ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
=======
import { ChildProcess } from "node:child_process";
>>>>>>> refs/remotes/upstream/tags/v0.23.1
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProcessLauncher } from "../process-launcher/index.js";
import { flushGitCommandTrace } from "./git-command-trace.js";
import { runGitCommand } from "./run-git-command.js";

// Like a proxied child: no pid when returned, then spawn, exit and close arrive
// without yielding to promise continuations.
class ImmediatelyClosingChild extends ChildProcess {
  override pid: number | undefined = undefined;
  override stdin = null;
  override stdout = new PassThrough();
  override stderr = new PassThrough();

  constructor(spawnedPid: number) {
    super();
    process.nextTick(() => {
      this.pid = spawnedPid;
      this.emit("spawn");
      this.emit("exit", 0, null);
      this.emit("close", 0, null);
    });
  }
}

describe("git command trace", () => {
  const tempDirectories: string[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    await Promise.all(
      tempDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
    );
  });

  async function traceGitCommands() {
    const directory = await mkdtemp(path.join(tmpdir(), "paseo-git-trace-"));
    tempDirectories.push(directory);
    const tracePath = path.join(directory, "git.jsonl");
    vi.stubEnv("PASEO_GIT_TRACE_FILE", tracePath);

    return {
      directory,
      async readSingleEvent(): Promise<Record<string, unknown>> {
        await flushGitCommandTrace();
        const lines = (await readFile(tracePath, "utf8")).trim().split("\n");
        expect(lines).toHaveLength(1);
        return JSON.parse(lines[0]) as Record<string, unknown>;
      },
    };
  }

  it("writes one asynchronous settlement record for a real git process", async () => {
    const { directory, readSingleEvent } = await traceGitCommands();

    await runGitCommand(["--version"], { cwd: directory });

    expect(await readSingleEvent()).toMatchObject({
      kind: "git_command",
      event: "settled",
      args: ["--version"],
      cwd: directory,
      queue: {
        submitted: { active: 0, pending: 0 },
        started: expect.objectContaining({
          active: expect.any(Number),
          pending: expect.any(Number),
        }),
      },
      queueWaitMs: expect.any(Number),
      spawnCallMs: expect.any(Number),
      pid: expect.any(Number),
      outcome: "closed",
      exitCode: 0,
      signal: null,
      durationMs: expect.any(Number),
    });
  });

<<<<<<< HEAD
  it("records the pid when a fast command spawns, exits and closes in one event-loop turn", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "paseo-git-trace-fast-"));
    tempDirectories.push(directory);
    const tracePath = path.join(directory, "git-fast.jsonl");
    vi.stubEnv("PASEO_GIT_TRACE_FILE", tracePath);

    setProcessSpawnBackend({
      spawn: () => {
        const child = Object.assign(new EventEmitter(), {
          pid: undefined as number | undefined,
          stdin: null,
          stdout: new PassThrough(),
          stderr: new PassThrough(),
          kill: () => true,
        });
        setImmediate(() => {
          child.pid = 4321;
          child.emit("spawn");
          child.emit("exit", 0, null);
          child.emit("close", 0, null);
        });
        return child as unknown as ChildProcess;
      },
      execFile: () => Promise.reject(new Error("not used")),
=======
  it("records the pid of a proxied child that closes as soon as it spawns", async () => {
    const { directory, readSingleEvent } = await traceGitCommands();

    setProcessSpawnBackend({
      ...createProcessLauncher({ mode: "direct" }),
      spawn: () => new ImmediatelyClosingChild(4242),
>>>>>>> refs/remotes/upstream/tags/v0.23.1
    });
    try {
      await runGitCommand(["--version"], { cwd: directory });
    } finally {
      setProcessSpawnBackend(null);
    }
<<<<<<< HEAD
    await flushGitCommandTrace();

    const event = JSON.parse(await readFile(tracePath, "utf8")) as Record<string, unknown>;
    expect(event).toMatchObject({ pid: 4321, outcome: "closed", exitCode: 0 });
=======

    expect(await readSingleEvent()).toMatchObject({
      event: "settled",
      pid: 4242,
      outcome: "closed",
    });
>>>>>>> refs/remotes/upstream/tags/v0.23.1
  });

  it.runIf(process.platform === "linux")(
    "records the spawned pid on the async spawn event when the proxy process launcher is active",
    async () => {
      const { directory, readSingleEvent } = await traceGitCommands();

      const launcher = createProcessLauncher({ mode: "proxy" });
      await launcher.start();
      setProcessSpawnBackend(launcher);
      try {
        await runGitCommand(["--version"], { cwd: directory });
      } finally {
        setProcessSpawnBackend(null);
        await launcher.close();
      }

      expect(await readSingleEvent()).toMatchObject({
        kind: "git_command",
        event: "settled",
        pid: expect.any(Number),
        outcome: "closed",
        exitCode: 0,
      });
    },
  );
});
