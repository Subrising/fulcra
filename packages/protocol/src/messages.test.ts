import { describe, expect, test } from "vitest";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  normalizeNotificationPreferences,
  type NotificationPreferences,
} from "./notification-preferences.js";
import {
  AgentTimelineItemPayloadSchema,
  SendAgentMessageRequestSchema,
  FileExplorerRequestSchema,
  FileExplorerResponseSchema,
  PaseoWorktreeArchiveRequestSchema,
  parseServerInfoStatusPayload,
  SessionInboundMessageSchema,
  SessionOutboundMessageSchema,
  WorkspaceProjectDescriptorPayloadSchema,
  ProviderUsageSchema,
  ProviderUsageListResponseMessageSchema,
  AgentQuotaSnapshotSchema,
  AccountUsageRowSchema,
} from "./messages.js";

test("session quota retains unknown permission and requires a target agent", () => {
  const quota = {
    provider: "codex",
    sessionId: "native-1",
    model: null,
    serviceTier: null,
    accountScope: null,
    observedAt: "2026-09-17T00:00:00Z",
    ordinaryUsageAllowed: null,
    limits: [],
  };
  expect(AgentQuotaSnapshotSchema.parse(quota)).toEqual(quota);
  expect(
    SessionInboundMessageSchema.safeParse({ type: "agent.quota.read.request", requestId: "q" })
      .success,
  ).toBe(false);
  const request = { type: "agent.quota.read.request", requestId: "q", agentId: "agent-1" };
  expect(SessionInboundMessageSchema.parse(request)).toEqual(request);
  const response = {
    type: "agent.quota.read.response",
    payload: { requestId: "q", agentId: "agent-1", quota },
  };
  expect(SessionOutboundMessageSchema.parse(response)).toEqual(response);
});

function workspaceDescriptor(overrides: Record<string, unknown> = {}) {
  return {
    id: "ws-1",
    projectId: "remote:github.com/acme/app",
    projectDisplayName: "acme/app",
    projectRootPath: "/repo/app",
    workspaceDirectory: "/repo/app",
    projectKind: "git",
    workspaceKind: "local_checkout",
    name: "app",
    status: "done",
    activityAt: null,
    diffStat: null,
    scripts: [],
    ...overrides,
  };
}

function fetchWorkspacesResponse(workspace: Record<string, unknown>) {
  return {
    type: "fetch_workspaces_response",
    payload: {
      requestId: "req-1",
      entries: [workspace],
      pageInfo: {
        nextCursor: null,
        prevCursor: null,
        hasMore: false,
      },
    },
  };
}

describe("project icon message security", () => {
  test("rejects URL sources at the daemon boundary", () => {
    const parsed = SessionInboundMessageSchema.safeParse({
      type: "project.icon.set.request",
      projectId: "project-1",
      source: { type: "url", url: "http://127.0.0.1/private" },
      requestId: "request-1",
    });

    expect(parsed.success).toBe(false);
  });
});

describe("project icon revision compatibility", () => {
  const project = {
    projectId: "project-1",
    projectDisplayName: "Project",
    projectRootPath: "/repo/project",
    projectKind: "git" as const,
  };

  test("accepts an old project snapshot without an effective icon revision", () => {
    expect(WorkspaceProjectDescriptorPayloadSchema.parse(project)).toEqual(project);
  });

  test("accepts an effective icon revision on a new project snapshot", () => {
    expect(
      WorkspaceProjectDescriptorPayloadSchema.parse({
        ...project,
        projectIconRevision: "automatic:none:v1",
      }),
    ).toEqual({ ...project, projectIconRevision: "automatic:none:v1" });
  });
});

