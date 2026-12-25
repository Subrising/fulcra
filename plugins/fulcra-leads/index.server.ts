import type { PluginServerContext } from "@getpaseo/plugin/server";

// The Leads list is client code. The host loads a built-in plugin only if it has a server entry.
export default function contribute(_server: PluginServerContext) {
  return () => {};
}
