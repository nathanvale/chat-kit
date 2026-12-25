import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ChatRow } from "./chat-row";

const meta = {
  title: "Components/Chat row",
  component: ChatRow,
  args: { title: "Plants for shade", current: false, onChoose: fn() },
  decorators: [
    (Story) => (
      <ul className="side-list" style={{ inlineSize: "15.5em" }}>
        <li>
          <Story />
        </li>
      </ul>
    ),
  ],
} satisfies Meta<typeof ChatRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Rest: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const row = canvas.getByRole("button", { name: "Plants for shade" });
    await expect(row.outerHTML).toBe(
      '<button type="button" class="side-row">Plants for shade</button>',
    );
    await expect(row.getBoundingClientRect().height).toBe(44);
    await userEvent.click(row);
    await expect(args.onChoose).toHaveBeenCalledTimes(1);
  },
};

export const Current: Story = {
  args: { current: true },
  play: async ({ canvas }) => {
    const row = canvas.getByRole("button");
    await expect(row).toHaveAttribute("aria-current", "true");
    await expect(getComputedStyle(row).backgroundColor).not.toBe(
      "rgba(0, 0, 0, 0)",
    );
  },
};

export const Focused: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button")).toHaveFocus();
    await expect(canvas.getByRole("button")).toHaveStyle({
      outlineWidth: "2px",
    });
    await userEvent.keyboard("{Enter}");
    await expect(args.onChoose).toHaveBeenCalledTimes(1);
  },
};

export const LongTitle: Story = {
  args: { title: "Which vegetables can I still plant before the first frost?" },
  play: async ({ canvas }) => {
    const row = canvas.getByRole("button");
    await expect(row.scrollWidth).toBe(row.clientWidth);
  },
};
