import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import { PictureCard } from "./picture-card";
import {
  brokenPicture,
  longPicture,
  tallPicture,
  widePicture,
} from "./story-pictures";

const save = fn();
const another = fn();

const meta = {
  title: "Components/Picture card",
  component: PictureCard,
  args: {
    picture: widePicture,
    title: "Rain on the way",
    detail: "The garden bed gets a good soak this afternoon.",
    actions: [
      { label: "Draw another", onPress: another },
      { label: "Save picture", emphasis: "main", onPress: save },
    ],
  },
  globals: { viewport: { value: "phone" } },
} satisfies Meta<typeof PictureCard>;

export default meta;

type Story = StoryObj<typeof meta>;

function frameIn(canvasElement: HTMLElement): HTMLElement {
  const frame = canvasElement.querySelector<HTMLElement>(".picture-frame");
  if (frame === null) throw new Error("The picture card drew no frame.");
  return frame;
}

function holdPictures() {
  const hold = (event: Event) => {
    if (event.isTrusted && event.target instanceof HTMLImageElement) {
      event.stopImmediatePropagation();
    }
  };
  document.addEventListener("load", hold, true);
  return () => document.removeEventListener("load", hold, true);
}

function neverSeen(picture: typeof widePicture): typeof widePicture {
  return { ...picture, src: `${picture.src}#${crypto.randomUUID()}` };
}

function StillLoading(card: ComponentProps<typeof PictureCard>) {
  const [picture] = useState(() => neverSeen(widePicture));
  return <PictureCard {...card} picture={picture} />;
}

async function expectReady(canvasElement: HTMLElement) {
  await waitFor(() =>
    expect(frameIn(canvasElement)).toHaveAttribute("data-state", "ready"),
  );
}

export const Ready: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expectReady(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Save picture Rain on the way" }),
    );
    await expect(save).toHaveBeenCalledTimes(1);
    await expect(another).not.toHaveBeenCalled();
  },
};

export const ByKeyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: "Draw another Rain on the way" }),
    ).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await userEvent.tab();
    await userEvent.keyboard(" ");
    await expect(another).toHaveBeenCalledTimes(1);
    await expect(save).toHaveBeenCalledTimes(1);
  },
};

export const Loading: Story = {
  beforeEach: holdPictures,
  render: StillLoading,
  play: async ({ canvasElement }) => {
    await expect(frameIn(canvasElement)).toHaveAttribute(
      "data-state",
      "loading",
    );
    const waiting = canvasElement.querySelector(".picture-frame-waiting p");
    await expect(waiting?.getBoundingClientRect().height).toBeCloseTo(
      frameIn(canvasElement).getBoundingClientRect().height,
      1,
    );
  },
};

export const NothingMovesWhenItArrives: Story = {
  beforeEach: holdPictures,
  render: StillLoading,
  play: async ({ canvas, canvasElement }) => {
    const button = canvas.getByRole("button", { name: /^Save picture/ });
    const before = button.getBoundingClientRect().top;
    const frame = frameIn(canvasElement);
    await expect(frame).toHaveAttribute("data-state", "loading");
    const { width, height } = frame.getBoundingClientRect();
    await expect(width / height).toBeCloseTo(1.6, 2);
    canvas.getByRole("img").dispatchEvent(new Event("load"));
    await expectReady(canvasElement);
    await expect(button.getBoundingClientRect().top).toBe(before);
  },
};

export const Failed: Story = {
  args: { picture: brokenPicture },
  play: async ({ canvas, canvasElement }) => {
    await expect(
      await canvas.findByText("This picture could not be loaded."),
    ).toBeVisible();
    await expect(
      canvas.getByText("A rain cloud over a garden bed"),
    ).toBeVisible();
    const { width, height } = frameIn(canvasElement).getBoundingClientRect();
    await expect(width / height).toBeCloseTo(1.6, 2);
  },
};

export const FailedInLargestText: Story = {
  args: { picture: { ...brokenPicture, width: 1200, height: 200 } },
  globals: { textSize: "largest" },
  play: async ({ canvas, canvasElement }) => {
    const words = await canvas.findByText("A rain cloud over a garden bed");
    await expect(words.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      frameIn(canvasElement).getBoundingClientRect().bottom,
    );
  },
};

export const Tall: Story = {
  args: { picture: tallPicture },
  play: async ({ canvasElement }) => {
    await expectReady(canvasElement);
    const { width, height } = frameIn(canvasElement).getBoundingClientRect();
    await expect(height).toBeCloseTo(480, 0);
    await expect(width).toBeCloseTo(160, 0);
  },
};

export const VeryLong: Story = { args: { picture: longPicture } };

export const UnknownSize: Story = {
  args: { picture: { src: tallPicture.src, alt: tallPicture.alt } },
  play: async ({ canvasElement }) => {
    await expectReady(canvasElement);
    const { width, height } = frameIn(canvasElement).getBoundingClientRect();
    await expect(width / height).toBeCloseTo(4 / 3, 2);
  },
};

export const OnlyAPicture: Story = {
  render: ({ picture }) => <PictureCard picture={picture} />,
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(
      canvasElement.querySelector(".picture-card-actions"),
    ).toBeNull();
  },
};

export const LargestText: Story = {
  globals: { textSize: "largest" },
  play: async ({ canvasElement }) => {
    const { scrollWidth, clientWidth } = canvasElement;
    await expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  },
};

export const InAThread: Story = {
  render: (args) => (
    <div className="messages column">
      <p className="asked">Draw me the weather for my garden</p>
      <p className="said">Here it is. Bring the washing in.</p>
      <PictureCard {...args} />
    </div>
  ),
};
