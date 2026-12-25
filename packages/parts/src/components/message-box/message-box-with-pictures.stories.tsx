import type { Meta, StoryObj } from "@storybook/react-vite";
import { type FormEvent, useState } from "react";
import {
  expect,
  fireEvent,
  fn,
  spyOn,
  userEvent,
  waitFor,
} from "storybook/test";
import { usePictureIntake } from "../../behaviour/picture-intake";
import { drawnPicture } from "../picture-preview/story-picture";
import { MessageBox } from "./message-box";

type BoxProps = {
  readonly draft: string;
  readonly fails: boolean;
  readonly busy: boolean;
  readonly onSent: (message: {
    readonly text: string;
    readonly picture: string;
  }) => void;
};

function PictureBox({ draft: first, fails, busy, onSent }: BoxProps) {
  const [draft, setDraft] = useState(first);
  const [failing, setFailing] = useState(fails);
  const pictures = usePictureIntake();

  function send(event: FormEvent) {
    event.preventDefault();
    const taken = pictures.take();
    onSent({
      text: draft,
      picture: taken.kind === "taken" ? taken.picture.file.type : taken.kind,
    });
    if (failing) pictures.putBack();
    else setDraft("");
    setFailing(false);
  }

  return (
    <MessageBox
      draft={draft}
      placeholder="Ask about your garden"
      busy={busy}
      onDraft={setDraft}
      onSend={send}
      pictures={pictures}
    />
  );
}

const meta = {
  title: "Components/Message box with pictures",
  component: PictureBox,
  args: { draft: "", fails: false, busy: false, onSent: fn() },
} satisfies Meta<typeof PictureBox>;

export default meta;

type Story = StoryObj<typeof meta>;
type Play = NonNullable<Story["play"]>;
type Shown = Parameters<Play>[0];

function chooserIn({ canvasElement }: Shown): HTMLInputElement {
  const chooser =
    canvasElement.querySelector<HTMLInputElement>("input[type=file]");
  if (chooser === null) throw new Error("The message box has no file input.");
  return chooser;
}

async function choose(shown: Shown, file: File): Promise<void> {
  await userEvent.setup({ applyAccept: false }).upload(chooserIn(shown), file);
}

const says = ({ canvas }: Shown, words: string): Promise<void> =>
  waitFor(() => expect(canvas.getByRole("status")).toHaveTextContent(words));

async function chooseAndWait(shown: Shown): Promise<void> {
  await choose(shown, await drawnPicture("flower.png"));
  await says(shown, "Picture added");
}

const sendIn = ({ canvas }: Shown): HTMLElement =>
  canvas.getByRole("button", { name: "Send" });

const clipboardHolding =
  (read: () => Promise<readonly ClipboardItem[]>) => () => {
    const before = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { read },
    });
    return () => {
      if (before === undefined) Reflect.deleteProperty(navigator, "clipboard");
      else Object.defineProperty(navigator, "clipboard", before);
    };
  };

function pasteInto({ canvas }: Shown, file: File, text: string): boolean {
  const clipboardData = new DataTransfer();
  if (text !== "") clipboardData.setData("text/plain", text);
  clipboardData.items.add(file);
  return canvas.getByRole("textbox").dispatchEvent(
    new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData,
    }),
  );
}

export const Empty: Story = {
  play: async (shown) => {
    const chooser = chooserIn(shown);
    await expect(chooser).toHaveAttribute("accept", "image/*");
    await expect(chooser).not.toHaveAttribute("capture");
    await expect(chooser).not.toHaveAttribute("multiple");
    const opened = fn((event: Event) => event.preventDefault());
    chooser.addEventListener("click", opened);
    await shown.userEvent.click(
      shown.canvas.getByRole("button", { name: "Add picture" }),
    );
    await expect(opened).toHaveBeenCalledTimes(1);
    await expect(sendIn(shown)).toBeDisabled();
    const box = shown.canvasElement.querySelector("form");
    await expect(box?.getBoundingClientRect().height).toBe(52);
  },
};

export const SendsAPictureWithoutWords: Story = {
  play: async (shown) => {
    await chooseAndWait(shown);
    await expect(sendIn(shown)).toBeEnabled();
    await shown.userEvent.click(sendIn(shown));
    await expect(shown.args.onSent).toHaveBeenCalledExactlyOnceWith({
      text: "",
      picture: "image/jpeg",
    });
    await expect(shown.canvas.queryByRole("img")).toBeNull();
    await expect(sendIn(shown)).toBeDisabled();
  },
};

