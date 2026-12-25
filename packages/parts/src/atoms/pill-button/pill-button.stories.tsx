import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { expectPressFeedback, pressByKeyboard } from "../press-feedback";
import { PillButton } from "./pill-button";

function drawnBy(element: HTMLElement): "react" | "redact" {
  return Object.keys(element).some((key) => key.startsWith("__reactFiber$"))
    ? "react"
    : "redact";
}

const meta = {
  title: "Atoms/Pill button",
  component: PillButton,
  args: { children: "Water the garden", onClick: fn() },
} satisfies Meta<typeof PillButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Main: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Water the garden" });
    await expect(button.className).toBe("pill pill-primary");
    await expect(button.getBoundingClientRect().height).toBe(44);
    await userEvent.click(button);
    await expect(args.onClick).toHaveBeenCalledTimes(1);
    await expect(drawnBy(button)).toBe(import.meta.env["RENDERER"]);
  },
};

export const Quiet: Story = {
  args: { emphasis: "quiet" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button").className).toBe("pill pill-quiet");
  },
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button");
    await expect(button).toHaveStyle({ opacity: "0.4", cursor: "default" });
    button.click();
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const Pressed: Story = {
  render: (args) => <PillButton {...args} data-pressed="" />,
  play: async ({ canvas }) => {
    await expectPressFeedback(canvas.getByRole("button"));
  },
};

export const Focused: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await pressByKeyboard(canvas.getByRole("button"));
    await userEvent.keyboard(" ");
    await expect(args.onClick).toHaveBeenCalledTimes(2);
  },
};
