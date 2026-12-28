import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "../support/fixtures";
import { openAgentRoute } from "../support/helpers/mock-agent";
import { seedWorkspace } from "../support/helpers/seed-client";

import {
  openWorkspaceWithAgents,
  fetchAgentArchivedAt,
  expectWorkspaceTabVisible,
  expectWorkspaceTabHidden,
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
      const project = join(root, "g" + randomUUID().slice(0, 8));
      await mkdir(project, { recursive: true });
      const fixture = await seedWorkspace({ repoPrefix: "archive-guard-" });
      const { client, workspaceId, repoPath } = fixture;
      const protectedIds: string[] = [];
      try {
        async function seed(title: string, labels: Record<string, string>) {
          const { id } = await client.createAgent({
            provider: "mock",
            model: "e2e-fast-stream",
            modeId: "load-test",
            cwd: repoPath,
            workspaceId,
            title,
            labels,
          });
          if (title !== "Finished") protectedIds.push(id);
          await client.waitForAgentUpsert(id, (item) => item.status === "idle", 30000);
          return { title, id, workspaceId, cwd: repoPath };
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
          if (chat === owner) await page.emulateMedia({ colorScheme: "dark" });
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
            path: `test-results/look/${engine}-${viewport.width}-${chat.title}${chat === owner ? "-dark" : ""}.png`,
          });
          await dialog.getByRole("button").first().click();
          if (viewport.width === 375)
            await expect(
              page.getByTestId(`workspace-tab-menu-agent_${chat.id}-trigger`),
            ).toBeVisible();
          else {
            await expectWorkspaceTabVisible(page, chat.id);
            await expect(
              page.getByTestId(`workspace-tab-agent_${chat.id}`).filter({ visible: true }).first(),
            ).toHaveAttribute("aria-selected", "true");
          }
          expect(await fetchAgentArchivedAt(client, chat.id)).toBeNull();
        }
        if (viewport.width === 375) {
          await openAgentRoute(page, { workspaceId, agentId: done.id });
          await page.getByTestId("workspace-tab-switcher-trigger").click();
          await page.getByTestId(`workspace-tab-menu-agent_${done.id}-trigger`).click();
          await page.getByTestId(`workspace-tab-menu-agent_${done.id}-archive-agent`).click();
        } else {
          await openWorkspaceWithAgents(page, [worker]);
          await page.keyboard.press("Alt+Shift+w");
          await expectWorkspaceTabHidden(page, worker.id);
          await expect(page.getByTestId("agent-archived-toast-undo")).toBeHidden();
          await expect(page.getByRole("dialog", { name: "Protected session" })).toHaveCount(0);
          const retained = await client.fetchAgent({ agentId: worker.id });
          expect(retained?.agent.id).toBe(worker.id);
          expect(retained?.agent.archivedAt).toBeFalsy();
          await openWorkspaceWithAgents(page, [done]);
          await page.keyboard.press("Alt+Shift+w");
        }
        await expect.poll(() => fetchAgentArchivedAt(client, done.id)).not.toBeNull();
        await page.screenshot({
          path: `test-results/look/${engine}-${viewport.width}-finished.png`,
        });
      } finally {
        try {
          // Release the test protections before the fixture requests project removal.
          await rm(project, { recursive: true, force: true });
          for (const id of protectedIds)
            await client.updateAgent(id, {
              labels: { "fulcra.role": "implementation", "fulcra.reports-to": "" },
            });
        } finally {
          await fixture.cleanup();
        }
      }
    });
  });
}
