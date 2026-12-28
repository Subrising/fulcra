import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "../support/fixtures";
import { openAgentRoute } from "../support/helpers/mock-agent";
import { connectSeedClient } from "../support/helpers/seed-client";
import { createTempGitRepo } from "../support/helpers/workspace";
import {
  openWorkspaceWithAgents,
  fetchAgentArchivedAt,
  expectWorkspaceTabVisible,
} from "../support/helpers/archive-tab";

const engine = process.env.ROWS_ENGINE ?? "chromium";
if (engine !== "chromium" && engine !== "webkit" && engine !== "firefox")
  throw new Error("Invalid ROWS_ENGINE");
test.use({ browserName: engine });
for (const viewport of [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
]) {
  test.describe("Archive guard " + viewport.width, () => {
    test.use({ viewport });
    test("protected sessions stay in the list", async ({ page }) => {
      test.setTimeout(180000);
      const root = process.env.FULCRA_LEDGER_DIR;
      if (!root)
        throw new Error(
          "Set FULCRA_LEDGER_DIR to an isolated temporary directory before Playwright starts",
        );
      const project = join(root, "demo-" + randomUUID());
      await mkdir(project, { recursive: true });
      const repo = await createTempGitRepo("archive-guard-");
      const client = await connectSeedClient();
      try {
        const result = await client.createWorkspace({
          source: { kind: "directory", path: repo.path },
        });
        if (!result.workspace) throw new Error(result.error ?? "No workspace");
        const workspaceId = result.workspace.id;
        async function seed(title: string, labels: Record<string, string>) {
          const { id } = await client.createAgent({
            provider: "mock",
            model: "e2e-fast-stream",
            modeId: "load-test",
            cwd: repo.path,
            workspaceId,
            title,
            labels,
          });
          await client.waitForAgentUpsert(id, (item) => item.status === "idle", 30000);
          return { title, id, workspaceId, cwd: repo.path };
        }
        const lead = await seed("Demo lead", { "fulcra.role": "lead" });
        const owner = await seed("Demo owner", { "fulcra.role": "owner" });
        const worker = await seed("Demo worker", { "fulcra.reports-to": lead.id });
        const done = await seed("Finished", { "fulcra.role": "implementation" });
        await writeFile(
          join(project, "OPEN-ITEMS.md"),
          `| FU-1 | Test | FIX | ${worker.id.slice(0, 8)} | OPEN | - | - |\n`,
        );
        for (const [chat, text] of [
          [lead, "live workers"],
          [owner, "lead or owner"],
          [worker, "FU-1"],
        ] as const) {
          if (viewport.width === 375) {
            await openAgentRoute(page, { workspaceId, agentId: chat.id });
            await page.getByTestId("workspace-tab-switcher-trigger").click();
            await page.getByTestId(`workspace-tab-menu-agent_${chat.id}-trigger`).click();
            await page.getByTestId(`workspace-tab-menu-agent_${chat.id}-archive-agent`).click();
          } else {
            await openWorkspaceWithAgents(page, [chat]);
            await page
              .getByTestId(`workspace-tab-agent_${chat.id}`)
              .filter({ visible: true })
              .first()
              .click({ button: "right" });
            await page.getByTestId(`workspace-tab-context-agent_${chat.id}-archive-agent`).click();
          }
          const dialog = page.getByRole("dialog", { name: "Protected session" });
          await expect(dialog).toContainText(text);
          await expect(dialog).toContainText(chat.title);
          expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          await expect(dialog.getByRole("button")).toHaveCount(chat === owner ? 2 : 1);
          for (const button of await dialog.getByRole("button").all()) {
            const box = await button.boundingBox();
            expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(48);
          }
          await page.screenshot({
            path: `test-results/look/${engine}-${viewport.width}-${chat.title}.png`,
          });
          await dialog.getByRole("button").first().click();
          if (viewport.width === 375)
            await expect(
              page.getByTestId(`workspace-tab-menu-agent_${chat.id}-trigger`),
            ).toBeVisible();
          else await expectWorkspaceTabVisible(page, chat.id);
          expect(await fetchAgentArchivedAt(client, chat.id)).toBeNull();
        }
        if (viewport.width === 375) {
          await openAgentRoute(page, { workspaceId, agentId: done.id });
          await page.getByTestId("workspace-tab-switcher-trigger").click();
          await page.getByTestId(`workspace-tab-menu-agent_${done.id}-trigger`).click();
          await page.getByTestId(`workspace-tab-menu-agent_${done.id}-archive-agent`).click();
        } else {
          await openWorkspaceWithAgents(page, [done]);
          await page.keyboard.press("Alt+Shift+w");
        }
        await expect.poll(() => fetchAgentArchivedAt(client, done.id)).not.toBeNull();
        await page.screenshot({
          path: `test-results/look/${engine}-${viewport.width}-finished.png`,
        });
      } finally {
        await client.close();
        await rm(project, { recursive: true, force: true });
        await repo.cleanup();
      }
    });
  });
}
