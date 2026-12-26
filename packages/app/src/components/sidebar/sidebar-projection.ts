import type { TFunction } from "i18next";
import { buildStatusGroups } from "@/hooks/sidebar-status-view-model";
import { sortUngroupedWorkspaces } from "@/hooks/sidebar-ungrouped-view-model";
import {
  splitPinnedSidebarGroups,
  type PinnedSidebarGroups,
  type PinnedSidebarKeys,
} from "@/hooks/use-sidebar-pins";
import type {
  SidebarProjectEntry,
  SidebarWorkspaceEntry,
} from "@/hooks/use-sidebar-workspaces-list";
import type { SidebarGroupMode } from "@/stores/sidebar-view-store";
import {
  resolveSidebarProjectIconTargets,
  type SidebarProjectIconTarget,
} from "@/utils/sidebar-project-row-model";
import {
  buildSidebarShortcutSections,
  type SidebarShortcutModel,
  type SidebarShortcutSection,
} from "@/utils/sidebar-shortcuts";
import { UNNAMED_HOST } from "@/hosts/host-display-name";
import { statusWorkspaceGroups, type SidebarWorkspaceGroup } from "./sidebar-labels";
<<<<<<< HEAD
import {
  OFFLINE_HOSTS_GROUP_KEY,
  offlineGroupLabel,
  sortOfflineRows,
  type OfflineHostSummary,
} from "./sidebar-offline-hosts";
=======
import { resolveUngroupedSortForHosts, type SidebarSort } from "./sidebar-sort";

const UNGROUPED_GROUP_KEY = "all";
const EMPTY_WORKSPACE_GROUPS: SidebarWorkspaceGroup[] = [];

export interface SidebarStructuralProjection {
  pinnedGroups: PinnedSidebarGroups;
  projectIconTargets: SidebarProjectIconTarget[];
}
>>>>>>> refs/remotes/upstream/tags/v0.21.0

export interface SidebarProjection {
  pinnedGroups: PinnedSidebarGroups;
  workspaceGroups: SidebarWorkspaceGroup[];
  /**
   * The project icons this projection needs fetched, keyed by `projectViewKey` — one per project,
   * whatever the mode groups by. It sits here rather than beside `useProjectIcons` in the list
   * because it is the same `projects` the rows above are projected from: a mode that renders a
   * row can only ever ask for an icon this list already covers. It used to be derived in the
   * list, under a `groupMode === "status"` gate written when status was the only mode that put
   * icons on rows.
   */
  projectIconTargets: SidebarProjectIconTarget[];
  shortcutModel: SidebarShortcutModel;
}

export interface SidebarProjectionInput {
  projects: SidebarProjectEntry[];
  pinnedKeys: PinnedSidebarKeys;
  pinnedWorkspaceOrder: string[];
  workspaceEntriesByKey: ReadonlyMap<string, SidebarWorkspaceEntry>;
  projectNamesByViewKey: Map<string, string>;
  /** Saved hosts the app cannot reach, keyed by server id. Their rows arrive already marked offline. */
  offlineHosts?: ReadonlyMap<string, OfflineHostSummary>;
  /** Display names of saved hosts, for per-host counts on group headers. */
  hostNames?: ReadonlyMap<string, string>;
  groupMode: SidebarGroupMode;
  workspaceSort: SidebarSort;
  /** False when a host predates the Created and Last prompt times. */
  workspaceSortSupported: boolean;
  pinnedCollapsed: boolean;
  /** The Workspaces section is folded to its header, so none of its rows are reachable. */
  workspacesCollapsed: boolean;
  collapsedProjectKeys: ReadonlySet<string>;
  collapsedWorkspaceGroupKeys: ReadonlySet<string>;
  t: TFunction;
}

