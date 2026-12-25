import { describe, expect, test } from "bun:test";
import {
  type ChatName,
  newChatName,
  savedSessions,
  type HeldChat,
  heldChat,
} from "./support/held-chat";

const rerun = "rerun: bun run --cwd packages/parts test failed-message.test.ts";
const [beds, pots] = savedSessions;

async function inAChat(run: (chat: HeldChat) => Promise<void>) {
  const chat = await heldChat();
  try {
    await run(chat);
  } finally {
    await chat.close();
  }
}

async function addPicture(chat: HeldChat) {
  await chat.choose();
  await chat.pictureOpens();
}

const sent = ({ attempts }: HeldChat) =>
  attempts.map(({ chat, message, end }) => [
    chat,
    message.text,
    message.picture,
    end,
  ]);
const shown = (chat: HeldChat) => {
  const { text, picture, state } = chat.box();
  return [text, picture, state];
};

describe("a message that fails", () => {
  test("waits for its own chat when another chat is open", () =>
    inAChat(async (chat) => {
      await chat.type("For the beds");
      await addPicture(chat);
      await chat.pressSend();
      await chat.open(pots);
      await chat.connectionAnswers(false);
      expect(shown(chat), rerun).toEqual(["", null, "none"]);
      await chat.pressSend();
      expect(chat.attempts.length, rerun).toBe(1);
      await chat.open(beds);
      expect(shown(chat), rerun).toEqual(["For the beds", 1, "failed-to-send"]);
      await chat.open(pots);
      expect(shown(chat), rerun).toEqual(["", null, "none"]);
      await chat.open(beds);
      await chat.pressSend();
      await chat.connectionAnswers(true);
      expect(sent(chat), rerun).toEqual([
        [beds, "For the beds", 1, "failed"],
        [beds, "For the beds", 1, "sent"],
      ]);
    }));

  test("keeps its card answer while another chat is open", () =>
    inAChat(async (chat) => {
      await chat.answer("Ferns please", "ideas");
      await chat.open(pots);
      await chat.connectionAnswers(false);
      expect(shown(chat), rerun).toEqual(["", null, "none"]);
      await chat.open(beds);
      expect(shown(chat), rerun).toEqual(["Ferns please", null, "none"]);
      await chat.pressSend();
      expect(chat.attempts.at(-1)?.message, rerun).toEqual({
        text: "Ferns please",
        picture: null,
        answer: { card: "ideas", choice: "Ferns please" },
      });
    }));

  test("stays whole behind newer words until those were sent", () =>
    inAChat(async (chat) => {
      await chat.type("First");
      await addPicture(chat);
      await chat.pressSend();
      await chat.type("Second");
      await chat.connectionAnswers(false);
      expect(shown(chat), rerun).toEqual(["Second", null, "none"]);
      await chat.pressSend();
      await chat.connectionAnswers(true);
      expect(shown(chat), rerun).toEqual(["First", 1, "failed-to-send"]);
      expect(sent(chat), rerun).toEqual([
        [beds, "First", 1, "failed"],
        [beds, "Second", null, "sent"],
      ]);
    }));

  test("stays whole behind a newer picture", () =>
    inAChat(async (chat) => {
      await chat.type("First");
      await addPicture(chat);
      await chat.pressSend();
      await addPicture(chat);
      await chat.connectionAnswers(false);
      expect(shown(chat), rerun).toEqual(["", 2, "ready"]);
      await chat.pressSend();
      await chat.connectionAnswers(true);
      expect(shown(chat), rerun).toEqual(["First", 1, "failed-to-send"]);
    }));

  test("does not come back because newer words were deleted", () =>
    inAChat(async (chat) => {
      await chat.type("First");
      await chat.pressSend();
      await chat.type("Second");
      await chat.connectionAnswers(false);
      await chat.clearWords();
      expect(shown(chat), rerun).toEqual(["", null, "none"]);
      await chat.open(pots);
      await chat.open(beds);
      expect(shown(chat), rerun).toEqual(["First", null, "none"]);
    }));

  test("waits its turn behind an older one", () =>
    inAChat(async (chat) => {
      await chat.type("First");
      await chat.pressSend();
      await chat.type("Second");
      await chat.connectionAnswers(false);
      await chat.pressSend();
      await chat.connectionAnswers(false);
      expect(shown(chat), rerun).toEqual(["First", null, "none"]);
      await chat.pressSend();
      await chat.connectionAnswers(true);
      expect(shown(chat), rerun).toEqual(["Second", null, "none"]);
    }));

  test("comes back in a chat that got its session meanwhile", () =>
    inAChat(async (chat) => {
      await chat.open(newChatName);
      await chat.type("First");
      await chat.pressSend();
      await chat.type("Second");
      await chat.connectionAnswers(false);
      await chat.pressSend();
      await chat.open(beds);
      await chat.open(newChatName);
      expect(shown(chat), rerun).toEqual(["First", null, "none"]);
      await chat.connectionAnswers(true);
      expect(shown(chat), rerun).toEqual(["First", null, "none"]);
      await chat.connectionAnswers(true);
      expect(shown(chat), rerun).toEqual(["First", null, "none"]);
    }));

  test("belongs to no chat once the person emptied it", () =>
    inAChat(async (chat) => {
      await chat.type("First");
      await chat.pressSend();
      await chat.connectionAnswers(false);
      await chat.clearWords();
      await chat.type("Something new");
      await chat.open(pots);
      expect(shown(chat), rerun).toEqual(["Something new", null, "none"]);
    }));

  test("says so when the thread and the picture do not", () =>
    inAChat(async (chat) => {
      const unsent = "This message didn't send. Press Send to try again.";
      await chat.type("First");
      await chat.pressSend();
      await chat.type("Second");
      await chat.connectionAnswers(false);
      await chat.pressSend();
      expect(chat.notice(), rerun).toBeNull();
      await chat.connectionAnswers(true);
      expect(shown(chat), rerun).toEqual(["First", null, "none"]);
      expect(chat.notice(), rerun).toBe(unsent);
      await chat.pressSend();
      expect(chat.notice(), rerun).toBeNull();
      await chat.connectionAnswers(false);
      expect(chat.notice(), rerun).toBeNull();
    }));

  test("is replaced by another choice on the same card, and only there", () =>
    inAChat(async (chat) => {
      await chat.answer("Ferns please", "ideas");
      await chat.connectionAnswers(false);
      await chat.answer("Mint please", "snacks");
      expect(shown(chat), rerun).toEqual(["Ferns please", null, "none"]);
      await chat.connectionAnswers(true);
      await chat.answer("Moss please", "ideas");
      expect(shown(chat), rerun).toEqual(["", null, "none"]);
    }));
});

