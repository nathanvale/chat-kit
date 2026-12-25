import type { CardAnswer, ChatMessage, MessageContent, Picture } from "./chat";
import type {
  ChatConnection,
  ChatSnapshot,
  OutgoingMessage,
  OutgoingPicture,
  SavedChat,
} from "./connection";

export type ReplyStep<Card> =
  | { readonly kind: "step"; readonly text: string }
  | { readonly kind: "words"; readonly text: string | readonly string[] }
  | { readonly kind: "picture"; readonly picture: Picture }
  | { readonly kind: "card"; readonly card: Card }
  | {
      readonly kind: "wait";
      readonly reason: string;
      readonly milliseconds?: number;
    }
  | { readonly kind: "problem"; readonly text: string };

export type ScriptedReply<Card> = readonly ReplyStep<Card>[];

export type FakeChat<Card> = SavedChat & {
  readonly messages: readonly ChatMessage<Card>[];
};

export type FakeConnectionClock = {
  readonly after: (milliseconds: number, run: () => void) => void;
};

export type FakeConnectionOptions<Card> = {
  readonly replies:
    | readonly ScriptedReply<Card>[]
    | ((message: OutgoingMessage) => ScriptedReply<Card>);
  readonly chats?: readonly FakeChat<Card>[];
  readonly pace?: number;
  readonly clock?: FakeConnectionClock;
};

export type FakeConnection<Card> = ChatConnection<Card> & {
  readonly failNext: () => void;
  readonly goOffline: () => void;
  readonly goOnline: () => void;
};

type OpenChat<Card> = {
  readonly session: string;
  title: string;
  snapshot: ChatSnapshot<Card>;
  replying: boolean;
  readonly unplayed: ScriptedReply<Card>[];
  readonly watchers: Set<() => void>;
};

type NewContent<Card> =
  | { readonly kind: "words"; readonly text: string }
  | { readonly kind: "picture"; readonly picture: Picture }
  | { readonly kind: "card"; readonly card: Card };

type ReplyMoment<Card> =
  | { readonly kind: "content"; readonly content: NewContent<Card> }
  | { readonly kind: "more words"; readonly text: string }
  | Extract<ReplyStep<Card>, { readonly kind: "step" | "wait" | "problem" }>;

const defaultPace = 40;
const titleLength = 60;
const unnamedTitle = "New chat";
const offlineText = "You are offline.";
const failedText = "The message was not sent.";
const blockedText = "This chat is waiting for someone.";
const missingText = "This chat was not found.";

const browserClock: FakeConnectionClock = {
  after: (milliseconds, run) => {
    setTimeout(run, milliseconds);
  },
};

function freshId(prefix: string, taken: ReadonlySet<string>): string {
  let count = taken.size + 1;
  while (taken.has(`${prefix}-${String(count)}`)) count += 1;
  return `${prefix}-${String(count)}`;
}

function piecesOf(text: string | readonly string[]): readonly string[] {
  const pieces = typeof text === "string" ? text.split(/(?<=\s)(?=\S)/) : text;
  return pieces.filter((piece) => piece.length > 0);
}

function momentsOf<Card>(step: ReplyStep<Card>): readonly ReplyMoment<Card>[] {
  switch (step.kind) {
    case "words":
      return piecesOf(step.text).map((text, index) =>
        index === 0
          ? { kind: "content", content: { kind: "words", text } }
          : { kind: "more words", text },
      );
    case "picture":
    case "card":
      return [{ kind: "content", content: step }];
    case "step":
    case "wait":
    case "problem":
      return [step];
    default: {
      const unhandled: never = step;
      return unhandled;
    }
  }
}

function placed<Card>(
  content: NewContent<Card>,
  id: string,
): MessageContent<Card> {
  switch (content.kind) {
    case "words":
      return { kind: "words", id, text: content.text };
    case "picture":
      return { kind: "picture", id, picture: content.picture };
    case "card":
      return { kind: "card", id, card: content.card };
    default: {
      const unhandled: never = content;
      return unhandled;
    }
  }
}

