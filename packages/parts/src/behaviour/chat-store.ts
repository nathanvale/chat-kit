import {
  type Chat,
  chatFrom,
  chatTitle,
  newChat,
  readerFailure,
  stillSending,
  threadMessages,
  withMessages,
} from "./chat";
import type {
  ChatConnection,
  ChatSnapshot,
  OutgoingMessage,
  SavedChat,
} from "./connection";

type ChatNote = Pick<Chat<never>, "sending" | "failure">;
type Sending = ChatNote["sending"][number];

type ShownChat =
  | { readonly kind: "unsent"; readonly id: string }
  | ({ readonly kind: "saved" } & SavedChat);

type StoredChats<Card> = {
  readonly saved: readonly SavedChat[];
  readonly unsent: readonly Chat<Card>[];
  readonly opened: ReadonlyMap<string, ChatSnapshot<Card>>;
  readonly notes: ReadonlyMap<string, ChatNote>;
  readonly shown: ShownChat;
  readonly startedAs: ReadonlyMap<string, string>;
  readonly missing: ReadonlySet<string>;
  readonly opening: number;
  readonly busy: boolean;
};

export type ChatView<Card> = {
  readonly chats: readonly Chat<Card>[];
  readonly active: Chat<Card>;
  readonly loading: boolean;
  readonly missing: boolean;
  readonly busy: boolean;
  readonly working: boolean;
};

export type SendResult = "sent" | "failed" | "refused";

export type ChatActions<Card> = {
  readonly startNew: () => void;
  readonly openChat: (chat: Chat<Card>) => void;
  readonly send: (message: Omit<OutgoingMessage, "id">) => Promise<SendResult>;
};

type ChatStore<Card> = {
  readonly read: () => ChatView<Card>;
  readonly opening: () => number;
  readonly subscribe: (listener: () => void) => () => void;
  readonly listed: (chats: readonly SavedChat[]) => void;
  readonly streamed: (session: string, snapshot: ChatSnapshot<Card>) => void;
  readonly missed: (session: string) => void;
  readonly release: () => void;
  readonly actions: ChatActions<Card>;
};

const quiet: ChatNote = { sending: [], failure: null };
const firstChatId = "new-chat-0";

