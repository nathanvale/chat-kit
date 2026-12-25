import type { ComponentProps, ReactNode } from "react";
import { MessageBox } from "../../components/message-box/message-box";
import { QuickReplies } from "../../components/quick-replies/quick-replies";

type WelcomeProps = {
  readonly greeting: string;
  readonly intro?: ReactNode;
  readonly ideas: readonly string[];
  readonly onAsk: (text: string) => void;
  readonly box: ComponentProps<typeof MessageBox>;
};

export function Welcome({ greeting, intro, ideas, onAsk, box }: WelcomeProps) {
  const introShown = intro !== undefined && intro !== null;
  return (
    <div className="welcome column">
      {intro}
      <h2>{greeting}</h2>
      <MessageBox {...box} />
      {ideas.length === 0 ? null : (
        <QuickReplies
          replies={ideas}
          label="Ideas to try"
          hidden={introShown}
          busy={box.busy}
          onSend={onAsk}
        />
      )}
    </div>
  );
}
