import { type FormEvent, type KeyboardEvent, useRef } from "react";
import { SendIcon } from "../../atoms/icon/icon";

type MessageBoxProps = {
  readonly draft: string;
  readonly placeholder: string;
  readonly busy: boolean;
  readonly onDraft: (text: string) => void;
  readonly onSend: (event: FormEvent) => void;
};

export function MessageBox(props: MessageBoxProps) {
  const form = useRef<HTMLFormElement>(null);
  const empty = props.draft.trim().length === 0;

  function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    form.current?.requestSubmit();
  }

  return (
    <form
      ref={form}
      className="box"
      style={{ viewTransitionName: "dock" }}
      onSubmit={props.onSend}
    >
      <label className="sr-only" htmlFor="message-box">
        Message
      </label>
      <textarea
        id="message-box"
        rows={1}
        enterKeyHint="send"
        placeholder={props.placeholder}
        value={props.draft}
        onChange={(event) => props.onDraft(event.target.value)}
        onKeyDown={submitOnEnter}
      />
      <button
        type="submit"
        className="send"
        aria-label="Send"
        disabled={props.busy || empty}
      >
        <SendIcon />
      </button>
    </form>
  );
}
