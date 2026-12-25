import { describe, expect, test } from "bun:test";
import {
  type ChatMessage,
  type ChatSnapshot,
  type FakeConnection,
  type FakeConnectionOptions,
  fakeConnection,
  type OutgoingMessage,
  type ReplyStep,
} from "../src";
import { type TestClock, testClock } from "./support/test-clock";

type PlantCard = { readonly plant: string };
type Fixture = {
  readonly clock: TestClock;
  readonly connection: FakeConnection<PlantCard>;
};

const rerun =
  "rerun: bun run --cwd packages/parts test fake-connection.test.ts";
const pace = 10;
const wholeReply = 10_000;

function gardenConnection(
  options: Omit<FakeConnectionOptions<PlantCard>, "clock" | "pace">,
): Fixture {
  const clock = testClock();
  return { clock, connection: fakeConnection({ ...options, clock, pace }) };
}

async function arrived<T>({ clock }: Fixture, asked: Promise<T>): Promise<T> {
  clock.advance(pace);
  return asked;
}

async function startedChat(fixture: Fixture): Promise<string> {
  return arrived(fixture, fixture.connection.startChat());
}

async function send(
  fixture: Fixture,
  session: string,
  message: OutgoingMessage,
): Promise<void> {
  await arrived(fixture, fixture.connection.sendMessage(session, message));
}

function follow(
  { connection }: Fixture,
  session: string,
  signal: AbortSignal,
): AsyncIterator<ChatSnapshot<PlantCard>> {
  const snapshots = connection.followChat(session, signal);
  return snapshots[Symbol.asyncIterator]();
}

async function snapshotOf(
  { connection }: Fixture,
  session: string,
): Promise<ChatSnapshot<PlantCard>> {
  for await (const snapshot of connection.followChat(
    session,
    new AbortController().signal,
  )) {
    return snapshot;
  }
  throw new Error(`No snapshot came for ${session}. ${rerun}`);
}

async function wordsAfterReply(
  steps: readonly ReplyStep<PlantCard>[],
): Promise<readonly ChatMessage<PlantCard>[]> {
  const fixture = gardenConnection({ replies: [steps] });
  const session = await startedChat(fixture);
  await send(fixture, session, { text: "What grows in shade?" });
  fixture.clock.advance(wholeReply);
  return (await snapshotOf(fixture, session)).messages;
}

function textsOf(messages: readonly ChatMessage<PlantCard>[]) {
  return messages.map((message) =>
    message.kind === "problem"
      ? message.text
      : message.content
          .map((content) => (content.kind === "words" ? content.text : "-"))
          .join("|"),
  );
}

