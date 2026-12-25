import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import type { ReadyPicture } from "../../behaviour/picture-store";
import { PicturePreview } from "./picture-preview";

const flower: ReadyPicture = {
  file: new File([], "picture.jpg", { type: "image/jpeg" }),
  preview: {
    src: `data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="100%" height="100%" fill="#7d9a5b"/><circle cx="50%" cy="50%" r="20%" fill="#e9c46a"/></svg>',
    )}`,
    alt: "Picture you added",
    width: 1200,
    height: 800,
  },
};

const meta = {
  title: "Components/Picture preview",
  component: PicturePreview,
  args: { state: { kind: "none" }, onRemove: fn() },
  decorators: [
    (Story) => (
      <div className="box box-with-pictures">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PicturePreview>;

export default meta;

type Story = StoryObj<typeof meta>;
type Play = NonNullable<Story["play"]>;

const shows =
  (saying: string, button: string, pictures: number): Play =>
  async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent(saying);
    await expect(
      canvasElement.querySelector(".picture-preview p"),
    ).toHaveTextContent(saying);
    await expect(canvas.queryAllByRole("img")).toHaveLength(pictures);
    const remove = canvas.getByRole("button", { name: button });
    const { width, height } = remove.getBoundingClientRect();
    await expect([width, height]).toEqual([44, 44]);
    await userEvent.click(remove);
    await expect(args.onRemove).toHaveBeenCalledTimes(1);
  };

const speaksOnly =
  (saying: string): Play =>
  async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("status").textContent).toBe(saying);
    await expect(canvasElement.querySelector(".picture-preview")).toBeNull();
  };

export const NoPicture: Story = { play: speaksOnly("") };

export const Removed: Story = {
  args: { state: { kind: "removed" } },
  play: speaksOnly("Picture removed"),
};

export const Adding: Story = {
  args: { state: { kind: "adding", kept: null } },
  play: shows("Adding your picture. Send will wait.", "Remove picture", 0),
};

export const Ready: Story = {
  args: { state: { kind: "ready", picture: flower } },
  play: shows("Picture added", "Remove picture", 1),
};

export const TooBig: Story = {
  args: { state: { kind: "refused", reason: "too-big", kept: null } },
  play: shows(
    "That picture is too big. Try a smaller one.",
    "Close this note",
    0,
  ),
};

export const WrongType: Story = {
  args: { state: { kind: "refused", reason: "wrong-type", kept: null } },
  play: shows("I can only use pictures.", "Close this note", 0),
};

export const CannotOpen: Story = {
  args: { state: { kind: "refused", reason: "cannot-open", kept: null } },
  play: shows(
    "I can't open that picture. Try a JPEG or PNG.",
    "Close this note",
    0,
  ),
};

export const NothingToPaste: Story = {
  args: { state: { kind: "refused", reason: "nothing-to-paste", kept: null } },
  play: shows("There's no picture to paste.", "Close this note", 0),
};

export const RefusedWithAnEarlierPicture: Story = {
  args: { state: { kind: "refused", reason: "too-big", kept: flower } },
  play: shows(
    "That picture is too big. Try a smaller one. Your earlier picture is still here.",
    "Remove picture",
    1,
  ),
};

export const FailedToSend: Story = {
  args: { state: { kind: "failed-to-send", picture: flower } },
  play: shows(
    "That picture didn't send. Press Send to try again.",
    "Remove picture",
    1,
  ),
};

export const SameHeightWhenReady: Story = {
  render: ({ onRemove }) => (
    <>
      <PicturePreview
        state={{ kind: "adding", kept: null }}
        onRemove={onRemove}
      />
      <PicturePreview
        state={{ kind: "ready", picture: flower }}
        onRemove={onRemove}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const heights = Array.from(
      canvasElement.querySelectorAll(".picture-preview"),
      (shown) => shown.getBoundingClientRect().height,
    );
    await expect(heights).toEqual([76, 76]);
  },
};

export const PhoneInLargestText: Story = {
  ...RefusedWithAnEarlierPicture,
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async (context) => {
    await expect(window.innerWidth).toBe(390);
    await expect(document.documentElement.scrollWidth).toBe(390);
    await RefusedWithAnEarlierPicture.play?.(context);
  },
};
