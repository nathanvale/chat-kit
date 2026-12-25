import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";
import { Message } from "./message";

const inMessages: Decorator = (Story) => (
  <div className="messages column">
    <Story />
  </div>
);

const meta = {
  title: "Components/Message",
  component: Message,
  decorators: [inMessages],
} satisfies Meta<typeof Message>;

export default meta;

type Story = StoryObj<typeof meta>;

const drawn = (root: HTMLElement): string | undefined =>
  root.querySelector(".messages")?.innerHTML;

const gardenPicture = (width: number, height: number): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"><rect width="100%" height="100%" fill="#7d9a5b"/><circle cx="50%" cy="50%" r="20%" fill="#e9c46a"/></svg>`,
  )}`;

const question = "What grows well\nin a shady corner?";

const longQuestion =
  "My garden bed gets two hours of sun in the morning, and the soil stays damp until the afternoon. What could I plant there that comes back every year and does not mind a dog walking past it?";

const pictureIn = (root: HTMLElement): DOMRect =>
  root.querySelector("img")?.getBoundingClientRect() ?? new DOMRect();

export const Yours: Story = {
  args: { kind: "asked", text: question },
  play: async ({ canvasElement }) => {
    await expect(drawn(canvasElement)).toBe(
      '<p class="asked" data-sending="false">What grows well\nin a shady corner?</p>',
    );
  },
};

export const Sending: Story = {
  args: { kind: "asked", text: question, sending: true },
  play: async ({ canvas }) => {
    const asked = canvas.getByText(/What grows well/);
    await expect(asked).toHaveAttribute("data-sending", "true");
    await expect(asked).toHaveStyle({ opacity: "0.7" });
  },
};

export const YoursWithAPicture: Story = {
  args: {
    kind: "asked",
    text: "Is this leaf healthy?",
    picture: {
      src: gardenPicture(1200, 900),
      alt: "A yellow flower on green grass",
      width: 1200,
      height: 900,
    },
  },
  play: async ({ canvas, canvasElement }) => {
    const picture = canvas.getByRole("img", {
      name: "A yellow flower on green grass",
    });
    const asked = canvas.getByText("Is this leaf healthy?");
    await expect(asked.firstChild).toBe(picture);
    await expect(asked.lastChild?.textContent).toBe("Is this leaf healthy?");
    const { width, height } = pictureIn(canvasElement);
    await expect([width, height]).toEqual([256, 192]);
  },
};

export const PictureWithoutWords: Story = {
  args: {
    kind: "asked",
    text: "",
    picture: {
      src: gardenPicture(600, 1200),
      alt: "A tall sunflower",
      width: 600,
      height: 1200,
    },
  },
  play: async ({ canvasElement }) => {
    const { width, height } = pictureIn(canvasElement);
    await expect([width, height]).toEqual([160, 320]);
    const bubble = canvasElement.querySelector(".asked");
    await expect(bubble?.getBoundingClientRect().height).toBe(340);
  },
};

const sizeOnScreen = (root: HTMLElement): readonly number[] => {
  const { width, height } = pictureIn(root);
  return [Math.round(width), Math.round(height)];
};

export const VeryThinPicture: Story = {
  args: {
    kind: "asked",
    text: "",
    picture: {
      src: gardenPicture(1, 4000),
      alt: "One long stem",
      width: 1,
      height: 4000,
    },
  },
  play: async ({ canvasElement }) => {
    await expect(sizeOnScreen(canvasElement)).toEqual([27, 320]);
  },
};

export const VeryFlatPicture: Story = {
  args: {
    kind: "asked",
    text: "",
    picture: {
      src: gardenPicture(4000, 1),
      alt: "The edge of a garden bed",
      width: 4000,
      height: 1,
    },
  },
  play: async ({ canvasElement }) => {
    await expect(sizeOnScreen(canvasElement)).toEqual([256, 26]);
  },
};

export const PictureWithoutASize: Story = {
  args: {
    kind: "asked",
    text: "And this one?",
    picture: { src: gardenPicture(500, 500), alt: "A square garden bed" },
  },
  play: async ({ canvas, canvasElement }) => {
    const picture = canvas.getByRole<HTMLImageElement>("img");
    await picture.decode();
    await expect(picture.naturalWidth).toBe(500);
    const { width, height } = pictureIn(canvasElement);
    await expect([width, height]).toEqual([256, 192]);
  },
};

function LatePicture() {
  const [arrived, setArrived] = useState(false);
  return (
    <>
      <Message
        kind="asked"
        text="Here is my balcony."
        picture={{
          src: arrived ? gardenPicture(800, 400) : "data:,",
          alt: "A balcony with pots",
          width: 800,
          height: 400,
        }}
      />
      <Message kind="reply" id="balcony" text="It looks sunny." />
      <button type="button" onClick={() => setArrived(true)}>
        Let the picture arrive
      </button>
    </>
  );
}

export const PictureArrivingLate: Story = {
  args: { kind: "asked", text: "" },
  render: () => <LatePicture />,
  play: async ({ canvas, userEvent }) => {
    const picture = canvas.getByRole<HTMLImageElement>("img");
    const reply = canvas.getByText("It looks sunny.");
    const before = reply.getBoundingClientRect().top;
    await expect(picture.naturalWidth).toBe(0);
    await expect(picture.getBoundingClientRect().height).toBe(128);
    await userEvent.click(canvas.getByRole("button"));
    await picture.decode();
    await expect(picture.naturalWidth).toBe(800);
    await expect(picture.getBoundingClientRect().height).toBe(128);
    await expect(reply.getBoundingClientRect().top).toBe(before);
  },
};

const reply =
  "Try **ferns** first. They like *damp* soil.\n\nHellebores flower in winter.";

export const Reply: Story = {
  args: { kind: "reply", id: "plants", text: reply },
  play: async ({ canvasElement }) => {
    await expect(drawn(canvasElement)).toBe(
      '<p class="said">Try <strong>ferns</strong> first. They like <em>damp</em> soil.\n\nHellebores flower in winter.</p>',
    );
  },
};

export const ReplyJustArrived: Story = {
  args: { kind: "reply", id: "plants", text: reply, paced: true },
  play: async ({ canvasElement }) => {
    const said = canvasElement.querySelector(".said");
    await expect(said).toHaveAttribute("data-paced", "");
    await expect(said).toHaveStyle({ textWrapStyle: "auto" });
  },
};

export const ReplyWithProjectLinks: Story = {
  args: {
    kind: "reply",
    id: "plants",
    text: "ferns",
    drawText: (text, messageId) => <a href={`#${messageId}-${text}`}>{text}</a>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "ferns" })).toHaveAttribute(
      "href",
      "#plants-ferns",
    );
  },
};

