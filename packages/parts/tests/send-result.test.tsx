import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
} from "bun:test";
import { StrictMode } from "react";
import {
  type ChatConnection,
  type ChatState,
  fakeConnection,
  type SendResult,
  useChat,
} from "../src";
import { outgoingStore } from "../src/behaviour/outgoing-message";
import { pictureStore } from "../src/behaviour/picture-store";
import { useOutgoingMessage } from "../src/patterns/chat-screen/use-outgoing-message";
import { browserPage } from "./support/browser-page";
import { type TestClock, testClock } from "./support/test-clock";

type PlantCard = { readonly plant: string };
type ScreenState = ChatState<PlantCard> & {
  readonly box: ReturnType<typeof useOutgoingMessage>;
};

const rerun = "rerun: bun run --cwd packages/parts test send-result.test.tsx";
const pace = 10;
const ferns = [{ kind: "words", text: ["Ferns."] }] as const;

let page: Awaited<ReturnType<typeof browserPage>>;
beforeAll(async () => {
  page = await browserPage();
});
afterEach(() => page.clear());
afterAll(() => page.close());

const seedPicture = () => ({
  file: new File([new Uint8Array([137, 80, 78, 71])], "seeds.png", {
    type: "image/png",
  }),
  alt: "Seeds",
  width: 40,
  height: 30,
});

async function openScreen(
  wrap: (connection: ChatConnection<PlantCard>) => ChatConnection<PlantCard> = (
    connection,
  ) => connection,
) {
  const clock: TestClock = testClock();
  const base = fakeConnection<PlantCard>({ replies: [ferns], clock, pace });
  const connection = wrap(base);
  let latest: ScreenState | null = null;
  function Probe() {
    const chat = useChat(connection, { clock });
    const box = useOutgoingMessage(chat);
    latest = { ...chat, box };
    return null;
  }
  await page.draw(
    <StrictMode>
      <Probe />
    </StrictMode>,
  );
  const now = () => {
    if (latest === null) throw new Error(`Nothing was drawn. ${rerun}`);
    return latest;
  };
  const pass = async (milliseconds: number) => {
    for (let gone = 0; gone < milliseconds; gone += pace) {
      await page.settle(() => clock.advance(pace));
    }
  };
  return { base, now, pass };
}

describe("send returns sent, failed or refused", () => {
  test("empty message is refused and changes nothing", async () => {
    const sent: unknown[] = [];
    const shown = await openScreen((connection) => ({
      ...connection,
      sendMessage: (session, message) => {
        sent.push(message);
        return connection.sendMessage(session, message);
      },
    }));
    const results: SendResult[] = [];
    await page.settle(() => {
      void shown
        .now()
        .send({ text: "   " })
        .then((result) => results.push(result));
    });
    expect(results, rerun).toEqual(["refused"]);
    expect(sent, rerun).toEqual([]);
    expect(shown.now().active.messages, rerun).toEqual([]);
  });

  test("successful send returns sent and failed send returns failed", async () => {
    const shown = await openScreen();
    shown.base.goOffline();
    const failed: SendResult[] = [];
    await page.settle(() => {
      void shown
        .now()
        .send({ text: "Shade?" })
        .then((result) => failed.push(result));
    });
    expect(failed, rerun).toEqual(["failed"]);

    shown.base.goOnline();
    const succeeded: SendResult[] = [];
    await page.settle(() => {
      void shown
        .now()
        .send({ text: "Shade?" })
        .then((result) => succeeded.push(result));
    });
    await shown.pass(3 * pace);
    expect(succeeded, rerun).toEqual(["sent"]);
  });
});

describe("two sends in one tick", () => {
  test("first is sent, second is refused, connection sees one, second stays whole", async () => {
    const delivered: { readonly text: string }[] = [];
    const shown = await openScreen((connection) => ({
      ...connection,
      sendMessage: (session, message) => {
        delivered.push(message);
        return connection.sendMessage(session, message);
      },
    }));
    const picture = seedPicture();
    const second = { text: "What about moss?", picture };
    const firstResults: SendResult[] = [];
    const secondResults: SendResult[] = [];
    await page.settle(() => {
      const chat = shown.now();
      void chat.send({ text: "What likes shade?" }).then((answer) => {
        firstResults.push(answer);
      });
      void chat.send(second).then((answer) => {
        secondResults.push(answer);
      });
    });
    await shown.pass(4 * pace);
    expect(firstResults, rerun).toEqual(["sent"]);
    expect(secondResults, rerun).toEqual(["refused"]);
    expect(delivered.length, rerun).toBe(1);
    expect(delivered[0]?.text, rerun).toBe("What likes shade?");
    expect(second.text, rerun).toBe("What about moss?");
    expect(second.picture, rerun).toBe(picture);
    expect(second.picture.file.name, rerun).toBe("seeds.png");
    expect(second.picture.width, rerun).toBe(40);
    expect(second.picture.height, rerun).toBe(30);
  });
});

describe("Chat screen handles refused sends", () => {
  test("a written message that is refused comes back to the box whole", async () => {
    const png = new File(
      [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)],
      "leaf.png",
    );
    const store = outgoingStore(
      () =>
        pictureStore({
          shrink: (file) => Promise.resolve({ file, width: 40, height: 30 }),
          clipboard: () => null,
          previews: {
            createObjectURL: () => "blob:leaf",
            revokeObjectURL: () => undefined,
          },
        }),
      "beds",
    );
    store.write("Is this a fern?");
    await store.read().pictureActions.add(png);
    const leaving = store.takeWritten();
    if (leaving === null) throw new Error(`No message taken. ${rerun}`);
    expect(store.read().text, rerun).toBe("");
    store.ended(leaving, "refused");
    expect(store.read().text, rerun).toBe("Is this a fern?");
    expect(store.read().picture.kind, rerun).toBe("failed-to-send");
    store.release();
  });

  test("a double-tapped starter or card answer is dropped without putting words in the box or sending twice", async () => {
    const delivered: unknown[] = [];
    const shown = await openScreen((connection) => ({
      ...connection,
      sendMessage: (session, message) => {
        delivered.push(message);
        return connection.sendMessage(session, message);
      },
    }));
    await page.settle(() => {
      const { box } = shown.now();
      box.ask("What likes shade?");
      box.ask("What likes shade?");
    });
    await shown.pass(6 * pace);
    expect(delivered.length, rerun).toBe(1);
    expect(shown.now().box.text, rerun).toBe("");
    expect(shown.now().box.notice, rerun).toBeNull();
    expect(shown.now().active.failure, rerun).toBeNull();

    await page.settle(() => {
      const { box } = shown.now();
      box.ask("Ferns please", { card: "ideas", choice: "Ferns please" });
      box.ask("Ferns please", { card: "ideas", choice: "Ferns please" });
    });
    await shown.pass(6 * pace);
    expect(delivered.length, rerun).toBe(2);
    expect(shown.now().box.text, rerun).toBe("");
    expect(shown.now().box.notice, rerun).toBeNull();
    expect(shown.now().active.failure, rerun).toBeNull();
  });
});
