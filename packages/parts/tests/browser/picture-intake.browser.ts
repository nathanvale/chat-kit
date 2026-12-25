import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";
import { fileURLToPath } from "node:url";
import { type Browser, chromium, type Page, webkit } from "playwright";
import {
  gpsEntryStart,
  madeUpLatitude,
  turnedAndLocated,
} from "../support/picture-file";

const waitMilliseconds = 15_000;
const mebibyte = 1_048_576;
const engines = [
  ["Chrome", () => chromium.launch({ channel: "chrome" })],
  ["WebKit", () => webkit.launch()],
] as const;

const bundled = await Bun.build({
  entrypoints: [
    fileURLToPath(new URL("./picture-intake.tsx", import.meta.url)),
  ],
  target: "browser",
});
const script = await bundled.outputs[0]?.text();
if (script === undefined) throw new Error("The picture page did not build.");
const server = Bun.serve({
  port: 0,
  hostname: "localhost",
  fetch: (request) =>
    new URL(request.url).pathname === "/page.js"
      ? new Response(script, { headers: { "content-type": "text/javascript" } })
      : new Response(
          '<!doctype html><title>Pictures</title><div id="page"></div><script type="module" src="/page.js"></script>',
          { headers: { "content-type": "text/html" } },
        ),
});
afterAll(() => server.stop(true));

type Drawing = {
  readonly width: number;
  readonly height: number;
  readonly type: "image/png" | "image/jpeg";
  readonly left: string;
  readonly right: string;
};

const drawn = async (page: Page, drawing: Drawing): Promise<Buffer> =>
  Buffer.from(
    await page.evaluate(({ width, height, type, left, right }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("No drawing context");
      context.fillStyle = left;
      context.fillRect(0, 0, width / 2, height);
      context.fillStyle = right;
      context.fillRect(width / 2, 0, width / 2, height);
      return canvas.toDataURL(type, 1).split(",")[1] ?? "";
    }, drawing),
    "base64",
  );

const looked = (page: Page, selector: string) =>
  page.locator(selector).evaluate(async (image) => {
    if (!(image instanceof HTMLImageElement)) throw new Error("Not an image");
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("No drawing context");
    context.drawImage(image, 0, 0);
    const colourAt = (x: number, y: number): string =>
      Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3))
        .map((level) => Math.round(level / 64))
        .join(" ");
    const blob = await (await fetch(image.src)).blob();
    return {
      type: blob.type,
      bytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
      width: canvas.width,
      height: canvas.height,
      first: colourAt(2, 2),
      last: colourAt(canvas.width - 3, canvas.height - 3),
    };
  });

const red = "4 0 0";
const blue = "0 0 4";
const white = "4 4 4";
const pink = "4 2 2";
const small: Drawing = {
  width: 40,
  height: 20,
  type: "image/png",
  left: "red",
  right: "blue",
};

