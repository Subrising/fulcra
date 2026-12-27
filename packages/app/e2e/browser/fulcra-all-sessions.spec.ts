import { expect, test } from "../support/fixtures";
import { openAgentRoute, seedMockAgentWorkspace } from "../support/helpers/mock-agent";
import { reloadPreservingHostRegistry } from "../support/helpers/hosts";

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
    const rows = list.getByTestId("fulcra-session");
    const toggle = list.getByRole("button", { name: /All sessions \(3\)/ });
    await expect(rows).toHaveCount(3);
    for (const [title, state] of [
      ["Writing", "Working"],
      ["Resting", "Idle"],
      ["Review", "Needs input"],
    ]) {
      await expect(rows.filter({ hasText: title }).getByText(state, { exact: true })).toBeVisible();
    }
    await toggle.click();
    await expect(rows).toHaveCount(0);
    await reloadPreservingHostRegistry(page);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(rows).toHaveCount(0);
    await toggle.click();
    await rows.filter({ hasText: "Writing" }).click();
    await expect(page.getByTestId(`workspace-tab-agent_${working.id}`)).toHaveAttribute(
      "aria-selected",
      "true",
    );
  } finally {
    await seed.cleanup();
  }
});
