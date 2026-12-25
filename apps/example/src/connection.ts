import {
  fakeConnection,
  type OutgoingMessage,
  type ScriptedReply,
} from "@repo/parts";
import type { ExampleCard } from "./cards";
import { ideas } from "./ideas";

type Reply = ScriptedReply<ExampleCard>;

const moreQuestions = [
  "When do I start?",
  "How often do I water?",
  "Show me other ideas",
];

const threeIdeas: Reply = [
  { kind: "step", text: "Picking three ideas." },
  { kind: "words", text: "Here are **three easy ones**. Which do you like?" },
  { kind: "card", card: { kind: "ideas", ideas } },
];

function saying(text: string): Reply {
  return [
    { kind: "words", text },
    { kind: "card", card: { kind: "replies", replies: moreQuestions } },
  ];
}

function chosenReply(choice: string): Reply | undefined {
  const idea = ideas.find(({ id }) => id === choice);
  if (idea === undefined) return undefined;
  const { title, detail, picture } = idea;
  return [
    {
      kind: "words",
      text: "Good choice. This is what you can look forward to.",
    },
    { kind: "card", card: { kind: "picture", title, detail, picture } },
    ...saying("What would you like to know next?"),
  ];
}

function replyTo({ text, picture, answer }: OutgoingMessage): Reply {
  const chosen = answer === undefined ? undefined : chosenReply(answer.choice);
  if (chosen !== undefined) return chosen;
  if (picture !== undefined) {
    return saying(
      "Thank you for the picture. I am only an example, so I cannot look at it, but it stays in this chat.",
    );
  }
  if (/water/iu.test(text)) {
    return saying(
      "Push a finger into the soil. If it feels **dry**, water it.",
    );
  }
  if (/start|when/iu.test(text)) {
    return saying("Start in *spring*, once the nights stay warm.");
  }
  if (/shade/iu.test(text)) {
    return saying("Mint, ferns and salad leaves are all happy in the shade.");
  }
  return threeIdeas;
}

export const connection = fakeConnection<ExampleCard>({ replies: replyTo });
