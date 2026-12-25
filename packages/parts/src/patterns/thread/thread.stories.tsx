import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { type Chat, chatFrom } from "../../behaviour/chat";
import { QuickReplies } from "../../components/quick-replies/quick-replies";
import {
  asked,
  drawGardenCard,
  type GardenCard,
  gardenPicture,
  gardenStarters,
  gardenWords,
  replied,
} from "../chat-screen/story-chats";
import { Thread } from "./thread";

const saved = chatFrom<GardenCard>("garden", "My garden");
const question = asked("asked", "What grows in the shade?");
const answer = replied("answer", "**Ferns** and *mint* do well.");
const talk: Chat<GardenCard> = { ...saved, messages: [question, answer] };

const meta = {
  title: "Patterns/Thread",
  component: Thread<GardenCard>,
  args: {
    chat: talk,
    busy: false,
    draft: "",
    words: gardenWords,
    onDraft: fn(),
    onSend: fn((event) => event.preventDefault()),
    onAsk: fn(),
    ideas: gardenStarters,
    drawCard: drawGardenCard,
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
} satisfies Meta<typeof Thread<GardenCard>>;

export default meta;

type Story = StoryObj<typeof meta>;

const messagesIn = (root: HTMLElement) =>
  root.querySelector(".messages")?.innerHTML;

export const Talking: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(messagesIn(canvasElement)).toBe(
      '<p class="asked" data-sending="false">What grows in the shade?</p><p class="said"><strong>Ferns</strong> and <em>mint</em> do well.</p><p class="working" data-quiet="true">Having a look<span>.</span><span>.</span><span>.</span></p><div></div>',
    );
    await expect(canvas.getByText(gardenWords.footnote)).toBeVisible();
  },
};

export const Working: Story = {
  args: {
    chat: { ...talk, state: "working", step: "Checking the weather." },
  },
  play: async ({ canvasElement }) => {
    const line = canvasElement.querySelector(".working");
    await expect(line).toHaveTextContent("Checking the weather...");
    await expect(line).toHaveAttribute("data-quiet", "false");
  },
};

export const WaitingForAPerson: Story = {
  args: {
    chat: { ...talk, state: "blocked", waitingFor: "Which tap may I use?" },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(
        "Someone needs to answer before going on: Which tap may I use?",
      ),
    ).toBeVisible();
  },
};

export const Problem: Story = {
  args: {
    chat: {
      ...talk,
      messages: [
        question,
        { kind: "problem", id: "problem", text: "Error: The shed is shut." },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("The shed is shut.")).toBeVisible();
  },
};

export const CardsItCannotDraw: Story = {
  args: {
    words: { ...gardenWords, unknownCard: "This card needs a newer garden." },
    chat: {
      ...talk,
      messages: [
        question,
        {
          kind: "reply",
          id: "cards",
          content: [
            {
              kind: "card",
              id: "later",
              card: { kind: "from a later version" },
            },
            { kind: "card", id: "broken", card: { kind: "broken" } },
            { kind: "words", id: "after", text: "The rest is still here." },
          ],
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    const notices = canvas.getAllByText("This card needs a newer garden.");
    await expect(notices).toHaveLength(2);
    await expect(notices[0]?.parentElement).toHaveClass("notice");
    await expect(canvas.getByText("The rest is still here.")).toBeVisible();
  },
};

export const SeveralPicturesSent: Story = {
  args: {
    chat: {
      ...talk,
      messages: [
        {
          kind: "asked",
          id: "pictures",
          content: [
            { kind: "words", id: "words", text: "Which one is a weed?" },
            { kind: "picture", id: "one", picture: gardenPicture },
            {
              kind: "picture",
              id: "two",
              picture: { ...gardenPicture, alt: "The same flower again" },
            },
          ],
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("img")).toHaveLength(2);
  },
};

export const AboveTheBox: Story = {
  args: {
    aboveBox: (
      <div data-above-box="">
        <QuickReplies
          replies={["Only herbs", "Only flowers"]}
          label="Narrow it down"
          busy={false}
          onSend={fn()}
        />
      </div>
    ),
  },
  play: async ({ canvasElement }) => {
    const messages = canvasElement.querySelector(".messages");
    await expect(messages).toHaveStyle({ paddingBottom: "80px" });
  },
};

export const ProjectLinks: Story = {
  args: {
    drawText: (text, messageId) =>
      text === "Ferns" ? <a href={`#${messageId}`}>{text}</a> : text,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Ferns" })).toHaveAttribute(
      "href",
      "#answer",
    );
  },
};

export const LargestText: Story = {
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async () => {
    await expect(document.documentElement.scrollWidth).toBe(390);
  },
};
