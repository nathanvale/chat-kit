import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
} from "bun:test";
import { resolveObjectURL } from "node:buffer";
import type {
  ChatConnection,
  ChatSnapshot,
  ChatState,
  FakeConnection,
  FakeConnectionOptions,
} from "../src";
import { browserPage } from "./support/browser-page";
import {
  ferns,
  listOf,
  openChat as openChatOn,
  pace,
  type PlantCard,
  reconnect,
  rerun,
  send as sendOn,
  sending as sendingOn,
  type Shown,
  threadOf,
} from "./support/use-chat";

let page: Awaited<ReturnType<typeof browserPage>>;
beforeAll(async () => {
  page = await browserPage();
});
afterEach(() => page.clear());
afterAll(() => page.close());

const openChat = (
  options: Omit<FakeConnectionOptions<PlantCard>, "clock" | "pace"> & {
    readonly open?: string | undefined;
  },
  wrap?: (connection: FakeConnection<PlantCard>) => ChatConnection<PlantCard>,
): Promise<Shown> => openChatOn(page, options, wrap);

const sending = (
  shown: Shown,
  message: Parameters<ChatState<PlantCard>["send"]>[0],
) => sendingOn(page, shown, message);

const send = (
  shown: Shown,
  message: Parameters<ChatState<PlantCard>["send"]>[0],
) => sendOn(page, shown, message);

const seedPicture = () => ({
  file: new File([new Uint8Array([0, 255, 128])], "seeds.png", {
    type: "image/png",
  }),
  alt: "A handful of seeds",
  width: 40,
  height: 30,
});

function pictureIn({ active }: ChatState<PlantCard>) {
  return active.messages
    .flatMap((message) => (message.kind === "problem" ? [] : message.content))
    .flatMap((content) => (content.kind === "picture" ? [content.picture] : []))
    .at(-1);
}

const lookAgain = () =>
  page.settle(() =>
    page.window.document.dispatchEvent(
      new page.window.Event("visibilitychange"),
    ),
  );

describe("sending the first message of a new chat", () => {
  test("it shows at once, then the reply grows until the chat is idle", async () => {
    const shown = await openChat({ replies: [ferns] });
    await shown.pass(pace);
    const { answers, asked } = sending(shown, { text: "  What likes shade? " });
    await asked;
    expect(shown.now(), rerun).toMatchObject({
      busy: true,
      working: true,
      loading: false,
      active: {
        session: null,
        title: "What likes shade?",
        messages: [{ kind: "asked", sending: true }],
      },
    });
    await shown.pass(200);

    const seen = shown.history.map((chat) =>
      JSON.stringify([
        chat.busy,
        chat.working,
        chat.active.session,
        chat.active.state,
        threadOf(chat),
      ]),
    );
    const asks = "What likes shade?";
    expect(
      seen
        .filter((each, index) => each !== seen[index - 1])
        .map((each): unknown => JSON.parse(each)),
      rerun,
    ).toEqual([
      [false, false, null, "new", []],
      [true, true, null, "new", [asks]],
      [true, true, "chat-1", "starting", [asks]],
      [false, true, "chat-1", "working", [asks]],
      [false, true, "chat-1", "working", [asks, "Ferns "]],
      [false, true, "chat-1", "working", [asks, "Ferns and moss."]],
      [false, false, "chat-1", "idle", [asks, "Ferns and moss."]],
    ]);
    expect(answers, rerun).toEqual([true]);
    expect(listOf(shown.now()), rerun).toEqual([asks]);
  });

  test("the title is the first 60 characters", async () => {
    const shown = await openChat({ replies: [[]] });
    await send(shown, { text: "a".repeat(61) });
    expect(shown.now().active.title, rerun).toBe("a".repeat(60));
  });

  test("nothing to send changes nothing", async () => {
    const shown = await openChat({ replies: [ferns] });
    expect(await send(shown, { text: "   " }), rerun).toEqual([true]);
    expect(threadOf(shown.now()), rerun).toEqual([]);
  });

  test("a second message while one is on its way is not sent", async () => {
    const shown = await openChat({ replies: [ferns] });
    const first = sending(shown, { text: "One?" });
    await first.asked;
    await sending(shown, { text: "Two?" }).asked;
    await shown.pass(200);
    expect(listOf(shown.now()), rerun).toEqual(["One?"]);
    expect(threadOf(shown.now()), rerun).toEqual(["One?", "Ferns and moss."]);
  });
});

