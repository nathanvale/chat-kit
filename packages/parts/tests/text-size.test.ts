import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createElement } from "react";
import { type TextSize, useTextSize } from "../src";
import { textSizeOf } from "../src/behaviour/text-size";
import { type BrowserPage, browserPage } from "./support/browser-page";

const rerun = "rerun: bun run --cwd packages/parts test text-size.test.ts";
const key = "garden.text-size";

describe("text size", () => {
  let page: BrowserPage;
  beforeEach(async () => {
    page = await browserPage();
  });
  afterEach(() => page.close());

  async function sizeShown(sent?: TextSize) {
    function Size() {
      const [size, choose] = useTextSize(key, sent);
      return createElement(
        "button",
        { type: "button", onClick: () => choose("largest") },
        size,
      );
    }
    await page.draw(createElement(Size));
    return () => document.querySelector("button")?.textContent;
  }

  test(`the saved cookie wins over the size the server sent (${rerun})`, async () => {
    document.cookie = `other-${key}=largest`;
    document.cookie = `${key}=larger`;
    const shown = await sizeShown("largest");
    expect(shown()).toBe("larger");
  });

  test(`without a cookie the size the server sent shows, else standard (${rerun})`, async () => {
    expect((await sizeShown("larger"))()).toBe("larger");
    await page.close();
    page = await browserPage();
    expect((await sizeShown())()).toBe("standard");
  });

  test(`choosing a size shows it and saves it in the project's cookie (${rerun})`, async () => {
    const shown = await sizeShown();
    await page.settle(() => {
      document.querySelector("button")?.click();
    });
    expect(shown()).toBe("largest");
    expect(document.cookie).toBe(`${key}=largest`);
  });

  test(`a size kept in the old storage moves to the cookie once (${rerun})`, async () => {
    window.localStorage.setItem(key, "larger");
    const shown = await sizeShown();
    expect(shown()).toBe("larger");
    expect(document.cookie).toBe(`${key}=larger`);
  });

  test(`the old storage never replaces a size already in the cookie (${rerun})`, async () => {
    window.localStorage.setItem(key, "larger");
    document.cookie = `${key}=largest`;
    const shown = await sizeShown();
    expect(shown()).toBe("largest");
    expect(document.cookie).toBe(`${key}=largest`);
  });

  test(`a value that is not a size reads as standard (${rerun})`, () => {
    expect(
      ["larger", "largest", "standard", "huge", "", null, undefined].map(
        textSizeOf,
      ),
    ).toEqual([
      "larger",
      "largest",
      "standard",
      "standard",
      "standard",
      "standard",
      "standard",
    ]);
  });
});
