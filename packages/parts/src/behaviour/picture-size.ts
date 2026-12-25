export type PictureSize = { readonly width: number; readonly height: number };

const longestSide = 2048;

export const shrunkSize = ({ width, height }: PictureSize): PictureSize => {
  const scale = Math.min(1, longestSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};
