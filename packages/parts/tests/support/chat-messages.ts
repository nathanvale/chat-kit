import type { Chat, ChatMessage, ChatWords, MessageContent } from "../../src";

export type SeedCard = { readonly seed: string };
type Content = MessageContent<SeedCard>;

export const gardenWords: ChatWords = {
  name: "Garden",
  greeting: "Hello",
  placeholder: "Ask",
  working: "Looking.",
  footnote: "Check the label.",
};

export const words = (id: string, text: string): Content => ({
  kind: "words",
  id,
  text,
});
export const seedCard = (id: string, seed: string): Content => ({
  kind: "card",
  id,
  card: { seed },
});
export const picture = (id: string): Content => ({
  kind: "picture",
  id,
  picture: { src: "/garden.png", alt: "A garden bed" },
});
export const asked = (
  id: string,
  text: string,
): Extract<ChatMessage<SeedCard>, { readonly kind: "asked" }> => ({
  kind: "asked",
  id,
  content: [words(`${id}-words`, text)],
});
export const reply = (
  id: string,
  ...content: readonly Content[]
): ChatMessage<SeedCard> => ({ kind: "reply", id, content });
export const problem = (id: string, text: string): ChatMessage<SeedCard> => ({
  kind: "problem",
  id,
  text,
});

export function gardenChat(
  messages: readonly ChatMessage<SeedCard>[],
  step: string | null = null,
): Chat<SeedCard> {
  return {
    id: "chat-1",
    session: "session-1",
    state: "idle",
    waitingFor: null,
    step,
    title: "Gardens",
    messages,
    sending: [],
    failure: null,
  };
}
