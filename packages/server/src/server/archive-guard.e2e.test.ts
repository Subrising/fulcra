import { mkdir, writeFile } from "node:fs/promises";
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
