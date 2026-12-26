import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { createTempDir, removeTempDir } from "../test-utils/temp-dir.js";
import { loadConfig } from "./config.js";
import {
  editPersistedConfig,
  ignoredSettingsNotice,
  loadPersistedConfig,
  readPersistedConfig,
  savePersistedConfig,
} from "./persisted-config.js";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => removeTempDir(root)));
});

async function home(config: unknown): Promise<{ dir: string; file: string; raw: string }> {
  const dir = await createTempDir("config-048-", { cleanup: "manual" });
  roots.push(dir);
  const file = path.join(dir, "config.json");
  const raw = JSON.stringify(config);
  await writeFile(file, raw);
  return { dir, file, raw };
}

const OLD_DAEMON = {
  reviveOnRestart: false,
  idleSleepMinutes: 20,
  idleSleepProviders: ["claude"],
  idleLeadNudgeSkipOwners: ["someone"],
  notificationMode: "primes",
  nativeFinishNotices: true,
  reportUpOnTurnEnd: true,
  receiptRetentionMs: 86_400_000,
  eventDispatcherEnabled: true,
  explainDailyLimit: 5,
  directRoutes: { advertise: [{ host: "100.64.0.1", port: 6767 }] },
  memoryGuard: { enabled: true, warnAllowAvailableGB: 4 },
  idleLeadNudge: true,
  idleLeadNudgeMinIntervalMinutes: 30,
  ledgerDispatchEnabled: false,
  projectDispatch: {},
  autoResumeOnLimit: false,
  autoArchiveClosedAfterHours: 0,
  git: { backgroundFetch: false },
};

describe("a 0.2.48 config.json", () => {
  test("starts, is not rewritten, and names the keys with no effect in one line", async () => {
    const { dir, file, raw } = await home({ version: 1, daemon: OLD_DAEMON });
    const config = loadPersistedConfig(dir);
    expect(await readFile(file, "utf8")).toBe(raw);
    expect(config.fulcra).toMatchObject({
      memoryGuard: { enabled: true, warnAllowAvailableGB: 4 },
      autoResumeOnLimit: false,
      idleLeadNudgeSkipOwners: ["someone"],
    });
    const notice = ignoredSettingsNotice(dir);
    expect(notice).toContain("daemon.idleSleepMinutes");
    expect(notice).toContain("daemon.idleSleepProviders");
    expect(notice).not.toContain("memoryGuard");
  });

  test.each([
    { agents: { history: { retention: 3 } } },
    { features: { voiceMode: { turnDetection: { pauseMs: 4000 } } } },
    { integrations: { oauthClientIds: {} } },
    { daemon: { relay: { pairingOfferTtlSeconds: 600 }, git: { backgroundFetch: false } } },
  ])("starts with %o", async (section) => {
    const { dir } = await home({ version: 1, ...section });
    expect(() => loadPersistedConfig(dir)).not.toThrow();
  });

  test("still refuses a wrong type and an unknown key outside daemon", async () => {
    const wrong = await home({ version: 1, daemon: { idleSleepMinutes: 1, listen: 5 } });
    expect(() => loadPersistedConfig(wrong.dir)).toThrow("daemon.listen");
    const typo = await home({ version: 1, agnets: {} });
    expect(() => loadPersistedConfig(typo.dir)).toThrow("agnets");
  });

  test.each([
    [{ auth: { pasword: "made-up" } }, "pasword"],
    [{ relay: { enbled: false } }, "enbled"],
    [{ atuh: { password: "made-up" } }, "atuh"],
    [{ aKeyNobodyKnows: 1 }, "aKeyNobodyKnows"],
  ])("does not start with an unknown key and names it: %o", async (daemon, name) => {
    const { dir } = await home({ version: 1, daemon });
    expect(() => loadPersistedConfig(dir)).toThrow(name);
  });

  test("keeps one private copy of the file from before the first write", async () => {
    const { dir, file, raw } = await home({ version: 1, daemon: OLD_DAEMON });
    loadPersistedConfig(dir);
    editPersistedConfig(dir, "daemon.listen", { value: "127.0.0.1:1234" });
    editPersistedConfig(dir, "daemon.listen", { value: "127.0.0.1:2345" });
    const copy = `${file}.before-0222`;
    expect(await readFile(copy, "utf8")).toBe(raw);
    if (process.platform !== "win32") expect((await stat(copy)).mode & 0o777).toBe(0o600);
  });

  test("a save keeps the old keys in their old place and adds no fulcra block", async () => {
    const { dir, file } = await home({ version: 1, daemon: OLD_DAEMON });
    savePersistedConfig(dir, readPersistedConfig(dir));
    const saved = JSON.parse(await readFile(file, "utf8"));
    expect(saved.daemon).toEqual(OLD_DAEMON);
    expect(saved.fulcra).toBeUndefined();
  });

  test("a changed setting goes to the fulcra block and wins over the old place", async () => {
    const { dir, file } = await home({ version: 1, daemon: OLD_DAEMON });
    editPersistedConfig(dir, "fulcra.autoResumeOnLimit", { value: true });
    const saved = JSON.parse(await readFile(file, "utf8"));
    expect(saved.daemon.autoResumeOnLimit).toBeUndefined();
    expect(saved.daemon.ledgerDispatchEnabled).toBe(false);
    expect(saved.fulcra).toEqual({ autoResumeOnLimit: true });
    expect(readPersistedConfig(dir).fulcra?.autoResumeOnLimit).toBe(true);
  });

  test("a removed setting does not come back from the old place", async () => {
    const { dir } = await home({ version: 1, daemon: OLD_DAEMON });
    editPersistedConfig(dir, "fulcra.projectDispatch", { unset: true });
    editPersistedConfig(dir, "fulcra.memoryGuard.warnAllowAvailableGB", { unset: true });
    const fulcra = readPersistedConfig(dir).fulcra;
    expect(fulcra?.projectDispatch).toBeUndefined();
    expect(fulcra?.memoryGuard).toEqual({ enabled: true });
    expect(fulcra?.autoResumeOnLimit).toBe(false);
  });

  test.each([
    ['{"v":1,"enabled":false}', {}, false],
    ["not json", {}, false],
    ['{"v":1,"enabled":true}', { daemon: { autoResumeOnLimit: false } }, true],
    ['{"v":1,"enabled":false}', { fulcra: { autoResumeOnLimit: true } }, true],
  ])(
    "reads auto resume from the old file %s with %o, and writes it nowhere",
    async (old, config, on) => {
      const { dir, file } = await home({ version: 1, ...config });
      await mkdir(path.join(dir, "limit-resume"));
      const sidecar = path.join(dir, "limit-resume", "settings.json");
      await writeFile(sidecar, old);
      savePersistedConfig(dir, readPersistedConfig(dir));
      expect(readPersistedConfig(dir).fulcra?.autoResumeOnLimit).toBe(on);
      expect(JSON.parse(await readFile(file, "utf8")).fulcra).toEqual(config.fulcra);
      expect(await readFile(sidecar, "utf8")).toBe(old);
    },
  );

  test.each([
    { daemon: { reviveOnRestart: false }, resume: false },
    { daemon: { reviveOnRestart: true }, resume: true },
    { daemon: {}, resume: true },
    { daemon: { reviveOnRestart: false }, agents: { resumeOnStartup: true }, resume: true },
  ])("restart recovery for $daemon $agents is $resume", async ({ daemon, agents, resume }) => {
    const { dir } = await home({ version: 1, daemon, agents });
    expect(loadConfig(dir, { env: {} }).resumeOnStartup).toBe(resume);
  });
});
