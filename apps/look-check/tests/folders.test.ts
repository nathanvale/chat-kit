import { expect, test } from "bun:test";
import { chmodSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { repositoryRoot, testFolder } from "@repo/test-support";
import { recordChecksums } from "../src/checksums";
import { baselineFolder, emptyOutFolder, sourceFolder } from "../src/folders";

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
  ).toThrow("is inside this repository, the source chat or its recording");
  expect(() => emptyOutFolder(join(source, "pictures"), source)).toThrow(
    "is inside this repository, the source chat or its recording",
  );
  const link = join(outside, "link");
  symlinkSync(source, link);
  expect(() => emptyOutFolder(join(link, "pictures"), source)).toThrow(
    "is inside this repository, the source chat or its recording",
  );
  expect(() => emptyOutFolder(outside, source)).toThrow("already holds files");
  expect(emptyOutFolder(join(outside, "new"), source)).toEndWith("/new");
});

test("a source recording is refused when a file in it changed", async () => {
  const folder = testFolder("look-check-baseline-");
  const file = join(folder, "a.json");
  writeFileSync(file, "abc");
  expect(await baselineFolder(undefined).catch(String)).toContain(
    "SOURCE_RECORDING is not set",
  );
  expect(await baselineFolder(folder).catch(String)).toContain(
    "do not match its SHA256SUMS",
  );
  await recordChecksums(folder);
  expect(await baselineFolder(folder)).toEndWith(folder);
  chmodSync(file, 0o644);
  writeFileSync(file, "abd");
  expect(await baselineFolder(folder).catch(String)).toContain(
    "do not match its SHA256SUMS",
  );
});
