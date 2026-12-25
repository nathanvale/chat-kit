import { expect, test } from "bun:test";
import { shrunkSize } from "../src/behaviour/picture-size";

test.each([
  ["keeps a small picture", 640, 480, 640, 480],
  ["keeps a longest side of 2048", 2048, 100, 2048, 100],
  ["shrinks a longest side of 2049", 2049, 2049, 2048, 2048],
  ["shrinks a wide picture", 4096, 1024, 2048, 512],
  ["shrinks a tall picture", 3000, 6000, 1024, 2048],
  ["keeps a line one pixel thick", 100_000, 1, 2048, 1],
  ["keeps a column one pixel thick", 1, 100_000, 1, 2048],
])("%s", (_, width, height, shrunkWidth, shrunkHeight) => {
  expect(shrunkSize({ width, height })).toEqual({
    width: shrunkWidth,
    height: shrunkHeight,
  });
});
