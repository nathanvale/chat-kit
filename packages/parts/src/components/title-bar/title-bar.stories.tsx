import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { chatDrawerId, chatTitleId, TitleBar } from "./title-bar";

const meta = {
  title: "Components/Title bar",
  component: TitleBar,
  args: {
    title: "Plants for shade",
    sideOpen: false,
    textSize: "standard",
    onChats: fn(),
    onTextSize: fn(),
  },
  render: (args) => (
    <>
      <TitleBar {...args} />
      <div id={chatDrawerId} />
    </>
  ),
} satisfies Meta<typeof TitleBar>;

export default meta;

type Story = StoryObj<typeof meta>;

const longTitle =
  "Which vegetables, herbs and flowers can I still plant before the first frost";

export const Wide: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.queryByRole("button", { name: "Chats" }),
    ).not.toBeInTheDocument();
    const title = canvas.getByRole("heading", {
      level: 1,
      name: "Plants for shade",
    });
    title.focus();
    await expect(document.activeElement?.id).toBe(chatTitleId);
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(args.onTextSize).toHaveBeenCalledExactlyOnceWith("larger");
  },
};

export const Narrow: Story = {
  globals: { viewport: { value: "phone" } },
  play: async ({ args, canvas, userEvent }) => {
    const chats = canvas.getByRole("button", { name: "Chats" });
    await expect(chats).toHaveAttribute("aria-expanded", "false");
    await expect(chats).toHaveAttribute("aria-controls", "chat-drawer");
    await userEvent.click(chats);
    await expect(args.onChats).toHaveBeenCalledTimes(1);
  },
};

export const NarrowWithChatsOpen: Story = {
  args: { sideOpen: true },
  globals: { viewport: { value: "phone" } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Chats" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};

export const LongTitle: Story = { args: { title: longTitle } };

export const PhoneInLargestText: Story = {
  args: { title: longTitle, textSize: "largest" },
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(390);
    await expect(document.documentElement.scrollWidth).toBe(390);
    for (const button of canvas.getAllByRole("button")) {
      await expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(
        44,
      );
      await expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
        390,
      );
    }
  },
};
