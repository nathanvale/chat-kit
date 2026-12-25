import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

const textAt = (url: URL) => Bun.file(url).text();
const guide = await textAt(
  new URL("../../../docs/build-a-chatbot.md", import.meta.url),
);

async function filesIn(folder: URL, pattern: string) {
  const names = [...new Bun.Glob(pattern).scanSync(fileURLToPath(folder))];
  return Promise.all(names.map((name) => textAt(new URL(name, folder))));
}

function guideCode() {
  const blocks: string[] = [];
  const words: string[] = [];
  Bun.markdown.render(guide, {
    code: (text) => {
      blocks.push(text);
      return "";
    },
    codespan: (text) => {
      words.push(text);
      return "";
    },
  });
  return { blocks, words };
}

test("every piece of code in the guide is in the Example", async () => {
  const source = await filesIn(
    new URL("../src/", import.meta.url),
    "*.{ts,tsx,css}",
  );
  const { blocks } = guideCode();
  expect(blocks).toHaveLength(5);
  expect(
    blocks.filter((block) => !source.some((text) => text.includes(block))),
  ).toEqual([]);
});

test("every colour and class the guide names is in the Parts", async () => {
  const styles = await filesIn(
    new URL("./", import.meta.resolve("@repo/parts/styles.css")),
    "**/*.css",
  );
  const { words } = guideCode();
  const colours = words.filter((word) => word.startsWith("--"));
  const classes = words.filter((word) => /^\.[a-z-]+$/u.test(word));
  expect(colours).toHaveLength(19);
  expect(classes).toHaveLength(9);
  const uses = colours.map((name) => `var(${name})`);
  const rules = classes.map((name) => `${name} {`);
  expect(
    [...uses, ...rules].filter(
      (look) => !styles.some((text) => text.includes(look)),
    ),
  ).toEqual([]);
});
