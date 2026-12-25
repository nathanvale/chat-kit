import { expect, test } from "bun:test";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { testFolder } from "@repo/test-support";
import { recordChecksums } from "../src/checksums";

const checksumOfAbc =
  "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

test("a sealed folder lists every file's checksum and refuses writing", async () => {
  const folder = testFolder("look-check-seal-");
  mkdirSync(join(folder, "scenes"));
  writeFileSync(join(folder, "scenes", "b.png"), "abc");
  writeFileSync(join(folder, "a.json"), "abc");
  await recordChecksums(folder);
  expect(readFileSync(join(folder, "SHA256SUMS"), "utf8")).toBe(
    `${checksumOfAbc}  a.json\n${checksumOfAbc}  scenes/b.png\n`,
  );
  const modes = ["a.json", "scenes/b.png", "SHA256SUMS"].map(
    (file) => statSync(join(folder, file)).mode & 0o777,
  );
  expect(modes).toEqual([0o444, 0o444, 0o444]);
});
