import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import { drawnPicture } from "../../components/picture-preview/story-picture";
import { shadeReply } from "./story-chats";
import {
  GardenScreen,
  messageBox,
  motionDone,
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
  title: "Patterns/Chat screen/Pictures",
  args: { connection: () => quickly(), pictures: true },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const question = "Is this leaf healthy?";
const longChat = "What do I do in week 1?";
const pictureWords = "Picture you added";
const notSent = "That picture didn't send. Press Send to try again.";

const dock = () => {
  const form = messageBox().closest("form");
  if (form === null) throw new Error("The message box has no form.");
  return form;
};

const sentPictures = () =>
  within(thread()).queryAllByRole<HTMLImageElement>("img", {
    name: pictureWords,
  });

async function addPicture() {
  const chooser = dock().querySelector<HTMLInputElement>("input[type=file]");
  if (chooser === null) throw new Error("The message box has no file input.");
  await userEvent.upload(chooser, await drawnPicture("leaf.png"));
  await within(dock()).findByRole("img", { name: pictureWords });
}

async function onePictureDrawn() {
  await soon(() => expect(sentPictures()[0]?.naturalWidth).toBe(120));
  await expect(sentPictures()).toHaveLength(1);
}

const fromEnd = () => {
  const { scrollHeight, scrollTop, clientHeight } = thread();
  return scrollHeight - scrollTop - clientHeight;
};

const beforeNextPaint = () =>
  new Promise<void>((settle) => {
    requestAnimationFrame(() => {
      const watch = new ResizeObserver(() => {
        watch.disconnect();
        settle();
      });
      watch.observe(thread());
    });
  });

async function eachFrame(frames: number, look: () => void) {
  for (let frame = 0; frame < frames; frame += 1) {
    await beforeNextPaint();
    look();
  }
}

export const TryIt: Story = {
  args: { connection: () => quickly({ pace: 40 }) },
};

export const TurnedOff: Story = {
  args: { pictures: false },
  play: async () => {
    await expect(dock()).toHaveAttribute("class", "box");
    await expect(dock().querySelector("input")).toBeNull();
    await expect(within(dock()).getAllByRole("button")).toHaveLength(1);
  },
};

export const SentThenOpenedAgain: Story = {
  play: async () => {
    await addPicture();
    await say(question);
    await onePictureDrawn();
    await expect(messageBox()).toHaveValue("");
    await expect(messageBox()).toHaveFocus();
    await expect(within(dock()).queryByRole("img")).toBeNull();
    await replyShown();
    await onePictureDrawn();
    await openSavedChat(longChat);
    await expect(sentPictures()).toHaveLength(0);
    await openSavedChat(question);
    await onePictureDrawn();
    await expect(sentPictures()[0]?.closest(".asked")).toHaveTextContent(
      question,
    );
  },
};

export const SentInTheDark: Story = {
  ...SentThenOpenedAgain,
  globals: { ...wholeScreen.globals, theme: "dark" },
};

export const SentWithoutWords: Story = {
  play: async () => {
    await addPicture();
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await onePictureDrawn();
    await replyShown();
    await expect(sentPictures()[0]?.closest(".asked")?.textContent).toBe("");
  },
};

export const FailedThenSentAgain: Story = {
  play: async ({ mount }) => {
    const connection = quickly();
    await mount(<GardenScreen connection={() => connection} pictures />);
    await addPicture();
    connection.failNext();
    await say(question);
    await within(thread()).findByText("The message was not sent.");
    await expect(messageBox()).toHaveValue(question);
    await expect(within(dock()).getByRole("img")).toBeVisible();
    await expect(within(dock()).getByRole("status")).toHaveTextContent(notSent);
    await expect(sentPictures()).toHaveLength(0);
    await motionDone();
    await pressEnter();
    await replyShown();
    await onePictureDrawn();
    await expect(thread().querySelectorAll(".asked")).toHaveLength(1);
    await expect(within(dock()).queryByRole("img")).toBeNull();
  },
};

export const FailedIdeaBringsNoPictureBack: Story = {
  play: async ({ mount }) => {
    const connection = quickly();
    await mount(<GardenScreen connection={() => connection} pictures />);
    await addPicture();
    await say("Give me an idea");
    await replyShown();
    connection.failNext();
    const [idea] = within(
      await within(thread()).findByRole("list", { name: "Garden ideas" }),
    ).getAllByRole("button");
    if (idea === undefined) throw new Error("The card has no idea to press.");
    await userEvent.click(idea);
    await within(thread()).findByText("The message was not sent.");
    await expect(within(dock()).queryByRole("img")).toBeNull();
  },
};

const longReply = () =>
  quickly({
    pace: 20,
    replies: [[{ kind: "words", text: shadeReply.repeat(3) }]],
  });

export const AddedWhileAMessageIsOnItsWay: Story = {
  play: async ({ mount }) => {
    const connection = quickly();
    const arrival = Promise.withResolvers<void>();
    const slow = {
      ...connection,
      sendMessage: async (
        ...sent: Parameters<typeof connection.sendMessage>
      ) => {
        await arrival.promise;
        await connection.sendMessage(...sent);
      },
    };
    await mount(<GardenScreen connection={() => slow} pictures />);
    await say(question);
    await addPicture();
    await userEvent.type(messageBox(), "And this one?");
    await pressEnter();
    await expect(messageBox()).toHaveValue("And this one?");
    await expect(within(dock()).getByRole("img")).toBeVisible();
    arrival.resolve();
    await replyShown();
    await pressEnter();
    await onePictureDrawn();
    await expect(messageBox()).toHaveValue("");
    await replyShown();
  },
};

export const LongReplyAtTheEnd: Story = {
  args: { connection: longReply },
  play: async () => {
    await openSavedChat(longChat);
    await addPicture();
    const farthest: number[] = [];
    const look = () => farthest.push(fromEnd());
    await eachFrame(10, look);
    await say(question);
    await eachFrame(120, look);
    await addPicture();
    await eachFrame(20, look);
    await replyShown();
    await eachFrame(1, look);
    await expect(Math.max(...farthest)).toBeLessThanOrEqual(1);
    await expect(screen.queryByRole("button", { name: /^Jump/ })).toBeNull();
  },
};

export const AddedWhileReadingBack: Story = {
  args: { connection: longReply },
  play: async () => {
    await openSavedChat(longChat);
    await say(question);
    await soon(() =>
      expect(thread().querySelector("[data-revealing]")).not.toBeNull(),
    );
    thread().dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
    thread().scrollTop = 1200;
    await screen.findByRole("button", { name: /^Jump/ });
    const reading = within(thread()).getByText("What do I do in week 4?");
    const places = new Set([reading.getBoundingClientRect().top]);
    await addPicture();
    await eachFrame(20, () => places.add(reading.getBoundingClientRect().top));
    await replyShown();
    places.add(reading.getBoundingClientRect().top);
    await expect([...places]).toHaveLength(1);
  },
};
