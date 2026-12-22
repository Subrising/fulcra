import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { bundleForYou, THEMES, page } from "./bundle.mjs";
import { fixtureCards } from "./fixtures.mjs";
const output = path.resolve(process.argv[2]);
fs.mkdirSync(output, { recursive: true });
const card = fixtureCards("https://example.org/files").decide;
const script = await bundleForYou(process.cwd());
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  for (const [width, height] of [
    [375, 812],
    [812, 375],
    [768, 1024],
    [1440, 900],
  ]) {
    const tab = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1024,
      colorScheme: "dark",
    });
    const errors = [];
    tab.on("pageerror", (e) => errors.push(e.name));
    await tab.route("**/*", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: page("") }),
    );
    await tab.goto("http://127.0.0.1:48710");
    await tab.evaluate(
      ({ themes, card }) => {
        window.__forYou = {
          themes,
          call: async (method) => {
            if (method.endsWith(".list"))
              return {
                cards: [card],
                waiting: 0,
                more: 0,
                unclear: 0,
                needDevice: 0,
                gap: null,
                observedAt: new Date().toISOString(),
              };
            if (method.endsWith(".finished")) return { items: [], gap: null };
            throw new Error("Unexpected host operation");
          },
        };
      },
      { themes: THEMES, card },
    );
    await tab.addScriptTag({ content: script });
    await tab
      .getByText(card.question, { exact: true })
      .first()
      .waitFor({ timeout: 5000 })
      .catch(() => errors.push("question"));
    await tab.evaluate(() => document.fonts.ready);
    const stats = await tab.evaluate(() => {
      const buttons = [...document.querySelectorAll('[role="button"],button,input,textarea')]
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      const overlaps = buttons.filter((b, i) =>
        buttons
          .slice(i + 1)
          .some(
            (a) =>
              Math.min(a.right, b.right) > Math.max(a.left, b.left) + 1 &&
              Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 1,
          ),
      ).length;
      const small = buttons
        .filter((b) => b.width < 47.99 || b.height < 47.99)
        .map((b) => [b.width, b.height]);
      const clip = [...document.querySelectorAll("#root *")].filter(
        (e) =>
          e.childElementCount === 0 &&
          e.textContent &&
          e.clientWidth > 0 &&
          (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1),
      ).length;
      return {
        buttons: buttons.length,
        small,
        overlaps,
        clip,
        side: document.documentElement.scrollWidth - innerWidth,
      };
    });
    console.log(width, height, JSON.stringify(stats), errors);
    if (
      !stats.buttons ||
      stats.small.length ||
      stats.overlaps ||
      stats.clip ||
      stats.side ||
      errors.length
    )
      process.exitCode = 1;
    await tab.screenshot({ path: path.join(output, "for-you-" + width + "x" + height + ".png") });
    await tab.close();
  }
} finally {
  await browser.close();
}
