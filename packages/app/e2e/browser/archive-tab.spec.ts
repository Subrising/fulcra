import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { test } from "../support/fixtures";
import { getServerId } from "../support/helpers/server-id";
import { connectSeedClient } from "../support/helpers/seed-client";
import { createTempGitRepo } from "../support/helpers/workspace";
import { buildHostWorkspaceRoute } from "@/utils/host-routes";
import {
  closeActiveAgentWithShortcut,
  archiveAgentFromDaemon,
  createIdleAgent,
  createMockIdleAgent,
<<<<<<< HEAD
  expectArchivedAgentFocused,
  expectSessionRowArchived,
  expectSessionRowVisible,
=======
>>>>>>> refs/remotes/upstream/tags/v0.22.1
  expectWorkspaceArchiveOutcome,
  expectWorkspaceTabHidden,
  expectWorkspaceTabVisible,
  fetchAgentArchivedAt,
  openArchivedAgent,
  openWorkspaceWithAgents,
  primeAdditionalPage,
  resetSeededPageState,
  selectWorkspaceAgentTab,
  unarchiveAgentFromConversation,
  reloadWorkspace,
} from "../support/helpers/archive-tab";
import { installDaemonWebSocketGate } from "../support/helpers/daemon-websocket-gate";
import { openAgentRoute, seedMockAgentWorkspace } from "../support/helpers/mock-agent";
import { seedWorkspace } from "../support/helpers/seed-client";
import {
  expectSubagentRowGone,
  expectSubagentRowVisible,
  openSubagentsTrack,
  seedParentWithCrossWorkspaceSubagent,
  seedParentWithSubagent,
  seedSubagent,
} from "../support/helpers/subagents";
import { expectComposerDraft, fillComposerDraft, submitMessage } from "../support/helpers/composer";
import { awaitAssistantMessage, expectAgentIdle } from "../support/helpers/agent-stream";
import { expectAgentTabActive } from "../support/helpers/launcher";

async function dismissProtectedConfirmation(
  page: Page,
  message: string,
  action: () => Promise<unknown>,
): Promise<void> {
  await Promise.all([
    page.waitForEvent("dialog").then((confirmation) => {
      expect(confirmation.message()).toContain(message);
      return confirmation.dismiss();
    }),
    action(),
  ]);
}

