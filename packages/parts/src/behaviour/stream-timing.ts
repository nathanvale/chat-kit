import { useEffect, useRef, useState } from "react";
import type { ChatMessage, MessageContent } from "./chat";
import {
  allShown,
  arrivedLength,
  followStream,
  newStreamTiming,
  type RevealPace,
  type RevealShown,
  type StreamText,
  streamView,
  wordStream,
} from "./stream-pace";

type TimedContent<Card> = {
  readonly id: string;
  readonly kind: MessageContent<Card>["kind"] | "problem";
  readonly text: string;
  readonly message: ChatMessage<Card>;
};

function timedContent<Card>(
  messages: readonly ChatMessage<Card>[],
): readonly TimedContent<Card>[] {
  return messages.flatMap((message): readonly TimedContent<Card>[] =>
    message.kind === "problem"
      ? [{ id: message.id, kind: "problem", text: "", message }]
      : message.content.map((content) => ({
          id: content.id,
          kind: content.kind,
          text: content.kind === "words" ? content.text : "",
          message,
        })),
  );
}

type RevealClock = {
  readonly now: () => number;
  readonly frame: (run: () => void) => () => void;
  readonly still: () => boolean;
};

const revealClock: RevealClock = {
  now: () => performance.now(),
  frame: (run) => {
    const id = window.requestAnimationFrame(run);
    return () => {
      window.cancelAnimationFrame(id);
    };
  },
  still: () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
};

type RevealedText = {
  readonly text: string;
  readonly cuts: readonly number[];
  readonly blocks: readonly number[];
};

type WordsContent = Extract<MessageContent<never>, { readonly kind: "words" }>;

type ReplyReveal<Card> = {
  readonly shown: RevealShown;
  readonly fresh: ReadonlyMap<string, number>;
  readonly paced: ReadonlySet<string>;
  readonly arrived: ReadonlySet<string>;
  readonly textOf: (
    words: WordsContent,
    message: ChatMessage<Card>,
  ) => RevealedText;
};

function sameShown(a: RevealShown, b: RevealShown): boolean {
  return a.count === b.count && a.cut === b.cut;
}

type RevealSeen = {
  readonly place: string;
  readonly known: ReadonlySet<string>;
  readonly arrived: ReadonlySet<string>;
  readonly shown: number;
  readonly loaded: boolean;
};

type Identified = { readonly id: string };

function seenAt(
  place: string,
  contents: readonly Identified[],
  loaded: boolean,
): RevealSeen {
  return {
    place,
    known: new Set(contents.map(({ id }) => id)),
    arrived: new Set(),
    shown: 0,
    loaded,
  };
}

function withKnown(
  seen: RevealSeen,
  contents: readonly Identified[],
  loaded = seen.loaded,
): RevealSeen {
  return {
    ...seen,
    known: new Set([...seen.known, ...contents.map(({ id }) => id)]),
    shown: 0,
    loaded,
  };
}

function withArrived(
  seen: RevealSeen,
  contents: readonly Identified[],
): RevealSeen {
  return {
    ...withKnown(seen, contents),
    arrived: new Set([...seen.arrived, ...contents.map(({ id }) => id)]),
  };
}

const revealedTexts = new Map<string, RevealedText>();

function revealedText(
  { id, text }: Identified & StreamText,
  phrases: () => readonly string[],
): RevealedText {
  const kept = revealedTexts.get(id);
  if (kept?.text === text) return kept;
  const made = { text, ...wordStream(text, phrases()) };
  revealedTexts.set(id, made);
  return made;
}

function shouldShowAtOnce<Card>(
  unseen: readonly TimedContent<Card>[],
  firstHistory: boolean,
  still: () => boolean,
): boolean {
  if (unseen.length === 0) return false;
  return (
    firstHistory ||
    unseen.some(({ message }) => message.kind === "asked") ||
    still()
  );
}

function advanceSeen<Card>(
  now: RevealSeen,
  unseen: readonly TimedContent<Card>[],
  atOnce: boolean,
  firstHistory: boolean,
): RevealSeen {
  if (atOnce && unseen.length > 0) {
    return withKnown(now, unseen, now.loaded || firstHistory);
  }
  return firstHistory && !now.loaded ? { ...now, loaded: true } : now;
}

export function useStreamTiming<Card>(
  messages: readonly ChatMessage<Card>[],
  place: string,
  ended: boolean,
  phrasesOf: (message: ChatMessage<Card>) => readonly string[],
  clock: RevealClock = revealClock,
  savedHistory = false,
): ReplyReveal<Card> {
  const contents = timedContent(messages);
  const [stored, setSeen] = useState(() =>
    seenAt(place, contents, savedHistory),
  );
  const [paced, setPaced] = useState<ReadonlySet<string>>(() => new Set());
  const seen =
    stored.place === place ? stored : seenAt(place, contents, savedHistory);
  if (seen !== stored) setSeen(seen);
  const unseen = contents.filter(({ id }) => !seen.known.has(id));
  const firstHistory = savedHistory && !seen.loaded;
  const atOnce = shouldShowAtOnce(unseen, firstHistory, clock.still);
  const fresh = atOnce ? [] : unseen;
  const pace = useRef<RevealPace | null>(null);
  const endedAt = useRef<number | null>(null);
  const latest = useRef(fresh);

  const textOf = (
    content: Identified & StreamText,
    message: ChatMessage<Card>,
  ) => revealedText(content, () => phrasesOf(message));
  const cutsOf = (content: TimedContent<Card>) =>
    textOf(content, content.message).cuts;

  const arrived = arrivedLength(fresh);
  const shown =
    fresh.length === 0 ? allShown : streamView(fresh, seen.shown, cutsOf);

  useEffect(() => {
    if ((atOnce && unseen.length > 0) || firstHistory) {
      setSeen((now) => advanceSeen(now, unseen, atOnce, firstHistory));
    }
  });

  useEffect(() => {
    latest.current = fresh;
  });

  useEffect(() => {
    endedAt.current = ended ? clock.now() : null;
  }, [ended]);

  useEffect(() => {
    if (latest.current.length === 0) {
      pace.current = null;
      return;
    }
    let cancel: () => void;
    let lastShown = streamView(
      latest.current,
      pace.current?.shown ?? 0,
      cutsOf,
    );
    const run = () => {
      const now = clock.now();
      const current = latest.current;
      const total = arrivedLength(current);
      pace.current = followStream(
        pace.current ?? newStreamTiming(now),
        total,
        now,
        endedAt.current,
      );
      if (pace.current.shown >= total) {
        pace.current = null;
        setPaced((all) => new Set([...all, ...wordsIds(current)]));
        setSeen((now) => withArrived(now, current));
        return;
      }
      const reached = pace.current.shown;
      const next = streamView(current, reached, cutsOf);
      if (!sameShown(next, lastShown)) {
        lastShown = next;
        setSeen((now) => ({ ...now, shown: reached }));
      }
      cancel = clock.frame(run);
    };
    pace.current ??= newStreamTiming(clock.now());
    cancel = clock.frame(run);
    return () => {
      cancel();
    };
  }, [fresh.length, arrived, ended, place]);

  return {
    shown,
    fresh: new Map(fresh.map(({ id }, index) => [id, index])),
    paced,
    arrived: new Set([...seen.arrived, ...fresh.map(({ id }) => id)]),
    textOf,
  };
}

function wordsIds<Card>(contents: readonly TimedContent<Card>[]): string[] {
  return contents.filter(({ kind }) => kind === "words").map(({ id }) => id);
}
