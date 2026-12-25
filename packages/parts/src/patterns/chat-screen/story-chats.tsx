import type {
  CardTurn,
  ChatMessage,
  ChatWords,
  Picture,
} from "../../behaviour/chat";
import type { OutgoingMessage } from "../../behaviour/connection";
import type {
  FakeChat,
  FakeConnectionOptions,
  ScriptedReply,
} from "../../behaviour/fake-connection";
import type { Idea } from "../../components/idea-card/idea-card";
import { fernIdea, herbIdea } from "../../components/idea-card/story-ideas";
import { IdeaCards } from "../../components/idea-cards/idea-cards";

export type GardenCard =
  | { readonly kind: "ideas"; readonly ideas: readonly Idea[] }
  | { readonly kind: "broken" }
  | { readonly kind: "from a later version" };

export const gardenWords: ChatWords = {
  name: "Garden helper",
  greeting: "Hello, what would you like to grow?",
  placeholder: "Ask about plants or the weather",
  working: "Having a look.",
  footnote:
    "Plants and weather can surprise you. Check the label before you plant.",
  waitingFor: (reason) => `Someone needs to answer before going on: ${reason}`,
};

export const gardenStarters = [
  "Plants for a shady corner",
  "Snacks for a long walk",
  "Will it rain this week?",
];

export const gardenPicture: Picture = {
  src: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#7d9a5b"/><circle cx="400" cy="300" r="140" fill="#e9c46a"/></svg>')}`,
  alt: "A yellow flower on green grass",
  width: 800,
  height: 600,
};

const twoIdeas: GardenCard = { kind: "ideas", ideas: [herbIdea, fernIdea] };

export function drawGardenCard(card: GardenCard, turn: CardTurn) {
  if (card.kind === "ideas") {
    return <IdeaCards ideas={card.ideas} turn={turn} label="Garden ideas" />;
  }
  if (card.kind === "broken") throw new Error("This card has no ideas.");
  return undefined;
}

export function spokenGardenCard(card: GardenCard): string {
  return card.kind === "ideas"
    ? `Ideas: ${card.ideas.map(({ title }) => title).join(", ")}.`
    : "";
}

export const shadeReply =
  "**Ferns** and **hostas** both like shade. Give them *plenty of water* in the first month, and keep the soil covered with leaf mulch so it stays cool.\n\nStart with three plants, then add more when you see which corner stays damp.";
const foodReply =
  "Try *mint*, **parsley** or salad leaves. Mint spreads, so keep it in a pot.";

const words = (id: string, text: string) =>
  ({ kind: "words", id, text }) as const;

export const asked = (id: string, text: string): ChatMessage<GardenCard> => ({
  kind: "asked",
  id,
  content: [words(`${id}-words`, text)],
});

export const replied = (id: string, text: string): ChatMessage<GardenCard> => ({
  kind: "reply",
  id,
  content: [words(`${id}-words`, text)],
});

const shadyYard = "What can I plant in a small shady yard?";

const shortTalk: readonly ChatMessage<GardenCard>[] = [
  asked("shade-1", shadyYard),
  replied("shade-2", shadeReply),
  asked("shade-3", "And something I can eat?"),
  replied("shade-4", foodReply),
];

export const longTalk: readonly ChatMessage<GardenCard>[] = Array.from(
  { length: 12 },
  (_, turn) => [
    asked(
      `long-${String(turn)}-asked`,
      `What do I do in week ${String(turn + 1)}?`,
    ),
    replied(`long-${String(turn)}-reply`, shadeReply),
  ],
).flat();

const talkWithCards: readonly ChatMessage<GardenCard>[] = [
  asked("cards-1", "Give me some ideas"),
  {
    kind: "reply",
    id: "cards-2",
    content: [
      words("cards-2-words", "Here are two ideas."),
      { kind: "card", id: "cards-2-ideas", card: twoIdeas },
    ],
  },
  {
    kind: "asked",
    id: "cards-3",
    content: [words("cards-3-words", fernIdea.send)],
    answer: { card: "cards-2-ideas", choice: fernIdea.id },
  },
  {
    kind: "reply",
    id: "cards-4",
    content: [
      words("cards-4-words", "Good choice. This is how it can look."),
      { kind: "picture", id: "cards-4-picture", picture: gardenPicture },
      {
        kind: "card",
        id: "cards-4-later",
        card: { kind: "from a later version" },
      },
      { kind: "card", id: "cards-4-broken", card: { kind: "broken" } },
      words("cards-4-end", "Tell me when you want to start."),
      { kind: "card", id: "cards-4-ideas", card: twoIdeas },
    ],
  },
];

const savedChats: readonly FakeChat<GardenCard>[] = [
  { session: "shade", title: shadyYard, messages: shortTalk },
  { session: "weeks", title: "What do I do in week 1?", messages: longTalk },
  { session: "ideas", title: "Give me some ideas", messages: talkWithCards },
];

function gardenReply({
  text,
  answer,
}: OutgoingMessage): ScriptedReply<GardenCard> {
  if (answer !== undefined) {
    return [
      { kind: "words", text: "Good choice. This is how it can look." },
      { kind: "picture", picture: gardenPicture },
    ];
  }
  if (/idea/iu.test(text)) {
    return [
      { kind: "step", text: "Picking two ideas." },
      { kind: "words", text: "Here are two ideas. Which one do you like?" },
      { kind: "card", card: twoIdeas },
    ];
  }
  if (/rain|weather/iu.test(text)) {
    return [
      { kind: "step", text: "Checking the weather." },
      {
        kind: "words",
        text: "It looks **dry** until Thursday, then a little rain. Water new plants in the evening.",
      },
    ];
  }
  if (/snack|eat/iu.test(text)) return [{ kind: "words", text: foodReply }];
  return [{ kind: "words", text: shadeReply }];
}

export const gardenChats: FakeConnectionOptions<GardenCard> = {
  replies: gardenReply,
  chats: savedChats,
};
