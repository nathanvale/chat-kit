import { ChatScreen, ChatsList, type ChatWords } from "@repo/parts";
import "@repo/parts/styles.css";
import type { SourceWords } from "../source-words";
import type { Side } from "./side";
import { startSide } from "./start-side";

const storageKey = "look-check-text-size";

function givenWords(): SourceWords {
  if (window.sourceWords === undefined) {
    throw new Error(
      "The kit side was opened without the source's words. Repair: draw it through src/compare.ts, which reads them from the source recording.",
    );
  }
  return window.sourceWords;
}

function chatWords({
  beforeReason,
  afterReason,
  name,
  greeting,
  placeholder,
  working,
  footnote,
  loadingAsked,
  loadingReply,
}: SourceWords): ChatWords {
  return {
    name,
    greeting,
    placeholder,
    working,
    footnote,
    loadingAsked,
    loadingReply,
    waitingFor: (reason) => `${beforeReason}${reason}${afterReason}`,
  };
}

const KitChat: Side = ({ connection, list, open, textSize }) => {
  const given = givenWords();
  const slots = {
    aboveList: (
      <button className="side-row" type="button">
        {given.rowAboveTheList}
      </button>
    ),
    belowList: <p className="side-note">{given.noteBelowTheList}</p>,
  };
  if (list === "loading") {
    return (
      <div className="reader" data-text-size={textSize}>
        <ChatsList
          {...slots}
          name={given.name}
          chats={[]}
          activeId=""
          open
          modal={false}
          inert={false}
          loading
          onNew={() => undefined}
          onChoose={() => undefined}
        />
      </div>
    );
  }
  document.cookie = `${storageKey}=${textSize}; path=/; samesite=lax`;
  return (
    <ChatScreen
      {...slots}
      words={chatWords(given)}
      starters={given.starters}
      connection={connection}
      open={open ?? undefined}
      drawCard={() => undefined}
      storageKey={storageKey}
    />
  );
};

startSide(KitChat);
