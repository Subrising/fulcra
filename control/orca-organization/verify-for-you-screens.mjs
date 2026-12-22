// For you: screenshots and measured checks in Chromium and WebKit. The real screen, made-up cards, no daemon.
// Usage: node verify-for-you-screens.mjs <tooling dir with react-native-web + playwright> <output dir> [name filter]
// FOR_YOU_PLAYWRIGHT names another folder with Playwright, for when its browsers are the installed ones.
// It fails on sideways scroll, clipped text, overlap, a control under 48 x 48, or a box that moves while media loads.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { bundleForYou, page as html, THEMES } from "./screens/for-you/bundle.mjs";
import { fixtureCards, fixtureFinished } from "./screens/for-you/fixtures.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const [tooling, out, only = ""] = process.argv.slice(2);
if (![tooling, out].every((p) => p && path.isAbsolute(p)))
  throw Error("Supply two absolute folders: the UI tooling and the output");
const work = path.join(root, "runtime", "for-you-media");
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(out, { recursive: true });

// ---------------------------------------------------------------- test media, made here
const make = (name, args) => {
  const file = path.join(work, name);
  if (!fs.existsSync(file)) execFileSync("ffmpeg", ["-v", "error", "-y", ...args, file]);
};
const scenes = {
  "wide-a": ["1280x720", "0x26404d", "0xd9a066", 100],
  "wide-b": ["1280x720", "0x3a1d3f", "0xe0703a", 40],
  "tall-a": ["540x960", "0x5e1623", "0xffb08f", 20],
  "tall-b": ["540x960", "0x16323a", "0x8fc7b5", 20],
};
for (const [name, [size, c0, c1, seconds]] of Object.entries(scenes)) {
  const input = [
    "-f",
    "lavfi",
    "-i",
    `gradients=s=${size}:c0=${c0}:c1=${c1}:speed=0.02:d=${seconds}:r=10`,
  ];
  const sound = ["-f", "lavfi", "-i", `sine=frequency=220:duration=${seconds}`, "-shortest"];
  make(`${name}.webm`, [
    ...input,
    ...sound,
    "-pix_fmt",
    "yuv420p",
    "-c:v",
    "libvpx",
    "-b:v",
    "200k",
    "-g",
    "20",
    "-c:a",
    "libopus",
  ]);
  make(`${name}.mp4`, [
    ...input,
    ...sound,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-g",
    "20",
    "-movflags",
    "+faststart",
    "-c:a",
    "aac",
  ]);
}
for (const [name, hz] of [
  ["sound-a", 330],
  ["sound-b", 440],
])
  make(`${name}.wav`, ["-f", "lavfi", "-i", `sine=frequency=${hz}:duration=12`, "-ar", "16000"]);
make("picture.png", [
  "-f",
  "lavfi",
  "-i",
  "gradients=s=900x1200:c0=0x5e1623:c1=0xf2e7d5:d=1:r=1",
  "-frames:v",
  "1",
]);

const TYPES = { webm: "video/webm", mp4: "video/mp4", wav: "audio/wav", png: "image/png" };
let bundle = "";
/** Milliseconds before the first byte of a media file: a slow network, for the layout-shift check. */
let mediaDelay = 0;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/") return res.setHeader("content-type", "text/html").end(html(""));
  const name = url.pathname.split("/").pop();
  // Playwright's Chromium has no H.264, so each engine gets a file that it can play.
  const chrome = /Chrome\//.test(req.headers["user-agent"] ?? "");
  const file = [`${name}.${chrome ? "webm" : "mp4"}`, `${name}.wav`, `${name}.png`]
    .map((f) => path.join(work, f))
    .find((f) => fs.existsSync(f));
  if (mediaDelay) await new Promise((r) => setTimeout(r, mediaDelay));
  if (!file) return res.writeHead(404).end();
  const size = fs.statSync(file).size;
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
  const from = range ? Number(range[1]) : 0,
    to = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  res.writeHead(range ? 206 : 200, {
    "content-type": TYPES[path.extname(file).slice(1)],
    "accept-ranges": "bytes",
    "content-length": to - from + 1,
    ...(range ? { "content-range": `bytes ${from}-${to}/${size}` } : {}),
  });
  fs.createReadStream(file, { start: from, end: to }).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const files = `${origin}/media`;