describe("workspace descriptor message compatibility", () => {
  test("old-shaped fetch_workspaces_response without project still parses", () => {
    const parsed = SessionOutboundMessageSchema.parse(
      fetchWorkspacesResponse(workspaceDescriptor()),
    );

    expect(parsed.type).toBe("fetch_workspaces_response");
    if (parsed.type !== "fetch_workspaces_response") {
      throw new Error("Expected fetch_workspaces_response");
    }
    expect(parsed.payload.entries[0]?.project).toBeUndefined();
  });

  test("new-shaped fetch_workspaces_response with project placement parses", () => {
    const parsed = SessionOutboundMessageSchema.parse(
      fetchWorkspacesResponse(
        workspaceDescriptor({
          project: {
            projectKey: "remote:github.com/acme/app",
            projectName: "acme/app",
            checkout: {
              cwd: "/repo/app",
              isGit: true,
              currentBranch: "main",
              remoteUrl: "https://github.com/acme/app.git",
              worktreeRoot: "/repo/app",
              isPaseoOwnedWorktree: false,
              mainRepoRoot: null,
            },
          },
        }),
      ),
    );

    expect(parsed.type).toBe("fetch_workspaces_response");
    if (parsed.type !== "fetch_workspaces_response") {
      throw new Error("Expected fetch_workspaces_response");
    }
    expect(parsed.payload.entries[0]?.project).toEqual({
      projectKey: "remote:github.com/acme/app",
      projectName: "acme/app",
      checkout: {
        cwd: "/repo/app",
        isGit: true,
        currentBranch: "main",
        remoteUrl: "https://github.com/acme/app.git",
        worktreeRoot: "/repo/app",
        isPaseoOwnedWorktree: false,
        mainRepoRoot: null,
      },
    });
  });

  test("adding project does not narrow existing descriptor fields", () => {
    const parsed = SessionOutboundMessageSchema.parse(
      fetchWorkspacesResponse(
        workspaceDescriptor({
          workspaceDirectory: undefined,
          projectKind: "non_git",
          workspaceKind: "directory",
          gitRuntime: null,
          githubRuntime: null,
          project: {
            projectKey: "/repo/local",
            projectName: "local",
            checkout: {
              cwd: "/repo/local",
              isGit: false,
              currentBranch: null,
              remoteUrl: null,
              worktreeRoot: null,
              isPaseoOwnedWorktree: false,
              mainRepoRoot: null,
            },
          },
        }),
      ),
    );

    expect(parsed.type).toBe("fetch_workspaces_response");
    if (parsed.type !== "fetch_workspaces_response") {
      throw new Error("Expected fetch_workspaces_response");
    }
    expect(parsed.payload.entries[0]).toMatchObject({
      projectKind: "non_git",
      workspaceKind: "directory",
      workspaceDirectory: "/repo/app",
      gitRuntime: null,
      githubRuntime: null,
    });
  });
});

