import type { ReactNode } from "react";
import {
  type CardAnswer,
  type CardChoice,
  type ChatMessage,
  type MessageContent,
  type Picture,
  readerFailure,
} from "../../behaviour/chat";
import type { useStreamTiming } from "../../behaviour/stream-timing";
import { Message } from "../../components/message/message";
import { MessagePicture } from "../../components/message/message-picture";
import { Notice } from "../../components/notice/notice";
import { type DrawCard, ThreadCard } from "./thread-card";

type AskedMessage<Card> = Extract<
  ChatMessage<Card>,
  { readonly kind: "asked" }
>;
type ReplyMessage<Card> = Extract<
  ChatMessage<Card>,
  { readonly kind: "reply" }
>;

type ThreadMessageProps<Card> = {
  readonly messages: readonly ChatMessage<Card>[];
  readonly busy: boolean;
  readonly unknownCard?: string | undefined;
  readonly reveal: ReturnType<typeof useStreamTiming<Card>>;
  readonly drawCard: DrawCard<Card>;
  readonly drawText?:
    | ((text: string, messageId: string) => ReactNode)
    | undefined;
  readonly onAnswer: (text: string, answer: CardAnswer) => void;
};

function choiceOn<Card>(
  card: string,
  within: ChatMessage<Card>,
  messages: readonly ChatMessage<Card>[],
): CardChoice {
  const later = messages
    .slice(messages.indexOf(within) + 1)
    .filter((message) => message.kind === "asked");
  const answer = later.find((asked) => asked.answer?.card === card)?.answer;
  if (answer !== undefined) return { state: "chosen", choice: answer.choice };
  return { state: later.length > 0 ? "past" : "open" };
}

function AskedEntry<Card>({
  message,
}: {
  readonly message: AskedMessage<Card>;
}) {
  const text = message.content
    .flatMap((content) => (content.kind === "words" ? [content.text] : []))
    .join("\n\n");
  const [picture, ...others] = message.content.flatMap(
    (content): readonly Picture[] =>
      content.kind === "picture" ? [content.picture] : [],
  );
  return (
    <>
      <Message
        kind="asked"
        text={text}
        picture={picture}
        sending={message.sending}
      />
      {others.map((other) => (
        <Message
          key={other.src}
          kind="asked"
          text=""
          picture={other}
          sending={message.sending}
        />
      ))}
    </>
  );
}

function ReplyContent<Card>({
  content,
  message,
  ...thread
}: ThreadMessageProps<Card> & {
  readonly content: MessageContent<Card>;
  readonly message: ReplyMessage<Card>;
}) {
  const { reveal } = thread;
  const index = reveal.fresh.get(content.id);
  if (index !== undefined && index >= reveal.shown.count) return null;
  if (content.kind === "picture") {
    return <MessagePicture picture={content.picture} />;
  }
  if (content.kind === "card") {
    return (
      <ThreadCard
        id={content.id}
        card={content.card}
        choice={choiceOn(content.id, message, thread.messages)}
        busy={thread.busy}
        arriving={reveal.arrived.has(content.id)}
        unknownCard={thread.unknownCard}
        drawCard={thread.drawCard}
        onAnswer={thread.onAnswer}
      />
    );
  }
  const cut = index === reveal.shown.count - 1 ? reveal.shown.cut : null;
  return (
    <Message
      kind="reply"
      id={message.id}
      text={content.text}
      drawText={thread.drawText}
      paced={reveal.paced.has(content.id)}
      arriving={
        cut === null
          ? undefined
          : { blocks: reveal.textOf(content, message).blocks, cut }
      }
    />
  );
}

export function ThreadMessage<Card>({
  message,
  ...thread
}: ThreadMessageProps<Card> & { readonly message: ChatMessage<Card> }) {
  const { reveal } = thread;
  if (message.kind === "asked") return <AskedEntry message={message} />;
  if (message.kind === "problem") {
    const index = reveal.fresh.get(message.id);
    if (index !== undefined && index >= reveal.shown.count) return null;
    return <Notice text={readerFailure(message.text)} />;
  }
  return message.content.map((content) => (
    <ReplyContent
      key={content.id}
      {...thread}
      message={message}
      content={content}
    />
  ));
}
