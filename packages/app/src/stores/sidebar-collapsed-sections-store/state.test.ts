import { describe, expect, it } from "vitest";
import type { StateStorage } from "zustand/middleware";
import { createValidatedPersistStorage } from "@/storage/validated-persist-storage";
import {
  type CollapsedProjectsState,
  mergePersistedCollapsedProjects,
  PersistedCollapsedProjectsSchema,
  serializeCollapsedProjects,
  setProjectCollapsed,
<<<<<<< HEAD
  toggleAllSessionsCollapsed,
  toggleLeadsCollapsed,
=======
  toggleArchivedExpanded,
>>>>>>> refs/remotes/upstream/tags/v0.21.1
  togglePinnedCollapsed,
  toggleProjectCollapsed,
  toggleWorkspaceGroupCollapsed,
  toggleWorkspacesCollapsed,
} from "@/stores/sidebar-collapsed-sections-store/state";

function emptyState(): CollapsedProjectsState {
  return {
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
>>>>>>> refs/remotes/upstream/tags/v0.21.1
  };
}

describe("sidebar collapsed projects transitions", () => {
  it("tracks collapsed project keys as a Set", () => {
    let state = emptyState();

    state = setProjectCollapsed(state, "project-a", true);
    state = toggleProjectCollapsed(state, "project-b");
    state = toggleProjectCollapsed(state, "project-a");
    state = toggleWorkspaceGroupCollapsed(state, "running");

    expect(Array.from(state.collapsedProjectKeys)).toEqual(["project-b"]);
    expect(Array.from(state.collapsedWorkspaceGroupKeys)).toEqual(["running"]);
  });

  it("serializes collapsed project keys for preference storage", () => {
    const state: CollapsedProjectsState = {
      collapsedProjectKeys: new Set(["project-a", "project-b"]),
      collapsedWorkspaceGroupKeys: new Set(["running"]),
      collapsedPinned: true,
<<<<<<< HEAD
      collapsedLeads: false,
      collapsedAllSessions: true,
=======
      collapsedWorkspaces: true,
      collapsedPlugins: false,
      expandedArchived: true,
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    };

    expect(serializeCollapsedProjects(state)).toEqual({
      collapsedProjectKeys: ["project-a", "project-b"],
      collapsedWorkspaceGroupKeys: ["running"],
      collapsedPinned: true,
<<<<<<< HEAD
      collapsedLeads: false,
      collapsedAllSessions: true,
=======
      collapsedWorkspaces: true,
      collapsedPlugins: false,
      expandedArchived: true,
>>>>>>> refs/remotes/upstream/tags/v0.21.1
    });
  });

  it("toggles and restores the pinned section collapse flag", () => {
    const toggled = togglePinnedCollapsed(emptyState());
    expect(toggled.collapsedPinned).toBe(true);

    const restored = mergePersistedCollapsedProjects({ collapsedPinned: true }, emptyState());
    expect(restored.collapsedPinned).toBe(true);
  });

<<<<<<< HEAD
  it("toggles the Leads block and restores its collapse after a restart", () => {
    const toggled = toggleLeadsCollapsed(emptyState());
    expect(toggled.collapsedLeads).toBe(true);
    expect(serializeCollapsedProjects(toggled).collapsedLeads).toBe(true);

    const restored = mergePersistedCollapsedProjects(
      serializeCollapsedProjects(toggled),
      emptyState(),
    );
    expect(restored.collapsedLeads).toBe(true);
    // Preferences saved before the Leads arrow existed keep Leads open.
    expect(
      mergePersistedCollapsedProjects({ collapsedPinned: true }, emptyState()).collapsedLeads,
    ).toBe(false);
  });

  it("toggles All sessions and restores its collapse after a restart", () => {
    const toggled = toggleAllSessionsCollapsed(emptyState());
    expect(toggled.collapsedAllSessions).toBe(true);

    const restored = mergePersistedCollapsedProjects(
      serializeCollapsedProjects(toggled),
      emptyState(),
    );
    expect(restored.collapsedAllSessions).toBe(true);
    // Preferences saved before FU-86 keep All sessions open.
    expect(
      mergePersistedCollapsedProjects({ collapsedLeads: true }, emptyState()).collapsedAllSessions,
    ).toBe(false);
=======
  it("toggles and restores the Workspaces section collapse flag", () => {
    expect(toggleWorkspacesCollapsed(emptyState()).collapsedWorkspaces).toBe(true);

    const restored = mergePersistedCollapsedProjects({ collapsedWorkspaces: true }, emptyState());
    expect(restored.collapsedWorkspaces).toBe(true);
  });

  it("starts with the archived group closed and remembers that it was opened", () => {
    expect(toggleArchivedExpanded(emptyState()).expandedArchived).toBe(true);

    const restored = mergePersistedCollapsedProjects({ expandedArchived: true }, emptyState());
    expect(restored.expandedArchived).toBe(true);
>>>>>>> refs/remotes/upstream/tags/v0.21.1
  });

  it("rejects the complete value when a persisted project key is invalid", () => {
    const restored = mergePersistedCollapsedProjects(
      { collapsedProjectKeys: ["project-a", "project-b", 42] },
      emptyState(),
    );

    expect(Array.from(restored.collapsedProjectKeys)).toEqual([]);
    expect(Array.from(restored.collapsedWorkspaceGroupKeys)).toEqual([]);
  });

  it("keeps the existing state object when persisted preferences do not change collapsed keys", () => {
    const currentState = emptyState();

    expect(mergePersistedCollapsedProjects(undefined, currentState)).toBe(currentState);
    expect(mergePersistedCollapsedProjects({}, currentState)).toBe(currentState);
    expect(mergePersistedCollapsedProjects({ collapsedProjectKeys: [] }, currentState)).toBe(
      currentState,
    );
  });
});

function storedCollapsedSections(state: Record<string, unknown>) {
  const values = new Map([["sidebar-collapsed-sections", JSON.stringify({ state, version: 0 })]]);
  const backing: StateStorage = {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => void values.set(name, value),
    removeItem: (name) => void values.delete(name),
  };
  return createValidatedPersistStorage(backing, PersistedCollapsedProjectsSchema);
}

async function restore(state: Record<string, unknown>): Promise<CollapsedProjectsState> {
  const stored = await storedCollapsedSections(state).getItem("sidebar-collapsed-sections");
  return mergePersistedCollapsedProjects(stored?.state, emptyState());
}

describe("sidebar collapsed sections across versions", () => {
  it("keeps what v0.20 saved: folded projects, status groups and Pinned", async () => {
    const restored = await restore({
      collapsedProjectKeys: ["project-a"],
      collapsedWorkspaceGroupKeys: ["done"],
      collapsedPinned: true,
    });

    expect(Array.from(restored.collapsedProjectKeys)).toEqual(["project-a"]);
    expect(Array.from(restored.collapsedWorkspaceGroupKeys)).toEqual(["done"]);
    expect(restored.collapsedPinned).toBe(true);
    expect(restored.collapsedWorkspaces).toBe(false);
    expect(restored.expandedArchived).toBe(false);
  });

  it("keeps it all when a newer build saved a section this build does not know", async () => {
    const restored = await restore({
      collapsedProjectKeys: ["project-a"],
      collapsedPinned: true,
      collapsedWorkspaces: true,
      expandedArchived: true,
      collapsedSectionFromANewerBuild: true,
    });

    expect(Array.from(restored.collapsedProjectKeys)).toEqual(["project-a"]);
    expect(restored.collapsedPinned).toBe(true);
    expect(restored.collapsedWorkspaces).toBe(true);
    expect(restored.expandedArchived).toBe(true);
  });
});
