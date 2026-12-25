import { chmod, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const checksumsFile = "SHA256SUMS";
const readOnly = 0o444;

async function filesIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, {
    recursive: true,
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .filter((path) => path !== checksumsFile)
    .sort();
}

async function checksumLines(
  folder: string,
  files: readonly string[],
): Promise<string> {
  const lines: string[] = [];
  for (const file of files) {
    const bytes = await Bun.file(join(folder, file)).bytes();
    const sum = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
    lines.push(`${sum}  ${file}\n`);
  }
  return lines.join("");
}

export async function folderChecksum(folder: string): Promise<string> {
  const lines = await checksumLines(folder, await filesIn(folder));
  return new Bun.CryptoHasher("sha256").update(lines).digest("hex");
}

export async function recordChecksums(folder: string): Promise<void> {
  const files = await filesIn(folder);
  await Bun.write(
    join(folder, checksumsFile),
    await checksumLines(folder, files),
  );
  for (const file of [...files, checksumsFile]) {
    await chmod(join(folder, file), readOnly);
  }
}

export async function matchesChecksums(folder: string): Promise<boolean> {
  const kept = Bun.file(join(folder, checksumsFile));
  if (!(await kept.exists())) return false;
  return (
    (await kept.text()) === (await checksumLines(folder, await filesIn(folder)))
  );
}
