type ClipboardEntry = {
  readonly types: readonly string[];
  readonly getType: (type: string) => Promise<Blob>;
};

export type ClipboardReader = {
  readonly read: () => Promise<readonly ClipboardEntry[]>;
};

export type PicturePaste = {
  readonly clipboardData: {
    readonly files: ArrayLike<File>;
    readonly getData: (type: string) => string;
  };
  readonly preventDefault: () => void;
};

const isImageType = (type: string): boolean => type.startsWith("image/");

const firstPicture = async (
  entries: readonly ClipboardEntry[],
): Promise<File | null> => {
  for (const entry of entries) {
    const type =
      entry.types.find((name) => name === "image/png") ??
      entry.types.find(isImageType);
    if (type !== undefined) {
      return new File([await entry.getType(type)], "pasted", { type });
    }
  }
  return null;
};

export const readClipboardPicture = (
  clipboard: ClipboardReader,
): Promise<File | null> =>
  clipboard
    .read()
    .then(firstPicture)
    .then(
      (picture) => picture,
      () => null,
    );

export const pastedPicture = (paste: PicturePaste): File | null => {
  if (paste.clipboardData.getData("text/plain") !== "") return null;
  return (
    Array.from(paste.clipboardData.files).find((file) =>
      isImageType(file.type),
    ) ?? null
  );
};

export const browserClipboard = (): ClipboardReader | null =>
  typeof navigator !== "undefined" &&
  typeof navigator.clipboard?.read === "function"
    ? navigator.clipboard
    : null;
