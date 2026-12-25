import { useEffect, useRef, useState } from "react";
import type { CardTurn } from "../../behaviour/chat";
import { type Idea, IdeaCard, type IdeaState } from "../idea-card/idea-card";

type IdeaCardsProps = {
  readonly ideas: readonly Idea[];
  readonly turn: CardTurn;
  readonly label?: string;
};

function useChosenOnce(turn: CardTurn) {
  const [chosenHere, setChosenHere] = useState<Idea | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!turn.busy) return;
    return () => {
      sent.current = false;
      setChosenHere(null);
    };
  }, [turn.busy]);

  function choose(idea: Idea) {
    if (sent.current) return;
    sent.current = true;
    setChosenHere(idea);
    turn.choose(idea.id, idea.send);
  }

  return { chosenHere, choose };
}

function ideaState(
  id: string,
  chosen: string | null,
  turn: CardTurn,
): IdeaState {
  if (turn.choice.state === "past") return "quiet";
  if (chosen !== null) return chosen === id ? "chosen" : "quiet";
  return turn.busy ? "busy" : "offered";
}

export function IdeaCards({
  ideas,
  turn,
  label = "Ideas to choose from",
}: IdeaCardsProps) {
  const { choice } = turn;
  const [fresh] = useState(choice.state === "open");
  const { chosenHere, choose } = useChosenOnce(turn);
  const chosen =
    choice.state === "chosen" ? choice.choice : (chosenHere?.id ?? null);
  return (
    <div className="idea-set">
      <ul
        className="idea-cards"
        role="list"
        aria-label={label}
        data-fresh={fresh}
      >
        {ideas.map((idea) => (
          <IdeaCard
            key={idea.id}
            idea={idea}
            state={ideaState(idea.id, chosen, turn)}
            onChoose={() => choose(idea)}
          />
        ))}
      </ul>
      <p className="sr-only" role="status">
        {chosenHere === null ? "" : `You chose ${chosenHere.title}.`}
      </p>
    </div>
  );
}