const cards = fixtureCards(files);
const some = [
  cards.decide,
  cards.do,
  cards.pickWide,
  cards.review,
  cards.pickTall,
  cards.pickSound,
  cards.link,
];

// ---------------------------------------------------------------- the scenes
const SCENES = {
  "pick-wide": { cards: [cards.pickWide, ...some.slice(0, 6)] },
  "pick-tall": { cards: [cards.pickTall, ...some.slice(0, 3)] },
  "pick-sound": { cards: [cards.pickSound, cards.decide] },
  review: { cards: [cards.review, ...some.slice(0, 5)] },
  "review-picture": { cards: [cards.reviewPicture, cards.decide] },
  "review-link": { cards: [cards.link, cards.decide] },
  decide: { cards: [cards.decide, cards.do] },
  do: { cards: [cards.do, cards.decide] },
  "review-page-and-clips": { cards: [cards.pages] },
  "review-sheet": { cards: [cards.sheet] },
  "review-four": { cards: [cards.four] },
  "picture-closer": { cards: [cards.sheet], act: "zoom" },
  "say-it": { cards: [cards.words], act: "sayIt" },
  "small-ones-left": { cards: [cards.small, cards.small2], wait: "for-you-small" },
  "small-ones": { cards: [cards.small, cards.small2], wait: "for-you-small", act: "small" },
  "one-card": { cards: [cards.decide] },
  longest: {
    cards: Array.from({ length: 12 }, (_, i) => ({ ...cards.longest, id: `longest-${i}` })),
  },
  "longest-pick": { cards: [cards.longestPick] },
  "broken-media": { cards: [cards.broken] },
  empty: { cards: [], wait: "for-you-result" },
  "nothing-finished": { cards: [], finished: [], wait: "for-you-finished" },
  offline: { cards: [cards.decide, cards.do], act: "answerOffline" },
  "undo-shown": { cards: [cards.decide, cards.do], act: "answer" },
  marking: { cards: [cards.review], act: "mark" },
  loading: { cards: null, wait: null },
  "cannot-connect": { cards: "fail", wait: null },
  "with-tabs": { cards: [cards.pickWide, cards.decide], tabs: true },
};
const SIZES = [
  [375, 812],
  [393, 852],
  [768, 1024],
  [1440, 900],
  [844, 390],
];

const hostScript = ({ scene, themes, finished }) => {
  const answered = new Set();
  const answers = (window.__answers = []);
  window.__undone = [];
  window.__online = true;
  window.__forYou = {
    themes,
    tabs: scene.tabs,
    call: async (name, input) => {
      if (name === "organization.for-you.list") {
        if (scene.cards === null) return new Promise(() => {});
        if (scene.cards === "fail" || !window.__online) throw new Error("no connection");
        return {
          cards: scene.cards.filter((c) => !answered.has(c.id)),
          more: 0,
          needDevice: 0,
          waiting: 0,
          unclear: 0,
          gap: null,
        };
      }
      if (!window.__online) throw new Error("no connection");
      if (name === "organization.for-you.answer") {
        answers.push(input);
        answered.add(input.cardId);
        return { ok: true, message: null };
      }
      if (name === "organization.for-you.undo") {
        window.__undone.push(input.id);
        answered.delete(answers.find((a) => a.id === input.id)?.cardId);
        return { ok: true, message: null };
      }
      if (name === "organization.for-you.deliver") {
        await new Promise((r) => setTimeout(r, 8200));
        return { delivered: 0, waiting: 0, unclear: 0 };
      }
      if (name === "organization.for-you.finished")
        return { items: scene.finished ?? finished, gap: null };
      throw new Error("Not in this page");
    },
  };
};

