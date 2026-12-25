import { type FormEvent, type KeyboardEvent, useRef } from "react";
import { SendIcon } from "../../atoms/icon/icon";
import { focusById } from "../../behaviour/focus";
import type { PictureIntake } from "../../behaviour/picture-intake";
import { heldPicture } from "../../behaviour/picture-store";
import { PicturePreview } from "../picture-preview/picture-preview";
import { PictureTools } from "./picture-tools";

export const messageBoxId = "message-box";

type MessageBoxProps = {
  readonly draft: string;
  readonly placeholder: string;
  readonly busy: boolean;
  readonly onDraft: (text: string) => void;
  readonly onSend: (event: FormEvent) => void;
  readonly pictures?: PictureIntake | undefined;
};

export function MessageBox(props: MessageBoxProps) {
  const form = useRef<HTMLFormElement>(null);
  const { pictures } = props;
  const adding = pictures?.state.kind === "adding";
  const empty =
    props.draft.trim().length === 0 &&
    (pictures === undefined || heldPicture(pictures.state) === null);

  function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    form.current?.requestSubmit();
  }

  function sendUnlessAdding(event: FormEvent) {
    if (adding) event.preventDefault();
    else props.onSend(event);
  }

  const send = (
    <button
      type="submit"
      className="send"
      aria-label="Send"
      disabled={props.busy || adding || empty}
    >
      <SendIcon />
    </button>
  );

  return (
    <form
      ref={form}
      className={pictures === undefined ? "box" : "box box-with-pictures"}
      style={{ viewTransitionName: "dock" }}
      onSubmit={sendUnlessAdding}
    >
      {pictures === undefined ? null : (
        <PicturePreview
          state={pictures.state}
          onRemove={() => {
            pictures.remove();
            focusById(messageBoxId);
          }}
        />
      )}
      <label className="sr-only" htmlFor={messageBoxId}>
        Message
      </label>
      <textarea
        id={messageBoxId}
        rows={1}
        enterKeyHint="send"
        placeholder={props.placeholder}
        value={props.draft}
        onChange={(event) => props.onDraft(event.target.value)}
        onKeyDown={submitOnEnter}
        onPaste={pictures?.paste}
      />
      {pictures === undefined ? (
        send
      ) : (
        <PictureTools pictures={pictures}>{send}</PictureTools>
      )}
    </form>
  );
}
