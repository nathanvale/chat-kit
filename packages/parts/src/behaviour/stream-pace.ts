export type RevealPace = {
  readonly shown: number;
  readonly rate: number;
  readonly at: number;
};

const revealRule = {
  slowest: 45,
  catchUpMilliseconds: 700,
  rateEaseMilliseconds: 250,
  endMilliseconds: 1200,
  frameMilliseconds: 16,
  blockLength: 160,
} as const;

export function newStreamTiming(at: number): RevealPace {
  return { shown: 0, rate: 0, at };
}

function drainRate(behind: number, now: number, endedAt: number | null) {
  if (endedAt === null) return 0;
  const left = Math.max(
    revealRule.frameMilliseconds,
    endedAt + revealRule.endMilliseconds - now,
  );
  return (behind * 1000) / left;
}

export function followStream(
  pace: RevealPace,
  arrived: number,
  now: number,
  endedAt: number | null,
): RevealPace {
  const elapsed = Math.max(0, now - pace.at);
  const behind = arrived - pace.shown;
  if (behind <= 0) return { shown: arrived, rate: 0, at: now };
  const wanted =
    revealRule.slowest + (behind * 1000) / revealRule.catchUpMilliseconds;
  const eased =
    pace.rate +
    (wanted - pace.rate) *
      Math.min(1, elapsed / revealRule.rateEaseMilliseconds);
  const rate = Math.max(
    eased,
    revealRule.slowest,
    drainRate(behind, now, endedAt),
  );
  return {
    shown: Math.min(arrived, pace.shown + (rate * elapsed) / 1000),
    rate,
    at: now,
  };
}

type Span = { readonly start: number; readonly end: number };

const emphasisPattern = /\*\*[^*\n]+\*\*|\*[^*\n]+\*/g;
const wordCharacter = /[\p{L}\p{N}]/u;

function emphasisSpans(text: string): Span[] {
  return [...text.matchAll(emphasisPattern)].map((found) => ({
    start: found.index,
    end: found.index + found[0].length,
  }));
}

function standsAlone(text: string, start: number, end: number): boolean {
  return (
    !wordCharacter.test(text.charAt(start - 1)) &&
    !wordCharacter.test(text.charAt(end))
  );
}

function phraseSpans(text: string, phrases: readonly string[]): Span[] {
  const lower = text.toLowerCase();
  const spans: Span[] = [];
  for (const phrase of phrases) {
    if (phrase.length === 0) continue;
    let start = lower.indexOf(phrase);
    while (start >= 0) {
      const end = start + phrase.length;
      if (standsAlone(lower, start, end)) spans.push({ start, end });
      start = lower.indexOf(phrase, start + 1);
    }
  }
  return spans;
}

function insideSpan(spans: readonly Span[], at: number): boolean {
  return spans.some((span) => span.start < at && at < span.end);
}

function revealCuts(
  text: string,
  phrases: readonly string[],
): readonly number[] {
  const spans = [...emphasisSpans(text), ...phraseSpans(text, phrases)];
  const cuts: number[] = [];
  for (let at = 1; at < text.length; at += 1) {
    const endsWord =
      /\s/.test(text.charAt(at)) && !/\s/.test(text.charAt(at - 1));
    if (endsWord && !insideSpan(spans, at)) cuts.push(at);
  }
  if (text.length > 0) cuts.push(text.length);
  return cuts;
}

function cutBefore(cuts: readonly number[], shown: number): number {
  let low = 0;
  let high = cuts.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((cuts[middle] ?? 0) <= shown) low = middle + 1;
    else high = middle;
  }
  return low === 0 ? 0 : (cuts[low - 1] ?? 0);
}

export function wordStream(
  text: string,
  phrases: readonly string[],
): { readonly cuts: readonly number[]; readonly blocks: readonly number[] } {
  const cuts = revealCuts(text, phrases);
  return { cuts, blocks: revealBlocks(cuts) };
}

function revealBlocks(cuts: readonly number[]): readonly number[] {
  const blocks: number[] = [];
  let last = 0;
  for (const cut of cuts) {
    if (cut - last >= revealRule.blockLength) {
      blocks.push(cut);
      last = cut;
    }
  }
  return blocks;
}

export type RevealShown = {
  readonly count: number;
  readonly cut: number | null;
};

export const allShown: RevealShown = {
  count: Number.POSITIVE_INFINITY,
  cut: null,
};

export type StreamText = { readonly text: string };

export function arrivedLength(fresh: readonly StreamText[]): number {
  return fresh.reduce((total, { text }) => total + text.length, 0);
}

export function streamView<Content extends StreamText>(
  fresh: readonly Content[],
  shown: number,
  cutsOf: (content: Content) => readonly number[],
): RevealShown {
  let offset = 0;
  for (const [index, content] of fresh.entries()) {
    const length = content.text.length;
    if (offset + length <= shown) {
      offset += length;
      continue;
    }
    const cut = cutBefore(cutsOf(content), shown - offset);
    return cut === 0 ? { count: index, cut: null } : { count: index + 1, cut };
  }
  return { count: fresh.length, cut: null };
}
