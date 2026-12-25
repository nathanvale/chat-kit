import {
  type FormEvent,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { CardAnswer } from "../../behaviour/chat";
import { focusById } from "../../behaviour/focus";
import {
  type LeavingMessage,
  outgoingStore,
} from "../../behaviour/outgoing-message";
import {
  browserPictures,
  type PictureIntake,
  useClipboard,
} from "../../behaviour/picture-intake";
import { focusSend } from "../../behaviour/thread-follow";
import type { ChatState } from "../../behaviour/use-chat";
import { messageBoxId } from "../../components/message-box/message-box";
import { chatTitleId } from "../../components/title-bar/title-bar";

const notSent = "This message didn't send. Press Send to try again.";

type MessageBoxState = {
  readonly text: string;
  readonly pictures: PictureIntake;
  readonly notice: { readonly turn: number; readonly words: string } | null;
  readonly write: (text: string) => void;
  readonly send: (event: Pick<FormEvent, "preventDefault">) => void;
  readonly ask: (text: string, answer?: CardAnswer) => void;
};

export function useOutgoingMessage<Card>({
  active,
  busy,
  send,
}: Pick<ChatState<Card>, "active" | "busy" | "send">): MessageBoxState {
  const chat = active.startedAs ?? active.id;
  const [store] = useState(() => outgoingStore(browserPictures, chat));
  const box = useSyncExternalStore(store.subscribe, store.read, store.read);
  const canPasteFromClipboard = useClipboard();
  const empty = active.messages.length === 0;
  const saidElsewhere =
    active.failure !== null || box.picture.kind === "failed-to-send";

  useLayoutEffect(() => store.opened(chat), [store, chat]);
  useEffect(() => store.release, [store]);

  function deliver(message: LeavingMessage, focusAfter: string) {
    const sending = async () => {
      store.ended(message, await send(message.outgoing));
    };
    focusSend(empty, () => void sending(), focusAfter);
  }

  function sendWritten(event: Pick<FormEvent, "preventDefault">) {
    event.preventDefault();
    if (busy) return;
    const message = store.takeWritten();
    if (message !== null) deliver(message, messageBoxId);
  }

  function ask(text: string, answer?: CardAnswer) {
    if (busy) return;
    deliver(store.takeAsked(text, answer), chatTitleId);
    focusById(chatTitleId);
  }

  return {
    text: box.text,
    pictures: {
      state: box.picture,
      canPasteFromClipboard,
      ...box.pictureActions,
    },
    notice:
      box.failed && !saidElsewhere
        ? { turn: box.returns, words: notSent }
        : null,
    write: store.write,
    send: sendWritten,
    ask,
  };
}
