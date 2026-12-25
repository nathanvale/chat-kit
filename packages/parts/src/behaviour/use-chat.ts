import { useEffect, useState, useSyncExternalStore } from "react";
import { followWhileOpen, keepListed } from "./chat-follow";
import { type ChatActions, type ChatView, chatStore } from "./chat-store";
import { browserClock, type Clock } from "./clock";
import type { ChatConnection } from "./connection";

export type ChatState<Card> = ChatView<Card> & ChatActions<Card>;

type UseChatOptions = {
  readonly clock?: Clock;
  readonly open?: string | undefined;
};

export function useChat<Card>(
  connection: ChatConnection<Card>,
  { clock = browserClock, open }: UseChatOptions = {},
): ChatState<Card> {
  const [held] = useState(() => ({
    connection,
    clock,
    store: chatStore<Card>(connection, open),
  }));
  const { store } = held;
  const view = useSyncExternalStore(store.subscribe, store.read, store.read);
  const { session } = view.active;

  useEffect(
    () => keepListed(held.connection, held.clock, held.store.listed),
    [held],
  );
  useEffect(() => {
    if (session === null) return;
    return followWhileOpen(held.connection, held.clock, session, (snapshot) =>
      held.store.streamed(session, snapshot),
    );
  }, [held, session]);
  useEffect(() => held.store.release, [held]);

  return { ...view, ...store.actions };
}