describe("a failed send can be tried again", () => {
  test("when the chat could not start, the problem shows in a new chat", async () => {
    const shown = await openChat({ replies: [ferns] });
    shown.connection.goOffline();
    expect(await send(shown, { text: "Shade?" }), rerun).toEqual([false]);
    expect(shown.now(), rerun).toMatchObject({
      busy: false,
      working: false,
      active: { session: null, title: "New chat" },
    });
    expect(threadOf(shown.now()), rerun).toEqual(["You are offline."]);

    shown.connection.goOnline();
    expect(await send(shown, { text: "Shade?" }), rerun).toEqual([true]);
    await shown.pass(200);
    expect(threadOf(shown.now()), rerun).toEqual(["Shade?", "Ferns and moss."]);
  });

  test("when only the message failed, the same chat is used again", async () => {
    const shown = await openChat({ replies: [ferns] });
    shown.connection.failNext();
    expect(await send(shown, { text: "Shade?" }), rerun).toEqual([false]);
    await shown.pass(reconnect);
    expect(shown.now().active.session, rerun).toBe("chat-1");
    expect(threadOf(shown.now()), rerun).toEqual(["The message was not sent."]);

    expect(await send(shown, { text: "Shade?" }), rerun).toEqual([true]);
    await shown.pass(200);
    expect(shown.now().active.session, rerun).toBe("chat-1");
    expect(threadOf(shown.now()), rerun).toEqual(["Shade?", "Ferns and moss."]);
    expect(listOf(shown.now()), rerun).toEqual(["Shade?"]);
  });
});

describe("offline and online", () => {
  test("one second after the break, what was missed comes back", async () => {
    const shown = await openChat({ replies: [ferns] });
    await send(shown, { text: "Shade?" });
    await page.settle(shown.connection.goOffline);
    await page.settle(shown.connection.goOnline);
    const before = threadOf(shown.now());
    await shown.pass(reconnect - pace);
    expect(threadOf(shown.now()), rerun).toEqual(before);
    await shown.pass(pace);
    expect(threadOf(shown.now()), rerun).toEqual(["Shade?", "Ferns and moss."]);
  });

  test("the list of chats comes once the connection is back", async () => {
    const shown = await openChat({
      replies: [],
      chats: [{ session: "beds", title: "Garden beds", messages: [] }],
    });
    await page.settle(shown.connection.goOffline);
    await shown.pass(reconnect);
    expect(listOf(shown.now()), rerun).toEqual(["New chat"]);
    await page.settle(shown.connection.goOnline);
    await shown.pass(reconnect + pace);
    expect(listOf(shown.now()), rerun).toEqual(["New chat", "Garden beds"]);
  });

  test("the list is read again when the page is looked at again", async () => {
    let title = "Garden beds";
    const shown = await openChat({ replies: [] }, (connection) => ({
      ...connection,
      listChats: () => Promise.resolve([{ session: "beds", title }]),
    }));
    title = "Shady beds";
    expect(listOf(shown.now()), rerun).toEqual(["New chat", "Garden beds"]);
    await lookAgain();
    expect(listOf(shown.now()), rerun).toEqual(["New chat", "Shady beds"]);
  });
});

test("a chat just started stays listed when the list does not have it yet", async () => {
  const shown = await openChat({ replies: [[]] }, (connection) => ({
    ...connection,
    listChats: () =>
      Promise.resolve([{ session: "beds", title: "Garden beds" }]),
  }));
  await send(shown, { text: "Shade?" });
  await lookAgain();
  expect(listOf(shown.now()), rerun).toEqual(["Shade?", "Garden beds"]);
});

