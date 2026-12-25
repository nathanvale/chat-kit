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

function heldConnection() {
  const connection = quickly();
  const history = Promise.withResolvers<void>();
  const sending = Promise.withResolvers<void>();
  const held: ChatConnection<GardenCard> = {
    ...connection,
    sendMessage: async (session, message) => {
      await sending.promise;
      await connection.sendMessage(session, message);
    },
    followChat: async function* (session, signal) {
      await history.promise;
      yield* connection.followChat(session, signal);
    },
  };
  return {
    held,
    historyArrives: () => history.resolve(),
    messageArrives: () => sending.resolve(),
  };
}

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Loading",
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

const question = "Which snacks can I grow?";
const reply =
  "Try mint, parsley or salad leaves. Mint spreads, so keep it in a pot.";

const askedTexts = () =>
  [...document.querySelectorAll(".asked")].map((asked) => asked.textContent);

export const SentBeforeTheHistory: Story = {
  play: async ({ mount }) => {
    const { held, historyArrives, messageArrives } = heldConnection();
    await mount(<GardenScreen connection={() => held} open="weeks" />);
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
      historyArrives();
      await soon(() => expect(askedTexts().length).toBe(13));
      messageArrives();
      await soon(() => expect(spoken()).toHaveTextContent(reply));
      await replyShown();
    } finally {
      watch.disconnect();
    }
    await expect([...timesShown]).toEqual([1]);
    await expect([...spokenTexts]).toEqual(["", reply]);
  },
};
