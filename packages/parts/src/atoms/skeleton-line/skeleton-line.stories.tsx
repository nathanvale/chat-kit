import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { SkeletonLines } from "./skeleton-line";

const meta = {
  title: "Atoms/Skeleton line",
  component: SkeletonLines,
  play: async ({ canvas, canvasElement }) => {
    const lines = canvasElement.querySelector(".skeleton");
    await expect(lines).toHaveAttribute("aria-busy", "true");
    await expect(lines).toHaveProperty("inert", true);
    await expect(canvas.queryByRole("button")).toBeNull();
    const line = canvasElement.querySelector(".skeleton :is(p, button)");
    await expect(line).toHaveStyle({ color: "rgba(0, 0, 0, 0)" });
  },
} satisfies Meta<typeof SkeletonLines>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Reply: Story = {
  args: {
    tag: "div",
    className: "messages column",
    children: (
      <>
        <p className="asked">A question about ferns</p>
        <p className="said">A reply that runs over a few lines.</p>
      </>
    ),
  },
};

export const Rows: Story = {
  args: {
    tag: "ul",
    className: "side-list",
    children: ["first", "second", "third", "fourth"].map((row) => (
      <li key={row}>
        <button type="button" className="side-row">
          A saved chat
        </button>
      </li>
    )),
  },
};
