import { existsSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const repository = realpathSync(join(import.meta.dir, "..", "..", ".."));

function realFolder(path: string): string {
  const whole = resolve(path);
  return existsSync(whole)
    ? realpathSync(whole)
    : join(realFolder(dirname(whole)), relative(dirname(whole), whole));
}

function isInside(folder: string, path: string): boolean {
  const way = relative(folder, path);
  return way === "" || !(way === ".." || way.startsWith("../"));
}

export function sourceFolder(asked: string | undefined): string {
  const source = asked === undefined || asked === "" ? null : resolve(asked);
  if (source === null) {
    throw new Error(
      "SOURCE_CHAT is not set, so there is no source chat to draw. Repair: set SOURCE_CHAT to the source chat's app folder.",
    );
  }
  if (!existsSync(join(source, "src", "routes", "_chat.tsx"))) {
    throw new Error(
      `SOURCE_CHAT is ${source}, which holds no src/routes/_chat.tsx. Repair: set SOURCE_CHAT to the source chat's app folder.`,
    );
  }
  return realpathSync(source);
}

export function emptyOutFolder(
  asked: string | undefined,
  source: string,
): string {
  if (asked === undefined || asked === "") {
    throw new Error(
      "No output folder was given. Repair: add --out and a folder outside this repository.",
    );
  }
  const out = realFolder(asked);
  if (isInside(repository, out) || isInside(source, out)) {
    throw new Error(
      `The output folder ${out} is inside this repository or the source chat. Repair: choose a folder outside both.`,
    );
  }
  if (existsSync(out) && readdirSync(out).length > 0) {
    throw new Error(
      `The output folder ${out} already holds files, and a recording is never replaced. Repair: choose a new or empty folder.`,
    );
  }
  return out;
}