describe.each(engines)("pictures in %s", (_, launch) => {
  let browser: Browser;
  let page: Page;

  const says = (words: string) =>
    page.locator("output", { hasText: new RegExp(`^${words}$`) }).waitFor();
  const choose = (buffer: Buffer, name = "garden.png") =>
    page
      .locator("input")
      .setInputFiles({ name, mimeType: "image/png", buffer });
  const press = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const paste = (text: string, picture: Buffer) =>
    page.getByLabel("Message").evaluate(
      (box, given) => {
        const clipboardData = new DataTransfer();
        if (given.text !== "") clipboardData.setData("text/plain", given.text);
        clipboardData.items.add(
          new File([Uint8Array.from(given.bytes)], "image.png", {
            type: "image/png",
          }),
        );
        const event = new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData,
        });
        box.dispatchEvent(event);
        return event.defaultPrevented;
      },
      { text, bytes: Array.from(picture) },
    );
  const stubClipboard = (bytes: readonly number[] | null) =>
    page.evaluate((held) => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          read: async () => {
            if (held === null) throw new DOMException("No", "NotAllowedError");
            return [
              new ClipboardItem({
                "image/png": new Blob([Uint8Array.from(held)], {
                  type: "image/png",
                }),
              }),
            ];
          },
        },
      });
    }, bytes);

  const opens = (url: string) =>
    page.evaluate(
      (address) =>
        fetch(address).then(
          () => true,
          () => false,
        ),
      url,
    );

  beforeAll(async () => {
    browser = await launch();
  }, waitMilliseconds);
  afterAll(() => browser.close());
  beforeEach(async () => {
    page = await browser.newPage();
    page.setDefaultTimeout(waitMilliseconds);
    await page.goto(server.url.href);
    await says("none");
  }, waitMilliseconds);
  afterEach(() => page.close());

  const inBrowser = (name: string, run: () => Promise<void>) =>
    test(name, run, waitMilliseconds);

  inBrowser(
    "a big picture becomes a JPEG 2048 on its longest side",
    async () => {
      await choose(await drawn(page, { ...small, width: 5000, height: 3000 }));
      await says("ready");
      const preview = await looked(page, "#preview");
      expect(preview).toMatchObject({
        type: "image/jpeg",
        width: 2048,
        height: 1229,
        first: red,
        last: blue,
      });
      expect(preview.bytes.slice(0, 3)).toEqual([0xff, 0xd8, 0xff]);
      expect(await page.locator("#preview").getAttribute("width")).toBe("2048");
      expect(await page.locator("#preview").getAttribute("height")).toBe(
        "1229",
      );
    },
  );

  inBrowser(
    "a turned photo stands upright and loses its location",
    async () => {
      const plain = await drawn(page, { ...small, type: "image/jpeg" });
      const located = turnedAndLocated(plain);
      expect(located.includes(Buffer.from(gpsEntryStart))).toBe(true);
      expect(located.includes(Buffer.from(madeUpLatitude))).toBe(true);
      await choose(located);
      await says("ready");
      const { bytes, ...preview } = await looked(page, "#preview");
      expect(preview).toEqual({
        type: "image/jpeg",
        width: 20,
        height: 40,
        first: red,
        last: blue,
      });
      expect(Buffer.from(bytes).includes(Buffer.from(gpsEntryStart))).toBe(
        false,
      );
      expect(Buffer.from(bytes).includes(Buffer.from(madeUpLatitude))).toBe(
        false,
      );
    },
  );

  inBrowser("see-through parts are laid on white", async () => {
    await choose(
      await drawn(page, {
        ...small,
        left: "transparent",
        right: "rgb(255 0 0 / 50%)",
      }),
    );
    await says("ready");
    expect(await looked(page, "#preview")).toMatchObject({
      first: white,
      last: pink,
    });
  });

  inBrowser(
    "a file that only starts like a photo cannot be opened",
    async () => {
      await choose(Buffer.from("\0\0\0\x18ftypheic\0\0\0\0mif1heic", "latin1"));
      await says("cannot-open");
    },
  );

  inBrowser("a file over 25 MB is too big", async () => {
    const start = await drawn(page, small);
    await choose(
      Buffer.concat([start, Buffer.alloc(25 * mebibyte + 1 - start.length)]),
    );
    await says("too-big");
  });

  inBrowser("an SVG is the wrong type", async () => {
    await choose(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'));
    await says("wrong-type");
  });

  inBrowser(
    "a new picture replaces the old, and removing releases it",
    async () => {
      await choose(await drawn(page, small));
      await says("ready");
      const old = (await page.locator("#preview").getAttribute("src")) ?? "";
      await choose(await drawn(page, { ...small, left: "blue" }));
      await page.locator(`#preview:not([src="${old}"])`).waitFor();
      expect(await looked(page, "#preview")).toMatchObject({ first: blue });
      const current =
        (await page.locator("#preview").getAttribute("src")) ?? "";
      const opens = (url: string) =>
        page.evaluate(
          (address) =>
            fetch(address).then(
              () => true,
              () => false,
            ),
          url,
        );
      expect(await opens(old)).toBe(false);
      expect(await opens(current)).toBe(true);
      await press("Remove");
      await says("none");
      expect(await opens(current)).toBe(false);
    },
  );

  inBrowser("pasting an image file adds it", async () => {
    expect(await paste("", await drawn(page, small))).toBe(true);
    await says("ready");
  });

  inBrowser("leaving the chat releases the picture", async () => {
    await choose(await drawn(page, small));
    await says("ready");
    const address = (await page.locator("#preview").getAttribute("src")) ?? "";
    expect(await opens(address)).toBe(true);
    await page.evaluate(() => window.dispatchEvent(new Event("leave-page")));
    expect(await opens(address)).toBe(false);
  });

  inBrowser("pasting text with an image leaves the paste alone", async () => {
    expect(await paste("Rain on Friday", await drawn(page, small))).toBe(false);
    await says("none");
  });

  inBrowser("the Paste button adds the clipboard's picture", async () => {
    await stubClipboard(Array.from(await drawn(page, small)));
    await press("Paste");
    await says("ready");
  });

  inBrowser("a denied clipboard says there is nothing to paste", async () => {
    await stubClipboard(null);
    await press("Paste");
    await says("nothing-to-paste");
  });

  inBrowser(
    "there is no Paste button without a clipboard to read",
    async () => {
      expect(await page.getByRole("button", { name: "Paste" }).count()).toBe(1);
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", { value: undefined });
      });
      await page.reload();
      await says("none");
      expect(await page.getByRole("button", { name: "Paste" }).count()).toBe(0);
    },
  );

  inBrowser("a picture that failed to send comes back and sends", async () => {
    await choose(await drawn(page, small));
    await says("ready");
    await press("Send");
    await says("none");
    expect(await looked(page, "#sent")).toMatchObject({ first: red });
    await press("Fail");
    await says("failed-to-send");
    expect(await looked(page, "#preview")).toMatchObject({ first: red });
    await press("Send");
    await says("none");
    expect(await looked(page, "#sent")).toMatchObject({ first: red });
  });
});
