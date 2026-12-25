import type { Picture } from "./chat";
import { checkPicture } from "./picture-check";
import {
  type ClipboardReader,
  type PicturePaste,
  pastedPicture,
  readClipboardPicture,
} from "./picture-clipboard";
import type { ShrunkPicture } from "./picture-shrink";

type ReadyPicture = {
  readonly file: File;
  readonly preview: Required<Picture>;
};

export type PictureRefusal =
  | "too-big"
  | "wrong-type"
  | "cannot-open"
  | "nothing-to-paste";

export type PictureIntakeState =
  | { readonly kind: "none" }
  | { readonly kind: "adding"; readonly kept: ReadyPicture | null }
  | { readonly kind: "ready"; readonly picture: ReadyPicture }
  | {
      readonly kind: "refused";
      readonly reason: PictureRefusal;
      readonly kept: ReadyPicture | null;
    }
  | { readonly kind: "failed-to-send"; readonly picture: ReadyPicture };

type TakenPicture =
  | { readonly kind: "none" }
  | { readonly kind: "still-adding" }
  | { readonly kind: "taken"; readonly picture: ReadyPicture };

export type PictureActions = {
  readonly add: (file: File) => Promise<void>;
  readonly paste: (event: PicturePaste) => void;
  readonly pasteFromClipboard: () => Promise<void>;
  readonly remove: () => void;
  readonly take: () => TakenPicture;
  readonly putBack: () => void;
};

type PictureTools = {
  readonly shrink: (file: File) => Promise<ShrunkPicture | null>;
  readonly clipboard: () => ClipboardReader | null;
  readonly previews: Pick<typeof URL, "createObjectURL" | "revokeObjectURL">;
};

type PictureStore = {
  readonly read: () => PictureIntakeState;
  readonly subscribe: (listener: () => void) => () => void;
  readonly release: () => void;
  readonly actions: PictureActions;
};

const none: PictureIntakeState = { kind: "none" };
const previewWords = "Picture you added";

const pictureIn = (state: PictureIntakeState): ReadyPicture | null => {
  switch (state.kind) {
    case "none":
      return null;
    case "adding":
    case "refused":
      return state.kept;
    case "ready":
    case "failed-to-send":
      return state.picture;
    default: {
      const unhandled: never = state;
      return unhandled;
    }
  }
};

export const pictureStore = (tools: PictureTools): PictureStore => {
  const listeners = new Set<() => void>();
  let state: PictureIntakeState = none;
  let sending: ReadyPicture | null = null;
  let turn = 0;

  const show = (next: PictureIntakeState): void => {
    state = next;
    for (const listener of listeners) listener();
  };
  const forget = (picture: ReadyPicture | null): void => {
    if (picture !== null) tools.previews.revokeObjectURL(picture.preview.src);
  };
  const refuse = (reason: PictureRefusal): void =>
    show({ kind: "refused", reason, kept: pictureIn(state) });
  const readyFrom = ({ file, width, height }: ShrunkPicture): ReadyPicture => ({
    file,
    preview: {
      src: tools.previews.createObjectURL(file),
      alt: previewWords,
      width,
      height,
    },
  });

  const add = async (file: File): Promise<void> => {
    turn += 1;
    const own = turn;
    show({ kind: "adding", kept: pictureIn(state) });
    const check = await checkPicture(file);
    if (own !== turn) return;
    if (check.kind === "refused") return refuse(check.reason);
    const shrunk = await tools.shrink(file).then(
      (picture) => picture,
      () => null,
    );
    if (own !== turn) return;
    if (shrunk === null) return refuse("cannot-open");
    forget(pictureIn(state));
    show({ kind: "ready", picture: readyFrom(shrunk) });
  };

  const pasteFromClipboard = async (): Promise<void> => {
    const own = turn;
    const clipboard = tools.clipboard();
    const file =
      clipboard === null ? null : await readClipboardPicture(clipboard);
    if (own !== turn) return;
    if (file !== null) return add(file);
    if (state.kind !== "adding") refuse("nothing-to-paste");
  };

  const remove = (): void => {
    turn += 1;
    forget(pictureIn(state));
    show(none);
  };

  const take = (): TakenPicture => {
    if (state.kind === "adding") return { kind: "still-adding" };
    turn += 1;
    const picture = pictureIn(state);
    forget(sending);
    sending = picture;
    show(none);
    return picture === null ? { kind: "none" } : { kind: "taken", picture };
  };

  const putBack = (): void => {
    if (sending === null) return;
    const picture = sending;
    sending = null;
    if (state.kind === "adding" || pictureIn(state) !== null) {
      return forget(picture);
    }
    turn += 1;
    show({ kind: "failed-to-send", picture });
  };

  return {
    read: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    release: () => {
      forget(sending);
      sending = null;
      remove();
    },
    actions: {
      add,
      paste: (event) => {
        const file = pastedPicture(event);
        if (file === null) return;
        event.preventDefault();
        void add(file);
      },
      pasteFromClipboard,
      remove,
      take,
      putBack,
    },
  };
};