describe("provider usage list message contract", () => {
  test("preserves optional scoped admission while accepting older usage records", () => {
    const old = {
      providerId: "codex",
      displayName: "Codex",
      status: "available",
      planLabel: null,
      windows: [],
    };
    expect(ProviderUsageSchema.parse(old)).toEqual(old);
    const admission = {
      state: "unknown",
      accountScope: null,
      observedAt: "2026-06-19T00:00:00.000Z",
      reason: "Provider permission unavailable",
    };
    expect(ProviderUsageSchema.parse({ ...old, admission })).toEqual({ ...old, admission });
    expect(
      ProviderUsageSchema.safeParse({ ...old, admission: { ...admission, state: "ready" } })
        .success,
    ).toBe(false);
  });

  test("accepts the usage list request as a namespaced correlated RPC", () => {
    const parsed = SessionInboundMessageSchema.parse({
      type: "provider.usage.list.request",
      requestId: "usage-1",
    });

    expect(parsed).toEqual({
      type: "provider.usage.list.request",
      requestId: "usage-1",
    });
  });

  test("update-7c: the request may ask for the account rundown, and an old response without it still parses", () => {
    expect(
      SessionInboundMessageSchema.parse({
        type: "provider.usage.list.request",
        requestId: "usage-acc",
        accounts: true,
        refresh: true,
      }),
    ).toEqual({
      type: "provider.usage.list.request",
      requestId: "usage-acc",
      accounts: true,
      refresh: true,
    });
    const row = {
      accountId: "11111111-1111-4111-8111-111111111111",
      name: "Work",
      provider: "claude",
      status: "ok",
      observedAt: "2026-09-30T00:00:00.000Z",
      source: "session",
      fiveHour: { usedPct: 40, resetsAt: "2026-09-30T03:00:00.000Z" },
      weekly: { usedPct: 60, resetsAt: null },
      inUse: true,
    };
    const withAccounts = SessionOutboundMessageSchema.parse({
      type: "provider.usage.list.response",
      payload: {
        requestId: "usage-acc",
        fetchedAt: "2026-09-30T00:00:00.000Z",
        providers: [],
        accounts: [row],
      },
    });
    if (withAccounts.type !== "provider.usage.list.response") throw new Error("wrong type");
    expect(withAccounts.payload.accounts).toEqual([row]);
    const old = SessionOutboundMessageSchema.parse({
      type: "provider.usage.list.response",
      payload: { requestId: "usage-old", fetchedAt: "2026-09-30T00:00:00.000Z", providers: [] },
    });
    if (old.type !== "provider.usage.list.response") throw new Error("wrong type");
    expect(old.payload.accounts).toBeUndefined();
    // A row has no field that could carry a credential, digest or path.
    expect(Object.keys(row).sort()).toEqual([
      "accountId",
      "fiveHour",
      "inUse",
      "name",
      "observedAt",
      "provider",
      "source",
      "status",
      "weekly",
    ]);
  });

  test("accepts new providers and new usage windows as normalized data", () => {
    const parsed = SessionOutboundMessageSchema.parse({
      type: "provider.usage.list.response",
      payload: {
        requestId: "usage-2",
        fetchedAt: "2026-06-19T00:00:00.000Z",
        providers: [
          {
            providerId: "glm",
            displayName: "GLM coding plan",
            status: "available",
            planLabel: "GLM coding plan",
            fetchedAt: "2026-06-19T00:00:00.000Z",
            windows: [
              {
                id: "biweekly",
                label: "Biweekly",
                usedPct: 23,
                remainingPct: 77,
                resetsAt: "2026-07-03T00:00:00.000Z",
                tone: "ok",
              },
            ],
            balances: [
              {
                id: "credits",
                label: "Credits",
                remaining: 120,
                unit: "credits",
              },
            ],
            details: [{ id: "region", label: "Region", value: "US" }],
            error: null,
          },
        ],
      },
    });

    expect(parsed.type).toBe("provider.usage.list.response");
    if (parsed.type !== "provider.usage.list.response") {
      throw new Error("Expected provider.usage.list.response");
    }
    expect(parsed.payload.providers[0]?.providerId).toBe("glm");
    expect(parsed.payload.providers[0]?.windows[0]?.label).toBe("Biweekly");
  });

  test("keeps protocol numbers strict after API boundary normalization", () => {
    const parsed = SessionOutboundMessageSchema.safeParse({
      type: "provider.usage.list.response",
      payload: {
        requestId: "usage-3",
        fetchedAt: "2026-06-19T00:00:00.000Z",
        providers: [
          {
            providerId: "claude",
            displayName: "Claude",
            status: "available",
            planLabel: "Max 20x",
            windows: [
              {
                id: "session",
                label: "Session",
                usedPct: "7",
              },
            ],
          },
        ],
      },
    });

    expect(parsed.success).toBe(false);
  });
});

describe("diagnostics message contract", () => {
  test("accepts the diagnostics request as a simple namespaced RPC", () => {
    const parsed = SessionInboundMessageSchema.parse({
      type: "diagnostics.request",
      requestId: "diag-1",
    });

    expect(parsed).toEqual({
      type: "diagnostics.request",
      requestId: "diag-1",
    });
  });

  test("accepts a copyable diagnostics response", () => {
    const parsed = SessionOutboundMessageSchema.parse({
      type: "diagnostics.response",
      payload: {
        requestId: "diag-2",
        diagnostic: "Fulcra diagnostics\n  Status: ok",
      },
    });

    expect(parsed.type).toBe("diagnostics.response");
    if (parsed.type !== "diagnostics.response") {
      throw new Error("Expected diagnostics.response");
    }
    expect(parsed.payload.diagnostic).toContain("Status: ok");
  });
});

