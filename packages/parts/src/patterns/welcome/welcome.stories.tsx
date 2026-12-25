import type { Meta, StoryObj } from "@storybook/react-vite";
import type { FormEvent } from "react";
import { expect, fn } from "storybook/test";
import { gardenStarters, gardenWords } from "../chat-screen/story-chats";
import { Welcome } from "./welcome";

const meta = {
  title: "Patterns/Welcome",
  component: Welcome,
  args: {
    greeting: gardenWords.greeting,
    ideas: gardenStarters,
    onAsk: fn(),
    box: {
      draft: "",
      placeholder: gardenWords.placeholder,
      busy: false,
      onDraft: fn(),
      onSend: fn((event: FormEvent) => event.preventDefault()),
    },
  },
  decorators: [
    (Story) => (
      <div style={{ blockSize: "100dvh" }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "560px" } },
  },
  globals: { viewport: { value: "phone" } },
} satisfies Meta<typeof Welcome>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Greeting: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const ideas = canvas.getByRole("list", { name: "Ideas to try" });
    await expect(ideas.previousElementSibling?.tagName).toBe("FORM");
    await userEvent.click(
      canvas.getByRole("button", { name: "Snacks for a long walk" }),
    );
    await expect(args.onAsk).toHaveBeenCalledExactlyOnceWith(
      "Snacks for a long walk",
    );
  },
};

export const OnADesktop: Story = {
  globals: { viewport: { value: "desktop" } },
};

export const WithAnIntro: Story = {
  args: { intro: <p>Tell me about your garden first.</p> },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("Tell me about your garden first.").nextElementSibling
        ?.tagName,
    ).toBe("H2");
    await expect(canvas.queryByRole("list")).toBeNull();
  },
};

export const LargestText: Story = {
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async () => {
    await expect(document.documentElement.scrollWidth).toBe(390);
  },
};
