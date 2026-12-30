import type { CardAnswer, Chat, ChatMessage, Picture } from "./chat";

export type SavedChat = { readonly session: string; readonly title: string };

export type ChatSnapshot<Card> = Pick<
  Chat<Card>,
  "state" | "waitingFor" | "step"
> & { readonly messages: readonly ChatMessage<Card>[] };

export type OutgoingPicture = Required<Omit<Picture, "src">> & {
  readonly file: File;
};

export type OutgoingMessage = {
  readonly id: string;
  readonly text: string;
  readonly picture?: OutgoingPicture;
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
  ) => AsyncIterable<ChatSnapshot<Card> | "missing">;
};
