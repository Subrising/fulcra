<<<<<<< HEAD
import { router, usePathname } from "expo-router";
import { CalendarClock, ChartColumn, History, Plus, Search, Workflow } from "lucide-react-native";
import { memo, useCallback, useMemo, useRef, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
=======
import { router } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
>>>>>>> refs/remotes/upstream/tags/v0.22.3
import { View, type StyleProp, type ViewStyle } from "react-native";
import { PluginSidebarItem } from "@/plugins/sidebar-items";
import { PinnedMainAssistant } from "@/plugins/prime-sidebar";
import { canCreateWorktreeForProjectKind } from "@/projects/host-projects";
import { selectHostFeature } from "@/runtime/host-features";
import { shownSidebarItems, useSidebarArrangement } from "@/sidebar-nav";
import { useActiveWorkspaceSelection } from "@/stores/navigation-active-workspace-store";
<<<<<<< HEAD
import { SidebarNewChatRow } from "./sidebar-new-chat-row";
import { useWorkspace } from "@/stores/session-store-hooks";
import {
  buildNewWorkspaceRoute,
  buildInsightsRoute,
  buildAutomationsRoute,
  buildSchedulesRoute,
  buildSessionsRoute,
} from "@/utils/host-routes";
=======
import { useSessionStore } from "@/stores/session-store";
import { selectWorkspace } from "@/stores/session-store-hooks/selectors";
import { buildNewWorkspaceRoute } from "@/utils/host-routes";
>>>>>>> refs/remotes/upstream/tags/v0.22.3

interface SidebarNavRowProps {
  onBeforeNavigate?: () => void;
}

interface SidebarNavRowsProps extends SidebarNavRowProps {
  /** Style for the group wrapper, which the sidebar owns. */
  style?: StyleProp<ViewStyle>;
}

/** The top-level plugin items the user keeps visible, in display order. */
export function useVisibleSidebarNavItems() {
  const { arrangement } = useSidebarArrangement("wide");
  return useMemo(() => shownSidebarItems(arrangement.header), [arrangement]);
}

/**
 * Top-level sidebar plugin navigation, ordered and filtered by the user's
 * `sidebarNavItems` preference. Renders nothing — not even the group wrapper —
 * when no plugin items are visible.
 */
export function SidebarNavRows({ style, onBeforeNavigate }: SidebarNavRowsProps) {
  const visibleItems = useVisibleSidebarNavItems();
  const groupRef = useRef<View | null>(null);

<<<<<<< HEAD
  // Fulcra 0.2.8: the main assistant is pinned first, on every device, whichever computer it runs on.
  // With every item hidden there is no bordered group, so the pinned row stands alone.
  if (visibleItems.length === 0 && !firstRowTrailing) {
    return <PinnedMainAssistant onBeforeNavigate={onBeforeNavigate} />;
  }

  const itemRows = visibleItems.map((item) => {
    if (item.kind === "plugin") {
      return (
=======
  if (visibleItems.length === 0) return null;

  return (
    <View ref={groupRef} collapsable={false} style={style}>
      {visibleItems.map((item) => (
>>>>>>> refs/remotes/upstream/tags/v0.22.3
        <PluginSidebarItem
          key={item.key}
          group={item.group}
          section="header"
          fallbackAnchorRef={groupRef}
          onBeforeNavigate={onBeforeNavigate}
        />
<<<<<<< HEAD
      );
    }
    const Row = BUILTIN_ROWS[item.id];
    return <Row key={item.key} onBeforeNavigate={onBeforeNavigate} />;
  });
  const pinnedRow = <PinnedMainAssistant onBeforeNavigate={onBeforeNavigate} />;

  return (
    <View ref={groupRef} collapsable={false} style={style}>
      {firstRowTrailing ? (
        <View style={styles.firstRow}>
          <View style={styles.firstRowItem}>{pinnedRow}</View>
          {firstRowTrailing}
        </View>
      ) : (
        pinnedRow
      )}
      <SidebarNewChatRow onBeforeNavigate={onBeforeNavigate} />
      {itemRows}
=======
      ))}
>>>>>>> refs/remotes/upstream/tags/v0.22.3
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
  const activeWorkspaceSelection = useActiveWorkspaceSelection();
  const activeWorkspaceServerId = activeWorkspaceSelection?.serverId ?? null;
  const activeWorkspaceId = activeWorkspaceSelection?.workspaceId ?? null;

  return useCallback(() => {
    onBeforeNavigate?.();
    router.navigate(
      resolveOpenNewWorkspaceRoute(
        useSessionStore.getState(),
        activeWorkspaceServerId,
        activeWorkspaceId,
      ),
    );
  }, [activeWorkspaceId, activeWorkspaceServerId, onBeforeNavigate]);
}
<<<<<<< HEAD

function SidebarSearchRow() {
  const { t } = useTranslation();
  const shortcutKeys = useShortcutKeys(builtinSidebarNavShortcutAction("search"));
  const setCommandCenterOpen = useKeyboardShortcutsStore((state) => state.setCommandCenterOpen);
  const handlePress = useCallback(() => {
    setCommandCenterOpen(true);
  }, [setCommandCenterOpen]);

  return (
    <SidebarHeaderRow
      icon={Search}
      label={t(builtinSidebarNavLabelKey("search"))}
      onPress={handlePress}
      testID="sidebar-search"
      variant="compact"
      shortcutKeys={shortcutKeys}
    />
  );
}

function SidebarSchedulesRow({ onBeforeNavigate }: SidebarNavRowProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const handlePress = useCallback(() => {
    onBeforeNavigate?.();
    router.push(buildSchedulesRoute());
  }, [onBeforeNavigate]);

  return (
    <SidebarHeaderRow
      icon={CalendarClock}
      label={t(builtinSidebarNavLabelKey("schedules"))}
      onPress={handlePress}
      isActive={pathname.includes("/schedules")}
      testID="sidebar-schedules"
      variant="compact"
    />
  );
}

function SidebarAutomationsRow({ onBeforeNavigate }: SidebarNavRowProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const handlePress = useCallback(() => {
    onBeforeNavigate?.();
    router.push(buildAutomationsRoute());
  }, [onBeforeNavigate]);

  return (
    <SidebarHeaderRow
      icon={Workflow}
      label={t(builtinSidebarNavLabelKey("automations"))}
      onPress={handlePress}
      isActive={pathname.includes("/automations")}
      testID="sidebar-automations"
      variant="compact"
    />
  );
}

function SidebarInsightsRow({ onBeforeNavigate }: SidebarNavRowProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const handlePress = useCallback(() => {
    onBeforeNavigate?.();
    router.push(buildInsightsRoute());
  }, [onBeforeNavigate]);

  return (
    <SidebarHeaderRow
      icon={ChartColumn}
      label={t(builtinSidebarNavLabelKey("insights"))}
      onPress={handlePress}
      isActive={pathname.includes("/insights")}
      testID="sidebar-insights"
      variant="compact"
    />
  );
}

const BUILTIN_ROWS: Record<BuiltinSidebarNavId, ComponentType<SidebarNavRowProps>> = {
  "new-workspace": SidebarNewWorkspaceRow,
  history: SidebarHistoryRow,
  search: SidebarSearchRow,
  schedules: SidebarSchedulesRow,
  insights: SidebarInsightsRow,
  automations: SidebarAutomationsRow,
};

const styles = StyleSheet.create({
  firstRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  firstRowItem: {
    flex: 1,
    minWidth: 0,
  },
});
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.3
