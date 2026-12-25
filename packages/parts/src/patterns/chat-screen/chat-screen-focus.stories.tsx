import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import {
  type GardenScreen,
  messageBox,
  openSavedChat,
  quickly,
  replyShown,
  say,
  soon,
  thread,
  title,
  wholeScreen,
} from "./story-screen";

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Focus",
  args: { connection: () => quickly() },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const chatsButton = () => screen.getByRole("button", { name: "Chats" });
const openDrawer = async () => {
  await userEvent.click(chatsButton());
  return screen.getByRole("dialog", { name: "Chats" });
};

export const DrawerOpen: Story = {
  play: async () => {
    const drawer = await openDrawer();
    await expect(drawer).toBeVisible();
    await expect(
      within(drawer).getAllByRole("button", { name: "New chat" })[0],
    ).toHaveFocus();
    await expect(document.querySelector("main")).toHaveAttribute("inert");
  },
};

export const DrawerClosedByEscape: Story = {
  play: async () => {
    await openDrawer();
    await userEvent.keyboard("{Escape}");
    await expect(screen.queryByRole("dialog")).toBeNull();
    await expect(chatsButton()).toHaveFocus();
    await expect(chatsButton()).toHaveAttribute("aria-expanded", "false");
  },
};

export const DrawerClosedByATapOutside: Story = {
  play: async () => {
    await openDrawer();
    const outside = document.querySelector(".scrim");
    if (outside === null) throw new Error("Nothing covers the thread.");
    await userEvent.click(outside);
    await expect(screen.queryByRole("dialog")).toBeNull();
    await expect(chatsButton()).toHaveFocus();
  },
};

export const ChosenChat: Story = {
  play: async () => {
    await openSavedChat("Give me some ideas");
    await expect(screen.queryByRole("dialog")).toBeNull();
    await expect(title()).toHaveFocus();
    await expect(title()).toHaveTextContent("Give me some ideas");
  },
};

export const NewChat: Story = {
  play: async () => {
    await openSavedChat("Give me some ideas");
    const drawer = await openDrawer();
    const [newChat] = within(drawer).getAllByRole("button", {
      name: "New chat",
    });
    if (newChat === undefined) throw new Error("There is no New chat button.");
    await userEvent.click(newChat);
    await expect(title()).toHaveTextContent("New chat");
    await expect(messageBox()).toHaveFocus();
  },
};

const openIdeas = () => {
  const sets = screen.getAllByRole("list", { name: "Garden ideas" });
  return within(sets.at(-1) ?? thread());
};

export const ReopenedWithCards: Story = {
  play: async () => {
    await openSavedChat("Give me some ideas");
    const [answered] = screen.getAllByRole("list", { name: "Garden ideas" });
    if (answered === undefined) throw new Error("No ideas were drawn.");
    await expect(
      within(answered).getByRole("button", { name: /^Chosen A row of ferns/ }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(answered).toHaveAttribute("data-fresh", "false");
    await expect(
      within(thread()).getAllByText(
        "This part of the chat can't be shown here.",
      ),
    ).toHaveLength(2);
    await expect(
      screen.getByRole("img", { name: "A yellow flower on green grass" }),
    ).toBeVisible();
    await expect(
      openIdeas().getByRole("button", {
        name: /^Pick this one A pot of herbs/,
      }),
    ).toHaveAttribute("aria-disabled", "false");
  },
};

export const ChosenIdea: Story = {
  play: async () => {
    await say("Give me an idea");
    await replyShown();
    const herbs = await screen.findByRole("button", {
      name: /^Pick this one A pot of herbs/,
    });
    await expect(
      screen.getByRole("list", { name: "Garden ideas" }),
    ).toHaveAttribute("data-fresh", "true");
    await userEvent.click(herbs);
    await expect(title()).toHaveFocus();
    await expect(herbs).toHaveAccessibleName(/^Chosen/);
    await soon(() =>
      expect(
        screen.getByRole("img", { name: "A yellow flower on green grass" }),
      ).toBeVisible(),
    );
    await replyShown();
    await expect(herbs).toHaveAccessibleName(/^Chosen/);
    await expect(thread().querySelectorAll(".asked")).toHaveLength(2);
  },
};

export const IdeaNotAnswered: Story = {
  play: async () => {
    await say("Give me an idea");
    await replyShown();
    await say("Something else please");
    await replyShown();
    await expect(
      screen.getByRole("button", { name: /^Pick this one A pot of herbs/ }),
    ).toHaveAttribute("aria-disabled", "true");
  },
};

export const IdeaThatWasNotSent: Story = {
  play: async ({ mount, args }) => {
    const connection = quickly();
    const { component: Screen } = wholeScreen;
    await mount(<Screen {...args} connection={() => connection} />);
    await openSavedChat("Give me some ideas");
    connection.failNext();
    const herbs = openIdeas().getByRole("button", { name: /A pot of herbs/ });
    await userEvent.click(herbs);
    await within(thread()).findByText("The message was not sent.");
    await expect(herbs).toHaveAccessibleName(/^Pick this one/);
    await expect(messageBox()).toHaveValue("Help me plant a pot of herbs");
    await userEvent.click(herbs);
    await soon(() => expect(herbs).toHaveAccessibleName(/^Chosen/));
    await replyShown();
  },
};
