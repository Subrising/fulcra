import { router } from "expo-router";
<<<<<<< HEAD
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { isWeb } from "@/constants/platform";
import { PluginSidebarItem } from "@/plugins/sidebar-items";
import { canCreateWorktreeForProjectKind } from "@/projects/host-projects";
import { selectHostFeature } from "@/runtime/host-features";
import { useAppSettings } from "@/hooks/use-settings";
import { pluginRegistry } from "@/plugins/registry";
import {
  useHosts,
  useHostRegistryLoaded,
  useHostRuntimeConnectionStatuses,
  useHostsOnFirstConnection,
} from "@/runtime/host-runtime";
import type { PluginSidebarNavItem, SidebarLayout } from "@/sidebar-nav";
import { catalogState, reservedHeight, startupRows, useSidebarHeight } from "@/sidebar-nav/startup";
import { useSidebarCollapsedSectionsStore } from "@/stores/sidebar-collapsed-sections-store";
import { SPACING } from "@/styles/theme";
import { controlSizingForLayout, resolveLayoutValue, type LayoutValue } from "../ui/control-sizing";
import {
  sectionBodyLead,
  sectionBodyTail,
  sectionHeaderHitSlop,
  sidebarItemHeight,
  SIDEBAR_FOLDED_SECTION_TAIL,
  SIDEBAR_ITEM_GAP,
  SIDEBAR_SECTION_HEADER_HEIGHT,
  SIDEBAR_SECTION_RULE,
} from "./sidebar-metrics";
import { useActiveWorkspaceSelection } from "@/stores/navigation-active-workspace-store";
=======
import { useCallback, useMemo, useRef } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useGetCurrentRouteLocation } from "@/navigation/route-location";
import { PluginSidebarItem } from "@/plugins/sidebar-items";
import { canCreateWorktreeForProjectKind } from "@/projects/host-projects";
import { selectHostFeature } from "@/runtime/host-features";
import { shownSidebarItems, useSidebarArrangement } from "@/sidebar-nav";
>>>>>>> refs/remotes/upstream/tags/v0.23.1
import { useSessionStore } from "@/stores/session-store";
import { selectWorkspace } from "@/stores/session-store-hooks/selectors";
import { buildNewWorkspaceRoute } from "@/utils/host-routes";

interface SidebarNavRowProps {
  onBeforeNavigate?: () => void;
}

interface SidebarNavRowsProps extends SidebarNavRowProps {
  /** Style for the group wrapper, which the sidebar owns. */
  style?: StyleProp<ViewStyle>;
}

export function sidebarNavHeight(
  count: number,
  row: number,
  compact: boolean,
  collapsed: boolean,
  web = isWeb,
) {
  if (!count) return 0;
  if (!compact) return count * row + (count - 1) * SIDEBAR_ITEM_GAP + SPACING[1.5];

  // A touch target can exceed the section spacing. Padding cannot be negative.
  const size = (value: LayoutValue) =>
    Math.max(0, resolveLayoutValue(value, { compactLayout: true }));
  const reach = sectionHeaderHitSlop("touch");
  const header =
    size(SIDEBAR_SECTION_HEADER_HEIGHT) + size(SIDEBAR_SECTION_RULE) + (web ? reach.top : 0);
  // SidebarSectionHeader's folded tail replaces the web bottom margin.
  if (collapsed) return header + size(SIDEBAR_FOLDED_SECTION_TAIL);
  return (
    header +
    (web ? reach.bottom : 0) +
    size(sectionBodyLead("headerRow")) +
    count * (row + SIDEBAR_ITEM_GAP) +
    size(sectionBodyTail("headerRow"))
  );
}

/** Keep the first connection in scope, but never wait for an offline host's retries. */
function useCatalogState() {
  const hosts = useHosts();
  const loaded = useHostRegistryLoaded();
  const ids = useMemo(() => hosts.map((host) => host.serverId), [hosts]);
  const connections = useHostRuntimeConnectionStatuses(ids);
  const first = useHostsOnFirstConnection(ids);
  const read = () => {
    if (!loaded) return "loading";
    let ready = 0;
    for (const id of ids) {
      const state = catalogState(
        connections.get(id) ?? "connecting",
        first.has(id),
        pluginRegistry.getCatalogStatus(id),
      );
      if (state === "loading") return "loading";
      if (state === "ready") ready++;
    }
    if (!ready) return "unavailable";
    return ready === ids.length ? "ready" : "partial";
  };
  const state = useSyncExternalStore(pluginRegistry.subscribe, read, read);
  return { state, ids };
}

