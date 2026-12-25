import type { SceneName } from "./scenes";

type LeftBehind = {
  readonly name: string;
  readonly opening: string;
  readonly reason: string;
  readonly holdsMeasured: { readonly selector: string; readonly line: RegExp };
  readonly neverIn: readonly SceneName[];
};

export const leftBehindOnPurpose: readonly LeftBehind[] = [
  {
    name: "reader card dialog",
    opening:
      '  <dialog aria-labelledby="reader-card-title" class="reader-card">',
    reason:
      "It belongs to the source's own subject, not to a chat. It is closed in every Scene, so its pixels must still match.",
    holdsMeasured: { selector: ".idea", line: / class="idea"/ },
    neverIn: ["loading-list"],
  },
];

type Remaining = {
  readonly remaining: readonly string[];
  readonly problems: readonly string[];
  readonly goneSelectors: readonly string[];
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
  if (folder !== "scenes")
    return { remaining: code, problems: [], goneSelectors: [] };
  let left = code;
  const problems: string[] = [];
  const goneSelectors: string[] = [];
  for (const { name, opening, neverIn, holdsMeasured } of list) {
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
    const { selector, line } = holdsMeasured;
    const measured = left.findIndex((one) => line.test(one));
    if (measured > start && measured < after) goneSelectors.push(selector);
    left = [...left.slice(0, start), ...left.slice(after)];
  }
  return { remaining: left, problems, goneSelectors };
}
