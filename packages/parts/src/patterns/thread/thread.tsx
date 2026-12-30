import type { FormEvent, ReactNode } from "react";
import { PillButton } from "../../atoms/pill-button/pill-button";
import {
  type CardAnswer,
  type Chat,
  type ChatMessage,
  type ChatWords,
  readerMessageCount,
} from "../../behaviour/chat";
import type { PictureIntake } from "../../behaviour/picture-intake";
import { useStreamTiming } from "../../behaviour/stream-timing";
import { useThreadFollow } from "../../behaviour/thread-follow";
import { JumpArrow } from "../../components/jump-arrow/jump-arrow";
import { MessageBox } from "../../components/message-box/message-box";
import { Notice } from "../../components/notice/notice";
import { WorkingLine } from "../../components/working-line/working-line";
import { LoadingThread } from "../loading-thread/loading-thread";
import { Welcome } from "../welcome/welcome";
import { onServer, PlaceScript } from "./place-script";
import type { DrawCard } from "./thread-card";
import { ThreadMessage } from "./thread-message";

export type ThreadProps<Card> = {
  readonly chat: Chat<Card>;
  readonly busy: boolean;
  readonly draft: string;
  readonly words: ChatWords;
  readonly onDraft: (text: string) => void;
  readonly onSend: (event: FormEvent) => void;
  readonly onAsk: (text: string, answer?: CardAnswer) => void;
  readonly ideas: readonly string[];
  readonly intro?: ReactNode;
  readonly drawCard: DrawCard<Card>;
  readonly drawText?:
    | ((text: string, messageId: string) => ReactNode)
    | undefined;
  readonly phrasesOf?:
    | ((message: ChatMessage<Card>) => readonly string[])
    | undefined;
  readonly aboveBox?: ReactNode;
  readonly pictures?: PictureIntake | undefined;
  readonly missing?: { readonly onNew: () => void } | undefined;
};

export const defaultMissingChat = "This chat can't be found.";
const defaultNewChat = "New chat";
const noPhrases = (): readonly string[] => [];
const sameWords = (reason: string): string => reason;

function shownCount<Card>(messages: readonly ChatMessage<Card>[]): number {
  return messages.reduce(
    (count, message) =>
      count + (message.kind === "problem" ? 1 : message.content.length),
    0,
  );
}

function hasSavedHistory<Card>(chat: Chat<Card>): boolean {
  return chat.messages.some(
    (message) =>
      message.id !== chat.failure?.id &&
      !(message.kind === "asked" && message.sending === true),
  );
}

function MissingChatNotice({
  words,
  onNew,
}: {
  readonly words: ChatWords;
  readonly onNew: () => void;
}) {
  return (
    <div className="missing-chat">
      <Notice text={words.missingChat ?? defaultMissingChat} />
      <PillButton onClick={onNew}>{words.newChat ?? defaultNewChat}</PillButton>
    </div>
  );
}

function emptyThreadView<Card>(
  props: ThreadProps<Card>,
  box: {
    readonly draft: string;
    readonly placeholder: string;
    readonly busy: boolean;
    readonly onDraft: (text: string) => void;
    readonly onSend: (event: FormEvent) => void;
    readonly pictures: PictureIntake | undefined;
  },
  count: number,
  working: boolean,
): ReactNode {
  if (count > 0 || props.missing !== undefined) return null;
  if (props.chat.session !== null) {
    return (
      <LoadingThread
        asked={props.words.loadingAsked}
        reply={props.words.loadingReply}
        box={box}
      />
    );
  }
  if (working) return null;
  return (
    <>
      <section aria-label="Chat" className="thread">
        <Welcome
          greeting={props.words.greeting}
          intro={props.intro}
          ideas={props.ideas}
          onAsk={(text) => props.onAsk(text)}
          box={box}
        />
      </section>
      <div />
    </>
  );
}

export function Thread<Card>(props: ThreadProps<Card>) {
  const { chat, words, phrasesOf = noPhrases, missing } = props;
  const count = shownCount(chat.messages);
  const { waitingFor = sameWords } = words;
  const working =
    missing === undefined && (props.busy || chat.state === "working");
  const place = chat.session ?? chat.id;
  const hasHistory = hasSavedHistory(chat);
  const savedHistory =
    chat.session !== null && chat.startedAs === undefined && hasHistory;
  const follow = useThreadFollow(
    `${String(count)}:${String(working)}:${chat.step ?? ""}`,
    `${chat.id}:${String(readerMessageCount(chat.messages))}:${String(savedHistory)}`,
    place,
    props.pictures !== undefined,
  );
  const reveal = useStreamTiming(
    chat.messages,
    place,
    !working,
    phrasesOf,
    undefined,
    savedHistory,
  );
  const box = {
    draft: props.draft,
    placeholder: words.placeholder,
    busy: props.busy,
    onDraft: props.onDraft,
    onSend: props.onSend,
    pictures: props.pictures,
  };
  const empty = emptyThreadView(props, box, count, working);
  if (empty !== null) return empty;

  return (
    <>
      <section
        aria-label="Chat"
        className="thread"
        tabIndex={0}
        data-settling={onServer() ? "" : undefined}
        ref={follow.box}
        onScroll={follow.onScroll}
        onClickCapture={follow.onPress}
      >
        <div className="messages column" aria-busy={working}>
          {chat.messages.map((message) => (
            <ThreadMessage
              key={message.id}
              message={message}
              messages={chat.messages}
              busy={props.busy}
              unknownCard={words.unknownCard}
              reveal={reveal}
              drawCard={props.drawCard}
              drawText={props.drawText}
              onAnswer={props.onAsk}
            />
          ))}
          <WorkingLine
            text={words.working}
            step={chat.step}
            working={working}
            quiet={reveal.fresh.size > 0}
          />
          {chat.waitingFor === null ? null : (
            <Notice text={waitingFor(chat.waitingFor)} />
          )}
          {missing === undefined ? null : (
            <MissingChatNotice words={words} onNew={missing.onNew} />
          )}
          <div ref={follow.end} />
        </div>
      </section>
      <div className="dock column">
        {follow.away ? (
          <JumpArrow onJump={follow.jumpToEnd} fresh={follow.fresh} />
        ) : null}
        {props.aboveBox}
        <MessageBox {...box} />
        <p className="dock-note">{words.footnote}</p>
      </div>
      <PlaceScript place={place} />
    </>
  );
}