describe("agent detach RPC", () => {
  test("parses the namespaced detach request", () => {
    const parsed = SessionInboundMessageSchema.parse({
      type: "agent.detach.request",
      agentId: "child-agent",
      requestId: "req-detach",
    });

    expect(parsed).toEqual({
      type: "agent.detach.request",
      agentId: "child-agent",
      requestId: "req-detach",
    });
  });

  test("parses the namespaced detach response", () => {
    const parsed = SessionOutboundMessageSchema.parse({
      type: "agent.detach.response",
      payload: {
        requestId: "req-detach",
        agentId: "child-agent",
        accepted: true,
        error: null,
      },
    });

    expect(parsed.type).toBe("agent.detach.response");
  });

  test("parses the agentDetach server feature gate", () => {
    const parsed = parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "srv-test",
      features: {
        agentDetach: true,
      },
    });

    if (!parsed) {
      throw new Error("Expected server info payload to parse");
    }
    expect(parsed.features?.agentDetach).toBe(true);
  });

  test("parses the workspace-targeted session import feature gate", () => {
    const parsed = parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "srv-test",
      features: {
        importSessionWorkspaceTarget: true,
      },
    });

    if (!parsed) {
      throw new Error("Expected server info payload to parse");
    }
    expect(parsed.features?.importSessionWorkspaceTarget).toBe(true);
  });

  test("parses the session import search feature gate", () => {
    const parsed = parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "srv-test",
      features: {
        importSessionSearch: true,
      },
    });

    if (!parsed) {
      throw new Error("Expected server info payload to parse");
    }
    expect(parsed.features?.importSessionSearch).toBe(true);
  });
});

describe("agent setting action responses", () => {
  test("parses optional provider notices on mode and thinking responses", () => {
    const mode = SessionOutboundMessageSchema.parse({
      type: "set_agent_mode_response",
      payload: {
        requestId: "req-mode",
        agentId: "agent-1",
        accepted: true,
        error: null,
        notice: {
          type: "info",
          message: "This change applies next turn.",
        },
      },
    });
    const thinking = SessionOutboundMessageSchema.parse({
      type: "set_agent_thinking_response",
      payload: {
        requestId: "req-thinking",
        agentId: "agent-1",
        accepted: true,
        error: null,
      },
    });

    expect(mode.type).toBe("set_agent_mode_response");
    if (mode.type !== "set_agent_mode_response") {
      throw new Error("Expected set_agent_mode_response");
    }
    expect(mode.payload.notice).toEqual({
      type: "info",
      message: "This change applies next turn.",
    });
    expect(thinking.type).toBe("set_agent_thinking_response");
    if (thinking.type !== "set_agent_thinking_response") {
      throw new Error("Expected set_agent_thinking_response");
    }
    expect(thinking.payload.notice).toBeUndefined();
  });
});

describe("file explorer request compatibility", () => {
  test("acceptBinary is optional for old clients and accepted for new clients", () => {
    expect(
      FileExplorerRequestSchema.parse({
        type: "file_explorer_request",
        cwd: "/repo/app",
        path: "image.png",
        mode: "file",
        requestId: "req-old",
      }),
    ).toEqual({
      type: "file_explorer_request",
      cwd: "/repo/app",
      path: "image.png",
      mode: "file",
      requestId: "req-old",
    });

    expect(
      FileExplorerRequestSchema.parse({
        type: "file_explorer_request",
        cwd: "/repo/app",
        path: "image.png",
        mode: "file",
        requestId: "req-new",
        acceptBinary: true,
        ifRevision: "1:2:3:4",
      }),
    ).toMatchObject({
      type: "file_explorer_request",
      requestId: "req-new",
      acceptBinary: true,
      ifRevision: "1:2:3:4",
    });
  });

  test("file_explorer_response conditional metadata is optional for old daemons and accepted for new daemons", () => {
    const legacy = FileExplorerResponseSchema.parse({
      type: "file_explorer_response",
      payload: {
        cwd: "/repo/app",
        path: "image.png",
        mode: "file",
        directory: null,
        file: null,
        error: null,
        requestId: "req-legacy",
      },
    });
    expect(legacy.payload.notModified).toBeUndefined();

    const conditional = FileExplorerResponseSchema.parse({
      type: "file_explorer_response",
      payload: {
        cwd: "/repo/app",
        path: "image.png",
        mode: "file",
        directory: null,
        file: null,
        error: null,
        requestId: "req-cond",
        notModified: true,
        revision: "1:2:3:4",
        modifiedAt: "2026-12-10T00:00:00.000Z",
        size: 123,
        mimeType: "image/png",
        kind: "image",
      },
    });
    expect(conditional.payload).toMatchObject({
      notModified: true,
      revision: "1:2:3:4",
      size: 123,
      mimeType: "image/png",
      kind: "image",
    });
  });
});

