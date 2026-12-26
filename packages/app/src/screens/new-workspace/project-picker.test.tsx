// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { HostProjectListItem } from "@/projects/host-projects";
<<<<<<< HEAD
import type { SidebarConversationLabel } from "@/hooks/sidebar-conversation-labels";
import { resolveProjectPickerLabel, useNewWorkspaceProjectPicker } from "./project-picker";
=======
import { NO_PROJECT_OPTION_ID, useNewWorkspaceProjectPicker } from "./project-picker";
>>>>>>> refs/remotes/upstream/tags/v0.22.1

function project(input: {
  viewKey: string;
  projectKey: string | null;
  projectId: string;
  projectName: string;
}): HostProjectListItem {
  return {
    ...input,
    projectKind: "git",
    iconWorkingDir: `/work/${input.projectId}`,
    hosts: [
      {
        serverId: "host",
        projectId: input.projectId,
        iconWorkingDir: `/work/${input.projectId}`,
        worktreeSupport: "supported",
      },
    ],
    workspaceKeys: [],
  };
}

const NO_PROJECT_UNSUPPORTED = {
  supported: false,
  requested: false,
  projectsLoaded: true,
  label: "No project",
};

function hostProject(
  serverId: string,
  projectId: string,
  projectName: string,
): HostProjectListItem {
  return {
    viewKey: `["${serverId}","${projectId}"]`,
    projectKey: null,
    projectName,
    projectKind: "git",
    iconWorkingDir: `/work/${projectId}`,
    hosts: [
      {
        serverId,
        projectId,
        iconWorkingDir: `/work/${projectId}`,
        worktreeSupport: "supported",
      },
    ],
    workspaceKeys: [],
  };
}

interface PickerProps {
  serverId: string;
  projects: HostProjectListItem[];
  supported: boolean;
  requested?: boolean;
  projectsLoaded?: boolean;
  lastActiveProject?: HostProjectListItem | null;
}

function renderPicker(initialProps: PickerProps) {
  return renderHook(
    (props: PickerProps) =>
      useNewWorkspaceProjectPicker({
        selectedServerId: props.serverId,
        projects: props.projects,
        routeProject: null,
        routeProjectContextViewKey: null,
        lastActiveProject: props.lastActiveProject ?? null,
        allowAllProjects: true,
        noProject: {
          supported: props.supported,
          requested: props.requested ?? false,
          projectsLoaded: props.projectsLoaded ?? true,
          label: "No project",
        },
      }),
    { initialProps },
  );
}

