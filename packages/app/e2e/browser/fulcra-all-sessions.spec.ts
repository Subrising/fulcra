import { expect, test, type Page } from "../support/fixtures";
import { openAgentRoute, seedMockAgentWorkspace } from "../support/helpers/mock-agent";
import { reloadPreservingHostRegistry } from "../support/helpers/hosts";

// The header changes before the device write. Wait for storage only before
// a reload or another tab's write.
const key = "@paseo:plugin-device-settings:fulcra-leads/all-sessions";
async function saved(page: Page, open: boolean, previous?: string | null) {
  await page.waitForFunction(
    (expected) => {
      const raw = localStorage.getItem(expected.key);
      return raw && raw !== expected.previous && JSON.parse(raw).values.open === expected.open;
    },
    { open, key, previous },
  );
}

test.describe("new device", () => {
  test.use({ e2eFoldSessions: false });
  test("All sessions starts open without a saved setting", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const seed = await seedMockAgentWorkspace({
      repoPrefix: "fresh-sessions-",
      title: "First chat",
    });
    try {
      await openAgentRoute(page, seed);
      const list = page.getByTestId("fulcra-all-sessions");
      await expect(list.getByRole("button", { name: /All sessions/ })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      expect(await page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
      await expect(
        list.getByRole("link", { name: "First chat, Idle, All sessions", exact: true }),
      ).toBeVisible();
    } finally {
      await seed.cleanup();
    }
  });
});

test("three chats in one workspace keep their own states and selection", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const seed = await seedMockAgentWorkspace({ repoPrefix: "sessions-", title: "Resting" });
  try {
    const common = {
      provider: "mock",
      modeId: "load-test",
      model: "five-minute-stream",
      cwd: seed.cwd,
      workspaceId: seed.workspaceId,
    };
    const working = await seed.client.createAgent({
      ...common,
      title: "Writing",
      initialPrompt: "Write a report.",
    });
    await seed.client.createAgent({
      ...common,
      title: "Review",
      initialPrompt: "Emit a synthetic permission with long options.",
    });
    await openAgentRoute(page, seed);
    const list = page.getByTestId("fulcra-all-sessions");
    const rows = list.getByRole("link");
    const toggle = list.getByRole("button", { name: /All sessions \(3\)/ });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(rows).toHaveCount(3);
    for (const [title, state] of [
      ["Writing", "Working"],
      ["Resting", "Idle"],
      ["Review", "Needs input"],
    ]) {
      const row = list.getByRole("link", { name: `${title}, ${state}, All sessions`, exact: true });
      await expect(row.getByText(state, { exact: true })).toBeVisible();
    }
    await toggle.click();
    await expect(rows).toHaveCount(0);
    await expect(toggle.getByText("1 needs input", { exact: true })).toBeVisible();
    await expect(toggle).toHaveAccessibleName(/1 needs input/);
    await saved(page, false);
    await reloadPreservingHostRegistry(page);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(rows).toHaveCount(0);
    await toggle.click();
    await saved(page, true);
    const beforeOffline = await page.evaluate((k) => localStorage.getItem(k), key);
    await page.context().setOffline(true);
    try {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "false", { timeout: 1000 });
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
    } finally {
      await page.context().setOffline(false);
    }
    await saved(page, true, beforeOffline);
    await reloadPreservingHostRegistry(page);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    const other = await page.context().newPage();
    try {
      await openAgentRoute(other, seed);
      const second = other
        .getByTestId("fulcra-all-sessions")
        .getByRole("button", { name: /All sessions \(3\)/ });
      await expect(second).toHaveAttribute("aria-expanded", "true");
      await toggle.click();
      await saved(page, false);
      await second.click();
      await expect(second).toHaveAttribute("aria-expanded", "false");
      await second.click();
      await saved(other, true);
      await reloadPreservingHostRegistry(other);
      await expect(second).toHaveAttribute("aria-expanded", "true");
    } finally {
      await other.close();
    }
    await saved(page, true, beforeOffline);
    await reloadPreservingHostRegistry(page);
    await list.getByRole("link", { name: "Writing, Working, All sessions", exact: true }).click();
    await expect(page.getByTestId(`workspace-tab-agent_${working.id}`)).toHaveAttribute(
      "aria-selected",
      "true",
    );
  } finally {
    await seed.cleanup();
  }
});
