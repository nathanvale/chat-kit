import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import type { OutgoingMessage } from "../../behaviour/connection";
import {
  clipboardHolding,
  drawnPicture,
} from "../../components/picture-preview/story-picture";
import {
  addPicture,
  dock,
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
  title: "Patterns/Chat screen/Failed message",
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;
type Mount = Parameters<NonNullable<Story["play"]>>[0]["mount"];

const shadyYard = "What can I plant in a small shady yard?";
const firstWeek = "What do I do in week 1?";
const failed = "The message was not sent.";
const unsent = "This message didn't send. Press Send to try again.";
const unsentPicture = "That picture didn't send. Press Send to try again.";

const boxPicture = () => within(dock()).queryByRole("img");

async function heldScreen(mount: Mount) {
  const connection = quickly();
  const sent: (readonly [string, string, boolean])[] = [];
  const ends: PromiseWithResolvers<void>[] = [];
  const held = {
    ...connection,
    sendMessage: async (session: string, message: OutgoingMessage) => {
      sent.push([session, message.text, message.picture !== undefined]);
      const end = Promise.withResolvers<void>();
      ends.push(end);
      await end.promise;
      await connection.sendMessage(session, message);
    },
  };
  await mount(<GardenScreen connection={() => held} pictures />);
  await openSavedChat(shadyYard);
  const next = async () => {
    await soon(() => expect(ends.length).toBeGreaterThan(0));
    return ends.shift();
  };
  return {
    sent,
    fails: async () => (await next())?.reject(new Error(failed)),
    arrives: async () => (await next())?.resolve(),
  };
}

export const FailedWhileAnotherChatIsOpen: Story = {
  play: async ({ mount }) => {
    const { sent, fails, arrives } = await heldScreen(mount);
    await addPicture();
    await say("Is this leaf healthy?");
    await openSavedChat(firstWeek);
    await fails();
    await userEvent.type(messageBox(), "How often do I water?");
    await soon(() =>
      expect(screen.getByRole("button", { name: "Send" })).toBeEnabled(),
    );
    await expect(messageBox()).toHaveValue("How often do I water?");
    await expect(boxPicture()).toBeNull();
    await pressEnter();
    await arrives();
    await replyShown();
    await openSavedChat(shadyYard);
    await expect(messageBox()).toHaveValue("Is this leaf healthy?");
    await expect(boxPicture()).toBeVisible();
    await expect(within(thread()).getByText(failed)).toBeVisible();
    await pressEnter();
    await arrives();
    await replyShown();
    await expect(sent).toEqual([
      ["shade", "Is this leaf healthy?", true],
      ["weeks", "How often do I water?", false],
      ["shade", "Is this leaf healthy?", true],
    ]);
  },
};

async function failsBehindNewerWords(mount: Mount, pictures: boolean) {
  const screenHeld = await heldScreen(mount);
  if (pictures) await addPicture();
  await say("Is this leaf healthy?");
  await userEvent.type(messageBox(), "How often do I water?");
  await screenHeld.fails();
  await within(thread()).findByText(failed);
  await expect(messageBox()).toHaveValue("How often do I water?");
  await expect(boxPicture()).toBeNull();
  await pressEnter();
  await screenHeld.arrives();
  await soon(() => expect(messageBox()).toHaveValue("Is this leaf healthy?"));
  await replyShown();
}

export const FailedBehindNewerWords: Story = {
  play: async ({ mount }) => {
    await failsBehindNewerWords(mount, false);
    await expect(screen.getByText(unsent, { selector: "span" })).toBeVisible();
  },
};

export const FailedWithAPictureBehindNewerWords: Story = {
  play: async ({ mount }) => {
    await failsBehindNewerWords(mount, true);
    await expect(boxPicture()).toBeVisible();
    await expect(within(dock()).getByRole("status")).toHaveTextContent(
      unsentPicture,
    );
    await expect(screen.queryByText(unsent)).toBeNull();
  },
};

export const PastedThenSentAtOnce: Story = {
  beforeEach: clipboardHolding(async () => [
    new ClipboardItem({ "image/png": await drawnPicture("copied.png") }),
  ]),
  play: async ({ mount }) => {
    const { sent, arrives } = await heldScreen(mount);
    await userEvent.type(messageBox(), "What is this?");
    within(dock()).getByRole("button", { name: "Paste picture" }).click();
    dock().requestSubmit();
    await within(dock()).findByRole("img");
    await expect(messageBox()).toHaveValue("What is this?");
    await pressEnter();
    await arrives();
    await replyShown();
    await expect(sent).toEqual([["shade", "What is this?", true]]);
  },
};