test.describe("Archive tab reconciliation", () => {
  let client: Awaited<ReturnType<typeof connectSeedClient>>;
  let tempRepo: { path: string; cleanup: () => Promise<void> };
  let projectId: string;
  let workspaceId: string;

  test.describe.configure({ timeout: 300_000 });

  test.beforeAll(async () => {
    tempRepo = await createTempGitRepo("archive-tab-");
    client = await connectSeedClient();
    const created = await client.createWorkspace({
      source: { kind: "directory", path: tempRepo.path },
    });
    if (!created.workspace) {
      throw new Error(created.error ?? `Failed to create workspace ${tempRepo.path}`);
    }
    projectId = created.workspace.projectId;
    workspaceId = created.workspace.id;
  });

  test.afterAll(async () => {
    await client?.removeProject(projectId).catch(() => undefined);
    await client?.close().catch(() => undefined);
    await tempRepo?.cleanup();
  });

  test("restoring a closed agent retains its unsent composer draft after reload", async ({
    page,
  }) => {
    const agent = await seedMockAgentWorkspace({
      repoPrefix: "archived-composer-",
      title: "Restore unsent draft",
    });
    try {
      await openAgentRoute(page, agent);
      await submitMessage(page, "A completed conversation before closing");
      await awaitAssistantMessage(page);
      await expectAgentIdle(page);
      await fillComposerDraft(page, "Keep this unsent message after closing");
      await expectComposerDraft(page, "Keep this unsent message after closing");
      await closeActiveAgentWithShortcut(page, agent.agentId);
      await expect.poll(() => fetchAgentArchivedAt(agent.client, agent.agentId)).not.toBeNull();
      await page.reload();
      await openArchivedAgent(page, { agentId: agent.agentId });
      await unarchiveAgentFromConversation(page);
      await expectComposerDraft(page, "Keep this unsent message after closing");
    } finally {
      await agent.cleanup();
    }
  });

  test("non-UI archive prunes the archived tab across open pages and reload", async ({ page }) => {
    const archived = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `cli-archive-${randomUUID().slice(0, 8)}`,
    });
    const surviving = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `cli-control-${randomUUID().slice(0, 8)}`,
    });
    const passivePage = await page.context().newPage();

    try {
      await primeAdditionalPage(passivePage);
      await resetSeededPageState(page);
      await resetSeededPageState(passivePage);
      await openWorkspaceWithAgents(page, [archived, surviving]);
      await openWorkspaceWithAgents(passivePage, [archived, surviving]);
      await archiveAgentFromDaemon(client, archived.id);
      await expectWorkspaceArchiveOutcome(page, {
        archivedAgentId: archived.id,
        survivingAgentId: surviving.id,
      });
      await expectWorkspaceArchiveOutcome(passivePage, {
        archivedAgentId: archived.id,
        survivingAgentId: surviving.id,
      });
      await reloadWorkspace(passivePage, surviving.workspaceId);
      await expectWorkspaceTabHidden(passivePage, archived.id);
    } finally {
      await passivePage.close();
    }
  });

  test("UI archive prunes the archived tab across open pages", async ({ page }) => {
    const archived = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `ui-archive-${randomUUID().slice(0, 8)}`,
    });
    const surviving = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `ui-control-${randomUUID().slice(0, 8)}`,
    });
    const passivePage = await page.context().newPage();

    try {
      await primeAdditionalPage(passivePage);
      await resetSeededPageState(page);
      await resetSeededPageState(passivePage);
      await openWorkspaceWithAgents(page, [archived, surviving]);
      await openWorkspaceWithAgents(passivePage, [archived, surviving]);
      await page
        .getByTestId(`workspace-tab-agent_${archived.id}`)
        .filter({ visible: true })
        .first()
        .click();
      await closeActiveAgentWithShortcut(page, archived.id);
      await expect.poll(() => fetchAgentArchivedAt(client, archived.id)).not.toBeNull();
      await reloadWorkspace(page, surviving.workspaceId);
      await expectWorkspaceTabHidden(page, archived.id);
      await expectWorkspaceArchiveOutcome(passivePage, {
        archivedAgentId: archived.id,
        survivingAgentId: surviving.id,
      });
    } finally {
      await passivePage.close();
    }
  });

  test("opening an archived agent navigates without unarchiving it", async ({ page }) => {
    const archived = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `unarchive-archived-${randomUUID().slice(0, 8)}`,
    });
    const surviving = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `unarchive-control-${randomUUID().slice(0, 8)}`,
    });

    await resetSeededPageState(page);
    await openWorkspaceWithAgents(page, [archived, surviving]);
    await archiveAgentFromDaemon(client, archived.id);
    const archivedAt = await fetchAgentArchivedAt(client, archived.id);
    expect(archivedAt).not.toBeNull();

    await openArchivedAgent(page, { agentId: archived.id });

    await expectAgentTabActive(page, archived.id);
    expect(await fetchAgentArchivedAt(client, archived.id)).toBe(archivedAt);

    await expect(page).toHaveURL(buildHostWorkspaceRoute(getServerId(), archived.workspaceId), {
      timeout: 30_000,
    });
  });
