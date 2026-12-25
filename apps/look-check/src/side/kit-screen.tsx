import type { ChatConnection, ChatWords } from "@repo/parts";
import type { ReactNode } from "react";

type KitScreenProps = {
  readonly words: ChatWords;
  readonly starters: readonly string[];
  readonly connection: ChatConnection<never>;
  readonly drawCard: () => undefined;
  readonly storageKey: string;
  readonly aboveList: ReactNode;
  readonly belowList: ReactNode;
};

export function KitScreen({ words }: KitScreenProps): ReactNode {
  throw new Error(
    `The kit has no chat screen yet, so ${words.name} cannot be drawn. Repair: draw ChatScreen from @repo/parts in src/side/kit.tsx and delete src/side/kit-screen.tsx.`,
  );
}