const drawPiece = fn((text: string) => text);
const arrivingText = "Ferns first. Then mint. Then a **bench** to sit on.";

function ArrivingReply() {
  const [cut, setCut] = useState(17);
  return (
    <>
      <Message
        kind="reply"
        id="arriving"
        text={arrivingText}
        drawText={drawPiece}
        arriving={{ blocks: [12, 23], cut }}
      />
      <button type="button" onClick={() => setCut(cut === 17 ? 23 : 40)}>
        Show more
      </button>
    </>
  );
}

export const ReplyArriving: Story = {
  args: { kind: "reply", id: "arriving", text: arrivingText },
  render: () => <ArrivingReply />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const said = canvasElement.querySelector(".said");
    await expect(said).toHaveAttribute("aria-busy", "true");
    await expect(said).toHaveAttribute("data-revealing", "");
    await expect(said?.innerHTML).toBe("Ferns first. Then");
    const more = canvas.getByRole("button", { name: "Show more" });
    await userEvent.click(more);
    await expect(said?.innerHTML).toBe("Ferns first. Then mint.");
    drawPiece.mockClear();
    await userEvent.click(more);
    await expect(said?.innerHTML).toBe(
      "Ferns first. Then mint. Then a <strong>bench</strong>",
    );
    await expect(drawPiece.mock.calls.map(([text]) => text)).toEqual([
      " Then a ",
      "bench",
      "",
    ]);
  },
};

export const PhoneInLargestText: Story = {
  args: {
    kind: "asked",
    text: longQuestion,
    picture: {
      src: gardenPicture(1200, 900),
      alt: "A garden bed in the morning",
      width: 1200,
      height: 900,
    },
  },
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async ({ canvas, canvasElement }) => {
    await expect(window.innerWidth).toBe(390);
    const asked = canvas.getByText(longQuestion);
    const { width, height } = pictureIn(canvasElement);
    await expect(
      Number.parseFloat(getComputedStyle(asked).fontSize),
    ).toBeCloseTo(23.2, 2);
    await expect(width / height).toBeCloseTo(4 / 3, 2);
    await expect(width).toBeLessThan(asked.getBoundingClientRect().width);
    await expect(document.documentElement.scrollWidth).toBe(390);
  },
};
