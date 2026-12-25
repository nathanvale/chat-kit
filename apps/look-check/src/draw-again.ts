import type { Difference } from "./differences";

const fewPixels = 16;
const mostTries = 3;

export type DrawAgainReport = {
  readonly path: string;
  readonly pixels: number;
  readonly tries: number;
  readonly matched: boolean;
};

type Found = ReadonlyMap<string, readonly Difference[]>;

type Settled = {
  readonly found: Found;
  readonly drawnAgain: readonly DrawAgainReport[];
};

function pixelsWorthAnotherLook(
  differences: readonly Difference[],
): number | null {
  const [only, ...more] = differences;
  if (only?.kind !== "picture" || more.length > 0) return null;
  return only.picture !== null && only.pixels <= fewPixels ? only.pixels : null;
}

export async function drawAgain(
  first: Found,
  draw: (paths: ReadonlySet<string>, turn: number) => Promise<Found>,
): Promise<Settled> {
  const found = new Map(first);
  const doubtful = new Map(
    [...first].flatMap(([path, differences]) => {
      const pixels = pixelsWorthAnotherLook(differences);
      return pixels === null ? [] : [[path, pixels] as const];
    }),
  );
  const left = new Set(doubtful.keys());
  const tries = new Map<string, number>();
  for (let turn = 1; turn <= mostTries && left.size > 0; turn += 1) {
    const again = await draw(new Set(left), turn);
    for (const path of [...left]) {
      tries.set(path, turn);
      if (again.get(path)?.length !== 0) continue;
      found.set(path, []);
      left.delete(path);
    }
  }
  return {
    found,
    drawnAgain: [...doubtful].map(([path, pixels]) => ({
      path,
      pixels,
      tries: tries.get(path) ?? 0,
      matched: !left.has(path),
    })),
  };
}
