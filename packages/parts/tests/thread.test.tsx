import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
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

const rerun = "rerun: bun run --cwd packages/parts test thread.test.tsx";

const drawnFor = (session: string) =>
  renderToString(
    <Thread
      chat={{
        ...gardenChat([
          asked("asked", "Hi"),
          reply("reply", words("words", "Hello.")),
        ]),
        session,
      }}
      busy={false}
      draft=""
      words={{
        name: "Garden",
        greeting: "Hello",
        placeholder: "Ask",
        working: "Looking.",
        footnote: "Check the label.",
      }}
      onDraft={() => {}}
      onSend={() => {}}
      onAsk={() => {}}
      ideas={[]}
      drawCard={() => undefined}
    />,
  );

describe("a thread drawn on the server", () => {
  test(`it stays hidden until its script has found the saved place (${rerun})`, () => {
    const page = drawnFor("shade");
    expect(page).toContain('data-settling=""');
    expect(page).toContain('sessionStorage.getItem("thread-place:shade")');
    expect(page.indexOf("<script>")).toBeGreaterThan(
      page.indexOf("Check the label."),
    );
  });

  test(`a session name cannot end the script early (${rerun})`, () => {
    const page = drawnFor("</script><b>shade</b>");
    expect(page.match(/<\/script>/gu)).toHaveLength(1);
    expect(page).toContain("\\u003c/script>\\u003cb>shade");
  });
});

describe("the welcome", () => {
  const welcomeWith = (ideas: readonly string[]) =>
    renderToString(
      <Thread
        chat={{ ...gardenChat([]), session: null }}
        busy={false}
        draft=""
        words={{
          name: "Garden",
          greeting: "Hello",
          placeholder: "Ask",
          working: "Looking.",
          footnote: "Check the label.",
          waitingFor: (reason) => reason,
        }}
        onDraft={() => undefined}
        onSend={() => undefined}
        onAsk={() => undefined}
        ideas={ideas}
        drawCard={() => undefined}
      />,
    );

  test(`it names a list of ideas only when there are some (${rerun})`, () => {
    expect(welcomeWith(["Ferns"])).toContain('aria-label="Ideas to try"');
    expect(welcomeWith([])).toContain("<h2>Hello</h2>");
    expect(welcomeWith([])).not.toContain("<ul");
  });

  test(`choosing a starter idea asks it with no card answer (${rerun})`, async () => {
    const page = await browserPage();
    const scroll = installScrollSupport(page);
    const askedIdeas: (readonly [string, unknown])[] = [];
    try {
      await page.draw(
        <Thread
          chat={{ ...gardenChat([]), session: null }}
          busy={false}
          draft=""
          words={gardenWords}
          onDraft={() => {}}
          onSend={() => {}}
          onAsk={(text, answer) => {
            askedIdeas.push([text, answer]);
          }}
          ideas={["What likes shade?", "When to prune lavender?"]}
          drawCard={() => undefined}
        />,
      );
      const chip = [...page.window.document.querySelectorAll("button")].find(
        (button) => button.textContent?.trim() === "What likes shade?",
      );
      if (!(chip instanceof page.window.HTMLButtonElement)) {
        throw new Error(`No starter idea button drawn. ${rerun}`);
      }
      await page.settle(() => chip.click());
      expect(askedIdeas, rerun).toEqual([["What likes shade?", undefined]]);
    } finally {
      scroll.restore();
      await page.close();
    }
  });
});

