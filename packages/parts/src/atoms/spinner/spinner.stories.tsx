import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Spinner } from "./spinner";

const meta = {
  title: "Atoms/Spinner",
  component: Spinner,
  decorators: [
    (Story) => (
      <p style={{ display: "flex", alignItems: "center", gap: "0.45em" }}>
        <Story />
        Getting the garden plan ready
      </p>
    ),
  ],
} satisfies Meta<typeof Spinner>;

export default meta;

type Story = StoryObj<typeof meta>;

export const BesideText: Story = {
  play: async ({ canvasElement }) => {
    const spinner = canvasElement.querySelector(".spinner");
    await expect(spinner).toHaveAttribute("aria-hidden", "true");
    await expect(spinner?.getBoundingClientRect().width).toBeCloseTo(15.2, 1);
  },
};

export const Large: Story = {
  args: { size: "large" },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector(".spinner")).toHaveStyle({
      width: "32px",
      height: "32px",
    });
  },
};
