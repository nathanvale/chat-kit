import { describe, expect, test } from "bun:test";
import {
  accessProblems,
  builtExample,
  builtFiles,
  drawnPicture,
  pictureSize,
  replyShown,
} from "./support/example-page";

const testMilliseconds = 60_000;

describe.each(["light", "dark"] as const)("the built Example, %s", (theme) => {
  const example = builtExample();

  test(
    "takes a person from a starter to a chosen idea and a quick reply",
    async () => {
      const { page, asked, errors } = await example.open(theme);
      const button = (name: string) => page.getByRole("button", { name });
      const quickReplies = page.getByRole("list", { name: "Quick replies" });
      const focused = () => page.evaluate(() => document.activeElement?.id);

      await page
        .getByRole("heading", { name: "What shall we grow?" })
        .waitFor();
      expect(await accessProblems(page)).toEqual([]);

      await button("Three easy things to grow").click();
      await replyShown(page);
      const ideas = page.locator(".idea-card");
      expect(await ideas.locator("h2").allTextContents()).toEqual([
        "Cherry tomatoes",
        "Basil",
        "Sunflowers",
      ]);
      expect(await accessProblems(page)).toEqual([]);

      await button("Pick this one Basil").click();
      await page.getByRole("heading", { name: "Basil" }).nth(1).waitFor();
      await quickReplies.waitFor();
      await replyShown(page);
      expect(await ideas.getByRole("button").allTextContents()).toEqual([
        "Pick this one Cherry tomatoes",
        "Chosen Basil",
        "Pick this one Sunflowers",
      ]);
      expect(await quickReplies.getByRole("button").allTextContents()).toEqual([
        "When do I start?",
        "How often do I water?",
        "Show me other ideas",
      ]);
      expect(await accessProblems(page)).toEqual([]);

      await button("When do I start?").focus();
      await page.keyboard.press("Enter");
      await page.locator(".asked", { hasText: "When do I start?" }).waitFor();
      expect(await quickReplies.count()).toBe(0);
      expect(await focused()).toBe("chat-title");
      await page
        .locator(".said", { hasText: "once the nights stay warm" })
        .waitFor();
      await replyShown(page);
      expect(await quickReplies.count()).toBe(1);
      expect(await focused()).toBe("chat-title");
      expect(await accessProblems(page)).toEqual([]);

      expect(errors).toEqual([]);
      expect(asked.filter((name) => !builtFiles.includes(name))).toEqual([]);
      expect(asked.some((name) => name.endsWith(".js"))).toBe(true);
      expect(asked.some((name) => name.endsWith(".css"))).toBe(true);
    },
    testMilliseconds,
  );

  test(
    "sends a drawn picture with no words",
    async () => {
      const { page, asked, errors } = await example.open(theme);
      const send = page.getByRole("button", { name: "Send" });
      const preview = page.locator(".picture-preview img");
      const sent = page.locator(".messages img");

      expect(await send.isDisabled()).toBe(true);
      await page.locator("input[type=file]").setInputFiles({
        name: "drawn.png",
        mimeType: "image/png",
        buffer: await drawnPicture(page, { width: 320, height: 200 }),
      });
      await preview.waitFor();
      expect(await pictureSize(preview)).toEqual([320, 200]);
      expect(await page.getByRole("textbox").inputValue()).toBe("");
      expect(await accessProblems(page)).toEqual([]);

      await send.click();
      await sent.waitFor();
      expect(await preview.count()).toBe(0);
      await page
        .locator(".said", { hasText: "Thank you for the picture." })
        .waitFor();
      await replyShown(page);
      expect(await sent.count()).toBe(1);
      expect(await pictureSize(sent)).toEqual([320, 200]);
      expect(await page.locator(".asked").allInnerTexts()).toEqual([""]);
      expect(await accessProblems(page)).toEqual([]);

      expect(errors).toEqual([]);
      expect(asked.filter((name) => !builtFiles.includes(name))).toEqual([]);
    },
    testMilliseconds,
  );
});
