import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import type { OutgoingMessage } from "../../behaviour/connection";
import { fernIdea, herbIdea } from "../../components/idea-card/story-ideas";
import { drawnPicture } from "../../components/picture-preview/story-picture";
import {
  GardenScreen,
  messageBox,
  openSavedChat,
  pressEnter,
  quickly,
  replyShown,
  say,
  soon,
  thread,
  wholeScreen,
} from "./story-screen";

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Failed answer",
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;
type Mount = Parameters<NonNullable<Story["play"]>>[0]["mount"];

const failed = "The message was not sent.";

const ideas = () =>
  within(thread()).getByRole("list", { name: "Garden ideas" });
const answerTo = (idea: typeof herbIdea) =>
  within(ideas()).getByRole("button", { name: `Pick this one ${idea.title}` });

async function answerThatFails(mount: Mount, pictures = false) {
  const connection = quickly();
  const sent: OutgoingMessage[] = [];
  const watched = {
    ...connection,
    sendMessage: (session: string, message: OutgoingMessage) => {
      sent.push(message);
      return connection.sendMessage(session, message);
    },
  };
  await mount(<GardenScreen connection={() => watched} pictures={pictures} />);
  await say("Give me an idea");
  await replyShown();
  await within(thread()).findByRole("list", { name: "Garden ideas" });
  connection.failNext();
  await userEvent.click(answerTo(herbIdea));
  await within(thread()).findByText(failed);
  await expect(messageBox()).toHaveValue(herbIdea.send);
  return { sent, failNext: connection.failNext };
}

const lastOf = (sent: readonly OutgoingMessage[]) => sent.at(-1);
const answerIn = (message: OutgoingMessage | undefined) =>
  message?.answer?.choice;

async function sentAgainWithItsOwnId(sent: readonly OutgoingMessage[]) {
  const [first, again] = sent.slice(1);
  if (first === undefined || again === undefined) {
    throw new Error("The message was not sent twice.");
  }
  await expect(again).toEqual({ ...first, id: again.id });
  await expect(again.id).not.toBe(first.id);
}

async function sendsOnlyTheWords(sent: readonly OutgoingMessage[]) {
  await expect(messageBox()).toHaveValue(herbIdea.send);
  await pressEnter();
  await replyShown();
  await expect(lastOf(sent)).toEqual({
    id: lastOf(sent)?.id,
    text: herbIdea.send,
  });
}

export const SentAgain: Story = {
  play: async ({ mount }) => {
    const { sent } = await answerThatFails(mount);
    await pressEnter();
    await replyShown();
    await expect(sent.slice(1)).toHaveLength(2);
    await sentAgainWithItsOwnId(sent);
    await expect(
      within(thread()).getByRole("button", {
        name: `Chosen ${herbIdea.title}`,
      }),
    ).toBeVisible();
    await expect(answerIn(sent[2])).toBe(herbIdea.id);
    await expect(messageBox()).toHaveValue("");
  },
};

export const FailedTwiceThenSent: Story = {
  play: async ({ mount }) => {
    const { sent, failNext } = await answerThatFails(mount);
    failNext();
    await pressEnter();
    await soon(() => expect(sent).toHaveLength(3));
    await within(thread()).findByText(failed);
    await expect(messageBox()).toHaveValue(herbIdea.send);
    await pressEnter();
    await replyShown();
    await expect(sent.map(answerIn)).toEqual([
      undefined,
      herbIdea.id,
      herbIdea.id,
      herbIdea.id,
    ]);
  },
};

export const SentAgainWithAPicture: Story = {
  play: async ({ mount }) => {
    const { sent, failNext } = await answerThatFails(mount, true);
    const form = messageBox().closest("form");
    const chooser = form?.querySelector<HTMLInputElement>("input[type=file]");
    if (form === null || !chooser) throw new Error("No file input is shown.");
    await userEvent.upload(chooser, await drawnPicture("leaf.png"));
    await within(form).findByRole("img");
    failNext();
    await pressEnter();
    await soon(() => expect(sent).toHaveLength(3));
    await within(form).findByRole("img");
    await pressEnter();
    await replyShown();
    await expect(answerIn(lastOf(sent))).toBe(herbIdea.id);
    await expect(lastOf(sent)?.picture?.file.type).toBe("image/jpeg");
  },
};

export const ChangedWords: Story = {
  play: async ({ mount }) => {
    const { sent } = await answerThatFails(mount);
    await userEvent.type(messageBox(), "!");
    await userEvent.type(messageBox(), "{Backspace}");
    await sendsOnlyTheWords(sent);
  },
};

export const AnotherCardChosen: Story = {
  play: async ({ mount }) => {
    const { sent, failNext } = await answerThatFails(mount);
    failNext();
    await userEvent.click(answerTo(fernIdea));
    await soon(() => expect(messageBox()).toHaveValue(fernIdea.send));
    await pressEnter();
    await replyShown();
    await expect(sent.map(answerIn)).toEqual([
      undefined,
      herbIdea.id,
      fernIdea.id,
      fernIdea.id,
    ]);
    await expect(messageBox()).toHaveValue("");
  },
};

export const AnotherChatOpened: Story = {
  play: async ({ mount }) => {
    const { sent } = await answerThatFails(mount);
    await openSavedChat("What can I plant in a small shady yard?");
    await expect(messageBox()).toHaveValue("");
    await openSavedChat("Give me an idea");
    await expect(messageBox()).toHaveValue(herbIdea.send);
    await pressEnter();
    await replyShown();
    await sentAgainWithItsOwnId(sent);
  },
};
