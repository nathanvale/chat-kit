import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn } from "storybook/test";
import { QuickReplies } from "./quick-replies";

const meta = {
  title: "Components/Quick replies",
  component: QuickReplies,
  args: {
    replies: [
      "Plants for shade",
      "A snack for a picnic",
      "Will it rain today?",
    ],
    label: "Ideas to try",
    busy: false,
    onSend: fn(),
  },
  globals: { viewport: { value: "phone" } },
} satisfies Meta<typeof QuickReplies>;

export default meta;

type Story = StoryObj<typeof meta>;

const sourceMarkup =
  '<ul class="ideas" aria-label="Ideas to try"><li><button type="button" class="idea" aria-disabled="false">Plants for shade</button></li></ul>';

export const OnTheWelcome: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "A snack for a picnic" }),
    );
    await expect(args.onSend).toHaveBeenCalledExactlyOnceWith(
      "A snack for a picnic",
    );
  },
};

export const SameMarkupAsTheSource: Story = {
  args: { replies: ["Plants for shade"] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list").outerHTML).toBe(sourceMarkup);
  },
};

export const Busy: Story = {
  args: { busy: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(
      canvas.getByRole("button", { name: "Plants for shade" }),
    ).toHaveFocus();
    await expect(args.onSend).not.toHaveBeenCalled();
  },
};

export const Hidden: Story = {
  args: { hidden: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("list")).toBeNull();
    await expect(
      canvas.getByText("Plants for shade").getClientRects(),
    ).toHaveLength(0);
  },
};

function HiddenOnceUsed({
  onSend,
  ...row
}: ComponentProps<typeof QuickReplies>) {
  const [used, setUsed] = useState(false);
  return (
    <div className="messages column">
      <p className="asked">What can I plant in a small shady yard?</p>
      <p className="said">
        Ferns and hostas both like shade. Would you like to know more?
      </p>
      <QuickReplies
        {...row}
        hidden={used}
        onSend={(text) => {
          setUsed(true);
          onSend(text);
        }}
      />
    </div>
  );
}

const afterAReply = {
  replies: ["Tell me about ferns", "How much water?", "Something I can eat"],
  label: "Quick replies",
};

export const UnderAReply: Story = {
  args: afterAReply,
  render: HiddenOnceUsed,
};

export const HiddenAfterUse: Story = {
  args: afterAReply,
  render: HiddenOnceUsed,
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await expect(args.onSend).toHaveBeenCalledExactlyOnceWith(
      "Tell me about ferns",
    );
    await expect(canvas.queryByRole("list")).toBeNull();
  },
};

export const LongWordsInLargestText: Story = {
  args: {
    replies: [
      "Which plants stay green in a corner that never gets any sun at all?",
      "Water",
    ],
  },
  globals: { textSize: "largest" },
  play: async ({ canvasElement }) => {
    const { scrollWidth, clientWidth } = canvasElement;
    await expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  },
};
