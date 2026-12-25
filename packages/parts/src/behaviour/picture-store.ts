import type { Picture } from "./chat";
import { checkPicture } from "./picture-check";
import {
  type ClipboardReader,
  type PicturePaste,
  pastedPicture,
  readClipboardPicture,
} from "./picture-clipboard";
import type { ShrunkPicture } from "./picture-shrink";

export type ReadyPicture = {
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
  | { readonly kind: "removed" }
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

export const heldPicture = (state: PictureIntakeState): ReadyPicture | null => {
  switch (state.kind) {
    case "none":
    case "removed":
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
    show({ kind: "refused", reason, kept: heldPicture(state) });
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
    show({ kind: "adding", kept: heldPicture(state) });
    const check = await checkPicture(file);
    if (own !== turn) return;
    if (check.kind === "refused") return refuse(check.reason);
    const shrunk = await tools.shrink(file).then(
      (picture) => picture,
      () => null,
    );
    if (own !== turn) return;
    if (shrunk === null) return refuse("cannot-open");
    forget(heldPicture(state));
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

  const empty = (next: PictureIntakeState): void => {
    turn += 1;
    forget(heldPicture(state));
    show(next);
  };
  const remove = (): void => {
    const removing = state.kind === "adding" || heldPicture(state) !== null;
    empty(removing ? { kind: "removed" } : none);
  };

  const take = (): TakenPicture => {
    if (state.kind === "adding") return { kind: "still-adding" };
    turn += 1;
    const picture = heldPicture(state);
    forget(sending);
    sending = picture;
    show(none);
    return picture === null ? { kind: "none" } : { kind: "taken", picture };
  };

  const putBack = (): void => {
    if (sending === null) return;
    const picture = sending;
    sending = null;
    if (state.kind === "adding" || heldPicture(state) !== null) {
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
      empty(none);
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
