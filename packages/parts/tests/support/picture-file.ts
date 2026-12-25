const bigEndian = (value: number, bytes: number): number[] =>
  Array.from(
    { length: bytes },
    (_, index) => Math.floor(value / 256 ** (bytes - 1 - index)) % 256,
  );
const short = (value: number): number[] => bigEndian(value, 2);
const long = (value: number): number[] => bigEndian(value, 4);
const letters = (text: string): number[] =>
  Array.from(text, (letter) => letter.charCodeAt(0));

const asciiType = 2;
const shortType = 3;
const longType = 4;
const rationalType = 5;
const quarterTurn = 6;
const directoryLength = 2 + 2 * 12 + 4;
const mainDirectory = 8;
const gpsDirectory = mainDirectory + directoryLength;
const gpsValues = gpsDirectory + directoryLength;

export const madeUpLatitude: readonly number[] = [
  ...long(12),
  ...long(1),
  ...long(34),
  ...long(1),
  ...long(56),
  ...long(1),
];

export const gpsEntryStart: readonly number[] = [
  ...short(0x8825),
  ...short(longType),
  ...long(1),
];

const exif: readonly number[] = [
  ...letters("Exif\0\0MM"),
  ...short(42),
  ...long(mainDirectory),
  ...short(2),
  ...short(0x0112),
  ...short(shortType),
  ...long(1),
  ...short(quarterTurn),
  ...short(0),
  ...gpsEntryStart,
  ...long(gpsDirectory),
  ...long(0),
  ...short(2),
  ...short(1),
  ...short(asciiType),
  ...long(2),
  ...letters("S\0\0\0"),
  ...short(2),
  ...short(rationalType),
  ...long(3),
  ...long(gpsValues),
  ...long(0),
  ...madeUpLatitude,
];

export const turnedAndLocated = (jpeg: Buffer): Buffer =>
  Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from([0xff, 0xe1, ...short(exif.length + 2), ...exif]),
    jpeg.subarray(2),
  ]);
