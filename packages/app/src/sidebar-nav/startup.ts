import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { z } from "zod";
import { useFetchQuery } from "@/data/query";
import type { SidebarLayout } from "./arrangement";
import { effectiveFulcraStart } from "@/plugins/fulcra-start";
import type { AppSettings } from "@/hooks/use-settings/storage";
import type { PluginCatalogStatus } from "@/plugins/registry";
import type { HostRuntimeConnectionStatus } from "@/runtime/host-runtime";
import { pluginSidebarNavKey } from "./model";

const inboxRows: Record<AppSettings["fulcraStart"], readonly string[]> = {
  "for-you": ["for-you", "command-centre"],
  home: ["home", "inbox", "command-centre"],
};

export function startupRows(settings: {
  fulcraStart: AppSettings["fulcraStart"] | null;
  sidebarNavItems: AppSettings["sidebarNavItems"];
}) {
  const start = effectiveFulcraStart(settings.fulcraStart);
  const rows = start ? inboxRows[start] : ["command-centre"];
  return rows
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

const measurement = z.object({ key: z.string(), height: z.number().min(0).max(800) });
type Measurement = z.infer<typeof measurement>;

async function readHeight(name: string) {
  try {
    const raw = await AsyncStorage.getItem(name);
    return raw === null ? null : measurement.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

function useStoredHeight(layout: SidebarLayout) {
  const name = `sidebar.nav.${layout}`;
  return useFetchQuery({
    dataShape: "value",
    queryKey: [name],
    queryFn: () => readHeight(name),
    networkMode: "always",
    staleTimeMs: 0,
    refetchOnMount: false,
    gcTime: Infinity,
  });
}

// Load both keys before mounting the list so resizing never reopens the loading gate.
export function useSidebarHeight(layout: SidebarLayout) {
  const client = useQueryClient();
  const wide = useStoredHeight("wide");
  const compact = useStoredHeight("compact");
  const { data } = layout === "wide" ? wide : compact;
  const name = `sidebar.nav.${layout}`;
  const save = useCallback(
    (value: Measurement) => {
      if (!measurement.safeParse(value).success) return;
      client.setQueryData([name], value);
      void AsyncStorage.setItem(name, JSON.stringify(value)).catch((error) =>
        console.warn("Could not save sidebar height", error),
      );
    },
    [client, name],
  );
  return { saved: data ?? undefined, isPending: wide.isPending || compact.isPending, save };
}
