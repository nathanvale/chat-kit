import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn } from "storybook/test";
import { TextSizeControl } from "./text-size-control";

function ChosenTextSize(props: ComponentProps<typeof TextSizeControl>) {
  const [textSize, setTextSize] = useState(props.textSize);
  return (
    <TextSizeControl
      textSize={textSize}
      onTextSize={(size) => {
        props.onTextSize(size);
        setTextSize(size);
      }}
    />
  );
}

const meta = {
  title: "Components/Text size control",
  component: TextSizeControl,
  args: { textSize: "standard", onTextSize: fn() },
  render: (args) => <ChosenTextSize {...args} />,
} satisfies Meta<typeof TextSizeControl>;

export default meta;

type Story = StoryObj<typeof meta>;

const pressedNames = (buttons: readonly HTMLElement[]) =>
  buttons
    .filter((button) => button.ariaPressed === "true")
    .map((button) => button.ariaLabel);

export const Standard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole("group", { name: "Text size" }),
    ).toHaveTextContent("AAA");
    const buttons = canvas.getAllByRole("button");
    await expect(pressedNames(buttons)).toEqual(["Standard text"]);
    await userEvent.click(canvas.getByRole("button", { name: "Larger text" }));
    await expect(args.onTextSize).toHaveBeenLastCalledWith("larger");
    await expect(pressedNames(buttons)).toEqual(["Larger text"]);
    await userEvent.tab();
    await userEvent.keyboard(" ");
    await expect(args.onTextSize).toHaveBeenLastCalledWith("largest");
    await expect(pressedNames(buttons)).toEqual(["Largest text"]);
  },
};

export const Larger: Story = { args: { textSize: "larger" } };

export const Largest: Story = { args: { textSize: "largest" } };
