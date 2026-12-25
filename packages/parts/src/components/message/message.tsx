import { memo, type ReactNode } from "react";
import { FormattedText } from "../../atoms/formatted-text/formatted-text";
import type { Picture } from "../../behaviour/chat";
import { MessagePicture } from "./message-picture";

type DrawText = (text: string, messageId: string) => ReactNode;

type AskedProps = {
  readonly kind: "asked";
  readonly text: string;
  readonly picture?: Picture | undefined;
  readonly sending?: boolean | undefined;
};

type ReplyProps = {
  readonly kind: "reply";
  readonly id: string;
  readonly text: string;
  readonly drawText?: DrawText | undefined;
  readonly paced?: boolean | undefined;
  readonly arriving?:
    | { readonly blocks: readonly number[]; readonly cut: number }
    | undefined;
};

type ReplyPieceProps = Pick<ReplyProps, "id" | "text" | "drawText"> & {
  readonly start: number;
  readonly end: number;
};

function ReplyPiece({ id, text, drawText, start, end }: ReplyPieceProps) {
  return (
    <FormattedText
      text={text.slice(start, end)}
      drawText={
        drawText === undefined ? undefined : (piece) => drawText(piece, id)
      }
    />
  );
}

const SettledPiece = memo(ReplyPiece);

function ArrivingReply({
  blocks,
  cut,
  ...reply
}: Pick<ReplyProps, "id" | "text" | "drawText"> &
  NonNullable<ReplyProps["arriving"]>) {
  const starts = [0];
  for (const block of blocks) {
    if (block > cut) break;
    starts.push(block);
  }
  return (
    <p className="said" data-revealing="" aria-busy="true">
      {starts.slice(1).map((end, index) => (
        <SettledPiece
          key={end}
          {...reply}
          start={starts[index] ?? 0}
          end={end}
        />
      ))}
      <ReplyPiece {...reply} start={starts.at(-1) ?? 0} end={cut} />
    </p>
  );
}

export function Message(props: AskedProps | ReplyProps) {
  if (props.kind === "asked") {
    return (
      <p className="asked" data-sending={props.sending === true}>
        {props.picture === undefined ? null : (
          <MessagePicture picture={props.picture} />
        )}
        {props.text}
      </p>
    );
  }
  const { id, text, drawText, arriving } = props;
  if (arriving !== undefined) {
    return (
      <ArrivingReply id={id} text={text} drawText={drawText} {...arriving} />
    );
  }
  return (
    <p className="said" data-paced={props.paced === true ? "" : undefined}>
      <ReplyPiece
        id={id}
        text={text}
        drawText={drawText}
        start={0}
        end={text.length}
      />
    </p>
  );
}
