import { describe, expect, jest, spyOn, test } from "bun:test";
import { createElement, useLayoutEffect } from "react";
import type { Chat } from "../src";
import {
  announcementFor,
  useAnnouncement,
} from "../src/behaviour/announcement";
import { browserPage } from "./support/browser-page";
import {
  asked,
  gardenChat,
  picture,
  problem,
  reply,
  type SeedCard,
  seedCard,
  words,
} from "./support/chat-messages";

const rerun = "rerun: bun run --cwd packages/parts test announcement.test.ts";
const announceAfter = 400;
const question = asked("asked-1", "Gardens");
const spokenCard = ({ seed }: SeedCard) => `A card about ${seed}.`;
const said = (text: string) => reply("reply-1", words("words-1", text));

describe("what is spoken", () => {
  test(`the person's own question is never read back (${rerun})`, () => {
    expect(announcementFor([question])).toBe("");
  });

  test(`words, a card and a problem are spoken plainly, in order (${rerun})`, () => {
    const messages = [
      reply(
        "reply-1",
        words("one", "Here is *mint*\nfor **shade**."),
        seedCard("two", "basil"),
        picture("three"),
        words("four", "Water it."),
      ),
      problem("problem-1", "Error: Error: The garden did not answer."),
    ];
    expect(announcementFor(messages, spokenCard)).toBe(
      "Here is mint for shade. A card about basil. A garden bed Water it. The garden did not answer.",
    );
  });

  test(`a card is silent when the project gives it no words (${rerun})`, () => {
    const messages = [reply("reply-1", seedCard("card", "basil"))];
    expect(announcementFor(messages, spokenCard)).toBe("A card about basil.");
    expect(announcementFor(messages)).toBe("");
  });

  test(`a card whose words throw is reported and the rest is spoken (${rerun})`, () => {
    const reported: unknown[] = [];
    const report = spyOn(globalThis, "reportError").mockImplementation(
      (error: unknown) => void reported.push(error),
    );
    const locked = new Error("The shed is locked.");
    try {
      const messages = [
        reply(
          "reply-1",
          words("one", "Dig here."),
          seedCard("two", "old"),
          seedCard("three", "mint"),
          words("four", "Water it."),
        ),
      ];
      expect(
        announcementFor(messages, (card) => {
          if (card.seed === "old") throw locked;
          return spokenCard(card);
        }),
      ).toBe("Dig here. A card about mint. Water it.");
      expect(reported).toEqual([locked]);
    } finally {
      report.mockRestore();
    }
  });

  test(`a long reply is cut at 300 characters (${rerun})`, () => {
    expect(announcementFor([said("a".repeat(301))])).toBe(
      `${"a".repeat(300)}…`,
    );
  });

  test(`a reply of exactly 300 characters is spoken whole (${rerun})`, () => {
    expect(announcementFor([said("b".repeat(300))])).toBe("b".repeat(300));
  });

  test(`an Error: inside a problem's sentence stays (${rerun})`, () => {
    expect(announcementFor([problem("p", "It said Error: twice.")])).toBe(
      "It said Error: twice.",
    );
  });
});

type Moment = {
  readonly chat: Chat<SeedCard>;
  readonly working: boolean;
  readonly note?: { readonly turn: number; readonly words: string };
};

async function announcementsFor(moments: readonly Moment[]): Promise<string[]> {
  const spoken: string[] = [];
  function Status({ chat, working, note }: Moment) {
    const heard = useAnnouncement(chat, working, note ?? null, spokenCard);
    useLayoutEffect(() => {
      if (heard.length > 0 && spoken.at(-1) !== heard) spoken.push(heard);
    });
    return null;
  }
  const page = await browserPage();
  jest.useFakeTimers();
  try {
    for (const moment of moments) {
      await page.draw(createElement(Status, moment));
      await page.settle(() => {
        jest.advanceTimersByTime(announceAfter / 4);
      });
    }
    await page.settle(() => {
      jest.advanceTimersByTime(announceAfter * 2);
    });
  } finally {
    jest.useRealTimers();
    await page.close();
  }
  return spoken;
}

