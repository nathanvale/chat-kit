import {
  type CardTurn,
  type Idea,
  IdeaCards,
  type Picture,
  PictureCard,
  QuickReplies,
} from "@repo/parts";

export type ExampleCard =
  | { readonly kind: "ideas"; readonly ideas: readonly Idea[] }
  | {
      readonly kind: "picture";
      readonly title: string;
      readonly detail: string;
      readonly picture: Picture;
    }
  | { readonly kind: "replies"; readonly replies: readonly string[] };

export function drawCard(card: ExampleCard, turn: CardTurn) {
  switch (card.kind) {
    case "ideas":
      return <IdeaCards ideas={card.ideas} turn={turn} />;
    case "picture":
      return (
        <PictureCard
          picture={card.picture}
          title={card.title}
          detail={card.detail}
          actions={[]}
        />
      );
    case "replies":
      return turn.choice.state === "open" ? (
        <QuickReplies
          replies={card.replies}
          label="Quick replies"
          busy={turn.busy}
          onSend={(reply) => turn.choose(reply, reply)}
        />
      ) : null;
    default:
      return undefined;
  }
}

export function spokenCard(card: ExampleCard): string {
  if (card.kind === "ideas") {
    return `Ideas: ${card.ideas.map(({ title }) => title).join(", ")}.`;
  }
  return card.kind === "picture" ? `${card.title}. ${card.detail}` : "";
}
