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
  "expo-env.d.ts",
]);
const normalize = (pattern: string) =>
  pattern
    .replace(/^\*\*\//, "")
    .replace(/^\//, "")
    .replace(/\/$/, "");
type Git = (...args: string[]) => Promise<string>;

async function clean(git: Git) {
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
  for (const field of fields) {
    const file = field.slice(3);
    const match = (await git("check-ignore", "-v", "--", file)).match(/^.+?:[0-9]+:([^\t]+)\t/);
    if (!match) throw new Error("Git could not verify the ignore pattern.");
    const pattern = normalize(match[1]!);
    const name = file.replace(/\/$/, "").split("/").pop()!;
    if (outputs.has(pattern) || pattern === "*.tsbuildinfo" || lists.every((l) => l.has(pattern)))
      continue;
    if (pattern && !/[*?[\]]/.test(pattern) && (outputs.has(name) || name.endsWith(".tsbuildinfo")))
      continue;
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

async function idle(path: string) {
  if (process.platform === "win32")
    throw new Error("The open-file check is not available on Windows.");
  if (process.platform === "linux" && process.getuid?.() !== 0)
    throw new Error("On Linux the open-file check needs a daemon that runs as root.");
  const { stdout, stderr } = await execute("lsof", ["-n", "-P", "-F", "pn0"], {
    timeout: 30000,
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
  const run = async (dir: string, args: string[]) => {
    const { stdout, stderr } = await execute("git", args, {
      cwd: dir,
      timeout: 30000,
      maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0" },
    });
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
    await clean(git);
    await checkChats(check);
    return real;
  }
  const real = await verify();
  const head = await merged(git);
  await idle(real);
  if (!remove) return false;
  if (
    [...starting].some((s) => overlaps(real, s.cwd)) ||
    [...removing].some((p) => overlaps(real, p) || overlaps(p, real))
  )
    throw new Error("The worktree is in use.");
  removing.add(real);
  try {
    if (
      (await verify()) !== real ||
      (await git("rev-parse", "HEAD", "refs/remotes/origin/main")) !== head
    )
      throw new Error("The worktree changed during removal.");
    const active = await check.chats?.listActiveWorkspaces?.();
    if (
      active?.some(
        (w) =>
          check.workspaceIds?.includes(w.workspaceId) ||
          overlaps(real, w.cwd) ||
          (w.worktreeRoot && overlaps(real, w.worktreeRoot)),
      )
    )
      throw new Error("An active workspace uses the worktree.");
    await idle(real);
    return await remove();
  } finally {
    removing.delete(real);
  }
}
