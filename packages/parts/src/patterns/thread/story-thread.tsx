import type { ReactNode } from "react";

export const underATitle = {
  decorators: [
    (Story: () => ReactNode) => (
      <main className="main" style={{ blockSize: "100dvh" }}>
        <div />
        <Story />
      </main>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "560px" } },
  },
  globals: { viewport: { value: "phone" } },
};
