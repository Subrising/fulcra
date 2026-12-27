import type { AppSettings } from "@/hooks/use-settings/storage";
import type { PluginCatalogStatus } from "@/plugins/registry";
import type { HostRuntimeConnectionStatus } from "@/runtime/host-runtime";
import { pluginSidebarNavKey } from "./model";

const inboxRows: Record<AppSettings["fulcraStart"], readonly string[]> = {
  "for-you": ["for-you", "command-centre"],
  home: ["home", "inbox", "command-centre"],
};

export function startupRows(settings: Pick<AppSettings, "fulcraStart" | "sidebarNavItems">) {
  return inboxRows[settings.fulcraStart]
    .map((contributionId) => pluginSidebarNavKey({ pluginId: "fulcra-inbox", contributionId }))
    .filter((key) => settings.sidebarNavItems.find((item) => item.key === key)?.visible !== false);
}

export function catalogState(
  connection: HostRuntimeConnectionStatus,
  firstConnection: boolean,
  catalog: PluginCatalogStatus,
) {
  if (connection === "online") return catalog;
  return firstConnection && (connection === "connecting" || connection === "idle")
    ? "loading"
    : "offline";
}

export function reservedHeight(
  pending: boolean,
  key: string,
  estimate: number,
  saved?: { key: string; height: number },
) {
  if (!pending) return 0;
  return saved?.key === key ? saved.height : estimate;
}
