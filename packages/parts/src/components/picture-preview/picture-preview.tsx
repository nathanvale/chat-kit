import { NoticeIcon, RemoveIcon } from "../../atoms/icon/icon";
import { IconButton } from "../../atoms/icon-button/icon-button";
import { Spinner } from "../../atoms/spinner/spinner";
import {
  heldPicture,
  type PictureIntakeState,
  type PictureRefusal,
} from "../../behaviour/picture-store";

const refusals: Readonly<Record<PictureRefusal, string>> = {
  "too-big": "That picture is too big. Try a smaller one.",
  "wrong-type": "I can only use pictures.",
  "cannot-open": "I can't open that picture. Try a JPEG or PNG.",
  "nothing-to-paste": "There's no picture to paste.",
};

function sayingOf(state: PictureIntakeState): string {
  switch (state.kind) {
    case "none":
      return "";
    case "removed":
      return "Picture removed";
    case "adding":
      return "Adding your picture. Send will wait.";
    case "ready":
      return "Picture added";
    case "failed-to-send":
      return "That picture didn't send. Press Send to try again.";
    case "refused":
      return state.kept === null
        ? refusals[state.reason]
        : `${refusals[state.reason]} Your earlier picture is still here.`;
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
}

type PicturePreviewProps = {
  readonly state: PictureIntakeState;
  readonly onRemove: () => void;
};

function ShownState({ state, onRemove }: PicturePreviewProps) {
  const adding = state.kind === "adding";
  const picture = adding ? null : heldPicture(state);
  const wrong = state.kind === "refused" || state.kind === "failed-to-send";
  return (
    <div className="picture-preview">
      {adding ? (
        <span className="picture-frame">
          <Spinner size="large" />
        </span>
      ) : null}
      {picture === null ? null : (
        <img className="picture-frame" {...picture.preview} />
      )}
      <div className="picture-saying">
        <p>
          {wrong ? <NoticeIcon /> : null}
          <span>{sayingOf(state)}</span>
        </p>
        <IconButton
          label={
            adding || picture !== null ? "Remove picture" : "Close this note"
          }
          onClick={onRemove}
        >
          <RemoveIcon />
        </IconButton>
      </div>
    </div>
  );
}

export function PicturePreview({ state, onRemove }: PicturePreviewProps) {
  return (
    <>
      {state.kind === "none" || state.kind === "removed" ? null : (
        <ShownState state={state} onRemove={onRemove} />
      )}
      <p className="sr-only" role="status">
        {sayingOf(state)}
      </p>
    </>
  );
}
