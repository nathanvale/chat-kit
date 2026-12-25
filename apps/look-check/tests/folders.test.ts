import { expect, test } from "bun:test";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { repositoryRoot, testFolder } from "@repo/test-support";
import { emptyOutFolder, sourceFolder } from "../src/folders";

function sourceChat(): string {
  const source = testFolder("look-check-source-");
  mkdirSync(join(source, "src", "routes"), { recursive: true });
  writeFileSync(join(source, "src", "routes", "_chat.tsx"), "");
  return source;
}

test("a missing or wrong source chat is refused with its repair", () => {
  expect(() => sourceFolder(undefined)).toThrow("SOURCE_CHAT is not set");
  expect(() => sourceFolder("")).toThrow("SOURCE_CHAT is not set");
  expect(() => sourceFolder(testFolder("look-check-empty-"))).toThrow(
    "holds no src/routes/_chat.tsx",
  );
});

test("a recording goes only to an empty folder outside both chats", () => {
  const source = sourceFolder(sourceChat());
  const outside = testFolder("look-check-out-");
  expect(() => emptyOutFolder(undefined, source)).toThrow(
    "No output folder was given",
  );
  expect(() =>
    emptyOutFolder(join(repositoryRoot(), "pictures"), source),
  ).toThrow("is inside this repository or the source chat");
  expect(() => emptyOutFolder(join(source, "pictures"), source)).toThrow(
    "is inside this repository or the source chat",
  );
  const link = join(outside, "link");
  symlinkSync(source, link);
  expect(() => emptyOutFolder(join(link, "pictures"), source)).toThrow(
    "is inside this repository or the source chat",
  );
  expect(() => emptyOutFolder(outside, source)).toThrow("already holds files");
  expect(emptyOutFolder(join(outside, "new"), source)).toEndWith("/new");
});
