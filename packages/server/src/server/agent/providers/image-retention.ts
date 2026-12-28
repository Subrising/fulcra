import { evictUnretainedImage } from "../deleted-history.js";
import type { Stats } from "node:fs";
import { lstat, readdir, unlink } from "node:fs/promises";
import path from "node:path";

export const MAX_PRIVATE_BYTES = 1024 ** 3;
export const MAX_PRIVATE_FILES = 2000;
const managed = /^[0-9a-f]{64}\.(?:jpg|png|webp|gif|bmp|tiff|bin)$/;
// Files that something else put in or took out of the folder are seen at the next full listing.
const PUBLICATIONS_PER_LISTING = 100;
const LISTING_GROUP = 64;

interface DirectoryIndex {
  dev: number;
  ino: number;
  /** Size of each managed image, oldest first. */
  sizes: Map<string, number>;
  bytes: number;
  publications: number;
}

// A full listing stats each file. At the cap that is 2000 calls, too slow for each new image.
const indexes = new Map<string, DirectoryIndex>();

async function statIfPresent(file: string) {
  try {
    return await lstat(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

async function sizeOfImage(file: string): Promise<number | undefined> {
  const stat = await lstat(file);
  return stat.isFile() && stat.nlink === 1 ? stat.size : undefined;
}

async function listImages(dir: string, dev: number, ino: number): Promise<DirectoryIndex> {
  const names = (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && managed.test(entry.name))
    .map((entry) => path.join(dir, entry.name));
  const files: { file: string; stat: Stats }[] = [];
  // In groups: one stat after the other costs one event-loop turn for each of up to 2000 files.
  for (let start = 0; start < names.length; start += LISTING_GROUP) {
    const group = names.slice(start, start + LISTING_GROUP);
    const stats = await Promise.all(group.map((file) => lstat(file)));
    stats.forEach((stat, i) => {
      if (stat.isFile() && stat.nlink === 1) files.push({ file: group[i]!, stat });
    });
  }
  files.sort((a, b) => a.stat.mtimeMs - b.stat.mtimeMs || a.file.localeCompare(b.file));
  return {
    dev,
    ino,
    sizes: new Map(files.map(({ file, stat }) => [file, stat.size])),
    bytes: files.reduce((total, { stat }) => total + stat.size, 0),
    publications: 0,
  };
}

function forget(index: DirectoryIndex, file: string) {
  index.bytes -= index.sizes.get(file) ?? 0;
  index.sizes.delete(file);
}

export async function trimProviderImages(
  dir: string,
  newest: string,
  limits = { files: MAX_PRIVATE_FILES, bytes: MAX_PRIVATE_BYTES },
  /** What the caller has just read and written: the folder, and the size of `newest`. */
  known?: { root: Stats; size: number },
) {
  const root = known?.root ?? (await lstat(dir));
  if (
    !root.isDirectory() ||
    path.dirname(newest) !== dir ||
    (process.platform !== "win32" && (root.uid !== process.getuid?.() || root.mode & 0o077))
  ) {
    throw new Error("Invalid private image directory");
  }
  let index = indexes.get(dir);
  if (
    !index ||
    index.dev !== root.dev ||
    index.ino !== root.ino ||
    ++index.publications >= PUBLICATIONS_PER_LISTING
  ) {
    index = await listImages(dir, root.dev, root.ino);
    indexes.set(dir, index);
  } else {
    const size = known?.size ?? (await sizeOfImage(newest));
    forget(index, newest);
    if (size !== undefined) {
      index.sizes.set(newest, size);
      index.bytes += size;
    }
  }
  await evictOldest(dir, index, newest, limits);
}

async function evictOldest(
  dir: string,
  index: DirectoryIndex,
  newest: string,
  limits: { files: number; bytes: number },
) {
  for (const [file, size] of index.sizes) {
    if (index.sizes.size <= limits.files && index.bytes <= limits.bytes) break;
    if (file === newest) continue;
    const current = await lstat(dir);
    if (!current.isDirectory() || current.dev !== index.dev || current.ino !== index.ino) {
      throw new Error("Private image directory changed");
    }
    const now = await statIfPresent(file);
    if (now && now.isFile() && now.nlink === 1) {
      if (now.size !== size) throw new Error("Image changed");
      if (path.basename(dir) === "paseo-attachments") await evictUnretainedImage(file);
      else await unlink(file);
    }
    forget(index, file);
  }
}