describe("No project in New workspace", () => {
  const api = hostProject("new-host", "api", "API");
  const web = hostProject("new-host", "web", "Web");
  const legacy = hostProject("old-host", "legacy", "Legacy");

  it("starts with no project on a host that has no projects", () => {
    const { result } = renderPicker({ serverId: "new-host", projects: [], supported: true });

    expect(result.current.choice).toEqual({ kind: "no-project" });
    expect(result.current.selectedProject).toBeNull();
    expect(result.current.selectedSourceDirectory).toBeNull();
    expect(result.current.selectedProjectOptionId).toBe(NO_PROJECT_OPTION_ID);
    expect(result.current.projectPickerOptions).toEqual([
      { id: NO_PROJECT_OPTION_ID, label: "No project", pinned: true },
    ]);
  });

  it("waits for the host's projects before starting with no project", () => {
    const { result, rerender } = renderPicker({
      serverId: "new-host",
      projects: [],
      supported: true,
      projectsLoaded: false,
    });
    expect(result.current.choice).toEqual({ kind: "unset" });

    rerender({ serverId: "new-host", projects: [api], supported: true, projectsLoaded: true });
    expect(result.current.choice).toEqual({ kind: "project", project: api });
  });

  it("keeps the existing project default and pins No project above the projects", () => {
    const { result } = renderPicker({
      serverId: "new-host",
      projects: [api, web],
      supported: true,
      lastActiveProject: web,
    });

    expect(result.current.choice).toEqual({ kind: "project", project: web });
    expect(result.current.projectPickerOptions.map((option) => option.id)).toEqual([
      NO_PROJECT_OPTION_ID,
      `project:${api.viewKey}`,
      `project:${web.viewKey}`,
    ]);

    act(() => result.current.handleSelectProjectOption(NO_PROJECT_OPTION_ID));
    expect(result.current.choice).toEqual({ kind: "no-project" });
    expect(result.current.selectedProject).toBeNull();
    expect(result.current.selectedSourceDirectory).toBeNull();

    act(() => result.current.handleSelectProjectOption(`project:${api.viewKey}`));
    expect(result.current.choice).toEqual({ kind: "project", project: api });
  });

  it("starts with no project when the route asks for it, even with projects", () => {
    const { result } = renderPicker({
      serverId: "new-host",
      projects: [api],
      supported: true,
      requested: true,
    });

    expect(result.current.choice).toEqual({ kind: "no-project" });
  });

  it("offers no project only on a host that supports it", () => {
    const { result } = renderPicker({
      serverId: "old-host",
      projects: [legacy],
      supported: false,
      requested: true,
    });

    expect(result.current.choice).toEqual({ kind: "project", project: legacy });
    expect(result.current.projectPickerOptions.map((option) => option.id)).toEqual([
      `project:${legacy.viewKey}`,
    ]);
    act(() => result.current.handleSelectProjectOption(NO_PROJECT_OPTION_ID));
    expect(result.current.choice).toEqual({ kind: "project", project: legacy });
  });

  it("leaves no project for the other host's default project when that host cannot use it", () => {
    const projects = [api, legacy];
    const { result, rerender } = renderPicker({ serverId: "new-host", projects, supported: true });
    act(() => result.current.handleSelectProjectOption(`project:${api.viewKey}`));
    act(() => result.current.handleSelectProjectOption(NO_PROJECT_OPTION_ID));
    expect(result.current.choice).toEqual({ kind: "no-project" });

    rerender({ serverId: "old-host", projects, supported: false });
    expect(result.current.choice).toEqual({ kind: "project", project: legacy });
    expect(result.current.selectedSourceDirectory).toBe("/work/legacy");

    rerender({ serverId: "new-host", projects, supported: true });
    expect(result.current.choice).toEqual({ kind: "no-project" });
  });

  it("starts with no project after switching to a host that has no projects", () => {
    const { result, rerender } = renderPicker({
      serverId: "old-host",
      projects: [legacy],
      supported: false,
    });
    expect(result.current.choice).toEqual({ kind: "project", project: legacy });

    rerender({ serverId: "new-host", projects: [legacy], supported: true });
    expect(result.current.choice).toEqual({ kind: "no-project" });
  });
});

describe("useNewWorkspaceProjectPicker", () => {
  it("preserves a manual choice when the routed project hydrates", () => {
    const routePlacement = project({
      viewKey: '["host","route-local"]',
      projectKey: null,
      projectId: "route-local",
      projectName: "Route project",
    });
    const hydratedRouteProject = project({
      viewKey: "remote:github.com/acme/route",
      projectKey: "remote:github.com/acme/route",
      projectId: "route-local",
      projectName: "Route project",
    });
    const manualProject = project({
      viewKey: "remote:github.com/acme/manual",
      projectKey: "remote:github.com/acme/manual",
      projectId: "manual-local",
      projectName: "Manual project",
    });
    const { result, rerender } = renderHook(
      ({ routeProject, projects }) =>
        useNewWorkspaceProjectPicker({
          selectedServerId: "host",
          projects,
          routeProject,
          routeProjectContextViewKey: routePlacement.viewKey,
          lastActiveProject: null,
          allowAllProjects: true,
          noProject: NO_PROJECT_UNSUPPORTED,
        }),
      {
        initialProps: {
          routeProject: routePlacement,
          projects: [routePlacement, manualProject],
        },
      },
    );

    const manualOption = result.current.projectPickerOptions.find(
      (option) => option.label === manualProject.projectName,
    );
    expect(manualOption).toBeDefined();
    act(() => result.current.handleSelectProjectOption(manualOption!.id));
    expect(result.current.selectedProject).toEqual(manualProject);

    rerender({
      routeProject: hydratedRouteProject,
      projects: [hydratedRouteProject, manualProject],
    });

    expect(result.current.selectedProject).toEqual(manualProject);
  });
});

// J6: the picker names a project the way the sidebar does, never by a raw id.
const CHAT_ID = "0a2a9b27-e6eb-4de9-bef1-2c1f6f1b0e7a";