export function useSidebarNavBlock(
  layout: SidebarLayout,
  items: readonly PluginSidebarNavItem[],
  enabled = true,
) {
  const { settings, isLoading } = useAppSettings();
  const { state, ids } = useCatalogState();
  const compact = layout === "compact";
  const collapsed = useSidebarCollapsedSectionsStore((store) => compact && store.collapsedPlugins);
  const expected = useMemo(() => startupRows(settings), [settings]);
  const visible = useMemo(
    () =>
      items.filter((item) => item.group.pluginId !== "fulcra-inbox" || expected.includes(item.key)),
    [expected, items],
  );
  const row = sidebarItemHeight("headerRow", controlSizingForLayout(compact));
  const estimate = sidebarNavHeight(expected.length, row, compact, collapsed);
  const key = JSON.stringify([
    ids,
    expected,
    settings.sidebarNavItems,
    row,
    collapsed,
    settings.uiBaseFontSize,
  ]);
  const { saved, isPending, save } = useSidebarHeight(layout);
  const loaded = !isLoading && !isPending;
  const minHeight = reservedHeight(state === "loading", key, estimate, saved);

  // Measure the natural group, never the minimum on its parent.
  const [height, setHeight] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setHeight(event.nativeEvent.layout.height);
  }, []);
  const actual = visible.length ? height : 0;
  useEffect(() => {
    if (!enabled || !loaded || (visible.length && !actual)) return;
    if (state !== "ready" && state !== "partial") return;
    // Missing hosts may supply more rows on the next start.
    if (state === "partial" && actual <= reservedHeight(true, key, estimate, saved)) return;
    if (saved?.key === key && saved.height === actual) return;
    save({ key, height: actual });
  }, [actual, enabled, estimate, loaded, key, saved, state, save, visible.length]);

  return useMemo(
    () => ({
      visible,
      loaded,
      style: { minHeight },
      onLayout,
      present: visible.length > 0 || minHeight > 0,
    }),
    [visible, loaded, minHeight, onLayout],
  );
}

type NavBlock = ReturnType<typeof useSidebarNavBlock>;

export function SidebarNavRows({
  block,
  style,
  onBeforeNavigate,
}: SidebarNavRowsProps & { block: NavBlock }) {
  const groupRef = useRef<View | null>(null);
  if (!block.present) return null;
  return (
    <View style={block.style}>
      {block.visible.length ? (
        <View ref={groupRef} collapsable={false} style={style} onLayout={block.onLayout}>
          {block.visible.map((item) => (
            <PluginSidebarItem
              key={item.key}
              group={item.group}
              section="header"
              fallbackAnchorRef={groupRef}
              onBeforeNavigate={onBeforeNavigate}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function resolveOpenNewWorkspaceRoute(
  sessionState: ReturnType<typeof useSessionStore.getState>,
  serverId: string | null,
  workspaceId: string | null,
) {
  if (!serverId) {
    return buildNewWorkspaceRoute();
  }

  const activeWorkspace = selectWorkspace(sessionState, serverId, workspaceId);
  // The next workspace starts where the active one is: with no project when it has none.
  if (activeWorkspace?.projectId === null) {
    const noProject = selectHostFeature(sessionState, serverId, "projectlessWorkspaces");
    return buildNewWorkspaceRoute({ serverId, noProject });
  }
  if (!activeWorkspace?.projectId || !activeWorkspace.projectRootPath) {
    return buildNewWorkspaceRoute({ serverId });
  }
  const supportsWorkspaceMultiplicity = selectHostFeature(
    sessionState,
    serverId,
    "workspaceMultiplicity",
  );
  if (
    !supportsWorkspaceMultiplicity &&
    !canCreateWorktreeForProjectKind(activeWorkspace.projectKind)
  ) {
    return buildNewWorkspaceRoute({ serverId });
  }
  return buildNewWorkspaceRoute({
    serverId,
    sourceDirectory: activeWorkspace.projectRootPath,
    projectId: activeWorkspace.projectId,
  });
}

/**
 * Opens New workspace in the active workspace's project when its host can make another one, or
 * with no project when the active workspace has none.
 */
export function useOpenNewWorkspace(onBeforeNavigate?: () => void): () => void {
  const getRouteLocation = useGetCurrentRouteLocation();

  return useCallback(() => {
    onBeforeNavigate?.();
    const activeWorkspaceSelection = getRouteLocation().activeWorkspace;
    router.navigate(
      resolveOpenNewWorkspaceRoute(
        useSessionStore.getState(),
        activeWorkspaceSelection?.serverId ?? null,
        activeWorkspaceSelection?.workspaceId ?? null,
      ),
    );
  }, [getRouteLocation, onBeforeNavigate]);
}
