import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { pressByKeyboard } from "../press-feedback";
import { SuggestionChip } from "./suggestion-chip";

const meta = {
  title: "Atoms/Suggestion chip",
  component: SuggestionChip,
  args: { text: "Plants for shade", busy: false, onAsk: fn() },
} satisfies Meta<typeof SuggestionChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Rest: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const chip = canvas.getByRole("button", { name: "Plants for shade" });
    await expect(chip).toHaveAttribute("aria-disabled", "false");
    await expect(chip.getBoundingClientRect().height).toBe(44);
    await userEvent.click(chip);
    await expect(args.onAsk).toHaveBeenCalledExactlyOnceWith(
      "Plants for shade",
    );
  },
};

export const Busy: Story = {
  args: { busy: true },
  play: async ({ canvas, userEvent }) => {
    const chip = canvas.getByRole("button");
    await expect(chip).toHaveAttribute("aria-disabled", "true");
    await expect(chip).toHaveStyle({ opacity: "0.5" });
    await userEvent.tab();
    await expect(chip).toHaveFocus();
  },
};

export const Focused: Story = {
  play: async ({ args, canvas }) => {
    await pressByKeyboard(canvas.getByRole("button"));
    await expect(args.onAsk).toHaveBeenCalledExactlyOnceWith(
      "Plants for shade",
    );
  },
};
