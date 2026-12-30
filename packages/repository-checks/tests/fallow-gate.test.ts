import { afterEach, expect, spyOn, test } from "bun:test";
import {
  mkdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { gitEnvironment, repositoryRoot } from "@repo/test-support";
import { git, gitFixture } from "./support/git-fixture.ts";

const rerun =
  "rerun: bun run --cwd packages/repository-checks test fallow-gate.test.ts";
const installed = join(repositoryRoot(), "node_modules");
const gateScript = join(repositoryRoot(), "scripts/check-fallow-gate.ts");
const baseline = "recorded-hits/fallow-dead-code.json";

const madeFile = "packages/shop/src/made/words.ts";
const movedFile = "packages/shop/src/moved/words.ts";

const created: string[] = [];
afterEach(() => {
  for (const root of created.splice(0))
    rmSync(root, { recursive: true, force: true });
});

function write(root: string, path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function fallowSettings(ignored: string): string {
  const settings = {
    ignorePatterns: [ignored],
    audit: { gate: "all", deadCodeBaseline: baseline },
    rules: { "weakened-tests": "error" },
    typeAware: {
      enabled: true,
      projects: ["packages/shop/tsconfig.json"],
      require: "complete",
    },
  };
  return `${JSON.stringify(settings, null, 2)}\n`;
}

function committedWorkspace(): string {
  const root = gitFixture("fallow-gate-");
  created.push(root);
  const json = (path: string, value: unknown) =>
    write(root, path, `${JSON.stringify(value, null, 2)}\n`);
  json("package.json", {
    name: "sample-kit",
    private: true,
    type: "module",
    workspaces: ["packages/*"],
  });
  write(root, ".fallowrc.json", fallowSettings(madeFile));
  write(root, madeFile, "export const made = 1;\n");
  json("packages/shop/package.json", {
    name: "shop",
    private: true,
    type: "module",
    main: "src/main.ts",
    dependencies: { "made-up-words": "1.0.0", words: "workspace:*" },
  });
  json("packages/shop/tsconfig.json", {
    compilerOptions: {
      module: "preserve",
      strict: true,
      noEmit: true,
      types: ["made-up-words"],
    },
    include: ["src"],
  });
  write(root, ".gitignore", "node_modules\n.fallow/\n");
  write(root, "docs/guide.md", "# Guide\n");
  write(
    root,
    "packages/shop/src/main.ts",
    'import { greeting } from "made-up-words";\nimport { word } from "words";\n\nconsole.log(greeting.toUpperCase(), word);\n',
  );
  symlinkSync(installed, join(root, "node_modules"));
  const words = "packages/shop/node_modules/made-up-words";
  json(`${words}/package.json`, {
    name: "made-up-words",
    version: "1.0.0",
    type: "module",
    main: "index.js",
    types: "index.d.ts",
  });
  write(root, `${words}/index.js`, 'export const greeting = "hello";\n');
  write(root, `${words}/index.d.ts`, "export const greeting: string;\n");
  json("packages/words/package.json", {
    name: "words",
    private: true,
    type: "module",
    exports: { ".": "./src/index.ts" },
  });
  write(root, "packages/words/src/index.ts", 'export const word = "hi";\n');
  symlinkSync("../../words", join(root, "packages/shop/node_modules/words"));
  recordHits(root);
  git(root, "add", "--", ".");
  git(root, "commit", "--quiet", "-m", "initial");
  return root;
}

function pushedWorkspace(): string {
  const root = committedWorkspace();
  git(root, "update-ref", "refs/remotes/origin/main", "HEAD");
  return root;
}

function recordHits(root: string): void {
  const saved = Bun.spawnSync(
    [
      join(installed, ".bin/fallow"),
      "--type-aware",
      "--quiet",
      "--save-baseline",
      baseline,
    ],
    {
      cwd: root,
      env: gitEnvironment(process.env),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 20_000,
    },
  );
  if (!saved.success) throw new Error(saved.stderr.toString());
}

async function gateFunction(name: string) {
  const script: unknown = await import(gateScript);
  const run: unknown = Reflect.get(Object(script), name);
  if (typeof run !== "function") throw new Error(`${name} is missing.`);
  return async (...args: readonly unknown[]) => {
    const said: string[] = [];
    const stderr = spyOn(process.stderr, "write").mockImplementation((text) => {
      said.push(String(text));
      return true;
    });
    try {
      const result: unknown = await Reflect.apply(run, undefined, args);
      return { result, said: said.join("") };
    } finally {
      stderr.mockRestore();
    }
  };
}

async function gateStaged(root: string) {
  const run = await gateFunction("runFallowGate");
  const env = gitEnvironment(process.env);
  const { result, said } = await run(["--staged"], root, undefined, env);
  const part = (name: string): unknown => Reflect.get(Object(result), name);
  return {
    code: part("code"),
    printed: [said, part("stdout"), part("stderr")].join("\n"),
  };
}

function stage(root: string, path: string, text: string) {
  write(root, path, text);
  git(root, "add", "--", path);
  return gateStaged(root);
}

test("after the first push, the staged Fallow gate passes clean edits and refuses an unused export", async () => {
  const root = pushedWorkspace();
  const guide = await stage(root, "docs/guide.md", "# Guide\n\nMore.\n");
  expect(guide.code, `${guide.printed}\n${rerun}`).toBe(0);
  expect(guide.printed, rerun).not.toContain("origin/main is missing");
  const clean = await stage(
    root,
    "packages/shop/src/main.ts",
    'import { greeting } from "made-up-words";\nimport { word } from "words";\n\nconsole.log(greeting.toLowerCase(), word);\n',
  );
  expect(clean.code, `${clean.printed}\n${rerun}`).toBe(0);
  const unused = await stage(
    root,
    "packages/shop/src/spare.ts",
    "export const spare = 1;\n",
  );
  expect(unused.code, rerun).toBe(1);
  expect(unused.printed, rerun).toContain("packages/shop/src/spare.ts");
  expect(git(root, "worktree", "list").split("\n"), rerun).toHaveLength(1);
}, 60_000);

test("the staged Fallow gate refuses an import whose other half is not staged", async () => {
  const root = pushedWorkspace();
  const packageFile = "packages/words/package.json";
  const text = await Bun.file(join(root, packageFile)).text();
  const tally = '".": "./src/index.ts",\n    "./tally": "./src/tally.ts"';
  write(root, packageFile, text.replace('".": "./src/index.ts"', tally));
  write(root, "packages/words/src/tally.ts", "export const tally = 1;\n");
  const half = await stage(
    root,
    "packages/shop/src/main.ts",
    'import { greeting } from "made-up-words";\nimport { word } from "words";\nimport { tally } from "words/tally";\n\nconsole.log(greeting, word, tally);\n',
  );
  expect(half.code, `${half.printed}\n${rerun}`).toBe(1);
  expect(half.printed, rerun).toContain("words/tally");
  git(root, "add", "--", "packages/words");
  const whole = await gateStaged(root);
  expect(whole.code, `${whole.printed}\n${rerun}`).toBe(0);
}, 60_000);

test("before the first push, the staged Fallow gate compares with HEAD and says so", async () => {
  const root = committedWorkspace();
  const guide = await stage(root, "docs/guide.md", "# Guide\n\nMore.\n");
  expect(guide.code, `${guide.printed}\n${rerun}`).toBe(0);
  expect(guide.printed, rerun).toContain("origin/main is missing");
}, 60_000);

test("the staged Fallow gate lets an ignored file move with its ignore pattern, but refuses a new one", async () => {
  const root = pushedWorkspace();
  mkdirSync(join(root, dirname(movedFile)), { recursive: true });
  renameSync(join(root, madeFile), join(root, movedFile));
  git(root, "add", "--", madeFile, movedFile);
  const moved = await stage(root, ".fallowrc.json", fallowSettings(movedFile));
  expect(moved.code, `${moved.printed}\n${rerun}`).toBe(0);
  expect(moved.printed, rerun).toContain("weakened-tests");
  const wider = await stage(root, ".fallowrc.json", fallowSettings("**/*.ts"));
  expect(wider.code, rerun).toBe(1);
}, 60_000);

test("the staged Fallow gate refuses a remote main that shares no history", async () => {
  const root = committedWorkspace();
  const other = git(root, "commit-tree", "-m", "other", "HEAD^{tree}");
  git(root, "update-ref", "refs/remotes/origin/main", other);
  const guide = await stage(root, "docs/guide.md", "# Guide\n\nMore.\n");
  expect(guide.code, rerun).toBe(2);
  expect(guide.printed, rerun).toContain("shares no history");
}, 60_000);

test("the Fallow gate command prints its usage for an unknown option", () => {
  const refused = Bun.spawnSync(
    [process.execPath, "--no-install", gateScript, "--unknown"],
    {
      cwd: repositoryRoot(),
      env: gitEnvironment(process.env),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 20_000,
    },
  );
  const said = refused.stderr.toString();
  expect(refused.exitCode, `${said}\n${rerun}`).toBe(2);
  expect(said, rerun).toContain("Usage: bun run quality:fallow:gate");
}, 30_000);
