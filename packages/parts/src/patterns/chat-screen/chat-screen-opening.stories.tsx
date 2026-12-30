import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, screen, userEvent, within } from "storybook/test";
import type { ChatMessage } from "../../behaviour/chat";
import type { ChatConnection } from "../../behaviour/connection";
import { type GardenCard, replied, shadeReply } from "./story-chats";
import {
  GardenScreen,
  messageBox,
  motionDone,
  pressEnter,
  quickly,
  replyShown,
  say,
  soon,
  thread,
  wholeScreen,
} from "./story-screen";

const welcomeOnlyTalk: readonly ChatMessage<GardenCard>[] = Array.from(
  { length: 12 },
  (_, turn) =>
    replied(
      `welcome-${String(turn + 1)}`,
      `Note ${String(turn + 1)}: ${shadeReply}`,
    ),
);

const welcomeChat = {
  session: "welcome",
  title: "Garden notes",
  messages: welcomeOnlyTalk,
};

function welcomeConnection() {
  return quickly({
    chats: [
      welcomeChat,
      {
        session: "other",
        title: "Shade",
        messages: [replied("other-1", "Ferns like shade.")],
      },
    ],
  });
}

function heldWelcomeConnection() {
  const base = welcomeConnection();
  const history = Promise.withResolvers<void>();
  const sending = Promise.withResolvers<void>();
  const connection: ChatConnection<GardenCard> = {
    ...base,
    sendMessage: async (session, message) => {
      await sending.promise;
      await base.sendMessage(session, message);
    },
    followChat: async function* (session, signal) {
      if (session === "welcome") await history.promise;
      yield* base.followChat(session, signal);
    },
  };
  return {
    connection,
    historyArrives: () => history.resolve(),
    messageArrives: () => sending.resolve(),
  };
}

const fromEnd = () => {
  const { scrollHeight, scrollTop, clientHeight } = thread();
  return scrollHeight - scrollTop - clientHeight;
};

const scrollReported = () =>
  new Promise<void>((settle) => {
    requestAnimationFrame(() => requestAnimationFrame(() => settle()));
  });

async function scrollUpTo(top: number) {
  await scrollReported();
  await fireEvent.wheel(thread());
  thread().scrollTop = top;
  await screen.findByRole("button", { name: /^Jump/ });
  await motionDone();
}

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Opening",
  args: { connection: welcomeConnection },
} satisfies Meta<typeof GardenScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

async function expectWelcomeHistoryAtEnd() {
  await soon(() =>
    expect(within(thread()).getByText(/^Note 12:/)).toBeVisible(),
  );
  await expect(thread().querySelector("[data-revealing]")).toBeNull();
  await expect(thread().querySelector("[data-paced]")).toBeNull();
  await expect(fromEnd()).toBeLessThanOrEqual(1);
}

async function expectKeptPlaceRestoredOnReturn() {
  await scrollUpTo(300);
  await expect(
    screen.getByRole("button", { name: "Jump to the latest message" }),
  ).toBeVisible();
  const kept = thread().scrollTop;

  const chats = screen.queryByRole("button", { name: "Chats" });
  if (chats !== null) await userEvent.click(chats);
  await userEvent.click(await screen.findByRole("button", { name: "Shade" }));
  await soon(() =>
    expect(within(thread()).getByText("Ferns like shade.")).toBeVisible(),
  );

  const chatsAgain = screen.queryByRole("button", { name: "Chats" });
  if (chatsAgain !== null) await userEvent.click(chatsAgain);
  await userEvent.click(
    await screen.findByRole("button", { name: "Garden notes" }),
  );
  await soon(() => expect(thread().scrollTop).toBe(kept));
  await motionDone();
  await expect(
    screen.getByRole("button", { name: "Jump to the latest message" }),
  ).toBeVisible();
}

export const ReplyOnlySavedChat: Story = {
  args: { open: "welcome" },
  play: async () => {
    await expectWelcomeHistoryAtEnd();
    await expect(thread().scrollHeight).toBeGreaterThan(
      thread().clientHeight + 200,
    );
    await expect(screen.queryByRole("button", { name: /^Jump/ })).toBeNull();
    await expectKeptPlaceRestoredOnReturn();
  },
};

export const SentBeforeReplyOnlyHistory: Story = {
  play: async ({ mount }) => {
    const { connection, historyArrives, messageArrives } =
      heldWelcomeConnection();
    await mount(<GardenScreen connection={() => connection} open="welcome" />);
    await say("Will mint grow here?");
    await soon(() =>
      expect(within(thread()).getByText("Will mint grow here?")).toBeVisible(),
    );
    historyArrives();
    await expectWelcomeHistoryAtEnd();
    await expectKeptPlaceRestoredOnReturn();
    messageArrives();
  },
};

const longFirstQuestion = Array.from(
  { length: 28 },
  (_, line) =>
    `Bed ${String(line + 1)}: damp soil beside the potting shed with morning shade and clay underneath.`,
).join("\n");

function heldFirstSendConnection() {
  const base = quickly();
  const sending = Promise.withResolvers<void>();
  const connection: ChatConnection<GardenCard> = {
    ...base,
    sendMessage: async (session, message) => {
      await sending.promise;
      await base.sendMessage(session, message);
    },
  };
  return {
    connection,
    confirmSend: () => sending.resolve(),
  };
}

export const BrandNewChatKeepsScrolledUpPlace: Story = {
  play: async ({ mount }) => {
    const { connection, confirmSend } = heldFirstSendConnection();
    await mount(<GardenScreen connection={() => connection} />);
    await fireEvent.change(messageBox(), {
      target: { value: longFirstQuestion },
    });
    await pressEnter();
    await soon(() =>
      expect(within(thread()).getByText(/Bed 28:/)).toBeVisible(),
    );
    await motionDone();
    await expect(thread().scrollHeight).toBeGreaterThan(
      thread().clientHeight + 200,
    );

    await scrollUpTo(300);
    const kept = thread().scrollTop;

    confirmSend();
    await replyShown();
    await scrollReported();
    await motionDone();

    await expect(thread().scrollTop).toBe(kept);
    await expect(screen.getByRole("button", { name: /^Jump/ })).toBeVisible();
  },
};
