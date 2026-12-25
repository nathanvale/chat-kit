import { type FormEvent, type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { useAnnouncement } from "../../behaviour/announcement";
import type { CardAnswer, Chat, ChatWords } from "../../behaviour/chat";
import type {
  ChatConnection,
  OutgoingMessage,
} from "../../behaviour/connection";
import {
  focusById,
  useDrawer,
  useEscape,
  useNarrow,
} from "../../behaviour/focus";
import {
  type PictureIntake,
  usePictureIntake,
} from "../../behaviour/picture-intake";
import { useHeldControls } from "../../behaviour/press";
import { useTextSize } from "../../behaviour/text-size";
import { focusSend } from "../../behaviour/thread-follow";
import { useChat } from "../../behaviour/use-chat";
import { chatTitleId, TitleBar } from "../../components/title-bar/title-bar";
import { ChatsList } from "../chats-list/chats-list";
import { Thread, type ThreadProps } from "../thread/thread";

type ChatScreenProps<Card> = Pick<
  ThreadProps<Card>,
  "drawCard" | "drawText" | "phrasesOf" | "intro" | "aboveBox"
> & {
  readonly words: ChatWords;
  readonly starters?: readonly string[];
  readonly connection: ChatConnection<Card>;
  readonly open?: string | undefined;
  readonly spokenCard?: ((card: Card) => string) | undefined;
  readonly pictures?: boolean;
  readonly storageKey?: string;
  readonly aboveList?: ReactNode;
  readonly belowList?: ReactNode;
};

const messageBoxId = "message-box";
const noStarters: readonly string[] = [];

function outgoingPicture(
  taken: ReturnType<PictureIntake["take"]>,
): Pick<OutgoingMessage, "picture"> {
  if (taken.kind !== "taken") return {};
  const { file, preview } = taken.picture;
  const { alt, width, height } = preview;
  return { picture: { file, alt, width, height } };
}

export function ChatScreen<Card>({
  words,
  starters = noStarters,
  connection,
  open,
  spokenCard,
  pictures = false,
  storageKey = "chat.text-size",
  aboveList,
  belowList,
  ...thread
}: ChatScreenProps<Card>) {
  const { chats, active, busy, working, startNew, openChat, send } = useChat(
    connection,
    { open },
  );
  const [draft, setDraft] = useState("");
  const intake = usePictureIntake();
  const [textSize, chooseSize] = useTextSize(storageKey);
  const drawer = useDrawer(useNarrow());
  const announcement = useAnnouncement(active, working, null, spokenCard);
  const empty = active.messages.length === 0;

  useHeldControls();
  useEscape(drawer.modal, drawer.close);

  function goTo(show: () => void, focusAfter: string) {
    flushSync(() => {
      show();
      drawer.hide();
    });
    focusById(focusAfter);
  }

  function startChat() {
    goTo(startNew, messageBoxId);
  }

  function chooseChat(chat: Chat<Card>) {
    goTo(
      () => openChat(chat),
      chat.session === null ? messageBoxId : chatTitleId,
    );
  }

  async function sendOrPutBack(message: OutgoingMessage) {
    const sent = await send(message);
    if (sent) return;
    setDraft((now) => (now.length === 0 ? message.text : now));
    if (message.picture !== undefined) intake.putBack();
  }

  function sendDraft(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const taken = intake.take();
    if (taken.kind === "still-adding") return;
    if (taken.kind === "none" && draft.trim().length === 0) return;
    const message = { text: draft, ...outgoingPicture(taken) };
    setDraft("");
    focusSend(empty, () => void sendOrPutBack(message), messageBoxId);
  }

  function ask(text: string, answer?: CardAnswer) {
    if (busy) return;
    const message = answer === undefined ? { text } : { text, answer };
    focusSend(empty, () => void sendOrPutBack(message), chatTitleId);
    focusById(chatTitleId);
  }

  return (
    <div className="reader" data-text-size={textSize}>
      <a className="skip" href={`#${messageBoxId}`}>
        Skip to the message box
      </a>
      <div
        className="scrim"
        data-open={drawer.open}
        aria-hidden="true"
        onClick={drawer.close}
      />
      <ChatsList
        name={words.name}
        chats={chats}
        activeId={active.id}
        open={drawer.open}
        modal={drawer.modal}
        inert={drawer.hidden}
        loading={false}
        newChatRef={drawer.newChatRef}
        onNew={startChat}
        onChoose={chooseChat}
        aboveList={aboveList}
        belowList={belowList}
      />
      <main className="main" inert={drawer.modal}>
        <TitleBar
          title={active.title}
          sideOpen={drawer.open}
          chatsRef={drawer.chatsRef}
          textSize={textSize}
          onChats={drawer.toggle}
          onTextSize={chooseSize}
        />
        <Thread
          {...thread}
          chat={active}
          busy={busy}
          draft={draft}
          words={words}
          onDraft={setDraft}
          onSend={sendDraft}
          onAsk={ask}
          ideas={starters}
          pictures={pictures ? intake : undefined}
        />
      </main>
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </div>
  );
}
