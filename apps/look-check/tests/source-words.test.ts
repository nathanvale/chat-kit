import { expect, test } from "bun:test";
import { recordedWords } from "../src/source-words";

test("words are read from the line after each matching opening", () => {
  const code =
    '<ul>\n  <button class="idea">\n    "Say \\"hello\\""\n  <button class="idea">\n    "Rain?"\n  <p>\n    "Other"';
  expect(recordedWords(code, /^<button class="idea"/)).toEqual([
    'Say "hello"',
    "Rain?",
  ]);
});
