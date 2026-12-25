import { expect, test } from "bun:test";
import { withFixedColours } from "../src/fixed-colour";

const fix = {
  name: "garden bed",
  openings: [],
  attribute: "lang",
  source: "en",
  kit: "fr",
  fill: { selector: ".bed", light: "white", dark: "black" },
  reason: "It rains.",
  neverIn: ["empty"],
} as const;

const part = (selector: string, fill: string) => ({
  selector,
  box: [1, 2],
  styles: { color: "red", "background-color": fill },
});

const sizes = { measured: [part(".bed", "none"), part(".path", "none")] };

test("only the fill of the named part changes, by theme", () => {
  for (const [theme, fill] of [
    ["light", "white"],
    ["dark", "black"],
  ] as const) {
    for (const path of [
      `scenes/failed/tablet-upright-${theme}-standard`,
      `controls/bed/desktop-${theme}-hover`,
    ]) {
      expect(withFixedColours(path, sizes, [fix])).toEqual({
        sizes: { measured: [part(".bed", fill), part(".path", "none")] },
        problems: [],
      });
    }
  }
});

test("a fill that matches no part, or two, is a problem", () => {
  for (const measured of [
    [part(".path", "none")],
    [part(".bed", "none"), part(".bed", "none")],
  ]) {
    const found = withFixedColours(
      "scenes/failed/phone-light-standard",
      { measured },
      [fix],
    );
    expect(found.sizes).toEqual({ measured });
    expect(found.problems).toEqual([
      expect.stringContaining("does not match exactly one measured part"),
    ]);
  }
});

test("another control and a scene the entry rules out are left as they are", () => {
  const other = { measured: [part(".path", "none")] };
  for (const path of [
    "controls/send/phone-light-rest",
    "scenes/empty/phone-light-standard",
  ]) {
    expect(withFixedColours(path, other, [fix])).toEqual({
      sizes: other,
      problems: [],
    });
  }
});
