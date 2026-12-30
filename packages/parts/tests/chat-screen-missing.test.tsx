import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import {
  type ChatConnection,
  type ChatSnapshot,
  ChatScreen,
  fakeConnection,
  Thread,
} from "../src";
import {
  type BrowserPage,
  browserPage,
  installScrollSupport,
  type ScrollPage,
} from "./support/browser-page";
import {
  gardenChat,
  gardenWords,
  reply,
  type SeedCard,
  words,
} from "./support/chat-messages";
import { testClock } from "./support/test-clock";

const rerun =
  "rerun: bun run --cwd packages/parts test chat-screen-missing.test.tsx";

describe("a missing chat in the chat screen and thread", () => {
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
    const descriptor = Object.getOwnPropertyDescriptor(
      page.window.HTMLTextAreaElement.prototype,
      "value",
    );
    await page.settle(() => {
      descriptor?.set?.call(box, "Draft question");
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
    const connection = fakeConnection<never>({ replies: [], pace: 1 });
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
    const connection = fakeConnection<never>({ replies: [], pace: 1 });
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

  test(`B6: every opening of a missing chat speaks again, while staying on the same missing chat speaks once (${rerun})`, async () => {
    const alphaFirst = Promise.withResolvers<void>();
    let alphaOpened = 0;
    const connection: ChatConnection<never> = {
      ...fakeConnection<never>({ replies: [], pace: 1 }),
      listChats: () =>
        Promise.resolve([
          { session: "alpha", title: "Alpha" },
          { session: "beta", title: "Beta" },
        ]),
      followChat: async function* (session) {
        if (session === "alpha" && alphaOpened === 0) {
          alphaOpened += 1;
          await alphaFirst.promise;
        }
        yield "missing";
      },
    };

    await page.draw(
      <ChatScreen
        words={gardenWords}
        connection={connection}
        open="alpha"
        drawCard={() => undefined}
      />,
    );
    const status = page.window.document.querySelector('p[role="status"]');
    if (!(status instanceof page.window.HTMLElement)) {
      throw new Error(`No status line drawn. ${rerun}`);
    }
    const statusParent = status.parentElement;
    const spoken: string[] = [];
    const observer = new page.window.MutationObserver(() => {
      const text = status.textContent ?? "";
      if (text.length > 0) spoken.push(text);
    });
    observer.observe(status, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    const flush = () =>
      page.settle(
        () =>
          new Promise<void>((done) => {
            setTimeout(done, 150);
          }),
      );

    await page.settle(() => alphaFirst.resolve());
    await flush();

    const box = page.window.document.querySelector("textarea#message-box");
    if (!(box instanceof page.window.HTMLTextAreaElement)) {
      throw new Error(`No message box drawn. ${rerun}`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(
      page.window.HTMLTextAreaElement.prototype,
      "value",
    );
    await page.settle(() => {
      descriptor?.set?.call(box, "Still on alpha");
      box.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    });
    await flush();

    const findButton = (label: string) => {
      const button = [...page.window.document.querySelectorAll("button")].find(
        (candidate) => candidate.textContent?.trim() === label,
      );
      if (!(button instanceof page.window.HTMLButtonElement)) {
        throw new Error(`No button labelled ${label}. ${rerun}`);
      }
      return button;
    };

    await page.settle(() => findButton("Beta").click());
    await flush();
    await page.settle(() => findButton("New chat").click());
    await flush();
    await page.settle(() => findButton("Alpha").click());
    await flush();

    observer.disconnect();
    expect(spoken, rerun).toEqual([
      "This chat can't be found.",
      "This chat can't be found.",
      "This chat can't be found.",
    ]);
    expect(status.textContent, rerun).toBe("This chat can't be found.");
    expect(page.window.document.querySelector('p[role="status"]'), rerun).toBe(
      status,
    );
    expect(status.getAttribute("role"), rerun).toBe("status");
    expect(status.parentElement, rerun).toBe(statusParent);
  });

  test(`B8: sending into a missing chat fails and returns the message to the box (${rerun})`, async () => {
    const clock = testClock();
    const connection = fakeConnection<never>({ replies: [], pace: 1, clock });
    await page.draw(
      <ChatScreen
        words={gardenWords}
        connection={connection}
        open="gone"
        drawCard={() => undefined}
      />,
    );
    const box = page.window.document.querySelector("textarea#message-box");
    const form = box?.closest("form");
    if (
      !(box instanceof page.window.HTMLTextAreaElement) ||
      !(form instanceof page.window.HTMLFormElement)
    ) {
      throw new Error(`No message box form drawn. ${rerun}`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(
      page.window.HTMLTextAreaElement.prototype,
      "value",
    );
    await page.settle(() => {
      descriptor?.set?.call(box, "Try sending anyway");
      box.dispatchEvent(new page.window.Event("input", { bubbles: true }));
    });
    await page.settle(() => {
      form.dispatchEvent(
        new page.window.Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    await page.settle(() => clock.advance(10));
    expect(page.window.document.body.textContent, rerun).toContain(
      "This chat was not found.",
    );
    expect(box.value, rerun).toBe("Try sending anyway");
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
