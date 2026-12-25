import type { Decorator, Preview } from "@storybook/react-vite";
import "./preview.css";

import.meta.glob("../../../packages/parts/src/styles.css", { eager: true });

const inReader: Decorator = (Story, { globals }) => {
  document.documentElement.style.colorScheme = String(globals["theme"]);
  return (
    <div className="story-reader" data-text-size={String(globals["textSize"])}>
      <Story />
    </div>
  );
};

const preview: Preview = {
  tags: ["autodocs"],
  decorators: [inReader],
  initialGlobals: { theme: "light", textSize: "standard" },
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" },
        ],
        dynamicTitle: true,
      },
    },
    textSize: {
      description: "Text size",
      toolbar: {
        title: "Text size",
        icon: "zoom",
        items: [
          { value: "standard", title: "Standard" },
          { value: "larger", title: "Larger" },
          { value: "largest", title: "Largest" },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    a11y: { test: "error" },
    backgrounds: { disabled: true },
    options: {
      storySort: { order: ["Atoms", "Components", "Patterns"] },
    },
    viewport: {
      options: {
        phone: {
          name: "Phone",
          styles: { width: "390px", height: "844px" },
          type: "mobile",
        },
        tabletUpright: {
          name: "Tablet upright",
          styles: { width: "820px", height: "1180px" },
          type: "tablet",
        },
        tabletSideways: {
          name: "Tablet sideways",
          styles: { width: "1180px", height: "820px" },
          type: "tablet",
        },
        desktop: {
          name: "Desktop",
          styles: { width: "1280px", height: "800px" },
          type: "desktop",
        },
      },
    },
  },
};

export default preview;
