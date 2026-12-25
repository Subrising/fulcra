import { sha256Bytes } from "@/plugins/client-bundles/sha256";
import list from "./shipped-hashes.json";

/**
 * The client code of the plugins that ship with Fulcra: this release and at most four releases before it,
 * so that a newer app does not ask about an older host. Written by
 * `packages/server/scripts/builtin-plugin-hashes.mjs`, which also stops the server build on an old list.
 */
export interface ShippedPluginList {
  releases: { version: string; esbuild: string; plugins: Record<string, string> }[];
}

function sha256Text(text: string): string {
  const digest = sha256Bytes(new TextEncoder().encode(text));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** True for a plugin id that can run without a question. */
export function isShippedPluginId(pluginId: string): boolean {
  return list.releases.some((release) => Object.hasOwn(release.plugins, pluginId));
}

/**
 * True only when `code`, the exact string that the app runs, is the code that ships under this plugin id.
 * The host's word is not used. A hash that cannot be made means false, so that the app asks.
 */
export function isShippedPluginCode(
  pluginId: string,
  code: string,
  options: { list?: ShippedPluginList; hash?: (text: string) => string } = {},
): boolean {
  try {
    const digest = (options.hash ?? sha256Text)(code);
    return (options.list ?? list).releases.some((release) => release.plugins[pluginId] === digest);
  } catch {
    return false;
  }
}
