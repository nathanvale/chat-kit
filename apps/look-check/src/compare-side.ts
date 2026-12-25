import { join } from "node:path";
import type { SideBuild } from "./build-side";
import { type SceneChoice, choicePaths, sceneChoice } from "./choice";
import { type Difference, differencesIn } from "./differences";
import { type DrawAgainReport, drawAgain } from "./draw-again";
import type { Fault } from "./faults";
import { fixedOnPurpose } from "./fixed-on-purpose";
import { sourceFolder } from "./folders";
import { leftBehindOnPurpose } from "./left-behind";
import { recordSide } from "./record-side";
import type { Refusal } from "./record-scenes";
import { recordedSourceWords } from "./source-words";

const recordingsAtOnce = 8;

export function sideChoice(name: string | undefined): SideBuild {
  if (name === undefined || name === "kit") return { side: "kit" };
  if (name === "source") {
    return { side: "source", source: sourceFolder(process.env.SOURCE_CHAT) };
  }
  throw new Error(
    `The side is ${name}. Repair: use --side kit or --side source.`,
  );
}

async function refuseUnknownScenes(baseline: string): Promise<void> {
  const planned = new Set(choicePaths(sceneChoice({})));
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

async function differencesOf(
  paths: readonly string[],
  refusals: readonly Refusal[],
  recordings: Parameters<typeof differencesIn>[1],
): Promise<ReadonlyMap<string, readonly Difference[]>> {
  const left = paths.values();
  const found = new Map<string, readonly Difference[]>();
  await Promise.all(
    Array.from({ length: recordingsAtOnce }, async () => {
      for (const path of left) {
        const differences = await differencesIn(path, recordings);
        found.set(path, withReasons(path, refusals, differences));
      }
    }),
  );
  return found;
}

type Comparison = {
  readonly drawn: SideBuild;
  readonly choice: SceneChoice;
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
  readonly drawnAgain: readonly DrawAgainReport[];
}> {
  await refuseUnknownScenes(baseline);
  const words =
    drawn.side === "kit" ? await recordedSourceWords(baseline) : undefined;
  const fixes = drawn.side === "kit" ? fixedOnPurpose : [];
  const draw = async (folder: string, only: ReadonlySet<string>) => {
    const seen = join(folder, "seen");
    const refusals = await recordSide({
      drawn,
      choice,
      only,
      out: seen,
      words,
      fault,
      fixes,
    });
    const pictures = join(folder, "differences");
    return differencesOf([...only], refusals, {
      baseline,
      seen,
      pictures,
      leftBehind: drawn.side === "kit" ? leftBehindOnPurpose : [],
      fixes,
    });
  };
  const paths = choicePaths(choice);
  const { found, drawnAgain } = await drawAgain(
    await draw(out, new Set(paths)),
    (only, turn) => draw(join(out, `again-${String(turn)}`), only),
  );
  return {
    paths,
    differences: paths.flatMap((path) => found.get(path) ?? []),
    drawnAgain,
  };
}
