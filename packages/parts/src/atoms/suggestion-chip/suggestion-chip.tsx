type SuggestionChipProps = {
  readonly text: string;
  readonly busy: boolean;
  readonly onAsk: (text: string) => void;
};

export function SuggestionChip({ text, busy, onAsk }: SuggestionChipProps) {
  return (
    <button
      type="button"
      className="idea"
      aria-disabled={busy}
      onClick={() => onAsk(text)}
    >
      {text}
    </button>
  );
}