describe("a thread waiting on someone", () => {
  test(`it shows each waiting reason as given when no waitingFor words are supplied (${rerun})`, () => {
    const reasons = [
      "Waiting for a gardener to confirm.",
      "Waiting on soil test notes.",
      "Waiting for rain gauge check.",
    ];
    for (const reason of reasons) {
      const html = renderToString(
        <Thread
          chat={{
            ...gardenChat([asked("asked-1", "Check the beds")]),
            waitingFor: reason,
          }}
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
      expect(html, rerun).toContain(`class="notice"`);
      expect(html, rerun).toContain(reason);
    }
  });
});

describe("a saved chat with replies and no question", () => {
  const longWelcome =
    "Ferns and hostas both like shade. Keep the soil damp with leaf mulch. ".repeat(
      8,
    );
  const replyOnlyHistory: readonly ChatMessage<SeedCard>[] = [
    reply("welcome-1", words("welcome-1-words", longWelcome)),
    reply("welcome-2", words("welcome-2-words", "Ask about any shady bed.")),
  ];

  let page: BrowserPage;
  let scroll: ScrollPage;

  function sendingAsked(id: string, text: string): ChatMessage<SeedCard> {
    return {
      kind: "asked",
      id,
      content: [words(`${id}-words`, text)],
      sending: true,
    };
  }

  function threadBox() {
    const box = page.window.document.querySelector("section.thread");
    if (!(box instanceof page.window.HTMLElement)) {
      throw new Error(`No thread section drawn. ${rerun}`);
    }
    return box;
  }

  function renderThread(
    session: string | null,
    messages: readonly ChatMessage<SeedCard>[],
    options: { readonly startedAs?: string; readonly state?: string } = {},
  ) {
    const base = gardenChat(messages);
    return (
      <Thread
        chat={{
          ...base,
          id: session ?? base.id,
          session,
          state: options.state ?? (session === null ? "new" : "idle"),
          ...(options.startedAs === undefined
            ? {}
            : { startedAs: options.startedAs }),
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

  beforeEach(async () => {
    page = await browserPage();
    scroll = installScrollSupport(page);
  });

  afterEach(async () => {
    scroll.restore();
    await page.close();
  });

  test(`A1: opening a reply-only saved chat ends at the newest message and watches for growth (${rerun})`, async () => {
    await page.draw(renderThread("welcome", []));
    expect(document.querySelector(".working") === null, rerun).toBe(true);
    await page.draw(renderThread("welcome", replyOnlyHistory));
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);
    expect(box.dataset.following, rerun).toBe("true");
    expect(scroll.observed.length, rerun).toBeGreaterThan(0);
    expect(
      document.querySelector('button[aria-label^="Jump"]') === null,
      rerun,
    ).toBe(true);
  });

  test(`A2: scrolling up shows the jump arrow and restores the kept place on return (${rerun})`, async () => {
    await page.draw(renderThread("welcome", []));
    await page.draw(renderThread("welcome", replyOnlyHistory));
    const box = threadBox();
    await page.settle(() => {
      box.scrollTop = 1400;
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    await page.settle(() => {
      box.scrollTop = 300;
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    expect(
      document.querySelector(
        'button[aria-label="Jump to the latest message"]',
      ) !== null,
      rerun,
    ).toBe(true);
    expect(
      page.window.sessionStorage.getItem("thread-place:welcome"),
      rerun,
    ).toBe("300");

    await page.clear();
    await page.draw(renderThread("welcome", []));
    await page.draw(renderThread("welcome", replyOnlyHistory));
    const reopened = threadBox();
    expect(reopened.scrollTop, rerun).toBe(300);
    expect(
      document.querySelector(
        'button[aria-label="Jump to the latest message"]',
      ) !== null,
      rerun,
    ).toBe(true);
  });

  test(`A3: reply-only history is shown whole at once without replay (${rerun})`, async () => {
    await page.draw(renderThread("welcome", []));
    await page.draw(renderThread("welcome", replyOnlyHistory));
    expect(document.querySelector("[data-revealing]") === null, rerun).toBe(
      true,
    );
    expect(threadBox().textContent, rerun).toContain(
      "Ask about any shady bed.",
    );
    expect(threadBox().textContent, rerun).toContain(longWelcome.trim());
  });

  test(`A4: a reply arriving after reply-only history is still paced (${rerun})`, async () => {
    const laterText = "Water mint in the evening so the soil stays cool.";
    await page.draw(renderThread("welcome", []));
    await page.draw(renderThread("welcome", replyOnlyHistory));
    expect(threadBox().textContent, rerun).toContain(
      "Ask about any shady bed.",
    );
    await page.draw(
      renderThread(
        "welcome",
        [...replyOnlyHistory, reply("later", words("later-words", laterText))],
        { state: "working" },
      ),
    );
    expect(threadBox().textContent, rerun).not.toContain(laterText);
    expect(threadBox().scrollTop, rerun).toBe(1400);
    expect(threadBox().dataset.following, rerun).toBe("true");
    expect(
      document.querySelector('.working[data-quiet="true"]') !== null,
      rerun,
    ).toBe(true);
  });

  test(`A5: sending before reply-only history arrives still ends at the newest message and shows history whole (${rerun})`, async () => {
    const waiting = sendingAsked("msg-1", "What likes shade?");
    await page.draw(renderThread("welcome", []));
    await page.draw(renderThread("welcome", [waiting], { state: "working" }));
    const boxBefore = threadBox();
    boxBefore.scrollTop = 0;
    await page.draw(
      renderThread("welcome", [...replyOnlyHistory, waiting], {
        state: "working",
      }),
    );
    const box = threadBox();
    expect(box.scrollTop, rerun).toBe(1400);
    expect(document.querySelector("[data-revealing]") === null, rerun).toBe(
      true,
    );
    expect(box.textContent, rerun).toContain(longWelcome.trim());
  });

  test(`A6: a brand new chat still paces its first reply (${rerun})`, async () => {
    const firstReply = "Try ferns and hostas in that shady corner.";
    const waiting = sendingAsked("msg-1", "What likes shade?");
    await page.draw(renderThread(null, []));
    await page.draw(renderThread(null, [waiting], { state: "new" }));
    await page.draw(
      renderThread("chat-1", [asked("q-1", "What likes shade?")], {
        startedAs: "new-chat-0",
        state: "working",
      }),
    );
    await page.draw(
      renderThread(
        "chat-1",
        [
          asked("q-1", "What likes shade?"),
          reply("r-1", words("r-1-words", firstReply)),
        ],
        { startedAs: "new-chat-0", state: "working" },
      ),
    );
    expect(threadBox().textContent, rerun).not.toContain(firstReply);
    expect(
      document.querySelector('.working[data-quiet="true"]') !== null,
      rerun,
    ).toBe(true);
  });

  test(`A6: a brand new chat keeps a scrolled-up place when its first question is confirmed alone (${rerun})`, async () => {
    const longQuestion =
      "We have a narrow north-facing border beside the potting shed. ".repeat(
        10,
      );
    const waiting = sendingAsked("msg-1", longQuestion);
    await page.draw(renderThread(null, []));
    await page.draw(
      renderThread("chat-1", [waiting], {
        startedAs: "new-chat-0",
        state: "working",
      }),
    );
    const box = threadBox();
    await page.settle(() => {
      box.scrollTop = 1400;
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    await page.settle(() => {
      box.scrollTop = 333;
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    expect(box.scrollTop, rerun).toBe(333);
    expect(box.dataset.following, rerun).toBe("false");

    await page.draw(
      renderThread("chat-1", [asked("q-1", longQuestion)], {
        startedAs: "new-chat-0",
        state: "working",
      }),
    );
    expect(threadBox().scrollTop, rerun).toBe(333);
    expect(threadBox().dataset.following, rerun).toBe("false");
    expect(
      document.querySelector(
        'button[aria-label="Jump to the latest message"]',
      ) !== null,
      rerun,
    ).toBe(true);
  });

  test(`A6: a brand new chat keeps a scrolled-up place when its first question is confirmed with a reply (${rerun})`, async () => {
    const longQuestion =
      "We have a narrow north-facing border beside the potting shed. ".repeat(
        10,
      );
    const waiting = sendingAsked("msg-1", longQuestion);
    await page.draw(renderThread(null, []));
    await page.draw(
      renderThread("chat-1", [waiting], {
        startedAs: "new-chat-0",
        state: "working",
      }),
    );
    const box = threadBox();
    await page.settle(() => {
      box.scrollTop = 1400;
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    await page.settle(() => {
      box.scrollTop = 333;
      box.dispatchEvent(new page.window.Event("scroll"));
    });
    expect(box.scrollTop, rerun).toBe(333);
    expect(box.dataset.following, rerun).toBe("false");

    await page.draw(
      renderThread(
        "chat-1",
        [
          asked("q-1", longQuestion),
          reply("r-1", words("r-1-words", "Try ferns and hostas there.")),
        ],
        {
          startedAs: "new-chat-0",
          state: "working",
        },
      ),
    );
    expect(threadBox().scrollTop, rerun).toBe(333);
    expect(threadBox().dataset.following, rerun).toBe("false");
    expect(
      document.querySelector('button[aria-label="Jump to the new reply"]') !==
        null,
      rerun,
    ).toBe(true);
  });
});
