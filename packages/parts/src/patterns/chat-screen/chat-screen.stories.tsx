import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import { gardenWords, shadeReply } from "./story-chats";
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
  spoken,
  textSizeKey,
  thread,
  title,
  wholeScreen,
} from "./story-screen";

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen",
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const shade = "What can I plant in a small shady yard?";
const onADesktop = { viewport: { value: "desktop" } };

export const TryIt: Story = {};

export const Empty: Story = {
  play: async () => {
    await expect(
      screen.getByRole("heading", { level: 2, name: gardenWords.greeting }),
    ).toBeVisible();
    const ideas = screen.getByRole("list", { name: "Ideas to try" });
    await expect(within(ideas).getAllByRole("button")).toHaveLength(3);
    await expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  },
};

export const EmptyOnADesktop: Story = {
  globals: onADesktop,
  play: async () => {
    await expect(
      await screen.findByRole("button", { name: shade }),
    ).toBeVisible();
    await expect(screen.queryByRole("button", { name: "Chats" })).toBeNull();
  },
};

export const EmptyInTheDark: Story = {
  globals: { ...wholeScreen.globals, theme: "dark" },
};

export const SentByKeyboard: Story = {
  args: { connection: () => quickly() },
  play: async () => {
    await say(shade);
    await expect(messageBox()).toHaveFocus();
    await expect(messageBox()).toHaveValue("");
    await expect(title()).toHaveTextContent(shade);
    await expect(spoken()).toBeEmptyDOMElement();
    await replyShown();
    await soon(() => expect(spoken()).toHaveTextContent(/^Ferns and hostas/));
    await expect(messageBox()).toHaveFocus();
  },
};

export const SentByATap: Story = {
  args: { connection: () => quickly() },
  play: async () => {
    await userEvent.type(messageBox(), shade);
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    await expect(messageBox()).toHaveFocus();
    await replyShown();
    await expect(within(thread()).getByText("hostas")).toBeVisible();
  },
};

export const TappedIdea: Story = {
  args: { connection: () => quickly() },
  play: async () => {
    await userEvent.click(
      screen.getByRole("button", { name: "Will it rain this week?" }),
    );
    await expect(title()).toHaveFocus();
    await replyShown();
    await expect(within(thread()).getByText("dry")).toBeVisible();
    await expect(title()).toHaveFocus();
  },
};

export const Loading: Story = {
  args: {
    connection: () => ({
      ...quickly(),
      followChat: () => ({
        [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => {}) }),
      }),
    }),
  },
  play: async () => {
    await userEvent.click(screen.getByRole("button", { name: "Chats" }));
    await userEvent.click(await screen.findByRole("button", { name: shade }));
    await motionDone();
    await expect(thread().querySelector(".skeleton .asked")).not.toBeNull();
    await expect(title()).toHaveFocus();
    await expect(messageBox()).toBeEnabled();
  },
};

const talk: Story = { play: () => openSavedChat(shade) };

export const Talking: Story = talk;
export const TalkingOnADesktop: Story = { ...talk, globals: onADesktop };
export const TalkingOnATabletUpright: Story = {
  ...talk,
  globals: { viewport: { value: "tabletUpright" } },
};
export const TalkingOnATabletSideways: Story = {
  ...talk,
  globals: { viewport: { value: "tabletSideways" } },
};
export const TalkingInTheDark: Story = {
  ...talk,
  globals: { ...wholeScreen.globals, theme: "dark" },
};

export const OpenedOnASavedChat: Story = {
  args: { connection: () => quickly(), open: "shade" },
  play: async () => {
    await expect(await within(thread()).findByText("hostas")).toBeVisible();
    await expect(title()).toHaveTextContent(shade);
    await expect(document.body).toHaveFocus();
    const chats = document.querySelectorAll(".side-list .side-row");
    await expect(chats[0]).toHaveTextContent("New chat");
    await expect(chats[1]).toHaveAttribute("aria-current", "page");
    await expect(spoken()).toBeEmptyDOMElement();
  },
};

