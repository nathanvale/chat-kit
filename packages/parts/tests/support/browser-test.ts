import { afterAll, afterEach, beforeAll, beforeEach, test } from "bun:test";
import { fileURLToPath } from "node:url";
import { type Browser, chromium, type Page, webkit } from "playwright";

const waitMilliseconds = 15_000;

export const engines = [
  ["Chrome", () => chromium.launch({ channel: "chrome" })],
  ["WebKit", () => webkit.launch()],
] as const;

export async function servedPage(options: {
  readonly entry: URL;
  readonly title: string;
  readonly styles?: string;
}): Promise<string> {
  const { entry, title, styles = "" } = options;
  const bundled = await Bun.build({
    entrypoints: [fileURLToPath(entry)],
    target: "browser",
  });
  const script = await bundled.outputs[0]?.text();
  if (script === undefined) throw new Error(`${title} did not build.`);
  const server = Bun.serve({
    port: 0,
    hostname: "localhost",
    fetch: (request) =>
      new URL(request.url).pathname === "/page.js"
        ? new Response(script, {
            headers: { "content-type": "text/javascript" },
          })
        : new Response(
            `<!doctype html><title>${title}</title><style>${styles}</style><div id="page"></div><script type="module" src="/page.js"></script>`,
            { headers: { "content-type": "text/html" } },
          ),
  });
  afterAll(() => server.stop(true));
  return server.url.href;
}

export function openForEachTest(
  launch: () => Promise<Browser>,
  url: string,
  opened: (page: Page) => Promise<void>,
): void {
  let browser: Browser;
  let page: Page;
  beforeAll(async () => {
    browser = await launch();
  }, waitMilliseconds);
  afterAll(() => browser.close());
  beforeEach(async () => {
    page = await browser.newPage();
    page.setDefaultTimeout(waitMilliseconds);
    await page.goto(url);
    await opened(page);
  }, waitMilliseconds);
  afterEach(() => page.close());
}

export const inBrowser = (name: string, run: () => Promise<void>) =>
  test(name, run, waitMilliseconds);
