import { join } from "node:path";
import type { SideBuild } from "./build-side";
import { type Choice, choicePaths, choiceFrom } from "./choice";
import { type Difference, differencesIn } from "./differences";
import type { Fault } from "./faults";
import { sourceFolder } from "./folders";
import { recordSide } from "./record-side";
import type { Refusal } from "./record-scenes";
import { sourceWordsFrom } from "./source-words";

const recordingsAtOnce = 8;

export function sideFrom(name: string | undefined): SideBuild {
  if (name === undefined || name === "kit") return { side: "kit" };
  if (name === "source") {
    return { side: "source", source: sourceFolder(process.env.SOURCE_CHAT) };
  }
  throw new Error(
    `The side is ${name}. Repair: use --side kit or --side source.`,
  );
}

async function refuseUnknownScenes(baseline: string): Promise<void> {
  const planned = new Set(choicePaths(choiceFrom({})));
  const recorded = new Set<string>();
  for await (const file of new Bun.Glob("{scenes,controls}/*/*.png").scan(
    baseline,
  )) {
    recorded.add(file.replace(/\.png$/, ""));
  }
  const apart = [...planned.symmetricDifference(recorded)];
  if (apart.length === 0) return;
  throw new Error(
    `The source recording and src/scenes.ts or src/controls.ts do not name the same drawings: ${apart.slice(0, 5).join(", ")} (${String(apart.length)} in all). Repair: put back what was removed, or ask for a new source recording.`,
  );
}

function withReasons(
  path: string,
  refusals: readonly Refusal[],
  found: readonly Difference[],
): readonly Difference[] {
  const reasons = refusals
    .filter((refusal) => refusal.path === path)
    .map(({ reason }) => reason);
  if (reasons.length === 0) return found;
  const reason = [...new Set(reasons)].join("; ");
  return found.some(({ kind }) => kind === "missing")
    ? [{ kind: "missing", path, reason }]
    : [{ kind: "problem", path, reason }, ...found];
}

type Comparison = {
  readonly drawn: SideBuild;
  readonly choice: Choice;
  readonly baseline: string;
  readonly out: string;
  readonly fault?: Fault;
};

export async function compareSide({
  drawn,
  choice,
  baseline,
  out,
  fault,
}: Comparison): Promise<{
  readonly paths: readonly string[];
  readonly differences: readonly Difference[];
}> {
  await refuseUnknownScenes(baseline);
  const seen = join(out, "seen");
  const refusals = await recordSide({
    drawn,
    choice,
    out: seen,
    ...(drawn.side === "kit" ? { words: await sourceWordsFrom(baseline) } : {}),
    ...(fault === undefined ? {} : { fault }),
  });
  const paths = choicePaths(choice);
  const left = paths.values();
  const found = new Map<string, readonly Difference[]>();
  await Promise.all(
    Array.from({ length: recordingsAtOnce }, async () => {
      for (const path of left) {
        found.set(
          path,
          await differencesIn(path, {
            baseline,
            seen,
            pictures: join(out, "differences"),
          }),
        );
      }
    }),
  );
  return {
    paths,
    differences: paths.flatMap((path) =>
      withReasons(path, refusals, found.get(path) ?? []),
    ),
  };
}
