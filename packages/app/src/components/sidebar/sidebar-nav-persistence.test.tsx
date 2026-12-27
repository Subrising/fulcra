/** @vitest-environment jsdom */
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { LayoutChangeEvent } from "react-native";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  APP_SETTINGS_KEY,
  APP_SETTINGS_QUERY_KEY,
  DEFAULT_CLIENT_SETTINGS,
} from "@/hooks/use-settings/storage";
import { pluginRegistry } from "@/plugins/registry";
import type { PluginSidebarNavItem } from "@/sidebar-nav";
import { testHeaderSidebarGroup } from "@/sidebar-nav/testing";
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
  await AsyncStorage.multiRemove([APP_SETTINGS_KEY, "sidebar.nav.wide", "sidebar.nav.compact"]);
});

function renderCatalog(items: PluginSidebarNavItem[] = []) {
  const client = new QueryClient();
  client.setQueryData(APP_SETTINGS_QUERY_KEY, DEFAULT_CLIENT_SETTINGS);
  vi.spyOn(pluginRegistry, "getCatalogStatus").mockReturnValue("ready");
  return renderHook(
    () => ({
      ...useSidebarNavBlock("wide", items),
      saved: useSidebarHeight("wide").saved,
    }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
}

it("keeps the first-start estimate when only the empty host answered", async () => {
  hosts.push({ serverId: "offline" });
  const { result } = renderCatalog();
  await expect.poll(() => result.current.loaded).toBe(true);
  expect(await AsyncStorage.getItem("sidebar.nav.wide")).toBeNull();
});

it("only increases a matching measurement while another host is offline", async () => {
  hosts.push({ serverId: "offline" });
  const group = testHeaderSidebarGroup("extra", "row");
  const { result } = renderCatalog([{ kind: "plugin", key: group.key, group, visible: true }]);
  await expect.poll(() => result.current.loaded).toBe(true);
  const measure = (height: number) =>
    act(() =>
      result.current.onLayout({ nativeEvent: { layout: { height } } } as LayoutChangeEvent),
    );
  const saved = async () => JSON.parse((await AsyncStorage.getItem("sidebar.nav.wide")) ?? "{}");
  measure(200);
  await expect.poll(() => result.current.saved?.height).toBe(200);
  measure(180);
  expect(await saved()).toMatchObject({ height: 200 });
});

it("has the compact measurement on the first render after resizing", async () => {
  const compact = { key: "rows", height: 160 };
  await AsyncStorage.setItem("sidebar.nav.compact", JSON.stringify(compact));
  const client = new QueryClient();
  const { result, rerender } = renderHook(
    (layout: "wide" | "compact") => useSidebarHeight(layout),
    {
      initialProps: "wide",
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  await expect.poll(() => result.current.isPending).toBe(false);
  rerender("compact");
  expect(result.current.isPending).toBe(false);
  expect(result.current.saved).toEqual(compact);
});

it("leaves a newer theme from another tab intact when saving the height", async () => {
  const newer = JSON.stringify({ theme: "dark" });
  await AsyncStorage.setItem(APP_SETTINGS_KEY, newer);
  renderCatalog();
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
