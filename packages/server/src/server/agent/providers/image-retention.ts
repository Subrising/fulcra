import { lstat, readdir, unlink } from "node:fs/promises";
import path from "node:path";

export const MAX_PRIVATE_BYTES = 1024 ** 3;
export const MAX_PRIVATE_FILES = 2000;
const managed = /^[0-9a-f]{64}\.(?:jpg|png|webp|gif|bmp|tiff|bin)$/;

export async function trimProviderImages(
  dir: string,
  newest: string,
  limits = { files: MAX_PRIVATE_FILES, bytes: MAX_PRIVATE_BYTES },
) {
  const root = await lstat(dir);
  if (
    !root.isDirectory() ||
    path.dirname(newest) !== dir ||
    (process.platform !== "win32" && (root.uid !== process.getuid?.() || root.mode & 0o077))
  ) {
    throw new Error("Invalid private image directory");
  }
  const files = [];
  let bytes = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !managed.test(entry.name)) continue;
    const file = path.join(dir, entry.name);
    const stat = await lstat(file);
    if (!stat.isFile() || stat.nlink !== 1) continue;
    bytes += stat.size;
    files.push({ file, stat });
  }
  let count = files.length;
  files.sort((a, b) => a.stat.mtimeMs - b.stat.mtimeMs || a.file.localeCompare(b.file));
  for (const { file, stat } of files) {
    if (count <= limits.files && bytes <= limits.bytes) break;
    if (file === newest) continue;
    const current = await lstat(dir);
    if (!current.isDirectory() || current.dev !== root.dev || current.ino !== root.ino) {
      throw new Error("Private image directory changed");
    }
    const now = await lstat(file);
    if (
      !now.isFile() ||
      now.nlink !== 1 ||
      now.ino !== stat.ino ||
      now.dev !== stat.dev ||
      now.size !== stat.size ||
      now.mtimeMs !== stat.mtimeMs
    )
      throw new Error("Image changed");
    await unlink(file);
    bytes -= stat.size;
    count--;
  }
}
