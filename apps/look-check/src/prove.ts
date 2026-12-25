import { join } from "node:path";
import { parseArgs } from "node:util";
import { type SceneChoice, choicePaths } from "./choice";
import { compareSide, sideChoice } from "./compare-side";
import type { Difference } from "./differences";
import { type Fault, faults } from "./faults";
import { baselineFolder, emptyOutFolder } from "./folders";
import { writeReport } from "./report";
import { runCommand } from "./run-command";

const choice = {
  scenes: ["empty", "short-talk", "failed", "drawer-open"],
  devices: ["tablet-upright"],
  themes: ["light"],
  sizes: ["standard"],
} as const satisfies SceneChoice;

const drawing = "scenes/short-talk/tablet-upright-light-standard";
const drawer = "scenes/drawer-open/tablet-upright-light-standard";

const proofs: readonly {
  readonly name: string;
  readonly fault?: Fault;
  readonly expected: readonly string[];
  readonly onlySide?: "kit";
}[] = [
  { name: "no fault", expected: [] },
  {
    name: "one pixel move",
    fault: faults["one pixel move"],
    expected: [
      `${drawing}: measurement measured .send box`,
      `${drawing}: measurement measured .send styles translate`,
      `${drawing}: measurement measured .send .icon box`,
      `${drawing}: picture`,
    ],
  },
  {
    name: "one colour step",
    fault: faults["one colour step"],
    expected: [
      `${drawing}: measurement measured .box styles background-color`,
      `${drawing}: picture`,
    ],
  },
  {
    name: "one changed attribute",
    fault: faults["one changed attribute"],
    expected: [`${drawing}: page code`],
  },
  {
    name: "another ink in the open row",
    fault: faults["another ink in the open row"],
    expected: [
      `${drawer}: measurement measured .side-row[aria-current] styles color`,
      `${drawer}: measurement measured .side-row[aria-current] styles outline-color`,
      `${drawer}: picture`,
    ],
  },
  {
    name: "another fill in the open row",
    fault: faults["another fill in the open row"],
    expected: [
      `${drawer}: measurement measured .side-row[aria-current] styles background-color`,
    ],
    onlySide: "kit",
  },
  {
    name: "an underline that comes with the fix",
    fault: faults["an underline that comes with the fix"],
    expected: [`${drawer}: missing`],
    onlySide: "kit",
  },
  {
    name: "one missing scene",
    fault: faults["one missing scene"],
    expected: choicePaths({ ...choice, scenes: ["short-talk"] }).map(
      (path) => `${path}: missing`,
    ),
  },
];

function told(difference: Difference): string {
  const place = difference.kind === "measurement" ? ` ${difference.place}` : "";
  return `${difference.path}: ${difference.kind}${place}`;
}

await runCommand(async () => {
  const { values } = parseArgs({
    options: { out: { type: "string" }, side: { type: "string" } },
  });
  const drawn = sideChoice(values.side ?? "source");
  const baseline = await baselineFolder(process.env.SOURCE_RECORDING);
  const all = emptyOutFolder(values.out, baseline);
  let proven = true;
  for (const { name, fault, expected, onlySide } of proofs) {
    if (onlySide !== undefined && onlySide !== drawn.side) continue;
    const out = join(all, name.replaceAll(" ", "-"));
    const { paths, differences, drawnAgain } = await compareSide({
      drawn,
      choice,
      baseline,
      out,
      ...(fault === undefined ? {} : { fault }),
    });
    await writeReport(out, {
      side: drawn.side,
      baseline,
      choice,
      paths,
      differences,
      drawnAgain,
    });
    const found = differences.map(told);
    const right = Bun.deepEquals(found.toSorted(), expected.toSorted());
    proven &&= right;
    process.stdout.write(
      `${right ? "proven" : "NOT PROVEN"}: ${name}, ${String(found.length)} differences reported\n${found.map((line) => `  ${line}\n`).join("")}`,
    );
  }
  return proven;
});
