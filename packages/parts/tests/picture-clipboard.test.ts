import { describe, expect, test } from "bun:test";
import {
  type ClipboardReader,
  pastedPicture,
  readClipboardPicture,
} from "../src/behaviour/picture-clipboard";

const holding = (
  ...entries: readonly Readonly<Record<string, string>>[]
): ClipboardReader => ({
  read: () =>
    Promise.resolve(
      entries.map((entry) => ({
        types: Object.keys(entry),
        getType: (type) =>
          Promise.resolve(new Blob([entry[type] ?? ""], { type })),
      })),
    ),
});

describe("reading the clipboard", () => {
  test("gives the PNG when several kinds of image are there", async () => {
    const picture = await readClipboardPicture(
      holding({
        "text/html": "<img>",
        "image/svg+xml": "<svg/>",
        "image/png": "pixels",
      }),
    );
    expect(picture?.type).toBe("image/png");
    expect(await picture?.text()).toBe("pixels");
  });

  test("gives another kind of image when there is no PNG", async () => {
    const picture = await readClipboardPicture(
      holding({ "image/webp": "web" }),
    );
    expect(await picture?.text()).toBe("web");
  });

  test("gives a picture when the plain text is empty", async () => {
    const picture = await readClipboardPicture(
      holding({ "text/plain": "", "image/png": "pixels" }),
    );
    expect(await picture?.text()).toBe("pixels");
  });

  test("gives the picture when text was copied with it", async () => {
    const picture = await readClipboardPicture(
      holding({ "text/plain": "Rain on Friday" }, { "image/png": "pixels" }),
    );
    expect(await picture?.text()).toBe("pixels");
  });

  test("gives no picture from an empty clipboard", async () => {
    expect(await readClipboardPicture(holding())).toBeNull();
  });

  test("gives no picture when reading is denied", async () => {
    expect(
      await readClipboardPicture({
        read: () => Promise.reject(new DOMException("No", "NotAllowedError")),
      }),
    ).toBeNull();
  });
});

describe("pasting into the message box", () => {
  const pasting = (text: string, ...files: File[]) => ({
    clipboardData: {
      files,
      getData: (type: string) => (type === "text/plain" ? text : ""),
    },
    preventDefault: () => undefined,
  });
  const note = new File(["seeds"], "seeds.pdf", { type: "application/pdf" });
  const rose = new File(["rose"], "rose.png", { type: "image/png" });
  const fern = new File(["fern"], "fern.png", { type: "image/png" });

  test("gives the first image file", () => {
    expect(pastedPicture(pasting("", note, rose, fern))).toBe(rose);
  });

  test("leaves a paste that holds plain text alone", () => {
    expect(pastedPicture(pasting("Rain", rose))).toBeNull();
  });

  test("leaves a paste without an image file alone", () => {
    expect(pastedPicture(pasting("", note))).toBeNull();
  });
});
