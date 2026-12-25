import { type PictureSize, shrunkSize } from "./picture-size";

const jpegQuality = 0.9;

export type ShrunkPicture = PictureSize & { readonly file: File };

const jpegOf = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", jpegQuality);
  });

const redraw = async (bitmap: ImageBitmap): Promise<ShrunkPicture | null> => {
  const size = shrunkSize(bitmap);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (context === null) return null;
  context.fillStyle = "white";
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  const jpeg = await jpegOf(canvas);
  canvas.width = 0;
  canvas.height = 0;
  if (jpeg === null) return null;
  return {
    ...size,
    file: new File([jpeg], "picture.jpg", { type: "image/jpeg" }),
  };
};

export const shrinkPicture = async (
  file: File,
): Promise<ShrunkPicture | null> => {
  const bitmap = await createImageBitmap(file).then(
    (opened) => opened,
    () => null,
  );
  if (bitmap === null) return null;
  try {
    return await redraw(bitmap);
  } finally {
    bitmap.close();
  }
};