describe("a reply arrives in the order it was scripted", () => {
  test("each moment is reported once, from the question to idle", async () => {
    const fixture = gardenConnection({
      replies: [
        [
          { kind: "step", text: "Looking at the beds" },
          { kind: "words", text: ["Try ", "ferns."] },
          { kind: "card", card: { plant: "fern" } },
          { kind: "problem", text: "The shed is locked." },
        ],
      ],
    });
    const session = await startedChat(fixture);
    const stop = new AbortController();
    const following = follow(fixture, session, stop.signal);
    const seen: unknown[] = [];
    const seeNext = async (next = following.next()) => {
      const { value } = await next;
      const last = value?.messages.at(-1);
      seen.push([
        value?.state,
        value?.step,
        last?.kind,
        last?.kind === "problem"
          ? last.text
          : last?.content.map((each: { kind: string; text?: string }) =>
              each.kind === "words" ? each.text : each.kind,
            ),
      ]);
    };
    await seeNext();
    const asked = following.next();
    await send(fixture, session, { text: "What grows in shade?" });
    await seeNext(asked);
    for (let moment = 0; moment < 6; moment += 1) {
      const next = following.next();
      fixture.clock.advance(pace);
      await seeNext(next);
    }

    expect(seen, rerun).toEqual([
      ["starting", null, undefined, undefined],
      ["working", null, "asked", ["What grows in shade?"]],
      ["working", "Looking at the beds", "asked", ["What grows in shade?"]],
      ["working", null, "reply", ["Try "]],
      ["working", null, "reply", ["Try ferns."]],
      ["working", null, "reply", ["Try ferns.", "card"]],
      ["working", null, "problem", "The shed is locked."],
      ["idle", null, "problem", "The shed is locked."],
    ]);
    expect(fixture.clock.waiting(), rerun).toBe(0);
    stop.abort();
  });

  test("any split of the words ends with the same messages", async () => {
    const text = "Fern 🌿 and moss";
    const units = text.split("");
    const whole = await wordsAfterReply([{ kind: "words", text: [text] }]);
    expect(textsOf(whole), rerun).toEqual(["What grows in shade?", text]);
    const cuts = units.length - 1;
    const different: string[][] = [];
    let tried = 0;
    for (let split = 0; split < 2 ** cuts; split += 1) {
      const pieces = [""];
      for (const [index, unit] of units.entries()) {
        if (index > 0 && (split >> (index - 1)) & 1) pieces.push("");
        pieces.push(`${pieces.pop() ?? ""}${unit}`);
      }
      const ended = await wordsAfterReply([{ kind: "words", text: pieces }]);
      tried += 1;
      if (!Bun.deepEquals(ended, whole)) different.push(pieces);
    }
    expect(different, rerun).toEqual([]);
    expect(tried, rerun).toBe(32_768);
  }, 60_000);

  test("words given as one text arrive a word at a time", async () => {
    const fixture = gardenConnection({
      replies: [[{ kind: "words", text: "Water  the\nferns" }]],
    });
    const session = await startedChat(fixture);
    await send(fixture, session, { text: "Now?" });
    const seen: unknown[] = [];
    for (let word = 0; word < 3; word += 1) {
      fixture.clock.advance(pace);
      seen.push(textsOf((await snapshotOf(fixture, session)).messages)[1]);
    }
    expect(seen, rerun).toEqual([
      "Water  ",
      "Water  the\n",
      "Water  the\nferns",
    ]);
  });

  test("empty pieces add nothing to the chat", async () => {
    const messages = await wordsAfterReply([
      { kind: "words", text: ["", ""] },
      { kind: "words", text: "" },
    ]);
    expect(textsOf(messages), rerun).toEqual(["What grows in shade?"]);
  });

  test("a second question waits for the first reply to end", async () => {
    const fixture = gardenConnection({
      replies: [
        [{ kind: "words", text: ["Ferns", " come", " first."] }],
        [{ kind: "words", text: ["Moss second."] }],
      ],
    });
    const session = await startedChat(fixture);
    await send(fixture, session, { text: "One?" });
    await send(fixture, session, { text: "Two?" });
    fixture.clock.advance(pace);
    expect(
      textsOf((await snapshotOf(fixture, session)).messages),
      rerun,
    ).toEqual(["One?", "Ferns come", "Two?"]);
    fixture.clock.advance(wholeReply);
    const { messages, state } = await snapshotOf(fixture, session);
    expect([state, textsOf(messages)], rerun).toEqual([
      "idle",
      ["One?", "Ferns come first.", "Two?", "Moss second."],
    ]);
    expect(new Set(messages.map(({ id }) => id)).size, rerun).toBe(4);
  });

  test("listed replies start again after the last one", async () => {
    const fixture = gardenConnection({
      replies: [
        [{ kind: "words", text: "Rain." }],
        [{ kind: "words", text: "Sun." }],
      ],
    });
    const session = await startedChat(fixture);
    for (const text of ["Monday?", "Tuesday?", "Wednesday?"]) {
      await send(fixture, session, { text });
      fixture.clock.advance(wholeReply);
    }
    expect(
      textsOf((await snapshotOf(fixture, session)).messages),
      rerun,
    ).toEqual(["Monday?", "Rain.", "Tuesday?", "Sun.", "Wednesday?", "Rain."]);
  });
});

describe("a reply can wait for a person", () => {
  test("the chat is blocked until the time given, then goes on", async () => {
    const fixture = gardenConnection({
      replies: [
        [
          { kind: "wait", reason: "Open the gate", milliseconds: 500 },
          { kind: "words", text: "Thanks." },
        ],
      ],
    });
    const session = await startedChat(fixture);
    await send(fixture, session, { text: "Go in?" });
    fixture.clock.advance(pace + 499);
    expect(await snapshotOf(fixture, session), rerun).toMatchObject({
      state: "blocked",
      waitingFor: "Open the gate",
    });
    fixture.clock.advance(1);
    expect(await snapshotOf(fixture, session), rerun).toMatchObject({
      state: "working",
      waitingFor: null,
    });
    fixture.clock.advance(wholeReply);
    const { messages, state } = await snapshotOf(fixture, session);
    expect([state, textsOf(messages)], rerun).toEqual([
      "idle",
      ["Go in?", "Thanks."],
    ]);
  });

  test("without a time it stays blocked and refuses more messages", async () => {
    const fixture = gardenConnection({
      replies: [[{ kind: "wait", reason: "Open the gate" }]],
    });
    const session = await startedChat(fixture);
    await send(fixture, session, { text: "Go in?" });
    fixture.clock.advance(wholeReply);
    await expect(
      send(fixture, session, { text: "Hello?" }),
      rerun,
    ).rejects.toThrow("This chat is waiting for someone.");
    const { messages, state } = await snapshotOf(fixture, session);
    expect([state, textsOf(messages)], rerun).toEqual(["blocked", ["Go in?"]]);
  });
});