function outgoingId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const version = bytes[6];
  const variant = bytes[8];
  if (version !== undefined) bytes[6] = (version & 0x0f) | 0x40;
  if (variant !== undefined) bytes[8] = (variant & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function withTitle(
  chats: readonly SavedChat[],
  session: string,
  title: string,
): readonly SavedChat[] {
  return chats.some((chat) => chat.session === session)
    ? chats.map((chat) =>
        chat.session === session ? { session, title } : chat,
      )
    : [{ session, title }, ...chats];
}

function activeChat<Card>(stored: StoredChats<Card>): Chat<Card> {
  const { shown, unsent, saved, opened, notes, startedAs } = stored;
  if (shown.kind === "unsent") {
    return unsent.find(({ id }) => id === shown.id) ?? newChat(shown.id);
  }
  const { session } = shown;
  const known = saved.find((chat) => chat.session === session) ?? shown;
  const firstId = startedAs.get(session);
  const chat = {
    ...chatFrom<Card>(session, known.title),
    ...(firstId === undefined ? {} : { startedAs: firstId }),
    ...(notes.get(session) ?? quiet),
  };
  const snapshot = opened.get(session);
  if (snapshot === undefined) {
    return chat.sending.length === 0 ? chat : { ...chat, state: "working" };
  }
  const { messages, state, waitingFor, step } = snapshot;
  return { ...withMessages(chat, messages), state, waitingFor, step };
}

function viewOf<Card>(stored: StoredChats<Card>): ChatView<Card> {
  const active = activeChat(stored);
  const { saved, unsent, opened, busy } = stored;
  const missing = active.session !== null && stored.missing.has(active.session);
  return {
    chats: [
      ...unsent,
      ...saved.map(({ session, title }) =>
        session === active.session ? active : chatFrom<Card>(session, title),
      ),
    ],
    active: { ...active, messages: threadMessages(active) },
    loading: active.session !== null && !opened.has(active.session) && !missing,
    missing,
    busy,
    working: !missing && (busy || active.state === "working"),
  };
}

export function chatStore<Card>(
  connection: Pick<ChatConnection<Card>, "startChat" | "sendMessage">,
  open?: string,
): ChatStore<Card> {
  const listeners = new Set<() => void>();
  const pictures = new Set<string>();
  let lastId = 0;
  let stored: StoredChats<Card> = {
    saved: [],
    unsent: [newChat(firstChatId)],
    opened: new Map(),
    notes: new Map(),
    shown:
      open === undefined
        ? { kind: "unsent", id: firstChatId }
        : { kind: "saved", session: open, title: chatTitle("") },
    startedAs: new Map(),
    missing: new Set(),
    opening: 0,
    busy: false,
  };
  let view = viewOf(stored);

  function newId(prefix: string): string {
    lastId += 1;
    return `${prefix}-${String(lastId)}`;
  }

  function releasePicturesNotShown(): void {
    const shown = new Set(
      [...stored.unsent, ...stored.notes.values()].flatMap(({ sending }) =>
        sending.flatMap(({ picture }) =>
          picture === undefined ? [] : [picture.src],
        ),
      ),
    );
    for (const src of pictures) {
      if (shown.has(src)) continue;
      URL.revokeObjectURL(src);
      pictures.delete(src);
    }
  }

  function change(next: Partial<StoredChats<Card>>): void {
    stored = { ...stored, ...next };
    view = viewOf(stored);
    for (const listener of [...listeners]) listener();
    releasePicturesNotShown();
  }

  const noted = (session: string, note: ChatNote) =>
    new Map(stored.notes).set(session, note);

  const unsentWith = (id: string, next: Partial<Chat<Card>>) =>
    stored.unsent.map((chat) => (chat.id === id ? { ...chat, ...next } : chat));

  function sendingFrom(message: OutgoingMessage): Sending {
    const { id, text, picture, answer } = message;
    const sending = {
      id,
      text,
      ...(answer === undefined ? {} : { answer }),
    };
    if (picture === undefined) return sending;
    const { file, alt, width, height } = picture;
    const src = URL.createObjectURL(file);
    pictures.add(src);
    return { ...sending, picture: { src, alt, width, height } };
  }

  function started(id: string, saved: SavedChat, sending: Sending): void {
    const { session, title } = saved;
    change({
      startedAs: new Map(stored.startedAs).set(session, id),
      saved: withTitle(stored.saved, session, title),
      unsent: stored.unsent.filter((chat) => chat.id !== id),
      opened: new Map(stored.opened).set(session, {
        state: "starting",
        waitingFor: null,
        step: null,
        messages: [],
      }),
      notes: noted(session, { sending: [sending], failure: null }),
      shown:
        stored.shown.kind === "unsent" && stored.shown.id === id
          ? { kind: "saved", session, title }
          : stored.shown,
    });
  }

  function sent(session: string, sentId: string): void {
    const snapshot = stored.opened.get(session);
    const arrived = !(stored.notes.get(session)?.sending ?? []).some(
      (item) => item.id === sentId,
    );
    change({
      busy: false,
      ...(snapshot === undefined || arrived
        ? {}
        : {
            opened: new Map(stored.opened).set(session, {
              ...snapshot,
              state: "working",
            }),
          }),
    });
  }

  function failed(
    id: string,
    session: string | null,
    sentId: string,
    cause: string,
  ): void {
    const failure = {
      kind: "problem" as const,
      id: newId("msg"),
      text: readerFailure(cause),
    };
    if (session === null) {
      const current = stored.unsent.find((chat) => chat.id === id);
      const remaining = (current?.sending ?? []).filter(
        (item) => item.id !== sentId,
      );
      change({
        busy: false,
        unsent: unsentWith(id, {
          sending: remaining,
          failure,
          title: chatTitle(remaining[0]?.text ?? ""),
        }),
      });
      return;
    }
    const current = stored.notes.get(session) ?? quiet;
    const remaining = current.sending.filter((item) => item.id !== sentId);
    change({
      busy: false,
      notes: noted(session, { sending: remaining, failure }),
    });
  }

  async function send(
    message: Omit<OutgoingMessage, "id">,
  ): Promise<SendResult> {
    const text = message.text.trim();
    const empty = text.length === 0 && message.picture === undefined;
    if (empty || stored.busy) return "refused";
    const outgoing: OutgoingMessage = { ...message, id: outgoingId(), text };
    const { id, session: known, sending: alreadySending } = activeChat(stored);
    const sending = sendingFrom(outgoing);
    const note = { sending: [...alreadySending, sending], failure: null };
    const title = chatTitle(text);
    change({
      busy: true,
      ...(known === null
        ? { unsent: unsentWith(id, { ...note, title }) }
        : { notes: noted(known, note) }),
    });
    let session = known;
    try {
      if (session === null) {
        session = await connection.startChat();
        started(id, { session, title }, sending);
      }
      await connection.sendMessage(session, outgoing);
      sent(session, outgoing.id);
      return "sent";
    } catch (error) {
      failed(id, session, outgoing.id, String(error));
      return "failed";
    }
  }

  function startNew(): void {
    const [waiting] = stored.unsent;
    if (waiting !== undefined) {
      change({ shown: { kind: "unsent", id: waiting.id } });
      return;
    }
    const fresh = newChat<Card>(newId("new-chat"));
    change({ unsent: [fresh], shown: { kind: "unsent", id: fresh.id } });
  }

  const withoutMissing = (session: string) => {
    const next = new Set(stored.missing);
    next.delete(session);
    return next;
  };

  return {
    read: () => view,
    opening: () => stored.opening,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    listed: (chats) => {
      const missed = stored.saved.filter(
        ({ session }) =>
          stored.startedAs.has(session) &&
          !chats.some((chat) => chat.session === session),
      );
      change({ saved: [...missed, ...chats] });
    },
    streamed: (session, snapshot) => {
      const messages =
        snapshot.messages.length > 0
          ? snapshot.messages
          : (stored.opened.get(session)?.messages ?? []);
      const known = stored.saved.find((chat) => chat.session === session);
      const title = withMessages(
        chatFrom<Card>(session, known?.title ?? chatTitle("")),
        messages,
      ).title;
      const note = stored.notes.get(session) ?? quiet;
      const sending = stillSending(note.sending, messages);
      change({
        opened: new Map(stored.opened).set(session, { ...snapshot, messages }),
        notes: noted(session, { ...note, sending }),
        ...(stored.missing.has(session)
          ? { missing: withoutMissing(session) }
          : {}),
        ...(messages.length === 0 || known?.title === title
          ? {}
          : { saved: withTitle(stored.saved, session, title) }),
      });
    },
    missed: (session) => {
      if (stored.missing.has(session)) return;
      change({ missing: new Set(stored.missing).add(session) });
    },
    release: () => {
      for (const src of pictures) URL.revokeObjectURL(src);
      pictures.clear();
    },
    actions: {
      startNew,
      openChat: ({ session, title }) => {
        if (session === null) {
          startNew();
          return;
        }
        const wasMissing = stored.missing.has(session);
        change({
          shown: { kind: "saved", session, title },
          ...(wasMissing
            ? {
                missing: withoutMissing(session),
                opening: stored.opening + 1,
              }
            : {}),
        });
      },
      send,
    },
  };
}
