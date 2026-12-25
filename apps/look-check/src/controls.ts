import type { Page } from "playwright";
import { type DeviceName, deviceNames } from "./devices";
import { stillScene } from "./build-scene";
import type { SceneName } from "./scenes";

type ControlState = "rest" | "hover" | "press" | "focus";

export type Control = {
  readonly name: string;
  readonly scene: SceneName;
  readonly selector: string;
  readonly states: readonly ControlState[];
  readonly devices: readonly DeviceName[];
};

const everyState = ["rest", "hover", "focus", "press"] as const;
const narrow = ["phone", "tablet-upright"] as const;
const wide = ["tablet-sideways", "desktop"] as const;

export const controls: readonly Control[] = [
  {
    name: "skip-link",
    scene: "empty",
    selector: ".skip",
    states: ["focus"],
    devices: deviceNames,
  },
  {
    name: "chats-button",
    scene: "empty",
    selector: ".top .icon-button",
    states: everyState,
    devices: narrow,
  },
  {
    name: "chosen-text-size",
    scene: "empty",
    selector: ".text-size button:nth-child(1)",
    states: everyState,
    devices: deviceNames,
  },
  {
    name: "other-text-size",
    scene: "empty",
    selector: ".text-size button:nth-child(3)",
    states: everyState,
    devices: deviceNames,
  },
  {
    name: "new-chat-button",
    scene: "short-talk",
    selector: ".side-top .icon-button",
    states: everyState,
    devices: wide,
  },
  {
    name: "row-above-the-list",
    scene: "short-talk",
    selector: ".side-nav > .side-row",
    states: everyState,
    devices: wide,
  },
  {
    name: "chosen-chat-row",
    scene: "short-talk",
    selector: ".side-row[aria-current]",
    states: everyState,
    devices: wide,
  },
  {
    name: "other-chat-row",
    scene: "short-talk",
    selector: ".side-list li:last-child .side-row",
    states: everyState,
    devices: wide,
  },
  {
    name: "idea",
    scene: "empty",
    selector: ".idea",
    states: everyState,
    devices: deviceNames,
  },
  {
    name: "message-box",
    scene: "short-talk",
    selector: ".box",
    states: everyState,
    devices: deviceNames,
  },
  {
    name: "send",
    scene: "writing",
    selector: ".send",
    states: everyState,
    devices: deviceNames,
  },
  {
    name: "send-disabled",
    scene: "short-talk",
    selector: ".send",
    states: ["rest", "hover", "press"],
    devices: deviceNames,
  },
  {
    name: "jump-arrow",
    scene: "long-scrolled-up",
    selector: ".jump-to-latest",
    states: everyState,
    devices: deviceNames,
  },
  {
    name: "jump-arrow-for-a-new-reply",
    scene: "long-with-a-new-reply",
    selector: ".jump-to-latest",
    states: everyState,
    devices: deviceNames,
  },
];

const quietCorner = { x: 1, y: 1 };

async function focusByKeyboard(page: Page, selector: string): Promise<void> {
  await page.keyboard.press("Tab");
  await page.evaluate((wanted) => {
    const control = document.querySelector<HTMLElement>(wanted);
    const inner = control?.matches("form")
      ? control.querySelector("textarea")
      : control;
    inner?.focus({ preventScroll: true });
  }, selector);
}

async function letGoOfControls(page: Page): Promise<void> {
  await page.mouse.move(quietCorner.x, quietCorner.y);
  await page.mouse.up();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await stillScene(page);
}

export async function holdControl(
  page: Page,
  selector: string,
  state: ControlState,
): Promise<void> {
  await letGoOfControls(page);
  const control = page.locator(selector).first();
  if (state === "focus") await focusByKeyboard(page, selector);
  if (state === "hover" || state === "press") {
    await control.hover({ force: true });
  }
  if (state === "press") await page.mouse.down();
  await stillScene(page);
}