export const TalkingInLargestText: Story = {
  play: async ({ canvasElement }) => {
    await openSavedChat(shade);
    await userEvent.click(screen.getByRole("button", { name: "Largest text" }));
    const { fontSize } = getComputedStyle(messageBox());
    await expect(Number.parseFloat(fontSize)).toBeCloseTo(23.2, 3);
    await expect(document.cookie).toContain(`${textSizeKey}=largest`);
    await expect(canvasElement.scrollWidth).toBeLessThanOrEqual(390);
  },
};

export const Streaming: Story = {
  args: { connection: () => quickly({ pace: 40 }) },
  play: async () => {
    await say(shade);
    await soon(() =>
      expect(thread().querySelector("[data-revealing]")).toHaveTextContent(
        "Ferns and hostas",
      ),
    );
    await expect(thread()).not.toHaveTextContent("**");
    await expect(spoken()).toBeEmptyDOMElement();
    await expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  },
};

export const FailedThenSentAgain: Story = {
  play: async ({ mount }) => {
    const connection = quickly();
    await mount(<GardenScreen connection={() => connection} />);
    connection.failNext();
    await say(shade);
    await within(thread()).findByText("The message was not sent.");
    await motionDone();
    await expect(messageBox()).toHaveValue(shade);
    await expect(messageBox()).toHaveFocus();
    await soon(() =>
      expect(spoken()).toHaveTextContent("The message was not sent."),
    );
    await pressEnter();
    await replyShown();
    await expect(
      within(thread()).queryByText("The message was not sent."),
    ).toBeNull();
    await expect(thread().querySelectorAll(".asked")).toHaveLength(1);
  },
};

export const FailedWhileWritingMore: Story = {
  play: async ({ mount }) => {
    const connection = quickly({ pace: 100 });
    await mount(<GardenScreen connection={() => connection} />);
    connection.failNext();
    await say(shade);
    await userEvent.type(messageBox(), "Or herbs?");
    await pressEnter();
    await expect(messageBox()).toHaveValue("Or herbs?");
    await within(thread()).findByText("The message was not sent.");
    await expect(messageBox()).toHaveValue("Or herbs?");
  },
};

export const OfflineThenBack: Story = {
  play: async ({ mount }) => {
    const connection = quickly();
    await mount(<GardenScreen connection={() => connection} />);
    await openSavedChat(shade);
    connection.goOffline();
    await say("And in winter?");
    await expect(
      await within(thread()).findByText("You are offline."),
    ).toBeVisible();
    await expect(messageBox()).toHaveValue("And in winter?");
    connection.goOnline();
    await pressEnter();
    await soon(() =>
      expect(thread().querySelectorAll(".said")).toHaveLength(3),
    );
    await replyShown();
    await expect(within(thread()).queryByText("You are offline.")).toBeNull();
  },
};

export const WaitingForAPerson: Story = {
  args: {
    connection: () =>
      quickly({
        replies: [
          [
            { kind: "words", text: "I can water it for you." },
            { kind: "wait", reason: "May I use the garden tap?" },
          ],
        ],
      }),
  },
  play: async () => {
    await say("Please water the ferns");
    await expect(
      await within(thread()).findByText(
        "Someone needs to answer before going on: May I use the garden tap?",
      ),
    ).toBeInTheDocument();
    await motionDone();
  },
};

export const BrokenCardInAReply: Story = {
  args: {
    connection: () =>
      quickly({
        replies: [
          [
            { kind: "words", text: "Water the ferns." },
            { kind: "card", card: { kind: "broken" } },
            { kind: "words", text: "Then rest." },
          ],
        ],
      }),
  },
  play: async () => {
    await say(shade);
    await replyShown();
    await soon(() =>
      expect(within(thread()).getByText("Then rest.")).toBeVisible(),
    );
    await soon(() =>
      expect(spoken()).toHaveTextContent("Water the ferns. Then rest."),
    );
  },
};

export const LongReply: Story = {
  args: {
    connection: () =>
      quickly({ replies: [[{ kind: "words", text: shadeReply.repeat(6) }]] }),
  },
  play: async () => {
    await say(shade);
    await replyShown();
    const { scrollHeight, scrollTop, clientHeight } = thread();
    await expect(scrollHeight).toBeGreaterThan(clientHeight);
    await expect(scrollHeight - scrollTop - clientHeight).toBeLessThanOrEqual(
      1,
    );
  },
};
