import { type FormEvent, useEffect, useRef, useState } from "react";
import type { CardAnswer } from "../../behaviour/chat";
import type { OutgoingMessage } from "../../behaviour/connection";
import { focusById } from "../../behaviour/focus";
import {
  type PictureIntake,
  usePictureIntake,
} from "../../behaviour/picture-intake";
import { focusSend } from "../../behaviour/thread-follow";
import type { ChatState } from "../../behaviour/use-chat";
import { chatTitleId } from "../../components/title-bar/title-bar";

export const messageBoxId = "message-box";

type WrittenMessage = {
  readonly text: string;
  readonly pictures: PictureIntake;
  readonly write: (text: string) => void;
  readonly send: (event: FormEvent) => void;
  readonly ask: (text: string, answer?: CardAnswer) => void;
};

type FailedAnswer = {
  readonly chat: string;
  readonly text: string;
  readonly answer: CardAnswer;
};

function outgoingPicture(
  taken: ReturnType<PictureIntake["take"]>,
): Pick<OutgoingMessage, "picture"> {
  if (taken.kind !== "taken") return {};
  const { file, preview } = taken.picture;
  const { alt, width, height } = preview;
  return { picture: { file, alt, width, height } };
}

export function useOutgoingMessage<Card>({
  active,
  busy,
  send,
}: Pick<ChatState<Card>, "active" | "busy" | "send">): WrittenMessage {
  const [text, setText] = useState("");
  const pictures = usePictureIntake();
  const failedAnswer = useRef<FailedAnswer | null>(null);
  const empty = active.messages.length === 0;

  useEffect(() => {
    failedAnswer.current = null;
  }, [active.id]);

  function takeFailedAnswer(): Pick<OutgoingMessage, "answer"> {
    const failed = failedAnswer.current;
    failedAnswer.current = null;
    return failed?.text === text && failed.chat === active.id
      ? { answer: failed.answer }
      : {};
  }

  async function sendOrPutBack(message: OutgoingMessage) {
    const sent = await send(message);
    if (sent) return;
    setText((now) => (now.length === 0 ? message.text : now));
    if (message.picture !== undefined) pictures.putBack();
    const { answer, text: asked } = message;
    if (answer !== undefined) {
      failedAnswer.current = { chat: active.id, text: asked, answer };
    }
  }

  function write(next: string) {
    failedAnswer.current = null;
    setText(next);
  }

  function sendDraft(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const taken = pictures.take();
    if (taken.kind === "still-adding") return;
    if (taken.kind === "none" && text.trim().length === 0) return;
    const message = {
      text,
      ...outgoingPicture(taken),
      ...takeFailedAnswer(),
    };
    setText("");
    focusSend(empty, () => void sendOrPutBack(message), messageBoxId);
  }

  function ask(asked: string, answer?: CardAnswer) {
    if (busy) return;
    if (takeFailedAnswer().answer !== undefined) setText("");
    const message =
      answer === undefined ? { text: asked } : { text: asked, answer };
    focusSend(empty, () => void sendOrPutBack(message), chatTitleId);
    focusById(chatTitleId);
  }

  return { text, pictures, write, send: sendDraft, ask };
}
