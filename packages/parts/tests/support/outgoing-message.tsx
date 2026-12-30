import { jest } from "bun:test";
import {
  type ChatConnection,
  type ChatMessage,
  type ChatSnapshot,
  type ChatState,
  useChat,
} from "../../src";
import { useAnnouncement } from "../../src/behaviour/announcement";
import { browserPage } from "./browser-page";
import { asked, reply, type SeedCard, words } from "./chat-messages";
import { testClock } from "./test-clock";

const saved = "beds";
const longerThanTheSilence = 500;

export type Happening =
  | { readonly kind: "sent" }
  | { readonly kind: "failed" }
  | { readonly kind: "shown"; readonly snapshot: ChatSnapshot<SeedCard> };

type Seen = {
  readonly thread: readonly ChatMessage<SeedCard>[];
  readonly working: boolean;
};

type SeenAndSpoken = {
  readonly seen: readonly Seen[];
  readonly spoken: readonly string[];
};

export const snapshot = (
  state: string,
  messages: ChatSnapshot<SeedCard>["messages"],
): ChatSnapshot<SeedCard> => ({
  state,
  waitingFor: null,
  step: null,
  messages,
});

export const history = Array.from({ length: 12 }, (_, index) => [
  asked(`q${String(index)}`, `Question ${String(index)}?`),
  reply(`r${String(index)}`, words(`w${String(index)}`, "Old words. ")),
]).flat();

function handDriven() {
  const latest: { shown: ChatSnapshot<SeedCard> | null } = { shown: null };
  const waiting = new Set<() => void>();
  const answer = Promise.withResolvers<void>();
  let sentId = "";
  const withSentId = (
    current: ChatSnapshot<SeedCard>,
  ): ChatSnapshot<SeedCard> => ({
    ...current,
    messages: current.messages.map((message) =>
      message.kind === "asked" && message.id === "q-new" && sentId.length > 0
        ? { ...message, sentId }
        : message,
    ),
  });
  const connection: ChatConnection<SeedCard> = {
    listChats: () => Promise.resolve([{ session: saved, title: "Beds" }]),
    startChat: () => Promise.reject(new Error("No chat was to be started.")),
    sendMessage: (_session, message) => {
      sentId = message.id;
      return answer.promise;
    },
    followChat: async function* (_, signal) {
      let given: ChatSnapshot<SeedCard> | null = null;
      while (!signal.aborted) {
        if (latest.shown !== null && latest.shown !== given) {
          given = latest.shown;
          yield given;
        } else {
          await new Promise<void>((settle) => {
            waiting.add(settle);
            signal.addEventListener("abort", () => settle(), { once: true });
          });
        }
      }
    },
  };
  const happen = (happening: Happening) => {
    if (happening.kind === "sent") answer.resolve();
    if (happening.kind === "failed") {
      answer.reject(new Error("The shed is locked."));
    }
    if (happening.kind !== "shown") return;
    latest.shown = withSentId(happening.snapshot);
    for (const wake of waiting) wake();
    waiting.clear();
  };
  return { connection, happen };
}

export async function sendInto(
  text: string,
  before: readonly Happening[],
  after: readonly Happening[],
): Promise<SeenAndSpoken> {
  const { connection, happen } = handDriven();
  const clock = testClock();
  const drawn: ChatState<SeedCard>[] = [];
  const spoken: string[] = [];
  function Probe() {
    const chat = useChat(connection, { clock, open: saved });
    const heard = useAnnouncement(chat.active, chat.working, null);
    drawn.push(chat);
    if (heard.length > 0 && spoken.at(-1) !== heard) spoken.push(heard);
    return null;
  }
  const page = await browserPage();
  jest.useFakeTimers();
  const pass = () =>
    page.settle(() => {
      jest.advanceTimersByTime(longerThanTheSilence);
    });
  try {
    await page.draw(<Probe />);
    for (const happening of before) {
      await page.settle(() => happen(happening));
      await pass();
    }
    const from = drawn.length;
    await page.settle(() => {
      void drawn.at(-1)?.send({ text });
    });
    await pass();
    for (const happening of after) {
      await page.settle(() => happen(happening));
      await pass();
    }
    return {
      seen: drawn.slice(from).map(({ active, working }) => ({
        thread: active.messages,
        working,
      })),
      spoken,
    };
  } finally {
    jest.useRealTimers();
    await page.close();
  }
}
