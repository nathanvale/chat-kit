import type { Browser, BrowserContext, Page } from "playwright";
import {
  type DeviceName,
  type TextSizeName,
  type Theme,
  devices,
} from "./devices";
import type { SceneName } from "./scenes";
import type { SourceWords } from "./source-words";

type Glide = {
  readonly on: string;
  readonly timing: unknown;
  readonly frames: unknown;
};

const typedQuestion = "How do I get the soil ready?";
const typedDraft = "First line about ferns\nSecond line about mint";
const streamedFrames = 40;
const frameMilliseconds = 16;

export function buildDevice(
  browser: Browser,
  device: DeviceName,
  theme: Theme,
): Promise<BrowserContext> {
  const { width, height, density } = devices[device];
  return browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: density,
    colorScheme: theme,
    reducedMotion: "no-preference",
    locale: "en-AU",
    timezoneId: "Australia/Melbourne",
  });
}

async function nextFrame(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const watch = new ResizeObserver(() => {
          watch.disconnect();
          resolve();
        });
        watch.observe(document.documentElement);
      }),
  );
}

async function passTime(page: Page, milliseconds: number): Promise<void> {
  await nextFrame(page);
  await page.clock.runFor(milliseconds);
  await nextFrame(page);
}

async function startAtAFrame(page: Page): Promise<void> {
  const early = await page.evaluate(
    (frame) => frame - (performance.now() % frame),
    frameMilliseconds,
  );
  await passTime(page, early);
}

async function settle(page: Page): Promise<void> {
  for (let turn = 0; turn < 5; turn += 1) await passTime(page, 400);
  await stillScene(page);
}

function holdMotionStill(): void {
  window.holdStill = new CSSStyleSheet();
  window.holdStill.replaceSync(
    "*, ::before, ::after { transition: none !important; animation: none !important; }",
  );
  document.adoptedStyleSheets = [window.holdStill];
}

export async function stillScene(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await nextFrame(page);
}

async function showNextSnapshot(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.showNextSnapshot();
  });
  await nextFrame(page);
}

async function send(page: Page): Promise<readonly Glide[]> {
  await page.locator(".box textarea").fill(typedQuestion);
  return page.evaluate(() => {
    document.querySelector<HTMLFormElement>("form.box")?.requestSubmit();
    return document.getAnimations().map((motion) => {
      const { effect } = motion;
      const glide = {
        on:
          effect instanceof KeyframeEffect
            ? (effect.target?.getAttribute("class") ?? "")
            : "",
        timing: effect?.getTiming(),
        frames: effect instanceof KeyframeEffect ? effect.getKeyframes() : null,
      };
      motion.finish();
      return glide;
    });
  });
}

async function scrollToMiddle(page: Page): Promise<void> {
  await page.evaluate(() => {
    const thread = document.querySelector(".thread");
    if (thread === null) return;
    thread.scrollTop = Math.round(
      (thread.scrollHeight - thread.clientHeight) / 2,
    );
  });
  await nextFrame(page);
}

async function openDrawer(page: Page): Promise<void> {
  const button = page.locator(".top .icon-button");
  if (!(await button.isVisible())) return;
  await button.click();
  await page.mouse.move(1, 1);
}

type Act = (page: Page) => Promise<readonly Glide[] | void>;

const acts: Partial<Record<SceneName, Act>> = {
  writing: (page) => page.locator(".box textarea").fill(typedDraft),
  sending: send,
  "first-send": send,
  failed: send,
  "long-scrolled-up": scrollToMiddle,
  "long-with-a-new-reply": async (page) => {
    await scrollToMiddle(page);
    await showNextSnapshot(page);
    for (let turn = 0; turn < 10; turn += 1) await passTime(page, 400);
  },
  "drawer-open": openDrawer,
  "many-chats": openDrawer,
};

export type SceneBuild = {
  readonly page: Page;
  readonly problems: readonly string[];
  readonly glides: readonly Glide[];
};

export async function buildScene(
  context: BrowserContext,
  address: string,
  scene: SceneName,
  size: TextSizeName,
  words?: SourceWords,
): Promise<SceneBuild> {
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await page.clock.install({ time: new Date("2026-01-05T09:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-05T09:00:01Z"));
  await page.addInitScript(holdMotionStill);
  if (words !== undefined) {
    await page.addInitScript((given) => {
      window.sourceWords = given;
    }, words);
  }
  await page.goto(`${address}?scene=${scene}&size=${size}`);
  for (let turn = 0; turn < 5; turn += 1) await passTime(page, 400);
  const reader = page.locator(".reader");
  await reader.waitFor({ timeout: 2_000 }).catch(() => {
    throw new Error(
      `Nothing was drawn. The page reported: ${problems.join("; ") || "nothing"}.`,
    );
  });
  if (scene === "streaming") {
    await startAtAFrame(page);
    await showNextSnapshot(page);
    for (let frame = 0; frame < streamedFrames; frame += 1) {
      await passTime(page, frameMilliseconds);
    }
    await stillScene(page);
    return { page, problems, glides: [] };
  }
  const glides = await acts[scene]?.(page);
  await settle(page);
  return { page, problems, glides: glides ?? [] };
}
