import { parseArgs } from "node:util";
import { sceneChoice } from "./choice";
import { compareSide, sideChoice } from "./compare-side";
import { baselineFolder, emptyOutFolder } from "./folders";
import { writeReport } from "./report";
import { runCommand } from "./run-command";

const several = { type: "string", multiple: true } as const;

await runCommand(async () => {
  const { values } = parseArgs({
    options: {
      side: { type: "string" },
      out: { type: "string" },
      scene: several,
      device: several,
      theme: several,
      size: several,
    },
  });
  const drawn = sideChoice(values.side);
  const choice = sceneChoice(values);
  const baseline = await baselineFolder(process.env.SOURCE_RECORDING);
  const out = emptyOutFolder(values.out, baseline);
  const { paths, differences, drawnAgain } = await compareSide({
    drawn,
    choice,
    baseline,
    out,
  });
  const file = await writeReport(out, {
    side: drawn.side,
    baseline,
    choice,
    paths,
    differences,
    drawnAgain,
  });
  const wrong = new Set(differences.map(({ path }) => path)).size;
  process.stdout.write(
    `${String(wrong)} of ${String(paths.length)} drawings differ, ${String(drawnAgain.length)} drawn again. Report: ${file}\n`,
  );
  return differences.length === 0;
});
