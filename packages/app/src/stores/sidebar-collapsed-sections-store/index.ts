import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createValidatedPersistStorage } from "@/storage/validated-persist-storage";
import {
  type CollapsedProjectsState,
  type PersistedCollapsedProjects,
  mergePersistedCollapsedProjects,
  PersistedCollapsedProjectsSchema,
  serializeCollapsedProjects,
  setProjectCollapsed,
<<<<<<< HEAD
  toggleAllSessionsCollapsed,
  toggleLeadsCollapsed,
=======
  toggleArchivedExpanded,
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  togglePinnedCollapsed,
  togglePluginsCollapsed,
  toggleWorkspacesCollapsed,
  toggleProjectCollapsed,
  toggleWorkspaceGroupCollapsed,
} from "./state";

interface SidebarCollapsedSectionsState extends CollapsedProjectsState {
  toggleProjectCollapsed: (projectKey: string) => void;
  setProjectCollapsed: (projectKey: string, collapsed: boolean) => void;
  toggleWorkspaceGroupCollapsed: (workspaceGroupKey: string) => void;
  togglePinnedCollapsed: () => void;
<<<<<<< HEAD
  toggleLeadsCollapsed: () => void;
  toggleAllSessionsCollapsed: () => void;
=======
  toggleWorkspacesCollapsed: () => void;
  togglePluginsCollapsed: () => void;
  toggleArchivedExpanded: () => void;
>>>>>>> refs/remotes/upstream/tags/v0.21.0
}

export const useSidebarCollapsedSectionsStore = create<SidebarCollapsedSectionsState>()(
  persist<SidebarCollapsedSectionsState, [], [], PersistedCollapsedProjects>(
    (set) => ({
      collapsedProjectKeys: new Set(),
      collapsedWorkspaceGroupKeys: new Set(),
      collapsedPinned: false,
<<<<<<< HEAD
      collapsedLeads: false,
      collapsedAllSessions: false,
=======
      collapsedWorkspaces: false,
      collapsedPlugins: false,
      expandedArchived: false,
>>>>>>> refs/remotes/upstream/tags/v0.21.0
      toggleProjectCollapsed: (projectKey) =>
        set((state) => toggleProjectCollapsed(state, projectKey)),
      setProjectCollapsed: (projectKey, collapsed) =>
        set((state) => setProjectCollapsed(state, projectKey, collapsed)),
      toggleWorkspaceGroupCollapsed: (workspaceGroupKey) =>
        set((state) => toggleWorkspaceGroupCollapsed(state, workspaceGroupKey)),
      togglePinnedCollapsed: () => set((state) => togglePinnedCollapsed(state)),
<<<<<<< HEAD
      toggleLeadsCollapsed: () => set((state) => toggleLeadsCollapsed(state)),
      toggleAllSessionsCollapsed: () => set((state) => toggleAllSessionsCollapsed(state)),
=======
      toggleWorkspacesCollapsed: () => set((state) => toggleWorkspacesCollapsed(state)),
      togglePluginsCollapsed: () => set((state) => togglePluginsCollapsed(state)),
      toggleArchivedExpanded: () => set((state) => toggleArchivedExpanded(state)),
>>>>>>> refs/remotes/upstream/tags/v0.21.0
    }),
    {
      name: "sidebar-collapsed-sections",
      storage: createValidatedPersistStorage(AsyncStorage, PersistedCollapsedProjectsSchema),
      partialize: (state) => serializeCollapsedProjects(state),
      merge: (persistedState, currentState) =>
        mergePersistedCollapsedProjects(persistedState, currentState),
    },
  ),
);
