import type { ChatSnapshot, SavedChat } from "@repo/parts";

export type Snapshot = ChatSnapshot<never>;
export type SceneMessage = Snapshot["messages"][number];

export type Scene = {
  readonly list: "read" | "loading";
  readonly saved: readonly SavedChat[];
  readonly open: string | null;
  readonly snapshots: readonly Snapshot[];
  readonly sending: "never answers" | "fails";
};

const openSession = "garden-plan";

const fewChats: readonly SavedChat[] = [
  { session: openSession, title: "What can I plant in a small shady yard?" },
  { session: "rain-week", title: "Will it rain this week?" },
  { session: "snack-box", title: "Snacks for a long walk" },
];

const chatTopics = [
  "Tomatoes on a windy balcony",
  "A picnic when the forecast changes every hour of the afternoon",
  "Oat biscuits",
  "When to prune the lemon tree",
  "Frost tonight?",
];

const manyChats: readonly SavedChat[] = [
  ...fewChats,
  ...Array.from({ length: 35 }, (_, index) => ({
    session: `older-${String(index + 1)}`,
    title: `${chatTopics[index % chatTopics.length] ?? ""} ${String(index + 1)}`,
  })),
];

function asked(id: string, text: string): SceneMessage {
  return { kind: "asked", id, content: [{ kind: "words", id, text }] };
}

function reply(id: string, text: string): SceneMessage {
  return { kind: "reply", id, content: [{ kind: "words", id, text }] };
}

const shortTalk = [
  asked("asked-1", "What can I plant in a small shady yard?"),
  reply(
    "said-1",
    "**Ferns** and **hostas** both like shade. Give them *plenty of water* in the first month, and keep the soil covered with leaf mulch so it stays cool.\n\nStart with three plants, then add more when you see which corner stays damp.",
  ),
  asked("asked-2", "And something I can eat?"),
  reply(
    "said-2",
    "Try *mint*, **parsley** or salad leaves. Mint spreads, so keep it in a pot.",
  ),
];

const longTalk = Array.from({ length: 14 }, (_, index) => {
  const turn = String(index + 1);
  return [
    asked(
      `long-asked-${turn}`,
      `What should I do in the garden in week ${turn}?`,
    ),
    reply(
      `long-said-${turn}`,
      `In week ${turn}, walk around the beds first and **look for dry soil**. Water early in the day, before the sun is high, and leave the leaves dry.\n\nThen pick one small job, such as tying up the beans or clearing the path, and *stop when it is done*. The rest can wait for next week.`,
    ),
  ];
}).flat();

const longReply = Array.from(
  { length: 8 },
  (_, index) =>
    `Step ${String(index + 1)} is to loosen the soil, mix in some **old compost**, and wait a day before planting so the ground can *settle again*.`,
).join(" ");

function quiet(messages: readonly SceneMessage[]): Snapshot {
  return { state: "idle", waitingFor: null, step: null, messages };
}

function working(
  messages: readonly SceneMessage[],
  step: string | null = null,
): Snapshot {
  return { state: "working", waitingFor: null, step, messages };
}

const openChat = {
  list: "read",
  saved: fewChats,
  open: openSession,
  snapshots: [quiet(shortTalk)],
  sending: "never answers",
} as const satisfies Scene;

const newChat = { ...openChat, open: null, snapshots: [] } as const;

const longChat = { ...openChat, snapshots: [quiet(longTalk)] } as const;

const nextQuestion = asked("asked-3", "How do I get the soil ready?");

export const scenes = {
  empty: newChat,
  "loading-thread": { ...openChat, snapshots: [quiet([])] },
  "short-talk": openChat,
  writing: openChat,
  sending: openChat,
  "first-send": newChat,
  "working-step": {
    ...openChat,
    snapshots: [
      working([...shortTalk, nextQuestion], "Checking the weather for you."),
    ],
  },
  streaming: {
    ...openChat,
    snapshots: [
      working([...shortTalk, nextQuestion]),
      working([...shortTalk, nextQuestion, reply("said-3", longReply)]),
    ],
  },
  failed: { ...openChat, sending: "fails" },
  "waiting-for-a-person": {
    ...openChat,
    snapshots: [
      {
        ...quiet([...shortTalk, nextQuestion]),
        state: "waiting",
        waitingFor: "Is the side gate open on Friday?",
      },
    ],
  },
  "long-at-the-end": longChat,
  "long-scrolled-up": longChat,
  "long-with-a-new-reply": {
    ...longChat,
    snapshots: [
      quiet(longTalk),
      quiet([
        ...longTalk,
        reply(
          "long-said-new",
          "One more thing: **bring the pots in** tonight.",
        ),
      ]),
    ],
  },
  "drawer-open": openChat,
  "many-chats": { ...openChat, saved: manyChats },
  "loading-list": { ...newChat, list: "loading", saved: [] },
} as const satisfies Record<string, Scene>;

export type SceneName = keyof typeof scenes;

function isSceneName(name: string): name is SceneName {
  return Object.hasOwn(scenes, name);
}

export const sceneNames = Object.keys(scenes).filter(isSceneName);

export function sceneNamed(name: string | null): SceneName {
  if (name !== null && isSceneName(name)) return name;
  throw new Error(
    `No scene is named ${String(name)}. Repair: use a name from src/scenes.ts.`,
  );
}