describe("paseo worktree archive request compatibility", () => {
  test("omitted scope defaults to workspace", () => {
    const parsed = PaseoWorktreeArchiveRequestSchema.parse({
      type: "paseo_worktree_archive_request",
      worktreePath: "/repo/app",
      requestId: "req-old-scope",
    });
    expect(parsed.scope).toBe("workspace");
  });

  test("scope worktree parses", () => {
    const parsed = PaseoWorktreeArchiveRequestSchema.parse({
      type: "paseo_worktree_archive_request",
      worktreePath: "/repo/app",
      scope: "worktree",
      requestId: "req-worktree-scope",
    });
    expect(parsed.scope).toBe("worktree");
  });

  test("unknown extra field is still accepted", () => {
    const parsed = PaseoWorktreeArchiveRequestSchema.parse({
      type: "paseo_worktree_archive_request",
      worktreePath: "/repo/app",
      requestId: "req-extra",
      extraField: "ignored",
    });
    expect(parsed).not.toHaveProperty("extraField");
    expect(parsed.scope).toBe("workspace");
  });
});

describe("daemon update messages", () => {
  test("daemon update progress is a scoped outbound message", () => {
    const parsed = SessionOutboundMessageSchema.parse({
      type: "daemon.update.progress",
      payload: {
        requestId: "update-1",
        phase: "installing",
      },
    });

    expect(parsed).toEqual({
      type: "daemon.update.progress",
      payload: {
        requestId: "update-1",
        phase: "installing",
      },
    });
  });
});

describe("viewed timeline subscription messages", () => {
  test("carries a cursor per chat and a freshness answer per chat", () => {
    const cursors = { "agent-a": { epoch: "epoch-1", seq: 42 } };
    const timelines = { "agent-a": "current", "agent-b": "behind" };

    expect(
      SessionInboundMessageSchema.parse({
        type: "agent.timeline.set_subscription.request",
        agentIds: ["agent-a"],
        requestId: "timeline-subscription-2",
        cursors,
      }),
    ).toMatchObject({ cursors });
    expect(
      SessionOutboundMessageSchema.parse({
        type: "agent.timeline.set_subscription.response",
        payload: { agentIds: ["agent-a"], requestId: "timeline-subscription-2", timelines },
      }),
    ).toMatchObject({ payload: { timelines } });
  });

  test("parses a complete viewed-agent set and its acknowledgement", () => {
    const request = SessionInboundMessageSchema.parse({
      type: "agent.timeline.set_subscription.request",
      agentIds: ["agent-a", "agent-b"],
      requestId: "timeline-subscription-1",
    });
    const response = SessionOutboundMessageSchema.parse({
      type: "agent.timeline.set_subscription.response",
      payload: {
        agentIds: ["agent-a", "agent-b"],
        requestId: "timeline-subscription-1",
      },
    });

    expect({ request, response }).toEqual({
      request: {
        type: "agent.timeline.set_subscription.request",
        agentIds: ["agent-a", "agent-b"],
        requestId: "timeline-subscription-1",
      },
      response: {
        type: "agent.timeline.set_subscription.response",
        payload: {
          agentIds: ["agent-a", "agent-b"],
          requestId: "timeline-subscription-1",
        },
      },
    });
  });
});

