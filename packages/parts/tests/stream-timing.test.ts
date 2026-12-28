import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  createElement,
  startTransition,
  Suspense,
  use,
  useLayoutEffect,
} from "react";
import type { ChatMessage } from "../src";
import { useStreamTiming } from "../src/behaviour/stream-timing";
import { type BrowserPage, browserPage } from "./support/browser-page";
import {
  asked,
  picture,
  reply,
  type SeedCard,
  seedCard,
  words,
} from "./support/chat-messages";

const rerun = "rerun: bun run --cwd packages/parts test stream-timing.test.ts";
const frame = 1000 / 60;
const replyText = "One two three four five six seven eight nine ten. ".repeat(
  6,
);
const question = asked("asked-1", "Hi");
const answer = reply("reply-1", words("words-1", replyText));

type Messages = readonly ChatMessage<SeedCard>[];
type Shown = {
  readonly visible: readonly string[];
  readonly cut: number | null;
  readonly paced: readonly string[];
  readonly arrived: readonly string[];
};

function testClock(still: boolean) {
  let now = 0;
  let waiting: (() => void)[] = [];
  return {
    clock: {
      now: () => now,
      frame: (run: () => void) => {
        waiting.push(run);
        return () => {
          waiting = waiting.filter((each) => each !== run);
        };
      },
      still: () => still,
    },
    tick: () => {
      now += frame;
      const due = waiting;
      waiting = [];
      for (const run of due) run();
    },
  };
}

function startReveal(still = false) {
  const { clock, tick } = testClock(still);
  const seen: Shown[] = [];
  function Reveal(props: {
    readonly messages: Messages;
    readonly place?: string;
    readonly savedHistory?: boolean;
  }) {
    const reveal = useStreamTiming(
      props.messages,
      props.place ?? "chat",
      false,
      () => [],
      clock,
      props.savedHistory ?? false,
    );
    const ids = props.messages.flatMap((message) =>
      message.kind === "problem"
        ? [message.id]
        : message.content.map(({ id }) => id),
    );
    useLayoutEffect(() => {
      seen.push({
        visible: ids.filter(
          (id) => (reveal.fresh.get(id) ?? -1) < reveal.shown.count,
        ),
        cut: reveal.shown.cut,
        paced: [...reveal.paced],
        arrived: [...reveal.arrived],
      });
    });
    return null;
  }
  return { Reveal, tick, seen, last: () => seen.at(-1) };
}

