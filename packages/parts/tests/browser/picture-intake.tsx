import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { usePictureIntake } from "../../src/index";
import type { PictureIntakeState } from "../../src/index";

const pictureOf = (state: PictureIntakeState) => {
  if (state.kind === "none") return null;
  return state.kind === "adding" || state.kind === "refused"
    ? state.kept
    : state.picture;
};

const PicturePage = () => {
  const intake = usePictureIntake();
  const [sent, setSent] = useState<string | null>(null);
  const picture = pictureOf(intake.state);
  const send = () => {
    const taken = intake.take();
    if (taken.kind === "taken") setSent(taken.picture.preview.src);
  };
  return (
    <main>
      <textarea aria-label="Message" onPaste={intake.paste} />
      <input
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file !== undefined) void intake.add(file);
        }}
      />
      {intake.canPasteFromClipboard && (
        <button type="button" onClick={() => void intake.pasteFromClipboard()}>
          Paste
        </button>
      )}
      <button type="button" onClick={intake.remove}>
        Remove
      </button>
      <button type="button" onClick={send}>
        Send
      </button>
      <button type="button" onClick={intake.putBack}>
        Fail
      </button>
      <output>
        {intake.state.kind === "refused"
          ? intake.state.reason
          : intake.state.kind}
      </output>
      {picture !== null && <img id="preview" {...picture.preview} />}
      {sent !== null && <img id="sent" src={sent} alt="Sent" />}
    </main>
  );
};

const place = document.querySelector("#page");
if (place !== null) {
  const root = createRoot(place);
  root.render(
    <StrictMode>
      <PicturePage />
    </StrictMode>,
  );
  window.addEventListener("leave-page", () => root.unmount());
}
