import { it, expect } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { cp } from "node:fs/promises";
import { createTempDirSync } from "../../packages/server/src/test-utils/temp-dir.js";
import path from "node:path";
import {
  compileDirectoryPlugin,
  compilePlugin,
} from "../../packages/server/src/server/plugins/compiler-build.js";
import { evaluateBundle } from "../../packages/server/src/server/plugins/bundle-evaluator.js";
import { poolSummary, sessionSummary } from "./server/centre.js";
import { centreRpc } from "./shared/centre.js";

function fixture() {
  const root = createTempDirSync("centre-");
  mkdirSync(path.join(root, "accounts"));
  return {
    root: () => root,
    save: (name: string, value: unknown) =>
      writeFileSync(path.join(root, "accounts", name + ".json"), JSON.stringify(value)),
  };
}

it("says that a plan refusal is the cause, and shows no text of the reason", async () => {
  const { root, save } = fixture();
  save("accounts", {
    v: 1,
    accounts: [
      {
        id: "a",
        provider: "claude",
        enabled: true,
        name: "private",
        revoked: { reason: "Claude Code can't use your Claude subscription, private" },
      },
    ],
    assignments: {},
  });
  const rows = await poolSummary(root);
  expect(rows).toEqual([
    {
      slot: 1,
      provider: "claude",
      status: "revoked",
      planRefused: true,
      sessions: 0,
      weekly: null,
    },
  ]);
  expect(() => centreRpc.output.parse({ accounts: rows, sessions: [] })).not.toThrow();
});

it("exposes only the state and counts, and omits expired or invalid usage", async () => {
  const { root, save } = fixture();
  save("accounts", {
    v: 1,
    accounts: ["a", "b", "c"].map((id) => ({
      id,
      provider: "codex",
      enabled: true,
      name: "private",
      revoked: { reason: "private" },
    })),
    assignments: { one: { accountId: "a" }, two: { accountId: "a", ended: true } },
  });
  save("usage", {
    accounts: {
      a: { weeklyUsedPct: 35 },
      b: { weeklyUsedPct: 17, weeklyResetsAt: "2020-01-01" },
      c: { weeklyUsedPct: 102 },
    },
  });
  const rows = await poolSummary(root);
  expect(rows).toEqual(
    [35, null, null].map((weekly, i) => ({
      provider: "codex",
      status: "revoked",
      slot: i + 1,
      sessions: i === 0 ? 1 : 0,
      weekly,
    })),
  );
  expect(centreRpc.output.safeParse({ accounts: rows, sessions: [] }).success).toBe(true);
  expect(centreRpc.input.safeParse({ root: "elsewhere" }).success).toBe(false);
});

it("separates empty, unknown and unreadable pools", async () => {
  const { root, save } = fixture();
  expect(await poolSummary(root)).toEqual([]);
  save("accounts", { v: 1, accounts: [{ id: "other", provider: "other" }] });
  expect(await poolSummary(root)).toBeNull();
  save("accounts", { v: 2 });
  expect(await poolSummary(root)).toBeNull();
});

it("recognizes Main and shows only the reporting relation", () => {
  expect(
    sessionSummary({
      id: "m",
      status: "idle",
      labels: { "fulcra.seat": "main-assistant", other: "private" },
    }),
  ).toEqual({
    id: "m",
    status: "idle",
    title: "Main assistant",
    lead: true,
    main: true,
    reportsTo: null,
  });
  expect(
    sessionSummary({ id: "w", status: "running", labels: { "fulcra.reports-to": "m@remote" } })
      .reportsTo,
  ).toBe("m");
});

it("loads the centre through the built-in plugin compiler", async () => {
  const result = await compileDirectoryPlugin(import.meta.dirname, "0.22.2", "fulcra-inbox");
  expect(typeof evaluateBundle(result.serverBundle!)).toBe("function");
  expect(result.clientBundle?.includes("command-centre")).toBe(true);
}, 30000);

it.each(["fulcra-pool-summary", "fulcra-accounts"])(
  "never bundles %s for the client",
  async (name) => {
    const file = path.join(createTempDirSync("plugin-client-"), "index.client.ts");
    writeFileSync(file, `import "@getpaseo/server/${name}";export default function client() {}`);
    await expect(compilePlugin({ client: file, server: null })).rejects.toThrow("server-only");
  },
);

it("loads the separate desktop resources without a workspace node_modules", async () => {
  const dir = createTempDirSync("isolated-plugin-");
  await cp(import.meta.dirname, dir, {
    recursive: true,
    filter: (file) => !file.endsWith(".test.ts") && !file.endsWith("node_modules"),
  });
  const result = await compileDirectoryPlugin(dir, "0.22.2", "fulcra-inbox");
  expect(typeof evaluateBundle(result.serverBundle!)).toBe("function");
  expect(result.clientBundle?.includes("command-centre")).toBe(true);
}, 30000);
