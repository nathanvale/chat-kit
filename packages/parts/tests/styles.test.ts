import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../src", import.meta.url));

test("the style list loads every part's styles exactly once", async () => {
  const list = await Bun.file(`${source}/styles.css`).text();
  const listed = Array.from(
    list.matchAll(/^@import "\.\/(?<path>[^"]+)";$/gm),
    (line) => line.groups?.["path"] ?? "",
  );
  const written = Array.from(new Bun.Glob("*/**/*.css").scanSync(source));

  expect(written).toContain("foundations/reset.css");
  expect(listed.toSorted()).toEqual(written.toSorted());
});
