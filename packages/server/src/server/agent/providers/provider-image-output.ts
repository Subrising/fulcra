<<<<<<< HEAD
import { createHash } from "node:crypto";
import * as fsSync from "node:fs";
import os from "node:os";
=======
import { createHash, randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import { setImmediate } from "node:timers/promises";
>>>>>>> refs/remotes/upstream/tags/v0.21.6
import path from "node:path";
import { parseLocalImagePath } from "@getpaseo/protocol/path-utils";

import { resolvePaseoHome } from "../../paseo-home.js";
import type { AgentTimelineItem } from "../agent-sdk-types.js";

export interface ProviderImageOutput {
  path?: string | null;
  url?: string | null;
  data?: string | null;
  mimeType?: string | null;
  altText?: string | null;
}

export interface MaterializedProviderImage {
  path: string;
}

const materializedFacts = new WeakMap<object, { sha256: string; size: number }>();
export function materializedNativeImageFact(
  image: MaterializedProviderImage,
): { sha256: string; size: number } | undefined {
  const fact = materializedFacts.get(image);
  return fact ? { ...fact } : undefined;
}
const PROVIDER_IMAGE_ATTACHMENT_DIR = "paseo-attachments";
const PRIVATE_ATTACHMENT_DIR_MODE = 0o700;
const MATERIALIZED_IMAGE_FILE_MODE = 0o600;

<<<<<<< HEAD
const MAX_IMAGE_BYTES = 16 * 1024 * 1024;
// Upstream name for the per-image limit. Fulcra keeps its 16 MiB bound.
export const MAX_PROVIDER_IMAGE_BYTES = MAX_IMAGE_BYTES;
// FULCRA(image-retention): retention is a rolling window. At the cap the least recently written images
// are deleted to make room, instead of refusing every new image for the rest of the daemon run.
export const MAX_PRIVATE_BYTES = 1024 * 1024 * 1024;
export const MAX_PRIVATE_FILES = 2000;
/** Shown for an image that was deleted to make room; other missing files keep their own error. */
export const EVICTED_PROVIDER_IMAGE_MESSAGE = "Image no longer kept";
// Names of images deleted to make room, oldest first; bounded so a long run cannot grow it forever.
const MAX_EVICTED_NAMES = 100_000;
const evictedNames = new Set<string>();
// Darwin's O_NOFOLLOW_ANY rejects symlinks in every path component, not just the leaf.
const noFollowAny = process.platform === "darwin" ? 0x20000000 : 0;
interface PrivateRoot {
  path: string;
  fd: number;
  dev: number;
  ino: number;
  files: Map<string, { dev: number; ino: number; size: number; mtimeMs: number }>;
  bytes: number;
  ancestors: Array<{ path: string; dev: number; ino: number }>;
}
let privateRoot: PrivateRoot | undefined;
function checkRoot(root: PrivateRoot): void {
  for (const ancestor of root.ancestors) {
    const current = fsSync.lstatSync(ancestor.path);
    if (!current.isDirectory() || current.dev !== ancestor.dev || current.ino !== ancestor.ino)
      throw new Error("Private image ancestor replaced");
  }

  const descriptor = fsSync.fstatSync(root.fd),
    observed = fsSync.lstatSync(root.path);
  if (
    !observed.isDirectory() ||
    observed.dev !== root.dev ||
    observed.ino !== root.ino ||
    descriptor.dev !== root.dev ||
    descriptor.ino !== root.ino ||
    (observed.mode & 0o777) !== 0o700 ||
    (process.geteuid && observed.uid !== process.geteuid())
  )
    throw new Error("Private image root replaced");
}
function getPrivateRoot(): PrivateRoot {
  if (process.platform !== "darwin" && process.platform !== "linux")
    throw new Error("Confined image materialization unavailable");
  if (privateRoot) {
    try {
      checkRoot(privateRoot);
      return privateRoot;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      // A missing pathname may be a still-live renamed directory. Never release its pool while
      // it may still hold images. Linux reports a removed directory with nlink 0. FULCRA(image-retention):
      // APFS reports nlink 2 + entries, so on macOS nlink 2 means the directory is empty (removed,
      // or renamed and empty): releasing its pool loses no image. Otherwise every later image
      // failed after macOS cleared its temporary folder.
      const retained = fsSync.fstatSync(privateRoot.fd);
      const released =
        retained.nlink === 0 || (process.platform === "darwin" && retained.nlink <= 2);
      if (retained.dev !== privateRoot.dev || retained.ino !== privateRoot.ino || !released)
        throw new Error("Private image root moved or deletion unproved", { cause: error });
      fsSync.closeSync(privateRoot.fd);
      privateRoot = undefined;
    }
  }
  const parent = fsSync.realpathSync(os.tmpdir());
  const dir = fsSync.mkdtempSync(path.join(parent, PROVIDER_IMAGE_ATTACHMENT_DIR_PREFIX));
  const created = fsSync.lstatSync(dir);
  const fd = fsSync.openSync(
    dir,
    fsSync.constants.O_RDONLY |
      fsSync.constants.O_DIRECTORY |
      (noFollowAny || fsSync.constants.O_NOFOLLOW),
  );
  const stat = fsSync.fstatSync(fd);
  if (stat.dev !== created.dev || stat.ino !== created.ino || !stat.isDirectory()) {
    fsSync.closeSync(fd);
    throw new Error("Private image creation replaced");
  }
  fsSync.fchmodSync(fd, PRIVATE_ATTACHMENT_DIR_MODE);
  const ancestors: Array<{ path: string; dev: number; ino: number }> = [];
  for (let current = parent; ; current = path.dirname(current)) {
    const value = fsSync.lstatSync(current);
    ancestors.push({ path: current, dev: value.dev, ino: value.ino });
    if (path.dirname(current) === current) break;
  }
  const root = {
    path: dir,
    fd,
    dev: stat.dev,
    ino: stat.ino,
    files: new Map(),
    bytes: 0,
    ancestors,
  };
  checkRoot(root);
  privateRoot = root;
  return root;
}
function rememberEvicted(name: string): void {
  evictedNames.add(name);
  if (evictedNames.size > MAX_EVICTED_NAMES) {
    const oldest = evictedNames.values().next().value;
    if (oldest !== undefined) evictedNames.delete(oldest);
  }
}
// Deletes the least recently written image (Map order is write order). Only the exact inode this
// run wrote is removed; a replaced or missing one is just forgotten.
function evictOldest(root: PrivateRoot): void {
  const oldest = root.files.entries().next().value;
  if (!oldest) return;
  const [name, known] = oldest;
  const entryPath =
    process.platform === "linux" ? `/proc/self/fd/${root.fd}/${name}` : path.join(root.path, name);
  let current: fsSync.Stats | undefined;
  try {
    current = fsSync.lstatSync(entryPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  // A replaced entry is never deleted (it is not the file this run wrote); it is only forgotten, so one
  // replaced file cannot stop every later image at the cap. Linux reuses a freed inode number at once,
  // so size and modification time must also match the file this run wrote.
  const ours =
    current?.isFile() &&
    current.dev === known.dev &&
    current.ino === known.ino &&
    current.size === known.size &&
    current.mtimeMs === known.mtimeMs;
  if (ours) fsSync.unlinkSync(entryPath);
  root.files.delete(name);
  root.bytes -= known.size;
  if (ours || !current) rememberEvicted(name);
}
/** True when `filePath` is a provider image this daemon run deleted to make room for newer ones. */
export function isEvictedProviderImage(filePath: string): boolean {
  if (!privateRoot || path.dirname(filePath) !== privateRoot.path) return false;
  return evictedNames.has(path.basename(filePath));
=======
let attachmentDirectory: Promise<string> | undefined;
const pendingWrites = new Map<string, Promise<MaterializedProviderImage>>();

function getMaterializedImageAttachmentDir(): Promise<string> {
  attachmentDirectory ??= createAttachmentDirectory().catch((error) => {
    attachmentDirectory = undefined;
    throw error;
  });
  return attachmentDirectory;
}

async function createAttachmentDirectory(): Promise<string> {
  const dir = path.join(resolvePaseoHome(), PROVIDER_IMAGE_ATTACHMENT_DIR);
  await fs.mkdir(dir, { recursive: true, mode: PRIVATE_ATTACHMENT_DIR_MODE });
  return dir;
}

function isMissingPath(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException).code;
  return code === "ENOENT" || code === "ENOTDIR";
>>>>>>> refs/remotes/upstream/tags/v0.21.6
}
function getImageExtension(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    case "image/bmp":
      return "bmp";
    case "image/tiff":
      return "tiff";
    default:
      return "bin";
  }
}

<<<<<<< HEAD
function normalizeImageData(mimeType: string, data: string): { mimeType: string; data: string } {
  if (data.startsWith("data:")) {
    const match = data.match(/^data:([^;]+);base64,(.*)$/);
    if (match) {
      return { mimeType: match[1], data: match[2] };
    }
  }
  return { mimeType, data };
}

function validateDestination(
  before: fsSync.Stats,
  created: boolean,
  known: { dev: number; ino: number; size: number; mtimeMs: number } | undefined,
): void {
  if (
    !before.isFile() ||
    before.nlink !== 1 ||
    (before.mode & 0o777) !== 0o600 ||
    (process.geteuid && before.uid !== process.geteuid()) ||
    (!created &&
      (!known ||
        known.dev !== before.dev ||
        known.ino !== before.ino ||
        known.size !== before.size))
  )
    throw new Error("Private image destination refused");
}
function decodeBoundedImage(image: { data: string; mimeType: string | null }) {
  // Reject before allocating a root or opening any destination. Retention is separately bounded.
  if (image.data.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 256)
    throw new Error("Native image exceeds byte limit");
  const normalized = normalizeImageData(image.mimeType ?? "image/png", image.data);
  const bytes = Buffer.from(normalized.data, "base64");
  if (bytes.length < 1 || bytes.length > MAX_IMAGE_BYTES)
    throw new Error("Native image exceeds byte limit");
  return { normalized, bytes };
}
// Filenames are a content hash of the bytes so re-materializing the same image
// within a process reuses the existing temp file instead of leaking a fresh one
// for repeated image blocks or history replay.
export function materializeProviderImage(image: {
  data: string;
  mimeType: string | null;
}): MaterializedProviderImage {
  const { normalized, bytes } = decodeBoundedImage(image);
  const hash = createHash("sha256").update(bytes).digest("hex");
  const name = `${hash}.${getImageExtension(normalized.mimeType)}`;
  const root = getPrivateRoot();
  checkRoot(root);
  const known = root.files.get(name);
  if (!known) {
    while (
      root.files.size > 0 &&
      (root.files.size >= MAX_PRIVATE_FILES || root.bytes + bytes.length > MAX_PRIVATE_BYTES)
    )
      evictOldest(root);
    evictedNames.delete(name);
  }
  const filePath = path.join(root.path, name);
  const openPath = process.platform === "linux" ? `/proc/self/fd/${root.fd}/${name}` : filePath;
  let descriptor: number,
    created = false;
  try {
    descriptor = fsSync.openSync(
      openPath,
      fsSync.constants.O_RDWR |
        fsSync.constants.O_CREAT |
        fsSync.constants.O_EXCL |
        (noFollowAny || fsSync.constants.O_NOFOLLOW),
      MATERIALIZED_IMAGE_FILE_MODE,
    );
    created = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST" || !known) throw error;
    descriptor = fsSync.openSync(
      openPath,
      fsSync.constants.O_RDONLY | (noFollowAny || fsSync.constants.O_NOFOLLOW),
    );
  }
  try {
    checkRoot(root);
    const before = fsSync.fstatSync(descriptor);
    validateDestination(before, created, known);
    // Exclusive new inode only. Reuse is read-only; never truncate/chmod an existing path.
    if (!known) {
      root.bytes += bytes.length;
      root.files.set(name, {
        dev: before.dev,
        ino: before.ino,
        size: bytes.length,
        mtimeMs: before.mtimeMs,
      });
    }
    if (created) fsSync.writeFileSync(descriptor, bytes);
    const after = fsSync.fstatSync(descriptor),
      observed = Buffer.alloc(bytes.length);
    fsSync.readSync(descriptor, observed, 0, observed.length, 0);
    checkRoot(root);
    if (
      after.nlink !== 1 ||
      after.dev !== before.dev ||
      after.ino !== before.ino ||
      after.size !== bytes.length ||
      !observed.equals(bytes)
    )
      throw new Error("Native image materialization changed");
    // Reuse moves the image to the newest end (Map order is the eviction order), so an image shown
    // again, for example on history replay, is not the next one deleted.
    root.files.delete(name);
    root.files.set(name, {
      dev: after.dev,
      ino: after.ino,
      size: after.size,
      mtimeMs: after.mtimeMs,
    });
    const result = { path: filePath };
    materializedFacts.set(result, { sha256: hash, size: bytes.length });
    return result;
  } finally {
    fsSync.closeSync(descriptor);
=======
// 128 MiB admits the measured 64 MiB fixture with headroom while bounding disk
// and decoding per image. This is materialization admission, not a wire schema limit.
export const MAX_PROVIDER_IMAGE_BYTES = 128 * 1024 * 1024;
const BASE64_CHUNK_CHARACTERS = 1024 * 1024; // Multiple of four; decode units stay aligned.
const DECODE_SLICE_MS = 10;
let decodeBudgetMs = DECODE_SLICE_MS;
let pendingDecodeYield: Promise<void> | undefined;

async function refillDecodeBudget(): Promise<void> {
  await setImmediate();
  decodeBudgetMs = DECODE_SLICE_MS;
  pendingDecodeYield = undefined;
}

export async function materializeProviderImage(image: {
  data: string;
  mimeType: string | null;
}): Promise<MaterializedProviderImage> {
  const maxEncodedCharacters = Math.ceil(MAX_PROVIDER_IMAGE_BYTES / 3) * 4;
  // Check length before inspecting/copying the payload, including a bounded data URI header.
  if (image.data.length > maxEncodedCharacters + 256) {
    throw new Error(`Image attachment exceeds ${MAX_PROVIDER_IMAGE_BYTES} bytes`);
  }
  let data = image.data;
  let mimeType = image.mimeType ?? "image/png";
  if (data.startsWith("data:")) {
    const separator = data.indexOf(";base64,");
    if (separator >= 0 && separator < 256) {
      mimeType = data.slice(5, separator);
      data = data.slice(separator + 8);
    }
  }
  if (data.length > maxEncodedCharacters) {
    throw new Error(`Image attachment exceeds ${MAX_PROVIDER_IMAGE_BYTES} bytes`);
  }
  const hash = createHash("sha256");
  for await (const bytes of decodeImage(data)) hash.update(bytes);
  const filename = `${hash.digest("hex")}.${getImageExtension(mimeType)}`;
  const directory = getMaterializedImageAttachmentDir();
  const dir = await directory;
  try {
    return await materializeInDirectory(dir, filename, data);
  } catch (error) {
    if (!isMissingPath(error)) throw error;
    // Other requests may have already replaced the directory after the same deletion.
    if (attachmentDirectory === directory) attachmentDirectory = undefined;
    const replacement = await getMaterializedImageAttachmentDir();
    return materializeInDirectory(replacement, filename, data);
  }
}

function materializeInDirectory(
  dir: string,
  filename: string,
  data: string,
): Promise<MaterializedProviderImage> {
  const filePath = path.join(dir, filename);
  const pending = pendingWrites.get(filePath);
  if (pending) return pending;

  const write = publishImage(dir, filePath, data).finally(() => {
    pendingWrites.delete(filePath);
  });
  pendingWrites.set(filePath, write);
  return write;
}

async function publishImage(
  dir: string,
  filePath: string,
  data: string,
): Promise<MaterializedProviderImage> {
  const [directory, existing] = await Promise.allSettled([fs.lstat(dir), fs.stat(filePath)]);
  if (directory.status === "rejected") throw directory.reason;
  const stats = directory.value;
  const uid = process.platform === "win32" ? undefined : process.getuid?.();
  if (
    !stats.isDirectory() ||
    (uid !== undefined && (stats.uid !== uid || (stats.mode & 0o077) !== 0))
  ) {
    throw Object.assign(new Error("Private image attachment directory is unavailable"), {
      code: "ENOENT",
    });
  }
  if (existing.status === "fulfilled") return { path: filePath };
  if (!isMissingPath(existing.reason)) throw existing.reason;

  const stagingPath = path.join(dir, `.pending-${randomUUID()}`);
  const file = await fs.open(stagingPath, "wx", MATERIALIZED_IMAGE_FILE_MODE);
  try {
    try {
      // Restore owner permissions if the umask masked them at open.
      await file.chmod(MATERIALIZED_IMAGE_FILE_MODE);
      // Decode again only for new content, retaining one chunk at a time.
      for await (const bytes of decodeImage(data)) await file.writeFile(bytes);
    } finally {
      await file.close();
    }
    await fs.rename(stagingPath, filePath);
    return { path: filePath };
  } catch (error) {
    await fs.unlink(stagingPath).catch((cleanupError) => {
      if (!isMissingPath(cleanupError)) throw cleanupError;
    });
    throw error;
  }
}

async function* decodeImage(data: string): AsyncGenerator<Buffer> {
  let carry = "";
  let decodedBytes = 0;
  for (let offset = 0; offset < data.length; offset += BASE64_CHUNK_CHARACTERS) {
    let pause = pendingDecodeYield;
    while (pause) {
      await pause;
      pause = pendingDecodeYield;
    }
    // Charge synchronous work across decoders. File I/O and idle time leave the budget intact.
    const startedAt = performance.now();
    // Buffer.from ignores non-base64 characters. Carry incomplete quartets so
    // line-wrapped payloads decode identically across chunk boundaries.
    const chunk =
      carry +
      data.slice(offset, offset + BASE64_CHUNK_CHARACTERS).replace(/[^A-Za-z0-9+/_=-]/g, "");
    const finalChunk = offset + BASE64_CHUNK_CHARACTERS >= data.length || chunk.includes("=");
    const end = finalChunk ? chunk.length : chunk.length - (chunk.length % 4);
    const bytes = Buffer.from(chunk.slice(0, end), "base64");
    decodeBudgetMs -= performance.now() - startedAt;
    if (decodeBudgetMs <= 0) pendingDecodeYield = refillDecodeBudget();
    carry = chunk.slice(end);
    decodedBytes += bytes.length;
    if (decodedBytes > MAX_PROVIDER_IMAGE_BYTES)
      throw new Error("Image attachment exceeds size limit");
    yield bytes;
    if (finalChunk) break;
>>>>>>> refs/remotes/upstream/tags/v0.21.6
  }
}

// Recognizes markdown rendered for a materialized provider image: its source is a content-hashed
// file in the attachments dir. Matching the full <hash>.<ext> shape (not just a leading "![")
// keeps user-authored text from being mistaken for a provider image during history replay. The
// separator still accepts old doubled-backslash Windows history; new Windows output uses file URIs.
const PROVIDER_IMAGE_MARKDOWN = new RegExp(
  `^!\\[[^\\]]*\\]\\([^)]*${PROVIDER_IMAGE_ATTACHMENT_DIR}(?:-[^/\\\\)]+)?[/\\\\]+(?:[^/\\\\)]+[/\\\\]+)?[0-9a-f]{64}\\.[a-z0-9]+\\)`,
);

export function isProviderImageMarkdown(text: string): boolean {
  return PROVIDER_IMAGE_MARKDOWN.test(text.trimStart());
}

interface RenderProviderImageOutputOptions {
  // Fulcra materializes synchronously into its confined root; upstream callers may pass an async one.
  materialize?: (image: {
    data: string;
    mimeType: string | null;
<<<<<<< HEAD
  }) => MaterializedProviderImage | Promise<MaterializedProviderImage>;
=======
  }) => Promise<MaterializedProviderImage>;
  toolCallId?: string | null;
  imageIndex?: number;
  messageId?: string | null;
}

export function createProviderImageMessageId(
  toolCallId: string | null | undefined,
  imageIndex = 0,
): string | undefined {
  const normalized = nonEmptyString(toolCallId);
  if (!normalized) {
    return undefined;
  }
  return `tool-image:${normalized}:${imageIndex}`;
>>>>>>> refs/remotes/upstream/tags/v0.21.6
}

function nonEmptyString(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function isDataImageSource(source: string): boolean {
  return source.trim().toLowerCase().startsWith("data:image/");
}

function escapeMarkdownImageAlt(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\]/g, "\\]");
}

function encodeFilePath(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

const OMITTED_PROVIDER_IMAGE_MESSAGE =
  "Image output was omitted because it was not available as a file path or URL.";

function markdownImageSource(value: string): string | null {
  if (/^(https?:|blob:)/i.test(value)) {
    return value;
  }

  const parsed = parseLocalImagePath(value);
  if (!parsed) {
    return null;
  }

  switch (parsed.kind) {
    case "drive": {
      const drive = parsed.path.slice(0, 2);
      return `file:///${drive}${encodeFilePath(parsed.path.slice(2))}`;
    }
    case "unc": {
      const suffix = parsed.segments.length
        ? `/${parsed.segments.map((segment) => encodeURIComponent(segment)).join("/")}`
        : "";
      return `file://${encodeURIComponent(parsed.host)}/${encodeURIComponent(parsed.share)}${suffix}`;
    }
    case "posix":
      return `file://${encodeFilePath(parsed.path)}`;
    case "relative":
      return parsed.path;
  }
}

function escapeMarkdownImageSource(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\)/g, "\\)");
}

