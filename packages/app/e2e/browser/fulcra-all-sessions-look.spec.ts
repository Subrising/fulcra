import { expect, test } from "../support/fixtures";
import { addConnectedHostsAndReload, reloadPreservingHostRegistry } from "../support/helpers/hosts";
import { startIsolatedHostDaemon } from "../support/helpers/isolated-host-daemon";
import {
  openAgentRoute,
  seedMockAgentWorkspace,
  type MockAgentWorkspace,
} from "../support/helpers/mock-agent";
import {
  openMobileAgentSidebar,
  expectMobileAgentSidebarVisible,
} from "../support/helpers/sidebar";

const engine = process.env.ROWS_ENGINE ?? "chromium";
if (engine !== "chromium" && engine !== "webkit") throw new Error("Unknown ROWS_ENGINE");
test.use({ browserName: engine });

test("All sessions layout and response times", async ({ page, browserName }) => {
  test.setTimeout(300_000);
  expect(browserName).toBe(engine);
  const cleanup: Array<() => Promise<void>> = [];
  const seeds: MockAgentWorkspace[] = [];
  const hosts: Array<{ serverId: string; label: string; port: number }> = [];
  try {
    // The worker already owns the first isolated daemon.
    for (let i = 0; i < 4; i++) {
      const daemon = i ? await startIsolatedHostDaemon("rows-" + i) : null;
      if (daemon) {
        cleanup.unshift(() => daemon.close());
        hosts.push({ serverId: daemon.serverId, port: daemon.port, label: "Computer " + i });
      }
      const seed = await seedMockAgentWorkspace({
        port: daemon?.port,
        repoPrefix: "rows-",
        title: "Alpha " + i,
        model: "five-minute-stream",
      });
      seeds.push(seed);
      cleanup.unshift(() => seed.cleanup());
      for (let j = 1; j < 25; j++) {
        await seed.client.createAgent({
          provider: "mock",
          modeId: "load-test",
          model: "e2e-fast-stream",
          workspaceId: seed.workspaceId,
          cwd: seed.cwd,
          initialPrompt:
            i === 0 && j === 2 ? "Emit a synthetic permission with long options." : undefined,
          title: j === 1 ? "B".repeat(180) : `Chat ${i}.${j} ${"details ".repeat(j % 9)}`,
        });
      }
    }
    await openAgentRoute(page, seeds[0]);
    const list = page.getByTestId("fulcra-all-sessions");
    const rows = list.getByRole("link");
    const toggle = list.getByRole("button", { name: /All sessions \(100\)/ });
    const sizes = [
      [375, 812],
      [768, 1024],
      [1440, 900],
      [812, 375],
    ];
    for (const [i, [width, height]] of sizes.entries()) {
      await page.setViewportSize({ width, height });
      if (i === 0) await addConnectedHostsAndReload(page, hosts, { primaryLabel: "Computer 0" });
      else await reloadPreservingHostRegistry(page);
      if (width === 375) {
        await openMobileAgentSidebar(page);
        await expectMobileAgentSidebarVisible(page);
      }
      await expect(toggle).toBeVisible({ timeout: 30000 });
      await expect(toggle).toHaveAccessibleName(/1 needs input/);
      if ((await toggle.getAttribute("aria-expanded")) === "false") await toggle.click();
      await expect(rows).toHaveCount(32);
      for (let j = 0; j < 4; j++) await list.getByText("17 more", { exact: true }).first().click();
      await expect(rows).toHaveCount(100);
      await toggle.click();
      await expect(rows).toHaveCount(0);
      // Width that the sidebar already has without the rows: it is not caused by the list.
      const folded = await list.evaluate((root) => {
        let scroll = root.parentElement;
        while (scroll && !/auto|scroll/.test(getComputedStyle(scroll).overflowY))
          scroll = scroll.parentElement;
        return scroll ? scroll.scrollWidth - scroll.clientWidth : 0;
      });
      const openStart = performance.now();
      await toggle.click();
      await rows.nth(99).waitFor({ state: "visible" });
      const openMs = performance.now() - openStart;
      const changed = rows.filter({ hasText: "Alpha " + i });
      await expect(changed).toContainText("Idle");
      const changeStart = performance.now();
      await seeds[i].client.sendAgentMessage(seeds[i].agentId, "Write a report.");
      await changed.getByText("Working", { exact: true }).waitFor();
      const changeMs = performance.now() - changeStart;
      const size = width + "x" + height;
      await toggle.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/look/${engine}-${size}.png` });
      const area = await list.evaluateHandle((root) => {
        let scroll = root.parentElement;
        while (scroll && !/auto|scroll/.test(getComputedStyle(scroll).overflowY))
          scroll = scroll.parentElement;
        if (!scroll || scroll.scrollHeight <= scroll.clientHeight)
          throw new Error("Missing sidebar scroll area");
        return scroll;
      });
      const widths = await list.evaluate((root, scroll) => {
        function measure(name: string, element: Element) {
          const { scrollWidth, clientWidth } = element;
          const wide = Array.from(element.querySelectorAll("*")).find((child) => {
            const parent = child.parentElement;
            return (
              parent &&
              child.getBoundingClientRect().width > parent.getBoundingClientRect().width + 0.5
            );
          });
          return {
            name,
            scrollWidth,
            clientWidth,
            firstWider: wide
              ? {
                  testid: wide.getAttribute("data-testid"),
                  text: wide.textContent?.trim().slice(0, 30),
                }
              : null,
          };
        }
        return [
          measure("scroll area", scroll),
          measure("list", root),
          measure("document", document.documentElement),
        ];
      }, area);
      console.log("FU-154 widths " + JSON.stringify(widths));
      console.log("PROBE FU-154 widths " + JSON.stringify({ engine, size, folded, widths }));
      if (
        widths[0].scrollWidth - widths[0].clientWidth > folded ||
        widths[1].scrollWidth > widths[1].clientWidth
      )
        throw new Error("Horizontal overflow " + JSON.stringify(widths));
      const longestFrameMs = await list.evaluate(async (root, scroll) => {
        const bounds = scroll.getBoundingClientRect();
        let bottom = -Infinity;
        for (const node of root.querySelectorAll('[role="button"], [role="link"], a, button')) {
          const box = node.getBoundingClientRect();
          if (
            box.width < 48 ||
            box.height < 48 ||
            box.top < bottom - 0.5 ||
            box.left < bounds.left - 0.5 ||
            box.right > bounds.right + 0.5
          )
            throw new Error("Invalid control bounds " + JSON.stringify(box));
          bottom = box.bottom;
        }
        const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
        let last = await frame(),
          max = 0;
        for (let step = 1; step <= 60; step++) {
          scroll.scrollTop = ((scroll.scrollHeight - scroll.clientHeight) * step) / 60;
          const now = await frame();
          max = Math.max(max, now - last);
          last = now;
        }
        scroll.scrollTop = 0;
        await frame();
        return max;
      }, area);
      await area.dispose();
      console.log(
        "PROBE FU-154 " + JSON.stringify({ engine, size, openMs, changeMs, longestFrameMs }),
      );
      await expect(toggle).toBeInViewport();
      if (width === 375) {
        await rows.filter({ hasText: "Alpha 1" }).click();
        await expect(page.getByTestId("agent-list-backdrop")).toBeHidden();
        await expect(page).toHaveURL(/\/h\/rows-1\/workspace\//);
      }
    }
  } finally {
    for (const close of cleanup) await close();
  }
});
