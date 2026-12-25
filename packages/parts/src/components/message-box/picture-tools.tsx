import { type ChangeEvent, type ReactNode, useRef } from "react";
import { AddPictureIcon, PastePictureIcon } from "../../atoms/icon/icon";
import { IconButton } from "../../atoms/icon-button/icon-button";
import type { PictureIntake } from "../../behaviour/picture-intake";

type PictureToolsProps = {
  readonly pictures: PictureIntake;
  readonly children: ReactNode;
};

export function PictureTools({ pictures, children }: PictureToolsProps) {
  const chooser = useRef<HTMLInputElement>(null);

  function addChosen({ currentTarget }: ChangeEvent<HTMLInputElement>) {
    const file = currentTarget.files?.[0];
    if (file !== undefined) void pictures.add(file);
    currentTarget.value = "";
  }

  return (
    <div className="picture-tools">
      <input
        ref={chooser}
        type="file"
        accept="image/*"
        hidden
        onChange={addChosen}
      />
      <IconButton label="Add picture" onClick={() => chooser.current?.click()}>
        <AddPictureIcon />
      </IconButton>
      {pictures.canPasteFromClipboard ? (
        <IconButton
          label="Paste picture"
          onClick={() => void pictures.pasteFromClipboard()}
        >
          <PastePictureIcon />
        </IconButton>
      ) : null}
      {children}
    </div>
  );
}