describe("chat status", () => {
  test(`the steps stay quiet and the finished reply is said once (${rerun})`, async () => {
    const halfway = gardenChat([question, said("I found")], "Raking");
    const spoken = await announcementsFor([
      { chat: gardenChat([question]), working: false },
      { chat: gardenChat([question]), working: true },
      { chat: gardenChat([question], "Digging"), working: true },
      ...Array.from({ length: 6 }, () => ({ chat: halfway, working: true })),
      {
        chat: gardenChat([question, said("I found four seeds.")]),
        working: false,
      },
    ]);
    expect(spoken).toEqual(["I found four seeds."]);
  });

  test(`opening a chat says nothing until something new arrives (${rerun})`, async () => {
    const opened = [
      { chat: gardenChat([]), working: false },
      { chat: gardenChat([question, said("Hello.")]), working: false },
    ];
    expect(await announcementsFor(opened)).toEqual([]);
    expect(
      await announcementsFor([
        ...opened,
        {
          chat: gardenChat([
            question,
            said("Hello."),
            reply("reply-2", words("words-2", "Dig here.")),
          ]),
          working: false,
        },
      ]),
    ).toEqual(["Dig here."]);
  });

  test(`a screen that starts with a message still waiting says only the reply to it (${rerun})`, async () => {
    const mine = asked("waiting-1", "Will mint grow?");
    const spoken = await announcementsFor([
      {
        chat: {
          ...gardenChat([{ ...mine, sending: true }]),
          sending: [{ id: "sent-1", text: "Will mint grow?" }],
        },
        working: true,
      },
      {
        chat: gardenChat([
          question,
          said("Old words."),
          { ...mine, id: "saved-1", sentId: "sent-1" },
          reply("reply-2", words("words-2", "Mint grows here.")),
        ]),
        working: false,
      },
    ]);
    expect(spoken).toEqual(["Mint grows here."]);
  });

  test(`a failed send is said (${rerun})`, async () => {
    const spoken = await announcementsFor([
      { chat: gardenChat([question]), working: false },
      { chat: gardenChat([question]), working: true },
      {
        chat: gardenChat([
          question,
          problem("problem-1", "Error: The garden is offline."),
        ]),
        working: false,
      },
    ]);
    expect(spoken).toEqual(["The garden is offline."]);
  });

  test(`a reply that goes on after a wait says only its new content (${rerun})`, async () => {
    const start = words("one", "Shall I dig?");
    const paused = gardenChat([question, reply("reply-1", start)]);
    const spoken = await announcementsFor([
      { chat: gardenChat([question]), working: false },
      ...Array.from({ length: 6 }, () => ({ chat: paused, working: false })),
      {
        chat: gardenChat([
          question,
          reply("reply-1", start, seedCard("two", "mint")),
        ]),
        working: false,
      },
    ]);
    expect(spoken).toEqual(["Shall I dig?", "A card about mint."]);
  });

  test(`a note is said at once when its turn comes (${rerun})`, async () => {
    const chat = gardenChat([question]);
    const spoken = await announcementsFor([
      { chat, working: true, note: { turn: 0, words: "Too early." } },
      { chat, working: true, note: { turn: 1, words: "Picture added." } },
    ]);
    expect(spoken).toEqual(["Picture added."]);
  });

  test(`two notes in a row with the same words both change the status line, and an already spoken reply is not repeated (${rerun})`, async () => {
    const notice = "This message didn't send. Press Send to try again.";
    const chat = gardenChat([question]);
    const replied = gardenChat([question, said("Ferns like shade.")]);
    const page = await browserPage();
    jest.useFakeTimers();
    const mutations: string[] = [];
    try {
      function StatusLine({ chat: current, working, note }: Moment) {
        const heard = useAnnouncement(
          current,
          working,
          note ?? null,
          spokenCard,
        );
        return createElement("p", { role: "status" }, heard);
      }

      await page.draw(createElement(StatusLine, { chat, working: false }));
      const status = page.window.document.querySelector('p[role="status"]');
      if (!(status instanceof page.window.HTMLElement)) {
        throw new Error(`No status line drawn. ${rerun}`);
      }
      const observer = new page.window.MutationObserver(() => {
        mutations.push(status.textContent ?? "");
      });
      observer.observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      });

      const show = async (moment: Moment) => {
        await page.draw(createElement(StatusLine, moment));
        await page.settle(() => {
          jest.advanceTimersByTime(announceAfter * 2);
        });
      };

      await show({ chat: replied, working: false });
      await show({ chat: replied, working: false });
      await show({
        chat: replied,
        working: false,
        note: { turn: 1, words: notice },
      });
      await show({
        chat: replied,
        working: false,
        note: { turn: 2, words: notice },
      });
      await show({
        chat: replied,
        working: false,
        note: { turn: 2, words: notice },
      });

      observer.disconnect();
      const spoken = mutations.filter((text) => text.length > 0);
      expect(spoken, rerun).toEqual(["Ferns like shade.", notice, notice]);
      expect(status.textContent, rerun).toBe(notice);
    } finally {
      jest.useRealTimers();
      await page.close();
    }
  });
});
