import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdir, rename, writeFile, unlink } from "node:fs/promises";
import type { DesktopDaemonStopReason } from "./daemon-manager.js";

export function desktopHome(userData: string, override?: string) {
  return override?.trim() ? override : path.join(userData, "daemon");
}

const stopped = "daemon-stopped-on-purpose.json";
const restarting = "daemon-app-restart.json";
const starting = new Set<string>();
export function bootPolicy(home: string, platform: NodeJS.Platform = process.platform) {
  async function mark(file: string, reason: DesktopDaemonStopReason) {
    const temp = path.join(home, "." + randomUUID() + ".tmp");
    await mkdir(home, { recursive: true, mode: 0o700 });
    await writeFile(
      temp,
      JSON.stringify({ reason, at: new Date().toISOString(), appPid: process.pid }),
      { flag: "wx", mode: 0o600 },
    );
    try {
      await rename(temp, path.join(home, file));
    } catch (error) {
      await unlink(temp).catch(() => {});
      throw error;
    }
  }
  async function clear(file: string) {
    await unlink(path.join(home, file)).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
  return {
    async beforeStop(reason: DesktopDaemonStopReason, managed: boolean) {
      if (platform !== "win32") return;
      if (
        reason === "restart" ||
        reason === "version_mismatch" ||
        (reason === "settings" && managed)
      )
        return;
      await mark(stopped, reason);
    },
    async duringStart<T extends { status: string }>(action: () => Promise<T>): Promise<T> {
      if (platform !== "win32") return action();
      if (starting.has(home)) throw new Error("A daemon start is already in progress");
      starting.add(home);
      try {
        await mark(restarting, "restart");
        try {
          const result = await action();
          if (result.status === "running" || result.status === "starting") await clear(stopped);
          return result;
        } finally {
          await clear(restarting);
        }
      } finally {
        starting.delete(home);
      }
    },
  };
}
