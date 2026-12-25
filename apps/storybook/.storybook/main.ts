import type { StorybookConfig } from "@storybook/react-vite";
import { redact } from "@tanstack/redact/vite";
import react from "@vitejs/plugin-react";
import { mergeConfig } from "vite";

const onReact = process.env["RENDERER"] === "react";

const config: StorybookConfig = {
  features: {
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false,
  },
  framework: "@storybook/react-vite",
  stories: [
    "../../../packages/parts/src/**/*.stories.tsx",
    "../src/**/*.stories.tsx",
  ],
  addons: [
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
    "@storybook/addon-vitest",
  ],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  viteFinal: (vite) =>
    mergeConfig(vite, {
      define: {
        "import.meta.env.RENDERER": JSON.stringify(
          onReact ? "react" : "redact",
        ),
      },
      plugins: [react(), ...(onReact ? [] : [redact()])],
    }),
};

export default config;
