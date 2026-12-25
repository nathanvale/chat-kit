import type { ChatWords } from "@repo/parts";
import type { SourceWords } from "../source-words";
import { KitScreen } from "./kit-screen";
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

const KitChat: Side = ({ connection, textSize }) => {
  const given = givenWords();
  document.cookie = `${storageKey}=${textSize}; path=/; samesite=lax`;
  return (
    <KitScreen
      words={chatWords(given)}
      starters={given.starters}
      connection={connection}
      drawCard={() => undefined}
      storageKey={storageKey}
      aboveList={
        <button className="side-row" type="button">
          {given.rowAboveTheList}
        </button>
      }
      belowList={<p className="side-note">{given.noteBelowTheList}</p>}
    />
  );
};

startSide(KitChat);