<<<<<<< HEAD
  test("FU-153 protected archive cancel and restore keep the original session", async ({
    page,
  }, testInfo) => {
    const lead = await createMockIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `Fixture lead ${randomUUID().slice(0, 8)}`,
    });
    await client.updateAgent(lead.id, { labels: { "fulcra.role": "orchestration" } });
    const initialHistory = await client.fetchAgentHistory();
    expect(initialHistory.entries.map((entry) => entry.agent.id)).toContain(lead.id);
    const control = await createMockIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: "Fixture archive control",
    });
    await resetSeededPageState(page);
    await openWorkspaceWithAgents(page, [lead, control]);
    await openSessions(page);
    for (const [width, height] of [
      [375, 812],
      [768, 1024],
      [1440, 900],
      [812, 375],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      const row = page
        .getByTestId(`agent-row-${getServerId()}-${lead.id}`)
        .filter({ visible: true })
        .first();
      await expect(row).toBeVisible({ timeout: 30000 });
      const box = await row.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(48);
      expect(box!.height).toBeGreaterThanOrEqual(48);
      const title = page
        .getByTestId(`agent-row-title-${getServerId()}-${lead.id}`)
        .filter({ visible: true })
        .first();
      const titleBox = (await title.boundingBox())!;
      expect(titleBox.width).toBeGreaterThan(0);
      expect(titleBox.x).toBeGreaterThanOrEqual(box!.x);
      expect(titleBox.x + titleBox.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`archive-${width}-${height}.png`) });
      await dismissProtectedConfirmation(page, "lead or owner", async () => {
        await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(900);
        await page.mouse.up();
      });
      expect(await fetchAgentArchivedAt(client, lead.id)).toBeNull();
      await expectSessionRowVisible(page, lead.title);
    }
    const row = page
      .getByTestId(`agent-row-${getServerId()}-${lead.id}`)
      .filter({ visible: true })
      .first();
    const box = (await row.boundingBox())!;
    page.once("dialog", (dialog) => dialog.accept());
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    await expectSessionRowArchived(page, lead.title);
    await clickSessionRow(page, lead.title);
    const restore = page.getByRole("button", { name: "Unarchive", exact: true });
    for (const [width, height] of [
      [375, 812],
      [768, 1024],
      [1440, 900],
      [812, 375],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      await expect(restore).toBeInViewport({ ratio: 1 });
      const restoreBox = (await restore.boundingBox())!;
      expect(restoreBox.width).toBeGreaterThanOrEqual(48);
      expect(restoreBox.height).toBeGreaterThanOrEqual(48);
      expect(restoreBox.x).toBeGreaterThanOrEqual(0);
      expect(restoreBox.x + restoreBox.width).toBeLessThanOrEqual(width);
      expect(restoreBox.y + restoreBox.height).toBeLessThanOrEqual(height);
      const layout = await restore.evaluate((button) => {
        const callout = button.parentElement!;
        const text = button.previousElementSibling as HTMLElement;
        const rowBox = callout.getBoundingClientRect();
        const textBox = text.getBoundingClientRect();
        const buttonBox = button.getBoundingClientRect();
        return {
          rowLeft: rowBox.left,
          rowRight: rowBox.right,
          textLeft: textBox.left,
          textRight: textBox.right,
          buttonLeft: buttonBox.left,
          buttonRight: buttonBox.right,
          textWidth: text.clientWidth,
          textScrollWidth: text.scrollWidth,
          textHeight: text.clientHeight,
          textScrollHeight: text.scrollHeight,
        };
      });
      expect(layout.textLeft).toBeGreaterThanOrEqual(layout.rowLeft);
      expect(layout.textRight).toBeLessThanOrEqual(layout.buttonLeft);
      expect(layout.buttonRight).toBeLessThanOrEqual(layout.rowRight);
      expect(layout.textScrollWidth).toBeLessThanOrEqual(layout.textWidth + 1);
      expect(layout.textScrollHeight).toBeLessThanOrEqual(layout.textHeight + 1);
      await testInfo.attach(`restore-layout-${width}`, {
        body: JSON.stringify(layout),
        contentType: "application/json",
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`restore-${width}-${height}.png`) });
      await dismissProtectedConfirmation(page, "Restore this protected session?", () =>
        restore.click(),
      );
      await expect(restore).toBeEnabled();
      expect(await fetchAgentArchivedAt(client, lead.id)).not.toBeNull();
    }
    page.once("dialog", (dialog) => dialog.accept());
    await restore.click();
    await expect(restore).toHaveCount(0);
    await expect(page.getByText("This agent is archived", { exact: false })).toHaveCount(0);
    expect(await fetchAgentArchivedAt(client, lead.id)).toBeNull();
=======

  test("closing a read-only archived preview tab fires no archive RPC and shows no Undo toast", async ({
    page,
  }) => {
    const gate = await installDaemonWebSocketGate(page);
    const archived = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `preview-archived-${randomUUID().slice(0, 8)}`,
    });
    const surviving = await createIdleAgent(client, {
      cwd: tempRepo.path,
      workspaceId,
      title: `preview-control-${randomUUID().slice(0, 8)}`,
    });

    await resetSeededPageState(page);
    await openWorkspaceWithAgents(page, [archived, surviving]);
    await archiveAgentFromDaemon(client, archived.id);
    await openArchivedAgent(page, { agentId: archived.id });
    await expect(page.getByTestId("agent-archived-callout")).toBeVisible({ timeout: 15_000 });

    const archiveBefore = gate.getClientRequestCount("archive_agent_request");
    const closeItemsBefore = gate.getClientRequestCount("close_items_request");

    await closeActiveAgentWithShortcut(page, archived.id);
    await expectWorkspaceTabHidden(page, archived.id);
    await expect(page.getByText("Agent archived", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Undo", exact: true })).toHaveCount(0);

    const settleDeadline = Date.now() + 400;
    await expect.poll(() => Date.now()).toBeGreaterThanOrEqual(settleDeadline);
    expect(gate.getClientRequestCount("archive_agent_request")).toBe(archiveBefore);
    expect(gate.getClientRequestCount("close_items_request")).toBe(closeItemsBefore);
  });
});

