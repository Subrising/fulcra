import { it, expect } from "vitest";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { createTempDir } from "../../../server/src/test-utils/temp-dir.js";
import { desktopHome, bootPolicy } from "./boot-policy.js";

const stopped = "daemon-stopped-on-purpose.json";
const restart = "daemon-app-restart.json";
it("uses the installed profile by default and honors a supplied test home", () => {
  const profile = path.join("profiles", "Orca");
  expect(desktopHome(profile)).toBe(path.join(profile, "daemon"));
  expect(desktopHome(profile, "  ")).toBe(path.join(profile, "daemon"));
  expect(desktopHome(profile, "isolated")).toBe("isolated");
});
it.each(["manual_ipc", "host_remove", "quit", "app_update"] as const)(
  "holds boot on %s until the next successful start",
  async (reason) => {
    const root = await createTempDir("boot-policy-");
    const gate = bootPolicy(root, "win32");
    await gate.beforeStop(reason, true);
    expect(await readdir(root)).toEqual([stopped]);
    await gate.duringStart(async () => ({ status: "errored" }));
    expect(await readdir(root)).toEqual([stopped]);
    await gate.duringStart(async () => ({ status: "running" }));
    expect(await readdir(root)).toEqual([]);
  },
);
it("FU-780 settings stops follow the management setting", async () => {
  const root = await createTempDir("boot-settings-");
  const gate = bootPolicy(root, "win32");
  await gate.beforeStop("settings", true);
  expect(await readdir(root)).toEqual([]);
  await gate.beforeStop("settings", false);
  expect(await readdir(root)).toEqual([stopped]);
});
it("FU-782 holds boot during a restart and releases it after failure", async () => {
  const root = await createTempDir("boot-failure-");
  const gate = bootPolicy(root, "win32");
  await expect(
    gate.duringStart(async () => {
      await gate.beforeStop("version_mismatch", true);
      expect(await readdir(root)).toEqual([restart]);
      await expect(
        bootPolicy(root, "win32").duringStart(async () => ({ status: "running" })),
      ).rejects.toThrow("in progress");
      throw new Error("fixture");
    }),
  ).rejects.toThrow("fixture");
  expect(await readdir(root)).toEqual([]);
});
it("keeps Windows task state off Mac", async () => {
  const root = await createTempDir("boot-other-");
  const gate = bootPolicy(root, "darwin");
  await gate.beforeStop("quit", true);
  await gate.duringStart(async () => {
    expect(await readdir(root)).toEqual([]);
    return { status: "running" };
  });
});
