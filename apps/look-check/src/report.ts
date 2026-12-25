import { join } from "node:path";
import type { Choice } from "./choice";
import type { Difference } from "./differences";
import type { DrawAgainReport } from "./draw-again";
import { leftBehindOnPurpose } from "./left-behind";

type Report = {
  readonly side: string;
  readonly baseline: string;
  readonly choice: Choice;
  readonly paths: readonly string[];
  readonly differences: readonly Difference[];
  readonly drawnAgain: readonly DrawAgainReport[];
};

const mostLines = 60;
const mostLetters = 160;

function short(value: unknown): string {
  const text = (JSON.stringify(value) ?? "nothing").replaceAll("`", "'");
  return text.length > mostLetters ? `${text.slice(0, mostLetters)}...` : text;
}

function told(difference: Difference): string {
  switch (difference.kind) {
    case "problem":
    case "missing":
      return short(difference.reason);
    case "page code":
      return `line ${String(difference.line)}: source \`${short(difference.source)}\`, seen \`${short(difference.seen)}\``;
    case "measurement":
      return `${difference.place}: source \`${short(difference.source)}\`, seen \`${short(difference.seen)}\``;
    case "picture":
      return `${String(difference.pixels)} pixels, ${difference.picture ?? "the two sizes differ"}`;
    default: {
      const unhandled: never = difference;
      return unhandled;
    }
  }
}

function markdown({ side, paths, differences, drawnAgain }: Report): string {
  const wrong = new Set(differences.map(({ path }) => path));
  const kinds = Map.groupBy(differences, ({ kind }) => kind);
  const lines = [
    `# Look check of the ${side} side`,
    "",
    differences.length === 0
      ? `All ${String(paths.length)} drawings match the source recording.`
      : `${String(wrong.size)} of ${String(paths.length)} drawings differ from the source recording.`,
    "",
    ...[...kinds].map(([kind, all]) => `- ${kind}: ${String(all.length)}`),
    "",
    "Left behind on purpose, when the kit side is compared:",
    "",
    ...leftBehindOnPurpose.map(({ name, reason }) => `- ${name}: ${reason}`),
    "",
    ...drawnAgain.map(
      ({ path, pixels, tries, matched }) =>
        `- ${path}, drawn again: ${String(pixels)} pixels differed at first, and it ${matched ? "matched exactly" : "never matched"} in ${String(tries)} more tries`,
    ),
    ...differences
      .slice(0, mostLines)
      .map(
        (difference) =>
          `- ${difference.path}, ${difference.kind}: ${told(difference)}`,
      ),
  ];
  if (differences.length > mostLines) {
    lines.push(
      `- ${String(differences.length - mostLines)} more are in report.json.`,
    );
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

export async function writeReport(
  out: string,
  report: Report,
): Promise<string> {
  await Bun.write(
    join(out, "report.json"),
    `${JSON.stringify({ ...report, leftBehindOnPurpose }, null, 1)}\n`,
  );
  const file = join(out, "report.md");
  await Bun.write(file, markdown(report));
  return file;
}
