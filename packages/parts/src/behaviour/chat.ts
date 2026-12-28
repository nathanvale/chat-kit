export type Picture = {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
};

export type MessageContent<Card> =
  | { readonly kind: "words"; readonly id: string; readonly text: string }
  | { readonly kind: "picture"; readonly id: string; readonly picture: Picture }
  | { readonly kind: "card"; readonly id: string; readonly card: Card };

export type CardAnswer = { readonly card: string; readonly choice: string };

export type ChatMessage<Card> =
  | {
      readonly kind: "asked";
      readonly id: string;
      readonly content: readonly MessageContent<Card>[];
      readonly answer?: CardAnswer;
      readonly sending?: boolean;
    }
  | {
      readonly kind: "reply";
      readonly id: string;
      readonly content: readonly MessageContent<Card>[];
    }
  | { readonly kind: "problem"; readonly id: string; readonly text: string };

type ProblemMessage = Extract<ChatMessage<never>, { readonly kind: "problem" }>;

type Sending = {
  readonly id: string;
  readonly text: string;
  readonly after: number | null;
  readonly picture?: Picture;
  readonly answer?: CardAnswer;
};

export type Chat<Card> = {
  readonly id: string;
  readonly startedAs?: string;
  readonly session: string | null;
  readonly state: string;
  readonly waitingFor: string | null;
  readonly step: string | null;
  readonly title: string;
  readonly messages: readonly ChatMessage<Card>[];
  readonly sending: Sending | null;
  readonly failure: ProblemMessage | null;
};

export type ChatWords = {
  readonly name: string;
  readonly greeting: string;
  readonly placeholder: string;
  readonly working: string;
  readonly footnote: string;
  readonly waitingFor?: (reason: string) => string;
  readonly loadingAsked?: string;
  readonly loadingReply?: string;
  readonly unknownCard?: string;
  readonly missingChat?: string;
  readonly newChat?: string;
};

export type CardChoice =
  | { readonly state: "open" }
  | { readonly state: "chosen"; readonly choice: string }
  | { readonly state: "past" };

export type CardTurn = {
  readonly id: string;
  readonly choice: CardChoice;
  readonly busy: boolean;
  readonly arriving: boolean;
  readonly choose: (choice: string, text: string) => void;
};

const newChatTitle = "New chat";

export function chatTitle(text: string): string {
  return text.slice(0, 60) || newChatTitle;
}

export function newChat<Card>(id: string): Chat<Card> {
  return {
    id,
    session: null,
    state: "new",
    waitingFor: null,
    step: null,
    title: newChatTitle,
    messages: [],
    sending: null,
    failure: null,
  };
}

function askedText<Card>(message: ChatMessage<Card> | undefined): string {
  return (message?.kind === "asked" ? message.content : [])
    .flatMap((content) => (content.kind === "words" ? [content.text] : []))
    .join(" ");
}

export function withMessages<Card>(
  chat: Chat<Card>,
  messages: readonly ChatMessage<Card>[],
): Chat<Card> {
  const asked =
    messages.map(askedText).find((text) => text.trim().length > 0) ?? "";
  return {
    ...chat,
    title: asked.length > 0 ? chatTitle(asked) : chat.title,
    messages,
  };
}

export function chatFrom<Card>(session: string, title: string): Chat<Card> {
  return { ...newChat<Card>(session), session, title, state: "saved" };
}

export function readerFailure(text: string): string {
  return text.replace(/^(Error:\s*)+/, "");
}

export function newMessagesFrom<Card>(
  seen: ReadonlySet<string>,
  messages: readonly ChatMessage<Card>[],
): readonly ChatMessage<Card>[] {
  return messages.filter((message) => !seen.has(message.id));
}

export function readerMessageCount<Card>(
  messages: readonly ChatMessage<Card>[],
): number {
  return messages.filter((message) => message.kind === "asked").length;
}

function asksTheSame<Card>(
  message: ChatMessage<Card> | undefined,
  { text, picture }: Sending,
): boolean {
  const plain = (words: string) => words.replace(/\s+/g, " ").trim();
  return (
    message?.kind === "asked" &&
    plain(askedText(message)) === plain(text) &&
    message.content.some(({ kind }) => kind === "picture") ===
      (picture !== undefined)
  );
}

export function stillSending<Card>(
  sending: Sending | null,
  messages: readonly ChatMessage<Card>[],
): Sending | null {
  if (sending === null || messages.length === 0) return sending;
  const count = readerMessageCount(messages);
  if (sending.after !== null) return count > sending.after ? null : sending;
  const last = messages.findLast(({ kind }) => kind === "asked");
  return asksTheSame(last, sending) ? null : { ...sending, after: count };
}

export function askedMessage(
  sent: Pick<Sending, "id" | "text" | "picture" | "answer">,
): Extract<ChatMessage<never>, { readonly kind: "asked" }> {
  const { id, text, picture, answer } = sent;
  const content: MessageContent<never>[] = [];
  if (text.length > 0) {
    content.push({ kind: "words", id: `${id}-words`, text });
  }
  if (picture !== undefined) {
    content.push({ kind: "picture", id: `${id}-picture`, picture });
  }
  return {
    kind: "asked",
    id,
    content,
    ...(answer === undefined ? {} : { answer }),
  };
}

export function threadMessages<Card>(
  chat: Chat<Card>,
): readonly ChatMessage<Card>[] {
  const { messages, sending, failure } = chat;
  const waiting =
    sending !== null &&
    (sending.after === null || readerMessageCount(messages) <= sending.after)
      ? [{ ...askedMessage(sending), sending: true }]
      : [];
  return [...messages, ...waiting, ...(failure === null ? [] : [failure])];
}
