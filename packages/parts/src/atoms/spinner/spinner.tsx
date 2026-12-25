type SpinnerProps = { readonly size?: "text" | "large" };

export function Spinner({ size = "text" }: SpinnerProps) {
  return (
    <span
      className={size === "large" ? "spinner spinner-large" : "spinner"}
      aria-hidden="true"
    />
  );
}
