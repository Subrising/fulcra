import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { MutableDaemonConfigSchema } from "@getpaseo/protocol/messages";
import { DaemonConfigStore } from "./daemon-config-store.js";
import { createTempDirSync, removeTempDirSync } from "../test-utils/temp-dir.js";
import { notificationSettingsPath, readNotificationSetting } from "./notification-settings.js";

const homes: string[] = [];
function home() {
  const root = createTempDirSync("notification-setting-");
  homes.push(root);
  return root;
}
const initial = () => MutableDaemonConfigSchema.parse({ mcp: { injectIntoAgents: false } });
afterEach(() => {
  for (const root of homes.splice(0)) removeTempDirSync(root);
});

test("a missing file means primes and writes nothing", () => {
  const root = home();
  expect(new DaemonConfigStore(root, initial()).get().notificationMode).toBe("primes");
  expect(readNotificationSetting(root)).toBeUndefined();
});

test("a saved mode goes to its own file, not to config.json", async () => {
  const root = home();
  await new DaemonConfigStore(root, initial()).patch({ notificationMode: "off" });
  expect(readNotificationSetting(root)).toBe("off");
  expect(new DaemonConfigStore(root, initial()).get().notificationMode).toBe("off");
  expect(readFileSync(path.join(root, "config.json"), "utf8")).not.toContain("notificationMode");
});

test("a failed apply puts the old mode back", async () => {
  const root = home();
  const store = new DaemonConfigStore(root, initial());
  await store.patch({ notificationMode: "all" });
  store.onApply(() => {
    throw new Error("owner refused");
  });
  await expect(store.patch({ notificationMode: "off" })).rejects.toThrow("owner refused");
  expect(readNotificationSetting(root)).toBe("all");
});

test.each(["broken JSON", '{"v":2,"mode":"off"}', '{"v":1,"mode":"off","future":true}'])(
  "a broken settings file refuses and keeps its bytes: %s",
  (text) => {
    const root = home();
    const file = notificationSettingsPath(root);
    mkdirSync(path.dirname(file));
    writeFileSync(file, text);
    expect(() => new DaemonConfigStore(root, initial())).toThrow(/notification preference/);
    expect(readFileSync(file, "utf8")).toBe(text);
  },
);
