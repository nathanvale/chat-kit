import { dirname, join } from "node:path";
import { mkdir } from "node:fs/promises";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { withFixedColours } from "./fixed-colour";
import { withFixedOnPurpose } from "./fixed-on-purpose";
import { withoutLeftBehind } from "./left-behind";

export type Difference = { readonly path: string } & (
  | { readonly kind: "missing" | "problem"; readonly reason: string }
  | {
      readonly kind: "page code";
      readonly line: number;
      readonly source: readonly string[];
      readonly seen: readonly string[];
    }
  | {
      readonly kind: "measurement";
      readonly place: string;
      readonly source: unknown;
      readonly seen: unknown;
    }
  | {
      readonly kind: "picture";
      readonly pixels: number;
      readonly picture: string | null;
    }
);

type Recordings = {
  readonly leftBehind: Parameters<typeof withoutLeftBehind>[2];
  readonly fixes: Parameters<typeof withFixedOnPurpose>[2];
  readonly baseline: string;
  readonly seen: string;
  readonly pictures: string;
};

const fileEndings = [".html.txt", ".json", ".png"] as const;

const sameLinesInARow = 2;

function meetAgain(
  source: readonly string[],
  seen: readonly string[],
): readonly [number, number] {
  const furthest = source.length + seen.length;
  for (let apart = 1; apart < furthest; apart += 1) {
    for (let skipped = 0; skipped <= apart; skipped += 1) {
      const [left, right] = [
        source.slice(skipped),
        seen.slice(apart - skipped),
      ];
      const same = Math.min(sameLinesInARow, left.length, right.length);
      if (same === 0) continue;
      if (Bun.deepEquals(left.slice(0, same), right.slice(0, same))) {
        return [skipped, apart - skipped];
      }
    }
  }
  return [source.length, seen.length];
}

function codeDifferences(
  path: string,
  source: readonly string[],
  seen: readonly string[],
): readonly Difference[] {
  const found: Difference[] = [];
  let [left, right] = [0, 0];
  while (left < source.length || right < seen.length) {
    if (source[left] === seen[right]) {
      left += 1;
      right += 1;
      continue;
    }
    const [less, more] = meetAgain(source.slice(left), seen.slice(right));
    found.push({
      kind: "page code",
      path,
      line: left + 1,
      source: source.slice(left, left + less),
      seen: seen.slice(right, right + more),
    });
    left += less;
    right += more;
  }
  return found;
}

function isGroup(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function withoutMeasured(sizes: unknown, gone: readonly string[]): unknown {
  if (!isGroup(sizes) || !Array.isArray(sizes.measured)) return sizes;
  return {
    ...sizes,
    measured: sizes.measured.filter(
      (one: unknown) =>
        !isGroup(one) || !gone.some((selector) => selector === one.selector),
    ),
  };
}

function named(value: Readonly<Record<string, unknown>>) {
  return new Map(
    Object.entries(value).map(([name, inner]) =>
      isGroup(inner) && typeof inner.selector === "string"
        ? [inner.selector, inner]
        : [name, inner],
    ),
  );
}

function measurementDifferences(
  path: string,
  source: unknown,
  seen: unknown,
  place = "",
): readonly Difference[] {
  if (Bun.deepEquals(source, seen, true)) return [];
  const isBox = (value: unknown) =>
    Array.isArray(value) && value.every((one) => typeof one === "number");
  if (!isGroup(source) || !isGroup(seen) || isBox(source) || isBox(seen)) {
    return [
      {
        kind: "measurement",
        path,
        place,
        source: source ?? null,
        seen: seen ?? null,
      },
    ];
  }
  const [left, right] = [named(source), named(seen)];
  return [...new Set([...left.keys(), ...right.keys()])].flatMap((name) =>
    measurementDifferences(
      path,
      left.get(name),
      right.get(name),
      `${place} ${name}`.trimStart(),
    ),
  );
}

async function pictureDifference(
  path: string,
  { baseline, seen, pictures }: Recordings,
): Promise<readonly Difference[]> {
  const file = `${path}.png`;
  const [source, now] = await Promise.all(
    [baseline, seen].map((folder) =>
      Bun.file(join(folder, file))
        .bytes()
        .then((bytes) => PNG.sync.read(Buffer.from(bytes))),
    ),
  );
  if (source === undefined || now === undefined) return [];
  const { width, height } = source;
  if (now.width !== width || now.height !== height) {
    const pixels = Math.abs(now.width * now.height - width * height);
    return [{ kind: "picture", path, pixels, picture: null }];
  }
  if (source.data.equals(now.data)) return [];
  const drawn = new PNG({ width, height });
  const pixels = pixelmatch(source.data, now.data, drawn.data, width, height, {
    threshold: 0,
    includeAA: true,
  });
  const picture = join(pictures, file);
  await mkdir(dirname(picture), { recursive: true });
  await Bun.write(picture, PNG.sync.write(drawn));
  return [{ kind: "picture", path, pixels, picture }];
}

export async function differencesIn(
  path: string,
  recordings: Recordings,
): Promise<readonly Difference[]> {
  const { baseline, seen } = recordings;
  for (const [name, folder] of [
    ["source recording", baseline],
    ["compared side", seen],
  ] as const) {
    for (const ending of fileEndings) {
      if (await Bun.file(join(folder, `${path}${ending}`)).exists()) continue;
      const reason = `The ${name} has no ${path}${ending}.`;
      return [{ kind: "missing", path, reason }];
    }
  }
  const read = (folder: string, ending: string) =>
    Bun.file(join(folder, `${path}${ending}`));
  const [sourceCode, seenCode] = await Promise.all([
    read(baseline, ".html.txt").text(),
    read(seen, ".html.txt").text(),
  ]);
  const [sourceSizes, seenSizes]: readonly unknown[] = await Promise.all([
    read(baseline, ".json").json(),
    read(seen, ".json").json(),
  ]);
  const { remaining, problems, goneSelectors } = withoutLeftBehind(
    path,
    sourceCode.split("\n"),
    recordings.leftBehind,
  );
  const fixes = withFixedOnPurpose(path, remaining, recordings.fixes);
  const fills = withFixedColours(
    path,
    withoutMeasured(sourceSizes, goneSelectors),
    recordings.fixes,
  );
  return [
    ...[...problems, ...fixes.problems, ...fills.problems].map((reason) => ({
      kind: "problem" as const,
      path,
      reason,
    })),
    ...codeDifferences(path, fixes.fixed, seenCode.split("\n")),
    ...measurementDifferences(path, fills.sizes, seenSizes),
    ...(await pictureDifference(path, recordings)),
  ];
}
