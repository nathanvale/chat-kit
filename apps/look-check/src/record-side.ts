import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { type SideBuild, buildSide } from "./build-side";
import { folderChecksum } from "./checksums";
import { type SceneChoice, choicePaths } from "./choice";
import type { Fault } from "./faults";
import type { FixedOnPurpose } from "./fixed-on-purpose";
import { type Refusal, recordScenes } from "./record-scenes";
import type { SourceWords } from "./source-words";

const sameDrawingEveryTime = [
  "--disable-gpu",
  "--disable-software-rasterizer",
  "--disable-partial-raster",
  "--num-raster-threads=1",
  "--disable-skia-runtime-opts",
  "--force-color-profile=srgb",
] as const;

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

type RecordSideOptions = {
  readonly drawn: SideBuild;
  readonly choice: SceneChoice;
  readonly out: string;
  readonly only?: ReadonlySet<string>;
  readonly words?: SourceWords | undefined;
  readonly fault?: Fault | undefined;
  readonly fixes?: readonly FixedOnPurpose[];
};

export async function recordSide({
  drawn,
  choice,
  out,
  only = new Set(choicePaths(choice)),
  words,
  fault,
  fixes = [],
}: RecordSideOptions): Promise<readonly Refusal[]> {
  const work = await realpath(
    await mkdtemp(join(tmpdir(), "chat-kit-look-check.")),
  );
  try {
    const pages = servePages(await buildSide(drawn, work));
    try {
      const { chrome, refusals } = await recordScenes({
        openBrowser: () =>
          chromium.launch({
            channel: "chrome",
            args: [...sameDrawingEveryTime],
          }),
        address: new URL("/side.html", pages.url).href,
        out,
        choice,
        only,
        words,
        fault,
        fixes,
      });
      const { side } = drawn;
      const kept =
        drawn.side === "source"
          ? {
              side,
              chrome,
              sourceChecksum: await folderChecksum(join(drawn.source, "src")),
            }
          : { side, chrome };
      await Bun.write(
        join(out, "recorded-with.json"),
        `${JSON.stringify(kept, null, 2)}\n`,
      );
      return refusals;
    } finally {
      await pages.stop(true);
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
