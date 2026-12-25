type WorkingLineProps = {
  readonly text: string;
  readonly step: string | null;
  readonly working: boolean;
  readonly quiet: boolean;
};

export function WorkingLine({ text, step, working, quiet }: WorkingLineProps) {
  const line = (step ?? text).replace(/\.$/, "");
  return (
    <p key={line} className="working" data-quiet={quiet || !working}>
      {line}
      <span>.</span>
      <span>.</span>
      <span>.</span>
    </p>
  );
}
