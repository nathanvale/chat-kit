import { type TextSize, textSizes } from "../../behaviour/text-size";

type TextSizeControlProps = {
  readonly textSize: TextSize;
  readonly onTextSize: (size: TextSize) => void;
};

export function TextSizeControl(props: TextSizeControlProps) {
  return (
    <div className="text-size" role="group" aria-label="Text size">
      {textSizes.map((size) => (
        <button
          key={size.value}
          type="button"
          aria-label={size.label}
          aria-pressed={props.textSize === size.value}
          onClick={() => props.onTextSize(size.value)}
        >
          A
        </button>
      ))}
    </div>
  );
}
