import { expect, test } from "bun:test";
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
