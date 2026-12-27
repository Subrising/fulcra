import type { Page } from "@playwright/test";
import { expect, test } from "../support/fixtures";
import { gotoAppShell } from "../support/helpers/app";
import { installDaemonWebSocketGate } from "../support/helpers/daemon-websocket-gate";
import { hideFulcraPlugins } from "../support/helpers/fulcra-plugins";
import { seedWorkspace } from "../support/helpers/seed-client";
import { getServerId } from "../support/helpers/server-id";
import { openCompactSidebar } from "../support/helpers/usage-sidebar-item";

const catalog = "plugin.catalog.get.response";
const command = "plugin-sidebar-fulcra-inbox-command-centre";

declare global {
  interface Window {
    workspaceTops: number[];
  }
}

async function recordFrames(page: Page, rowId: string) {
  await page.addInitScript((id) => {
    window.workspaceTops = [];
    function record() {
      const row = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
      const rect = row?.getBoundingClientRect();
      if (
        row &&
        rect &&
        rect.height > 0 &&
        rect.right > 0 &&
        rect.left < innerWidth &&
        rect.bottom > 0 &&
        rect.top < innerHeight &&
        getComputedStyle(row).visibility === "visible"
      ) {
        window.workspaceTops.push(rect.top);
      }
      requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  }, rowId);
}

async function savedHeight(page: Page, layout: string) {
  return page.evaluate((name) => {
    const raw = localStorage.getItem(`sidebar.nav.${name}`);
    return raw === null ? undefined : JSON.parse(raw).height;
  }, layout);
}

for (const width of [1440, 768, 375]) {
  test(`plugin rows keep the workspace still at ${width}px on startup and reload`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const workspace = await seedWorkspace({ repoPrefix: "sidebar-startup-" });
    try {
      const rowId = `sidebar-workspace-row-${getServerId()}:${workspace.workspaceId}`;
      await recordFrames(page, rowId);
      const gate = await installDaemonWebSocketGate(page);
      for (const reload of [false, true]) {
        gate.holdNextServerMessage(catalog);
        if (reload) await page.reload();
        else await gotoAppShell(page);
        await gate.waitForHeldServerMessage(catalog);
        if (width === 375) await openCompactSidebar(page);
        await expect(page.getByTestId(rowId)).toBeInViewport();
        await expect(page.getByTestId(command)).toHaveCount(0);
        await page.waitForTimeout(3000);
        const before = await page.evaluate(() => window.workspaceTops.length);
        expect(before).toBeGreaterThan(0);
        await expect(page.getByTestId(command)).toHaveCount(0);
        gate.releaseHeldServerMessage(catalog);
        await expect(page.getByTestId(command)).toBeInViewport();
        await expect(page.locator('[data-testid^="plugin-sidebar-fulcra-inbox-"]')).toHaveCount(1);
        await page.waitForTimeout(1000);
        await expect(page.getByTestId(rowId)).toBeInViewport();
        const tops = await page.evaluate(() => window.workspaceTops);
        expect(tops.length).toBeGreaterThan(before);
        expect(new Set(tops).size, JSON.stringify([...new Set(tops)])).toBe(1);
        await expect
          .poll(() => savedHeight(page, width === 375 ? "compact" : "wide"))
          .toBeGreaterThan(0);
      }
    } finally {
      await workspace.cleanup();
    }
  });
}

test("a host without Fulcra plugins leaves no space on reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const workspace = await seedWorkspace({ repoPrefix: "sidebar-no-plugins-" });
  try {
    const rowId = `sidebar-workspace-row-${getServerId()}:${workspace.workspaceId}`;
    await hideFulcraPlugins(page);
    await recordFrames(page, rowId);
    await gotoAppShell(page);
    await expect.poll(() => savedHeight(page, "wide")).toBe(0);
    await expect(page.getByTestId("sidebar-nav-scroll")).toHaveCount(0);
    const row = page.getByTestId(rowId);
    await expect(row).toBeInViewport();
    const top = await row.evaluate((element) => element.getBoundingClientRect().top);
    await page.reload();
    await expect(row).toBeInViewport();
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => [...new Set(window.workspaceTops)])).toEqual([top]);
    await expect(page.getByTestId("sidebar-nav-scroll")).toHaveCount(0);
  } finally {
    await workspace.cleanup();
  }
});
