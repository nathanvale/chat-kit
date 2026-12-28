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

const viewSnapshot = (chat: ChatState<PlantCard>) => ({
  chats: chat.chats,
  active: chat.active,
  loading: chat.loading,
  busy: chat.busy,
  working: chat.working,
});

describe("send returns sent, failed or refused", () => {
  test("empty message is refused and changes nothing in the view", async () => {
    const sent: unknown[] = [];
    const shown = await openScreen((connection) => ({
      ...connection,
      sendMessage: (session, message) => {
        sent.push(message);
        return connection.sendMessage(session, message);
      },
    }));
    const before = viewSnapshot(shown.now());
    const results: SendResult[] = [];
    await page.settle(() => {
      void shown
        .now()
        .send({ text: "   " })
        .then((result) => results.push(result));
    });
    expect(results, rerun).toEqual(["refused"]);
    expect(sent, rerun).toEqual([]);
    expect(viewSnapshot(shown.now()), rerun).toEqual(before);
  });

  test("busy refusal changes nothing in the view", async () => {
    const shown = await openScreen();
    await page.settle(() => {
      void shown.now().send({ text: "What likes shade?" });
    });
    expect(shown.now().busy, rerun).toBe(true);
    const before = viewSnapshot(shown.now());
    const results: SendResult[] = [];
    await page.settle(() => {
      void shown
        .now()
        .send({ text: "Different title?" })
        .then((result) => results.push(result));
    });
    expect(results, rerun).toEqual(["refused"]);
    expect(viewSnapshot(shown.now()), rerun).toEqual(before);
    await shown.pass(4 * pace);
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

describe("a refused card answer keeps an earlier failed answer", () => {
  const newStore = () =>
    outgoingStore(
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

  test("store: refused restores the older failed answer in the box with no trace, while hiding it in flight", () => {
    const store = newStore();
    store.ended(
      store.takeAsked("Ferns please", { card: "ideas", choice: "fern" }),
      "failed",
    );
    const before = store.read();
    expect(before.text, rerun).toBe("Ferns please");
    expect(before.failed, rerun).toBe(true);

    const leaving = store.takeAsked("Mint please", {
      card: "ideas",
      choice: "mint",
    });
    expect(store.read().text, rerun).toBe("");
    expect(store.read().failed, rerun).toBe(false);

    store.ended(leaving, "refused");
    expect(store.read().text, rerun).toBe("Ferns please");
    expect(store.read().failed, rerun).toBe(true);
    expect(store.read().returns, rerun).toBe(before.returns);

    const retried = store.takeWritten();
    expect(retried?.outgoing, rerun).toEqual({
      text: "Ferns please",
      answer: { card: "ideas", choice: "fern" },
    });
    store.release();
  });

  test("store: sent drops the older answer and failed replaces it with only the newer one", () => {
    const sentStore = newStore();
    sentStore.ended(
      sentStore.takeAsked("Ferns please", { card: "ideas", choice: "fern" }),
      "failed",
    );
    const sentLeaving = sentStore.takeAsked("Mint please", {
      card: "ideas",
      choice: "mint",
    });
    expect(sentStore.read().text, rerun).toBe("");
    sentStore.ended(sentLeaving, "sent");
    expect(sentStore.read().text, rerun).toBe("");
    expect(sentStore.read().failed, rerun).toBe(false);
    sentStore.release();

    const failedStore = newStore();
    failedStore.ended(
      failedStore.takeAsked("Ferns please", { card: "ideas", choice: "fern" }),
      "failed",
    );
    const failedLeaving = failedStore.takeAsked("Mint please", {
      card: "ideas",
      choice: "mint",
    });
    failedStore.ended(failedLeaving, "failed");
    expect(failedStore.read().text, rerun).toBe("Mint please");
    const retried = failedStore.takeWritten();
    expect(retried?.outgoing, rerun).toEqual({
      text: "Mint please",
      answer: { card: "ideas", choice: "mint" },
    });
    if (retried !== null) failedStore.ended(retried, "sent");
    expect(failedStore.read().text, rerun).toBe("");
    failedStore.release();
  });

  test("store: switching chats and typing while in flight never lose, duplicate or overwrite words", () => {
    const store = newStore();
    store.ended(
      store.takeAsked("Ferns please", { card: "ideas", choice: "fern" }),
      "failed",
    );
    const leaving = store.takeAsked("Mint please", {
      card: "ideas",
      choice: "mint",
    });
    store.opened("pots");
    store.opened("beds");
    expect(store.read().text, rerun).toBe("");

    store.write("Half a thought");
    store.ended(leaving, "refused");
    expect(store.read().text, rerun).toBe("Half a thought");
    expect(store.read().failed, rerun).toBe(false);

    const written = store.takeWritten();
    if (written === null) throw new Error(`Expected typed message. ${rerun}`);
    store.ended(written, "sent");
    expect(store.read().text, rerun).toBe("Ferns please");
    expect(store.read().failed, rerun).toBe(true);

    const restored = store.takeWritten();
    if (restored === null) throw new Error(`Expected older answer. ${rerun}`);
    store.ended(restored, "sent");
    expect(store.read().text, rerun).toBe("");
    store.release();
  });

  test("store: refusing while on another chat keeps the older answer for its own chat", () => {
    const store = newStore();
    store.ended(
      store.takeAsked("Ferns please", { card: "ideas", choice: "fern" }),
      "failed",
    );
    const leaving = store.takeAsked("Mint please", {
      card: "ideas",
      choice: "mint",
    });
    store.opened("pots");
    store.ended(leaving, "refused");
    expect(store.read().text, rerun).toBe("");

    store.opened("beds");
    expect(store.read().text, rerun).toBe("Ferns please");
    expect(store.read().failed, rerun).toBe(true);
    store.release();
  });

  test("useOutgoingMessage: a late refused card answer leaves an earlier failed answer whole", async () => {
    const delivered: string[] = [];
    const shown = await openScreen((connection) => ({
      ...connection,
      sendMessage: (session, message) => {
        delivered.push(message.text);
        return connection.sendMessage(session, message);
      },
    }));
    shown.base.failNext();
    await page.settle(() => {
      shown.now().box.ask("Ferns please", { card: "ideas", choice: "fern" });
    });
    await shown.pass(6 * pace);
    expect(shown.now().box.text, rerun).toBe("Ferns please");

    const heldAsk = shown.now().box.ask;
    await page.settle(() => {
      shown.now().box.ask("What likes shade?");
    });
    await page.settle(() => {
      heldAsk("Mint please", { card: "ideas", choice: "mint" });
    });
    await shown.pass(8 * pace);

    expect(shown.now().box.text, rerun).toBe("Ferns please");
    expect(delivered, rerun).toEqual(["Ferns please", "What likes shade?"]);
  });

  test("useOutgoingMessage: switching chats and typing during a refused card answer keep both intact", async () => {
    const shown = await openScreen();
    shown.base.failNext();
    await page.settle(() => {
      shown.now().box.ask("Ferns please", { card: "ideas", choice: "fern" });
    });
    await shown.pass(6 * pace);
    expect(shown.now().box.text, rerun).toBe("Ferns please");

    const heldAsk = shown.now().box.ask;
    await page.settle(() => {
      shown.now().box.ask("What likes shade?");
    });
    await page.settle(() => {
      heldAsk("Mint please", { card: "ideas", choice: "mint" });
      shown.now().box.write("Moss too");
    });
    await shown.pass(8 * pace);
    expect(shown.now().box.text, rerun).toBe("Moss too");

    await page.settle(() => {
      shown.now().box.send({ preventDefault: () => undefined });
    });
    await shown.pass(8 * pace);
    expect(shown.now().box.text, rerun).toBe("Ferns please");
  });
});
