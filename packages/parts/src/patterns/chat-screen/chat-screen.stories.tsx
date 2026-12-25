import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import {
  expect,
  fireEvent,
  screen,
  userEvent,
  waitFor,
  within,
} from "storybook/test";
import {
  type FakeConnectionOptions,
  fakeConnection,
} from "../../behaviour/fake-connection";
import { ChatScreen } from "./chat-screen";
import {
  drawGardenCard,
  type GardenCard,
  gardenChats,
  gardenStarters,
  gardenWords,
  spokenGardenCard,
} from "./story-chats";

function GardenScreen(options: FakeConnectionOptions<GardenCard>) {
  const [connection] = useState(() => fakeConnection(options));
  return (
    <ChatScreen
      words={gardenWords}
      starters={gardenStarters}
      connection={connection}
      drawCard={drawGardenCard}
      spokenCard={spokenGardenCard}
    />
  );
}

const meta = {
  title: "Patterns/Chat screen",
  component: GardenScreen,
  args: gardenChats,
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "844px" } },
  },
  globals: { viewport: { value: "phone" } },
  beforeEach: () => {
    sessionStorage.clear();
    return () => sessionStorage.clear();
  },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const messageBox = () => screen.getByRole("textbox", { name: "Message" });
const thread = () => screen.getByRole("region", { name: "Chat" });
const settled = () =>
  waitFor(
    () =>
      expect(thread().querySelector(".messages")).toHaveAttribute(
        "aria-busy",
        "false",
      ),
    { timeout: 10_000 },
  );

async function say(text: string) {
  await userEvent.type(messageBox(), text);
  await fireEvent.keyDown(messageBox(), { key: "Enter", keyCode: 13 });
}

export const TryIt: Story = {};

export const Empty: Story = {
  play: async () => {
    await expect(
      screen.getByRole("heading", { level: 2, name: gardenWords.greeting }),
    ).toBeVisible();
    await expect(
      within(screen.getByRole("list", { name: "Ideas to try" })).getAllByRole(
        "button",
      ),
    ).toHaveLength(3);
  },
};

export const Talking: Story = {
  play: async () => {
    await say("What can I plant in the shade?");
    await expect(messageBox()).toHaveFocus();
    await expect(messageBox()).toHaveValue("");
    await settled();
    await expect(screen.getByText("hostas")).toBeVisible();
  },
};
