import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

function SetupButton() {
  const [watered, setWatered] = useState(0);
  return (
    <button type="button" onClick={() => setWatered(watered + 1)}>
      Water the garden: {watered}
    </button>
  );
}

function drawnBy(element: HTMLElement): "react" | "redact" {
  return Object.keys(element).some((key) => key.startsWith("__reactFiber$"))
    ? "react"
    : "redact";
}

const meta = {
  title: "Setup/Button",
  component: SetupButton,
} satisfies Meta<typeof SetupButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole("button", { name: "Water the garden: 0" });
    await userEvent.click(button);
    await expect(button).toHaveAccessibleName("Water the garden: 1");
    await expect(drawnBy(button)).toBe(import.meta.env["RENDERER"]);
  },
};

export const TextSize: Story = {
  globals: { textSize: "largest" },
  render: () => <p>The garden is dry today.</p>,
  play: async ({ canvas }) => {
    const line = canvas.getByText("The garden is dry today.");
    await expect(
      Number.parseFloat(getComputedStyle(line).fontSize),
    ).toBeCloseTo(23.2, 2);
  },
};