// ---------------------------------------------------------------- the measured checks (runs in the page)
const measure = () => {
  const root = document.querySelector('[data-testid="for-you"]');
  const faults = [];
  if (document.documentElement.scrollWidth > innerWidth) faults.push("the page scrolls sideways");
  const name = (e) =>
    (
      e.getAttribute("aria-label") ||
      e.textContent ||
      e.getAttribute("data-testid") ||
      e.tagName
    ).slice(0, 40);
  // The part of an element that a person can see, after every scrolling or clipping parent.
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    const box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let p = e.parentElement; p; p = p.parentElement) {
      if (
        getComputedStyle(p).overflowY === "visible" &&
        getComputedStyle(p).overflowX === "visible"
      )
        continue;
      const c = p.getBoundingClientRect();
      box.left = Math.max(box.left, c.left);
      box.top = Math.max(box.top, c.top);
      box.right = Math.min(box.right, c.right);
      box.bottom = Math.min(box.bottom, c.bottom);
    }
    return box.right - box.left > 1 && box.bottom - box.top > 1 ? box : null;
  };
  // Inside the closer picture, moving sideways is the point.
  const all = [...root.querySelectorAll("*")].filter(
    (e) => !e.closest('[data-testid="for-you-pan"]'),
  );
  for (const e of all) {
    const style = getComputedStyle(e);
    if (
      /auto|scroll/.test(style.overflowX) &&
      e.scrollWidth > e.clientWidth + 1 &&
      e.tagName !== "TEXTAREA"
    )
      faults.push(`sideways scroll in ${name(e)}`);
    const r = e.getBoundingClientRect();
    if (r.width && (r.right > innerWidth + 0.5 || r.left < -0.5))
      faults.push(`outside the screen: ${name(e)}`);
  }
  const texts = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
  for (const e of texts) {
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline")
      faults.push(`text too wide: ${name(e)}`);
    if (/hidden|clip/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2)
      faults.push(`text cut off: ${name(e)}`);
  }
  const controls = all.filter(
    (e) =>
      e.matches('button,[role="button"],input,textarea,a[href]') && e.getBoundingClientRect().width,
  );
  for (const e of controls) {
    const r = e.getBoundingClientRect();
    if (r.width < 47.5 || r.height < 47.5)
      faults.push(`control ${Math.round(r.width)}x${Math.round(r.height)}: ${name(e)}`);
  }
  const overlap = (list, what) => {
    const boxes = list.map((e) => [e, seen(e)]).filter(([, b]) => b);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, x] = boxes[i],
          [b, y] = boxes[j];
        if (a.contains(b) || b.contains(a)) continue;
        if (
          Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 &&
          Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1
        )
          faults.push(`${what} overlap: ${name(a)} / ${name(b)}`);
      }
  };
  overlap(controls, "controls");
  overlap(texts, "texts");
  return faults;
};
/** Where everything is. For broken media only the answers count: the message takes the place of the player. */
const boxes = (answersOnly) =>
  [
    ...document.querySelectorAll(
      answersOnly
        ? '[data-testid^="for-you-option"],[data-testid="for-you-neither"],[data-testid="for-you-question"]'
        : '[data-testid^="for-you"],[role="button"]',
    ),
  ].map((e) => {
    const r = e.getBoundingClientRect();
    return [
      e.getAttribute("data-testid") ?? e.getAttribute("aria-label"),
      r.x,
      r.y,
      r.width,
      r.height,
    ].join(" ");
  });

const playwright = createRequire(
  path.join(process.env.FOR_YOU_PLAYWRIGHT ?? tooling, "package.json"),
)("playwright");
bundle = await bundleForYou(tooling);
const failures = [],
  shots = [];
const ACTIONS = {
  zoom: async (p) => {
    await p.getByTestId("for-you-media").first().click();
    await p.getByTestId("for-you-picture").click({ position: { x: 20, y: 20 } });
  },
  sayIt: async (p) => {
    await p.getByTestId("for-you-option-tell").click();
    await p
      .getByTestId("for-you-words")
      .fill("It started with a paper lantern. Then came the harbour.");
  },
  small: async (p) => {
    await p.getByTestId("for-you-small").click();
    await p.getByText("Do we keep the old sign?").waitFor();
  },
  answer: async (p) => {
    await p.getByTestId("for-you-option-yes").click();
    await p.getByTestId("for-you-undo").waitFor();
  },
  answerOffline: async (p) => {
    await p.getByTestId("for-you-option-yes").waitFor();
    await p.evaluate(() => (window.__online = false));
    await p.getByTestId("for-you-option-yes").click();
    await p.getByText("No connection. 1 answer not sent yet.").waitFor();
  },
  mark: async (p) => {
    await seek(p, 95);
    await p.getByTestId("for-you-mark-moment").click();
    await p.getByTestId("for-you-mark-words").fill("The music is too loud here");
    await p.getByTestId("for-you-mark-keep").click();
    await p.getByTestId("for-you-mark-moment").click();
    await p.getByTestId("for-you-mark-words").fill("And the picture is dark");
  },
};
async function seek(p, seconds) {
  await p.waitForFunction(() => document.querySelector("video")?.readyState >= 1);
  await p
    .locator('input[type="range"]')
    .first()
    .evaluate((e, s) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, String(s));
      e.dispatchEvent(new Event("input", { bubbles: true }));
    }, seconds);
  await p.waitForFunction(
    (s) => Math.abs(document.querySelector("video").currentTime - s) < 1,
    seconds,
  );
}
async function open(browser, scene, { width, height, theme = "dark" }) {
  const touch = width < 1000;
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: theme,
    hasTouch: touch,
    deviceScaleFactor: width < 1000 ? 2 : 1,
  });
  const p = await context.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  await p.addInitScript(hostScript, { scene, themes: THEMES, finished: fixtureFinished(files) });
  p.start = async () => {
    await p.goto(origin);
    await p.addScriptTag({ content: bundle });
  };
  await p.start();
  return p;
}
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

