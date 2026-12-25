import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { pressByKeyboard } from "../../atoms/press-feedback";
import { IdeaCard } from "./idea-card";
import { herbIdea, longIdea, pictureIdea } from "./story-ideas";

const meta = {
  title: "Components/Idea card",
  component: IdeaCard,
  args: { idea: herbIdea, state: "offered", onChoose: fn() },
  decorators: [
    (Story) => (
      <ul aria-label="Garden ideas">
        <Story />
      </ul>
    ),
  ],
} satisfies Meta<typeof IdeaCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Offered: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const button = canvas.getByRole("button", {
      name: "Pick this one A pot of herbs by the back door",
    });
    await expect(button.getBoundingClientRect().height).toBe(36);
    await expect(getComputedStyle(button, "::before").height).toBe("44px");
    await userEvent.click(button);
    await expect(args.onChoose).toHaveBeenCalledTimes(1);
  },
};

export const Focused: Story = {
  play: async ({ args, canvas }) => {
    await pressByKeyboard(canvas.getByRole("button"));
    await expect(args.onChoose).toHaveBeenCalledTimes(1);
  },
};

export const Busy: Story = {
  args: { state: "busy" },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole("button");
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await pressByKeyboard(button);
    await expect(args.onChoose).not.toHaveBeenCalled();
  },
};

export const Chosen: Story = {
  args: { state: "chosen" },
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", {
      name: "Chosen A pot of herbs by the back door",
    });
    await expect(button.querySelector("svg")).toBeVisible();
    await expect(button).toHaveStyle({ opacity: "1" });
  },
};

export const NotChosen: Story = {
  args: { state: "quiet", idea: pictureIdea },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
};

export const WithPicture: Story = {
  args: { idea: pictureIdea },
  play: async ({ canvas }) => {
    const picture = canvas.getByAltText("Herbs in a clay pot");
    await waitFor(() =>
      expect(picture.parentElement).toHaveAttribute("data-state", "ready"),
    );
  },
};

export const PictureThatFailed: Story = {
  args: {
    idea: {
      ...herbIdea,
      picture: { src: "data:image/png,broken", alt: "Herbs in a clay pot" },
    },
  },
  play: async ({ canvas }) => {
    const frame = canvas.getByAltText("Herbs in a clay pot").parentElement;
    await waitFor(() => expect(frame).toHaveAttribute("data-state", "failed"));
    const { width, height } = frame?.getBoundingClientRect() ?? {};
    await expect(height).toBeCloseTo(width ?? 0, 1);
  },
};

export const NoDetail: Story = {
  args: { idea: { id: "rain", title: "A rain barrel", send: "Tell me more" } },
};

export const LongWords: Story = {
  args: { idea: { ...pictureIdea, ...longIdea } },
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async ({ canvasElement }) => {
    const { scrollWidth, clientWidth } = canvasElement;
    await expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  },
};
