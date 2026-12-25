import { parseArgs } from "node:util";
import { recordChecksums } from "./checksums";
import { sceneChoice } from "./choice";
import { emptyOutFolder, sourceFolder } from "./folders";
import { recordSide } from "./record-side";
import { runCommand } from "./run-command";

await runCommand(async () => {
  const { values } = parseArgs({ options: { out: { type: "string" } } });
  const source = sourceFolder(process.env.SOURCE_CHAT);
  const out = emptyOutFolder(values.out, source);
  const refusals = await recordSide({
    drawn: { side: "source", source },
    choice: sceneChoice({}),
    out,
  });
  if (refusals.length > 0) {
    throw new Error(
      `The source chat was not recorded whole: ${refusals.map(({ path, reason }) => `${path}: ${reason}`).join("\n")}`,
    );
  }
  await recordChecksums(out);
  return true;
});
