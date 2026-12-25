import { expect, test } from "bun:test";
import type { Difference } from "../src/differences";
import { drawAgain } from "../src/draw-again";

const path = "controls/send/phone-dark-press";

function picture(pixels: number): Difference {
  return { kind: "picture", path, pixels, picture: "send.png" };
}

function drawingsOf(...answers: readonly (readonly Difference[])[]) {
  const asked: string[][] = [];
  return {
    asked,
    draw: (paths: ReadonlySet<string>, turn: number) => {
      asked.push([...paths]);
      return Promise.resolve(new Map([[path, answers[turn - 1] ?? []]]));
    },
  };
}

test("a few stray pixels pass only after an exact match, and are named", async () => {
  const { asked, draw } = drawingsOf([picture(2)], []);
  const settled = await drawAgain(new Map([[path, [picture(16)]]]), draw);
  expect(settled.found.get(path)).toEqual([]);
  expect(settled.drawnAgain).toEqual([
    { path, pixels: 16, tries: 2, matched: true },
  ]);
  expect(asked).toEqual([[path], [path]]);
});

test("a small difference that stays is still a difference", async () => {
  const { asked, draw } = drawingsOf([picture(1)], [picture(1)], [picture(1)]);
  const settled = await drawAgain(new Map([[path, [picture(1)]]]), draw);
  expect(settled.found.get(path)).toEqual([picture(1)]);
  expect(settled.drawnAgain).toEqual([
    { path, pixels: 1, tries: 3, matched: false },
  ]);
  expect(asked).toHaveLength(3);
});

test("larger, missing and measured differences are never drawn again", async () => {
  const missing: Difference = { kind: "missing", path, reason: "gone" };
  const moved: Difference = {
    kind: "measurement",
    path,
    place: ".send box",
    source: 1,
    seen: 2,
  };
  const otherSize: Difference = {
    kind: "picture",
    path,
    pixels: 2,
    picture: null,
  };
  for (const differences of [
    [picture(17)],
    [missing],
    [picture(1), moved],
    [otherSize],
  ]) {
    const { asked, draw } = drawingsOf([]);
    const settled = await drawAgain(new Map([[path, differences]]), draw);
    expect(settled).toEqual({
      found: new Map([[path, differences]]),
      drawnAgain: [],
    });
    expect(asked).toEqual([]);
  }
});
