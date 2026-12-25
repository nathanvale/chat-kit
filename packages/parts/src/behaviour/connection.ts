import type { CardAnswer, Chat, ChatMessage } from "./chat";

export type SavedChat = { readonly session: string; readonly title: string };

export type ChatSnapshot<Card> = Pick<
  Chat<Card>,
  "state" | "waitingFor" | "step"
> & { readonly messages: readonly ChatMessage<Card>[] };

export type OutgoingMessage = {
  readonly text: string;
  readonly picture?: File;
  readonly answer?: CardAnswer;
};

export type ChatConnection<Card> = {
  readonly listChats: () => Promise<readonly SavedChat[]>;
  readonly startChat: () => Promise<string>;
  readonly sendMessage: (
    session: string,
    message: OutgoingMessage,
  ) => Promise<void>;
  readonly followChat: (
    session: string,
    signal: AbortSignal,
  ) => AsyncIterable<ChatSnapshot<Card>>;
};
