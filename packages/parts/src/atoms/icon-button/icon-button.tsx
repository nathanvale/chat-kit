import type { ComponentProps } from "react";

type IconButtonProps = Omit<ComponentProps<"button">, "aria-label" | "type"> & {
  readonly label: string;
};

export function IconButton({ label, className, ...button }: IconButtonProps) {
  return (
    <button
      {...button}
      type="button"
      className={
        className === undefined ? "icon-button" : `icon-button ${className}`
      }
      aria-label={label}
    />
  );
}
