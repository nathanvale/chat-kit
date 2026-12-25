export type Picture = {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
};

export type MessageContent<Card> =
  | { readonly kind: "words"; readonly id: string; readonly text: string }
  | { readonly kind: "picture"; readonly id: string; readonly picture: Picture }
  | { readonly kind: "card"; readonly id: string; readonly card: Card };

export type CardAnswer = { readonly card: string; readonly choice: string };

export type ChatMessage<Card> =
  | {
      readonly kind: "asked";
      readonly id: string;
      readonly content: readonly MessageContent<Card>[];
      readonly answer?: CardAnswer;
      readonly sending?: boolean;
    }
  | {
      readonly kind: "reply";
      readonly id: string;
      readonly content: readonly MessageContent<Card>[];
    }
  | { readonly kind: "problem"; readonly id: string; readonly text: string };

type ProblemMessage = Extract<ChatMessage<never>, { readonly kind: "problem" }>;

type Sending = {
  readonly id: string;
  readonly text: string;
  readonly after: number;
  readonly picture?: Picture;
  readonly answer?: CardAnswer;
};

export type Chat<Card> = {
  readonly id: string;
  readonly session: string | null;
  readonly state: string;
  readonly waitingFor: string | null;
  readonly step: string | null;
  readonly title: string;
  readonly messages: readonly ChatMessage<Card>[];
  readonly sending: Sending | null;
  readonly failure: ProblemMessage | null;
};

export type ChatWords = {
  readonly name: string;
  readonly greeting: string;
  readonly placeholder: string;
  readonly working: string;
  readonly footnote: string;
  readonly waitingFor?: (reason: string) => string;
  readonly loadingAsked?: string;
  readonly loadingReply?: string;
  readonly unknownCard?: string;
};

export type CardChoice =
  | { readonly state: "open" }
  | { readonly state: "chosen"; readonly choice: string }
  | { readonly state: "past" };

export type CardTurn = {
  readonly id: string;
  readonly choice: CardChoice;
  readonly busy: boolean;
  readonly choose: (choice: string, text: string) => void;
};
