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

export type PutBackResult =
  | { readonly kind: "none" }
  | { readonly kind: "put-back" }
  | { readonly kind: "not-put-back"; readonly file: File };

export type PictureActions = {
  readonly add: (file: File) => Promise<void>;
  readonly paste: (event: PicturePaste) => void;
  readonly pasteFromClipboard: () => Promise<void>;
  readonly remove: () => void;
  readonly take: () => TakenPicture;
  readonly putBack: () => PutBackResult;
};

type PictureTools = {
  readonly shrink: (file: File) => Promise<ShrunkPicture | null>;
  readonly clipboard: () => ClipboardReader | null;
  readonly previews: Pick<typeof URL, "createObjectURL" | "revokeObjectURL">;
};

export type PictureStore = {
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
  let opening: object | null = null;
  let reading: object | null = null;

  const show = (next: PictureIntakeState): void => {
    state = next;
    for (const listener of listeners) listener();
  };
  const forget = (picture: ReadyPicture | null): void => {
    if (picture !== null) tools.previews.revokeObjectURL(picture.preview.src);
  };
  const refused = (reason: PictureRefusal): PictureIntakeState => ({
    kind: "refused",
    reason,
    kept: heldPicture(state),
  });
  const readyFrom = ({ file, width, height }: ShrunkPicture): ReadyPicture => ({
    file,
    preview: {
      src: tools.previews.createObjectURL(file),
      alt: previewWords,
      width,
      height,
    },
  });

  const settle = (settled: PictureIntakeState): void => {
    opening = null;
    show(
      reading === null
        ? settled
        : { kind: "adding", kept: heldPicture(settled) },
    );
  };

  const add = async (file: File): Promise<void> => {
    const own = {};
    opening = own;
    reading = null;
    show({ kind: "adding", kept: heldPicture(state) });
    const check = await checkPicture(file);
    if (own !== opening) return;
    if (check.kind === "refused") return settle(refused(check.reason));
    const shrunk = await tools.shrink(file).then(
      (picture) => picture,
      () => null,
    );
    if (own !== opening) return;
    if (shrunk === null) return settle(refused("cannot-open"));
    forget(heldPicture(state));
    settle({ kind: "ready", picture: readyFrom(shrunk) });
  };

  const pasteFromClipboard = async (): Promise<void> => {
    const own = {};
    reading = own;
    show({ kind: "adding", kept: heldPicture(state) });
    const clipboard = tools.clipboard();
    const file =
      clipboard === null ? null : await readClipboardPicture(clipboard);
    if (own !== reading) return;
    reading = null;
    if (file !== null) return add(file);
    if (opening === null) show(refused("nothing-to-paste"));
  };

  const empty = (next: PictureIntakeState): void => {
    opening = null;
    reading = null;
    forget(heldPicture(state));
    show(next);
  };
  const remove = (): void => {
    const removing = state.kind === "adding" || heldPicture(state) !== null;
    empty(removing ? { kind: "removed" } : none);
  };

  const take = (): TakenPicture => {
    if (state.kind === "adding") return { kind: "still-adding" };
    const picture = heldPicture(state);
    forget(sending);
    sending = picture;
    show(none);
    return picture === null ? { kind: "none" } : { kind: "taken", picture };
  };

  const putBack = (): PutBackResult => {
    if (sending === null) return { kind: "none" };
    const picture = sending;
    sending = null;
    if (state.kind === "adding" || heldPicture(state) !== null) {
      forget(picture);
      return { kind: "not-put-back", file: picture.file };
    }
    show({ kind: "failed-to-send", picture });
    return { kind: "put-back" };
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
