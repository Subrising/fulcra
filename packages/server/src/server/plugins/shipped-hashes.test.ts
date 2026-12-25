import { createHash } from "node:crypto";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, test } from "vitest";
import {
  SHIPPED_PLUGIN_IDS,
  staleReason,
  withRelease,
} from "../../../scripts/builtin-plugin-hashes.mjs";
import { createTempDirSync, removeTempDirSync } from "../../test-utils/temp-dir.js";
import { compilePlugin } from "./compiler-build.js";
import { loadEsbuild } from "./compiler-esbuild.js";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const read = (file: string) => JSON.parse(readFileSync(path.join(repo, file), "utf8"));
const list = read("packages/app/src/plugins/execution-approval/shipped-hashes.json");
const version: string = read("packages/app/package.json").version;
const made: string[] = [];
afterAll(() => made.forEach((dir) => removeTempDirSync(dir)));

// Puts the plugin below a tsconfig.json and a package.json that would change its code.
async function compileElsewhere(id: string, type: string, strict: boolean, below = "") {
  const root = createTempDirSync("shipped-");
  made.push(root);
  writeFileSync(path.join(root, "package.json"), JSON.stringify({ type, sideEffects: false }));
  writeFileSync(
    path.join(root, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { strict, jsx: "preserve", useDefineForClassFields: false },
    }),
  );
  const directory = path.join(root, below, "builtin", id);
  cpSync(path.join(repo, "plugins", id), directory, { recursive: true });
  const { clientBundle } = await compilePlugin({
    client: path.join(directory, "index.client.tsx"),
    server: null,
  });
  return createHash("sha256").update(clientBundle!).digest("hex");
}

test.each(SHIPPED_PLUGIN_IDS)(
  "%s has one hash in every folder, and it is in the list",
  async (id) => {
    const first = await compileElsewhere(id, "module", false);
    const second = await compileElsewhere(id, "commonjs", true);
    // A packed install: esbuild ignores a tsconfig.json below node_modules.
    const packed = await compileElsewhere(id, "module", true, "node_modules/server");
    expect(second).toBe(first);
    expect(packed).toBe(first);
    const release = list.releases.find((entry: { version: string }) => entry.version === version);
    expect(release.plugins[id]).toBe(first);
    // Another esbuild can write other code, so the list names the one that made it.
    expect(loadEsbuild().version).toBe(release.esbuild);
  },
);

test("an old list is named as old", () => {
  const release = list.releases.at(-1);
  expect(staleReason(list, release)).toBeNull();
  expect(staleReason(list, { ...release, version: "next" })).toContain("no entry");
  expect(staleReason(list, { ...release, esbuild: "0.0.0" })).toContain("esbuild");
  const changed = { ...release.plugins, "fulcra-leads": "0" };
  expect(staleReason(list, { ...release, plugins: changed })).toContain("fulcra-leads");
});

test("the list keeps five releases and replaces the same one", () => {
  let kept: { releases: { version: string }[] } = { releases: [] };
  for (const name of ["1", "2", "3", "4", "5", "6", "6"])
    kept = withRelease(kept, { version: name });
  expect(kept.releases.map((entry) => entry.version)).toEqual(["2", "3", "4", "5", "6"]);
});
