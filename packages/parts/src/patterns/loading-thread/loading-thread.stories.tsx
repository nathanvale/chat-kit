import type { Meta, StoryObj } from "@storybook/react-vite";
import type { FormEvent } from "react";
import { expect, fn } from "storybook/test";
import { gardenWords } from "../chat-screen/story-chats";
import { underATitle } from "../thread/story-thread";
import { LoadingThread } from "./loading-thread";

const meta = {
  ...underATitle,
  title: "Patterns/Loading thread",
  component: LoadingThread,
  args: {
    box: {
      draft: "",
      placeholder: gardenWords.placeholder,
      busy: false,
      onDraft: fn(),
      onSend: fn((event: FormEvent) => event.preventDefault()),
    },
  },
} satisfies Meta<typeof LoadingThread>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvas, canvasElement }) => {
    const shapes = canvasElement.querySelector(".messages");
    await expect(shapes).toHaveClass("messages", "column", "skeleton");
    await expect(shapes).toHaveAttribute("aria-hidden", "true");
    await expect(shapes?.children).toHaveLength(2);
    await expect(canvas.getByRole("textbox")).toBeEnabled();
  },
};

export const OnADesktop: Story = {
  globals: { viewport: { value: "desktop" } },
};
