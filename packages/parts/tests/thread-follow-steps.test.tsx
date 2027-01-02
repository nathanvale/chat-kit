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

const rerun =
  "rerun: bun run --cwd packages/parts test thread-follow-steps.test.tsx";
const viewportHeight = 400;

function renderThread(
  messages: readonly ChatMessage<SeedCard>[],
  step: string,
  drawCard?: () => ReturnType<typeof gardenButton>,
) {
  const base = gardenChat(messages);
  return (
    <Thread
      chat={{
        ...base,
        id: "shade",
        session: "shade",
        state: "working",
        step,
      }}
      busy={false}
      draft=""
      words={gardenWords}
      onDraft={() => {}}
      onSend={() => {}}
      onAsk={() => {}}
      ideas={[]}
      drawCard={drawCard ?? (() => undefined)}
    />
  );
}

function gardenButton() {
  return <button type="button">Inspect soil</button>;
}

const initialMessages: readonly ChatMessage<SeedCard>[] = [
  asked("q-1", "What likes shade?"),
  reply("r-1", words("r-1-words", "Ferns and hostas grow well in shade.")),
];

function jumpArrow(page: BrowserPage) {
  const found = page.window.document.querySelector(
    'button[aria-label^="Jump"]',
  );
  return found instanceof page.window.HTMLButtonElement ? found : null;
}

