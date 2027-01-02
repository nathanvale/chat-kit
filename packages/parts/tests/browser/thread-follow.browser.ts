import { describe, expect } from "bun:test";
import type { Page } from "playwright";
import {
  engines,
  inBrowser,
  openForEachTest,
  servedPage,
} from "../support/browser-test";

const styles =
  "body{margin:0}.thread{height:400px;overflow-y:auto}.thread:not([data-following='false']){overflow-anchor:none}.row{height:100px}";

const url = await servedPage({
  entry: new URL("./thread-follow.tsx", import.meta.url),
  title: "Thread",
  styles,
});

describe.each(engines)("a thread in %s", (_, launch) => {
  let page: Page;

  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const settled = () =>
    page.evaluate(
      () =>
        new Promise<void>((done) => {
          let left = 6;
          const next = () => {
            left -= 1;
            if (left === 0) done();
            else requestAnimationFrame(next);
          };
          requestAnimationFrame(next);
        }),
    );
  const fromEnd = () =>
    page
      .locator(".thread")
      .evaluate((box) => box.scrollHeight - box.scrollTop - box.clientHeight);
  const topOf = (id: string) =>
    page.locator(`#${id}`).evaluate((row) => row.getBoundingClientRect().top);
  const scrollUp = async (pixels: number) => {
    await page.locator(".thread").hover();
    await page.mouse.wheel(0, -pixels);
    await page.getByRole("button", { name: "Jump", exact: true }).waitFor();
    await settled();
  };

  openForEachTest(launch, url, async (opened) => {
    page = opened;
    await page.locator("#row-0").waitFor();
    await settled();
  });

  inBrowser("growing words and a late picture stay at the end", async () => {
    expect(await fromEnd()).toBeLessThanOrEqual(1);
    await press("Grow");
    await press("Picture");
    await press("Grow");
    await settled();
    expect(await fromEnd()).toBeLessThanOrEqual(1);
    expect(await page.locator("output").textContent()).toBe("seen");
  });

  inBrowser(
    "a person who scrolled away keeps their place until they jump back",
    async () => {
      await scrollUp(500);
      const before = await topOf("row-4");
      await press("Grow");
      await press("Picture");
      await settled();
      expect(await topOf("row-4")).toBe(before);
      expect(await page.locator("output").textContent()).toBe("fresh");
      await press("Jump");
      await page.waitForFunction(() => {
        const box = document.querySelector(".thread");
        return (
          box !== null &&
          box.scrollHeight - box.scrollTop - box.clientHeight <= 1
        );
      });
      expect(await page.locator("output").textContent()).toBe("seen");
    },
  );

  inBrowser("asking something returns to the end", async () => {
    await scrollUp(500);
    expect(await fromEnd()).toBeGreaterThan(60);
    await press("Ask");
    await settled();
    expect(await fromEnd()).toBeLessThanOrEqual(1);
  });

  const scrollUpAndPress = async (
    buttonName: string,
    expectedOutput: string,
  ) => {
    const before = await page.evaluate(
      (label) =>
        new Promise<number>((resolve, reject) => {
          requestAnimationFrame(() => {
            const box = document.querySelector(".thread");
            const button = [...document.querySelectorAll("button")].find(
              (entry) => entry.textContent === label,
            );
            const row = document.getElementById("row-2");
            if (
              !(box instanceof HTMLElement) ||
              !(button instanceof HTMLButtonElement) ||
              row === null
            ) {
              reject(new Error(`Missing thread, row-2, or ${label} button`));
              return;
            }
            box.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
            box.scrollTop = 200;
            const top = row.getBoundingClientRect().top;
            button.click();
            resolve(top);
          });
        }),
      buttonName,
    );
    await settled();
    expect(await topOf("row-2")).toBe(before);
    await page.getByRole("button", { name: "Jump", exact: true }).waitFor();
    expect(await page.locator("output").textContent()).toBe(expectedOutput);
  };

  inBrowser(
    "scrolling up in the same task as Grow keeps the row in view and shows Jump",
    async () => {
      await scrollUpAndPress("Grow", "fresh");
    },
  );

  inBrowser(
    "scrolling up in the same task as Picture keeps the row in view and shows Jump",
    async () => {
      await scrollUpAndPress("Picture", "seen");
    },
  );

  inBrowser(
    "small wheel steps up with Grow after each leave the end and show Jump",
    async () => {
      for (let step = 0; step < 8; step += 1) {
        await page.locator(".thread").hover();
        await page.mouse.wheel(0, -15);
        await press("Grow");
      }
      await page.getByRole("button", { name: "Jump", exact: true }).waitFor();
      await settled();
      expect(await fromEnd()).toBeGreaterThan(0);
    },
  );

  inBrowser("a reopened chat returns to the same row", async () => {
    await scrollUp(530);
    const saved = await page.evaluate(() =>
      sessionStorage.getItem("thread-place:chat"),
    );
    const row = saved?.split("|")[1] ?? "none";
    expect(row).toMatch(/^row-\d+$/);
    const before = await topOf(row);
    await page.evaluate((kept) => {
      const [, id, offset] = (kept ?? "").split("|");
      sessionStorage.setItem("thread-place:chat", ["0", id, offset].join("|"));
    }, saved);
    await page.reload();
    await page.locator("#row-0").waitFor();
    await settled();
    expect(Math.abs((await topOf(row)) - before)).toBeLessThanOrEqual(1);
  });

  inBrowser("a reopened chat keeps its place under StrictMode", async () => {
    await page.goto(`${url}?strict`);
    await page.locator("#row-0").waitFor();
    await settled();
    expect(await fromEnd()).toBeLessThanOrEqual(1);
    await scrollUp(530);
    const before = await topOf("row-4");
    await page.reload();
    await page.locator("#row-0").waitFor();
    await settled();
    expect(Math.abs((await topOf("row-4")) - before)).toBeLessThanOrEqual(1);
    await press("Ask");
    await settled();
    expect(await fromEnd()).toBeLessThanOrEqual(1);
  });

  inBrowser("the first send keeps focus in the moved box", async () => {
    await press("Clear");
    await press("Send");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("box");
    expect(
      await page
        .locator("form")
        .evaluate((form) => form.getAnimations().length),
    ).toBe(1);
  });

  inBrowser("a screen is narrow up to 62em and follows a resize", async () => {
    for (const [width, narrow] of [
      [992, "true"],
      [993, "false"],
      [390, "true"],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.locator(`main[data-narrow="${narrow}"]`).waitFor();
    }
  });
});