// ---------------------------------------------------------------- what the screen does, step by step
async function behaviour(browser, engine) {
  const say = (ok, what) => check(ok, `${engine}: ${what}`);
  const phone = { width: 393, height: 852 };
  // One tap plays one and pauses the other.
  let p = await open(browser, { cards: [cards.pickWide] }, phone);
  await p.getByTestId("for-you-play").first().click();
  await p.waitForFunction(() => !document.querySelectorAll("video")[0].paused);
  await p.getByTestId("for-you-play").nth(1).click();
  await p.waitForFunction(() => !document.querySelectorAll("video")[1].paused);
  await p.waitForFunction(() => document.querySelectorAll("video")[0].paused, null, {
    timeout: 2000,
  });
  await p.getByTestId("for-you-neither").click();
  await p.waitForFunction(() => window.__answers.length === 1);
  say(
    (await p.evaluate(() => window.__answers[0].choice)) === "neither",
    "neither is not the answer",
  );
  await p.getByText("That's everything.").waitFor();
  await p.getByTestId("for-you-search").fill("story voices");
  await p.getByText("Story voices, second try").waitFor();
  await p.context().close();

  // The most important part: words at a time.
  p = await open(browser, { cards: [cards.review] }, phone);
  await ACTIONS.mark(p);
  await p.getByTestId("for-you-send-marks").click();
  await p.waitForFunction(() => window.__answers.length === 1);
  const marks = await p.evaluate(() => window.__answers[0].marks);
  say(
    marks.length === 2 &&
      marks[0].atSeconds === 95 &&
      marks[0].words === "The music is too loud here" &&
      marks[1].words === "And the picture is dark",
    `marks are wrong: ${JSON.stringify(marks)}`,
  );
  // Undo brings the question back with the notes.
  await p.getByTestId("for-you-undo").click();
  await p.getByText("The music is too loud here").waitFor();
  await p.waitForFunction(() => window.__undone.length === 1);
  await p.context().close();

  // Undo is there for 8 seconds, then it is gone and the question does not come back.
  p = await open(browser, { cards: [cards.decide, cards.do] }, phone);
  await p.getByTestId("for-you-option-yes").click();
  await p.getByText("Can you plug the grey drive").waitFor();
  await p.waitForTimeout(7000);
  say(await p.getByTestId("for-you-undo").isVisible(), "undo left before 8 seconds");
  await p.waitForTimeout(3000);
  say(!(await p.getByTestId("for-you-undo").isVisible()), "undo is still there after 10 seconds");
  say(
    !(await p.getByText("Do we start the second film").isVisible()),
    "an answered question came back",
  );
  await p.context().close();

  // Offline: the answer survives a reload and goes out once.
  p = await open(browser, { cards: [cards.decide, cards.do] }, phone);
  await ACTIONS.answerOffline(p);
  await p.addInitScript(() => (window.__online = false));
  await p.start();
  await p.getByText("No connection. 1 answer not sent yet.").waitFor();
  say(
    await p.getByText("Can you plug the grey drive").isVisible(),
    "the other cards are not there offline",
  );
  await p.evaluate(() => (window.__online = true));
  await p.waitForFunction(() => window.__answers.length === 1, null, { timeout: 12000 });
  await p.waitForTimeout(1500);
  say((await p.evaluate(() => window.__answers.length)) === 1, "an offline answer went out twice");
  await p.context().close();

  // Broken media: the card says so and can still be answered.
  p = await open(browser, { cards: [cards.broken] }, phone);
  await p.getByText("This video does not open here.").first().waitFor();
  await p.getByTestId("for-you-option-a").click();
  await p.waitForFunction(() => window.__answers.length === 1);
  await p.context().close();

  // An answer that needs words opens the text field, and the answer has both.
  p = await open(browser, { cards: [cards.words] }, phone);
  await ACTIONS.sayIt(p);
  say(
    (await p.evaluate(() => window.__answers.length)) === 0,
    "the answer went out before the words",
  );
  await p.getByTestId("for-you-send").click();
  await p.waitForFunction(() => window.__answers.length === 1);
  const said = await p.evaluate(() => window.__answers[0]);
  say(
    said.choice === "tell" && said.words.startsWith("It started"),
    "the words are not with the answer",
  );
  await p.context().close();

  // The picture comes closer at the place of the tap, moves, and the words can be written there.
  p = await open(browser, { cards: [cards.sheet] }, phone);
  await p.getByTestId("for-you-media").first().click();
  await p.waitForFunction(() => {
    const r = document.querySelector('[data-testid="for-you-picture"]').getBoundingClientRect();
    return Math.abs(r.width / r.height - 0.75) < 0.01;
  });
  const whole = await p.getByTestId("for-you-picture").boundingBox();
  await p
    .getByTestId("for-you-picture")
    .click({ position: { x: whole.width - 10, y: whole.height - 10 } });
  await p.waitForFunction(
    () => document.querySelector('[data-testid="for-you-pan"]').scrollTop > 100,
  );
  const near = await p.getByTestId("for-you-picture").boundingBox();
  say(near.width > whole.width * 2.4, "the picture did not come closer");
  say(
    await p.evaluate(() => document.querySelector('[data-testid="for-you-pan"]').scrollLeft > 100),
    "the picture is not at the place of the tap",
  );
  await p.getByTestId("for-you-say").click();
  await p.getByTestId("for-you-words").fill("3 and 7");
  await p.getByTestId("for-you-send").click();
  await p.waitForFunction(() => window.__answers[0]?.words === "3 and 7");
  await p.context().close();

  // The small ones wait until the person asks, and they can stop.
  p = await open(browser, { cards: [cards.small, cards.decide, cards.small2] }, phone);
  await p.getByText("1 thing needs you. About 1 minute.").waitFor();
  await p.getByTestId("for-you-option-yes").click();
  await p.getByText("That's everything important.").waitFor();
  await p.getByText("2 small ones, about 1 minute").click();
  await p.getByText("Do we keep the old sign?").waitFor();
  await p.getByTestId("for-you-undo").waitFor({ state: "detached", timeout: 12000 });
  await p.getByTestId("for-you-stop").click();
  await p.getByTestId("for-you-small").waitFor();
  await p.context().close();

  // Space on a focused button presses it once.
  p = await open(browser, { cards: [cards.review] }, { width: 1440, height: 900 });
  await p.waitForFunction(() => document.querySelector("video")?.readyState >= 1);
  await p.getByTestId("for-you-play").focus();
  await p.keyboard.press("Space");
  await p.waitForTimeout(500);
  say(
    !(await p.evaluate(() => document.querySelector("video").paused)),
    "Space on Play acts twice",
  );
  await p.context().close();

  // The computer keys, and no keys while a person writes.
  p = await open(browser, { cards: [cards.review, cards.decide] }, { width: 1440, height: 900 });
  await seek(p, 12);
  await p.keyboard.press("Space");
  await p.waitForFunction(() => !document.querySelector("video").paused);
  await p.keyboard.press("m");
  await p.getByTestId("for-you-mark-words").waitFor();
  say(
    await p.evaluate(() => document.querySelector("video").paused),
    "marking does not pause the film",
  );
  await p.getByTestId("for-you-mark-words").focus();
  await p.keyboard.type("1 mum");
  say(
    (await p.getByTestId("for-you-mark-words").inputValue()) === "1 mum",
    "keys act while a person writes",
  );
  say((await p.evaluate(() => window.__answers.length)) === 0, "a typed 1 chose an answer");
  await p.getByTestId("for-you-mark-keep").click();
  await p.keyboard.press("2");
  await p.getByText("Do we start the second film").waitFor();
  await p.keyboard.press("u");
  await p.getByText("Is the film ready").waitFor();
  say(
    (await p.evaluate(() => window.__answers[0]?.choice)) === "fix",
    "key 2 is not the second answer",
  );
  await p.context().close();
}

