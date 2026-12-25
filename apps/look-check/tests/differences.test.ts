import { expect, test } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { testFolder } from "@repo/test-support";
import { PNG } from "pngjs";
import { differencesIn } from "../src/differences";

const path = "scenes/garden/phone";

type Drawing = {
  readonly code?: string;
  readonly sizes?: unknown;
  readonly shade?: number;
  readonly width?: number;
};

const plain = {
  measured: [
    { selector: ".send", box: [1, 2, 36, 36], styles: { color: "a" } },
  ],
  glides: [],
};

function recording({
  code = '<p class="said">\n  "Ferns"\n',
  sizes = plain,
  shade = 200,
  width = 3,
}: Drawing = {}): string {
  const folder = testFolder("look-check-differences-");
  mkdirSync(join(folder, "scenes", "garden"), { recursive: true });
  const picture = new PNG({ width, height: 2 });
  picture.data.fill(255);
  picture.data[4] = shade;
  writeFileSync(join(folder, `${path}.html.txt`), code);
  writeFileSync(join(folder, `${path}.json`), JSON.stringify(sizes));
  writeFileSync(join(folder, `${path}.png`), PNG.sync.write(picture));
  return folder;
}

function compare(baseline: string, seen: string) {
  const pictures = testFolder("look-check-pictures-");
  return differencesIn(path, {
    baseline,
    seen,
    pictures,
    leftBehind: [],
    fixes: [],
  });
}

test("two equal drawings have no difference", async () => {
  expect(await compare(recording(), recording())).toEqual([]);
});

test("one colour step in one pixel is a difference with its own picture", async () => {
  const [found, ...more] = await compare(
    recording(),
    recording({ shade: 201 }),
  );
  expect(more).toEqual([]);
  expect(found).toMatchObject({ kind: "picture", path, pixels: 1 });
  if (found?.kind !== "picture") throw new Error("No picture was reported.");
  expect(await Bun.file(String(found.picture)).exists()).toBe(true);
});

test("a picture of another size is a difference", async () => {
  expect(await compare(recording(), recording({ width: 4 }))).toEqual([
    { kind: "picture", path, pixels: 2, picture: null },
  ]);
});

test("one changed attribute names its line and nothing else", async () => {
  const seen = recording({ code: '<p class="reply">\n  "Ferns"\n' });
  expect(await compare(recording(), seen)).toEqual([
    {
      kind: "page code",
      path,
      line: 1,
      source: ['<p class="said">'],
      seen: ['<p class="reply">'],
    },
  ]);
});

test("lines added or removed at the end are differences", async () => {
  const longer = recording({ code: '<p class="said">\n  "Ferns"\n  <b>\n' });
  const added = { kind: "page code", path, line: 3 };
  expect(await compare(recording(), longer)).toEqual([
    { ...added, kind: "page code", source: [], seen: ["  <b>"] },
  ]);
  expect(await compare(longer, recording())).toEqual([
    { ...added, kind: "page code", source: ["  <b>"], seen: [] },
  ]);
});

test("a moved control and a control that is gone name their selector", async () => {
  const moved = recording({
    sizes: {
      ...plain,
      measured: [{ ...plain.measured[0], box: [2, 2, 36, 36] }],
    },
  });
  expect(await compare(recording(), moved)).toEqual([
    {
      kind: "measurement",
      path,
      place: "measured .send box",
      source: [1, 2, 36, 36],
      seen: [2, 2, 36, 36],
    },
  ]);
  const gone = recording({ sizes: { ...plain, measured: [] } });
  expect(await compare(recording(), gone)).toMatchObject([
    { kind: "measurement", place: "measured", seen: [] },
  ]);
});

test("a missing file on either side is a difference, never skipped", async () => {
  for (const ending of [".html.txt", ".json", ".png"]) {
    const partial = recording();
    rmSync(join(partial, `${path}${ending}`));
    expect(await compare(recording(), partial)).toEqual([
      {
        kind: "missing",
        path,
        reason: `The compared side has no ${path}${ending}.`,
      },
    ]);
    expect(await compare(partial, recording())).toEqual([
      {
        kind: "missing",
        path,
        reason: `The source recording has no ${path}${ending}.`,
      },
    ]);
  }
});

test("two changes apart are told apart", async () => {
  const lines = ["<a>", "<b>", "<c>", "<d>", "<e>", "<f>"];
  const seen = ["<a>", "<x>", "<c>", "<d>", "<e>", "<y>", "<f>"];
  const found = await compare(
    recording({ code: lines.join("\n") }),
    recording({ code: seen.join("\n") }),
  );
  expect(found).toEqual([
    { kind: "page code", path, line: 2, source: ["<b>"], seen: ["<x>"] },
    { kind: "page code", path, line: 6, source: [], seen: ["<y>"] },
  ]);
});
