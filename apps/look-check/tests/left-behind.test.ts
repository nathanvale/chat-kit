import { expect, test } from "bun:test";
import { withoutLeftBehind } from "../src/left-behind";

const list = [
  {
    name: "garden map",
    opening: '  <dialog class="map">',
    reason: "Only the garden has one.",
    holdsMeasured: { selector: ".pin", line: / class="pin"/ },
    neverIn: ["loading-list"],
  },
] as const;

const code = [
  '<div class="reader">',
  '  <dialog class="other">',
  '    "Other"',
  '  <dialog class="map">',
  '    <p class="pin">',
  '      "Map"',
  '  <p class="sr-only">',
  "",
];

test("only the named element and what is inside it are left behind", () => {
  expect(withoutLeftBehind("scenes/empty/phone", code, list)).toEqual({
    remaining: [
      '<div class="reader">',
      '  <dialog class="other">',
      '    "Other"',
      '  <p class="sr-only">',
      "",
    ],
    problems: [],
    goneSelectors: [".pin"],
  });
});

test("an entry that matches nothing, or twice, is a problem", () => {
  const without = ['<div class="reader">', '  <dialog class="map" open="">'];
  const none = withoutLeftBehind("scenes/empty/phone", without, list);
  expect(none.remaining).toEqual(without);
  expect(none.problems).toEqual([expect.stringContaining("nowhere")]);
  const twice = withoutLeftBehind(
    "scenes/empty/phone",
    [...code, ...code],
    list,
  );
  expect(twice.remaining).toEqual([...code, ...code]);
  expect(twice.problems).toEqual([expect.stringContaining("more than once")]);
});

test("controls and the scenes an entry rules out are left whole", () => {
  for (const path of ["controls/send/phone", "scenes/loading-list/phone"]) {
    expect(withoutLeftBehind(path, code, list)).toEqual({
      remaining: code,
      problems: [],
      goneSelectors: [],
    });
  }
});

test("a measured part outside the element is still measured", () => {
  const pin = '  <p class="pin">';
  const unpinned = code.filter((line) => line.trim() !== pin.trim());
  for (const outside of [
    [pin, ...code],
    [...unpinned, pin],
  ]) {
    expect(
      withoutLeftBehind("scenes/empty/phone", outside, list).goneSelectors,
    ).toEqual([]);
  }
});