test("trusted host fields survive wire parsing and remain optional", () => {
  const requests = [
    {
      type: "send_agent_message_request",
      requestId: "r",
      agentId: "agent",
      text: "hello",
      messageId: "message",
    },
    { type: "cancel_agent_request", requestId: "r", agentId: "agent" },
    {
      type: "create_agent_request",
      requestId: "r",
      agentId: "11111111-2222-4333-8444-555555555555",
      config: { provider: "codex", cwd: "/fixture" },
      initialPrompt: "Fixture",
      clientMessageId: "first",
    },
    {
      type: "agent.create.request",
      requestId: "r",
      agentId: "11111111-2222-4333-8444-555555555555",
      config: { provider: "codex", cwd: "/fixture" },
      initialPrompt: "Fixture",
      clientMessageId: "first",
    },
    {
      type: "agent_permission_response",
      agentId: "agent",
      requestId: "permission",
      response: { behavior: "allow" },
    },
    { type: "set_agent_mode_request", requestId: "r", agentId: "agent", modeId: "default" },

    { type: "archive_agent_request", requestId: "r", agentId: "agent" },
    { type: "close_items_request", requestId: "r", agentIds: ["agent"], terminalIds: [] },
  ];
  for (const request of requests) {
    expect(SessionInboundMessageSchema.safeParse(request).success).toBe(true);
    expect(
      SessionInboundMessageSchema.parse({ ...request, inputProvenance: "opaque-fixture-token" }),
    ).toMatchObject({ inputProvenance: "opaque-fixture-token" });
  }
  const response = {
    type: "plugin.catalog.get.response",
    payload: {
      requestId: "r",
      plugins: [],
      trustedPlugins: [{ id: "fixture", hooks: ["input", "permission", "deny", "mcp", "codex"] }],
    },
  };
  expect(SessionOutboundMessageSchema.parse(response)).toEqual(response);
  expect(
    SessionOutboundMessageSchema.safeParse({
      ...response,
      payload: { requestId: "r", plugins: [] },
    }).success,
  ).toBe(true);
});

describe("account usage session count compatibility", () => {
  const row = {
    accountId: null,
    name: "Work",
    provider: "claude",
    status: "unavailable",
    observedAt: null,
    source: null,
    fiveHour: null,
    weekly: null,
    inUse: false,
  };
  test("legacy rows omit counts without inventing zero", () => {
    expect(AccountUsageRowSchema.parse(row)).toEqual(row);
    expect(AccountUsageRowSchema.parse({ ...row, sessionCount: 0 }).sessionCount).toBe(0);
    expect(AccountUsageRowSchema.parse({ ...row, sessionCount: 2 }).sessionCount).toBe(2);
  });
  test("counts reject negative, fractional and non-finite values", () => {
    for (const sessionCount of [-1, 0.5, Infinity, NaN])
      expect(AccountUsageRowSchema.safeParse({ ...row, sessionCount }).success).toBe(false);
  });
});

test("usage-limit resume support is an explicit optional host feature", () => {
  const oldHost = parseServerInfoStatusPayload({
    status: "server_info",
    serverId: "old-host",
    features: {},
  });
  expect(oldHost?.features?.autoResumeOnLimit).toBeUndefined();
  const newHost = parseServerInfoStatusPayload({
    status: "server_info",
    serverId: "new-host",
    features: { autoResumeOnLimit: true },
  });
  expect(newHost?.features?.autoResumeOnLimit).toBe(true);
  expect(
    parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "host",
      features: { autoResumeOnLimit: false },
    })?.features?.autoResumeOnLimit,
  ).toBe(false);
});

test("notification policy is one explicit optional host/session feature", () => {
  for (const features of [{}, { notificationPolicy: false }, { notificationPolicy: true }]) {
    const host = parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "fixture",
      features,
    });
    expect(host?.features?.notificationPolicy).toBe(
      "notificationPolicy" in features ? features.notificationPolicy : undefined,
    );
  }
});

