import type { Meta, StoryObj } from "@storybook/react-vite";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, spyOn, userEvent, within } from "storybook/test";
import type { TextSize } from "../../behaviour/text-size";
import {
  GardenScreen,
  quickly,
  soon,
  textSizeKey,
  wholeScreen,
} from "./story-screen";

type ServedProps = {
  readonly saved: TextSize;
  readonly sent?: TextSize;
};

const meta = {
  ...wholeScreen,
  title: "Patterns/Chat screen/Drawn on a server",
  component: () => <div data-server-page="" />,
  args: { saved: "largest" },
} satisfies Meta<ServedProps>;

export default meta;

type Story = StoryObj<ServedProps>;

async function hydrated(canvasElement: HTMLElement, props: ServedProps) {
  const connection = quickly();
  const screen = (
    <GardenScreen connection={() => connection} textSize={props.sent} />
  );
  const place = canvasElement.querySelector<HTMLElement>("[data-server-page]");
  if (place === null) throw new Error("The story has no page to draw into.");
  place.innerHTML = renderToString(screen);
  const reader = place.querySelector<HTMLElement>(".reader");
  if (reader === null) throw new Error("The server drew no chat screen.");
  const drawn = reader.dataset["textSize"];
  document.cookie = `${textSizeKey}=${props.saved}; path=/`;
  const complaints = spyOn(console, "error").mockImplementation(
    () => undefined,
  );
  const recovered: unknown[] = [];
  const root = hydrateRoot(place, screen, {
    onRecoverableError: (error) => recovered.push(error),
  });
  try {
    await soon(() =>
      expect(place.querySelector(".reader")).toHaveAttribute(
        "data-text-size",
        props.saved,
      ),
    );
    const control = within(place).getByRole("group", { name: "Text size" });
    await userEvent.click(
      within(control).getByRole("button", { name: "Larger text" }),
    );
    await expect(place.querySelector(".reader")).toHaveAttribute(
      "data-text-size",
      "larger",
    );
    await expect(complaints.mock.calls).toEqual([]);
    await expect(recovered).toEqual([]);
  } finally {
    complaints.mockRestore();
    root.unmount();
  }
  return drawn;
}

export const TakesTheSavedSize: Story = {
  play: async ({ canvasElement, args }) => {
    await expect(await hydrated(canvasElement, args)).toBe("standard");
  },
};

export const DrawnInTheSavedSize: Story = {
  args: { sent: "largest" },
  play: async ({ canvasElement, args }) => {
    await expect(await hydrated(canvasElement, args)).toBe("largest");
  },
};
