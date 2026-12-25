export async function drawnPicture(
  name: string,
  colour = "#7d9a5b",
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = 80;
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("This browser cannot draw a picture.");
  context.fillStyle = colour;
  context.fillRect(0, 0, 120, 80);
  context.fillStyle = "#e9c46a";
  context.beginPath();
  context.arc(60, 40, 22, 0, Math.PI * 2);
  context.fill();
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  if (blob === null) throw new Error("This browser cannot save a picture.");
  return new File([blob], name, { type: "image/png" });
}

export const clipboardHolding =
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
