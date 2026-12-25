import { useState } from "react";
import { expect, fireEvent, screen, userEvent, waitFor } from "storybook/test";
import type { ChatConnection } from "../../behaviour/connection";
import { fakeConnection } from "../../behaviour/fake-connection";
import type { TextSize } from "../../behaviour/text-size";
import { ChatScreen } from "./chat-screen";
import {
  drawGardenCard,
  type GardenCard,
  gardenChats,
  gardenStarters,
  gardenWords,
  spokenGardenCard,
} from "./story-chats";

type GardenScreenProps = {
  readonly connection: () => ChatConnection<GardenCard>;
  readonly open?: string | undefined;
  readonly pictures?: boolean;
  readonly textSize?: TextSize | undefined;
};

export const textSizeKey = "garden.text-size";

export function GardenScreen(props: GardenScreenProps) {
  const [connection] = useState(props.connection);
  return (
    <ChatScreen
      words={gardenWords}
      starters={gardenStarters}
      connection={connection}
      open={props.open}
      pictures={props.pictures ?? false}
      textSize={props.textSize}
      drawCard={drawGardenCard}
      spokenCard={spokenGardenCard}
      storageKey={textSizeKey}
    />
  );
}

function forgetText() {
  sessionStorage.clear();
  document.cookie = `${textSizeKey}=; path=/; max-age=0`;
}

export const wholeScreen = {
  component: GardenScreen,
  args: { connection: () => fakeConnection(gardenChats) },
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "844px" } },
  },
  globals: { viewport: { value: "phone" } },
  beforeEach: () => {
    forgetText();
    return forgetText;
  },
};

export const quickly = (options: Partial<typeof gardenChats> = {}) =>
  fakeConnection({ ...gardenChats, pace: 5, ...options });

export const messageBox = () =>
  screen.getByRole("textbox", { name: "Message" });
export const title = () => screen.getByRole("heading", { level: 1 });
export const thread = () => screen.getByRole("region", { name: "Chat" });
export const spoken = () => screen.getByRole("status");

declare global {
  interface Window {
    browserPress?: (element: Element) => Promise<void>;
  }
}

export const pressInBrowser = (element: Element): Promise<void> =>
  (window.browserPress ?? userEvent.click)(element);

const patience = { timeout: 8000 };

export const soon = <Found,>(look: () => Found | Promise<Found>) =>
  waitFor(look, patience);

export async function motionDone() {
  const moving = document
    .getAnimations()
    .filter(
      (motion) =>
        motion.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY,
    );
  await Promise.allSettled(moving.map(({ finished }) => finished));
}

export async function replyShown() {
  await soon(async () => {
    await expect(thread().querySelector(".messages")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    await expect(thread().querySelector("[data-revealing]")).toBeNull();
    await expect(
      thread().querySelector(".working[data-quiet='true']"),
    ).not.toBeNull();
  });
  await motionDone();
}

export async function pressEnter() {
  await fireEvent.keyDown(messageBox(), { key: "Enter", keyCode: 13 });
}

export async function say(text: string) {
  await userEvent.type(messageBox(), text);
  await pressEnter();
}

export async function openSavedChat(name: string) {
  const chats = screen.queryByRole("button", { name: "Chats" });
  if (chats !== null) await userEvent.click(chats);
  await userEvent.click(await screen.findByRole("button", { name }));
  await soon(() => expect(thread().querySelector(".asked")).toBeVisible());
  await motionDone();
}