describe("thread follow small steps, taller viewport and base rules", () => {
  let page: BrowserPage;
  let scroll: ScrollPage;

  function threadBox() {
    const box = page.window.document.querySelector("section.thread");
    if (!(box instanceof page.window.HTMLElement)) {
      throw new Error(`No thread section drawn. ${rerun}`);
    }
    return box;
  }

  function wheelStep(box: ReturnType<typeof threadBox>, delta: number) {
    box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
    box.scrollTop = Math.max(0, box.scrollTop + delta);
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

  test(`S8: five steps of 15px with a growth after each leaves the end (${rerun})`, async () => {
    let height = 1800;
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    for (let step = 1; step <= 4; step += 1) {
      wheelStep(box, -15);
      height += 200;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `step-${String(step)}`));
      expect(box.dataset.following, rerun).toBe("true");
      expect(box.scrollTop, rerun).toBe(height - viewportHeight);
    }

    const expectedTop = box.scrollTop - 15;
    wheelStep(box, -15);
    height += 200;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "step-5"));

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(expectedTop);
    expect(jumpArrow(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
    expect(
      page.window.sessionStorage.getItem("thread-place:shade"),
      rerun,
    ).toBe(String(expectedTop));
  });

  test(`S8: five steps of 15px with a scroll report before each growth leaves the end (${rerun})`, async () => {
    let height = 1800;
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();

    for (let step = 1; step <= 4; step += 1) {
      wheelStep(box, -15);
      await page.settle(() => {
        box.dispatchEvent(new page.window.Event("scroll"));
      });
      height += 200;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `step-${String(step)}`));
      expect(box.dataset.following, rerun).toBe("true");
      expect(box.scrollTop, rerun).toBe(height - viewportHeight);
    }

    const expectedTop = box.scrollTop - 15;
    wheelStep(box, -15);
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    height += 200;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "step-5"));

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(expectedTop);
    expect(jumpArrow(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
  });

  test(`S8: steps with more than a second between them do not add up (${rerun})`, async () => {
    let height = 1800;
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();

    for (let step = 1; step <= 6; step += 1) {
      if (step > 1) scroll.advance(1100);
      wheelStep(box, -15);
      height += 200;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `step-${String(step)}`));
      expect(box.dataset.following, rerun).toBe("true");
      expect(box.scrollTop, rerun).toBe(height - viewportHeight);
    }
    expect(jumpArrow(page), rerun).toBeNull();
  });

  test(`S8: a step down between small steps starts climbing from zero again (${rerun})`, async () => {
    let height = 1800;
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();

    for (let step = 1; step <= 3; step += 1) {
      wheelStep(box, -15);
      height += 200;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `up-${String(step)}`));
    }
    expect(box.dataset.following, rerun).toBe("true");

    wheelStep(box, -10);
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    wheelStep(box, 10);
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    for (let step = 1; step <= 4; step += 1) {
      wheelStep(box, -15);
      height += 200;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `again-${String(step)}`));
      expect(box.dataset.following, rerun).toBe("true");
    }

    const expectedTop = box.scrollTop - 15;
    wheelStep(box, -15);
    height += 200;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "again-5"));
    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(expectedTop);
  });

  test(`S8: a smooth jump does not add to climbed distance (${rerun})`, async () => {
    let height = 1800;
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();

    wheelStep(box, -1000);
    height += 200;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "step-1"));
    const jump = jumpArrow(page);
    if (jump === null) throw new Error(`Expected Jump arrow. ${rerun}`);

    scroll.deferSmoothScroll(true);
    await page.settle(() => {
      jump.click();
    });
    box.scrollTop = 900;
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    height += 200;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "step-2"));
    expect(box.dataset.following, rerun).toBe("true");
    expect(box.scrollTop, rerun).toBe(height - viewportHeight);

    for (let step = 1; step <= 4; step += 1) {
      wheelStep(box, -15);
      height += 200;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `after-${String(step)}`));
      expect(box.dataset.following, rerun).toBe("true");
    }

    const expectedTop = box.scrollTop - 15;
    wheelStep(box, -15);
    height += 200;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "after-5"));
    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(expectedTop);
  });

  test(`S9: a taller thread clamping scrollTop down still follows after a tap (${rerun})`, async () => {
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    box.dispatchEvent(new page.window.Event("pointerdown", { bubbles: true }));
    scroll.setClientHeight(520);
    box.scrollTop = 1280;
    scroll.setHeight(2000);
    await page.draw(renderThread(initialMessages, "step-1"));

    expect(box.dataset.following, rerun).toBe("true");
    expect(box.scrollTop, rerun).toBe(1480);
    expect(jumpArrow(page), rerun).toBeNull();
  });

  test(`S10: a nudge up while not following without growth does not turn following on (${rerun})`, async () => {
    const withCard: readonly ChatMessage<SeedCard>[] = [
      ...initialMessages,
      reply("r-2", seedCard("card-1", "Mint")),
    ];
    await page.draw(renderThread(withCard, "step-0", gardenButton));
    const box = threadBox();
    const button = box.querySelector("button");
    if (!(button instanceof page.window.HTMLButtonElement)) {
      throw new Error(`No button inside thread. ${rerun}`);
    }

    await page.settle(() => {
      button.click();
    });
    expect(box.dataset.following, rerun).toBe("false");

    wheelStep(box, -30);
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(1370);
  });

  test(`S10: climbing past followSlack with small growths stays away on the next small step up (${rerun})`, async () => {
    let height = 1800;
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    for (let step = 1; step <= 4; step += 1) {
      wheelStep(box, -15);
      height += 20;
      scroll.setHeight(height);
      await page.draw(renderThread(initialMessages, `small-${String(step)}`));
      expect(box.dataset.following, rerun).toBe("true");
    }

    wheelStep(box, -15);
    height += 20;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "small-5"));

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(1465);

    wheelStep(box, -10);
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(1455);

    height += 20;
    scroll.setHeight(height);
    await page.draw(renderThread(initialMessages, "small-6"));

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(1455);
    expect(jumpArrow(page)?.getAttribute("aria-label"), rerun).toBe(
      "Jump to the new reply",
    );
  });

  test(`S10: shrinking while away to the exact end with a recent reader move follows again (${rerun})`, async () => {
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    wheelStep(box, -400);
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(1000);

    scroll.setHeight(1200);
    box.scrollTop = 800;
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.dataset.following, rerun).toBe("true");
    expect(box.scrollTop, rerun).toBe(800);
    expect(jumpArrow(page), rerun).toBeNull();
  });

  test(`S10: a move up while not following without a recent reader move follows within followSlack (${rerun})`, async () => {
    const withCard: readonly ChatMessage<SeedCard>[] = [
      ...initialMessages,
      reply("r-2", seedCard("card-1", "Mint")),
    ];
    await page.draw(renderThread(withCard, "step-0", gardenButton));
    const box = threadBox();
    const button = box.querySelector("button");
    if (!(button instanceof page.window.HTMLButtonElement)) {
      throw new Error(`No button inside thread. ${rerun}`);
    }

    await page.settle(() => {
      button.click();
    });
    expect(box.dataset.following, rerun).toBe("false");

    scroll.advance(1100);
    box.scrollTop = 1370;
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.dataset.following, rerun).toBe("true");
    expect(box.scrollTop, rerun).toBe(1370);
  });

  test(`S10: text growth alone does not start the just-grew guard for later scroll reports (${rerun})`, async () => {
    await page.draw(renderThread(initialMessages, "step-0"));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);

    scroll.setHeight(2000);
    await page.draw(renderThread(initialMessages, "step-1"));
    expect(box.scrollTop, rerun).toBe(1600);

    box.scrollTop = 400;
    await page.settle(() => {
      box.dispatchEvent(new page.window.Event("scroll"));
    });

    expect(box.dataset.following, rerun).toBe("false");
    expect(box.scrollTop, rerun).toBe(400);
  });
});
