import { EventEmitter } from "node:events";
import { watch, type FSWatcher } from "node:fs";
import { mkdir, mkdtemp, realpath, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, win32 } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { createTestLogger } from "../../test-utils/test-logger.js";
import { createFileObserver } from "../file-observer/index.js";
import { WorkspaceReconciliationService } from "../workspace-reconciliation-service.js";
import {
  createPersistedProjectRecord,
  FileBackedProjectRegistry,
  FileBackedWorkspaceRegistry,
} from "../workspace-registry.js";
import { FileObserver } from "./observer.js";

// Windows integration tests call through to Node. Simulations supply only the event source.
vi.mock(import("node:fs"), async (original) => {
  const fs = await original();
  return { ...fs, watch: vi.fn(fs.watch) };
});

function withPlatform<T>(platform: NodeJS.Platform, run: () => T): T {
  const original = Object.getOwnPropertyDescriptor(process, "platform")!;
  Object.defineProperty(process, "platform", { value: platform });
  try {
    return run();
  } finally {
    Object.defineProperty(process, "platform", original);
  }
}

const sites = ["explorer", "project", "relative project", "recursive"] as const;
type Site = (typeof sites)[number];

async function start(site: Site, root: string, directory: string) {
  if (site === "explorer") {
    const observer = new FileObserver();
    await observer.subscribe({ cwd: root, path: "watched/file.txt" }, () => {});
    return () => observer.dispose();
  }
  if (site === "recursive") {
    // Select the native backend with POSIX paths on Linux.
    const observer =
      process.platform === "linux"
        ? withPlatform("darwin", createFileObserver)
        : createFileObserver();
    await observer.subscribe(directory, () => {});
    return () => observer.close();
  }
  const logger = createTestLogger();
  const projects = new FileBackedProjectRegistry(join(root, "projects.json"), logger);
  const now = new Date().toISOString();
  await projects.upsert(
    createPersistedProjectRecord({
      projectId: "project",
      rootPath: site === "relative project" ? relative(process.cwd(), directory) : directory,
      kind: "non_git",
      projectKey: "local:" + directory,
      displayName: "project",
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    }),
  );
  const service = new WorkspaceReconciliationService({
    logger,
    projectRegistry: projects,
    workspaceRegistry: new FileBackedWorkspaceRegistry(join(root, "workspaces.json"), logger),
  });
  await service.start();
  return () => service.dispose();
}

async function checkRemoval(site: Site, simulate: boolean) {
  // A Windows temp directory can be on another drive.
  const parent = site === "relative project" ? process.cwd() : tmpdir();
  const root = await realpath(await mkdtemp(join(parent, "observer-removal-")));
  const directory = join(root, "watched");
  let stop: (() => void | Promise<void>) | undefined;
  try {
    await mkdir(join(directory, "child"), { recursive: true });
    await writeFile(join(directory, "file.txt"), "one");
    vi.mocked(watch).mockClear();
    if (simulate) {
      vi.mocked(watch).mockImplementationOnce((...args: unknown[]) => {
        const events = new EventEmitter();
        const listener = args.at(-1);
        if (typeof listener !== "function") throw new Error("Missing watch listener");
        events.on("change", (event, name) => listener(event, name));
        return Object.assign(events, {
          close() {
            events.emit("close");
            events.removeAllListeners("close");
          },
        }) as FSWatcher;
      });
    }
    stop = await start(site, root, directory);
    expect(watch).toHaveBeenCalledTimes(1);
    const watcher = vi.mocked(watch).mock.results[0]!.value;
    const errors: string[] = [];
    watcher.on("error", (error: NodeJS.ErrnoException) => errors.push(error.code ?? "unknown"));
    const closed = vi.fn();
    watcher.on("close", closed);

    if (simulate) {
      const name =
        process.platform === "win32"
          ? win32.toNamespacedPath(directory).toUpperCase().replaceAll("\\", "/")
          : directory;
      withPlatform("win32", () => {
        watcher.emit("change", "rename", "file.txt");
        watcher.emit("change", "rename", "child");
        watcher.emit("change", "rename", join(directory, "child"));
        watcher.emit("change", "change", directory);
        expect(errors).toEqual([]);
        expect(closed).not.toHaveBeenCalled();
        watcher.emit("change", "rename", name);
        watcher.emit("change", "rename", name);
      });
    } else {
      const changes = vi.fn();
      watcher.on("change", changes);
      for (const child of ["file.txt", "child"]) {
        const next = child + "-moved";
        await rename(join(directory, child), join(directory, next));
        await vi.waitFor(() => expect(changes).toHaveBeenCalledWith("rename", next));
        expect(closed).not.toHaveBeenCalled();
        expect(errors).toEqual([]);
      }
      await rm(directory, { recursive: true });
      await vi.waitFor(() => expect(closed).toHaveBeenCalled(), { timeout: 3000 });
    }
    expect(errors).toEqual(["ENOENT"]);
    await vi.waitFor(() => expect(closed).toHaveBeenCalledTimes(1));
  } finally {
    await stop?.();
    await rm(root, { recursive: true, force: true });
  }
}

describe.each(sites)("%s", (site) => {
  test("closes the watch on a Windows absolute rename of the root only", () =>
    checkRemoval(site, true));
  test.runIf(process.platform === "win32")(
    "keeps watching child renames until Windows removes the folder",
    () => checkRemoval(site, false),
  );
});
