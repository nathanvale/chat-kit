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

function spokenContent<Card>(
  content: MessageContent<Card>,
  spokenCard: SpokenCard<Card> | undefined,
): string {
  if (content.kind === "words") return spokenText(content.text);
  if (content.kind === "card") return spokenCard?.(content.card) ?? "";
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

const announceAfter = 400;

export function useAnnouncement<Card>(
  chat: Chat<Card>,
  working: boolean,
  note: { readonly turn: number; readonly words: string } | null,
  spokenCard?: SpokenCard<Card>,
): string {
  const [words, setWords] = useState("");
  const seen = useRef<{ id: string; ids: Set<string> } | null>(null);
  const waiting = useRef<string[]>([]);

  useEffect(() => {
    const messages = oneContentEach(chat.messages);
    const known = seen.current;
    if (known === null || known.id !== chat.id || known.ids.size === 0) {
      seen.current = {
        id: chat.id,
        ids: new Set(messages.map((message) => message.id)),
      };
      waiting.current = [];
      return;
    }
    for (const message of newMessagesFrom(known.ids, messages)) {
      known.ids.add(message.id);
      waiting.current.push(message.id);
    }
    if (working || waiting.current.length === 0) return;
    const later = setTimeout(() => {
      const ids = new Set(waiting.current);
      waiting.current = [];
      const spoken = announcementFor(
        messages.filter((message) => ids.has(message.id)),
        spokenCard,
      );
      if (spoken.length > 0) setWords(spoken);
    }, announceAfter);
    return () => {
      clearTimeout(later);
    };
  }, [chat, working]);

  const turn = note?.turn ?? 0;
  const noted = note?.words ?? "";
  useEffect(() => {
    if (turn > 0) setWords(noted);
  }, [turn, noted]);

  return words;
}
