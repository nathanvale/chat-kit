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
  seedCard,
  words,
} from "./support/chat-messages";

const rerun = "rerun: bun run --cwd packages/parts test thread-follow.test.tsx";
const followSlack = 60;
const viewportHeight = 400;

type ThreadState = {
  readonly session: string | null;
  readonly messages: readonly ChatMessage<SeedCard>[];
  readonly state?: string;
  readonly step?: string | null;
  readonly missing?: { readonly onNew: () => void };
  readonly drawCard?: () => ReturnType<typeof gardenButton>;
};

function gardenButton() {
  return <button type="button">Inspect soil</button>;
}

function renderThread(state: ThreadState) {
  const base = gardenChat(state.messages);
  return (
    <Thread
      chat={{
        ...base,
        id: state.session ?? base.id,
        session: state.session,
        state: state.state ?? "working",
        step: state.step ?? null,
      }}
      busy={false}
      draft=""
      words={gardenWords}
      onDraft={() => {}}
      onSend={() => {}}
      onAsk={() => {}}
      ideas={[]}
      drawCard={state.drawCard ?? (() => undefined)}
      missing={state.missing}
    />
  );
}

const initialMessages: readonly ChatMessage<SeedCard>[] = [
  asked("q-1", "What likes shade?"),
  reply("r-1", words("r-1-words", "Ferns and hostas grow well in shade.")),
];

function jumpButton(page: BrowserPage) {
  const found = page.window.document.querySelector(
    'button[aria-label^="Jump"]',
  );
  return found instanceof page.window.HTMLButtonElement ? found : null;
}

