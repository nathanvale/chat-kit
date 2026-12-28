import { useEffect, useRef, useState } from "react";
import {
  type Chat,
  type ChatMessage,
  type MessageContent,
  newMessagesFrom,
  readerFailure,
} from "./chat";

type SpokenCard<Card> = (card: Card) => string;

const spokenLimit = 300;

function spokenText(text: string): string {
  const plain = text.replaceAll("*", "").replace(/\s+/g, " ").trim();
  return plain.length > spokenLimit
    ? `${plain.slice(0, spokenLimit).trimEnd()}…`
    : plain;
}

function cardWords<Card>(card: Card, spokenCard: SpokenCard<Card>): string {
  try {
    return spokenCard(card);
  } catch (error) {
    reportError(error);
    return "";
  }
}

function spokenContent<Card>(
  content: MessageContent<Card>,
  spokenCard: SpokenCard<Card> | undefined,
): string {
  if (content.kind === "words") return spokenText(content.text);
  if (content.kind === "card") {
    return spokenCard === undefined ? "" : cardWords(content.card, spokenCard);
  }
  return spokenText(content.picture.alt);
}

function spokenMessage<Card>(
  message: ChatMessage<Card>,
  spokenCard: SpokenCard<Card> | undefined,
): readonly string[] {
  if (message.kind === "problem")
    return [spokenText(readerFailure(message.text))];
  if (message.kind === "asked") return [];
  return message.content.map((content) => spokenContent(content, spokenCard));
}

export function announcementFor<Card>(
  messages: readonly ChatMessage<Card>[],
  spokenCard?: SpokenCard<Card>,
): string {
  return messages
    .flatMap((message) => spokenMessage(message, spokenCard))
    .filter((words) => words.length > 0)
    .join(" ");
}

function oneContentEach<Card>(
  messages: readonly ChatMessage<Card>[],
): readonly ChatMessage<Card>[] {
  return messages.flatMap((message): readonly ChatMessage<Card>[] =>
    message.kind === "problem"
      ? [message]
      : message.content.map((content) => ({
          ...message,
          id: content.id,
          content: [content],
        })),
  );
}

type Heard = {
  readonly id: string;
  readonly ids: Set<string>;
  loaded: boolean;
  sending: boolean;
  questionMayBeOld: boolean;
  waiting: readonly string[];
};

function savedMessages<Card>({
  messages,
  failure,
}: Chat<Card>): readonly ChatMessage<Card>[] {
  return messages.filter(
    (message) =>
      message.id !== failure?.id &&
      !(message.kind === "asked" && message.sending === true),
  );
}

function idsIn<Card>(
  messages: readonly ChatMessage<Card>[],
): readonly string[] {
  return oneContentEach(messages).map(({ id }) => id);
}

function heardFrom<Card>(chat: Chat<Card>): Heard {
  return {
    id: chat.id,
    ids: new Set(idsIn(chat.messages)),
    loaded: savedMessages(chat).length > 0,
    sending: chat.sending !== null,
    questionMayBeOld: false,
    waiting: [],
  };
}

function hearHistory<Card>(heard: Heard, chat: Chat<Card>): void {
  const saved = savedMessages(chat);
  if (heard.loaded || saved.length === 0) return;
  const arrived =
    heard.sending && chat.sending === null && chat.failure === null;
  const question = saved.findLastIndex(({ kind }) => kind === "asked");
  for (const id of idsIn(arrived ? saved.slice(0, question + 1) : saved)) {
    heard.ids.add(id);
  }
  heard.loaded = true;
  heard.questionMayBeOld = arrived;
}

function hearNew<Card>(heard: Heard, chat: Chat<Card>): void {
  heard.sending = chat.sending !== null;
  if (heard.sending) heard.questionMayBeOld = false;
  const fresh = newMessagesFrom(heard.ids, oneContentEach(chat.messages));
  if (heard.questionMayBeOld && fresh.some(({ kind }) => kind === "asked")) {
    heard.questionMayBeOld = false;
    heard.waiting = [];
  }
  const ids = fresh.map(({ id }) => id);
  for (const id of ids) heard.ids.add(id);
  heard.waiting = [...heard.waiting, ...ids];
}

const announceAfter = 400;
const repeatAfter = 100;

type StatusWords = {
  readonly words: string;
  readonly repeat: string | null;
};

const silent: StatusWords = { words: "", repeat: null };

function spokenNext(now: StatusWords, words: string): StatusWords {
  const repeats = words.length > 0 && words === (now.repeat ?? now.words);
  return repeats ? { words: "", repeat: words } : { words, repeat: null };
}

export function useAnnouncement<Card>(
  chat: Chat<Card>,
  working: boolean,
  note: { readonly turn: number; readonly words: string } | null,
  spokenCard?: SpokenCard<Card>,
): string {
  const [status, setStatus] = useState<StatusWords>(silent);
  const seen = useRef<Heard | null>(null);

  const speak = (words: string) => setStatus((now) => spokenNext(now, words));

  const { repeat } = status;
  useEffect(() => {
    if (repeat === null) return;
    const later = setTimeout(() => {
      setStatus({ words: repeat, repeat: null });
    }, repeatAfter);
    return () => {
      clearTimeout(later);
    };
  }, [repeat]);

  useEffect(() => {
    const heard = seen.current?.id === chat.id ? seen.current : heardFrom(chat);
    seen.current = heard;
    hearHistory(heard, chat);
    hearNew(heard, chat);
    if (working || heard.waiting.length === 0) return;
    const later = setTimeout(() => {
      const ids = new Set(heard.waiting);
      heard.waiting = [];
      const spoken = announcementFor(
        oneContentEach(chat.messages).filter(({ id }) => ids.has(id)),
        spokenCard,
      );
      if (spoken.length > 0) speak(spoken);
    }, announceAfter);
    return () => {
      clearTimeout(later);
    };
  }, [chat, working]);

  const turn = note?.turn ?? 0;
  const noted = note?.words ?? "";
  useEffect(() => {
    if (turn > 0) speak(noted);
  }, [turn, noted]);

  return status.words;
}
