import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  type ChatConnection,
  type ChatSnapshot,
  ChatScreen,
  fakeConnection,
} from "../src";
import {
  type BrowserPage,
  browserPage,
  installScrollSupport,
  type ScrollPage,
} from "./support/browser-page";
import {
  gardenWords,
  reply,
  type SeedCard,
  words,
} from "./support/chat-messages";

const rerun = "rerun: bun run --cwd packages/parts test chat-screen.test.tsx";
const retryNotice = "This message didn't send. Press Send to try again.";

function writeInBox(page: BrowserPage, value: string): HTMLTextAreaElement {
  const box = page.window.document.querySelector("textarea#message-box");
  if (!(box instanceof page.window.HTMLTextAreaElement)) {
    throw new Error(`No message box drawn. ${rerun}`);
  }
  const descriptor = Object.getOwnPropertyDescriptor(
    page.window.HTMLTextAreaElement.prototype,
    "value",
  );
  descriptor?.set?.call(box, value);
  box.dispatchEvent(new page.window.Event("input", { bubbles: true }));
  return box;
}

function submitBox(page: BrowserPage): void {
  const box = page.window.document.querySelector("textarea#message-box");
  const form = box?.closest("form");
  if (!(form instanceof page.window.HTMLFormElement)) {
    throw new Error(`No message box form drawn. ${rerun}`);
  }
  form.dispatchEvent(
    new page.window.Event("submit", { bubbles: true, cancelable: true }),
  );
}

describe("a chat screen with a returned failed message", () => {
  let page: BrowserPage;
  let scroll: ScrollPage;

  beforeEach(async () => {
    page = await browserPage();
    scroll = installScrollSupport(page);
  });

  afterEach(async () => {
    scroll.restore();
    await page.close();
  });

  test(`speaks the retry notice when a failed message returns after a newer message sends (${rerun})`, async () => {
    const firstSend = Promise.withResolvers<void>();
    const secondSend = Promise.withResolvers<void>();
    let sends = 0;
    const savedSnapshot: ChatSnapshot<SeedCard> = {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [reply("r-1", words("r-1-w", "Ferns like shade."))],
    };
    const connection: ChatConnection<SeedCard> = {
      ...fakeConnection<SeedCard>({ replies: [], pace: 1 }),
      listChats: () => Promise.resolve([{ session: "shade", title: "Shade" }]),
      followChat: async function* () {
        yield await Promise.resolve(savedSnapshot);
      },
      sendMessage: async () => {
        sends += 1;
        await (sends === 1 ? firstSend.promise : secondSend.promise);
      },
    };

    await page.draw(
      <ChatScreen
        words={gardenWords}
        connection={connection}
        open="shade"
        drawCard={() => undefined}
      />,
    );

    await page.settle(() => {
      writeInBox(page, "Is this leaf healthy?");
    });
    await page.settle(() => submitBox(page));
    await page.settle(() => {
      writeInBox(page, "How often do I water?");
    });
    await page.settle(() =>
      firstSend.reject(new Error("The message was not sent.")),
    );
    await page.settle(() => submitBox(page));
    await page.settle(() => secondSend.resolve());

    const box = page.window.document.querySelector("textarea#message-box");
    if (!(box instanceof page.window.HTMLTextAreaElement)) {
      throw new Error(`No message box drawn. ${rerun}`);
    }
    expect(box.value, rerun).toBe("Is this leaf healthy?");
    expect(
      page.window.document.querySelector(".dock .notice")?.textContent,
      rerun,
    ).toBe(retryNotice);
    expect(
      page.window.document.querySelector('p[role="status"]')?.textContent,
      rerun,
    ).toBe(retryNotice);
  });
});
