import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { FormattedText } from "./formatted-text";

const meta = {
  title: "Atoms/Formatted text",
  component: FormattedText,
  render: (args) => (
    <p>
      <FormattedText {...args} />
    </p>
  ),
} satisfies Meta<typeof FormattedText>;

export default meta;

type Story = StoryObj<typeof meta>;

const drawn = (canvasElement: HTMLElement): string | undefined =>
  canvasElement.querySelector("p")?.innerHTML;

export const Plain: Story = {
  args: { text: "Ferns like shade." },
  play: async ({ canvasElement }) => {
    await expect(drawn(canvasElement)).toBe("Ferns like shade.");
  },
};

export const Bold: Story = {
  args: { text: "Water **every morning** in summer." },
  play: async ({ canvasElement }) => {
    await expect(drawn(canvasElement)).toBe(
      "Water <strong>every morning</strong> in summer.",
    );
  },
};

export const Italic: Story = {
  args: { text: "Mint spreads *very* quickly." },
  play: async ({ canvasElement }) => {
    await expect(drawn(canvasElement)).toBe(
      "Mint spreads <em>very</em> quickly.",
    );
  },
};

export const LooseStars: Story = {
  args: { text: "A bed of 2 * 3 metres.\nWater it **every mor" },
  play: async ({ canvasElement }) => {
    await expect(drawn(canvasElement)).toBe(
      "A bed of 2 * 3 metres.\nWater it **every mor",
    );
  },
};

const linkedFern = (text: string) =>
  text
    .split(/(tree fern)/)
    .map((part) =>
      part === "tree fern" ? <a href="#tree-fern">{part}</a> : part,
    );

export const ProjectLinks: Story = {
  args: {
    text: "Try a tree fern, or a **small tree fern**.",
    drawText: linkedFern,
  },
  play: async ({ canvas }) => {
    const links = canvas.getAllByRole("link", { name: "tree fern" });
    await expect(links).toHaveLength(2);
    await expect(links[1]?.closest("strong")).toHaveTextContent(
      "small tree fern",
    );
  },
};
