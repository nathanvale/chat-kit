import type { ChatConnection } from "@repo/parts";
import type { ReactNode } from "react";

type SideProps = {
  readonly connection: ChatConnection<never>;
  readonly list: "read" | "loading";
  readonly open: string | null;
  readonly textSize: string;
};

export type Side = (props: SideProps) => ReactNode;
