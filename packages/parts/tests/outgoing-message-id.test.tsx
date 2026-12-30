import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from "bun:test";
import {
  type ChatConnection,
  type ChatMessage,
  type ChatSnapshot,
  type ChatState,
  useChat,
} from "../src";
import { useAnnouncement } from "../src/behaviour/announcement";
import { browserPage } from "./support/browser-page";
import { asked, reply, type SeedCard, words } from "./support/chat-messages";
import { history, snapshot } from "./support/outgoing-message";
import { testClock } from "./support/test-clock";

type EventName =
  | "first"
  | "otherAsked"
  | "otherReplied"
  | "ownAsked"
  | "ownReplied"
  | "sent";

const rerun =
  "rerun: bun run --cwd packages/parts test outgoing-message-id.test.tsx";
const saved = "beds";
const otherQuestion = "What likes sun?";
const otherReply = "Mint likes sun.";
const ownReply = "Ferns like shade.";
const silence = 500;

function generateOrders(
  remaining: readonly EventName[],
  prefix: readonly EventName[] = [],
): readonly (readonly EventName[])[] {
  if (remaining.length === 0) return [prefix];
  const results: (readonly EventName[])[] = [];
  for (let index = 0; index < remaining.length; index += 1) {
    const next = remaining[index];
    if (next === undefined) continue;
    if (next === "otherReplied" && !prefix.includes("otherAsked")) continue;
    if (next === "ownReplied" && !prefix.includes("ownAsked")) continue;
    const rest = remaining.filter((_, pos) => pos !== index);
    results.push(...generateOrders(rest, [...prefix, next]));
  }
  return results;
}

const allOrders = generateOrders([
  "first",
  "otherAsked",
  "otherReplied",
  "ownAsked",
  "ownReplied",
  "sent",
]);

let page: Awaited<ReturnType<typeof browserPage>>;
beforeAll(async () => {
  page = await browserPage();
});
afterEach(() => page.clear());
afterAll(() => page.close());

async function runOrder(
  ownText: string,
  order: readonly EventName[],
): Promise<{
  readonly ownId: string;
  readonly seen: readonly {
    readonly thread: readonly ChatMessage<SeedCard>[];
    readonly working: boolean;
  }[];
  readonly spoken: readonly string[];
}> {
  let ownId = "";
  let streamStarted = false;
  const serverMessages: ChatMessage<SeedCard>[] = [...history];
  let otherPending = false;
  let ownPending = false;
  let latest: ChatSnapshot<SeedCard> | null = null;
  const waiting = new Set<() => void>();
  const answer = Promise.withResolvers<void>();

  const emit = () => {
    if (!streamStarted) return;
    const state = otherPending || ownPending ? "working" : "idle";
    latest = snapshot(state, [...serverMessages]);
    for (const wake of waiting) wake();
    waiting.clear();
  };

  const connection: ChatConnection<SeedCard> = {
    listChats: () => Promise.resolve([{ session: saved, title: "Beds" }]),
    startChat: () => Promise.reject(new Error("No chat was to be started.")),
    sendMessage: (_session, message) => {
      ownId = message.id;
      return answer.promise;
    },
    followChat: async function* (_, signal) {
      let given: ChatSnapshot<SeedCard> | null = null;
      while (!signal.aborted) {
        if (latest !== null && latest !== given) {
          given = latest;
          yield given;
        } else {
          await new Promise<void>((settle) => {
            waiting.add(settle);
            signal.addEventListener("abort", () => settle(), { once: true });
          });
        }
      }
    },
  };

  const clock = testClock();
  const drawn: ChatState<SeedCard>[] = [];
  const spoken: string[] = [];
  function Probe() {
    const chat = useChat(connection, { clock, open: saved });
    const heard = useAnnouncement(chat.active, chat.working, null);
    drawn.push(chat);
    if (heard.length > 0 && spoken.at(-1) !== heard) spoken.push(heard);
    return null;
  }

  jest.useFakeTimers();
  const pass = () =>
    page.settle(() => {
      jest.advanceTimersByTime(silence);
    });
  try {
    await page.draw(<Probe />);
    const from = drawn.length;
    await page.settle(() => {
      void drawn.at(-1)?.send({ text: ownText });
    });
    await pass();
    for (const event of order) {
      await page.settle(() => {
        if (event === "first") {
          streamStarted = true;
          emit();
        } else if (event === "otherAsked") {
          otherPending = true;
          serverMessages.push(asked("q-other", otherQuestion));
          emit();
        } else if (event === "otherReplied") {
          otherPending = false;
          serverMessages.push(reply("r-other", words("w-other", otherReply)));
          emit();
        } else if (event === "ownAsked") {
          ownPending = true;
          serverMessages.push({ ...asked("q-own", ownText), sentId: ownId });
          emit();
        } else if (event === "ownReplied") {
          ownPending = false;
          serverMessages.push(reply("r-own", words("w-own", ownReply)));
          emit();
        } else {
          answer.resolve();
        }
      });
      await pass();
    }
    return {
      ownId,
      seen: drawn.slice(from).map(({ active, working }) => ({
        thread: active.messages,
        working,
      })),
      spoken,
    };
  } finally {
    jest.useRealTimers();
    await page.clear();
  }
}