test("observation usage RPC remains additive and explicitly gated", () => {
  const old = { type: "provider.usage.list.request", requestId: "r" };
  expect(SessionInboundMessageSchema.parse(old)).toEqual(old);
  expect(SessionInboundMessageSchema.parse({ ...old, observationOnly: true })).toMatchObject({
    observationOnly: true,
  });
  for (const features of [
    {},
    { pooledAccountUsageObservation: false },
    { pooledAccountUsageObservation: true },
  ])
    expect(
      parseServerInfoStatusPayload({ status: "server_info", serverId: "s", features })?.features
        ?.pooledAccountUsageObservation,
    ).toBe(
      "pooledAccountUsageObservation" in features
        ? features.pooledAccountUsageObservation
        : undefined,
    );
  expect(
    ProviderUsageListResponseMessageSchema.parse({
      type: "provider.usage.list.response",
      payload: {
        requestId: "r",
        fetchedAt: "2026-01-01T00:00:00Z",
        providers: [],
        observationOnly: true,
        sessionAccount: null,
      },
    }).payload.sessionAccount,
  ).toBeNull();
});

test("FU-370: archive transfer fields remain optional on legacy messages", () => {
  const request = { type: "archive_agent_request", requestId: "r", agentId: "worker" };
  expect(SessionInboundMessageSchema.parse(request)).toEqual(request);
  expect(SessionInboundMessageSchema.parse({ ...request, transferLedgerOwnership: true })).toEqual({
    ...request,
    transferLedgerOwnership: true,
  });
  const response = {
    type: "agent_archived",
    payload: { agentId: "worker", requestId: "r", archivedAt: "2026-10-19T00:00:00Z" },
  };
  expect(SessionOutboundMessageSchema.parse(response)).toEqual(response);
  expect(
    SessionOutboundMessageSchema.parse({
      ...response,
      payload: { ...response.payload, transferredLedgerItems: ["fixture/FX-1"] },
    }),
  ).toEqual({
    ...response,
    payload: { ...response.payload, transferredLedgerItems: ["fixture/FX-1"] },
  });
});

test("remote request time remains optional for legacy local messages", () => {
  const legacy = {
    type: "send_agent_message_request",
    requestId: "time",
    agentId: "local",
    text: "Task",
    messageId: "retained",
  };
  expect(SessionInboundMessageSchema.safeParse(legacy).success).toBe(true);
  expect(SessionInboundMessageSchema.parse({ ...legacy, issuedAt: 1792065600000 })).toMatchObject({
    issuedAt: 1792065600000,
  });
  expect(SessionInboundMessageSchema.safeParse({ ...legacy, issuedAt: -1 }).success).toBe(false);
});

test("agent messages are an optional semantic payload on existing tool rows", () => {
  const legacy = {
    type: "tool_call",
    callId: "delivery",
    name: "agent_message",
    status: "completed",
    error: null,
    detail: { type: "plain_text", text: "Done" },
  };
  const agentMessage = {
    event: "finished",
    sender: { id: "server::worker", title: "Reviewer" },
    text: "Done",
  };
  expect(AgentTimelineItemPayloadSchema.parse(legacy)).toEqual(legacy);
  expect(AgentTimelineItemPayloadSchema.parse({ ...legacy, agentMessage })).toEqual({
    ...legacy,
    agentMessage,
  });
  expect(
    AgentTimelineItemPayloadSchema.safeParse({
      ...legacy,
      agentMessage: { ...agentMessage, sender: { id: 42 } },
    }).success,
  ).toBe(false);
});

test.each(["all", "base", "uncommitted"] as const)(
  "preserves %s review attachments while ignoring unknown attachments",
  (mode) => {
    const attachment = {
      type: "review",
      mimeType: "application/paseo-review",
      cwd: "/repo",
      mode,
      baseRef: "main",
      comments: [],
    };
    const parsed = SendAgentMessageRequestSchema.parse({
      type: "send_agent_message_request",
      requestId: "review",
      agentId: "agent",
      text: "Review",
      attachments: [{ type: "future_attachment" }, attachment],
    });
    expect(parsed.attachments).toEqual([attachment]);
  },
);

