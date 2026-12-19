<<<<<<< HEAD
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  dismissTo: vi.fn(),
  restoreWorkspace: vi.fn(),
}));
vi.mock("expo-router", () => ({ router: navigation }));
vi.mock("@/stores/navigation-active-workspace-store", () => ({
  navigateToLastWorkspace: navigation.restoreWorkspace,
}));

import { returnFromSettings } from "./settings-navigation";
import { buildProjectsSettingsRoute, buildSettingsHostSectionRoute } from "@/utils/host-routes";

describe("returning from settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigation.restoreWorkspace.mockReturnValue(false);
  });

  it("returns a newly connected user to startup and Orca home without requiring a project", () => {
    returnFromSettings({ kind: "root" });
    expect(navigation.replace).toHaveBeenCalledExactlyOnceWith("/");
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("preserves the existing workspace return when a conversation was open", () => {
    navigation.restoreWorkspace.mockReturnValue(true);
    returnFromSettings({ kind: "root" });
    expect(navigation.restoreWorkspace).toHaveBeenCalledOnce();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(navigation.dismissTo).not.toHaveBeenCalled();
  });

  it("returns plugin settings to the same host", () => {
    returnFromSettings({ kind: "plugin", serverId: "book", pluginId: "orca", screenId: "work" });
    expect(navigation.dismissTo).toHaveBeenCalledExactlyOnceWith(
      buildSettingsHostSectionRoute("book", "plugins"),
    );
    expect(navigation.restoreWorkspace).not.toHaveBeenCalled();
  });

  it("returns project settings to that host's projects", () => {
    returnFromSettings({ kind: "project", serverId: "mini", projectId: "project" });
    expect(navigation.dismissTo).toHaveBeenCalledExactlyOnceWith(
      buildProjectsSettingsRoute("mini"),
    );
    expect(navigation.restoreWorkspace).not.toHaveBeenCalled();
=======
import { afterEach, describe, expect, it } from "vitest";
import type { ActiveWorkspaceSelection } from "@/stores/last-workspace-selection";
import { usePanelStore } from "@/stores/panel-store";
import { openSettingsFromSidebar, returnFromSettings } from "./settings-navigation";
import { settingsPresentation } from "./settings-presentation/session";

const initialPanelState = usePanelStore.getState();

afterEach(() => {
  usePanelStore.setState(initialPanelState, true);
  settingsPresentation.enterRoute({ key: "reset", pathname: "/new" }, null);
  settingsPresentation.clearSidebarVisit();
});

describe("settings navigation sidebar handoff", () => {
  const origin: ActiveWorkspaceSelection = { serverId: "host-a", workspaceId: "ws-origin" };

  it("starts a sidebar visit on compact when opening Settings from an open sidebar", () => {
    const panels = usePanelStore.getState();
    panels.showMobileAgentList();
    const pushed: unknown[] = [];

    openSettingsFromSidebar(
      { workspace: origin, isCompact: true, currentPathname: "/h/host-a/workspace/ws-origin" },
      { push: (route) => pushed.push(route) },
    );

    expect(settingsPresentation.store.getState().sidebarWorkspace).toEqual(origin);
    expect(usePanelStore.getState().mobilePanel.target).toBe("agent-list");
    expect(pushed).toEqual(["/settings"]);
  });

  it("waits for content presentation even when opened from a non-workspace route", () => {
    const panels = usePanelStore.getState();
    panels.showMobileAgentList();
    const pushed: unknown[] = [];

    openSettingsFromSidebar(
      { workspace: null, isCompact: true, currentPathname: "/schedules" },
      { push: (route) => pushed.push(route) },
    );

    expect(settingsPresentation.store.getState().sidebarWorkspace).toBeNull();
    expect(usePanelStore.getState().mobilePanel.target).toBe("agent-list");
    expect(pushed).toEqual(["/settings"]);
    expect(settingsPresentation.presentContent()).toBe(true);
  });

  it("closes the sidebar in place without pushing when tapping Settings while /settings is underneath", () => {
    const panels = usePanelStore.getState();
    panels.showMobileAgentList();
    settingsPresentation.beginSidebarVisit(origin);
    settingsPresentation.presentContent();
    const pushed: unknown[] = [];

    openSettingsFromSidebar(
      { workspace: origin, isCompact: true, currentPathname: "/settings" },
      { push: (route) => pushed.push(route) },
    );

    expect(usePanelStore.getState().mobilePanel.target).toBe("agent");
    expect(pushed).toEqual([]);
    expect(settingsPresentation.store.getState().sidebarWorkspace).toEqual(origin);
  });

  it("dismisses to /settings without pushing when tapping Settings over a Settings detail route", () => {
    const panels = usePanelStore.getState();
    panels.showMobileAgentList();
    const pushed: unknown[] = [];
    const dismissedTo: unknown[] = [];

    openSettingsFromSidebar(
      { workspace: origin, isCompact: true, currentPathname: "/settings/hosts" },
      {
        push: (route) => pushed.push(route),
        dismissTo: (route) => dismissedTo.push(route),
      },
    );

    expect(usePanelStore.getState().mobilePanel.target).toBe("agent");
    expect(pushed).toEqual([]);
    expect(dismissedTo).toEqual(["/settings"]);
  });

  it("closes the mobile panel instead of starting a sidebar visit on wide layouts", () => {
    const panels = usePanelStore.getState();
    panels.showMobileAgentList();
    const pushed: unknown[] = [];

    openSettingsFromSidebar(
      { workspace: origin, isCompact: false, currentPathname: "/h/host-a/workspace/ws-origin" },
      { push: (route) => pushed.push(route) },
    );

    expect(settingsPresentation.store.getState().sidebarWorkspace).toBeNull();
    expect(usePanelStore.getState().mobilePanel.target).toBe("agent");
    expect(pushed).toEqual(["/settings"]);
  });

  it("opens the sidebar over Settings root on compact without leaving /settings", () => {
    usePanelStore.getState().showMobileAgent();
    let fallbackCalls = 0;
    const replaced: unknown[] = [];

    returnFromSettings(
      { kind: "root" },
      {
        canOpenSidebar: true,
        navigateToLastWorkspace: () => {
          fallbackCalls += 1;
          return true;
        },
        replace: (route) => replaced.push(route),
      },
    );

    expect(usePanelStore.getState().mobilePanel.target).toBe("agent-list");
    expect(fallbackCalls).toBe(0);
    expect(replaced).toEqual([]);
  });

  it("returns to last workspace or new workspace when sidebar cannot open (wide or hostless)", () => {
    const replaced: unknown[] = [];
    let dismissed = false;

    returnFromSettings(
      { kind: "root" },
      {
        canOpenSidebar: false,
        navigateToLastWorkspace: () => false,
        canDismiss: () => true,
        dismissAll: () => {
          dismissed = true;
        },
        replace: (route) => replaced.push(route),
      },
    );

    expect(dismissed).toBe(true);
    expect(replaced).toEqual(["/new"]);
>>>>>>> refs/remotes/upstream/tags/v0.21.0
  });
});
