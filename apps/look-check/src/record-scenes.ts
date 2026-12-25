import { join } from "node:path";
import type { Browser, Page, PageScreenshotOptions } from "playwright";
import { type Control, controls, holdControl } from "./controls";
import { type SceneChoice, controlPath, scenePath } from "./choice";
import type { DeviceName, Theme } from "./devices";
import type { Fault } from "./faults";
import { sourcePicture } from "./fixed-colour";
import type { FixedOnPurpose } from "./fixed-on-purpose";
import {
  type Measurements,
  sceneParts,
  readMeasurements,
} from "./measurements";
import {
  type SceneBuild,
  buildDevice,
  buildScene,
  stillScene,
} from "./build-scene";
import type { SceneName } from "./scenes";
import type { SourceWords } from "./source-words";

const browsersAtOnce = 4;
const roomAroundAControl = 8;
const mostPictures = 6;

type Clip = NonNullable<PageScreenshotOptions["clip"]>;

type RecordScenesOptions = {
  readonly openBrowser: () => Promise<Browser>;
  readonly address: string;
  readonly out: string;
  readonly choice: SceneChoice;
  readonly only: ReadonlySet<string>;
  readonly words: SourceWords | undefined;
  readonly fault: Fault | undefined;
  readonly fixes: readonly FixedOnPurpose[];
};

export type Refusal = { readonly path: string; readonly reason: string };

type Desk = Omit<RecordScenesOptions, "openBrowser"> & {
  readonly browser: Browser;
  readonly refusals: Refusal[];
};

const picture = {
  type: "png",
  animations: "disabled",
  caret: "hide",
  scale: "device",
} as const;

async function takePicture(page: Page, clip?: Clip): Promise<Buffer> {
  const options = clip === undefined ? picture : { ...picture, clip };
  let before = await page.screenshot(options);
  for (let taken = 1; taken < mostPictures; taken += 1) {
    const now = await page.screenshot(options);
    if (now.equals(before)) return now;
    before = now;
  }
  throw new Error(
    `The page never drew the same picture twice in ${String(mostPictures)} tries. Repair: find what still moves in the scene and hold it still.`,
  );
}

async function saveMeasurements(
  path: string,
  { code, measured }: Measurements,
  glides: SceneBuild["glides"],
): Promise<void> {
  await Bun.write(`${path}.html.txt`, `${code.join("\n")}\n`);
  await Bun.write(
    `${path}.json`,
    `${JSON.stringify({ measured, glides }, null, 1)}\n`,
  );
}

async function orRefuse(
  refusals: Refusal[],
  paths: readonly string[],
  draw: () => Promise<readonly string[]>,
): Promise<void> {
  const reasons = await draw().catch((error: unknown) => [
    error instanceof Error ? error.message : String(error),
  ]);
  if (reasons.length === 0) return;
  const reason = reasons.join("; ");
  refusals.push(...paths.map((path) => ({ path, reason })));
}

async function recordScene(
  desk: Desk,
  scene: SceneName,
  device: DeviceName,
  theme: Theme,
): Promise<void> {
  const { browser, address, out, choice, only, words, fault, fixes } = desk;
  const sizes = choice.sizes.filter((size) =>
    only.has(scenePath(scene, device, theme, size)),
  );
  if (sizes.length === 0) return;
  const context = await buildDevice(browser, device, theme);
  try {
    for (const size of sizes) {
      const name = scenePath(scene, device, theme, size);
      await orRefuse(desk.refusals, [name], async () => {
        const opened = await buildScene(context, address, scene, size, words);
        const { page, glides, problems } = opened;
        if (fault?.scene === scene && typeof fault.plant === "function") {
          await fault.plant(page);
          await stillScene(page);
        }
        const path = join(out, name);
        await saveMeasurements(
          path,
          await page.evaluate(readMeasurements, [...sceneParts]),
          glides,
        );
        await Bun.write(
          `${path}.png`,
          await sourcePicture(page, scene, fixes, () => takePicture(page)),
        );
        await page.close();
        return problems;
      });
    }
  } finally {
    await context.close();
  }
}

