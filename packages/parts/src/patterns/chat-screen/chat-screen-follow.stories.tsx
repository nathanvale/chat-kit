import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, screen, userEvent, within } from "storybook/test";
import type { ChatMessage } from "../../behaviour/chat";
import type { ChatConnection, ChatSnapshot } from "../../behaviour/connection";
import { fernIdea, herbIdea } from "../../components/idea-card/story-ideas";
import {
  asked,
  type GardenCard,
  gardenPicture,
  longTalk,
  shadeReply,
} from "./story-chats";
import {
  GardenScreen,
  messageBox,
  motionDone,
  openSavedChat,
  pressInBrowser,
  quickly,
  replyShown,
  say,
  soon,
  spoken,
  thread,
  wholeScreen,
} from "./story-screen";

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Thread follow",
  args: { connection: () => quickly() },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const longChat = "What do I do in week 1?";

const nextFrame = () =>
  new Promise<void>((settle) => requestAnimationFrame(() => settle()));

const fromEnd = () => {
  const { scrollHeight, scrollTop, clientHeight } = thread();
  return scrollHeight - scrollTop - clientHeight;
};

async function scrollTo(top: number) {
  await fireEvent.wheel(thread());
  thread().scrollTop = top;
  await screen.findByRole("button", { name: /^Jump/ });
  await motionDone();
}

export const LongThread: Story = {
  play: async () => {
    await openSavedChat(longChat);
    await expect(fromEnd()).toBeLessThanOrEqual(1);
    await expect(screen.queryByRole("button", { name: /^Jump/ })).toBeNull();
  },
};

export const LongThreadOnADesktop: Story = {
  ...LongThread,
  globals: { viewport: { value: "desktop" } },
};

export const AwayFromTheEnd: Story = {
  play: async () => {
    await openSavedChat(longChat);
    await scrollTo(400);
    await expect(
      screen.getByRole("button", { name: "Jump to the latest message" }),
    ).toBeVisible();
  },
};

export const ReachedByKeyboard: Story = {
  play: async () => {
    await openSavedChat(longChat);
    screen.getByRole("button", { name: "Largest text" }).focus();
    await userEvent.tab();
    await expect(thread()).toHaveFocus();
    await expect(thread()).toHaveStyle({
      outlineStyle: "solid",
      outlineWidth: "2px",
      outlineOffset: "-2px",
    });
    await userEvent.tab();
    await expect(messageBox()).toHaveFocus();
  },
};

export const JumpedBack: Story = {
  play: async () => {
    await openSavedChat(longChat);
    await scrollTo(400);
    await userEvent.click(screen.getByRole("button", { name: /^Jump/ }));
    await expect(messageBox()).toHaveFocus();
    await soon(() => expect(fromEnd()).toBeLessThanOrEqual(1));
    await expect(screen.queryByRole("button", { name: /^Jump/ })).toBeNull();
  },
};

export const NewReplyWhileAway: Story = {
  args: { connection: () => quickly({ pace: 60 }) },
  play: async () => {
    await openSavedChat(longChat);
    await say("And week 13?");
    await soon(() =>
      expect(within(thread()).getByText("And week 13?")).toHaveAttribute(
        "data-sending",
        "false",
      ),
    );
    await scrollTo(400);
    await expect(
      await screen.findByRole("button", { name: "Jump to the new reply" }),
    ).toBeVisible();
    await expect(thread().scrollTop).toBe(400);
    await replyShown();
    await expect(thread().scrollTop).toBe(400);
  },
};

function heldConnection(first: ChatSnapshot<GardenCard>) {
  const waiting = new Set<() => void>();
  let latest = first;
  const connection: ChatConnection<GardenCard> = {
    ...quickly({ chats: [] }),
    listChats: () => Promise.resolve([{ session: "held", title: longChat }]),
    followChat: async function* (_, signal) {
      while (!signal.aborted) {
        yield latest;
        await new Promise<void>((settle) => {
          waiting.add(settle);
          signal.addEventListener("abort", () => settle(), { once: true });
        });
      }
    },
  };
  return {
    connection,
    show: (next: Partial<ChatSnapshot<GardenCard>>) => {
      latest = { ...latest, ...next };
      for (const wake of waiting) wake();
      waiting.clear();
    },
  };
}

const latePicture = (arrived: boolean) => ({
  ...gardenPicture,
  src: arrived ? gardenPicture.src : "data:,",
});

const talkWithLatePicture = (
  arrived: boolean,
  repeats: number,
): readonly ChatMessage<GardenCard>[] => [
  asked("start", "Show me a flower"),
  {
    kind: "reply",
    id: "flower",
    content: [
      { kind: "picture", id: "flower-first", picture: latePicture(arrived) },
    ],
  },
  ...longTalk,
  asked("last", "Tell me everything"),
  {
    kind: "reply",
    id: "everything",
    content: [
      {
        kind: "words",
        id: "everything-words",
        text: shadeReply.repeat(repeats),
      },
      ...(repeats > 2
        ? [
            {
              kind: "picture",
              id: "everything-picture",
              picture: latePicture(arrived),
            } as const,
          ]
        : []),
    ],
  },
];

const heldTalk = () =>
  heldConnection({
    state: "working",
    waitingFor: null,
    step: null,
    messages: talkWithLatePicture(false, 1),
  });

const drawnPictures = () =>
  screen
    .getAllByRole<HTMLImageElement>("img", { name: gardenPicture.alt })
    .filter((picture) => picture.naturalWidth > 0);