export const WaitsWhileAdding: Story = {
  args: { draft: "Is this leaf healthy?" },
  beforeEach: () => {
    const opening = spyOn(window, "createImageBitmap").mockReturnValue(
      new Promise(() => undefined),
    );
    return () => opening.mockRestore();
  },
  play: async (shown) => {
    await choose(shown, await drawnPicture("leaf.png"));
    await says(shown, "Adding your picture. Send will wait.");
    await expect(sendIn(shown)).toBeDisabled();
    await fireEvent.keyDown(shown.canvas.getByRole("textbox"), {
      key: "Enter",
      keyCode: 13,
    });
    await expect(shown.args.onSent).not.toHaveBeenCalled();
    await expect(shown.canvas.getByRole("textbox")).toHaveValue(
      "Is this leaf healthy?",
    );
  },
};

export const WaitsWhileBusy: Story = {
  args: { busy: true },
  play: async (shown) => {
    await chooseAndWait(shown);
    await expect(sendIn(shown)).toBeDisabled();
  },
};

export const Removing: Story = {
  args: { draft: "Is this leaf healthy?" },
  play: async (shown) => {
    await chooseAndWait(shown);
    await shown.userEvent.click(
      shown.canvas.getByRole("button", { name: "Remove picture" }),
    );
    await says(shown, "Picture removed");
    await expect(shown.canvas.queryByRole("img")).toBeNull();
    await expect(shown.canvas.getByRole("textbox")).toHaveFocus();
    await expect(shown.canvas.getByRole("textbox")).toHaveValue(
      "Is this leaf healthy?",
    );
    await chooseAndWait(shown);
  },
};

export const RefusedAfterAPicture: Story = {
  play: async (shown) => {
    await chooseAndWait(shown);
    await choose(shown, new File(["seeds"], "seeds.txt"));
    await says(
      shown,
      "I can only use pictures. Your earlier picture is still here.",
    );
    await expect(shown.canvas.getAllByRole("img")).toHaveLength(1);
    await expect(sendIn(shown)).toBeEnabled();
  },
};

export const FailedThenSent: Story = {
  args: { draft: "Is this leaf healthy?", fails: true },
  play: async (shown) => {
    await chooseAndWait(shown);
    await shown.userEvent.click(sendIn(shown));
    await says(shown, "That picture didn't send. Press Send to try again.");
    await expect(shown.canvas.getByRole("textbox")).toHaveValue(
      "Is this leaf healthy?",
    );
    await shown.userEvent.click(sendIn(shown));
    const message = { text: "Is this leaf healthy?", picture: "image/jpeg" };
    await expect(shown.args.onSent.mock.calls).toEqual([[message], [message]]);
    await expect(shown.canvas.queryByRole("img")).toBeNull();
  },
};

export const PastingAPicture: Story = {
  play: async (shown) => {
    const picture = await drawnPicture("copied.png");
    await expect(pasteInto(shown, picture, "Rain on Friday")).toBe(true);
    await expect(shown.canvas.getByRole("status").textContent).toBe("");
    await expect(pasteInto(shown, picture, "")).toBe(false);
    await says(shown, "Picture added");
  },
};

export const PasteButton: Story = {
  beforeEach: clipboardHolding(async () => [
    new ClipboardItem({
      "text/plain": new Blob(["A flower"], { type: "text/plain" }),
      "image/png": await drawnPicture("copied.png"),
    }),
  ]),
  play: async (shown) => {
    await shown.userEvent.click(
      shown.canvas.getByRole("button", { name: "Paste picture" }),
    );
    await says(shown, "Picture added");
  },
};

export const PasteButtonDenied: Story = {
  beforeEach: clipboardHolding(() =>
    Promise.reject(new DOMException("Not allowed", "NotAllowedError")),
  ),
  play: async (shown) => {
    await shown.userEvent.click(
      shown.canvas.getByRole("button", { name: "Paste picture" }),
    );
    await says(shown, "There's no picture to paste.");
    await shown.userEvent.click(
      shown.canvas.getByRole("button", { name: "Close this note" }),
    );
    await expect(shown.canvas.getByRole("status").textContent).toBe("");
  },
};

export const PhoneInLargestText: Story = {
  args: { draft: "Is this leaf healthy, or does it need more water?" },
  globals: { viewport: { value: "phone" }, textSize: "largest" },
  play: async (shown) => {
    await chooseAndWait(shown);
    await expect(window.innerWidth).toBe(390);
    await expect(document.documentElement.scrollWidth).toBe(390);
    const words = shown.canvas.getByRole("textbox").getBoundingClientRect();
    await expect(sendIn(shown).getBoundingClientRect().top).toBeGreaterThan(
      words.bottom - 1,
    );
    await expect(words.width).toBeGreaterThan(280);
  },
};
