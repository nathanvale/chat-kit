import type { CSSProperties } from "react";
import type { Picture } from "../../behaviour/chat";

type PictureShape = CSSProperties & { readonly "--picture-ratio": number };

const thinnest = 1 / 12;
const flattest = 10;

function shapeOf({ width, height }: Picture): PictureShape | undefined {
  if (width === undefined || height === undefined) return undefined;
  if (!(width > 0 && height > 0)) return undefined;
  const ratio = width / height;
  const frame = Math.min(Math.max(ratio, thinnest), flattest);
  return frame === ratio
    ? { "--picture-ratio": ratio }
    : { "--picture-ratio": frame, objectFit: "cover" };
}

export function MessagePicture({ picture }: { readonly picture: Picture }) {
  return (
    <img
      className="message-picture"
      src={picture.src}
      alt={picture.alt}
      width={picture.width}
      height={picture.height}
      style={shapeOf(picture)}
    />
  );
}
