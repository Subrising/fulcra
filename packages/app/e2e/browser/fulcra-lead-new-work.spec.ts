import { randomUUID } from "node:crypto";
import { expect, test } from "../support/fixtures";
import { gotoAppShell } from "../support/helpers/app";
import { addConnectedHostAndReload } from "../support/helpers/hosts";
import { startIsolatedHostDaemon } from "../support/helpers/isolated-host-daemon";
import { seedWorkspace, type SeededWorkspace } from "../support/helpers/seed-client";

test("new work reaches only the selected computer", async ({ page }) => {
  test.setTimeout(150_000);
  const remote = await startIsolatedHostDaemon("fu57");
  const spaces: SeededWorkspace[] = [];
  try {
    // A bare ID would also resolve on the first computer.
    const agentId = randomUUID();
    for (const [title, port] of [
      ["Local lead", undefined],
      ["Remote lead", remote.port],
    ] as const) {
      const space = await seedWorkspace({ repoPrefix: "fu57-", port });
      spaces.push(space);
      const options = {
        agentId,
        title,
        cwd: space.repoPath,
        workspaceId: space.workspaceId,
        provider: "mock",
        model: "ten-second-stream",
        modeId: "load-test",
        labels: { "fulcra.role": "lead" },
      };
      expect((await space.client.createAgent(options)).id).toBe(agentId);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoAppShell(page);
    await addConnectedHostAndReload(page, {
      serverId: remote.serverId,
      port: remote.port,
      label: "Second",
    });
    const list = page.getByTestId("fulcra-leads");
    const plus = list.getByRole("button", { name: "New work for Remote lead" });
    await expect(list.getByRole("button", { name: "New work for Local lead" })).toBeVisible();
    await plus.click();
    const input = list.getByRole("textbox");
    const send = list.getByRole("button", { name: "Send", exact: true });
    await input.fill("  ");
    await expect(send).toBeDisabled();
    await list.getByRole("button", { name: "Cancel" }).click();
    await expect(input).toHaveCount(0);
    await plus.click();
    const text = "Check the remote workspace";
    await input.fill(text);
    const remoteClient = spaces[1].client;
    await remoteClient.sendAgentMessage(agentId, "Finish this turn first");
    await expect
      .poll(async () => (await remoteClient.fetchAgent({ agentId }))?.agent.status)
      .toBe("running");
    await send.click();
    await expect(
      page.getByTestId("user-message").filter({ hasText: text, visible: true }),
    ).toHaveCount(1, { timeout: 30_000 });
    for (const [index, space] of spaces.entries()) {
      const timeline = await space.client.fetchAgentTimeline(agentId, { wholeTurns: true });
      if (space.client === remoteClient) {
        // The mock emits this marker only on natural completion. A replacement
        // turn cannot satisfy the check because its answer follows the new work.
        const finished = timeline.entries.findIndex(
          ({ item }) =>
            item.type === "assistant_message" && item.text.includes("(end of synthetic stream)"),
        );
        const delivered = timeline.entries.findIndex(
          ({ item }) => item.type === "user_message" && item.text === text,
        );
        expect(finished).toBeGreaterThanOrEqual(0);
        expect(delivered).toBeGreaterThan(finished);
      }
      expect(
        timeline.entries.filter(({ item }) => item.type === "user_message" && item.text === text),
      ).toHaveLength(index);
    }
    await plus.click();
    await input.fill("Keep this draft");
    await spaces[1].client.close();
    await remote.close();
    await expect(plus).toHaveCount(0);
    await expect(list.getByText("This computer is offline.")).toBeVisible();
    await expect(input).toHaveValue("Keep this draft");
    await expect(send).toBeDisabled();
  } finally {
    await Promise.all(spaces.map((space) => space.cleanup()));
    await remote.close();
  }
});
