import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn } from "storybook/test";
import { MessageBox } from "../message-box/message-box";
import { JumpArrow } from "./jump-arrow";

function DockWithArrow(props: ComponentProps<typeof JumpArrow>) {
  const [away, setAway] = useState(true);
  return (
    <div className="dock column" style={{ marginBlockStart: "4em" }}>
      {away ? (
        <JumpArrow
          fresh={props.fresh}
          onJump={() => {
            props.onJump();
            setAway(false);
          }}
        />
      ) : null}
      <MessageBox
        draft=""
        placeholder="Ask about your garden"
        busy={false}
        onDraft={() => {}}
        onSend={(event) => event.preventDefault()}
      />
    </div>
  );
}

const meta = {
  title: "Components/Jump arrow",
  component: JumpArrow,
  args: { fresh: false, onJump: fn() },
  render: (args) => <DockWithArrow {...args} />,
} satisfies Meta<typeof JumpArrow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AwayFromTheEnd: Story = {
  play: async ({ canvas }) => {
    const arrow = canvas.getByRole("button", {
      name: "Jump to the latest message",
    });
    await expect(arrow).toHaveClass("jump-to-latest", { exact: true });
    await expect(arrow).toHaveAttribute("data-fresh", "false");
    await expect(arrow).toHaveStyle({ width: "36px", height: "36px" });
  },
};

export const NewReplyWaiting: Story = {
  args: { fresh: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Jump to the new reply" }),
    ).toHaveAttribute("data-fresh", "true");
  },
};

export const HiddenAfterATap: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Jump to the latest message" }),
    );
    await expect(args.onJump).toHaveBeenCalledTimes(1);
    await expect(
      canvas.queryByRole("button", { name: /Jump/ }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByRole("textbox")).toHaveFocus();
  },
};

export const HiddenAfterAKeyPress: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /Jump/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onJump).toHaveBeenCalledTimes(1);
    await expect(canvas.getByRole("textbox")).toHaveFocus();
  },
};
