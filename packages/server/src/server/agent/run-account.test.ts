import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { addAccount } from "@getpaseo/server/fulcra-accounts";
import { createTempDirSync } from "../../test-utils/temp-dir.js";
import { createAccountLaunch } from "./account-launch.js";
import { checkRunAccount } from "./run-account.js";

async function pool() {
  const home = createTempDirSync("run-account-");
  const root = path.join(home, "command-centre");
  const ultra = await addAccount(root, { provider: "claude", name: "Ultra" });
  await addAccount(root, { provider: "claude", name: "Other" });
  const file = path.join(root, "accounts", "accounts.json");
  const change = (patch: Record<string, unknown>) => {
    const data = JSON.parse(readFileSync(file, "utf8"));
    Object.assign(data.accounts[0], patch);
    writeFileSync(file, JSON.stringify(data));
  };
  return { home, ultra, change, file };
}

describe("fulcra run --account", () => {
  test("finds a usable account by name or ID, in any case", async () => {
    const { home, ultra } = await pool();
    for (const account of ["ultra", ultra.id.toUpperCase()]) {
      expect(await checkRunAccount(home, { provider: "claude", account })).toEqual({
        name: "Ultra",
        error: null,
      });
    }
  });

  test.each([
    ["an unknown name", "claude", "Nobody", {}, "ACCOUNT_NOT_FOUND"],
    ["another provider", "codex", "Ultra", {}, "ACCOUNT_NOT_FOUND"],
    ["a disabled account", "claude", "Ultra", { enabled: false }, "ACCOUNT_UNAVAILABLE"],
    [
      "a refused account",
      "claude",
      "Ultra",
      { revoked: { at: "2026-01-01T00:00:00.000Z", reason: "token refused" } },
      "ACCOUNT_UNAVAILABLE",
    ],
    [
      "a limited account",
      "claude",
      "Ultra",
      { limitedUntil: "2999-01-01T00:00:00.000Z" },
      "ACCOUNT_LIMITED",
    ],
  ])("refuses %s", async (_name, provider, account, patch, code) => {
    const { home, change } = await pool();
    change(patch);
    const checked = await checkRunAccount(home, { provider, account });
    expect(checked.name).toBeNull();
    expect(checked.error?.code).toBe(code);
  });

  test("the launch never takes another account", async () => {
    const { home, change, file } = await pool();
    change({ enabled: false });
    const launch = createAccountLaunch(home);
    await expect(
      launch("made-up-session", "claude", { FULCRA_ACCOUNT_REQUEST: "Ultra" }),
    ).rejects.toThrow();
    expect(JSON.parse(readFileSync(file, "utf8")).assignments).toEqual({});
  });

  test("the launch of a provider without accounts refuses a named account", async () => {
    const { home } = await pool();
    await expect(
      createAccountLaunch(home)("made-up-session", "mock", { FULCRA_ACCOUNT_REQUEST: "Ultra" }),
    ).rejects.toThrow("has no pooled accounts");
  });
});