function chatProject(input: {
  projectName: string;
  iconWorkingDir: string;
  workspaceKeys: string[];
}): HostProjectListItem {
  return {
    viewKey: JSON.stringify(["host", CHAT_ID]),
    projectKey: null,
    projectName: input.projectName,
    projectKind: "directory",
    iconWorkingDir: input.iconWorkingDir,
    hosts: [
      {
        serverId: "host",
        projectId: CHAT_ID,
        iconWorkingDir: input.iconWorkingDir,
        worktreeSupport: "unsupported",
      },
    ],
    workspaceKeys: input.workspaceKeys,
  };
}

function labels(
  entries: Record<string, string | null>,
): ReadonlyMap<string, SidebarConversationLabel> {
  return new Map(
    Object.entries(entries).map(([key, projectName]) => [
      key,
      { workspaceName: null, projectName },
    ]),
  );
}

describe("J6: resolveProjectPickerLabel", () => {
  it("keeps a project's own display name", () => {
    const named = chatProject({
      projectName: "Fulcra product",
      iconWorkingDir: `/work/${CHAT_ID}`,
      workspaceKeys: ["host:ws1"],
    });
    expect(resolveProjectPickerLabel(named, labels({ "host:ws1": "Some title" }))).toBe(
      "Fulcra product",
    );
  });

  it("shows the conversation title for a project named by a generated id, as the sidebar does", () => {
    const chat = chatProject({
      projectName: CHAT_ID,
      iconWorkingDir: `/tasks/${CHAT_ID}`,
      workspaceKeys: ["host:ws1"],
    });
    expect(
      resolveProjectPickerLabel(chat, labels({ "host:ws1": "Orca phone interface acceptance" })),
    ).toBe("Orca phone interface acceptance");
  });

  it("names a generated-id project with several conversations like the sidebar does", () => {
    const chat = chatProject({
      projectName: CHAT_ID,
      iconWorkingDir: `/tasks/${CHAT_ID}`,
      workspaceKeys: ["host:ws1", "host:ws2"],
    });
    expect(resolveProjectPickerLabel(chat, labels({ "host:ws1": "One", "host:ws2": "Two" }))).toBe(
      "Saved conversations",
    );
  });

  it("falls back to the folder name when there is no title", () => {
    const chat = chatProject({
      projectName: CHAT_ID,
      iconWorkingDir: "/Users/me/notes",
      workspaceKeys: ["host:ws1"],
    });
    expect(resolveProjectPickerLabel(chat, new Map())).toBe("notes");
  });

  it("never shows the project id itself, even when it is not a UUID", () => {
    const routeOnly: HostProjectListItem = {
      ...chatProject({ projectName: "proj-7", iconWorkingDir: "/w/proj-7", workspaceKeys: [] }),
      hosts: [
        {
          serverId: "host",
          projectId: "proj-7",
          iconWorkingDir: "/w/proj-7",
          worktreeSupport: "unknown",
        },
      ],
    };
    expect(resolveProjectPickerLabel(routeOnly, new Map())).toBe("Untitled project");
  });

  it("uses the same name for the options and the trigger", () => {
    const chat = chatProject({
      projectName: CHAT_ID,
      iconWorkingDir: `/tasks/${CHAT_ID}`,
      workspaceKeys: ["host:ws1"],
    });
    const { result } = renderHook(() =>
      useNewWorkspaceProjectPicker({
        selectedServerId: "host",
        projects: [chat],
        routeProject: null,
        routeProjectContextViewKey: null,
        lastActiveProject: chat,
        allowAllProjects: true,
        conversationLabels: labels({ "host:ws1": "Orca phone interface acceptance" }),
      }),
    );
    expect(result.current.projectPickerOptions.map((option) => option.label)).toEqual([
      "Orca phone interface acceptance",
    ]);
    expect(result.current.projectTriggerLabel).toBe("Orca phone interface acceptance");
  });
});

it("keeps an explicit UUID-shaped project title", () => {
  const named = {
    ...chatProject({
      projectName: CHAT_ID,
      iconWorkingDir: `/tasks/${CHAT_ID}`,
      workspaceKeys: ["host:ws1"],
    }),
    projectCustomName: CHAT_ID,
  };
  expect(resolveProjectPickerLabel(named, labels({ "host:ws1": "Fixture research" }))).toBe(
    CHAT_ID,
  );
});
