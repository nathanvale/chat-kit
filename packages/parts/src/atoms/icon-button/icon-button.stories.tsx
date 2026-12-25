import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef } from "react";
import { expect, fn } from "storybook/test";
import { NewChatIcon } from "../icon/icon";
import { expectPressFeedback, pressByKeyboard } from "../press-feedback";
import { IconButton } from "./icon-button";

const meta = {
  title: "Atoms/Icon button",
  component: IconButton,
  args: { label: "New chat", children: <NewChatIcon />, onClick: fn() },
} satisfies Meta<typeof IconButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Rest: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "New chat" });
    await expect(button.className).toBe("icon-button");
    await expect(button.getBoundingClientRect().width).toBe(44);
    await expect(button.getBoundingClientRect().height).toBe(44);
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

export const Pressed: Story = {
  render: (args) => <IconButton {...args} data-pressed="" />,
  play: async ({ canvas }) => {
    await expectPressFeedback(canvas.getByRole("button"));
  },
};

export const Focused: Story = {
  play: async ({ args, canvas }) => {
    await pressByKeyboard(canvas.getByRole("button"));
    await expect(args.onClick).toHaveBeenCalledTimes(1);
  },
};

function FocusedFromElsewhere() {
  const newChat = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button type="button" onClick={() => newChat.current?.focus()}>
        Go to New chat
      </button>
      <IconButton ref={newChat} className="only-wide" label="New chat">
        <NewChatIcon />
      </IconButton>
    </>
  );
}

export const FocusedThroughItsRef: Story = {
  render: () => <FocusedFromElsewhere />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Go to New chat" }),
    );
    const button = canvas.getByRole("button", { name: "New chat" });
    await expect(button).toHaveFocus();
    await expect(button.className).toBe("icon-button only-wide");
  },
};
