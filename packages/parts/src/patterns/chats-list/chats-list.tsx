import type { ReactNode, Ref } from "react";
import { NewChatIcon } from "../../atoms/icon/icon";
import { IconButton } from "../../atoms/icon-button/icon-button";
import { SkeletonLines } from "../../atoms/skeleton-line/skeleton-line";
import type { Chat } from "../../behaviour/chat";
import { ChatRow } from "../../components/chat-row/chat-row";
import { chatDrawerId } from "../../components/title-bar/title-bar";

type ChatsListProps<Card> = {
  readonly name: string;
  readonly chats: readonly Chat<Card>[];
  readonly activeId: string;
  readonly open: boolean;
  readonly modal: boolean;
  readonly inert: boolean;
  readonly loading: boolean;
  readonly newChatRef?: Ref<HTMLButtonElement> | undefined;
  readonly onNew: () => void;
  readonly onChoose: (chat: Chat<Card>) => void;
  readonly aboveList?: ReactNode;
  readonly belowList?: ReactNode;
};

const skeletonRows = ["first", "second", "third", "fourth"];

function LoadingRows() {
  return (
    <SkeletonLines tag="ul" className="side-list">
      {skeletonRows.map((row) => (
        <li key={row}>
          <button type="button" className="side-row">
            A saved chat
          </button>
        </li>
      ))}
    </SkeletonLines>
  );
}

export function ChatsList<Card>(props: ChatsListProps<Card>) {
  return (
    <div
      id={chatDrawerId}
      className="side"
      data-open={props.open}
      inert={props.inert}
      role={props.modal ? "dialog" : undefined}
      aria-modal={props.modal ? true : undefined}
      aria-label={props.modal ? "Chats" : undefined}
    >
      <nav aria-label="Chats" className="side-nav">
        <div className="side-top">
          <span className="side-name">{props.name}</span>
          <IconButton
            ref={props.newChatRef}
            label="New chat"
            onClick={props.onNew}
          >
            <NewChatIcon />
          </IconButton>
        </div>
        {props.aboveList}
        <h2 className="side-label" id="chats-label">
          Chats
        </h2>
        <ul className="side-list" aria-labelledby="chats-label">
          {props.chats.map((chat) => (
            <li key={chat.id}>
              <ChatRow
                title={chat.title}
                current={chat.id === props.activeId}
                onChoose={() => props.onChoose(chat)}
              />
            </li>
          ))}
        </ul>
        {props.loading ? <LoadingRows /> : null}
        {props.belowList}
      </nav>
    </div>
  );
}
