import type { Page } from "playwright";
import type { Theme } from "./devices";
import type { FixedOnPurpose } from "./fixed-on-purpose";
import { stillScene } from "./build-scene";
import type { SceneName } from "./scenes";

type FixedColour = FixedOnPurpose & {
  readonly fill: NonNullable<FixedOnPurpose["fill"]>;
};

function changesColour(entry: FixedOnPurpose): entry is FixedColour {
  return entry.fill !== undefined;
}

type FixedSizes = {
  readonly sizes: unknown;
  readonly problems: readonly string[];
};

function isGroup(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

function themeOf(path: string): Theme {
  return /-dark-[a-z]+$/.test(path) ? "dark" : "light";
}

function withColour(
  sizes: unknown,
  selector: string,
  colour: string,
): { readonly sizes: unknown; readonly matches: number } {
  if (!isGroup(sizes) || !Array.isArray(sizes.measured)) {
    return { sizes, matches: 0 };
  }
  let matches = 0;
  const measured = sizes.measured.map((part: unknown) => {
    if (!isGroup(part) || part.selector !== selector) return part;
    if (!isGroup(part.styles)) return part;
    matches += 1;
    return {
      ...part,
      styles: { ...part.styles, "background-color": colour },
    };
  });
  return { sizes: { ...sizes, measured }, matches };
}

export function withFixedColours(
  path: string,
  source: unknown,
  list: readonly FixedOnPurpose[],
): FixedSizes {
  const [folder, scene] = path.split("/");
  let sizes = source;
  const problems: string[] = [];
  for (const { name, fill, neverIn } of list.filter(changesColour)) {
    if (neverIn.some((other) => other === scene)) continue;
    const fixed = withColour(sizes, fill.selector, fill[themeOf(path)]);
    if (fixed.matches === 1) sizes = fixed.sizes;
    else if (fixed.matches > 1 || folder === "scenes") {
      problems.push(
        `The fill of the ${name} does not match exactly one measured part of the source drawing. Repair: correct or remove its entry in src/fixed-on-purpose.ts.`,
      );
    }
  }
  return { sizes, problems };
}

async function writeAttribute(
  page: Page,
  { name, attribute, fill }: FixedColour,
  from: string | null,
  to: string | null,
): Promise<void> {
  const problem = await page.locator(fill.selector).evaluateAll(
    ([part, ...more], change) => {
      if (part === undefined || more.length > 0) return "not one element";
      const now = part.getAttribute(change.attribute);
      if (now !== change.from) return `the value ${String(now)}`;
      if (change.to === null) part.removeAttribute(change.attribute);
      else part.setAttribute(change.attribute, change.to);
      return null;
    },
    { attribute, from, to },
  );
  if (problem === null) return;
  throw new Error(
    `The ${name} cannot take ${attribute} back from ${String(from)} to ${String(to)}: the kit holds ${problem}. Repair: correct or remove its entry in src/fixed-on-purpose.ts.`,
  );
}

export async function sourcePicture(
  page: Page,
  scene: SceneName,
  list: readonly FixedOnPurpose[],
  take: () => Promise<Buffer>,
): Promise<Buffer> {
  const fixes = list
    .filter(changesColour)
    .filter(({ neverIn }) => !neverIn.includes(scene));
  if (fixes.length === 0) return take();
  for (const fix of fixes) await writeAttribute(page, fix, fix.kit, fix.source);
  await stillScene(page);
  const attributeBack = await take();
  for (const fix of fixes) {
    const part = page.locator(fix.fill.selector);
    const fill = await part.evaluate(
      (one) => getComputedStyle(one).backgroundColor,
    );
    await writeAttribute(page, fix, fix.source, fix.kit);
    await part.evaluate((one, before) => {
      if (one instanceof HTMLElement) one.style.backgroundColor = before;
    }, fill);
  }
  await stillScene(page);
  const fillBack = await take();
  for (const { fill } of fixes) {
    await page.locator(fill.selector).evaluate((one) => {
      if (one instanceof HTMLElement) one.style.backgroundColor = "";
    });
  }
  await stillScene(page);
  if (attributeBack.equals(fillBack)) return attributeBack;
  throw new Error(
    `The fix of the ${fixes.map(({ name }) => name).join(" and the ")} changes more of the picture than its fill. Repair: take the other change out of the kit.`,
  );
}
