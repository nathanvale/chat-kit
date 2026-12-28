import { type ReactNode, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useAnnouncement } from "../../behaviour/announcement";
import type { Chat, ChatWords } from "../../behaviour/chat";
import type { ChatConnection } from "../../behaviour/connection";
import {
  focusById,
  useDrawer,
  useEscape,
  useNarrow,
} from "../../behaviour/focus";
import { useHeldControls } from "../../behaviour/press";
import { type TextSize, useTextSize } from "../../behaviour/text-size";
import { useChat } from "../../behaviour/use-chat";
import { messageBoxId } from "../../components/message-box/message-box";
import { Notice } from "../../components/notice/notice";
import { chatTitleId, TitleBar } from "../../components/title-bar/title-bar";
import { ChatsList } from "../chats-list/chats-list";
import { defaultMissingChat, Thread, type ThreadProps } from "../thread/thread";
import { useOutgoingMessage } from "./use-outgoing-message";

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
  readonly textSize?: TextSize | undefined;
  readonly aboveList?: ReactNode;
  readonly belowList?: ReactNode;
};

const noStarters: readonly string[] = [];

type AboveBoxProps = {
  readonly notice: string | undefined;
  readonly children: ReactNode;
};

function AboveBox({ notice, children }: AboveBoxProps) {
  return (
    <>
      {children}
      {notice === undefined ? null : <Notice text={notice} />}
    </>
  );
}

type SpokenNotice = { readonly turn: number; readonly words: string };

function useScreenAnnouncement<Card>(
  active: Chat<Card>,
  working: boolean,
  missing: boolean,
  missingChat: string | undefined,
  boxNotice: SpokenNotice | null,
  spokenCard: ((card: Card) => string) | undefined,
): string {
  const [spoken, setSpoken] = useState<SpokenNotice | null>(null);
  const missingWords = missingChat ?? defaultMissingChat;
  const boxTurn = boxNotice?.turn ?? 0;
  const boxWords = boxNotice?.words ?? "";

  useEffect(() => {
    if (!missing) return;
    setSpoken((now) => ({ turn: (now?.turn ?? 0) + 1, words: missingWords }));
  }, [missing, active.id, missingWords]);

  useEffect(() => {
    if (boxTurn === 0) return;
    setSpoken((now) => ({ turn: (now?.turn ?? 0) + 1, words: boxWords }));
  }, [boxTurn, boxWords]);

  return useAnnouncement(active, working, spoken, spokenCard);
}

function focusTargetFor<Card>(chat: Chat<Card>): string {
  return chat.session === null ? messageBoxId : chatTitleId;
}

function screenActions<Card>(
  hideDrawer: () => void,
  startNew: () => void,
  openChat: (chat: Chat<Card>) => void,
  missing: boolean,
) {
  function goTo(show: () => void, focusAfter: string) {
    flushSync(() => {
      show();
      hideDrawer();
    });
    focusById(focusAfter);
  }
  const startChat = () => goTo(startNew, messageBoxId);
  return {
    startChat,
    chooseChat: (chat: Chat<Card>) =>
      goTo(() => openChat(chat), focusTargetFor(chat)),
    missingAction: missing ? { onNew: startChat } : undefined,
  };
}

export function ChatScreen<Card>({
  words,
  starters = noStarters,
  connection,
  open,
  spokenCard,
  pictures = false,
  storageKey = "chat.text-size",
  textSize: sent,
  aboveList,
  belowList,
  ...thread
}: ChatScreenProps<Card>) {
  const { chats, active, busy, working, missing, startNew, openChat, send } =
    useChat(connection, { open });
  const message = useOutgoingMessage({ active, busy, send });
  const [textSize, chooseSize] = useTextSize(storageKey, sent);
  const drawer = useDrawer(useNarrow());
  const { notice } = message;
  const announcement = useScreenAnnouncement(
    active,
    working,
    missing,
    words.missingChat,
    notice,
    spokenCard,
  );

  useHeldControls();
  useEscape(drawer.modal, drawer.close);

  const { startChat, chooseChat, missingAction } = screenActions(
    drawer.hide,
    startNew,
    openChat,
    missing,
  );
  const threadPictures = pictures ? message.pictures : undefined;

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
          draft={message.text}
          words={words}
          onDraft={message.write}
          onSend={message.send}
          onAsk={message.ask}
          ideas={starters}
          aboveBox={
            <AboveBox notice={notice?.words}>{thread.aboveBox}</AboveBox>
          }
          pictures={threadPictures}
          missing={missingAction}
        />
      </main>
      <p className="sr-only" role="status">
        {announcement}
      </p>
    </div>
  );
}
