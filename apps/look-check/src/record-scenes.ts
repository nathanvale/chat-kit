import { join } from "node:path";
import type { Browser, Page, PageScreenshotOptions } from "playwright";
import { controls, controlInState, controlWithoutState } from "./controls";
import {
  type DeviceName,
  type Theme,
  deviceNames,
  textSizes,
  themes,
} from "./devices";
import {
  type Measurements,
  sceneParts,
  readMeasurements,
} from "./measurements";
import { type SceneBuild, buildDevice, buildScene } from "./build-scene";
import { type SceneName, sceneNames } from "./scenes";

const browsersAtOnce = 4;
const roomAroundAControl = 8;
const mostPictures = 6;

type Clip = NonNullable<PageScreenshotOptions["clip"]>;

type Recording = {
  readonly openBrowser: () => Promise<Browser>;
  readonly address: string;
  readonly out: string;
};

type Desk = Omit<Recording, "openBrowser"> & { readonly browser: Browser };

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

function refuseProblems(scene: string, problems: readonly string[]): void {
  if (problems.length === 0) return;
  throw new Error(
    `The page of ${scene} reported: ${problems.join("; ")}. Repair: open the page with that scene and fix what it reports.`,
  );
}

async function recordScene(
  { browser, address, out }: Desk,
  scene: SceneName,
  device: DeviceName,
  theme: Theme,
): Promise<void> {
  const context = await buildDevice(browser, device, theme);
  try {
    for (const size of textSizes) {
      const opened = await buildScene(context, address, scene, size);
      const path = join(out, "scenes", scene, `${device}-${theme}-${size}`);
      await saveMeasurements(
        path,
        await opened.page.evaluate(readMeasurements, [...sceneParts]),
        opened.glides,
      );
      await Bun.write(`${path}.png`, await takePicture(opened.page));
      refuseProblems(scene, opened.problems);
      await opened.page.close();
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

async function recordControls(
  { browser, address, out }: Desk,
  scene: SceneName,
  device: DeviceName,
  theme: Theme,
): Promise<void> {
  const here = controls.filter(
    (control) => control.scene === scene && control.devices.includes(device),
  );
  if (here.length === 0) return;
  const context = await buildDevice(browser, device, theme);
  try {
    const { page, problems } = await buildScene(
      context,
      address,
      scene,
      "standard",
    );
    for (const { name, selector, states } of here) {
      let clip: Clip | null = null;
      for (const state of states) {
        await controlWithoutState(page);
        await controlInState(page, selector, state);
        clip ??= await clipAround(page, selector);
        const path = join(out, "controls", name, `${device}-${theme}-${state}`);
        const measurements = await page.evaluate(readMeasurements, [
          selector,
          `${selector} textarea`,
          `${selector} .icon`,
        ]);
        await saveMeasurements(path, { ...measurements, code: [] }, []);
        await Bun.write(`${path}.png`, await takePicture(page, clip));
      }
    }
    refuseProblems(scene, problems);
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

export async function recordScenes({
  openBrowser,
  address,
  out,
}: Recording): Promise<string> {
  const work = sceneNames.flatMap((scene) =>
    deviceNames.flatMap((device) =>
      themes.flatMap((theme) => [
        (desk: Desk) => recordScene(desk, scene, device, theme),
        (desk: Desk) => recordControls(desk, scene, device, theme),
      ]),
    ),
  );
  const browsers = await Promise.all(
    Array.from({ length: browsersAtOnce }, openBrowser),
  );
  try {
    await Promise.all(
      browsers.map((browser, turn) =>
        recordShare(
          { browser, address, out },
          work.filter((_, place) => place % browsersAtOnce === turn),
        ),
      ),
    );
    return [...new Set(browsers.map((browser) => browser.version()))].join();
  } finally {
    await Promise.all(browsers.map((browser) => browser.close()));
  }
}
