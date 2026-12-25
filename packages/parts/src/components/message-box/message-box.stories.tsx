import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type FormEvent, useState } from "react";
import { expect, fireEvent, fn } from "storybook/test";
import { MessageBox } from "./message-box";

function WritableBox(props: ComponentProps<typeof MessageBox>) {
  const [draft, setDraft] = useState(props.draft);
  return (
    <MessageBox
      {...props}
      draft={draft}
      onDraft={(text) => {
        props.onDraft(text);
        setDraft(text);
      }}
    />
  );
}

const pressEnter = (words: HTMLElement, keys: KeyboardEventInit = {}) =>
  fireEvent.keyDown(words, {
    key: "Enter",
    keyCode: 13,
    bubbles: true,
    cancelable: true,
    ...keys,
  });

const meta = {
  title: "Components/Message box",
  component: MessageBox,
  args: {
    draft: "",
    placeholder: "Ask about your garden",
    busy: false,
    onDraft: fn(),
    onSend: fn((event: FormEvent) => event.preventDefault()),
  },
  render: (args) => <WritableBox {...args} />,
} satisfies Meta<typeof MessageBox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas, canvasElement }) => {
    const words = canvas.getByRole("textbox", { name: "Message" });
    await expect(words).toHaveAttribute("id", "message-box");
    await expect(words).toHaveAttribute("rows", "1");
    await expect(words).toHaveAttribute("enterkeyhint", "send");
    await expect(words).toHaveAttribute("placeholder", "Ask about your garden");
    await expect(canvas.getByRole("button", { name: "Send" })).toBeDisabled();
    await expect(
      canvasElement.querySelector("form")?.getBoundingClientRect().height,
    ).toBe(52);
  },
};

export const OnlySpaces: Story = {
  args: { draft: "  \n " },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Send" })).toBeDisabled();
  },
};

export const Typing: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const words = canvas.getByRole("textbox");
    await userEvent.type(words, "When do I plant peas?");
    await expect(args.onDraft).toHaveBeenLastCalledWith(
      "When do I plant peas?",
    );
    await expect(args.onSend).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Send" }));
    await expect(args.onSend).toHaveBeenCalledTimes(1);
    await expect(await pressEnter(words)).toBe(false);
    await expect(args.onSend).toHaveBeenCalledTimes(2);
    await expect(words).toHaveValue("When do I plant peas?");
  },
};

export const NewLineWithShift: Story = {
  args: { draft: "Peas" },
  play: async ({ args, canvas, userEvent }) => {
    const words = canvas.getByRole("textbox");
    const oneLine = words.getBoundingClientRect().height;
    await expect(await pressEnter(words, { shiftKey: true })).toBe(true);
    await userEvent.type(words, "{Shift>}{Enter}{/Shift}and beans");
    await expect(words).toHaveValue("Peas\nand beans");
    await expect(args.onSend).not.toHaveBeenCalled();
    await expect(words.getBoundingClientRect().height).toBeGreaterThan(oneLine);
  },
};

export const ComposingKeyboard: Story = {
  args: { draft: "えんどう" },
  play: async ({ args, canvas }) => {
    const words = canvas.getByRole("textbox");
    await expect(await pressEnter(words, { isComposing: true })).toBe(false);
    await expect(await pressEnter(words, { keyCode: 229 })).toBe(false);
    await expect(args.onSend).not.toHaveBeenCalled();
    await expect(await pressEnter(words)).toBe(false);
    await expect(args.onSend).toHaveBeenCalledTimes(1);
  },
};

export const Busy: Story = {
  args: { draft: "And tomatoes?", busy: true },
  play: async ({ canvas, userEvent }) => {
    const words = canvas.getByRole("textbox");
    await expect(canvas.getByRole("button", { name: "Send" })).toBeDisabled();
    await userEvent.type(words, " Or beans?");
    await expect(words).toHaveValue("And tomatoes? Or beans?");
  },
};

export const Focused: Story = {
  args: { draft: "Peas" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("textbox")).toHaveFocus();
    await expect(canvas.getByRole("textbox")).toHaveStyle({
      outlineStyle: "none",
    });
    await userEvent.tab();
    const send = canvas.getByRole("button", { name: "Send" });
    await expect(send).toHaveFocus();
    await expect(send).toHaveStyle({
      outlineStyle: "solid",
      outlineWidth: "2px",
    });
  },
};

const longDraft =
  "I have a long and narrow garden bed beside the fence, with sun until noon. ".repeat(
    8,
  );

export const PhoneInLargestText: Story = {
  args: { draft: longDraft },
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(390);
    const words = canvas.getByRole("textbox");
    await expect(words.getBoundingClientRect().height).toBeCloseTo(208.8, 1);
    await expect(words.scrollHeight).toBeGreaterThan(209);
    await expect(document.documentElement.scrollWidth).toBe(390);
  },
};
