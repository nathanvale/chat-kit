import type { SceneName } from "./scenes";

export type FixedOnPurpose = {
  readonly name: string;
  readonly openings: readonly string[];
  readonly attribute: string;
  readonly source: string | null;
  readonly kit: string | null;
  readonly fill?: {
    readonly selector: string;
    readonly light: string;
    readonly dark: string;
  };
  readonly reason: string;
  readonly neverIn: readonly SceneName[];
};

export const fixedOnPurpose: readonly FixedOnPurpose[] = [
  {
    name: "talking thread",
    openings: [
      '    <section aria-label="Chat" class="thread" data-following="true">',
      '    <section aria-label="Chat" class="thread" data-following="false">',
    ],
    attribute: "tabindex",
    source: null,
    kit: "0",
    reason:
      "A person using only a keyboard can now reach the thread and scroll it.",
    neverIn: ["empty", "loading-thread", "loading-list"],
  },
  {
    name: "open chat row",
    openings: [
      '          <button aria-current="page" class="side-row" type="button">',
    ],
    attribute: "aria-current",
    source: "page",
    kit: "true",
    fill: {
      selector: ".side-row[aria-current]",
      light: "rgba(0, 0, 0, 0.08)",
      dark: "rgba(255, 255, 255, 0.1)",
    },
    reason:
      "The style asks for true, so the open chat now shows its own fill in the list.",
    neverIn: ["loading-list"],
  },
];

type Fixed = {
  readonly fixed: readonly string[];
  readonly problems: readonly string[];
};

function kitOpening(
  opening: string,
  { attribute, source, kit }: FixedOnPurpose,
): string | null {
  const parts = /^(\s*<[a-z0-9]+)(.*)>$/.exec(opening);
  if (parts === null) return null;
  const [, tag = "", inside = ""] = parts;
  const kept = inside.match(/[^\s=]+="(?:[^"\\]|\\.)*"/g) ?? [];
  const written = (value: string) => `${attribute}=${JSON.stringify(value)}`;
  const now = kept.find((one) => one.startsWith(`${attribute}=`)) ?? null;
  if (now !== (source === null ? null : written(source))) return null;
  const others = kept.filter((one) => one !== now);
  const attributes = kit === null ? others : [...others, written(kit)];
  return `${[tag, ...attributes.sort()].join(" ")}>`;
}

export function withFixedOnPurpose(
  path: string,
  code: readonly string[],
  list: readonly FixedOnPurpose[],
): Fixed {
  const [folder, scene] = path.split("/");
  if (folder !== "scenes") return { fixed: code, problems: [] };
  let fixed = code;
  const problems: string[] = [];
  for (const entry of list) {
    if (entry.neverIn.some((other) => other === scene)) continue;
    const [match, ...more] = fixed.flatMap((line, place) =>
      entry.openings.includes(line)
        ? [{ place, opening: kitOpening(line, entry) }]
        : [],
    );
    if (match === undefined || match.opening === null || more.length > 0) {
      problems.push(
        `The fix of ${entry.attribute} on the ${entry.name} does not match exactly one element of the source drawing. Repair: correct or remove its entry in src/fixed-on-purpose.ts.`,
      );
      continue;
    }
    fixed = fixed.with(match.place, match.opening);
  }
  return { fixed, problems };
}
