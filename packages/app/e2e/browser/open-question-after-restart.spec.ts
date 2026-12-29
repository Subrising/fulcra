import { expect, test, type Page } from "../support/fixtures";
import { openAgentRoute, seedMockAgentWorkspace } from "../support/helpers/mock-agent";
import { getServerId } from "../support/helpers/server-id";
import { observeTimelineSubscriptions } from "../support/helpers/timeline-delivery";
import { createWsFrameAssembler } from "../support/helpers/ws-frames";

const browserName = process.env.ROWS_ENGINE ?? "chromium";
if (browserName !== "chromium" && browserName !== "webkit") throw new Error("Invalid ROWS_ENGINE");
test.use({ browserName });

async function hasCache({ serverId, agentIds }: { serverId: string; agentIds: string[] }) {
  interface Row {
    serverId: string;
    kind: string;
    id: string;
    payload: string;
  }
  const rows = await new Promise<Row[]>((resolve, reject) => {
    const open = indexedDB.open("paseo-replica-row-store");
    open.addEventListener("error", () => reject(open.error));
    open.addEventListener("success", () => {
      const db = open.result;
      const tx = db.transaction("rows");
      const read = tx.objectStore("rows").getAll();
      tx.addEventListener("complete", () => resolve(read.result));
      tx.addEventListener("abort", () => reject(tx.error));
      db.close();
    });
  });
  const host = rows.filter((row) => row.serverId === serverId);
  const saved = new Set(host.filter((row) => row.kind === "agent").map((row) => row.id));
  const mark = host.find((row) => row.kind === "checkpoint");
  const cursor = mark && JSON.parse(mark.payload).cursors.agents;
  return Boolean(
    cursor?.generation &&
    Number.isInteger(cursor.afterSeq) &&
    agentIds.every((id) => saved.has(id)),
  );
}

async function waitForCache(page: Page, ids: string[]) {
  await expect
    .poll(() => page.evaluate(hasCache, { serverId: getServerId(), agentIds: ids }), {
      timeout: 30000,
    })
    .toBe(true);
}

// Wait for a real reply so the empty state during startup cannot pass the closed case.
function watchSnapshot(page: Page, agentId: string) {
  let received = false;
  page.on("websocket", (socket) => {
    const assemble = createWsFrameAssembler();
    socket.on("framereceived", ({ payload }) => {
      const text = assemble(payload)?.text;
      if (!text?.includes("fetch_agents_response")) return;
      const envelope = JSON.parse(text);
      const message = envelope.message ?? envelope;
      if (
        message.type === "fetch_agents_response" &&
        message.payload.sync?.mode === "snapshot" &&
        message.payload.entries.some(
          (entry: { agent: { id: string } }) => entry.agent.id === agentId,
        )
      )
        received = true;
    });
  });
  return () => received;
}

async function expectInactiveStatus(page: Page, agentId: string, status: "needs_input" | "done") {
  const tab = page.getByTestId(`workspace-tab-agent_${agentId}`).filter({ visible: true });
  await expect(tab).toHaveAttribute("aria-selected", "false", { timeout: 30000 });
  await expect(tab.locator(`[data-status-bucket="${status}"]`)).toBeVisible({ timeout: 30000 });
}

for (const answered of [false, true]) {
  test(
    answered
      ? "answer while closed clears Needs input on the inactive chat"
      : "reload restores Needs input for an unopened chat",
    async ({ page, context }) => {
      test.setTimeout(180000);
      const target = await seedMockAgentWorkspace({
        repoPrefix: "question-",
        title: "Waiting chat",
        initialPrompt: "Emit a synthetic permission with long options.",
      });
      try {
        const { client, agentId, workspaceId, cwd } = target;
        const other = await client.createAgent({
          provider: "mock",
          cwd,
          workspaceId,
          title: "Current chat",
          modeId: "load-test",
          model: "e2e-fast-stream",
        });
        expect((await client.waitForFinish(agentId, 30000)).status).toBe("permission");
        // Isolate pendingPermissions. Workspace attention clearing skips open questions.
        const seed = client as typeof client & { clearAgentAttention(id: string): Promise<void> };
        await seed.clearAgentAttention(agentId);
        const subscriptions = observeTimelineSubscriptions(page);
        await openAgentRoute(page, { workspaceId, agentId: other.id });
        await subscriptions.waitForSubscribedAgents([other.id], { match: "includes" });
        await expectInactiveStatus(page, agentId, "needs_input");
        await waitForCache(page, [agentId, other.id]);
        const url = page.url();
        if (answered) {
          await page.close();
          const request = (await client.fetchAgent({ agentId }))?.agent.pendingPermissions[0];
          if (!request) throw new Error("Missing permission");
          await client.respondToPermission(agentId, request.id, { behavior: "allow" });
          await client.waitForFinish(agentId, 30000);
          await client.clearWorkspaceAttention(workspaceId);
        }
        const next = answered ? await context.newPage() : page;
        const restored = answered ? observeTimelineSubscriptions(next) : subscriptions;
        restored.reset();
        const received = watchSnapshot(next, agentId);
        if (answered) await next.goto(url);
        else await next.reload();
        await restored.waitForSubscribedAgents([other.id], { match: "includes" });
        await expectInactiveStatus(next, agentId, answered ? "done" : "needs_input");
        await expect.poll(received, { timeout: 30000 }).toBe(true);
      } finally {
        await target.cleanup();
      }
    },
  );
}
