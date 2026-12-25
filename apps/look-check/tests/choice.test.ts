import { expect, test } from "bun:test";
import { sceneChoice, choicePaths } from "../src/choice";

test("no choice means every scene and control", () => {
  expect(choicePaths(sceneChoice({}))).toHaveLength(720);
});

test("a chosen scene brings its own controls and no others", () => {
  const paths = choicePaths(
    sceneChoice({
      scene: ["writing"],
      device: ["phone"],
      theme: ["dark"],
      size: ["largest"],
    }),
  );
  expect(paths).toEqual([
    "scenes/writing/phone-dark-largest",
    "controls/send/phone-dark-rest",
    "controls/send/phone-dark-hover",
    "controls/send/phone-dark-focus",
    "controls/send/phone-dark-press",
  ]);
});

test("an unknown name is refused, so a typing slip never compares nothing", () => {
  expect(() => sceneChoice({ scene: ["writting"] })).toThrow(
    "No scene is named writting",
  );
});
