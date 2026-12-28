import { execFile } from "node:child_process";
import { sep } from "node:path";
import { promisify } from "node:util";

const execute = promisify(execFile);

export async function checkOpenFiles(path: string, signal: AbortSignal) {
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
