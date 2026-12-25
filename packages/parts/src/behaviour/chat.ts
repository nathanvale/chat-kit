export type Picture = { readonly src: string; readonly alt: string };

export type ChatMessage<Card> =
  | {
      readonly kind: "asked";
      readonly id: string;
      readonly text: string;
      readonly sending?: boolean;
      readonly picture?: Picture;
    }
  | { readonly kind: "said"; readonly id: string; readonly text: string }
  | { readonly kind: "card"; readonly id: string; readonly card: Card }
  | { readonly kind: "problem"; readonly id: string; readonly text: string };

type ProblemMessage = {
  readonly kind: "problem";
  readonly id: string;
  readonly text: string;
};

type Sending = {
  readonly id: string;
  readonly text: string;
  readonly after: number;
  readonly picture?: Picture;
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
  readonly loadingSaid?: string;
  readonly spokenCard?: string;
};

export type CardTurn = {
  readonly id: string;
  readonly answer: string | null;
  readonly busy: boolean;
  readonly send: (text: string) => void;
};