describe("sending can fail and be tried again", () => {
  test("one failure saves nothing, and the next try gets the reply", async () => {
    const fixture = gardenConnection({
      replies: [[{ kind: "words", text: "Ferns." }]],
    });
    const session = await startedChat(fixture);
    fixture.connection.failNext();
    await expect(
      send(fixture, session, { text: "Shade?" }),
      rerun,
    ).rejects.toThrow("The message was not sent.");
    expect((await snapshotOf(fixture, session)).messages, rerun).toEqual([]);

    await send(fixture, session, { text: "Shade?" });
    fixture.clock.advance(wholeReply);
    expect(
      textsOf((await snapshotOf(fixture, session)).messages),
      rerun,
    ).toEqual(["Shade?", "Ferns."]);
  });

  test("a chat that was never started refuses the message", async () => {
    const fixture = gardenConnection({ replies: [] });
    await expect(
      send(fixture, "nowhere", { text: "Shade?" }),
      rerun,
    ).rejects.toThrow("This chat was not found.");
  });
});

describe("going offline and online", () => {
  const offline = "You are offline.";

  test("every call is refused while offline and works after", async () => {
    const fixture = gardenConnection({ replies: [[]] });
    const { connection } = fixture;
    const session = await startedChat(fixture);
    connection.goOffline();
    await expect(connection.listChats(), rerun).rejects.toThrow(offline);
    await expect(connection.startChat(), rerun).rejects.toThrow(offline);
    await expect(
      connection.sendMessage(session, { text: "Shade?" }),
      rerun,
    ).rejects.toThrow(offline);
    await expect(snapshotOf(fixture, session), rerun).rejects.toThrow(offline);
    connection.goOnline();
    await send(fixture, session, { text: "Shade?" });
    expect(
      textsOf((await snapshotOf(fixture, session)).messages),
      rerun,
    ).toEqual(["Shade?"]);
  });

  test("a message on its way is lost even if the connection is back", async () => {
    const fixture = gardenConnection({ replies: [[]] });
    const session = await startedChat(fixture);
    const sent = fixture.connection.sendMessage(session, { text: "Shade?" });
    fixture.connection.goOffline();
    fixture.connection.goOnline();
    await expect(arrived(fixture, sent), rerun).rejects.toThrow(offline);
    expect((await snapshotOf(fixture, session)).messages, rerun).toEqual([]);
  });

  test("following breaks, and joining again brings what was missed", async () => {
    const fixture = gardenConnection({
      replies: [[{ kind: "words", text: ["Ferns ", "and moss."] }]],
    });
    const session = await startedChat(fixture);
    await send(fixture, session, { text: "Shade?" });
    const following = follow(fixture, session, new AbortController().signal);
    await following.next();
    const broken = following.next();
    fixture.connection.goOffline();
    await expect(broken, rerun).rejects.toThrow(offline);
    fixture.clock.advance(wholeReply);
    fixture.connection.goOnline();
    expect(
      textsOf((await snapshotOf(fixture, session)).messages),
      rerun,
    ).toEqual(["Shade?", "Ferns and moss."]);
  });
});

describe("following stops when it is told to", () => {
  test("a follower waiting for news ends quietly on abort", async () => {
    const fixture = gardenConnection({ replies: [] });
    const session = await startedChat(fixture);
    const stop = new AbortController();
    const following = follow(fixture, session, stop.signal);
    await following.next();
    const next = following.next();
    stop.abort();
    expect(await next, rerun).toEqual({ done: true, value: undefined });
  });

  test("a signal already aborted brings nothing", async () => {
    const fixture = gardenConnection({ replies: [] });
    const session = await startedChat(fixture);
    const next = await follow(fixture, session, AbortSignal.abort()).next();
    expect(next.done, rerun).toBe(true);
  });
});

