import { afterAll, beforeAll } from "bun:test";
import { fileURLToPath } from "node:url";
import axe from "axe-core";
import { type Browser, chromium, type Locator, type Page } from "playwright";

const longestWait = 15_000;
const built = fileURLToPath(new URL("../../dist/", import.meta.url));

export const builtFiles: readonly string[] = [
  ...new Bun.Glob("**/*").scanSync(built),
];

function serveBuilt() {
  return Bun.serve({
    port: 0,
    hostname: "localhost",
    fetch: (request) => {
      const { pathname } = new URL(request.url);
      const name = pathname === "/" ? "index.html" : pathname.slice(1);
      return builtFiles.includes(name)
        ? new Response(Bun.file(built + name))
        : new Response("Not found", { status: 404 });
    },
  });
}

type OpenExample = {
  readonly page: Page;
  readonly asked: readonly string[];
  readonly errors: readonly string[];
};

export function builtExample(): {
  readonly open: (theme: "light" | "dark") => Promise<OpenExample>;
} {
  let browser: Browser;
  let server: ReturnType<typeof serveBuilt>;
  beforeAll(async () => {
    if (!builtFiles.includes("index.html")) {
      throw new Error(
        "apps/example/dist is missing. Repair: bun run build in apps/example.",
      );
    }
    server = serveBuilt();
    browser = await chromium.launch({ channel: "chrome" });
  }, longestWait);
  afterAll(async () => {
    await browser.close();
    await server.stop(true);
  });
  return {
    open: async (theme) => {
      const page = await browser.newPage({
        colorScheme: theme,
        reducedMotion: "reduce",
        viewport: { width: 390, height: 844 },
      });
      page.setDefaultTimeout(longestWait);
      const asked: string[] = [];
      const errors: string[] = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.protocol === "data:" || url.protocol === "blob:") return;
        const own = url.origin === server.url.origin;
        asked.push(own ? url.pathname.slice(1) || "index.html" : url.href);
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(server.url.href);
      return { page, asked, errors };
    },
  };
}

export async function replyShown(page: Page): Promise<void> {
  await page
    .locator(
      ".messages[aria-busy='false']:not(:has([data-revealing])):has(.working[data-quiet='true'])",
    )
    .waitFor();
}

export async function drawnPicture(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<Buffer> {
  const url = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("This browser cannot draw.");
    context.fillStyle = "seagreen";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "gold";
    context.fillRect(width / 4, height / 4, width / 2, height / 2);
    return canvas.toDataURL("image/png");
  }, size);
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

export function pictureSize(picture: Locator): Promise<readonly number[]> {
  return picture.evaluate(async (image) => {
    if (!(image instanceof HTMLImageElement)) return [];
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
}

export async function accessProblems(page: Page): Promise<readonly string[]> {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          (motion) => motion.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map(({ finished }) => finished),
    ),
  );
  await page.evaluate(axe.source);
  return page.evaluate(async () => {
    const found = await window.axe.run();
    return found.violations.flatMap(({ id, nodes }) =>
      nodes.map(({ html, failureSummary }) =>
        [id, html, failureSummary].join("\n"),
      ),
    );
  });
}

declare global {
  interface Window {
    readonly axe: typeof axe;
  }
}