describe("reveal in a chat", () => {
  let page: BrowserPage;
  beforeEach(async () => {
    page = await browserPage();
  });
  afterEach(() => page.close());

  test(`a render React throws away neither restarts nor skips the reveal (${rerun})`, async () => {
    const { Reveal, tick, last } = startReveal();
    const never = new Promise<never>(() => {});
    function Waits(): null {
      use(never);
      return null;
    }
    const chat = (messages: Messages, waits: boolean) =>
      createElement(
        Suspense,
        { fallback: null },
        createElement(Reveal, { messages }),
        waits ? createElement(Waits) : null,
      );
    await page.draw(chat([question], false));
    await page.draw(chat([question, answer], false));
    for (let step = 0; step < 20; step += 1) await page.settle(tick);
    const before = last()?.cut ?? 0;
    await page.settle(() => {
      startTransition(() => {
        void page.draw(
          chat([question, answer, asked("asked-2", "More")], true),
        );
      });
    });
    for (let step = 0; step < 3; step += 1) await page.settle(tick);
    const after = last()?.cut ?? null;
    expect(before).toBeGreaterThan(0);
    expect(after).not.toBeNull();
    expect(after ?? 0).toBeGreaterThanOrEqual(before);
    expect(after ?? 0).toBeLessThan(replyText.length);
  });

  test(`a card and a picture inside one reply each wait for the words before them (${rerun})`, async () => {
    const { Reveal, tick, seen, last } = startReveal();
    const mixed = reply(
      "reply-1",
      words("first", "Plant mint in the shade."),
      seedCard("card", "mint"),
      words("second", "Water it well."),
      picture("picture"),
    );
    await page.draw(createElement(Reveal, { messages: [question] }));
    await page.draw(createElement(Reveal, { messages: [question, mixed] }));
    for (let step = 0; step < 120; step += 1) await page.settle(tick);
    const orders = seen.map(({ visible }) => visible.slice(1).join(" "));
    expect(orders.filter((each, at) => each !== orders[at - 1])).toEqual([
      "",
      "first",
      "first card",
      "first card second",
      "first card second picture",
    ]);
    expect(last()).toEqual({
      visible: ["asked-1-words", "first", "card", "second", "picture"],
      cut: null,
      paced: ["first", "second"],
      arrived: ["first", "card", "second", "picture"],
    });
  });

  test(`words added to a reply after a card keep their own pace (${rerun})`, async () => {
    const { Reveal, tick, last } = startReveal();
    const start = [words("first", "Mint."), seedCard("card", "mint")];
    await page.draw(createElement(Reveal, { messages: [question] }));
    await page.draw(
      createElement(Reveal, { messages: [question, reply("r", ...start)] }),
    );
    for (let step = 0; step < 60; step += 1) await page.settle(tick);
    expect(last()?.visible).toEqual(["asked-1-words", "first", "card"]);
    await page.draw(
      createElement(Reveal, {
        messages: [question, reply("r", ...start, words("later", replyText))],
      }),
    );
    for (let step = 0; step < 20; step += 1) await page.settle(tick);
    expect(last()?.cut ?? 0).toBeGreaterThan(0);
    expect(last()?.cut ?? 0).toBeLessThan(replyText.length);
  });

  test(`a person who asks for less motion sees the whole reply at once (${rerun})`, async () => {
    const { Reveal, last } = startReveal(true);
    await page.draw(createElement(Reveal, { messages: [question] }));
    await page.draw(createElement(Reveal, { messages: [question, answer] }));
    expect(last()).toEqual({
      visible: ["asked-1-words", "words-1"],
      cut: null,
      paced: [],
      arrived: [],
    });
  });

  test(`opening another chat shows its saved replies whole (${rerun})`, async () => {
    const { Reveal, seen, last } = startReveal();
    await page.draw(createElement(Reveal, { messages: [question] }));
    const before = seen.length;
    await page.draw(
      createElement(Reveal, { messages: [question, answer], place: "other" }),
    );
    expect(seen.slice(before).map(({ cut }) => cut)).toEqual([null]);
    expect(last()?.visible).toEqual(["asked-1-words", "words-1"]);
  });

  test(`words that grow after they were shown whole appear at once, as in the source chat (${rerun})`, async () => {
    const { Reveal, tick, last } = startReveal();
    const grown = (text: string) =>
      createElement(Reveal, {
        messages: [question, reply("r", words("w", text))],
      });
    await page.draw(createElement(Reveal, { messages: [question] }));
    await page.draw(grown("Mint."));
    for (let step = 0; step < 60; step += 1) await page.settle(tick);
    await page.draw(grown(`Mint. ${replyText}`));
    expect(last()).toEqual({
      visible: ["asked-1-words", "w"],
      cut: null,
      paced: ["w"],
      arrived: ["w"],
    });
  });

  test(`a card stops counting as arrived once its chat is reopened (${rerun})`, async () => {
    const { Reveal, tick, last } = startReveal();
    const messages = [
      question,
      reply("r", words("first", "Mint."), seedCard("card", "mint")),
    ];
    await page.draw(createElement(Reveal, { messages: [question] }));
    await page.draw(createElement(Reveal, { messages }));
    for (let step = 0; step < 60; step += 1) await page.settle(tick);
    expect(last()?.arrived).toEqual(["first", "card"]);
    await page.draw(
      createElement(Reveal, { messages: [question], place: "other" }),
    );
    await page.draw(createElement(Reveal, { messages }));
    expect(last()?.arrived).toEqual([]);
    expect(last()?.visible).toEqual(["asked-1-words", "first", "card"]);
  });

  test(`saved history without a question arrives whole, and a later reply still paces (${rerun})`, async () => {
    const { Reveal, tick, last } = startReveal();
    const later = reply("reply-2", words("words-2", replyText));
    await page.draw(
      createElement(Reveal, {
        messages: [],
        place: "welcome",
        savedHistory: false,
      }),
    );
    await page.draw(
      createElement(Reveal, {
        messages: [answer],
        place: "welcome",
        savedHistory: true,
      }),
    );
    expect(last()).toEqual({
      visible: ["words-1"],
      cut: null,
      paced: [],
      arrived: [],
    });

    await page.draw(
      createElement(Reveal, {
        messages: [answer, later],
        place: "welcome",
        savedHistory: true,
      }),
    );
    for (let step = 0; step < 20; step += 1) await page.settle(tick);
    expect(last()?.cut ?? 0).toBeGreaterThan(0);
    expect(last()?.cut ?? 0).toBeLessThan(replyText.length);
  });
});