describe("what a person sends is kept whole", () => {
  const seedPicture = () =>
    new File([new Uint8Array([0, 255, 128])], "seeds.png", {
      type: "image/png",
    });

  test("words, the picture and the card answer are saved in order", async () => {
    const given: OutgoingMessage[] = [];
    const fixture = gardenConnection({
      replies: (message) => {
        given.push(message);
        return [];
      },
    });
    const session = await startedChat(fixture);
    const message = {
      text: "These seeds",
      picture: seedPicture(),
      answer: { card: "bed", choice: "north" },
    };
    await send(fixture, session, message);
    expect(given, rerun).toEqual([message]);
    const [asked] = (await snapshotOf(fixture, session)).messages;
    expect(asked, rerun).toMatchObject({
      kind: "asked",
      answer: { card: "bed", choice: "north" },
      content: [
        { kind: "words", text: "These seeds" },
        {
          kind: "picture",
          picture: { src: "data:image/png;base64,AP+A", alt: "seeds.png" },
        },
      ],
    });
  });

  test("a picture is sent without words", async () => {
    const fixture = gardenConnection({ replies: [[]] });
    const session = await startedChat(fixture);
    await send(fixture, session, { text: "", picture: seedPicture() });
    const [asked] = (await snapshotOf(fixture, session)).messages;
    expect(
      asked?.kind === "asked" && asked.content.map(({ kind }) => kind),
      rerun,
    ).toEqual(["picture"]);
  });

  test("a chat opened from saved data is the same, and grows without reusing an id", async () => {
    const picture = {
      src: "data:image/png;base64,AA==",
      alt: "A shady bed",
      width: 40,
      height: 30,
    };
    const replies = [
      [
        { kind: "words", text: "Pick one:" },
        { kind: "picture", picture },
        { kind: "card", card: { plant: "fern" } },
        { kind: "words", text: "Both like shade." },
      ],
    ] satisfies FakeConnectionOptions<PlantCard>["replies"];
    const first = gardenConnection({ replies });
    const session = await startedChat(first);
    await send(first, session, { text: "Shade?", picture: seedPicture() });
    first.clock.advance(wholeReply);
    const shown = await snapshotOf(first, session);
    const card = shown.messages
      .flatMap((message) => (message.kind === "reply" ? message.content : []))
      .find(({ kind }) => kind === "card");
    await send(first, session, {
      text: "The fern",
      answer: { card: card?.id ?? "missing", choice: "fern" },
    });
    first.clock.advance(wholeReply);
    const before = await snapshotOf(first, session);
    expect(
      before.messages.map((message) =>
        message.kind === "problem"
          ? message.kind
          : message.content.map(({ kind }) => kind),
      ),
      rerun,
    ).toEqual([
      ["words", "picture"],
      ["words", "picture", "card", "words"],
      ["words"],
      ["words", "picture", "card", "words"],
    ]);
    expect(before.messages[2], rerun).toMatchObject({
      answer: { card: card?.id, choice: "fern" },
    });

    const again = gardenConnection({
      replies,
      chats: JSON.parse(
        JSON.stringify([
          { session, title: "Shade?", messages: before.messages },
        ]),
      ),
    });
    expect(await snapshotOf(again, session), rerun).toEqual(before);
    await send(again, session, { text: "More?" });
    again.clock.advance(wholeReply);
    const ids = (await snapshotOf(again, session)).messages.map(({ id }) => id);
    expect([ids.length, new Set(ids).size], rerun).toEqual([6, 6]);
  });
});

test("chats are listed newest first, titled by their first question", async () => {
  const long = "a".repeat(61);
  const fixture = gardenConnection({
    replies: [[]],
    chats: [{ session: "chat-2", title: "Snacks", messages: [] }],
  });
  const asked = await startedChat(fixture);
  const quiet = await startedChat(fixture);
  await send(fixture, asked, { text: long });
  await send(fixture, asked, { text: "Later" });
  expect(new Set([asked, quiet, "chat-2"]).size, rerun).toBe(3);
  expect(await arrived(fixture, fixture.connection.listChats()), rerun).toEqual(
    [
      { session: quiet, title: "New chat" },
      { session: asked, title: "a".repeat(60) },
      { session: "chat-2", title: "Snacks" },
    ],
  );
});
