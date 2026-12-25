import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import type { ChatConnection } from "../../behaviour/connection";
import type { GardenCard } from "./story-chats";
import {
  GardenScreen,
  quickly,
  replyShown,
  say,
  soon,
  spoken,
  wholeScreen,
} from "./story-screen";

const historyAfter = 1200;
const sendAfter = 2500;

const passed = (milliseconds: number) =>
  new Promise<void>((settle) => setTimeout(settle, milliseconds));

function slowConnection(): ChatConnection<GardenCard> {
  const connection = quickly();
  return {
    ...connection,
    sendMessage: async (session, message) => {
      await passed(sendAfter);
      await connection.sendMessage(session, message);
    },
    followChat: async function* (session, signal) {
      await passed(historyAfter);
      yield* connection.followChat(session, signal);
    },
  };
}

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Loading",
  args: { connection: slowConnection, open: "weeks" },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const question = "Which snacks can I grow?";
const reply =
  "Try mint, parsley or salad leaves. Mint spreads, so keep it in a pot.";

const askedTexts = () =>
  [...document.querySelectorAll(".asked")].map((asked) => asked.textContent);

export const SentBeforeTheHistory: Story = {
  play: async () => {
    await say(question);
    await soon(() => expect(askedTexts()).toEqual([question]));
    const timesShown = new Set<number>();
    const spokenTexts = new Set<string>();
    const look = () => {
      timesShown.add(askedTexts().filter((text) => text === question).length);
      spokenTexts.add(spoken().textContent);
    };
    const watch = new MutationObserver(look);
    watch.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    try {
      await soon(() => expect(askedTexts().length).toBe(13));
      await soon(() => expect(spoken()).toHaveTextContent(reply));
      await replyShown();
    } finally {
      watch.disconnect();
    }
    await expect([...timesShown]).toEqual([1]);
    await expect([...spokenTexts]).toEqual(["", reply]);
  },
};
