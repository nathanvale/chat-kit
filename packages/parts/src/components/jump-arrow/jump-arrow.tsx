import { JumpIcon } from "../../atoms/icon/icon";

type JumpArrowProps = {
  readonly fresh: boolean;
  readonly onJump: () => void;
};

export function JumpArrow({ fresh, onJump }: JumpArrowProps) {
  return (
    <button
      type="button"
      className="jump-to-latest"
      data-fresh={fresh}
      aria-label={
        fresh ? "Jump to the new reply" : "Jump to the latest message"
      }
      onClick={(event) => {
        onJump();
        event.currentTarget
          .closest(".dock")
          ?.querySelector("textarea")
          ?.focus({ preventScroll: true });
      }}
    >
      <JumpIcon />
    </button>
  );
}
