import { StrictMode } from "react";
import {
  type ChatConnection,
  type ChatMessage,
  type ChatState,
  type FakeConnection,
  type FakeConnectionOptions,
  fakeConnection,
  type SendResult,
  useChat,
} from "../../src";
import type { BrowserPage } from "./browser-page";
import { pace, type PlantCard } from "./fake-connection";
import { type TestClock, testClock } from "./test-clock";

export type Shown = {
  readonly clock: TestClock;
  readonly connection: FakeConnection<PlantCard>;
  readonly now: () => ChatState<PlantCard>;
  readonly history: readonly ChatState<PlantCard>[];
  readonly pass: (milliseconds: number) => Promise<void>;
};

export const useChatRerun =
  "rerun: bun run --cwd packages/parts test use-chat.test.tsx";
export const reconnect = 1000;
export const ferns = [
  { kind: "words", text: ["Ferns ", "and moss."] },
] as const;

export async function openChat(
  page: BrowserPage,
  options: Omit<FakeConnectionOptions<PlantCard>, "clock" | "pace"> & {
    readonly open?: string | undefined;
  },
  wrap: (connection: FakeConnection<PlantCard>) => ChatConnection<PlantCard> = (
    connection,
  ) => connection,
): Promise<Shown> {
  const { open, ...fakeOptions } = options;
  const clock = testClock();
  const connection = fakeConnection({ ...fakeOptions, clock, pace });
  const used = wrap(connection);
  const history: ChatState<PlantCard>[] = [];
  function Probe() {
    const chat = useChat(used, { clock, open });
    history.push(chat);
    return null;
  }
  await page.draw(
    <StrictMode>
      <Probe />
    </StrictMode>,
  );
  const now = () => {
    const last = history.at(-1);
    if (last === undefined) {
      throw new Error(`Nothing was drawn. ${useChatRerun}`);
    }
    return last;
  };
  const pass = async (milliseconds: number) => {
    for (let gone = 0; gone < milliseconds; gone += pace) {
      await page.settle(() => clock.advance(pace));
    }
  };
  return { clock, connection, now, history, pass };
}

const textOf = (message: ChatMessage<PlantCard>) =>
  message.kind === "problem"
    ? message.text
    : message.content
        .map((content) => (content.kind === "words" ? content.text : "-"))
        .join("|");

export const threadOf = ({ active }: ChatState<PlantCard>) =>
  active.messages.map(textOf);

export const listOf = ({ chats }: ChatState<PlantCard>) =>
  chats.map(({ title }) => title);

export function sending(
  page: BrowserPage,
  shown: Shown,
  message: Parameters<ChatState<PlantCard>["send"]>[0],
) {
  const answers: SendResult[] = [];
  return {
    answers,
    asked: page.settle(() => {
      void shown
        .now()
        .send(message)
        .then((sent) => answers.push(sent));
    }),
  };
}

export async function sendInChat(
  page: BrowserPage,
  shown: Shown,
  message: Parameters<ChatState<PlantCard>["send"]>[0],
): Promise<readonly SendResult[]> {
  const { answers, asked } = sending(page, shown, message);
  await asked;
  await shown.pass(2 * pace);
  return answers;
}
