import { Fragment, type ReactNode } from "react";

type FormattedTextProps = {
  readonly text: string;
  readonly drawText?: ((text: string) => ReactNode) | undefined;
};

const plainText = (text: string): ReactNode => text;

export function FormattedText({
  text,
  drawText = plainText,
}: FormattedTextProps) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, index) => {
    const key = `${String(index)}-${part}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={key}>{drawText(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={key}>{drawText(part.slice(1, -1))}</em>;
    }
    return <Fragment key={key}>{drawText(part)}</Fragment>;
  });
}
