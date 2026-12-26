import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, test } from "vitest";
import { listAccounts } from "./account.js";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function madeUpPool(more: { id: string; name: string; extra: object }[] = []) {
  const root = mkdtempSync(path.join(tmpdir(), "account-ls-"));
  roots.push(root);
  mkdirSync(path.join(root, "accounts"), { mode: 0o700 });
  const account = (id: string, name: string, extra = {}) => ({
    id,
    name,
    provider: "claude",
    enabled: true,
    priority: 1,
    ...extra,
  });
  writeFileSync(
    path.join(root, "accounts", "accounts.json"),
    JSON.stringify({
      v: 1,
      policy: "priority",
      accounts: [
        account("a1", "Work"),
        account("a2", "Spare", { enabled: false }),
        ...more.map((entry) => account(entry.id, entry.name, entry.extra)),
      ],
      assignments: { agent1: { accountId: "a1", provider: "claude", ended: false } },
      rotations: [],
      defaults: { claude: "a1" },
    }),
    { mode: 0o600 },
  );
  return root;
}

test("gives the fields that scripts read", async () => {
  const rows = await listAccounts(madeUpPool());

  expect(rows).toEqual([
    { id: "a1", name: "Work", provider: "claude", status: { state: "ok" }, isDefault: true },
    {
      id: "a2",
      name: "Spare",
      provider: "claude",
      status: { state: "disabled" },
      isDefault: false,
    },
  ]);
});

test("gives the same fields for one session", async () => {
  const rows = await listAccounts(madeUpPool(), "agent1");

  expect(rows.map((row) => [row.id, row.provider, row.isDefault])).toEqual([
    ["a1", "claude", true],
    ["a2", "claude", false],
  ]);
});

test("shows no control characters from a provider's refusal text", async () => {
  const root = madeUpPool([
    { id: "a3", name: "Old", extra: { revoked: { reason: "bad\u001b[2J\u009bkey" } } },
  ]);
  const rows = await listAccounts(root);

  expect(rows.at(-1)?.status.reason).toBe("bad [2J key");
});
