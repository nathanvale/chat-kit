import { describe, expect, test } from "bun:test";
import type { ChatMessage } from "../src";
import { asked, reply, type SeedCard, words } from "./support/chat-messages";
import {
  sendInto,
  type Happening,
  history,
  snapshot,
} from "./support/outgoing-message";

const rerun =
  "rerun: bun run --cwd packages/parts test outgoing-message.test.ts";
const question = "What likes shade?";
const answer = "Ferns like shade.";

const shown = (
  state: string,
  messages: readonly ChatMessage<SeedCard>[],
): Happening => ({ kind: "shown", snapshot: snapshot(state, messages) });
const sent: Happening = { kind: "sent" };

const streamed = (text: string): readonly Happening[] => {
  const withQuestion = [...history, asked("q-new", text)];
  const withReply = (said: string) => [
    ...withQuestion,
    reply("r-new", words("w-new", said)),
  ];
  return [
    shown("idle", history),
    shown("working", withQuestion),
    shown("working", withReply("Ferns ")),
    shown("idle", withReply(answer)),
  ];
};

const timesShown = (thread: readonly ChatMessage<SeedCard>[], text: string) =>
  thread.filter(
    (message) =>
      message.kind === "asked" &&
      message.content.some(
        (content) => content.kind === "words" && content.text === text,
      ),
  ).length;

const everyOrder = [0, 1, 2, 3].flatMap((firstShown) =>
  Array.from({ length: 5 - firstShown }, (_, sentAfter) => ({
    firstShown,
    sentAfter,
  })),
);

describe("a question sent before the saved chat has loaded", () => {
  test("there are 14 orders of first snapshot and send answer", () => {
    expect(everyOrder.length, rerun).toBe(14);
  });

  test.each(everyOrder)(
    "first snapshot $firstShown, sent after $sentAfter more: shown once all along, and only the reply is spoken",
    async ({ firstShown, sentAfter }) => {
      const arriving = streamed(question).slice(firstShown);
      const { seen, spoken } = await sendInto(
        question,
        [],
        arriving.toSpliced(sentAfter, 0, sent),
      );
      expect(
        seen.map(({ thread }) => timesShown(thread, question)),
        rerun,
      ).toEqual(seen.map(() => 1));
      expect(spoken, rerun).toEqual([answer]);
      expect(seen.at(-1)?.working, rerun).toBe(false);
      expect(seen.at(-1)?.thread.length, rerun).toBe(history.length + 2);
    },
  );

  test("the chat works from the send until the reply ends", async () => {
    const [, ...arriving] = streamed(question);
    const { seen } = await sendInto(question, [], [sent, ...arriving]);
    const quietThreads = seen.filter(({ working }) => !working);
    expect(quietThreads.length, rerun).toBeGreaterThan(0);
    expect(
      quietThreads.map(({ thread }) => thread.at(-1)),
      rerun,
    ).toEqual(quietThreads.map(() => reply("r-new", words("w-new", answer))));
  });

  test("an empty first snapshot is not taken for an empty chat", async () => {
    const { seen, spoken } = await sendInto(
      question,
      [shown("starting", [])],
      [...streamed(question), sent],
    );
    expect(
      seen.map(({ thread }) => timesShown(thread, question)),
      rerun,
    ).toEqual(seen.map(() => 1));
    expect(spoken, rerun).toEqual([answer]);
  });

  test("the words of the last saved question can be sent again", async () => {
    const last = "Question 11?";
    const { seen, spoken } = await sendInto(
      last,
      [],
      [...streamed(last), sent],
    );
    expect(
      seen.every(({ thread }) => timesShown(thread, last) > 0),
      rerun,
    ).toBe(true);
    expect(timesShown(seen.at(-1)?.thread ?? [], last), rerun).toBe(2);
    expect(spoken, rerun).toEqual([answer]);
  });

  test.each([0, 1])(
    "a failed send is spoken, and the history is not (%i)",
    async (failedAfter) => {
      const failed: Happening = { kind: "failed" };
      const { seen, spoken } = await sendInto(
        question,
        [],
        [shown("idle", history)].toSpliced(failedAfter, 0, failed),
      );
      expect(spoken, rerun).toEqual(["The shed is locked."]);
      expect(seen.at(-1)?.thread.length, rerun).toBe(history.length + 1);
    },
  );
});

test.each([0, 1, 2, 3])(
  "a question sent into a loaded chat, answered after %i snapshots, ends idle and spoken",
  async (sentAfter) => {
    const [loaded, ...arriving] = streamed(question);
    if (loaded === undefined) throw new Error(`No history. ${rerun}`);
    const { seen, spoken } = await sendInto(
      question,
      [loaded],
      arriving.toSpliced(sentAfter, 0, sent),
    );
    expect(
      seen.map(({ thread }) => timesShown(thread, question)),
      rerun,
    ).toEqual(seen.map(() => 1));
    expect(spoken, rerun).toEqual([answer]);
    expect(seen.at(-1)?.working, rerun).toBe(false);
  },
);