export function buildSidebarStructuralProjection(input: {
  projects: SidebarProjectEntry[];
  pinnedKeys: PinnedSidebarKeys;
  pinnedWorkspaceOrder: string[];
}): SidebarStructuralProjection {
  return {
    pinnedGroups: splitPinnedSidebarGroups({
      projects: input.projects,
      keys: input.pinnedKeys,
      pinnedWorkspaceOrder: input.pinnedWorkspaceOrder,
    }),
    projectIconTargets: resolveSidebarProjectIconTargets(input.projects),
  };
}

export function buildSidebarWorkspaceGroups(input: {
  groupMode: SidebarGroupMode;
  pinnedKeys: PinnedSidebarKeys;
  workspaceEntriesByKey: ReadonlyMap<string, SidebarWorkspaceEntry>;
  projectNamesByViewKey: Map<string, string>;
  workspaceSort: SidebarSort;
  workspaceSortSupported: boolean;
  t: TFunction;
}): SidebarWorkspaceGroup[] {
  if (input.groupMode === "project") {
    return EMPTY_WORKSPACE_GROUPS;
  }
  const pinnedWorkspaceKeys = new Set(input.pinnedKeys.pinnedWorkspaceKeys);
  const unpinnedWorkspaces = Array.from(input.workspaceEntriesByKey.values()).filter(
    (workspace) => !pinnedWorkspaceKeys.has(workspace.workspaceKey),
  );
  // One switch decides both what the list groups by and what the keyboard shortcuts walk, so the
  // two cannot disagree and a new grouping mode is a compile error here rather than a silent
  // fall-through to the project rows.
  return buildWorkspaceGroups(input, unpinnedWorkspaces);
}

export function buildSidebarShortcutModel(input: {
  groupMode: SidebarGroupMode;
  pinnedGroups: PinnedSidebarGroups;
  workspaceGroups: SidebarWorkspaceGroup[];
  pinnedCollapsed: boolean;
  workspacesCollapsed: boolean;
  collapsedProjectKeys: ReadonlySet<string>;
  collapsedWorkspaceGroupKeys: ReadonlySet<string>;
}): SidebarShortcutModel {
  const sections: SidebarShortcutSection[] = [];
  if (!input.pinnedCollapsed) {
    sections.push({ workspaces: input.pinnedGroups.pinnedChats });
  }
  // Nothing under a folded Workspaces header is on screen to walk to.
  if (!input.workspacesCollapsed) {
    sections.push(...workspaceSections(input, input.pinnedGroups, input.workspaceGroups));
  }
  return buildSidebarShortcutSections({ sections });
}

export function buildSidebarProjection(input: SidebarProjectionInput): SidebarProjection {
  const structural = buildSidebarStructuralProjection({
    projects: input.projects,
    pinnedKeys: input.pinnedKeys,
    pinnedWorkspaceOrder: input.pinnedWorkspaceOrder,
  });
  const workspaceGroups = buildSidebarWorkspaceGroups(input);
  const shortcutModel = buildSidebarShortcutModel({
    groupMode: input.groupMode,
    pinnedGroups: structural.pinnedGroups,
    workspaceGroups,
    pinnedCollapsed: input.pinnedCollapsed,
    workspacesCollapsed: input.workspacesCollapsed,
    collapsedProjectKeys: input.collapsedProjectKeys,
    collapsedWorkspaceGroupKeys: input.collapsedWorkspaceGroupKeys,
  });

  return {
    pinnedGroups: structural.pinnedGroups,
    workspaceGroups,
    projectIconTargets: structural.projectIconTargets,
    shortcutModel,
  };
}

function workspaceSections(
  input: {
    groupMode: SidebarGroupMode;
    collapsedProjectKeys: ReadonlySet<string>;
    collapsedWorkspaceGroupKeys: ReadonlySet<string>;
  },
  pinnedGroups: PinnedSidebarGroups,
  workspaceGroups: SidebarWorkspaceGroup[],
): SidebarShortcutSection[] {
  if (input.groupMode === "project") {
    return pinnedGroups.unpinnedProjects.map((project) => ({
      workspaces: project.workspaces,
      collapsed: input.collapsedProjectKeys.has(project.viewKey),
    }));
  }
  return workspaceGroups.map((group) => ({
    workspaces: group.rows,
    // A headerless group has no control to collapse it.
    collapsed: group.leading !== null && input.collapsedWorkspaceGroupKeys.has(group.key),
  }));
}