describe("thread follow when growth arrives before a scroll report", () => {
  let page: BrowserPage;
  let scroll: ScrollPage;

  function threadBox() {
    const box = page.window.document.querySelector("section.thread");
    if (!(box instanceof page.window.HTMLElement)) {
      throw new Error(`No thread section drawn. ${rerun}`);
    }
    return box;
  }

  function wheelUp(box: ReturnType<typeof threadBox>, top: number) {
    box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
    box.scrollTop = top;
  }

  beforeEach(async () => {
    page = await browserPage();
    scroll = installScrollSupport(page, {
      scrollHeight: 1800,
      clientHeight: viewportHeight,
    });
  });

  afterEach(async () => {
    scroll.restore();
    await page.close();
  });

  test(`S1 & S2: growth effect keeps place, shows fresh Jump arrow and saves place (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    wheelUp(box, 400);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );

    expect(box.scrollTop, rerun).toBe(400);
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("400");
  });

  test(`S1 & S2: ResizeObserver keeps place, shows Jump arrow and saves place (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    wheelUp(box, 400);
    scroll.setHeight(2200);
    await page.settle(() => {
      scroll.notifyResize();
    });

    expect(box.scrollTop, rerun).toBe(400);
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the latest message",
    );
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("400");
  });

  test(`S3: a nudge up within followSlack before growth still follows (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 1400 - followSlack);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );

    expect(box.scrollTop, rerun).toBe(1800);
    expect(box.dataset.following, rerun).toBe("true");
    expect(jumpButton(page), rerun).toBeNull();
  });

  test(`S3: a move up one pixel past followSlack before growth stops following (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 1400 - followSlack - 1);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );

    expect(box.scrollTop, rerun).toBe(1400 - followSlack - 1);
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
  });

  test(`S3: a nudge up within followSlack before ResizeObserver still follows (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 1370);
    scroll.setHeight(2200);
    await page.settle(() => {
      scroll.notifyResize();
    });

    expect(box.scrollTop, rerun).toBe(1800);
    expect(box.dataset.following, rerun).toBe("true");
    expect(jumpButton(page), rerun).toBeNull();
  });

  test(`S4: a move up with no reader move still follows the end (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    box.scrollTop = 900;
    scroll.setHeight(2000);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );
    expect(box.scrollTop, rerun).toBe(1600);
    expect(box.dataset.following, rerun).toBe("true");

    scroll.setHeight(1500);
    box.scrollTop = 900;
    await page.settle(() => {
      scroll.notifyResize();
    });
    expect(box.scrollTop, rerun).toBe(1100);
    expect(box.dataset.following, rerun).toBe("true");
    expect(jumpButton(page), rerun).toBeNull();
  });

  test(`S5: several growths before one scroll report keep place and late report changes nothing (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 400);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );
    scroll.setHeight(2600);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "c" }),
    );
    scroll.setHeight(2900);
    await page.settle(() => {
      scroll.notifyResize();
    });
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.scrollTop, rerun).toBe(400);
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("400");
  });

  test(`S5: growth to the end then move up then second growth before any scroll report keeps place (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );
    expect(box.scrollTop, rerun).toBe(1800);

    wheelUp(box, 1400);
    scroll.setHeight(2600);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "c" }),
    );

    expect(box.scrollTop, rerun).toBe(1400);
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe("1400");
  });

  test(`S6: a new question and pressing Jump still go to the end (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 400);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );
    expect(box.dataset.following, rerun).toBe("false");

    scroll.setHeight(2600);
    await page.draw(
      renderThread({
        session: "shade",
        messages: [...initialMessages, asked("q-2", "What about mint?")],
        step: "c",
      }),
    );
    expect(box.scrollTop, rerun).toBe(2200);
    expect(box.dataset.following, rerun).toBe("true");
    expect(jumpButton(page), rerun).toBeNull();

    wheelUp(box, 400);
    scroll.setHeight(2800);
    await page.draw(
      renderThread({
        session: "shade",
        messages: [...initialMessages, asked("q-2", "What about mint?")],
        step: "d",
      }),
    );
    const jump = jumpButton(page);
    if (jump === null) throw new Error(`Expected Jump arrow. ${rerun}`);
    await page.settle(() => {
      jump.click();
    });
    expect(box.scrollTop, rerun).toBe(2400);
    expect(box.dataset.following, rerun).toBe("true");
    expect(jumpButton(page), rerun).toBeNull();
  });

  test(`S6: a smooth jump to the end is not broken off by growth during it (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 400);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );
    const jump = jumpButton(page);
    if (jump === null) throw new Error(`Expected Jump arrow. ${rerun}`);

    scroll.deferSmoothScroll(true);
    await page.settle(() => {
      jump.click();
    });
    expect(box.scrollTop, rerun).toBe(400);
    expect(box.dataset.following, rerun).toBe("true");

    box.scrollTop = 900;
    scroll.setHeight(2600);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "c" }),
    );
    expect(box.dataset.following, rerun).toBe("true");
    expect(box.scrollTop, rerun).toBe(2200);
    expect(jumpButton(page), rerun).toBeNull();
  });

  test(`S6: a scroll report part way through a smooth jump keeps following (${rerun})`, async () => {
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "a" }),
    );
    const box = threadBox();

    wheelUp(box, 400);
    scroll.setHeight(2200);
    await page.draw(
      renderThread({ session: "shade", messages: initialMessages, step: "b" }),
    );
    const jump = jumpButton(page);
    if (jump === null) throw new Error(`Expected Jump arrow. ${rerun}`);

    scroll.deferSmoothScroll(true);
    await page.settle(() => {
      jump.click();
    });
    box.scrollTop = 900;
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.dataset.following, rerun).toBe("true");
    expect(jumpButton(page), rerun).toBeNull();
  });

  test(`S2: growth without scroll movement does not show Jump or overwrite saved place (${rerun})`, async () => {
    const withCard: readonly ChatMessage<SeedCard>[] = [
      ...initialMessages,
      reply("r-2", seedCard("card-1", "Mint")),
    ];
    await page.draw(
      renderThread({
        session: "shade",
        messages: withCard,
        step: "a",
        drawCard: gardenButton,
      }),
    );
    const box = threadBox();
    const button = box.querySelector("button");
    if (!(button instanceof page.window.HTMLButtonElement)) {
      throw new Error(`No button inside thread. ${rerun}`);
    }

    await page.settle(() => {
      button.click();
    });
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page), rerun).toBeNull();

    scroll.setHeight(1830);
    await page.draw(
      renderThread({
        session: "shade",
        messages: withCard,
        step: "b",
        drawCard: gardenButton,
      }),
    );

    expect(
      jumpButton(page)?.getAttribute("aria-label") ?? null,
      rerun,
    ).toBeNull();
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBeNull();
  });

  test(`S7: restoring a saved place and showing a missing chat behave as today (${rerun})`, async () => {
    page.window.sessionStorage.setItem("thread-place:kept", "350");
    await page.draw(
      renderThread({
        session: "kept",
        messages: initialMessages,
        state: "idle",
      }),
    );
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(350);
    expect(box.dataset.following, rerun).toBe("false");
    expect(jumpButton(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the latest message",
    );

    await page.draw(
      renderThread({
        session: "gone",
        messages: [],
        state: "idle",
        missing: { onNew: () => {} },
      }),
    );
    expect(
      page.window.document.querySelector(".missing-chat") !== null,
      rerun,
    ).toBe(true);
  });
});
