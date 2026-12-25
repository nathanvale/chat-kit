import { describe, expect, test } from "bun:test";
import { checkPicture } from "../src/behaviour/picture-check";

const mebibyte = 1_048_576;
const bytesOf = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(text, (letter) => letter.charCodeAt(0));
const jpeg = "\xff\xd8\xff\xe0";
const box = (length: string, brands: string): string =>
  `\0\0\0${length}ftyp${brands}`;

const pictures: readonly (readonly [string, string])[] = [
  ["JPEG", jpeg],
  ["PNG", "\x89PNG\r\n\x1a\n"],
  ["GIF 87a", "GIF87a"],
  ["GIF 89a", "GIF89a"],
  ["WebP", "RIFF\x10\0\0\0WEBPVP8 "],
  ["HEIC", box("\x18", "heic\0\0\0\0mif1heic")],
  ["HEIF", box("\x14", "mif1\0\0\0\0miaf")],
  ["AVIF", box("\x18", "avif\0\0\0\0mif1avif")],
  [
    "AVIF named only among the compatible brands",
    box("\x18", "miaf\0\0\0\0miafavif"),
  ],
];

const others: readonly (readonly [string, string])[] = [
  ["an empty file", ""],
  ["SVG", '<svg xmlns="http://www.w3.org/2000/svg"/>'],
  ["HTML", "<!doctype html>"],
  ["PDF", "%PDF-1.7"],
  ["a RIFF sound", "RIFF\x10\0\0\0WAVEfmt "],
  ["an MP4 film", box("\x18", "isom\0\0\0\0isommp42")],
  [
    "an MP4 film with a picture brand after its first box",
    box("\x14", "isom\0\0\0\0isomheic"),
  ],
  ["a JPEG start cut short", "\xff\xd8"],
];

describe("what counts as a picture", () => {
  test.each(pictures)("accepts %s from its first bytes", async (_, start) => {
    const misleading = new File([bytesOf(start)], "notes.txt", {
      type: "text/plain",
    });
    expect(await checkPicture(misleading)).toEqual({ kind: "accepted" });
  });

  test.each(others)("refuses %s named as a picture", async (_, start) => {
    const misleading = new File([bytesOf(start)], "garden.jpg", {
      type: "image/jpeg",
    });
    expect(await checkPicture(misleading)).toEqual({
      kind: "refused",
      reason: "wrong-type",
    });
  });
});

describe("how big a picture may be", () => {
  const ofLength = (length: number, start: string): Blob => {
    const bytes = new Uint8Array(length);
    bytes.set(bytesOf(start));
    return new Blob([bytes]);
  };

  test("accepts exactly 25 MB", async () => {
    expect(await checkPicture(ofLength(25 * mebibyte, jpeg))).toEqual({
      kind: "accepted",
    });
  });

  test("refuses one byte more", async () => {
    expect(await checkPicture(ofLength(25 * mebibyte + 1, jpeg))).toEqual({
      kind: "refused",
      reason: "too-big",
    });
  });

  test("calls a big file that is no picture the wrong type", async () => {
    expect(await checkPicture(ofLength(25 * mebibyte + 1, "%PDF"))).toEqual({
      kind: "refused",
      reason: "wrong-type",
    });
  });
});

test("a file the browser can no longer read cannot be opened", async () => {
  const gone = new File([bytesOf(jpeg)], "gone.jpg");
  gone.slice = () => {
    const part = new Blob();
    part.arrayBuffer = () => Promise.reject(new Error("The file has gone"));
    return part;
  };
  expect(await checkPicture(gone)).toEqual({
    kind: "refused",
    reason: "cannot-open",
  });
});
