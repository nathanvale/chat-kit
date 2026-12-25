import { useEffect, useState, useSyncExternalStore } from "react";
import { browserClipboard } from "./picture-clipboard";
import { shrinkPicture } from "./picture-shrink";
import {
  type PictureActions,
  type PictureIntakeState,
  type PictureStore,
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

export const browserPictures = (): PictureStore =>
  pictureStore({
    shrink: shrinkPicture,
    clipboard: browserClipboard,
    previews: URL,
  });

export const useClipboard = (): boolean =>
  useSyncExternalStore(neverChanges, hasClipboard, noClipboard);

export const usePictureIntake = (): PictureIntake => {
  const [store] = useState(browserPictures);
  const state = useSyncExternalStore(store.subscribe, store.read, emptyState);
  const canPasteFromClipboard = useClipboard();
  useEffect(() => store.release, [store]);

  return { state, canPasteFromClipboard, ...store.actions };
};
