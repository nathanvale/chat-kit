const maximumPictureBytes = 25 * 1024 * 1024;
const headerBytes = 256;
const jpegStart = "\xff\xd8\xff";
const pngStart = "\x89PNG\r\n\x1a\n";
const gifStarts = ["GIF87a", "GIF89a"];
const heifAndAvifBrands = new Set([
  "heic",
  "heix",
  "heim",
  "heis",
  "hevc",
  "hevx",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
  "avif",
  "avis",
]);

type PictureCheck =
  | { readonly kind: "accepted" }
  | {
      readonly kind: "refused";
      readonly reason: "wrong-type" | "too-big" | "cannot-open";
    };

const holdsHeifOrAvif = (header: string): boolean => {
  if (header.slice(4, 8) !== "ftyp") return false;
  const boxLength = [0, 1, 2, 3].reduce(
    (length, index) => length * 256 + header.charCodeAt(index),
    0,
  );
  const brands = header.slice(0, boxLength);
  if (heifAndAvifBrands.has(brands.slice(8, 12))) return true;
  for (let start = 16; start + 4 <= brands.length; start += 4) {
    if (heifAndAvifBrands.has(brands.slice(start, start + 4))) return true;
  }
  return false;
};

const startsLikePicture = (bytes: Uint8Array): boolean => {
  const header = String.fromCharCode(...bytes);
  return (
    header.startsWith(jpegStart) ||
    header.startsWith(pngStart) ||
    gifStarts.some((start) => header.startsWith(start)) ||
    (header.startsWith("RIFF") && header.slice(8, 12) === "WEBP") ||
    holdsHeifOrAvif(header)
  );
};

const readHeader = (file: Blob): Promise<Uint8Array | null> =>
  file
    .slice(0, headerBytes)
    .arrayBuffer()
    .then(
      (buffer) => new Uint8Array(buffer),
      () => null,
    );

export const checkPicture = async (file: Blob): Promise<PictureCheck> => {
  const header = await readHeader(file);
  if (header === null) return { kind: "refused", reason: "cannot-open" };
  if (!startsLikePicture(header)) {
    return { kind: "refused", reason: "wrong-type" };
  }
  if (file.size > maximumPictureBytes) {
    return { kind: "refused", reason: "too-big" };
  }
  return { kind: "accepted" };
};
