import { Component, type ReactNode } from "react";
import type { CardAnswer, CardChoice, CardTurn } from "../../behaviour/chat";
import { Notice } from "../../components/notice/notice";

export type DrawCard<Card> = (
  card: Card,
  turn: CardTurn,
) => ReactNode | undefined;

type ThreadCardProps<Card> = {
  readonly id: string;
  readonly card: Card;
  readonly choice: CardChoice;
  readonly busy: boolean;
  readonly arriving: boolean;
  readonly unknownCard?: string | undefined;
  readonly drawCard: DrawCard<Card>;
  readonly onAnswer: (text: string, answer: CardAnswer) => void;
};

type BoundaryProps = {
  readonly card: unknown;
  readonly instead: ReactNode;
  readonly children: ReactNode;
};
type BoundaryState = { readonly card: unknown; readonly failed: boolean };

class CardBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { card: this.props.card, failed: false };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    { card }: BoundaryProps,
    state: BoundaryState,
  ): BoundaryState | null {
    return card === state.card ? null : { card, failed: false };
  }

  override render() {
    return this.state.failed ? this.props.instead : this.props.children;
  }
}

function DrawnCard<Card>(
  props: ThreadCardProps<Card> & { readonly instead: ReactNode },
) {
  const { id, card, choice, busy, arriving } = props;
  const { drawCard, onAnswer, instead } = props;
  const drawn = drawCard(card, {
    id,
    choice,
    busy,
    arriving,
    choose: (chosen, text) => onAnswer(text, { card: id, choice: chosen }),
  });
  return drawn === undefined ? instead : drawn;
}

export function ThreadCard<Card>(props: ThreadCardProps<Card>) {
  const { unknownCard = "This part of the chat can't be shown here." } = props;
  const instead = <Notice text={unknownCard} />;
  return (
    <CardBoundary card={props.card} instead={instead}>
      <DrawnCard {...props} instead={instead} />
    </CardBoundary>
  );
}