test.describe("Subagent tab close policy", () => {
  test("closing a cross-workspace sub-agent tab archives it, removes it from parent track, and stays closed after reload (#10927)", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const workspace = await seedWorkspace({ repoPrefix: "subagent-cross-ws-" });
    try {
      const { parent, child } = await seedParentWithCrossWorkspaceSubagent(workspace, {
        parentTitle: "Cross WS Parent",
        childTitle: "Cross WS Child",
      });
      const survivingSibling = await seedSubagent(workspace, {
        parentId: parent.id,
        title: "Surviving Same WS Subagent",
      });
      const keepSibling = await createMockIdleAgent(workspace.client, {
        cwd: workspace.repoPath,
        workspaceId: child.workspaceId,
        title: "Cross WS Sibling",
      });

      await openWorkspaceWithAgents(page, [
        keepSibling,
        {
          id: child.id,
          title: "Cross WS Child",
          cwd: workspace.repoPath,
          workspaceId: child.workspaceId,
        },
      ]);

      page.once("dialog", (dialog) => void dialog.accept());
      await selectWorkspaceAgentTab(page, child.id);
      await closeActiveAgentWithShortcut(page, child.id);

      await expect(page.getByText("Agent archived", { exact: true })).toBeVisible({
        timeout: 10_000,
      });
      await expect
        .poll(() => fetchAgentArchivedAt(workspace.client, child.id), { timeout: 15_000 })
        .not.toBeNull();

      await openAgentRoute(page, { workspaceId: workspace.workspaceId, agentId: parent.id });
      await openSubagentsTrack(page);
      await expectSubagentRowVisible(page, survivingSibling.id);
      await expectSubagentRowGone(page, child.id);

      await reloadWorkspace(page, child.workspaceId);
      await expectWorkspaceTabVisible(page, keepSibling.id);
      await expect(page.getByTestId(`workspace-tab-agent_${child.id}`)).toHaveCount(0);
    } finally {
      await workspace.cleanup();
    }
  });

  test("closing a same-workspace sub-agent tab completes immediately without waiting on update_agent_request", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const workspace = await seedWorkspace({ repoPrefix: "subagent-same-ws-" });
    try {
      const gate = await installDaemonWebSocketGate(page);
      const { parent, child } = await seedParentWithSubagent(workspace, {
        parentTitle: "Same WS Parent",
        childTitle: "Same WS Child",
      });

      await openAgentRoute(page, { workspaceId: workspace.workspaceId, agentId: parent.id });
      await openSubagentsTrack(page);
      await page.getByTestId(`subagents-track-row-${child.id}`).click();
      await expectWorkspaceTabVisible(page, child.id);
      await expect
        .poll(() => gate.getClientRequestCount("update_agent_request"))
        .toBeGreaterThanOrEqual(1);

      gate.holdNextClientRequest("update_agent_request");
      await selectWorkspaceAgentTab(page, child.id);
      await closeActiveAgentWithShortcut(page, child.id);

      // Tab closes immediately even while update_agent_request is still held on the wire.
      await expectWorkspaceTabHidden(page, child.id);
      await gate.waitForHeldClientRequest();
      expect(gate.getClientRequestCount("archive_agent_request")).toBe(0);
      await expect(page.getByText("Agent archived", { exact: true })).toHaveCount(0);

      gate.releaseHeldClientRequest();
      expect(await fetchAgentArchivedAt(workspace.client, child.id)).toBeNull();
    } finally {
      await workspace.cleanup();
    }
>>>>>>> refs/remotes/upstream/tags/v0.22.1
  });
});
