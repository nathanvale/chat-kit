import { describe, expect, test } from "bun:test";
import {
  type Chat,
  type ChatMessage,
  chatFrom,
  newChat,
  newMessagesFrom,
  readerFailure,
  readerMessageCount,
  threadMessages,
  withMessages,
} from "../src/behaviour/chat";

type PlantCard = { readonly plant: string };
type Message = ChatMessage<PlantCard>;

const rerun = "rerun: bun run --cwd packages/parts test chat.test.ts";

const words = (id: string, text: string) => ({
  kind: "words" as const,
  id,
  text,
});
const askedWith = (
  id: string,
  text: string,
): Extract<Message, { readonly kind: "asked" }> => ({
  kind: "asked",
  id,
  content: [words(`${id}-words`, text)],
});
const asked = askedWith("a", "What grows in shade?");
const reply: Message = {
  kind: "reply",
  id: "b",
  content: [
    words("b-1", "Ferns."),
    { kind: "card", id: "b-2", card: { plant: "fern" } },
  ],
};
const seeds = { src: "blob:seeds", alt: "Seeds", width: 40, height: 30 };

function chatWith(change: Partial<Chat<PlantCard>>): Chat<PlantCard> {
  return { ...newChat("chat-1"), ...change };
}

const sentMessage = { id: "s", text: "More shade?" };

test("a new chat is empty, and a saved one keeps its session and title", () => {
  const empty = {
    id: "chat-1",
    session: null,
    state: "new",
    waitingFor: null,
    step: null,
    title: "New chat",
    messages: [],
    sending: [],
    failure: null,
  };
  expect(newChat("chat-1"), rerun).toEqual(empty);
  expect(chatFrom("shade", "Shady beds"), rerun).toEqual({
    ...empty,
    id: "shade",
    session: "shade",
    title: "Shady beds",
    state: "saved",
  });
});

describe("a chat is named after its first question", () => {
  test.each([60, 61])("%i characters fit in 60", (length) => {
    const messages = [
      reply,
      askedWith("q", "a".repeat(length)),
      askedWith("r", "Later"),
    ];
    const named = withMessages(newChat<PlantCard>("chat-1"), messages);
    expect(named.title, rerun).toBe("a".repeat(60));
    expect(named.messages, rerun).toEqual(messages);
  });

  test("a picture sent first leaves the name to the first words", () => {
    const messages: readonly Message[] = [
      {
        kind: "asked",
        id: "p",
        content: [{ kind: "picture", id: "p-1", picture: seeds }],
      },
      reply,
      askedWith("q", "What is this leaf?"),
      askedWith("r", "Later"),
    ];
    expect(
      withMessages(newChat<PlantCard>("chat-1"), messages).title,
      rerun,
    ).toBe("What is this leaf?");
  });

  test("a first question with only a picture keeps the title", () => {
    const messages: readonly Message[] = [
      {
        kind: "asked",
        id: "p",
        content: [{ kind: "picture", id: "p-1", picture: seeds }],
      },
    ];
    expect(
      withMessages(chatFrom<PlantCard>("shade", "Shady beds"), messages).title,
      rerun,
    ).toBe("Shady beds");
  });
});

test("only messages not seen before come back, in order", () => {
  expect(newMessagesFrom(new Set(["a"]), [asked, reply]), rerun).toEqual([
    reply,
  ]);
  expect(newMessagesFrom(new Set(["a", "b"]), [asked, reply]), rerun).toEqual(
    [],
  );
});

test("only the questions a person asked are counted", () => {
  expect(readerMessageCount([asked, reply, asked]), rerun).toBe(2);
});

test("a problem loses every leading Error: and keeps one inside", () => {
  expect(readerFailure("Error: Error: No answer."), rerun).toBe("No answer.");
  expect(readerFailure("It said Error: twice."), rerun).toBe(
    "It said Error: twice.",
  );
});

describe("a sent question shows at once and gives way to the saved one", () => {
  const optimistic = {
    kind: "asked" as const,
    id: "s",
    content: [words("s-words", "More shade?")],
    sending: true,
  };

  const pictureShown = {
    kind: "picture" as const,
    id: "s-picture",
    picture: seeds,
  };

  test("it shows after the messages already there, marked as sending", () => {
    expect(
      threadMessages(chatWith({ messages: [asked], sending: [sentMessage] })),
      rerun,
    ).toEqual([asked, optimistic]);
  });

  test("once the saved question arrives it is shown once", () => {
    const matched: Message = { ...asked, sentId: "s" };
    expect(
      threadMessages(chatWith({ messages: [matched], sending: [sentMessage] })),
      rerun,
    ).toEqual([matched]);
  });

  test("its words come before its picture, and its answer is kept", () => {
    const answer = { card: "b-2", choice: "fern" };
    expect(
      threadMessages(
        chatWith({ sending: [{ ...sentMessage, picture: seeds, answer }] }),
      ),
      rerun,
    ).toEqual([
      {
        ...optimistic,
        content: [...optimistic.content, pictureShown],
        answer,
      },
    ]);
  });

  test("a picture without words shows only the picture", () => {
    expect(
      threadMessages(
        chatWith({ sending: [{ ...sentMessage, text: "", picture: seeds }] }),
      ),
      rerun,
    ).toEqual([
      {
        ...optimistic,
        content: [pictureShown],
      },
    ]);
  });

  test("a failed send shows its problem after the thread", () => {
    const failure = {
      kind: "problem" as const,
      id: "f",
      text: "The shed is locked.",
    };
    expect(
      threadMessages(chatWith({ messages: [asked], failure })),
      rerun,
    ).toEqual([asked, failure]);
  });
});
