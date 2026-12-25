import { expect, test } from "bun:test";
import { textsAfter } from "../src/source-words";

test("words are read from the line after each matching opening", () => {
  const code =
    '<ul>\n  <button class="idea">\n    "Say \\"hello\\""\n  <button class="idea">\n    "Rain?"\n  <p>\n    "Other"';
  expect(textsAfter(code, /^<button class="idea"/)).toEqual([
    'Say "hello"',
    "Rain?",
  ]);
});
