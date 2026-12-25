import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

const meta = { title: "Atoms/Foundations" } satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

const colours = [
  "ground",
  "surface",
  "raised",
  "raised-hover",
  "hover",
  "hairline",
  "ink",
  "ink-soft",
  "link",
  "link-ink",
  "warn",
  "primary-ground",
  "primary-hover",
  "primary-ink",
  "selection",
  "side-ground",
  "current-row",
  "chosen-size",
  "scrim",
] as const;

export const Colours: Story = {
  render: () => (
    <ul
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(10em, 1fr))",
        gap: "1em",
      }}
    >
      {colours.map((colour) => (
        <li key={colour}>
          <div
            data-colour={colour}
            style={{
              blockSize: "3em",
              borderRadius: "0.8em",
              background: `var(--${colour})`,
              boxShadow: "inset 0 0 0 1px var(--hairline)",
            }}
          />
          {colour}
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvasElement, globals }) => {
    const dark = globals["theme"] === "dark";
    const drawn = (colour: string): string => {
      const swatch = canvasElement.querySelector(`[data-colour="${colour}"]`);
      return swatch === null ? "" : getComputedStyle(swatch).backgroundColor;
    };
    await expect(colours.map(drawn)).not.toContain("rgba(0, 0, 0, 0)");
    await expect(drawn("ground")).toBe(
      dark ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)",
    );
    await expect(drawn("side-ground")).toBe(
      dark ? "rgb(11, 11, 11)" : "rgb(249, 249, 249)",
    );
  },
};

export const Type: Story = {
  render: () => (
    <>
      <h2 style={{ fontSize: "1.5em", lineHeight: 1.2 }}>
        What are we planting?
      </h2>
      <p>Ferns like shade and a little water every morning.</p>
      <p style={{ color: "var(--ink-soft)", fontSize: "0.75em" }}>
        Check with your nursery before you buy.
      </p>
    </>
  ),
  play: async ({ canvas }) => {
    const line = canvas.getByText(/Ferns like shade/);
    await expect(line).toHaveStyle({ fontSize: "16px", lineHeight: "26px" });
  },
};

const sizes = [
  ["standard", 16],
  ["larger", 19.2],
  ["largest", 23.2],
] as const;

export const TextSizes: Story = {
  render: () => (
    <>
      {sizes.map(([size]) => (
        <div
          key={size}
          className="reader"
          data-text-size={size}
          style={{ display: "block", blockSize: "auto" }}
        >
          The garden is dry today, in {size} text.
        </div>
      ))}
    </>
  ),
  play: async ({ canvas }) => {
    for (const [size, pixels] of sizes) {
      const line = canvas.getByText(
        `The garden is dry today, in ${size} text.`,
      );
      await expect(
        Number.parseFloat(getComputedStyle(line).fontSize),
      ).toBeCloseTo(pixels, 2);
    }
  },
};

export const ToolbarTextSize: Story = {
  globals: { textSize: "largest" },
  render: () => <p>The garden is dry today.</p>,
  play: async ({ canvas }) => {
    const line = canvas.getByText("The garden is dry today.");
    await expect(
      Number.parseFloat(getComputedStyle(line).fontSize),
    ).toBeCloseTo(23.2, 2);
  },
};