async function clipAround(page: Page, selector: string): Promise<Clip> {
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) {
    throw new Error(
      `No control matches ${selector}. Repair: correct its line in src/controls.ts.`,
    );
  }
  const x = Math.max(0, Math.floor(box.x) - roomAroundAControl);
  const y = Math.max(0, Math.floor(box.y) - roomAroundAControl);
  return {
    x,
    y,
    width: Math.ceil(box.x + box.width) + roomAroundAControl - x,
    height: Math.ceil(box.y + box.height) + roomAroundAControl - y,
  };
}

async function recordControl(
  page: Page,
  { scene, selector, states }: Control,
  fixes: readonly FixedOnPurpose[],
  pathOf: (state: string) => string,
): Promise<void> {
  if ((await page.locator(selector).count()) === 0) {
    throw new Error(
      `No control matches ${selector}. Repair: correct its line in src/controls.ts, or draw it.`,
    );
  }
  let clip: Clip | null = null;
  for (const state of states) {
    await holdControl(page, selector, state);
    const around = (clip ??= await clipAround(page, selector));
    const measurements = await page.evaluate(readMeasurements, [
      selector,
      `${selector} textarea`,
      `${selector} .icon`,
    ]);
    await saveMeasurements(pathOf(state), { ...measurements, code: [] }, []);
    await Bun.write(
      `${pathOf(state)}.png`,
      await sourcePicture(page, scene, fixes, () => takePicture(page, around)),
    );
  }
}

async function recordControls(
  { browser, address, out, only, words, refusals, fixes }: Desk,
  scene: SceneName,
  device: DeviceName,
  theme: Theme,
): Promise<void> {
  const pathsOf = ({ name, states }: Control) =>
    states.map((state) => controlPath(name, device, theme, state));
  const here = controls.filter(
    (control) =>
      control.scene === scene &&
      control.devices.includes(device) &&
      pathsOf(control).some((path) => only.has(path)),
  );
  if (here.length === 0) return;
  const context = await buildDevice(browser, device, theme);
  try {
    await orRefuse(refusals, here.flatMap(pathsOf), async () => {
      const { page, problems } = await buildScene(
        context,
        address,
        scene,
        "standard",
        words,
      );
      for (const control of here) {
        await orRefuse(refusals, pathsOf(control), async () => {
          await recordControl(page, control, fixes, (state) =>
            join(out, controlPath(control.name, device, theme, state)),
          );
          return [];
        });
      }
      return problems;
    });
  } finally {
    await context.close();
  }
}

async function recordShare(
  desk: Desk,
  share: readonly ((desk: Desk) => Promise<void>)[],
): Promise<void> {
  for (const recordPart of share) await recordPart(desk);
}

async function openBrowsers(
  openBrowser: () => Promise<Browser>,
): Promise<readonly Browser[]> {
  const opened = await Promise.allSettled(
    Array.from({ length: browsersAtOnce }, openBrowser),
  );
  const browsers = opened.flatMap((each) =>
    each.status === "fulfilled" ? [each.value] : [],
  );
  const refused = opened.find((each) => each.status === "rejected");
  if (refused === undefined) return browsers;
  await Promise.all(browsers.map((browser) => browser.close()));
  throw refused.reason;
}

export async function recordScenes({
  openBrowser,
  ...options
}: RecordScenesOptions): Promise<{
  readonly chrome: string;
  readonly refusals: readonly Refusal[];
}> {
  const { choice, fault } = options;
  const leftOut = fault?.plant === "leave the scene out" ? fault.scene : null;
  const work = choice.scenes
    .filter((scene) => scene !== leftOut)
    .flatMap((scene) =>
      choice.devices.flatMap((device) =>
        choice.themes.flatMap((theme) => [
          (desk: Desk) => recordScene(desk, scene, device, theme),
          (desk: Desk) => recordControls(desk, scene, device, theme),
        ]),
      ),
    );
  const refusals: Refusal[] = [];
  const browsers = await openBrowsers(openBrowser);
  try {
    await Promise.all(
      browsers.map((browser, turn) =>
        recordShare(
          { ...options, browser, refusals },
          work.filter((_, place) => place % browsersAtOnce === turn),
        ),
      ),
    );
    const chrome = [
      ...new Set(browsers.map((browser) => browser.version())),
    ].join();
    return { chrome, refusals };
  } finally {
    await Promise.all(browsers.map((browser) => browser.close()));
  }
}