export const LatePictureWhileReadingBack: Story = {
  play: async ({ mount }) => {
    const { connection, show } = heldTalk();
    await mount(<GardenScreen connection={() => connection} />);
    await openSavedChat(longChat);
    await scrollTo(1200);
    const reading = within(thread()).getByText("What do I do in week 4?");
    const before = reading.getBoundingClientRect().top;
    const places = new Set<number>();
    for (const [arrived, repeats] of [
      [false, 2],
      [true, 2],
      [true, 4],
    ] as const) {
      show({ messages: talkWithLatePicture(arrived, repeats) });
      for (let frame = 0; frame < 20; frame += 1) {
        await nextFrame();
        places.add(reading.getBoundingClientRect().top);
      }
    }
    await soon(() => expect(drawnPictures()).toHaveLength(2));
    await expect([...places]).toEqual([before]);
    await expect(spoken()).toBeEmptyDOMElement();
    show({ state: "idle" });
    await replyShown();
    await expect(reading.getBoundingClientRect().top).toBe(before);
  },
};

export const LatePictureAtTheEnd: Story = {
  play: async ({ mount }) => {
    const { connection, show } = heldTalk();
    await mount(<GardenScreen connection={() => connection} />);
    await openSavedChat(longChat);
    const farthest: number[] = [];
    for (const [arrived, repeats] of [
      [false, 2],
      [false, 4],
      [true, 4],
    ] as const) {
      show({ messages: talkWithLatePicture(arrived, repeats) });
      for (let frame = 0; frame < 20; frame += 1) {
        await nextFrame();
        await nextFrame();
        farthest.push(fromEnd());
      }
    }
    show({ state: "idle" });
    await replyShown();
    await soon(() => expect(drawnPictures()).toHaveLength(2));
    await expect(Math.max(...farthest)).toBeLessThanOrEqual(1);
    await expect(fromEnd()).toBeLessThanOrEqual(1);
    await expect(screen.queryByRole("button", { name: /^Jump/ })).toBeNull();
  },
};

export const ScrollUpAsNewTextArrives: Story = {
  play: async ({ mount }) => {
    const { connection, show } = heldTalk();
    await mount(<GardenScreen connection={() => connection} />);
    await openSavedChat(longChat);
    await expect(fromEnd()).toBeLessThanOrEqual(1);
    const box = thread();
    box.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
    box.scrollTop = 400;
    show({ step: "Checking the soil." });
    await screen.findByRole("button", { name: "Jump to the new reply" });
    await motionDone();
    await expect(
      screen.getByRole("button", { name: "Jump to the new reply" }),
    ).toBeVisible();
    await expect(thread().scrollTop).toBe(400);
  },
};

const answeredAtLength = () =>
  quickly({
    replies: ({ answer, text }) => {
      if (answer !== undefined || /more/iu.test(text)) {
        return [{ kind: "words", text: shadeReply.repeat(8) }];
      }
      return [
        { kind: "words", text: "Which one do you like?" },
        { kind: "card", card: { kind: "ideas", ideas: [herbIdea, fernIdea] } },
      ];
    },
  });

async function askForIdeas() {
  await say("Give me an idea");
  await replyShown();
  await within(thread()).findByRole("list", { name: "Garden ideas" });
  await motionDone();
}

const herbButton = () =>
  within(thread()).getByRole("button", {
    name: new RegExp(`${herbIdea.title}$`),
  });

export const CardChosenWhileTheChatFits: Story = {
  args: { connection: answeredAtLength },
  globals: { viewport: { value: "tabletUpright" } },
  play: async () => {
    await askForIdeas();
    await expect(thread().scrollHeight).toBe(thread().clientHeight);
    await pressInBrowser(herbButton());
    await soon(() =>
      expect(thread().scrollHeight).toBeGreaterThan(
        thread().clientHeight + 200,
      ),
    );
    await replyShown();
    await expect(fromEnd()).toBeLessThanOrEqual(1);
    await expect(screen.queryByRole("button", { name: /^Jump/ })).toBeNull();
  },
};

export const CardChosenOnAPhone: Story = {
  ...CardChosenWhileTheChatFits,
  globals: { viewport: { value: "phone" } },
  play: async () => {
    await askForIdeas();
    await pressInBrowser(herbButton());
    await replyShown();
    await expect(fromEnd()).toBeLessThanOrEqual(1);
  },
};

export const PressedWithoutSending: Story = {
  args: { connection: answeredAtLength },
  globals: { viewport: { value: "tabletUpright" } },
  play: async () => {
    await askForIdeas();
    await say("Tell me more");
    await soon(() =>
      expect(within(thread()).getByText("Tell me more")).toBeVisible(),
    );
    const link = document.createElement("a");
    link.href = "#garden";
    link.addEventListener("click", (event) => event.preventDefault());
    thread().querySelector(".asked")?.append(link);
    await fireEvent.click(link);
    await expect(thread()).toHaveAttribute("data-following", "true");
    await expect(herbButton()).toHaveAttribute("aria-disabled", "true");
    await fireEvent.click(herbButton());
    await expect(thread()).toHaveAttribute("data-following", "false");
    link.remove();
    await replyShown();
    await expect(thread().scrollTop).toBe(0);
    await expect(screen.getByRole("button", { name: /^Jump/ })).toBeVisible();
  },
};
