import { watch } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { FileObserver } from "./observer.js";

// Record the real handle so the test can deliver the Windows event on any host.
vi.mock(import("node:fs"), async (original) => {
  const fs = await original();
  return { ...fs, watch: vi.fn(fs.watch) };
});

async function checkRemoval(simulate: boolean) {
  const root = await mkdtemp(join(tmpdir(), "observer-removal-"));
  const directory = join(root, "watched");
  const observer = new FileObserver();
  try {
    await mkdir(directory);
    await writeFile(join(directory, "file.txt"), "one");
    vi.mocked(watch).mockClear();
    await observer.subscribe({ cwd: root, path: "watched/file.txt" }, () => {});
    expect(watch).toHaveBeenCalledTimes(1);
    const watcher = vi.mocked(watch).mock.results[0]!.value;
    const errors: string[] = [];
    watcher.on("error", (error: NodeJS.ErrnoException) => errors.push(error.code ?? "unknown"));
    const closed = vi.fn();
    watcher.on("close", closed);

    if (simulate) {
      const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
      Object.defineProperty(process, "platform", { value: "win32" });
      try {
        watcher.emit("change", "rename", "child.txt");
        expect(errors).toEqual([]);
        watcher.emit("change", "rename", directory);
      } finally {
        Object.defineProperty(process, "platform", platform);
      }
    } else {
      await rm(directory, { recursive: true });
      await vi.waitFor(() => expect(closed).toHaveBeenCalled(), { timeout: 3000 });
    }
    expect(errors).toEqual(["ENOENT"]);
    await vi.waitFor(() => expect(closed).toHaveBeenCalledTimes(1));
  } finally {
    observer.dispose();
    await rm(root, { recursive: true, force: true });
  }
}

test("closes the watch on a Windows absolute rename event", () => checkRemoval(true));

test.runIf(process.platform === "win32")("closes the watch when Windows removes the folder", () =>
  checkRemoval(false),
);
