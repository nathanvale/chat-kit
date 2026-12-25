import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { gardenWords } from "../chat-screen/story-chats";
import { LoadingThread } from "./loading-thread";

const meta = {
  title: "Patterns/Loading thread",
  component: LoadingThread,
  args: {
    box: {
      draft: "",
      placeholder: gardenWords.placeholder,
      busy: false,
      onDraft: fn(),
      onSend: fn((event) => event.preventDefault()),
    },
  },
  decorators: [
    (Story) => (
      <main className="main" style={{ blockSize: "100dvh" }}>
        <div />
        <Story />
      </main>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "560px" } },
  },
  globals: { viewport: { value: "phone" } },
} satisfies Meta<typeof LoadingThread>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvas, canvasElement }) => {
    const shapes = canvasElement.querySelector(".messages");
    await expect(shapes).toHaveClass("messages", "column", "skeleton");
    await expect(shapes).toHaveAttribute("aria-hidden", "true");
    await expect(shapes?.children).toHaveLength(2);
    await expect(canvas.getByRole("textbox")).toBeEnabled();
  },
};

export const OnADesktop: Story = {
  globals: { viewport: { value: "desktop" } },
};
