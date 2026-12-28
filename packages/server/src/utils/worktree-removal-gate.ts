import { execFile } from "node:child_process";
import { lstat, realpath } from "node:fs/promises";
import { isAbsolute, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import type { ArchiveDependencies } from "../server/workspace-archive-service.js";
import { isRealpathInsideRoot, getRelativePathInsideRoot } from "./path.js";
import { hasPaseoWorktreeMetadata } from "./worktree-metadata.js";

const execute = promisify(execFile);
const removing = new Set<string>();
const starting = new Set<{ cwd?: string }>();
const overlaps = (root: string, cwd?: string) => !cwd || isRealpathInsideRoot(root, cwd);

export async function withWorktreeUse<T>(
  cwd: string | undefined,
  start: () => Promise<T>,
): Promise<T> {
  if ([...removing].some((root) => overlaps(root, cwd)))
    throw new Error("Worktree removal is in progress.");
  const use = { cwd };
  starting.add(use);
  try {
    return await start();
  } finally {
    starting.delete(use);
  }
}

export function guardTerminal<T extends { cwd: string }, R>(start: (options: T) => Promise<R>) {
  return (options: T) => withWorktreeUse(options.cwd, () => start(options));
}

interface Chats {
  agentStorage: Pick<ArchiveDependencies["agentStorage"], "listAll">;
  agentManager: Pick<ArchiveDependencies["agentManager"], "listAgents">;
  listActiveWorkspaces?: ArchiveDependencies["listActiveWorkspaces"];
}
export interface RemovalCheck {
  path: string;
  cwd: string | null;
  root: string;
  chats?: Chats;
  workspaceIds?: readonly string[];
}

async function checkChats({ chats, workspaceIds, path }: RemovalCheck) {
  if (!chats?.agentStorage.listAll) throw new Error("No agent proof was given.");
  const bound = (a: { cwd: string; workspaceId?: string | null }) =>
    (a.workspaceId && workspaceIds?.includes(a.workspaceId)) || isRealpathInsideRoot(path, a.cwd);
  const records = await chats.agentStorage.listAll({ requireComplete: true }).catch(() => {
    throw new Error("The agent records could not be read.");
  });
  for (const a of records.filter(bound)) {
    if (a.labels?.["fulcra.hold"]?.trim()) throw new Error(`Agent ${a.id} is held.`);
    if (!a.archivedAt) throw new Error(`Agent ${a.id} is not archived.`);
  }
  for (const a of chats.agentManager.listAgents({ includeInternal: true }).filter(bound)) {
    if (a.lifecycle !== "closed" || !records.some((r) => r.id === a.id && r.archivedAt))
      throw new Error(`Agent ${a.id} is still live.`);
  }
}

const outputs = new Set([
  "node_modules",
  "dist",
  "build",
  ".expo",
  "coverage",
  "test-results",
  ".turbo",
  ".next",
]);
const normalize = (pattern: string) =>
  pattern
    .replace(/^\*\*\//, "")
    .replace(/^\//, "")
    .replace(/\/$/, "");
type Git = (...args: string[]) => Promise<string>;

async function clean(git: Git, root: string, matches: (input: string) => Promise<string>) {
  const status = await git(
    "status",
    "--porcelain=v1",
    "-z",
    "--untracked-files=all",
    "--ignored=matching",
    "--ignore-submodules=none",
  );
  const fields = status.split("\0").filter(Boolean);
  const dirty = fields.find((f) => !f.startsWith("!! "));
  if (dirty) throw new Error(`The worktree has a changed or untracked file: ${dirty.slice(3)}`);
  if (!fields.length) return;
  const lists = await Promise.all(
    ["HEAD", "refs/remotes/origin/main"].map(async (ref) => {
      const file = await git("show", ref + ":.fulcra/rebuildable").catch(() => "");
      return new Set(
        file
          .split("\n")
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith("#"))
          .map(normalize),
      );
    }),
  );
  const files = fields.map((field) => field.slice(3));
  const records = (await matches(files.join("\0") + "\0")).split("\0");
  if (records.length !== 4 * files.length + 1 || records.at(-1) !== "")
    throw new Error("Git could not verify the ignore patterns.");
  for (const [i, file] of files.entries()) {
    const pattern = normalize(records[i * 4 + 2]!);
    if (!pattern || records[i * 4 + 3] !== file)
      throw new Error("Git could not verify the ignore pattern.");
    const path = file.replace(/\/$/, "");
    const name = path.split("/").pop()!;
    const directory = outputs.has(name);
    const generatedFile = name === "expo-env.d.ts" || name.endsWith(".tsbuildinfo");
    const listed = lists.every((l) => l.has(pattern));
    if (directory || generatedFile) {
      const info = await lstat(join(root, path));
      if (
        (directory ? info.isDirectory() : info.isFile()) &&
        (listed || pattern === "*.tsbuildinfo" || !/[*?[\]]/.test(pattern))
      )
        continue;
    } else if (listed) continue;
    throw new Error(`The worktree has an ignored path that is not rebuildable: ${file}`);
  }
}

async function merged(git: Git) {
  const main = (await git("rev-parse", "--verify", "refs/remotes/origin/main^{commit}")).trim();
  const remote = await git("ls-remote", "--exit-code", "origin", "refs/heads/main");
  if (remote.trim().split(/\s+/)[0] !== main)
    throw new Error("The local origin/main is stale. Fetch origin, then archive again.");
  const head = (await git("rev-parse", "HEAD")).trim();
  const base = (await git("merge-base", head, main)).trim();
  if (base !== head) {
    await git("symbolic-ref", "-q", "HEAD").catch(() => {
      throw new Error("HEAD is detached and is not merged into origin/main.");
    });
    const diff = async (from: string, to: string) =>
      (await git("diff", "--no-renames", "--name-only", "-z", from, to))
        .split("\0")
        .filter(Boolean);
    const changes = new Set(await diff(head, main));
    const file = (await diff(base, head)).find((f) => changes.has(f));
    if (file) throw new Error(`HEAD is not merged into origin/main (${file} differs).`);
  }
  return head + "\n" + main + "\n";
}

async function idle(path: string, signal: AbortSignal) {
  if (process.platform === "win32")
    throw new Error("The open-file check is not available on Windows.");
  if (process.platform === "linux" && process.getuid?.() !== 0)
    throw new Error("On Linux the open-file check needs a daemon that runs as root.");
  const { stdout, stderr } = await execute("lsof", ["-n", "-P", "-F", "pn0"], {
    signal,
    maxBuffer: 256 * 1024 * 1024,
  }).catch(() => {
    throw new Error("The open-file check (lsof) failed.");
  });
  if (stderr || !stdout.includes("\0")) throw new Error("The open-file check (lsof) failed.");
  let pid = "";
  for (const field of stdout.split("\0")) {
    const line = field.replace(/^\n/, "");
    if (line.startsWith("p")) pid = line.slice(1);
    if (line === "n" + path || line.startsWith("n" + path + sep))
      throw new Error(`Process ${pid} has a file or folder open in the worktree.`);
  }
}

export async function gateWorktreeRemoval(check: RemovalCheck, remove?: () => Promise<boolean>) {
  const { path, cwd, root } = check;
  if (!cwd || !isAbsolute(path) || path.split(sep).includes(".."))
    throw new Error("The worktree repository or path is not valid.");
  const controller = new AbortController();
  const { signal } = controller;
  const expired = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
  const timer = setTimeout(() => {
    const error = new Error("The worktree removal checks exceeded 30 seconds.");
    controller.abort(error);
  }, 30000);
  const within = <T>(task: Promise<T>) => Promise.race([task, expired]);
  const run = async (dir: string, args: string[], input?: string) => {
    const command = execute("git", args, {
      cwd: dir,
      signal,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" },
    });
    if (input !== undefined) {
      const stdin = command.child.stdin!;
      stdin.on("error", (error) => controller.abort(error));
      stdin.end(input);
    }
    const { stdout, stderr } = await command;
    if (stderr || stdout.includes("\uFFFD"))
      throw new Error(stderr || "Git returned an unreadable path.");
    return stdout;
  };
  const git: Git = (...args) => run(path, args);
  async function verify() {
    const real = await realpath(path);
    const relative = getRelativePathInsideRoot(root, path);
    if (relative === null) {
      if (real !== resolve(path) || !(await hasPaseoWorktreeMetadata(path)))
        throw new Error("The path is outside the daemon worktrees root.");
    } else if (!relative || join(await realpath(root), relative) !== real)
      throw new Error("The path has a link below the root.");
    if (!(await lstat(join(path, ".git"))).isFile())
      throw new Error("The path is a main checkout, not a linked worktree.");
    const args = ["rev-parse", "--path-format=absolute", "--git-common-dir"];
    const registration = (await run(cwd!, ["worktree", "list", "--porcelain", "-z"]))
      .split("\0\0")
      .find((entry) => entry.startsWith("worktree " + real + "\0"));
    if (registration?.includes("\0locked")) throw new Error("The worktree is locked.");
    const common = (await git(...args)).trim();
    if (
      (await realpath(common)) !== (await realpath((await run(cwd!, args)).trim())) ||
      !registration ||
      (await git("rev-parse", "--show-toplevel")).trim() !== real ||
      (await realpath((await git("rev-parse", "--absolute-git-dir")).trim())) ===
        (await realpath(common))
    )
      throw new Error("Refusing to delete non-Paseo worktree");
    await clean(git, path, (input) => run(path, ["check-ignore", "-v", "-z", "--stdin"], input));
    await checkChats(check);
    return real;
  }
  let locked: string | undefined;
  try {
    const real = await within(verify());
    const head = await within(merged(git));
    await within(idle(real, signal));
    if (!remove) return false;
    if (
      [...starting].some((s) => overlaps(real, s.cwd)) ||
      [...removing].some((p) => overlaps(real, p) || overlaps(p, real))
    )
      throw new Error("The worktree is in use.");
    removing.add(real);
    locked = real;
    if (
      (await within(verify())) !== real ||
      (await within(git("rev-parse", "HEAD", "refs/remotes/origin/main"))) !== head
    )
      throw new Error("The worktree changed during removal.");
    const active = await within(check.chats?.listActiveWorkspaces?.() ?? Promise.resolve([]));
    if (
      active?.some(
        (w) =>
          check.workspaceIds?.includes(w.workspaceId) ||
          overlaps(real, w.cwd) ||
          (w.worktreeRoot && overlaps(real, w.worktreeRoot)),
      )
    )
      throw new Error("An active workspace uses the worktree.");
    await within(idle(real, signal));
    // Once removal starts, hold the lock until the operation actually settles.
    clearTimeout(timer);
    return await remove();
  } finally {
    clearTimeout(timer);
    if (locked) removing.delete(locked);
  }
}
