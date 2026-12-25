import type { ReactNode } from "react";

type SkeletonLinesProps = {
  readonly tag: "div" | "ul";
  readonly className: string;
  readonly children: ReactNode;
};

export function SkeletonLines({
  tag: Tag,
  className,
  children,
}: SkeletonLinesProps) {
  return (
    <Tag
      className={`${className} skeleton`}
      aria-busy="true"
      aria-hidden="true"
      inert
    >
      {children}
    </Tag>
  );
}