describe("every interleaving of two devices and first snapshot", () => {
  test("there are 180 valid orders of the six events", () => {
    expect(allOrders.length, rerun).toBe(180);
  });

  test.each([
    ["different words", "What likes shade?"],
    ["same words as last old question", "Question 11?"],
  ])("all 180 orders stay right with %s", async (_label, ownText) => {
    for (const order of allOrders) {
      const { ownId, seen, spoken } = await runOrder(ownText, order);
      const why = `${ownText} | ${order.join(" -> ")}. ${rerun}`;
      const ownCount = (thread: readonly ChatMessage<SeedCard>[]) =>
        thread.filter(
          (message) =>
            message.kind === "asked" &&
            (message.id === ownId || message.sentId === ownId),
        ).length;
      expect(
        seen.map(({ thread }) => ownCount(thread)),
        why,
      ).toEqual(seen.map(() => 1));
      expect(seen.at(-1)?.working, why).toBe(false);
      expect(seen.at(-1)?.thread.length, why).toBe(history.length + 4);

      const said = spoken.join(" ");
      expect(said, why).not.toContain("Old words.");
      const ownMatches = said.split(ownReply).length - 1;
      expect(ownMatches, why).toBe(1);

      const otherIsHistory =
        order.indexOf("otherReplied") < order.indexOf("first") &&
        order.indexOf("otherReplied") < order.indexOf("ownAsked");
      const otherMatches = said.split(otherReply).length - 1;
      expect(otherMatches, why).toBe(otherIsHistory ? 0 : 1);
    }
  });
});

type TwoSendEvent =
  | "first"
  | "firstAsked"
  | "firstReplied"
  | "firstSent"
  | "secondSend"
  | "secondAsked"
  | "secondReplied"
  | "secondSent";

const firstReply = "Ferns like shade.";
const secondReply = "Mint likes sun.";

const twoSendRequires: Readonly<Partial<Record<TwoSendEvent, TwoSendEvent>>> = {
  firstReplied: "firstAsked",
  secondSend: "firstSent",
  secondSent: "secondSend",
  secondAsked: "secondSend",
  secondReplied: "secondAsked",
};

function canFollow(
  next: TwoSendEvent,
  prefix: readonly TwoSendEvent[],
): boolean {
  const needed = twoSendRequires[next];
  return needed === undefined || prefix.includes(needed);
}

function generateTwoSendOrders(
  remaining: readonly TwoSendEvent[],
  prefix: readonly TwoSendEvent[] = [],
): readonly (readonly TwoSendEvent[])[] {
  if (remaining.length === 0) return [prefix];
  return remaining.flatMap((next, index) =>
    canFollow(next, prefix)
      ? generateTwoSendOrders(
          remaining.filter((_, pos) => pos !== index),
          [...prefix, next],
        )
      : [],
  );
}

const twoSendOrders = generateTwoSendOrders([
  "first",
  "firstAsked",
  "firstReplied",
  "firstSent",
  "secondSend",
  "secondAsked",
  "secondReplied",
  "secondSent",
]);

