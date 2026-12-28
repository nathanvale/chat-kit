import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import type { ChatConnection, ChatSnapshot } from "../../behaviour/connection";
import { ChatScreen } from "./chat-screen";
import {
  drawGardenCard,
  type GardenCard,
  gardenStarters,
  gardenWords,
  replied,
  spokenGardenCard,
} from "./story-chats";
import {
  GardenScreen,
  messageBox,
  quickly,
  soon,
  spoken,
  textSizeKey,
  thread,
  wholeScreen,
} from "./story-screen";

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Missing chat",
  args: { connection: () => quickly({ chats: [] }), open: "gone" },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

function hearStatus() {
  const heard: string[] = [];
  const listener = new MutationObserver(() => {
    const words = spoken().textContent;
    if (words.length > 0) heard.push(words);
  });
  listener.observe(spoken(), {
    childList: true,
    characterData: true,
    subtree: true,
  });
  return { heard, stop: () => listener.disconnect() };
}

export const MissingSavedChat: Story = {
  play: async () => {
    await soon(() =>
      expect(
        within(thread()).getByText("This chat can't be found."),
      ).toBeVisible(),
    );
    await soon(() =>
      expect(spoken()).toHaveTextContent("This chat can't be found."),
    );
    await userEvent.type(messageBox(), "Draft words");
    await expect(messageBox()).toHaveValue("Draft words");
    await expect(spoken()).toHaveTextContent("This chat can't be found.");

    const startNew = within(thread()).getByRole("button", { name: "New chat" });
    await userEvent.click(startNew);
    await expect(messageBox()).toHaveFocus();
    await expect(
      within(thread()).queryByText("This chat can't be found."),
    ).toBeNull();
  },
};

export const MissingAfterMessages: Story = {
  play: async ({ mount }) => {
    const held = Promise.withResolvers<void>();
    const first: ChatSnapshot<GardenCard> = {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [replied("kept-1", "Ferns like shade.")],
    };
    const connection: ChatConnection<GardenCard> = {
      ...quickly({ chats: [] }),
      followChat: async function* () {
        yield first;
        await held.promise;
        yield "missing";
      },
    };
    await mount(
      <ChatScreen
        words={{
          ...gardenWords,
          missingChat: "This garden note is gone.",
          newChat: "Start another",
        }}
        starters={gardenStarters}
        connection={connection}
        open="gone"
        drawCard={drawGardenCard}
        spokenCard={spokenGardenCard}
        storageKey={textSizeKey}
      />,
    );
    await soon(() =>
      expect(within(thread()).getByText("Ferns like shade.")).toBeVisible(),
    );
    await userEvent.type(messageBox(), "Still typing");
    const { heard, stop } = hearStatus();
    held.resolve();
    await soon(() =>
      expect(
        within(thread()).getByText("This garden note is gone."),
      ).toBeVisible(),
    );
    await expect(within(thread()).getByText("Ferns like shade.")).toBeVisible();
    await expect(messageBox()).toHaveValue("Still typing");
    await soon(() =>
      expect(spoken()).toHaveTextContent("This garden note is gone."),
    );
    await userEvent.click(
      within(thread()).getByRole("button", { name: "Start another" }),
    );
    await expect(messageBox()).toHaveFocus();
    stop();
    await expect(heard).toEqual(["This garden note is gone."]);
  },
};

function bothMissingConnection(): ChatConnection<GardenCard> {
  return {
    ...quickly({ chats: [] }),
    listChats: () =>
      Promise.resolve([
        { session: "roses", title: "Roses" },
        { session: "herbs", title: "Herbs" },
      ]),
  };
}

async function chooseMissingChat(title: string) {
  const chats = screen.queryByRole("button", { name: "Chats" });
  if (chats !== null) await userEvent.click(chats);
  await userEvent.click(await screen.findByRole("button", { name: title }));
  await soon(() =>
    expect(
      within(thread()).getByText("This chat can't be found."),
    ).toBeVisible(),
  );
}

export const EveryMissingChatIsSpoken: Story = {
  play: async ({ mount }) => {
    await mount(
      <GardenScreen connection={bothMissingConnection} open="roses" />,
    );
    await soon(() =>
      expect(spoken()).toHaveTextContent("This chat can't be found."),
    );
    const { heard, stop } = hearStatus();

    await chooseMissingChat("Herbs");
    await soon(() => expect(heard).toHaveLength(1));
    await chooseMissingChat("Roses");
    await soon(() => expect(heard).toHaveLength(2));

    await userEvent.type(messageBox(), "Draft words");
    stop();
    await expect(heard).toEqual([
      "This chat can't be found.",
      "This chat can't be found.",
    ]);
  },
};
