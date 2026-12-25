import { SuggestionChip } from "../../atoms/suggestion-chip/suggestion-chip";

type QuickRepliesProps = {
  readonly replies: readonly string[];
  readonly label: string;
  readonly hidden?: boolean;
  readonly busy: boolean;
  readonly onSend: (text: string) => void;
};

export function QuickReplies({
  replies,
  label,
  hidden = false,
  busy,
  onSend,
}: QuickRepliesProps) {
  return (
    <ul className="ideas" aria-label={label} hidden={hidden}>
      {replies.map((reply) => (
        <li key={reply}>
          <SuggestionChip
            text={reply}
            busy={busy}
            onAsk={(text) => {
              if (!busy) onSend(text);
            }}
          />
        </li>
      ))}
    </ul>
  );
}
