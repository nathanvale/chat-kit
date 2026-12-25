import type { ComponentProps } from "react";

const classNames = {
  main: "pill pill-primary",
  quiet: "pill pill-quiet",
} as const;

type PillButtonProps = Omit<ComponentProps<"button">, "className"> & {
  readonly emphasis?: keyof typeof classNames;
};

export function PillButton({
  emphasis = "main",
  type = "button",
  ...button
}: PillButtonProps) {
  return <button {...button} type={type} className={classNames[emphasis]} />;
}
