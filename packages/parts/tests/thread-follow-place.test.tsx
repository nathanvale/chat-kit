import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { type ChatMessage, Thread } from "../src";
import {
  type BrowserPage,
  browserPage,
  installScrollSupport,
  type ScrollPage,
} from "./support/browser-page";
import {
  asked,
  gardenChat,
  gardenWords,
  reply,
  type SeedCard,
  words,
} from "./support/chat-messages";

const rerun =
  "rerun: bun run --cwd packages/parts test thread-follow-place.test.tsx";
const viewportHeight = 400;
const longestSettle = 600;

type PendingTimer = {
  readonly id: number;
  readonly due: number;
  readonly callback: () => void;
};

type WindowTimers = {
  readonly advance: (milliseconds: number) => void;
  readonly restore: () => void;
};

function installWindowTimers(page: BrowserPage): WindowTimers {
  const savedSetTimeout = Object.getOwnPropertyDescriptor(
    page.window,
    "setTimeout",
  );
  const savedClearTimeout = Object.getOwnPropertyDescriptor(
    page.window,
    "clearTimeout",
  );
  let now = 0;
  let nextId = 1;
  const pending = new Map<number, PendingTimer>();

  Object.defineProperty(page.window, "setTimeout", {
    configurable: true,
    writable: true,
    value(handler: (() => void) | string, delay = 0) {
      const id = nextId;
      nextId += 1;
      if (typeof handler === "function") {
        const wait = typeof delay === "number" && delay > 0 ? delay : 0;
        pending.set(id, {
          id,
          due: now + wait,
          callback: handler,
        });
      }
      return id;
    },
  });

  Object.defineProperty(page.window, "clearTimeout", {
    configurable: true,
    writable: true,
    value(id?: number) {
      if (typeof id === "number") pending.delete(id);
    },
  });

  return {
    advance: (milliseconds) => {
      now += milliseconds;
      for (;;) {
        let next: PendingTimer | null = null;
        for (const timer of pending.values()) {
          if (timer.due <= now && (next === null || timer.due < next.due)) {
            next = timer;
          }
        }
        if (next === null) break;
        pending.delete(next.id);
        next.callback();
      }
    },
    restore: () => {
      pending.clear();
      if (savedSetTimeout === undefined) {
        Reflect.deleteProperty(page.window, "setTimeout");
      } else {
        Object.defineProperty(page.window, "setTimeout", savedSetTimeout);
      }
      if (savedClearTimeout === undefined) {
        Reflect.deleteProperty(page.window, "clearTimeout");
      } else {
        Object.defineProperty(page.window, "clearTimeout", savedClearTimeout);
      }
    },
  };
}

function renderThread(
  session: string,
  messages: readonly ChatMessage<SeedCard>[],
) {
  const base = gardenChat(messages);
  return (
    <Thread
      chat={{
        ...base,
        id: session,
        session,
        state: "idle",
        step: null,
      }}
      busy={false}
      draft=""
      words={gardenWords}
      onDraft={() => {}}
      onSend={() => {}}
      onAsk={() => {}}
      ideas={[]}
      drawCard={() => undefined}
    />
  );
}

const initialMessages: readonly ChatMessage<SeedCard>[] = [
  asked("q-1", "What likes shade?"),
  reply("r-1", words("r-1-words", "Ferns and hostas grow well in shade.")),
];

describe("thread follow saved place wait", () => {
  let page: BrowserPage;
  let scroll: ScrollPage;
  let timers: WindowTimers;

  function threadBox() {
    const box = page.window.document.querySelector("section.thread");
    if (!(box instanceof page.window.HTMLElement)) {
      throw new Error(`No thread section drawn. ${rerun}`);
    }
    return box;
  }

  async function wheelScroll(box: ReturnType<typeof threadBox>, top: number) {
    box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
    box.scrollTop = top;
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });
  }

  beforeEach(async () => {
    page = await browserPage();
    scroll = installScrollSupport(page, {
      scrollHeight: 1000,
      clientHeight: viewportHeight,
    });
    timers = installWindowTimers(page);
  });

  afterEach(async () => {
    timers.restore();
    scroll.restore();
    await page.close();
  });

  test(`when a saved chat never grows tall enough, scrolling saves the new place only after the wait ends (${rerun})`, async () => {
    page.window.sessionStorage.setItem("thread-place:shade", "2000");
    await page.draw(renderThread("shade", initialMessages));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(600);

    await page.settle(() => {
      timers.advance(longestSettle - 1);
    });
    await wheelScroll(box, 200);
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("2000");

    await page.settle(() => {
      timers.advance(1);
    });
    await wheelScroll(box, 150);
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("150");
  });

  test(`opening another chat before the wait ends clears the timeout so nothing changes for the chat that was left (${rerun})`, async () => {
    page.window.sessionStorage.setItem("thread-place:shade", "2000");
    await page.draw(renderThread("shade", initialMessages));
    expect(threadBox().scrollTop, rerun).toBe(600);

    await page.draw(renderThread("fern", initialMessages));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(600);

    await page.settle(() => {
      timers.advance(longestSettle);
    });
    expect(box.scrollTop, rerun).toBe(600);
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("2000");

    await wheelScroll(box, 200);
    expect(page.window.sessionStorage.getItem("thread-place:fern"), rerun).toBe(
      "200",
    );
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("2000");
  });
});
