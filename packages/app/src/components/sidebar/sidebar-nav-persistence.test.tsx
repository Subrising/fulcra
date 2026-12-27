/** @vitest-environment jsdom */
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  APP_SETTINGS_KEY,
  APP_SETTINGS_QUERY_KEY,
  DEFAULT_CLIENT_SETTINGS,
} from "@/hooks/use-settings/storage";
import { pluginRegistry } from "@/plugins/registry";
import { useSidebarHeight } from "@/sidebar-nav/startup";
import { useSidebarNavBlock } from "./sidebar-nav-rows";

const hosts = vi.hoisted(() => [{ serverId: "online" }]);
vi.mock("@/runtime/host-runtime", async (original) => ({
  ...(await original<typeof import("@/runtime/host-runtime")>()),
  useHosts: () => hosts,
  useHostRegistryLoaded: () => true,
  useHostRuntimeConnectionStatuses: () =>
    new Map(hosts.map(({ serverId }) => [serverId, serverId])),
  useHostsOnFirstConnection: () => new Set(),
}));

afterEach(async () => {
  cleanup();
  hosts.length = 1;
  vi.restoreAllMocks();
  await AsyncStorage.multiRemove([APP_SETTINGS_KEY, "sidebar.nav.wide"]);
});

function renderEmptyCatalog() {
  const client = new QueryClient();
  client.setQueryData(APP_SETTINGS_QUERY_KEY, DEFAULT_CLIENT_SETTINGS);
  vi.spyOn(pluginRegistry, "getCatalogStatus").mockReturnValue("ready");
  renderHook(() => useSidebarNavBlock("wide", []), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

it("remembers a settled catalog even with another host offline", async () => {
  hosts.push({ serverId: "offline" });
  renderEmptyCatalog();
  await expect
    .poll(async () => {
      const raw = await AsyncStorage.getItem("sidebar.nav.wide");
      return raw && JSON.parse(raw).height;
    })
    .toBe(0);
});

it("leaves a newer theme from another tab intact when saving the height", async () => {
  const newer = JSON.stringify({ theme: "dark" });
  await AsyncStorage.setItem(APP_SETTINGS_KEY, newer);
  renderEmptyCatalog();
  await expect
    .poll(
      async () =>
        (await AsyncStorage.getItem(APP_SETTINGS_KEY)) !== newer ||
        (await AsyncStorage.getItem("sidebar.nav.wide")) !== null,
    )
    .toBe(true);
  expect(await AsyncStorage.getItem(APP_SETTINGS_KEY)).toBe(newer);
});

it.each([
  [0, 0],
  [800, 800],
  [-1, undefined],
  [801, undefined],
  ["72", undefined],
] as const)("validates stored sidebar height %s before first use", async (height, expected) => {
  await AsyncStorage.setItem("sidebar.nav.wide", JSON.stringify({ key: "rows", height }));
  const client = new QueryClient();
  const { result } = renderHook(() => useSidebarHeight("wide"), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await expect.poll(() => result.current.isPending).toBe(false);
  expect(result.current.saved?.height).toBe(expected);
});
