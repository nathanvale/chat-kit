import { expect, test } from "bun:test";
import { type Browser, chromium } from "playwright";
import { recordScenes } from "../src/record-scenes";

const rerun = "rerun: bun run --cwd apps/look-check test record-scenes.test.ts";

test("when one browser cannot open, the others are closed", async () => {
  const opened: Browser[] = [];
  let asked = 0;
  const openBrowser = async () => {
    asked += 1;
    if (asked === 2) throw new Error("No second browser.");
    const browser = await chromium.launch({ channel: "chrome" });
    opened.push(browser);
    return browser;
  };
  try {
    const recorded = recordScenes({
      openBrowser,
      address: "http://localhost/",
      out: "",
      choice: { scenes: [], devices: [], themes: [], sizes: [] },
      only: new Set(),
      words: undefined,
      fault: undefined,
      fixes: [],
    });
    const refusal: unknown = await recorded.then(
      () => null,
      (error: unknown) => error,
    );
    expect(refusal, rerun).toEqual(new Error("No second browser."));
    expect(
      opened.map((browser) => browser.isConnected()),
      rerun,
    ).toEqual([false, false, false]);
  } finally {
    await Promise.all(opened.map((browser) => browser.close()));
  }
}, 30_000);