test("words typed for one chat stay in the box when another opens", () =>
  inAChat(async (chat) => {
    await chat.type("Not sent yet");
    await addPicture(chat);
    await chat.open(pots);
    expect(shown(chat), rerun).toEqual(["Not sent yet", 1, "ready"]);
  }));

test("Send waits for the clipboard after the Paste button", () =>
  inAChat(async (chat) => {
    await chat.type("What is this?");
    await chat.pressPaste();
    expect(shown(chat), rerun).toEqual(["What is this?", null, "adding"]);
    await chat.pressSend();
    expect(chat.attempts.length, rerun).toBe(0);
    await chat.clipboardPictureOpens();
    await chat.pictureOpens();
    await chat.pressSend();
    expect(sent(chat), rerun).toEqual([[beds, "What is this?", 1, "waiting"]]);
  }));

type Sent = {
  readonly chat: ChatName;
  readonly words: readonly string[];
  readonly picture: number | null;
  readonly answers: boolean;
};

function dice(seed: number) {
  let last = seed;
  return (sides: number) => {
    last = (last * 48_271) % 2_147_483_647;
    return last % sides;
  };
}

const wordsIn = (text: string) =>
  text.split(" ").filter((word) => word.length > 0);
const repeated = <Value>(values: readonly Value[]) =>
  values.filter((value, place) => values.indexOf(value) !== place);
const chatNames: readonly ChatName[] = [...savedSessions, newChatName];

