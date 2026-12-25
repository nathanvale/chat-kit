import { useEffect, useState, useSyncExternalStore } from "react";
import { browserClipboard } from "./picture-clipboard";
import { shrinkPicture } from "./picture-shrink";
import {
  type PictureActions,
  type PictureIntakeState,
  pictureStore,
} from "./picture-store";

export type PictureIntake = PictureActions & {
  readonly state: PictureIntakeState;
  readonly canPasteFromClipboard: boolean;
};

const empty: PictureIntakeState = { kind: "none" };
const emptyState = (): PictureIntakeState => empty;
const neverChanges = () => () => undefined;
const hasClipboard = (): boolean => browserClipboard() !== null;
const noClipboard = (): boolean => false;

export const usePictureIntake = (): PictureIntake => {
  const [store] = useState(() =>
    pictureStore({
      shrink: shrinkPicture,
      clipboard: browserClipboard,
      previews: URL,
    }),
  );
  const state = useSyncExternalStore(store.subscribe, store.read, emptyState);
  const canPasteFromClipboard = useSyncExternalStore(
    neverChanges,
    hasClipboard,
    noClipboard,
  );
  useEffect(() => store.release, [store]);

  return { state, canPasteFromClipboard, ...store.actions };
};
