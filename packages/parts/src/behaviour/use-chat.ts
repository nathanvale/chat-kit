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
  const opening = store.opening();
  const { session } = view.active;

  useEffect(
    () => keepListed(held.connection, held.clock, held.store.listed),
    [held],
  );
  useEffect(() => {
    if (session === null) return;
    return followWhileOpen(held.connection, held.clock, session, (update) => {
      if (update === "missing") held.store.missed(session);
      else held.store.streamed(session, update);
    });
  }, [held, session, opening]);
  useEffect(() => held.store.release, [held]);

  return { ...view, ...store.actions };
}
