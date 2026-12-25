import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright";
import { type SideName, buildSide } from "./build-side";
import { folderChecksum, recordChecksums } from "./checksums";
import { emptyOutFolder, sourceFolder } from "./folders";
import { recordScenes } from "./record-scenes";

const sameDrawingEveryTime = [
  "--disable-gpu",
  "--disable-software-rasterizer",
  "--disable-partial-raster",
  "--num-raster-threads=1",
  "--disable-skia-runtime-opts",
  "--force-color-profile=srgb",
] as const;

function sideNamed(name: string | undefined): SideName {
  if (name === "source" || name === "kit") return name;
  throw new Error(
    `The side is ${String(name)}. Repair: add --side source or --side kit.`,
  );
}

function servePages(folder: string) {
  return Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: async (request) => {
      const file = Bun.file(join(folder, new URL(request.url).pathname));
      return (await file.exists())
        ? new Response(file)
        : new Response(null, { status: 404 });
    },
  });
}

async function record(): Promise<void> {
  const { values } = parseArgs({
    options: { side: { type: "string" }, out: { type: "string" } },
  });
  const side = sideNamed(values.side);
  const source = sourceFolder(process.env.SOURCE_CHAT);
  const out = emptyOutFolder(values.out, source);
  const work = await realpath(
    await mkdtemp(join(tmpdir(), "chat-kit-look-check.")),
  );
  try {
    const pages = servePages(await buildSide(side, source, work));
    try {
      const chrome = await recordScenes({
        openBrowser: () =>
          chromium.launch({
            channel: "chrome",
            args: [...sameDrawingEveryTime],
          }),
        address: new URL("/side.html", pages.url).href,
        out,
      });
      await Bun.write(
        join(out, "recorded-with.json"),
        `${JSON.stringify({ side, chrome, sourceChecksum: await folderChecksum(join(source, "src")) }, null, 2)}\n`,
      );
    } finally {
      await pages.stop(true);
    }
    await recordChecksums(out);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

try {
  await record();
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
}
