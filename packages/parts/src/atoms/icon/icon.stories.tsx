import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { JumpIcon, NewChatIcon, NoticeIcon, SendIcon, SideIcon } from "./icon";

const meta = {
  title: "Atoms/Icon",
  component: SendIcon,
  play: async ({ canvasElement }) => {
    const icon = canvasElement.querySelector("svg");
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    await expect(icon?.getBoundingClientRect().width).toBe(20);
  },
} satisfies Meta<typeof SendIcon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Send: Story = {};

export const Notice: Story = { render: () => <NoticeIcon /> };

export const NewChat: Story = { render: () => <NewChatIcon /> };

export const Side: Story = { render: () => <SideIcon /> };

export const Jump: Story = { render: () => <JumpIcon /> };
