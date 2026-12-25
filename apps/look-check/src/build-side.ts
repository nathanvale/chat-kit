import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { redact } from "@tanstack/redact/vite";
import react from "@vitejs/plugin-react";
import { type Plugin, build } from "vite";

export type SideBuild =
  | { readonly side: "source"; readonly source: string }
  | { readonly side: "kit" };

type SideName = SideBuild["side"];

const app = join(import.meta.dir, "..");

const sideScripts: Record<SideName, string> = {
  source: fileURLToPath(new URL("./side/source.tsx", import.meta.url)),
  kit: fileURLToPath(new URL("./side/kit.tsx", import.meta.url)),
};

const serverCalls = new Map<string, readonly string[]>([
  [
    "./book-server",
    [
      "readBook",
      "readChats",
      "readEnrichment",
      "readOpenChat",
      "sendToChat",
      "startChat",
      "streamChat",
    ],
  ],
  [
    "./reader-server",
    [
      "answerFirstQuestions",
      "closeReaderNote",
      "discardReaderCard",
      "readReader",
      "saveReaderCard",
    ],
  ],
]);

function serverModule(names: readonly string[]): string {
  return names
    .map(
      (name) =>
        `export const ${name} = (call) => window.sourceServer.${name}(call);`,
    )
    .join("\n");
}

function sourceModule(source: string, styles: string): string {
  const from = (path: string) => JSON.stringify(join(source, "src", path));
  return [
    `import ${JSON.stringify(styles)};`,
    `import { Route as chatScreen } from ${from("routes/_chat")};`,
    `import { Route as welcomeScreen } from ${from("routes/_chat.index")};`,
    `import { Route as savedChatScreen } from ${from("routes/_chat.chat.$session")};`,
    `import { ChatsView as ChatsList } from ${from("chats-view")};`,
    `import { emptyCard } from ${from("reader-card")};`,
    "export const sourceChat = () => ({",
    "  chatScreen, welcomeScreen, savedChatScreen, ChatsList, emptyCard,",
    "});",
  ].join("\n");
}

function readFromSource(source: string, styles: string): Plugin {
  const inside = join(source, "src");
  const askingFile = sideScripts.source;
  const drawn = "\0source-chat";
  const served = "\0source-server:";
  return {
    name: "read-from-source",
    enforce: "pre",
    resolveId(id, importer, options) {
      if (id === "./source-chat" && importer === askingFile) return drawn;
      if (importer?.startsWith(inside) !== true) return null;
      const name = id.replace(/^\.\.\//, "./");
      if (serverCalls.has(name)) return `${served}${name}`;
      if (id.startsWith(".") || id.startsWith("/")) return null;
      return this.resolve(id, askingFile, { ...options, skipSelf: true });
    },
    load(id) {
      if (id === drawn) return sourceModule(source, styles);
      if (!id.startsWith(served)) return null;
      return serverModule(serverCalls.get(id.slice(served.length)) ?? []);
    },
  };
}

function drawSide(side: SideName): Plugin {
  return {
    name: "draw-side",
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        {
          tag: "script",
          attrs: {
            type: "module",
            src: `/${relative(app, sideScripts[side])}`,
          },
          injectTo: "body",
        },
      ],
    },
  };
}

function isPlugin(value: unknown): value is Plugin {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "name") === "string"
  );
}

function redactPlugins(): Plugin[] {
  const made: unknown = redact();
  if (Array.isArray(made) && made.every(isPlugin)) return made;
  throw new Error(
    "@tanstack/redact/vite no longer gives a list of Vite plugins. Repair: read its release notes and correct redactPlugins in src/build-side.ts.",
  );
}

async function sourcePlugins(source: string, work: string) {
  const styles = join(work, "source.css");
  await Bun.write(
    styles,
    `@import ${JSON.stringify(join(source, "src", "styles.css"))};\n@source ${JSON.stringify(join(source, "src"))};\n`,
  );
  return [
    readFromSource(source, styles),
    tailwindcss(),
    react(),
    redactPlugins(),
  ];
}

export async function buildSide(
  drawn: SideBuild,
  work: string,
): Promise<string> {
  const outDir = join(work, "page");
  await build({
    root: app,
    configFile: false,
    envDir: false,
    publicDir: false,
    cacheDir: join(work, "cache"),
    logLevel: "warn",
    plugins: [
      drawSide(drawn.side),
      ...(drawn.side === "source"
        ? await sourcePlugins(drawn.source, work)
        : [react()]),
    ],
    resolve: {
      alias: [
        {
          find: /^tailwindcss$/,
          replacement: fileURLToPath(
            import.meta.resolve("tailwindcss/index.css"),
          ),
        },
      ],
    },
    build: {
      outDir,
      emptyOutDir: true,
      rolldownOptions: { input: join(app, "side.html") },
    },
  });
  return outDir;
}
