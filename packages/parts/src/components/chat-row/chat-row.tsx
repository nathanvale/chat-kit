type ChatRowProps = {
  readonly title: string;
  readonly current: boolean;
  readonly onChoose: () => void;
};

export function ChatRow({ title, current, onChoose }: ChatRowProps) {
  return (
    <button
      type="button"
      aria-current={current ? "true" : undefined}
      className="side-row"
      onClick={onChoose}
    >
      {title}
    </button>
  );
}
