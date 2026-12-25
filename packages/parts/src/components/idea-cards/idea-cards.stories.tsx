import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn } from "storybook/test";
import type { CardTurn } from "../../behaviour/chat";
import {
  fernIdea,
  herbIdea,
  leafIdea,
  longIdea,
  pictureIdea,
} from "../idea-card/story-ideas";
import { IdeaCards } from "./idea-cards";

const openTurn: CardTurn = {
  id: "garden-ideas",
  choice: { state: "open" },
  busy: false,
  arriving: true,
  choose: fn(),
};

const meta = {
  title: "Components/Idea cards",
  component: IdeaCards,
  args: {
    ideas: [herbIdea, fernIdea, leafIdea],
    turn: openTurn,
    label: "Garden ideas",
  },
  globals: { viewport: { value: "phone" } },
} satisfies Meta<typeof IdeaCards>;

export default meta;

type Story = StoryObj<typeof meta>;

async function expectNothingSent(
  buttons: readonly HTMLElement[],
  turn: CardTurn,
) {
  for (const button of buttons) {
    await expect(button).toHaveAttribute("aria-disabled", "true");
    button.click();
  }
  await expect(turn.choose).not.toHaveBeenCalled();
}

function AnsweredByChat({ turn, ...set }: ComponentProps<typeof IdeaCards>) {
  const [answer, setAnswer] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const waiting = answer !== null && !failed;
  return (
    <>
      <IdeaCards
        {...set}
        turn={{
          ...turn,
          busy: waiting,
          choice: waiting
            ? { state: "chosen", choice: answer }
            : { state: "open" },
          choose: (choice, text) => {
            turn.choose(choice, text);
            setFailed(false);
            setAnswer(choice);
          },
        }}
      />
      <button
        type="button"
        className="pill pill-quiet"
        onClick={() => setFailed(true)}
      >
        Lose the message
      </button>
    </>
  );
}

export const Offered: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("list", { name: "Garden ideas" }),
    ).toBeVisible();
    await expect(canvas.getAllByRole("listitem")).toHaveLength(3);
    await expect(canvas.getByRole("list")).toHaveAttribute(
      "data-fresh",
      "true",
    );
    await expect(canvas.getAllByRole("button")).toHaveLength(3);
  },
};

export const ChosenByTapping: Story = {
  play: async ({ args, canvas }) => {
    const [herbs, ferns] = canvas.getAllByRole("button");
    herbs?.focus();
    herbs?.click();
    herbs?.click();
    ferns?.click();
    await expect(args.turn.choose).toHaveBeenCalledExactlyOnceWith(
      "herbs",
      "Help me plant a pot of herbs",
    );
    await expect(
      await canvas.findByRole("button", { name: /^Chosen/ }),
    ).toHaveFocus();
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "You chose A pot of herbs by the back door.",
    );
  },
};

export const ChosenByKeyboard: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    await expect(args.turn.choose).toHaveBeenCalledExactlyOnceWith(
      "ferns",
      "Help me plant a row of ferns",
    );
    await expect(
      canvas.getByRole("button", { name: /^Chosen A row of ferns/ }),
    ).toHaveFocus();
  },
};

export const OfferedAgainAfterAFailedSend: Story = {
  render: AnsweredByChat,
  play: async ({ args, canvas, userEvent }) => {
    const [herbs] = canvas.getAllByRole("button");
    if (herbs === undefined) throw new Error("No idea was drawn.");
    await userEvent.click(herbs);
    await expect(herbs).toHaveAccessibleName(/^Chosen/);
    await userEvent.click(
      canvas.getByRole("button", { name: "Lose the message" }),
    );
    await expect(herbs).toHaveAccessibleName(/^Pick this one/);
    await userEvent.click(herbs);
    await expect(args.turn.choose).toHaveBeenCalledTimes(2);
  },
};

export const ReopenedWithAChoice: Story = {
  args: {
    turn: { ...openTurn, choice: { state: "chosen", choice: "ferns" } },
  },
  play: async ({ args, canvas }) => {
    await expectNothingSent(canvas.getAllByRole("button"), args.turn);
    await expect(canvas.getAllByText("Chosen")).toHaveLength(1);
    await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  },
};

export const OlderSet: Story = {
  args: { turn: { ...openTurn, choice: { state: "past" } } },
  play: async ({ args, canvas }) => {
    await expectNothingSent(canvas.getAllByRole("button"), args.turn);
    await expect(canvas.queryByText("Chosen")).toBeNull();
  },
};

export const ReopenedStillOpen: Story = {
  args: { turn: { ...openTurn, arriving: false } },
  play: async ({ canvas }) => {
    const [first] = canvas.getAllByRole("listitem");
    await expect(first?.getAnimations()).toEqual([]);
    await expect(first).toHaveStyle({ animationName: "none" });
  },
};

export const Busy: Story = {
  args: { turn: { ...openTurn, busy: true } },
  play: async ({ args, canvas }) => {
    await expectNothingSent(canvas.getAllByRole("button"), args.turn);
  },
};

export const OneIdea: Story = { args: { ideas: [herbIdea] } };

export const TwoIdeas: Story = { args: { ideas: [pictureIdea, fernIdea] } };

export const LargestText: Story = {
  args: { ideas: [pictureIdea, longIdea, leafIdea] },
  globals: { textSize: "largest" },
  play: async ({ canvasElement }) => {
    const { scrollWidth, clientWidth } = canvasElement;
    await expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  },
};

function UnderAReply(set: ComponentProps<typeof IdeaCards>) {
  return (
    <div className="messages column">
      <p className="asked">What can I plant in a small shady yard?</p>
      <p className="said">
        Here are three ideas that suit a shady yard. Which one do you like?
      </p>
      <IdeaCards {...set} />
    </div>
  );
}

export const InAThread: Story = { render: UnderAReply };

export const InAThreadOnceChosen: Story = {
  args: {
    ideas: [pictureIdea, fernIdea, leafIdea],
    turn: { ...openTurn, choice: { state: "chosen", choice: "herbs" } },
  },
  render: UnderAReply,
};

export const InAThreadOnADesktop: Story = {
  args: { ideas: [pictureIdea, fernIdea, leafIdea] },
  globals: { viewport: { value: "desktop" } },
  render: UnderAReply,
};
