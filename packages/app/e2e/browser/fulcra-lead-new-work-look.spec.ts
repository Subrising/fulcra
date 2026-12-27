import { expect, test, type Page } from "../support/fixtures";
import { gotoAppShell } from "../support/helpers/app";
import { addConnectedHostsAndReload } from "../support/helpers/hosts";
import {
  startIsolatedHostDaemon,
  type IsolatedHostDaemon,
} from "../support/helpers/isolated-host-daemon";
import { seedWorkspace, type SeededWorkspace } from "../support/helpers/seed-client";
import {
  openMobileAgentSidebar,
  expectMobileAgentSidebarVisible,
} from "../support/helpers/sidebar";

const engine = process.env.ROWS_ENGINE ?? "chromium";
if (engine !== "chromium" && engine !== "webkit") throw new Error("Unknown ROWS_ENGINE");
test.use({ browserName: engine });

async function probe(page: Page, size: string, state: "list" | "box") {
  const list = page.getByTestId("fulcra-leads");
  await page.screenshot({ path: `test-results/look/${engine}-${size}-${state}.png` });
  const result = await list.evaluate((root) => {
    const bounds = root.getBoundingClientRect();
    const controls = Array.from(root.querySelectorAll('[role="button"],button,textarea')).map(
      (el) => el.getBoundingClientRect(),
    );
    const overflow =
      document.documentElement.scrollWidth > innerWidth ||
      root.scrollWidth > root.clientWidth ||
      controls.some(
        (r) =>
          r.left < bounds.left - 0.5 ||
          r.right > bounds.right + 0.5 ||
          r.left < 0 ||
          r.right > innerWidth,
      );
    const overlap = controls.some((a, i) =>
      controls
        .slice(i + 1)
        .some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top),
    );
    return {
      overflow,
      overlap,
      count: controls.length,
      minWidth: Math.min(...controls.map((r) => r.width)),
      minHeight: Math.min(...controls.map((r) => r.height)),
    };
  });
  console.log("PROBE FU-57 " + JSON.stringify({ engine, size, state, ...result }));
  expect(result.count).toBe(state === "list" ? 25 : 28);
  expect(result.overflow).toBe(false);
  expect(result.overlap).toBe(false);
  expect(result.minWidth).toBeGreaterThanOrEqual(48);
  expect(result.minHeight).toBeGreaterThanOrEqual(48);
}

test("12 leads on four computers", async ({ page, browserName }) => {
  test.setTimeout(300_000);
  expect(browserName).toBe(engine);
  const hosts: IsolatedHostDaemon[] = [];
  const spaces: SeededWorkspace[] = [];
  try {
    for (let i = 0; i < 4; i++) {
      const host = i ? await startIsolatedHostDaemon("fu57-look-" + i) : undefined;
      if (host) hosts.push(host);
      const space = await seedWorkspace({ repoPrefix: "fu57-look-", port: host?.port });
      spaces.push(space);
      for (let j = 0; j < 3; j++) {
        const n = i * 3 + j + 1;
        await space.client.createAgent({
          provider: "mock",
          model: "ten-second-stream",
          modeId: "load-test",
          cwd: space.repoPath,
          workspaceId: space.workspaceId,
          title:
            n === 1
              ? "Lead 1 for a very long project name that cannot fit in the sidebar on any screen"
              : "Lead " + n,
          labels: { "fulcra.role": "lead" },
        });
      }
    }
    for (const [width, height] of [
      [375, 812],
      [768, 1024],
      [1440, 900],
      [812, 375],
    ]) {
      const size = `${width}x${height}`;
      await page.setViewportSize({ width, height });
      await gotoAppShell(page);
      await addConnectedHostsAndReload(
        page,
        hosts.map(({ serverId, port }, i) => ({ serverId, port, label: "Computer " + (i + 2) })),
      );
      if (width === 375) {
        await openMobileAgentSidebar(page);
        await expectMobileAgentSidebarVisible(page);
      }
      const list = page.getByTestId("fulcra-leads");
      await expect(list.getByRole("button", { name: /^New work for / })).toHaveCount(12);
      const plus = list.getByRole("button", { name: /^New work for Lead 1 for/ });
      await expect(plus).toBeInViewport({ ratio: 1 });
      await probe(page, size, "list");
      await plus.click();
      await list.getByRole("textbox").fill("Check the current plan");
      const send = list.getByRole("button", { name: "Send", exact: true });
      await send.scrollIntoViewIfNeeded();
      await expect(send).toBeInViewport({ ratio: 1 });
      await probe(page, size, "box");
    }
  } finally {
    await Promise.all(spaces.map((space) => space.cleanup()));
    await Promise.all(hosts.map((host) => host.close()));
  }
});
