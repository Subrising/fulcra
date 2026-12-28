import { watch } from "node:fs";
import { resolve, win32 } from "node:path";
import { areEquivalentPaths } from "./path.js";

export function watchDirectory(
  directory: string,
  options: { recursive: boolean },
  listener: (eventType: string, filename: string | null) => void,
) {
  const absoluteDirectory = resolve(directory);
  let removed = false;
  const watcher = watch(directory, options, (eventType, filename) => {
    if (removed) return;
    // Windows can repeat this rename in a tight loop until the handle closes.
    if (
      process.platform === "win32" &&
      eventType === "rename" &&
      filename !== null &&
      win32.isAbsolute(filename) &&
      areEquivalentPaths(absoluteDirectory, filename)
    ) {
      removed = true;
      watcher.close();
      watcher.emit(
        "error",
        Object.assign(new Error(`Watched directory was removed: ${directory}`), {
          code: "ENOENT",
          path: directory,
        }),
      );
      return;
    }
    listener(eventType, filename);
  });
  return watcher;
}
