import type { SceneMessage, Snapshot } from "../scenes";

type SourceMessage = {
  readonly kind: "asked" | "said" | "problem";
  readonly id: string;
  readonly text: string;
};

function sourceMessages(message: SceneMessage): readonly SourceMessage[] {
  if (message.kind === "problem") return [message];
  const kind = message.kind === "asked" ? "asked" : "said";
  return message.content.map((content) => {
    if (content.kind !== "words") {
      throw new Error(
        `The source chat cannot draw a ${content.kind}. Repair: use only words in src/scenes.ts, or draw that scene on the kit side alone.`,
      );
    }
    return { kind, id: content.id, text: content.text };
  });
}

export function sourceSnapshot({ messages, ...rest }: Snapshot) {
  return { ...rest, messages: messages.flatMap(sourceMessages) };
}
