import { expect, test } from "bun:test";
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gitEnvironment, repositoryRoot } from "@repo/test-support";
import { git, gitFixture } from "./support/git-fixture.ts";

const rerun =
  "rerun: bun run --cwd packages/repository-checks test fallow-gate.test.ts";
const installed = join(repositoryRoot(), "node_modules");
const gateScript = join(repositoryRoot(), "scripts/check-fallow-gate.ts");
const baseline = "recorded-hits/fallow-dead-code.json";

function write(root: string, path: string, text: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function pushedWorkspace(): string {
  const root = gitFixture("fallow-gate-");
  const json = (path: string, value: unknown) =>
    write(root, path, `${JSON.stringify(value, null, 2)}\n`);
  json("package.json", {
    name: "sample-kit",
    private: true,
    type: "module",
    workspaces: ["packages/*"],
  });
  json(".fallowrc.json", {
    audit: { deadCodeBaseline: baseline },
    typeAware: {
      enabled: true,
      projects: ["packages/shop/tsconfig.json"],
      require: "complete",
    },
  });
  json("packages/shop/package.json", {
    name: "shop",
    private: true,
    type: "module",
    main: "src/main.ts",
    dependencies: { "made-up-words": "1.0.0" },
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
    'import { greeting } from "made-up-words";\n\nconsole.log(greeting.toUpperCase());\n',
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
  return root;
}

function recordAndPush(root: string): void {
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
  git(root, "add", "--", ".");
  git(root, "commit", "--quiet", "-m", "initial");
  git(root, "update-ref", "refs/remotes/origin/main", "HEAD");
}

test("after the first push, the staged Fallow gate passes clean edits and refuses an unused export", () => {
  const root = pushedWorkspace();
  const gate = (path: string, text: string) => {
    write(root, path, text);
    git(root, "add", "--", path);
    const result = Bun.spawnSync(
      [process.execPath, "--no-install", gateScript, "--staged"],
      {
        cwd: root,
        env: gitEnvironment(process.env),
        stdout: "pipe",
        stderr: "pipe",
        timeout: 20_000,
      },
    );
    return {
      code: result.exitCode,
      printed: result.stdout.toString() + result.stderr.toString(),
    };
  };
  try {
    recordAndPush(root);
    const guide = gate("docs/guide.md", "# Guide\n\nOne more line.\n");
    expect(guide.code, `${guide.printed}\n${rerun}`).toBe(0);
    expect(guide.printed, rerun).not.toContain("origin/main is missing");
    const clean = gate(
      "packages/shop/src/main.ts",
      'import { greeting } from "made-up-words";\n\nconsole.log(greeting.toLowerCase());\n',
    );
    expect(clean.code, `${clean.printed}\n${rerun}`).toBe(0);
    const unused = gate(
      "packages/shop/src/spare.ts",
      "export const spare = 1;\n",
    );
    expect(unused.code, rerun).toBe(1);
    expect(unused.printed, rerun).toContain("packages/shop/src/spare.ts");
    expect(git(root, "worktree", "list").split("\n"), rerun).toHaveLength(1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60_000);
