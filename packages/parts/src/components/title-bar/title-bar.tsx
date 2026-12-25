import type { Ref } from "react";
import { SideIcon } from "../../atoms/icon/icon";
import { IconButton } from "../../atoms/icon-button/icon-button";
import type { TextSize } from "../../behaviour/text-size";
import { TextSizeControl } from "../text-size-control/text-size-control";

export const chatDrawerId = "chat-drawer";
export const chatTitleId = "chat-title";

type TitleBarProps = {
  readonly title: string;
  readonly sideOpen: boolean;
  readonly chatsRef?: Ref<HTMLButtonElement> | undefined;
  readonly textSize: TextSize;
  readonly onChats: () => void;
  readonly onTextSize: (size: TextSize) => void;
};

export function TitleBar(props: TitleBarProps) {
  return (
    <header className="top">
      <IconButton
        ref={props.chatsRef}
        className="only-narrow"
        label="Chats"
        aria-expanded={props.sideOpen}
        aria-controls={chatDrawerId}
        onClick={props.onChats}
      >
        <SideIcon />
      </IconButton>
      <h1 className="top-title" id={chatTitleId} tabIndex={-1}>
        {props.title}
      </h1>
      <TextSizeControl
        textSize={props.textSize}
        onTextSize={props.onTextSize}
      />
    </header>
  );
}
