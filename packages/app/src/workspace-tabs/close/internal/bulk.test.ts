import { describe, expect, it, vi } from "vitest";
import {
  buildBulkCloseConfirmationMessage,
  classifyBulkClosableTabs,
  closeBulkWorkspaceTabs,
} from "@/workspace-tabs/close/internal/bulk";
import type { WorkspaceTabDescriptor } from "@/screens/workspace/workspace-tabs-types";

function makeAgentTab(id: string): WorkspaceTabDescriptor {
  return {
    key: `agent_${id}`,
    tabId: `agent_${id}`,
    kind: "agent",
    target: { kind: "agent", agentId: id },
  };
}

function makeTerminalTab(id: string): WorkspaceTabDescriptor {
  return {
    key: `terminal_${id}`,
    tabId: `terminal_${id}`,
    kind: "terminal",
    target: { kind: "terminal", terminalId: id },
  };
}

function makeFileTab(path: string): WorkspaceTabDescriptor {
  return {
    key: `file_${path}`,
    tabId: `file_${path}`,
    kind: "file",
    target: { kind: "file", path },
  };
}

describe("workspace bulk close helpers", () => {
  it("classifies agent, terminal, and passive tabs for shared bulk close handling", () => {
    const groups = classifyBulkClosableTabs([
      makeAgentTab("a1"),
      makeTerminalTab("t1"),
      makeFileTab("/repo/README.md"),
    ]);

    expect(groups).toEqual({
      archiveAgentTabs: [{ tabId: "agent_a1", agentId: "a1" }],
      layoutOnlyAgentTabs: [],
      terminalTabs: [{ tabId: "terminal_t1", terminalId: "t1" }],
      otherTabs: [
        {
          tabId: "file_/repo/README.md",
          target: { kind: "file", path: "/repo/README.md" },
        },
      ],
    });
  });

  it("separates subagent tabs from agents that archive on close", () => {
    const groups = classifyBulkClosableTabs(
      [makeAgentTab("root"), makeAgentTab("child")],
      (agentId) => (agentId === "child" ? "layout-only" : "archive"),
    );

    expect(groups).toMatchObject({
      archiveAgentTabs: [{ tabId: "agent_root", agentId: "root" }],
      layoutOnlyAgentTabs: [{ tabId: "agent_child", agentId: "child" }],
    });
    expect(buildBulkCloseConfirmationMessage(groups)).toBe(
      "This will archive 1 agent(s) and close 1 tab(s).",
    );
  });

  it("describes mixed destructive bulk close operations in the confirmation copy", () => {
    const message = buildBulkCloseConfirmationMessage(
      classifyBulkClosableTabs([
        makeAgentTab("a1"),
        makeAgentTab("a2"),
        makeTerminalTab("t1"),
        makeFileTab("/repo/README.md"),
      ]),
    );

    expect(message).toBe(
      "This will archive 2 agent(s), close 1 terminal(s), and close 1 tab(s). Any running process in a closed terminal will be stopped immediately.",
    );
  });

  it("keeps terminal-only confirmations explicit about stopping running processes", () => {
    const message = buildBulkCloseConfirmationMessage(
      classifyBulkClosableTabs([makeTerminalTab("t1")]),
    );

    expect(message).toBe(
      "This will close 1 terminal(s). Any running process in a closed terminal will be stopped immediately.",
    );
  });

<<<<<<< HEAD:packages/app/src/screens/workspace/workspace-bulk-close.test.ts
  it("closes only archived agents and confirmed terminal closures", async () => {
=======
  it("closes all tabs in one atomic batch and delegates destructive items to archiveAgentBatch", () => {
>>>>>>> refs/remotes/upstream/tags/v0.22.2:packages/app/src/workspace-tabs/close/internal/bulk.test.ts
    const groups = classifyBulkClosableTabs([
      makeAgentTab("a1"),
      makeTerminalTab("t1"),
      makeTerminalTab("t2"),
      makeFileTab("/repo/README.md"),
    ]);
    const layoutCloses: Array<{ tabId: string; target: WorkspaceTabDescriptor["target"] }> = [];
    const closeLayoutTabs = vi.fn((targets) => {
      layoutCloses.push(...targets);
    });
    const archiveAgentBatch = vi.fn();

    const closeItems = vi.fn(async () => ({ agents: [], terminals: [], requestId: "req-1" }));

    closeBulkWorkspaceTabs({
      groups,
      archiveAgent: async () => {},
      client: { closeItems },
      closeLayoutTabs,
      archiveAgentBatch,
      logLabel: "all tabs",
    });

<<<<<<< HEAD:packages/app/src/screens/workspace/workspace-bulk-close.test.ts
    expect(closeItems).toHaveBeenCalledTimes(1);
    expect(closeItems).toHaveBeenCalledWith({
      agentIds: [],
      terminalIds: ["t1", "t2"],
    });
    expect(closedTabIds).toEqual(["agent_a1", "terminal_t1", "file_/repo/README.md"]);
    expect(cleanupCalls).toEqual([
=======
    expect(closeLayoutTabs).toHaveBeenCalledTimes(1);
    expect(archiveAgentBatch).toHaveBeenCalledTimes(1);
    expect(archiveAgentBatch).toHaveBeenCalledWith(["a1"]);
    expect(closeItems).toHaveBeenCalledWith({ agentIds: [], terminalIds: ["t1", "t2"] });
    expect(layoutCloses).toEqual([
>>>>>>> refs/remotes/upstream/tags/v0.22.2:packages/app/src/workspace-tabs/close/internal/bulk.test.ts
      { tabId: "agent_a1", target: { kind: "agent", agentId: "a1" } },
      { tabId: "terminal_t1", target: { kind: "terminal", terminalId: "t1" } },
      { tabId: "file_/repo/README.md", target: { kind: "file", path: "/repo/README.md" } },
    ]);
  });

<<<<<<< HEAD:packages/app/src/screens/workspace/workspace-bulk-close.test.ts
  it("keeps refused agent and terminal tabs open", async () => {
=======
  it("closes terminal-only batches via closeItems and warns on RPC failure", async () => {
>>>>>>> refs/remotes/upstream/tags/v0.22.2:packages/app/src/workspace-tabs/close/internal/bulk.test.ts
    const groups = classifyBulkClosableTabs([
      makeTerminalTab("t1"),
      makeFileTab("/repo/README.md"),
    ]);
    const closeLayoutTabs = vi.fn();
    const warn = vi.fn();

    closeBulkWorkspaceTabs({
      groups,
      archiveAgent: async () => {
        throw new Error("Archive refused");
      },
      client: {
        closeItems: async () => {
          throw new Error("rpc failed");
        },
      },
      closeLayoutTabs,
      archiveAgentBatch: vi.fn(),
      warn,
      logLabel: "others",
    });

    await Promise.resolve();
    await Promise.resolve();

<<<<<<< HEAD:packages/app/src/screens/workspace/workspace-bulk-close.test.ts
    expect(warn).toHaveBeenCalledTimes(2);
    expect(closedTabIds).toEqual(["file_/repo/README.md"]);
    expect(cleanupCalls).toEqual([
      { tabId: "file_/repo/README.md", target: { kind: "file", path: "/repo/README.md" } },
    ]);
=======
    expect(closeLayoutTabs).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
>>>>>>> refs/remotes/upstream/tags/v0.22.2:packages/app/src/workspace-tabs/close/internal/bulk.test.ts
  });

  it("closes layout-only subagent tabs atomically without blocking on updateAgent or sending them to closeItems", () => {
    const groups = classifyBulkClosableTabs(
      [makeAgentTab("root"), makeAgentTab("child")],
      (agentId) => (agentId === "child" ? "layout-only" : "archive"),
    );
    const archiveAgentBatch = vi.fn();
    const closedTargets: Array<{ tabId: string; target: WorkspaceTabDescriptor["target"] }> = [];

    closeBulkWorkspaceTabs({
      groups,
<<<<<<< HEAD:packages/app/src/screens/workspace/workspace-bulk-close.test.ts
      archiveAgent: async () => {},
      client: { closeItems },
      closeTab: async (_tabId, action) => action(),
      closeLayoutOnlyAgent: async (agentId) => {
        preparedSubagents.push(agentId);
      },
      closeWorkspaceTabWithCleanup: ({ tabId }) => {
        cleanedTabs.push(tabId);
=======
      client: null,
      closeLayoutTabs: (targets) => {
        closedTargets.push(...targets);
>>>>>>> refs/remotes/upstream/tags/v0.22.2:packages/app/src/workspace-tabs/close/internal/bulk.test.ts
      },
      archiveAgentBatch,
      logLabel: "others",
    });

<<<<<<< HEAD:packages/app/src/screens/workspace/workspace-bulk-close.test.ts
    expect(closeItems).not.toHaveBeenCalled();
    expect(preparedSubagents).toEqual(["child"]);
    expect(cleanedTabs).toEqual(["agent_child", "agent_root"]);
=======
    expect(archiveAgentBatch).toHaveBeenCalledWith(["root"]);
    expect(closedTargets).toEqual([
      { tabId: "agent_child", target: { kind: "agent", agentId: "child" } },
      { tabId: "agent_root", target: { kind: "agent", agentId: "root" } },
    ]);
>>>>>>> refs/remotes/upstream/tags/v0.22.2:packages/app/src/workspace-tabs/close/internal/bulk.test.ts
  });
});
