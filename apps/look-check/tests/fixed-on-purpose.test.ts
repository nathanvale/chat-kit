import { expect, test } from "bun:test";
import { withFixedOnPurpose } from "../src/fixed-on-purpose";

const fix = {
  name: "garden bed",
  openings: ['  <section aria-label="Bed" class="bed" lang="en">'],
  attribute: "hidden",
  source: null,
  kit: "",
  reason: "It rains.",
  neverIn: ["empty"],
} as const;

const code = ["<div>", ...fix.openings, '  <section class="bed">', ""];

test("one attribute of one element is changed and nothing else", () => {
  expect(withFixedOnPurpose("scenes/failed/phone", code, [fix])).toEqual({
    fixed: [
      "<div>",
      '  <section aria-label="Bed" class="bed" hidden="" lang="en">',
      '  <section class="bed">',
      "",
    ],
    problems: [],
  });
});

test("a value can be replaced or taken away", () => {
  const replaced = { ...fix, attribute: "lang", source: "en", kit: "fr" };
  expect(
    withFixedOnPurpose("scenes/failed/phone", code, [replaced]).fixed[1],
  ).toBe('  <section aria-label="Bed" class="bed" lang="fr">');
  const taken = { ...replaced, kit: null };
  expect(
    withFixedOnPurpose("scenes/failed/phone", code, [taken]).fixed[1],
  ).toBe('  <section aria-label="Bed" class="bed">');
});

test("an entry that matches nothing, twice or another value is a problem", () => {
  for (const [lines, entry] of [
    [["<div>"], fix],
    [[...code, ...code], fix],
    [code, { ...fix, attribute: "lang", source: "fr" }],
    [code, { ...fix, attribute: "lang", source: null }],
  ] as const) {
    const { fixed, problems } = withFixedOnPurpose(
      "scenes/failed/phone",
      lines,
      [entry],
    );
    expect(fixed).toEqual(lines);
    expect(problems).toEqual([
      expect.stringContaining("does not match exactly one element"),
    ]);
  }
});

test("controls and the scenes an entry rules out are left as they are", () => {
  for (const path of ["controls/send/phone", "scenes/empty/phone"]) {
    expect(withFixedOnPurpose(path, code, [fix])).toEqual({
      fixed: code,
      problems: [],
    });
  }
});