async function runTwoSendOrder(
  firstText: string,
  secondText: string,
  order: readonly TwoSendEvent[],
): Promise<{
  readonly firstId: string;
  readonly secondId: string;
  readonly beforeSecond: readonly (readonly ChatMessage<SeedCard>[])[];
  readonly fromSecond: readonly (readonly ChatMessage<SeedCard>[])[];
  readonly lastWorking: boolean;
  readonly spoken: readonly string[];
}> {
  let firstId = "";
  let secondId = "";
  let streamStarted = false;
  const serverMessages: ChatMessage<SeedCard>[] = [...history];
  let firstPending = false;
  let secondPending = false;
  let latest: ChatSnapshot<SeedCard> | null = null;
  const waiting = new Set<() => void>();
  const firstAnswer = Promise.withResolvers<void>();
  const secondAnswer = Promise.withResolvers<void>();

  const emit = () => {
    if (!streamStarted) return;
    const state = firstPending || secondPending ? "working" : "idle";
    latest = snapshot(state, [...serverMessages]);
    for (const wake of waiting) wake();
    waiting.clear();
  };

  const connection: ChatConnection<SeedCard> = {
    listChats: () => Promise.resolve([{ session: saved, title: "Beds" }]),
    startChat: () => Promise.reject(new Error("No chat was to be started.")),
    sendMessage: (_session, message) => {
      if (firstId.length === 0) {
        firstId = message.id;
        return firstAnswer.promise;
      }
      secondId = message.id;
      return secondAnswer.promise;
    },
    followChat: async function* (_, signal) {
      let given: ChatSnapshot<SeedCard> | null = null;
      while (!signal.aborted) {
        if (latest !== null && latest !== given) {
          given = latest;
          yield given;
        } else {
          await new Promise<void>((settle) => {
            waiting.add(settle);
            signal.addEventListener("abort", () => settle(), { once: true });
          });
        }
      }
    },
  };

  const clock = testClock();
  const drawn: ChatState<SeedCard>[] = [];
  const spoken: string[] = [];
  function Probe() {
    const chat = useChat(connection, { clock, open: saved });
    const heard = useAnnouncement(chat.active, chat.working, null);
    drawn.push(chat);
    if (heard.length > 0 && spoken.at(-1) !== heard) spoken.push(heard);
    return null;
  }

  jest.useFakeTimers();
  const pass = () =>
    page.settle(() => {
      jest.advanceTimersByTime(silence);
    });
  try {
    await page.draw(<Probe />);
    const fromFirst = drawn.length;
    await page.settle(() => {
      void drawn.at(-1)?.send({ text: firstText });
    });
    await pass();
    let fromSecond = drawn.length;
    for (const event of order) {
      if (event === "secondSend") {
        fromSecond = drawn.length;
      }
      await page.settle(() => {
        if (event === "first") {
          streamStarted = true;
          emit();
        } else if (event === "firstAsked") {
          firstPending = true;
          serverMessages.push({
            ...asked("q-own-1", firstText),
            sentId: firstId,
          });
          emit();
        } else if (event === "firstReplied") {
          firstPending = false;
          serverMessages.push(reply("r-own-1", words("w-own-1", firstReply)));
          emit();
        } else if (event === "firstSent") {
          firstAnswer.resolve();
        } else if (event === "secondSend") {
          void drawn.at(-1)?.send({ text: secondText });
        } else if (event === "secondAsked") {
          secondPending = true;
          serverMessages.push({
            ...asked("q-own-2", secondText),
            sentId: secondId,
          });
          emit();
        } else if (event === "secondReplied") {
          secondPending = false;
          serverMessages.push(reply("r-own-2", words("w-own-2", secondReply)));
          emit();
        } else {
          secondAnswer.resolve();
        }
      });
      await pass();
    }
    return {
      firstId,
      secondId,
      beforeSecond: drawn
        .slice(fromFirst, fromSecond)
        .map(({ active }) => active.messages),
      fromSecond: drawn.slice(fromSecond).map(({ active }) => active.messages),
      lastWorking: drawn.at(-1)?.working ?? true,
      spoken,
    };
  } finally {
    jest.useRealTimers();
    await page.clear();
  }
}

describe("every interleaving of two own sends and first snapshot", () => {
  test("there are 504 valid orders of the eight events", () => {
    expect(twoSendOrders.length, rerun).toBe(504);
  });

  test.each([
    ["different words", "What likes shade?", "What likes sun?"],
    ["equal words", "Question 11?", "Question 11?"],
  ])(
    "all 504 orders keep both sends visible once and speak both replies with %s",
    async (_label, firstText, secondText) => {
      for (const order of twoSendOrders) {
        const {
          firstId,
          secondId,
          beforeSecond,
          fromSecond,
          lastWorking,
          spoken,
        } = await runTwoSendOrder(firstText, secondText, order);
        const why = `${firstText} / ${secondText} | ${order.join(" -> ")}. ${rerun}`;
        const countFor = (
          thread: readonly ChatMessage<SeedCard>[],
          id: string,
        ) =>
          thread.filter(
            (message) =>
              message.kind === "asked" &&
              (message.id === id || message.sentId === id),
          ).length;

        expect(
          beforeSecond.map((thread) => countFor(thread, firstId)),
          why,
        ).toEqual(beforeSecond.map(() => 1));
        expect(
          fromSecond.map((thread) => [
            countFor(thread, firstId),
            countFor(thread, secondId),
          ]),
          why,
        ).toEqual(fromSecond.map(() => [1, 1]));

        for (const thread of fromSecond) {
          const waitingIds = thread
            .filter((message) => message.kind === "asked" && message.sending)
            .map((message) => message.id);
          if (waitingIds.length === 2) {
            expect(waitingIds, why).toEqual([firstId, secondId]);
          }
          const firstWaiting = thread.findIndex(
            (message) => message.kind === "asked" && message.sending,
          );
          if (firstWaiting >= 0) {
            const afterWaiting = thread.slice(firstWaiting);
            expect(
              afterWaiting.every(
                (message) => message.kind === "asked" && message.sending,
              ),
              why,
            ).toBe(true);
          }
        }

        expect(lastWorking, why).toBe(false);
        expect(fromSecond.at(-1)?.length, why).toBe(history.length + 4);

        const said = spoken.join(" ");
        expect(said, why).not.toContain("Old words.");
        expect(said.split(firstReply).length - 1, why).toBe(1);
        expect(said.split(secondReply).length - 1, why).toBe(1);
      }
    },
  );
});
