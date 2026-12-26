// Writes or checks the hashes of the client code of the Fulcra plugins that ship with the app.
// Needs a built server. --write adds or replaces the entry of this release; --check fails on an old list.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SHIPPED_PLUGIN_IDS = ["fulcra-inbox", "fulcra-leads"];
const KEPT_RELEASES = 5;

export function withRelease(list, release) {
  const others = list.releases.filter((entry) => entry.version !== release.version);
  return { releases: [...others, release].slice(-KEPT_RELEASES) };
}

export function staleReason(list, release) {
  const entry = list.releases.find((item) => item.version === release.version);
  if (!entry) return `no entry for release ${release.version}`;
  if (entry.esbuild !== release.esbuild)
    return `esbuild is ${release.esbuild}, list has ${entry.esbuild}`;
  const changed = SHIPPED_PLUGIN_IDS.filter((id) => entry.plugins[id] !== release.plugins[id]);
  if (changed.length) return `the code of ${changed.join(", ")} changed`;
  if (list.releases.length > KEPT_RELEASES) return `more than ${KEPT_RELEASES} releases`;
  return null;
}

async function main(mode) {
  const server = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const repo = path.resolve(server, "../..");
  const listPath = path.join(
    repo,
    "packages/app/src/plugins/execution-approval/shipped-hashes.json",
  );
  // A build that has no app sources builds no app, so it has no list to check.
  if (mode === "--check" && !existsSync(path.join(repo, "packages/app/package.json"))) return;
  const built = path.join(server, "dist/server/server/plugins/compiler-build.js");
  const { compilePlugin } = await import(pathToFileURL(built).href);
  const { loadEsbuild } = await import(
    pathToFileURL(path.join(path.dirname(built), "compiler-esbuild.js")).href
  );
  const plugins = {};
  for (const id of SHIPPED_PLUGIN_IDS) {
    const client = path.join(repo, "plugins", id, "index.client.tsx");
    const { clientBundle } = await compilePlugin({ client, server: null });
    plugins[id] = createHash("sha256").update(clientBundle).digest("hex");
  }
  const { version } = JSON.parse(readFileSync(path.join(repo, "packages/app/package.json")));
  const release = { version, esbuild: loadEsbuild().version, plugins };
  const list = existsSync(listPath) ? JSON.parse(readFileSync(listPath)) : { releases: [] };
  if (mode === "--write") {
    writeFileSync(listPath, `${JSON.stringify(withRelease(list, release), null, 2)}\n`);
    return;
  }
  const reason = staleReason(list, release);
  if (reason) {
    throw new Error(
      `The list of shipped plugin code is old: ${reason}. Run: node packages/server/scripts/builtin-plugin-hashes.mjs --write`,
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv[2] ?? "--check");
