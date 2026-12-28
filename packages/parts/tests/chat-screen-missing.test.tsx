import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import {
  type ChatConnection,
  type ChatSnapshot,
  ChatScreen,
  fakeConnection,
  Thread,
} from "../src";
import { type BrowserPage, browserPage } from "./support/browser-page";
import {
  gardenChat,
  reply,
  type SeedCard,
  words,
} from "./support/chat-messages";

const rerun =
  "rerun: bun run --cwd packages/parts test chat-screen-missing.test.tsx";

const gardenWords = {
  name: "Garden helper",
  greeting: "Hello",
  placeholder: "Ask about plants",
  working: "Having a look.",
  footnote: "Check the label.",
};

describe("a missing chat in the chat screen and thread", () => {
  let page: BrowserPage;
  let savedResizeObserver: typeof globalThis.ResizeObserver | undefined;

  beforeEach(async () => {
    page = await browserPage();
    savedResizeObserver = globalThis.ResizeObserver;
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });
    Object.defineProperty(page.window.HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value() {},
    });
  });

  afterEach(async () => {
    if (savedResizeObserver === undefined) {
      Reflect.deleteProperty(globalThis, "ResizeObserver");
    } else {
      Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        writable: true,
        value: savedResizeObserver,
      });
    }
    await page.close();
  });

  test(`B5: shows default and custom notice and New chat button, keeps messages and draft, and focuses box on click (${rerun})`, async () => {
    const held = Promise.withResolvers<void>();
    const firstSnapshot: ChatSnapshot<SeedCard> = {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [reply("r-1", words("r-1-w", "Ferns like shade."))],
    };
    const connection: ChatConnection<SeedCard> = {
      ...fakeConnection<SeedCard>({ replies: [], pace: 1 }),
      listChats: () => Promise.resolve([]),
      followChat: async function* () {
        yield firstSnapshot;
        await held.promise;
        yield "missing";
      },
    };

    await page.draw(
      <ChatScreen
        words={gardenWords}
        connection={connection}
        open="gone"
        drawCard={() => undefined}
      />,
    );
    const box = page.window.document.querySelector("textarea#message-box");
    if (!(box instanceof page.window.HTMLTextAreaElement)) {
      throw new Error(`No message box drawn. ${rerun}`);
    }
    const setValue = Object.getOwnPropertyDescriptor(
      page.window.HTMLTextAreaElement.prototype,
      "value",
    )?.set;
    await page.settle(() => {
      setValue?.call(box, "Draft question");
      box.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    });
    await page.settle(() => held.resolve());

    const notice = page.window.document.querySelector(".missing-chat .notice");
    expect(notice?.textContent, rerun).toBe("This chat can't be found.");
    expect(page.window.document.body.textContent, rerun).toContain(
      "Ferns like shade.",
    );
    expect(box.value, rerun).toBe("Draft question");

    const button = page.window.document.querySelector(
      ".missing-chat button.pill",
    );
    if (!(button instanceof page.window.HTMLButtonElement)) {
      throw new Error(`No New chat pill button drawn. ${rerun}`);
    }
    expect(button.textContent, rerun).toBe("New chat");

    await page.settle(() => button.click());
    expect(
      page.window.document.querySelector(".missing-chat") === null,
      rerun,
    ).toBe(true);
    expect(page.window.document.activeElement?.id, rerun).toBe("message-box");
  });

  test(`B5 custom words: uses missingChat and newChat from ChatWords (${rerun})`, async () => {
    const connection: ChatConnection<never> = {
      ...fakeConnection<never>({ replies: [], pace: 1 }),
      listChats: () => Promise.resolve([]),
      followChat: async function* () {
        yield "missing";
      },
    };
    await page.draw(
      <ChatScreen
        words={{
          ...gardenWords,
          missingChat: "That garden note was removed.",
          newChat: "Start fresh",
        }}
        connection={connection}
        open="gone"
        drawCard={() => undefined}
      />,
    );
    expect(
      page.window.document.querySelector(".missing-chat .notice")?.textContent,
      rerun,
    ).toBe("That garden note was removed.");
    expect(
      page.window.document.querySelector(".missing-chat button.pill")
        ?.textContent,
      rerun,
    ).toBe("Start fresh");
  });

  test(`B6: speaks the missing notice once through the status line (${rerun})`, async () => {
    const connection: ChatConnection<never> = {
      ...fakeConnection<never>({ replies: [], pace: 1 }),
      listChats: () => Promise.resolve([]),
      followChat: async function* () {
        yield "missing";
      },
    };
    await page.draw(
      <ChatScreen
        words={gardenWords}
        connection={connection}
        open="gone"
        drawCard={() => undefined}
      />,
    );
    const status = page.window.document.querySelector('p[role="status"]');
    expect(status?.textContent, rerun).toBe("This chat can't be found.");
  });

  test(`B7: leaving missing out of Thread changes nothing (${rerun})`, () => {
    const html = renderToString(
      <Thread
        chat={{ ...gardenChat([]), session: "gone" }}
        busy={false}
        draft=""
        words={gardenWords}
        onDraft={() => {}}
        onSend={() => {}}
        onAsk={() => {}}
        ideas={[]}
        drawCard={() => undefined}
      />,
    );
    expect(html, rerun).not.toContain("missing-chat");
    expect(html, rerun).not.toContain("This chat can't be found.");
  });
});