function withContent<Card>(
  messages: readonly ChatMessage<Card>[],
  id: string,
  content: NewContent<Card>,
): readonly ChatMessage<Card>[] {
  const idOf = (index: number) => `${id}-content-${String(index + 1)}`;
  if (!messages.some((message) => message.id === id)) {
    return [
      ...messages,
      { kind: "reply", id, content: [placed(content, idOf(0))] },
    ];
  }
  return messages.map((message) =>
    message.id === id && message.kind === "reply"
      ? {
          ...message,
          content: [
            ...message.content,
            placed(content, idOf(message.content.length)),
          ],
        }
      : message,
  );
}

function withMoreWords<Card>(
  messages: readonly ChatMessage<Card>[],
  id: string,
  more: string,
): readonly ChatMessage<Card>[] {
  return messages.map((message) => {
    if (message.id !== id || message.kind !== "reply") return message;
    const last = message.content.at(-1);
    if (last?.kind !== "words") return message;
    const grown = { ...last, text: last.text + more };
    return { ...message, content: [...message.content.slice(0, -1), grown] };
  });
}

async function pictureFrom({
  file,
  ...shown
}: OutgoingPicture): Promise<Picture> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return { src: `data:${file.type};base64,${btoa(binary)}`, ...shown };
}

function askedMessage(
  id: string,
  text: string,
  picture: Picture | undefined,
  answer: CardAnswer | undefined,
): Extract<ChatMessage<never>, { readonly kind: "asked" }> {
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

function openChat<Card>(
  saved: FakeChat<Card>,
  state: "idle" | "starting",
): OpenChat<Card> {
  return {
    session: saved.session,
    title: saved.title,
    snapshot: {
      state,
      waitingFor: null,
      step: null,
      messages: saved.messages,
    },
    replying: false,
    unplayed: [],
    watchers: new Set(),
  };
}

function show<Card>(
  chat: OpenChat<Card>,
  change: Partial<ChatSnapshot<Card>>,
): void {
  chat.snapshot = { ...chat.snapshot, ...change };
  for (const wake of [...chat.watchers]) wake();
}

function nextWake(
  watchers: Set<() => void>,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((settle) => {
    const wake = () => {
      watchers.delete(wake);
      signal.removeEventListener("abort", wake);
      settle();
    };
    watchers.add(wake);
    signal.addEventListener("abort", wake, { once: true });
  });
}

function messageId<Card>(chat: OpenChat<Card>): string {
  return freshId(
    `${chat.session}-message`,
    new Set(chat.snapshot.messages.map((message) => message.id)),
  );
}

function replyPlayer<Card>(
  clock: FakeConnectionClock,
  pace: number,
): (chat: OpenChat<Card>) => void {
  function showMoment(
    chat: OpenChat<Card>,
    moment: ReplyMoment<Card>,
    replyId: string,
  ): void {
    const { messages } = chat.snapshot;
    switch (moment.kind) {
      case "content":
        show(chat, {
          step: null,
          messages: withContent(messages, replyId, moment.content),
        });
        return;
      case "more words":
        show(chat, { messages: withMoreWords(messages, replyId, moment.text) });
        return;
      case "step":
        show(chat, { step: moment.text });
        return;
      case "wait":
        show(chat, { state: "blocked", waitingFor: moment.reason });
        return;
      case "problem":
        show(chat, {
          step: null,
          messages: [
            ...messages,
            { kind: "problem", id: messageId(chat), text: moment.text },
          ],
        });
        return;
      default: {
        const unhandled: never = moment;
        return unhandled;
      }
    }
  }

  function playMoments(
    chat: OpenChat<Card>,
    moments: readonly ReplyMoment<Card>[],
    replyId: string | null,
  ): void {
    const [moment, ...later] = moments;
    if (moment === undefined) {
      playNext(chat);
      return;
    }
    const id = replyId ?? messageId(chat);
    showMoment(chat, moment, id);
    const replyHasStarted = chat.snapshot.messages.some(
      (message) => message.id === id && message.kind === "reply",
    );
    const nextId = replyHasStarted && moment.kind !== "problem" ? id : null;
    const goOn = () =>
      clock.after(pace, () => playMoments(chat, later, nextId));
    if (moment.kind !== "wait") {
      goOn();
      return;
    }
    if (moment.milliseconds === undefined) return;
    clock.after(moment.milliseconds, () => {
      show(chat, { state: "working", waitingFor: null });
      goOn();
    });
  }

  function playNext(chat: OpenChat<Card>): void {
    const reply = chat.unplayed.shift();
    chat.replying = reply !== undefined;
    if (reply === undefined) {
      show(chat, { state: "idle", step: null });
      return;
    }
    const moments = reply.flatMap((step) => momentsOf(step));
    clock.after(pace, () => playMoments(chat, moments, null));
  }

  return (chat) => {
    if (!chat.replying) playNext(chat);
  };
}

function replyPicker<Card>(
  replies: FakeConnectionOptions<Card>["replies"],
): (message: OutgoingMessage) => ScriptedReply<Card> {
  if (typeof replies === "function") return replies;
  let sent = 0;
  return () => {
    const reply = replies[sent % replies.length] ?? [];
    sent += 1;
    return reply;
  };
}

export function fakeConnection<Card>(
  options: FakeConnectionOptions<Card>,
): FakeConnection<Card> {
  const {
    chats: saved = [],
    pace = defaultPace,
    clock = browserClock,
  } = options;
  const pickReply = replyPicker(options.replies);
  const play = replyPlayer<Card>(clock, pace);
  let chats: readonly OpenChat<Card>[] = saved.map((chat) =>
    openChat(chat, "idle"),
  );
  let online = true;
  let breaks = 0;
  let failing = false;

  function broken(joined: number): boolean {
    return !online || breaks !== joined;
  }

  async function reachOtherSide(): Promise<void> {
    const joined = breaks;
    if (broken(joined)) throw new Error(offlineText);
    await new Promise<void>((arrive) => clock.after(pace, arrive));
    if (broken(joined)) throw new Error(offlineText);
  }

  function chatOf(session: string): OpenChat<Card> {
    const chat = chats.find((each) => each.session === session);
    if (chat === undefined) throw new Error(missingText);
    return chat;
  }

  return {
    listChats: async () => {
      await reachOtherSide();
      return chats.map(({ session, title }) => ({
        session,
        title,
      }));
    },
    startChat: async () => {
      await reachOtherSide();
      const session = freshId(
        "chat",
        new Set(chats.map((chat) => chat.session)),
      );
      const started = openChat<Card>(
        { session, title: unnamedTitle, messages: [] },
        "starting",
      );
      chats = [started, ...chats];
      return session;
    },
    sendMessage: async (session, message) => {
      await reachOtherSide();
      const chat = chatOf(session);
      if (failing) {
        failing = false;
        throw new Error(failedText);
      }
      if (chat.snapshot.state === "blocked") throw new Error(blockedText);
      const picture =
        message.picture === undefined
          ? undefined
          : await pictureFrom(message.picture);
      const reply = pickReply(message);
      const { messages } = chat.snapshot;
      if (!messages.some(({ kind }) => kind === "asked")) {
        chat.title = message.text.slice(0, titleLength) || chat.title;
      }
      chat.unplayed.push(reply);
      show(chat, {
        state: "working",
        messages: [
          ...messages,
          askedMessage(messageId(chat), message.text, picture, message.answer),
        ],
      });
      play(chat);
    },
    followChat: async function* (session, signal) {
      const chat = chatOf(session);
      const joined = breaks;
      let shown: ChatSnapshot<Card> | null = null;
      while (!signal.aborted) {
        if (broken(joined)) throw new Error(offlineText);
        if (chat.snapshot === shown) {
          await nextWake(chat.watchers, signal);
        } else {
          shown = chat.snapshot;
          yield shown;
        }
      }
    },
    failNext: () => {
      failing = true;
    },
    goOffline: () => {
      online = false;
      breaks += 1;
      for (const chat of chats) {
        for (const wake of [...chat.watchers]) wake();
      }
    },
    goOnline: () => {
      online = true;
    },
  };
}
