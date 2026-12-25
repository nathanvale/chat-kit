import type { Page } from "playwright";
import type { SceneName } from "./scenes";

export type Fault = {
  readonly scene: SceneName;
  readonly plant: ((page: Page) => Promise<void>) | "leave the scene out";
};

async function plantStyle(page: Page, rule: string): Promise<void> {
  await page.evaluate((text) => {
    const planted = new CSSStyleSheet();
    planted.replaceSync(text);
    document.adoptedStyleSheets.push(planted);
  }, rule);
}

async function moveSendOnePixel(page: Page): Promise<void> {
  await plantStyle(page, ".send { translate: 1px 0 !important; }");
}

async function changeBoxOneColourStep(page: Page): Promise<void> {
  const seen = await page
    .locator(".box")
    .evaluate((box) => getComputedStyle(box).backgroundColor);
  const [red, green, blue] = [...seen.matchAll(/\d+/g)].map(Number);
  if (red === undefined || green === undefined || blue === undefined) {
    throw new Error(
      `The message box colour is ${seen}, which holds no red, green and blue. Repair: read the new colour form in src/faults.ts.`,
    );
  }
  const next = red === 0 ? 1 : red - 1;
  await plantStyle(
    page,
    `.box { background-color: rgb(${String(next)}, ${String(green)}, ${String(blue)}) !important; }`,
  );
}

async function changeSendLabel(page: Page): Promise<void> {
  await page
    .locator(".send")
    .evaluate((send) => send.setAttribute("aria-label", "Sent"));
}

async function changeOpenRowInk(page: Page): Promise<void> {
  await plantStyle(
    page,
    ".side-row[aria-current] { color: rgb(14, 13, 13) !important; }",
  );
}

async function changeOpenRowFill(page: Page): Promise<void> {
  await plantStyle(
    page,
    '.side-row[aria-current="true"] { background-color: rgb(0 0 0 / 0.09); }',
  );
}

async function underlineOpenRowWithTheFix(page: Page): Promise<void> {
  await plantStyle(
    page,
    '.side-row[aria-current="true"] { text-decoration: underline; }',
  );
}

const scene = "short-talk";
const openRow = "drawer-open";

export const faults = {
  "one pixel move": { scene, plant: moveSendOnePixel },
  "one colour step": { scene, plant: changeBoxOneColourStep },
  "one changed attribute": { scene, plant: changeSendLabel },
  "another ink in the open row": { scene: openRow, plant: changeOpenRowInk },
  "another fill in the open row": { scene: openRow, plant: changeOpenRowFill },
  "an underline that comes with the fix": {
    scene: openRow,
    plant: underlineOpenRowWithTheFix,
  },
  "one missing scene": { scene, plant: "leave the scene out" },
} as const satisfies Record<string, Fault>;