function record(chat: HeldChat, story: string[]) {
  const wordSent = new Map<string, Sent>();
  const pictureSent = new Map<number, Sent>();
  const written = new Set<string>();
  const picturesSeen = new Set<number>();
  const maybeSwapped = new Set<number>();
  const changedAnswers = new Set<string>();
  let failures = 0;
  const why = () => `${story.join(", ")}. ${rerun}`;

  function look() {
    const box = chat.box();
    const words = wordsIn(box.text);
    if (box.picture !== null) {
      picturesSeen.add(box.picture);
      if (box.state === "adding") maybeSwapped.add(box.picture);
    }
    const held = [
      ...words.flatMap((word) => wordSent.get(word) ?? []),
      ...(box.picture === null ? [] : [pictureSent.get(box.picture) ?? []]),
    ].flat();
    for (const message of held) {
      expect(box.chat, why()).toBe(message.chat);
      expect(
        message.words.filter((word) => !words.includes(word)),
        why(),
      ).toEqual([]);
      if (message.picture !== null && !maybeSwapped.has(message.picture)) {
        expect(box.picture, why()).toBe(message.picture);
      }
    }
    return { ...box, words };
  }

  function sending(message: Sent) {
    for (const word of message.words) wordSent.set(word, message);
    if (message.picture !== null) pictureSent.set(message.picture, message);
  }

  async function pressSend() {
    const before = look();
    const count = chat.attempts.length;
    await chat.pressSend();
    if (before.state === "adding" || before.busy) {
      expect(chat.attempts.length, why()).toBe(count);
      expect(chat.box(), why()).toMatchObject({
        text: before.text,
        picture: before.picture,
      });
      return;
    }
    if (!chat.box().busy) return;
    const [first = ""] = before.words;
    sending({
      ...before,
      answers: first.startsWith("answer") && !changedAnswers.has(first),
    });
  }

  function checkAttempt() {
    const attempt = chat.attempts.at(-1);
    if (attempt === undefined) return;
    const words = wordsIn(attempt.message.text);
    const from =
      wordSent.get(words[0] ?? "") ??
      pictureSent.get(attempt.message.picture ?? 0);
    if (from === undefined) throw new Error(`Never sent by hand: ${why()}`);
    expect(
      {
        chat: attempt.chat,
        words,
        picture: attempt.message.picture,
        answers: attempt.message.answer !== undefined,
      },
      why(),
    ).toEqual({
      chat: from.chat,
      words: [...from.words],
      picture: from.picture,
      answers: from.answers,
    });
  }

  async function connectionAnswers(ok: boolean) {
    const { busy } = chat.box();
    if (busy) checkAttempt();
    await chat.connectionAnswers(ok);
    if (busy && !ok) failures += 1;
  }

  async function type(word: string) {
    const [first = ""] = wordsIn(chat.box().text);
    if (first.startsWith("answer")) changedAnswers.add(first);
    written.add(word);
    await chat.type(` ${word}`);
  }

  async function answer(word: string) {
    const { busy, chat: name } = chat.box();
    if (busy) return;
    written.add(word);
    await chat.answer(word, `card for ${word}`);
    sending({ chat: name, words: [word], picture: null, answers: true });
  }

  async function finishPictures() {
    while (chat.waiting().reading > 0) await chat.clipboardGives(false);
    while (chat.waiting().opening > 0) await chat.pictureOpens();
  }

  async function sendEverything() {
    await finishPictures();
    while (chat.box().busy) await connectionAnswers(true);
    for (const name of [chat.box().chat, ...chatNames, ...chatNames]) {
      await chat.open(name);
      for (let box = look(); box.words.length > 0 || box.picture !== null; ) {
        await pressSend();
        expect(chat.box().busy, why()).toBe(true);
        while (chat.box().busy) await connectionAnswers(true);
        box = look();
      }
    }
    const arrived = chat.attempts.filter(({ end }) => end === "sent");
    const words = arrived.flatMap(({ message }) => wordsIn(message.text));
    const pictures = arrived.flatMap(({ message }) => message.picture ?? []);
    expect(words.toSorted(), why()).toEqual([...written].toSorted());
    expect(repeated(pictures), why()).toEqual([]);
    expect(
      [...picturesSeen].filter(
        (each) => !maybeSwapped.has(each) && !pictures.includes(each),
      ),
      why(),
    ).toEqual([]);
  }

  return {
    look,
    pressSend,
    connectionAnswers,
    type,
    answer,
    finishPictures,
    sendEverything,
    failures: () => failures,
  };
}

const steps = [
  "type",
  "type",
  "choose",
  "picture opens",
  "press Paste",
  "clipboard picture",
  "empty clipboard",
  "send",
  "send",
  "send",
  "answer a card",
  "fail",
  "fail",
  "succeed",
  "switch to beds",
  "switch to pots",
  "switch to the new chat",
] as const;

async function wander(chat: HeldChat, seed: number, length: number) {
  const story = [`Order ${String(seed)}`];
  const seen = record(chat, story);
  const roll = dice(seed);
  const take = {
    type: (turn) => seen.type(`word${turn}`),
    choose: chat.choose,
    "picture opens": chat.pictureOpens,
    "press Paste": chat.pressPaste,
    "clipboard picture": () => chat.clipboardGives(true),
    "empty clipboard": () => chat.clipboardGives(false),
    send: seen.pressSend,
    "answer a card": (turn) => seen.answer(`answer${turn}`),
    fail: () => seen.connectionAnswers(false),
    succeed: () => seen.connectionAnswers(true),
    "switch to beds": () => chat.open(beds),
    "switch to pots": () => chat.open(pots),
    "switch to the new chat": () => chat.open(newChatName),
  } satisfies Record<(typeof steps)[number], (turn: string) => Promise<void>>;
  for (let turn = 0; turn < length; turn += 1) {
    const step = steps[roll(steps.length)] ?? "send";
    story.push(step);
    await take[step](String(turn));
    seen.look();
  }
  return seen;
}

const seeds = Array.from({ length: 200 }, (_, index) => index + 1);

describe("in any order of typing, adding, sending, failing and switching", () => {
  test("every message reaches its own chat once and whole", async () => {
    let failures = 0;
    for (const seed of seeds) {
      await inAChat(async (chat) => {
        const seen = await wander(chat, seed * 7919, 40);
        await seen.sendEverything();
        failures += seen.failures();
      });
    }
    expect(failures, rerun).toBeGreaterThan(seeds.length);
  }, 60_000);

  test("leaving lets every picture go", async () => {
    let held = 0;
    for (const seed of seeds) {
      await inAChat(async (chat) => {
        const seen = await wander(chat, seed * 104_729, 30);
        held += chat.livePictures.size;
        await chat.leave();
        await seen.finishPictures();
        await chat.connectionAnswers(false);
        expect([...chat.livePictures], rerun).toEqual([]);
      });
    }
    expect(held, rerun).toBeGreaterThan(50);
  }, 60_000);
});
