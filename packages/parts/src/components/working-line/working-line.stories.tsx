import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { WorkingLine } from "./working-line";

const meta = {
  title: "Components/Working line",
  component: WorkingLine,
  args: { text: "Having a think.", step: null, working: true, quiet: false },
} satisfies Meta<typeof WorkingLine>;

export default meta;

type Story = StoryObj<typeof meta>;

const lineIn = (root: HTMLElement): Element | null =>
  root.querySelector(".working");

export const Working: Story = {
  play: async ({ canvasElement }) => {
    const line = lineIn(canvasElement);
    await expect(line?.outerHTML).toBe(
      '<p class="working" data-quiet="false">Having a think<span>.</span><span>.</span><span>.</span></p>',
    );
    await expect(line).toBeVisible();
  },
};

export const NamedStep: Story = {
  args: { step: "Checking the weather." },
  play: async ({ canvasElement }) => {
    await expect(lineIn(canvasElement)).toHaveTextContent(
      "Checking the weather...",
    );
  },
};

export const Quiet: Story = {
  args: { quiet: true },
  play: async ({ canvasElement }) => {
    await expect(lineIn(canvasElement)).not.toBeVisible();
    await expect(lineIn(canvasElement)?.getBoundingClientRect().height).toBe(
      26,
    );
  },
};

export const NotWorking: Story = {
  args: { working: false },
  play: async ({ canvasElement }) => {
    await expect(lineIn(canvasElement)).not.toBeVisible();
  },
};
