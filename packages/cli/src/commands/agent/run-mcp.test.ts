import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Command } from "commander";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  fetchWorkspaces: vi.fn(),
  createWorkspace: vi.fn(),
  createAgent: vi.fn(),
  close: vi.fn(),
}));
vi.mock("../../utils/client.js", () => ({ connectToDaemon: vi.fn(async () => client) }));

import { addRunOptions, runRunCommand } from "./run.js";

// FU-107: the options must reach the create request, not only parse.
describe("run --mcp-config and --preapprove", () => {
  let dir: string;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PASEO_AGENT_ID", "");
    vi.stubEnv("PASEO_WORKSPACE_ID", "");
    dir = mkdtempSync(join(tmpdir(), "run-mcp-"));
    client.close.mockResolvedValue(undefined);
    client.fetchWorkspaces.mockResolvedValue({ entries: [], pageInfo: { nextCursor: null } });
    client.createWorkspace.mockResolvedValue({
      workspace: { id: "ws", name: "ws", workspaceDirectory: dir },
    });
    client.createAgent.mockImplementation(async (input: { provider: string; cwd: string }) => ({
      id: "agent",
      status: "running",
      title: "t",
      provider: input.provider,
      cwd: input.cwd,
    }));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  async function run(flags: string[]) {
    const command = addRunOptions(new Command());
    command.parse([...flags, "prompt"], { from: "user" });
    return runRunCommand(
      "prompt",
      {
        ...command.opts(),
        provider: "codex",
        cwd: dir,
        background: true,
        wait: false,
        daemonTarget: { kind: "endpoint", host: "example.test:12345" },
      },
      command,
    );
  }

  function mcpFile() {
    const file = join(dir, "mcp.json");
    writeFileSync(file, JSON.stringify({ mcpServers: { song: { command: "node" } } }));
    return file;
  }

  it("sends the servers and the preapprovals in the create request", async () => {
    await run(["--mcp-config", mcpFile(), "--preapprove", "song.analyze"]);
    expect(client.createAgent).toHaveBeenCalledWith(
      expect.objectContaining({
        mcpServers: { song: { command: "node", type: "stdio" } },
        toolPolicy: { preapproved: [{ kind: "mcp", server: "song", tool: "analyze" }] },
      }),
    );
  });

  it("creates nothing when a preapproval names a server that is not in the file", async () => {
    await expect(
      run(["--mcp-config", mcpFile(), "--preapprove", "other.analyze"]),
    ).rejects.toMatchObject({ code: "INVALID_OPTIONS" });
    expect(client.createAgent).not.toHaveBeenCalled();
  });

  it("sends neither field without the options", async () => {
    await run([]);
    const [request] = client.createAgent.mock.calls[0]!;
    expect(request).not.toHaveProperty("mcpServers");
    expect(request).not.toHaveProperty("toolPolicy");
  });
});