describe("several chats", () => {
  const saved = [
    {
      session: "beds",
      title: "Garden beds",
      messages: [
        {
          kind: "asked",
          id: "q",
          content: [{ kind: "words", id: "q-1", text: "Garden beds" }],
        },
      ],
    },
  ] as const;

  test("a saved chat is loading until its messages arrive", async () => {
    const shown = await openChat({ replies: [], chats: saved });
    await shown.pass(pace);
    const [, beds] = shown.now().chats;
    if (beds === undefined) throw new Error(`No saved chat. ${rerun}`);
    const drawn = shown.history.length;
    await page.settle(() => shown.now().openChat(beds));
    expect(shown.history[drawn], rerun).toMatchObject({
      loading: true,
      active: { session: "beds", title: "Garden beds", messages: [] },
    });
    expect(shown.now(), rerun).toMatchObject({ loading: false });
    expect(threadOf(shown.now()), rerun).toEqual(["Garden beds"]);
  });

  test("an opened chat is listed by its first question from then on", async () => {
    const shown = await openChat({
      replies: [],
      chats: [{ ...saved[0], title: "An older name" }],
    });
    await shown.pass(pace);
    const [unsent, beds] = shown.now().chats;
    if (unsent === undefined || beds === undefined) {
      throw new Error(`A chat is missing. ${rerun}`);
    }
    await page.settle(() => shown.now().openChat(beds));
    await page.settle(() => shown.now().openChat(unsent));
    expect(listOf(shown.now()), rerun).toEqual(["New chat", "Garden beds"]);
  });

  test("an unsent chat keeps its problem while another chat is open", async () => {
    const shown = await openChat({ replies: [[]], chats: saved });
    await shown.pass(pace);
    await send(shown, { text: "First?" });
    await page.settle(shown.now().startNew);
    const second = shown.now().active.id;
    shown.connection.goOffline();
    await send(shown, { text: "Second?" });
    shown.connection.goOnline();
    expect(threadOf(shown.now()), rerun).toEqual(["You are offline."]);
    const first = shown.now().chats.find(({ title }) => title === "First?");
    if (first === undefined) throw new Error(`No first chat. ${rerun}`);
    await page.settle(() => shown.now().openChat(first));
    expect(threadOf(shown.now()), rerun).toEqual(["First?"]);

    await page.settle(shown.now().startNew);
    expect(shown.now().active.id, rerun).toBe(second);
    expect(threadOf(shown.now()), rerun).toEqual(["You are offline."]);
    expect(shown.now().chats.length, rerun).toBe(3);
  });

  test("a chat that starts while another is open does not take over", async () => {
    const shown = await openChat({ replies: [ferns], chats: saved });
    await shown.pass(pace);
    await sending(shown, { text: "Shade?" }).asked;
    const beds = shown.now().chats.at(-1);
    if (beds === undefined) throw new Error(`No saved chat. ${rerun}`);
    await page.settle(() => shown.now().openChat(beds));
    await shown.pass(200);
    expect(shown.now().active.session, rerun).toBe("beds");
    expect(listOf(shown.now()), rerun).toEqual(["Shade?", "Garden beds"]);
  });
});

describe("a picture", () => {
  test("shows at once, keeps its size, and is let go when the saved one arrives", async () => {
    const shown = await openChat({ replies: [[]] });
    const picture = seedPicture();
    await sending(shown, { text: "", picture }).asked;
    const early = pictureIn(shown.now());
    expect(early, rerun).toMatchObject({
      alt: "A handful of seeds",
      width: 40,
      height: 30,
    });
    const src = early?.src ?? "";
    expect(resolveObjectURL(src)?.size, rerun).toBe(3);
    await shown.pass(pace);
    expect(pictureIn(shown.now())?.src, rerun).toBe(src);
    expect(resolveObjectURL(src)?.size, rerun).toBe(3);

    await shown.pass(200);
    expect(pictureIn(shown.now()), rerun).toEqual({
      src: "data:image/png;base64,AP+A",
      alt: "A handful of seeds",
      width: 40,
      height: 30,
    });
    expect(resolveObjectURL(src), rerun).toBeUndefined();
  });

  test("is let go after a failed send, and the same file can be sent again", async () => {
    const shown = await openChat({ replies: [[]] });
    const picture = seedPicture();
    shown.connection.goOffline();
    const { answers, asked } = sending(shown, { text: "Seeds", picture });
    await asked;
    const srcs = shown.history.flatMap((chat) => pictureIn(chat)?.src ?? []);
    expect(answers, rerun).toEqual([false]);
    expect(pictureIn(shown.now()), rerun).toBeUndefined();
    expect(srcs.length, rerun).toBeGreaterThan(0);
    expect(srcs.map(resolveObjectURL), rerun).toEqual(
      srcs.map(() => undefined),
    );

    shown.connection.goOnline();
    expect(await send(shown, { text: "Seeds", picture }), rerun).toEqual([
      true,
    ]);
    await shown.pass(200);
    expect(pictureIn(shown.now())?.src, rerun).toBe(
      "data:image/png;base64,AP+A",
    );
  });

  test("is let go when the page part goes away", async () => {
    const shown = await openChat({ replies: [[]] });
    await sending(shown, { text: "", picture: seedPicture() }).asked;
    const src = pictureIn(shown.now())?.src ?? "";
    expect(resolveObjectURL(src)?.size, rerun).toBe(3);
    await page.clear();
    expect(resolveObjectURL(src), rerun).toBeUndefined();
  });
});

