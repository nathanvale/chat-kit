import type { AnyRoute } from "@tanstack/react-router";
import type { ComponentType } from "react";

type SourceScreen = {
  readonly update: (place: {
    readonly id: string;
    readonly path?: string;
    readonly getParentRoute: () => AnyRoute;
  }) => AnyRoute;
};

type SourceChat = {
  readonly chatScreen: SourceScreen;
  readonly welcomeScreen: SourceScreen;
  readonly savedChatScreen: SourceScreen;
  readonly ChatsList: ComponentType<Readonly<Record<string, unknown>>>;
  readonly emptyCard: Readonly<Record<string, unknown>>;
};

export function sourceChat(): SourceChat {
  throw new Error(
    "The page was built without the source chat. Repair: build it through src/build-side.ts, which replaces this file.",
  );
}
