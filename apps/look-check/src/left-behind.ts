import type { SceneName } from "./scenes";

type LeftBehind = {
  readonly name: string;
  readonly opening: string;
  readonly reason: string;
  readonly neverIn: readonly SceneName[];
};

export const leftBehindOnPurpose: readonly LeftBehind[] = [
  {
    name: "reader card dialog",
    opening:
      '  <dialog aria-labelledby="reader-card-title" class="reader-card">',
    reason:
      "It belongs to the source's own subject, not to a chat. It is closed in every Scene, so its pixels must still match.",
    neverIn: ["loading-list"],
  },
];

type Remaining = {
  readonly remaining: readonly string[];
  readonly problems: readonly string[];
};

function depthOf(line: string): number {
  return line.length - line.trimStart().length;
}

export function withoutLeftBehind(
  path: string,
  code: readonly string[],
  list: readonly LeftBehind[],
): Remaining {
  const [folder, scene] = path.split("/");
  if (folder !== "scenes") return { remaining: code, problems: [] };
  let left = code;
  const problems: string[] = [];
  for (const { name, opening, neverIn } of list) {
    if (neverIn.some((other) => other === scene)) continue;
    const start = left.indexOf(opening);
    if (start === -1 || left.includes(opening, start + 1)) {
      problems.push(
        `The source drawing holds the ${name} ${start === -1 ? "nowhere" : "more than once"}, so it cannot be left behind. Repair: correct or remove its entry in src/left-behind.ts.`,
      );
      continue;
    }
    const after = left.findIndex(
      (line, place) => place > start && depthOf(line) <= depthOf(opening),
    );
    left = [...left.slice(0, start), ...left.slice(after)];
  }
  return { remaining: left, problems };
}
