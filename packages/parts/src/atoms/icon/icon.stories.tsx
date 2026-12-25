import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import {
  AddPictureIcon,
  JumpIcon,
  NewChatIcon,
  NoticeIcon,
  PastePictureIcon,
  RemoveIcon,
  SendIcon,
  SideIcon,
} from "./icon";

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

export const AddPicture: Story = { render: () => <AddPictureIcon /> };

export const PastePicture: Story = { render: () => <PastePictureIcon /> };

export const Remove: Story = { render: () => <RemoveIcon /> };
