import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Notice } from "./notice";

const meta = {
  title: "Components/Notice",
  component: Notice,
} satisfies Meta<typeof Notice>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Problem: Story = {
  args: { text: "The garden shed did not answer. Please send that again." },
  play: async ({ canvas, canvasElement }) => {
    const notice = canvasElement.querySelector("p");
    await expect(notice).toHaveClass("notice", { exact: true });
    await expect(notice?.firstElementChild).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    await expect(
      canvas.getByText(
        "The garden shed did not answer. Please send that again.",
      ),
    ).toBe(notice?.lastElementChild);
  },
};

export const WaitingForAPerson: Story = {
  args: {
    text: "A gardener needs to look before going on: which tap may I use?",
  },
};