export async function renderProviderImageOutputAsAssistantMarkdown(
  image: ProviderImageOutput,
  options: RenderProviderImageOutputOptions = {},
): Promise<AgentTimelineItem | null> {
  const messageId =
    nonEmptyString(options.messageId) ??
    createProviderImageMessageId(options.toolCallId, options.imageIndex);
  const assistantMessage = (text: string): AgentTimelineItem => ({
    type: "assistant_message",
    text,
    ...(messageId ? { messageId } : {}),
  });
  const source = nonEmptyString(image.path) ?? nonEmptyString(image.url);
  if (source && !isDataImageSource(source)) {
    const resolvedSource = markdownImageSource(source);
    if (resolvedSource) {
      const altText = escapeMarkdownImageAlt(nonEmptyString(image.altText) ?? "Image");
      // Image outputs remain standalone paragraphs when adjacent assistant chunks merge.
      return assistantMessage(
        `\n\n![${altText}](${escapeMarkdownImageSource(resolvedSource)})\n\n`,
      );
    }
  }

  const data = nonEmptyString(image.data) ?? (source && isDataImageSource(source) ? source : null);
  if (!data) {
    return source ? assistantMessage(OMITTED_PROVIDER_IMAGE_MESSAGE) : null;
  }

  let materialized: MaterializedProviderImage | null = null;
  try {
    materialized = options.materialize
      ? await options.materialize({
          data,
          mimeType: nonEmptyString(image.mimeType),
        })
      : null;
  } catch {
    materialized = null;
  }
  const materializedSource = materialized?.path ? markdownImageSource(materialized.path) : null;
  if (!materializedSource || isDataImageSource(materialized!.path)) {
    return assistantMessage(OMITTED_PROVIDER_IMAGE_MESSAGE);
  }

  const altText = escapeMarkdownImageAlt(nonEmptyString(image.altText) ?? "Image");
  return assistantMessage(
    `\n\n![${altText}](${escapeMarkdownImageSource(materializedSource)})\n\n`,
  );
}
