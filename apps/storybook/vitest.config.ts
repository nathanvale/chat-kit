import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const inWebkit = process.env["BROWSER"] === "webkit";

export default defineConfig({
  test: {
    projects: ["light", "dark"].map((theme) => ({
      plugins: [
        storybookTest({
          configDir: `${import.meta.dirname}/.storybook`,
          storybookUrl: "http://localhost:6107",
          initialGlobals: { theme },
        }),
      ],
      test: {
        name: theme,
        setupFiles: [`${import.meta.dirname}/.storybook/browser-press.ts`],
        browser: {
          enabled: true,
          headless: true,
          screenshotFailures: false,
          viewport: { width: 1280, height: 800 },
          provider: playwright(
            inWebkit ? {} : { launchOptions: { channel: "chrome" } },
          ),
          instances: [{ browser: inWebkit ? "webkit" : "chromium" }],
        },
      },
    })),
  },
});