/**
 * Project mode keeps its project headers and groups nothing; status mode groups the rows; no
 * grouping puts every row in one group that has no header.
 */
function buildWorkspaceGroups(
  input: {
    groupMode: SidebarGroupMode;
    projectNamesByViewKey: Map<string, string>;
    workspaceSort: SidebarSort;
    workspaceSortSupported: boolean;
    t: TFunction;
  },
  unpinnedWorkspaces: SidebarWorkspaceEntry[],
): SidebarWorkspaceGroup[] {
  switch (input.groupMode) {
    case "project":
      return EMPTY_WORKSPACE_GROUPS;
    case "status":
<<<<<<< HEAD
      return buildStatusModeGroups(input, unpinnedWorkspaces);
=======
      return statusWorkspaceGroups(
        buildStatusGroups(unpinnedWorkspaces, input.projectNamesByViewKey, input.t),
      );
    case "none":
      return unpinnedWorkspaces.length === 0
        ? EMPTY_WORKSPACE_GROUPS
        : [
            {
              key: UNGROUPED_GROUP_KEY,
              label: "",
              rows: sortUngroupedWorkspaces(
                unpinnedWorkspaces,
                resolveUngroupedSortForHosts(input.workspaceSort, input.workspaceSortSupported),
                input.projectNamesByViewKey,
              ),
              leading: null,
            },
          ];
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  }
}

/**
 * Status groups describe what is happening now, so they only hold rows whose host is reachable. Rows
 * from an unreachable host follow in one trailing group: still findable and openable, never counted
 * as working or waiting on their host's last word.
 */
function buildStatusModeGroups(
  input: SidebarProjectionInput,
  unpinnedWorkspaces: SidebarWorkspaceEntry[],
): SidebarWorkspaceGroup[] {
  const live: SidebarWorkspaceEntry[] = [];
  const offline: SidebarWorkspaceEntry[] = [];
  for (const workspace of unpinnedWorkspaces) {
    (workspace.hostOffline ? offline : live).push(workspace);
  }
  const groups = statusWorkspaceGroups(
    buildStatusGroups(live, input.projectNamesByViewKey, input.t),
  ).map((group) => withHostCounts(group, input.hostNames));
  if (offline.length === 0) return groups;
  const offlineHosts = input.offlineHosts ?? new Map<string, OfflineHostSummary>();
  const hostsInGroup = [...new Set(offline.map((workspace) => workspace.serverId))].map(
    (serverId) => offlineHosts.get(serverId) ?? { name: UNNAMED_HOST, since: null },
  );
  const hostNames = new Map([...offlineHosts].map(([serverId, host]) => [serverId, host.name]));
  groups.push(
    withHostCounts(
      {
        key: OFFLINE_HOSTS_GROUP_KEY,
        label: offlineGroupLabel(hostsInGroup),
        rows: sortOfflineRows(offline, hostNames),
        leading: { kind: "offline" },
      },
      input.hostNames,
    ),
  );
  return groups;
}

/**
 * Per-host row counts for a group that spans more than one host, busiest first, so a collapsed or
 * long group still says how many sessions each Mac has in it.
 */
export function withHostCounts(
  group: SidebarWorkspaceGroup,
  hostNames: ReadonlyMap<string, string> | undefined,
): SidebarWorkspaceGroup {
  const counts = new Map<string, number>();
  for (const row of group.rows) counts.set(row.serverId, (counts.get(row.serverId) ?? 0) + 1);
  if (counts.size < 2) return group;
  const hostCounts = [...counts]
    .map(([serverId, count]) => ({
      serverId,
      name: hostNames?.get(serverId) ?? UNNAMED_HOST,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { ...group, hostCounts };
}
