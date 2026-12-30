import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createTempDir, removeTempDir } from "../test-utils/temp-dir.js";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, test, vi } from "vitest";
import { createDaemonTestContext, DaemonClient } from "./test-utils/index.js";
import { ownerRequest } from "./test-utils/owner-request.js";
import { runPaseoCli } from "./test-utils/cli.js";

test.each(["app", "CLI", "MCP", "workspace"])(
  "archive guard through %s",
  async (way) => {
    const root = await createTempDir("guard-e2e-");
    const ledger = join(root, "ledgers");
    await mkdir(join(ledger, "demo"), { recursive: true });
    vi.stubEnv("FULCRA_LEDGER_DIR", ledger);
    const ctx = await createDaemonTestContext({ pluginsEnabled: false });
    const { daemon } = ctx;
    const app = new DaemonClient({
      url: `ws://127.0.0.1:${daemon.port}/ws`,
      clientType: "browser",
    });
    const mcp = new Client({ name: "archive-test", version: "1.0.0" });
    try {
      await app.connect();
      if (way === "MCP")
        await mcp.connect(
          new StreamableHTTPClientTransport(
            new URL(`http://127.0.0.1:${daemon.port}/_internal/mcp/agents`),
            { requestInit: ownerRequest(daemon.ownerEndpoint!) },
          ),
        );
      async function seed(title: string, labels: Record<string, string>) {
        const cwd = join(root, title);
        await mkdir(cwd);
        const result = await app.createWorkspace({ source: { kind: "directory", path: cwd } });
        if (!result.workspace) throw new Error(result.error ?? "Workspace unavailable");
        const workspaceId = result.workspace.id;
        const { id } = await app.createAgent({
          provider: "codex",
          modeId: "full-access",
          cwd,
          title,
          workspaceId,
          labels,
        });
        return { id, workspaceId, cwd };
      }
      const lead = await seed("Lead", { "fulcra.role": "lead" });
      const owner = await seed("Owner", { "fulcra.role": "owner" });
      const worker = await seed("Worker", { "fulcra.reports-to": lead.id });
      const done = await seed("Finished", { "fulcra.role": "implementation" });
      await daemon.daemon.agentManager.runAgent(done.id, "Reply done");
      await writeFile(
        join(ledger, "demo", "OPEN-ITEMS.md"),
        `| FU-1 | Test | BUILD | ${worker.id.slice(0, 8)} | OPEN | - | - |\n`,
      );
      async function archive({ id, workspaceId, cwd }: typeof lead) {
        if (way === "app") return app.archiveAgent(id);
        if (way === "CLI") {
          const cli = await runPaseoCli({ daemon, cwd, args: ["archive", id] });
          if (cli.exitCode !== 0) throw new Error(cli.stderr + cli.stdout);
        } else if (way === "MCP") {
          const result = await mcp.callTool({ name: "archive_agent", arguments: { agentId: id } });
          if (result.isError) throw new Error(JSON.stringify(result.content));
        } else {
          const result = await app.archiveWorkspace(workspaceId, undefined, { force: true });
          if (result.error) throw new Error(result.error);
        }
      }
      for (const [chat, reason] of [
        [lead, /live workers/],
        [owner, /lead or owner/],
        [worker, /FU-1/],
      ] as const) {
        await expect(archive(chat)).rejects.toThrow(reason);
        expect((await app.fetchAgent({ agentId: chat.id }))?.agent.archivedAt).toBeFalsy();
      }
      await archive(done);
      expect((await app.fetchAgent({ agentId: done.id }))?.agent.archivedAt).toBeTruthy();
      if (way === "app") {
        await expect(ctx.client.archiveAgent(owner.id, { confirmed: true })).rejects.toThrow(
          "lead or owner",
        );
        await expect(app.archiveAgent(worker.id, { confirmed: true })).rejects.toThrow("FU-1");
        await app.archiveAgent(owner.id, { confirmed: true });
        await expect(app.unarchiveAgent(owner.id)).rejects.toThrow("Restore refused");
        await app.unarchiveAgent(owner.id, { confirmed: true });
      }
    } finally {
      await mcp.close();
      await app.close();
      await ctx.cleanup();
      vi.unstubAllEnvs();
      await removeTempDir(root);
    }
  },
  120000,
);

test("archive transfer rejects a supplied lead ID and accepts that lead's MCP token", async () => {
  const root = await createTempDir("archive-proof-");
  const project = join(root, "demo");
  await mkdir(project);
  vi.stubEnv("FULCRA_LEDGER_DIR", root);
  const ctx = await createDaemonTestContext({ pluginsEnabled: false, mcpEnabled: true });
  const { daemon, client } = ctx;
  const leadMcp = new Client({ name: "archive-lead", version: "1.0.0" });
  const ownerMcp = new Client({ name: "archive-owner", version: "1.0.0" });
  try {
    const manager = daemon.daemon.agentManager;
    const create = (labels: Record<string, string>) =>
      manager.createAgent({ provider: "claude", cwd: root }, undefined, {
        labels,
        workspaceId: undefined,
      });
    const lead = await create({ "fulcra.role": "lead" });
    const worker = await create({ "fulcra.reports-to": lead.id });
    const file = join(project, "OPEN-ITEMS.md");
    const original = `| FU-2 | test | BUILD | ${worker.id} | OPEN | - | - |\n`;
    await writeFile(file, original);
    const reason = "Archive transfer requires this worker's current lead.";
    await expect(
      client.archiveAgent(worker.id, { actorAgentId: lead.id, transferLedgerOwnership: true }),
    ).rejects.toThrow(reason);
    const url = `http://127.0.0.1:${daemon.port}/_internal/mcp/agents`;
    const request = {
      name: "archive_agent",
      arguments: { agentId: worker.id, transferLedgerOwnership: true },
    };
    await ownerMcp.connect(
      new StreamableHTTPClientTransport(new URL(url + "?callerAgentId=" + lead.id), {
        requestInit: ownerRequest(daemon.ownerEndpoint!),
      }),
    );
    const rejected = await ownerMcp.callTool(request);
    expect(rejected.isError).toBe(true);
    expect(JSON.stringify(rejected.content)).toContain(reason);
    expect(await readFile(file, "utf8")).toBe(original);
    expect((await daemon.daemon.agentStorage.get(worker.id))?.archivedAt).toBeFalsy();
    const token = manager.getAgentMcpToken(lead.id);
    if (!token) throw new Error("Missing lead MCP token");
    await leadMcp.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        requestInit: { headers: { Authorization: `Bearer ${token}` } },
      }),
    );
    const result = await leadMcp.callTool(request);
    if (process.platform === "win32") {
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result.content)).toContain(
        "Ledger hand-over is not available on Windows.",
      );
      expect(JSON.stringify(result.content)).not.toMatch(/Traceback|fcntl/);
      expect(await readFile(file, "utf8")).toBe(original);
      expect((await daemon.daemon.agentStorage.get(worker.id))?.archivedAt).toBeFalsy();
      return;
    }
    expect(result.isError).not.toBe(true);
    expect(await readFile(file, "utf8")).toContain(lead.id.slice(0, 8));
    expect((await daemon.daemon.agentStorage.get(worker.id))?.archivedAt).toBeTruthy();
  } finally {
    await Promise.allSettled([leadMcp.close(), ownerMcp.close()]);
    await ctx.cleanup();
    vi.unstubAllEnvs();
    await removeTempDir(root);
  }
}, 120000);