for (const engine of ["chromium", "webkit"]) {
  const browser = await playwright[engine].launch();
  const jobs = [];
  for (const [name, scene] of Object.entries(SCENES))
    for (const [width, height] of SIZES)
      for (const theme of ["dark", "light"])
        if (!only || `${engine} ${name} ${width}`.includes(only))
          jobs.push(async () => {
            const id = `${name}-${width}x${height}-${theme}-${engine}`;
            const p = await open(browser, scene, { width, height, theme });
            try {
              const wait = scene.wait === undefined ? "for-you-card" : scene.wait;
              if (wait) await p.getByTestId(wait).first().waitFor({ timeout: 15000 });
              else await p.waitForTimeout(400);
              const before = await p.evaluate(boxes, name === "broken-media");
              await p.waitForTimeout(700);
              const after = await p.evaluate(boxes, name === "broken-media");
              if (JSON.stringify(before) !== JSON.stringify(after))
                failures.push(
                  `${id}: a box moved: ${after
                    .filter((b) => !before.includes(b))
                    .slice(0, 3)
                    .join(" | ")}`,
                );
              if (scene.act) await ACTIONS[scene.act](p);
              for (const fault of new Set(await p.evaluate(measure)))
                failures.push(`${id}: ${fault}`);
              for (const e of p.errors) failures.push(`${id}: ${e}`);
              await p.screenshot({ path: path.join(out, `${id}.png`) });
              shots.push(id);
              // The end of a long card, too.
              const scrolls = await p.evaluate(() => {
                const s = document.querySelector('[data-testid="for-you-scroll"]');
                if (!s || s.scrollHeight <= s.clientHeight + 4) return false;
                s.scrollTop = s.scrollHeight;
                return true;
              });
              if (scrolls) {
                for (const fault of new Set(await p.evaluate(measure)))
                  failures.push(`${id} end: ${fault}`);
                await p.screenshot({ path: path.join(out, `${id}-end.png`) });
              }
            } catch (e) {
              failures.push(`${id}: ${e.message.split("\n")[0]}`);
            } finally {
              await p.context().close();
            }
          });
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let job; (job = jobs.shift()); ) await job();
    }),
  );
  if (!only || only === "behaviour") {
    await behaviour(browser, engine).catch((e) =>
      failures.push(
        `${engine} behaviour: ${e.message.split("\n").slice(0, 3).join(" ")} ${/verify-for-you-screens\.mjs:(\d+)/.exec(e.stack)?.[0] ?? ""}`,
      ),
    );
    // A slow network: the card is there before the media, and nothing moves when the media comes.
    mediaDelay = 3500;
    for (const name of ["pick-wide", "pick-tall", "review", "review-picture", "broken-media"])
      for (const [width, height] of [SIZES[1], SIZES[4]]) {
        const p = await open(browser, SCENES[name], { width, height });
        await p.getByTestId("for-you-card").waitFor({ timeout: 15000 });
        const before = await p.evaluate(boxes, name === "broken-media");
        const late = await p.evaluate(() =>
          [...document.querySelectorAll("video,img")].some((m) =>
            m.tagName === "IMG" ? !m.complete : m.readyState === 0,
          ),
        );
        await p.waitForTimeout(5500);
        const after = await p.evaluate(boxes, name === "broken-media");
        const moved = after.filter((b) => !before.includes(b));
        check(
          moved.length === 0,
          `${engine} slow ${name} ${width}: moved ${moved.slice(0, 2).join(" | ")}`,
        );
        if (!late && name !== "review-picture")
          failures.push(
            `${engine} slow ${name} ${width}: the media was not late, so this check proves nothing`,
          );
        await p.context().close();
      }
    mediaDelay = 0;
  }
  await browser.close();
}
server.close();
server.closeAllConnections();
fs.writeFileSync(
  path.join(out, "RESULT.json"),
  `${JSON.stringify({ at: new Date().toISOString(), filter: only || null, shots: shots.length, failures }, null, 2)}\n`,
);
console.log(`${shots.length} screens, ${failures.length} failures`);
for (const f of failures.slice(0, 80)) console.log(`- ${f}`);
if (failures.length) process.exitCode = 1;
