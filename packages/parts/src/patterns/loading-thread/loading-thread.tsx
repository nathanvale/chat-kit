import type { ComponentProps } from "react";
import { SkeletonLines } from "../../atoms/skeleton-line/skeleton-line";
import { MessageBox } from "../../components/message-box/message-box";

type LoadingThreadProps = {
  readonly asked?: string | undefined;
  readonly reply?: string | undefined;
  readonly box: ComponentProps<typeof MessageBox>;
};

const askedShape = "A question asked before";
const replyShape =
  "A reply that runs over a few lines, the way a real answer does when it lists the things that were found along the way.";

export function LoadingThread({
  asked = askedShape,
  reply = replyShape,
  box,
}: LoadingThreadProps) {
  return (
    <>
      <section aria-label="Chat" className="thread">
        <SkeletonLines tag="div" className="messages column">
          <p className="asked">{asked}</p>
          <p className="said">{reply}</p>
        </SkeletonLines>
      </section>
      <div className="dock column">
        <MessageBox {...box} />
      </div>
    </>
  );
}