<<<<<<< HEAD
describe("server_info directRoutes (FU-746 M1)", () => {
  test("parses a list longer than 8 so an old cap can never hide a host", () => {
    const directRoutes = Array.from({ length: 12 }, (_, i) => ({
      kind: "lan" as const,
      endpoint: `10.0.0.${i + 1}:6767`,
    }));
    const parsed = parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "srv_x",
      directRoutes,
    });
    expect(parsed?.directRoutes).toHaveLength(12);
  });
  test("parses a host that omits the field", () => {
    expect(
      parseServerInfoStatusPayload({ status: "server_info", serverId: "srv_x" }),
    ).not.toBeNull();
=======
describe("terminal collection protocol compatibility", () => {
  test("accepts released directory observations and their snapshots", () => {
    expect(
      SessionInboundMessageSchema.parse({
        type: "subscribe_terminals_request",
        cwd: "/repo",
        requestId: "old",
      }),
    ).toMatchObject({ cwd: "/repo" });
    expect(
      SessionOutboundMessageSchema.parse({
        type: "terminals_changed",
        payload: { cwd: "/repo", terminals: [{ id: "terminal", name: "Shell" }] },
      }),
    ).toMatchObject({ payload: { cwd: "/repo" } });
  });
  test("accepts capability-gated host observations and additive metadata", () => {
    expect(
      SessionInboundMessageSchema.parse({ type: "subscribe_terminals_request", requestId: "host" }),
    ).toMatchObject({ requestId: "host" });
    expect(
      SessionOutboundMessageSchema.parse({
        type: "terminals_changed",
        payload: {
          terminals: [
            {
              id: "terminal",
              name: "Shell",
              cwd: "/repo",
              workspaceId: "workspace",
              createdAt: null,
              isScript: true,
            },
          ],
        },
      }),
    ).toMatchObject({ payload: { terminals: [{ isScript: true, createdAt: null }] } });
  });
});

describe("push notification preferences protocol compatibility", () => {
  test("accepts register_push_token with or without notification preferences", () => {
    expect(
      SessionInboundMessageSchema.parse({
        type: "register_push_token",
        token: "ExponentPushToken[legacy]",
      }),
    ).toEqual({
      type: "register_push_token",
      token: "ExponentPushToken[legacy]",
    });

    const preferences: NotificationPreferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      events: {
        ...DEFAULT_NOTIFICATION_PREFERENCES.events,
        agentFinished: true,
      },
      plugins: {
        enabled: true,
        muted: ["review-bot"],
      },
    };

    expect(
      SessionInboundMessageSchema.parse({
        type: "register_push_token",
        token: "ExponentPushToken[modern]",
        preferences,
      }),
    ).toEqual({
      type: "register_push_token",
      token: "ExponentPushToken[modern]",
      preferences,
    });

    const partialParsed = SessionInboundMessageSchema.parse({
      type: "register_push_token",
      token: "ExponentPushToken[partial]",
      preferences: {
        events: { agentFinished: true },
        plugins: { muted: ["zeta-plugin", "alpha-plugin"] },
      },
    });
    expect(partialParsed).toEqual({
      type: "register_push_token",
      token: "ExponentPushToken[partial]",
      preferences: {
        events: { agentFinished: true },
        plugins: { muted: ["zeta-plugin", "alpha-plugin"] },
      },
    });
    if (partialParsed.type !== "register_push_token") {
      throw new Error("Expected register_push_token message");
    }
    expect(normalizeNotificationPreferences(partialParsed.preferences)).toEqual({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      events: {
        ...DEFAULT_NOTIFICATION_PREFERENCES.events,
        agentFinished: true,
      },
      plugins: {
        enabled: true,
        muted: ["alpha-plugin", "zeta-plugin"],
      },
    });
  });

  test("parses pushNotificationPreferences and pushNotificationHidePreviews feature flags on server_info", () => {
    const parsed = parseServerInfoStatusPayload({
      status: "server_info",
      serverId: "srv-1",
      features: {
        pushNotificationPreferences: true,
        pushNotificationHidePreviews: true,
      },
    });
    expect(parsed.features?.pushNotificationPreferences).toBe(true);
    expect(parsed.features?.pushNotificationHidePreviews).toBe(true);
>>>>>>> refs/remotes/upstream/tags/v0.22.4
  });
});
