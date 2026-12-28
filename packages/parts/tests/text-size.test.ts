import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { type TextSize, textSizeOf, useTextSize } from "../src";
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

  test(`a page the server drew in another size takes the saved size (${rerun})`, async () => {
    function Size() {
      const [size, choose] = useTextSize(key);
      return createElement(
        "button",
        {
          type: "button",
          "data-text-size": size,
          onClick: () => choose("larger"),
        },
        size,
      );
    }
    await page.close();
    const drawn = renderToString(createElement(Size));
    page = await browserPage();
    const { hydrateRoot } = await import("react-dom/client");
    document.cookie = `${key}=largest`;
    document.body.innerHTML = drawn;
    const complaints = spyOn(console, "error").mockImplementation(
      () => undefined,
    );
    const recovered: unknown[] = [];
    let leave: () => void = () => undefined;
    await page.settle(() => {
      const root = hydrateRoot(document.body, createElement(Size), {
        onRecoverableError: (error) => recovered.push(error),
      });
      leave = () => root.unmount();
    });
    const said = complaints.mock.calls.length;
    complaints.mockRestore();
    const button = document.querySelector("button");
    expect([said, recovered]).toEqual([0, []]);
    expect(button?.dataset["textSize"]).toBe("largest");
    await page.settle(() => button?.click());
    expect(button?.dataset["textSize"]).toBe("larger");
    await page.settle(leave);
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
