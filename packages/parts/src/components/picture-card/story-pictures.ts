import type { Picture } from "../../behaviour/chat";

type Drawing = {
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly shapes: string;
};

export function drawnPicture({
  alt,
  width,
  height,
  shapes,
}: Drawing): Required<Picture> {
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">${shapes}</svg>`;
  return {
    src: `data:image/svg+xml,${encodeURIComponent(drawing)}`,
    alt,
    width,
    height,
  };
}

const sky = '<rect width="100%" height="100%" fill="#bcd7e6"/>';
const cloud =
  '<path d="M90 130a34 34 0 0 1 8-67a50 50 0 0 1 95 10a29 29 0 0 1 4 57z" fill="#f7fafb"/>';
const rain =
  '<path d="M105 150l-10 28M145 150l-10 28M185 150l-10 28" stroke="#4c7f9d" stroke-width="7" stroke-linecap="round"/>';

export const widePicture = drawnPicture({
  alt: "A rain cloud over a garden bed",
  width: 640,
  height: 400,
  shapes: `${sky}<g transform="translate(170 20)">${cloud}${rain}</g><path d="M0 320h640v80H0z" fill="#7c5a3f"/><path d="M120 320q20-60 40 0M300 320q20-80 40 0M480 320q20-60 40 0" fill="#4f7a45"/>`,
});

export const tallPicture = drawnPicture({
  alt: "A sunflower as tall as the fence",
  width: 300,
  height: 900,
  shapes: `${sky}<path d="M150 260v640" stroke="#4f7a45" stroke-width="16"/><circle cx="150" cy="200" r="90" fill="#e8b64c"/><circle cx="150" cy="200" r="42" fill="#7c5a3f"/>`,
});

export const longPicture = drawnPicture({
  alt: "A long row of hills",
  width: 1200,
  height: 200,
  shapes: `${sky}<path d="M0 200q150-190 300-60t300-20t300-10t300 90z" fill="#6f9464"/>`,
});

export const brokenPicture: Picture = {
  src: "data:image/png,broken",
  alt: "A rain cloud over a garden bed",
  width: 640,
  height: 400,
};