test("a card answer goes with the message", async () => {
  const shown = await openChat({ replies: [[]] });
  const answer = { card: "bed", choice: "north" };
  await sending(shown, { text: "North", answer }).asked;
  expect(shown.now().active.messages, rerun).toMatchObject([
    { answer, sending: true },
  ]);
  await shown.pass(200);
  const [saved] = shown.now().active.messages;
  expect(saved, rerun).toMatchObject({ kind: "asked", answer });
  expect(saved, rerun).not.toHaveProperty("sending");
});

describe("following stops and starts with the page", () => {
  async function followedChat() {
    const signals: AbortSignal[] = [];
    const shown = await openChat({ replies: [ferns] }, (connection) => ({
      ...connection,
      followChat: (session, signal) => {
        signals.push(signal);
        return connection.followChat(session, signal);
      },
    }));
    await send(shown, { text: "Shade?" });
    const open = () => signals.filter(({ aborted }) => !aborted).length;
    return { shown, signals, open };
  }

  const showPage = (persisted: boolean) =>
    page.settle(() => {
      const event = new page.window.Event("pageshow");
      Object.defineProperty(event, "persisted", { value: persisted });
      page.window.dispatchEvent(event);
    });

  test("it stops for good when the page part goes away", async () => {
    const { shown, signals, open } = await followedChat();
    expect(open(), rerun).toBe(1);
    await shown.pass(200);
    const followed = signals.length;
    await page.clear();
    expect(open(), rerun).toBe(0);
    expect(shown.clock.waiting(), rerun).toBe(0);
    await shown.pass(2 * reconnect);
    expect(signals.length, rerun).toBe(followed);
  });

  test("it stops on pagehide and resumes only for a page kept in memory", async () => {
    const { shown, open } = await followedChat();
    const before = threadOf(shown.now());
    await page.settle(() =>
      page.window.dispatchEvent(new page.window.Event("pagehide")),
    );
    expect(open(), rerun).toBe(0);
    await shown.pass(200);
    expect(threadOf(shown.now()), rerun).toEqual(before);
    await showPage(false);
    expect(open(), rerun).toBe(0);
    await showPage(true);
    expect(open(), rerun).toBe(1);
    expect(threadOf(shown.now()), rerun).toEqual(["Shade?", "Ferns and moss."]);
  });
});

describe("a missing chat", () => {
  test("B4: reports missing with loading and working false, and clears when a snapshot arrives on reopen", async () => {
    let found = false;
    let reads = 0;
    const snapshot: ChatSnapshot<PlantCard> = {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [
        {
          kind: "reply",
          id: "r-1",
          content: [{ kind: "words", id: "r-1-w", text: "Back again." }],
        },
      ],
    };
    const shown = await openChat(
      { replies: [], open: "gone" },
      (connection) => ({
        ...connection,
        followChat: async function* (_, signal) {
          reads += 1;
          if (!found) {
            yield "missing";
            return;
          }
          yield snapshot;
          await new Promise<void>((settle) => {
            if (signal.aborted) settle();
            else
              signal.addEventListener("abort", () => settle(), { once: true });
          });
        },
      }),
    );
    expect(shown.now(), rerun).toMatchObject({
      missing: true,
      loading: false,
      working: false,
    });
    const readsAfterMissing = reads;
    await shown.pass(3 * reconnect);
    expect(reads, rerun).toBe(readsAfterMissing);

    found = true;
    const missingChat = shown.now().active;
    await page.settle(shown.now().startNew);
    expect(shown.now(), rerun).toMatchObject({ missing: false });
    await page.settle(() => shown.now().openChat(missingChat));
    expect(shown.now(), rerun).toMatchObject({
      missing: false,
      loading: false,
      working: false,
    });
    expect(threadOf(shown.now()), rerun).toEqual(["Back again."]);
    expect(reads, rerun).toBeGreaterThan(readsAfterMissing);
  });
});
