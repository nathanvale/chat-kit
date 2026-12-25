import { describe, expect, test } from "bun:test";
import {
  followStream,
  newStreamTiming,
  streamView,
  wordStream,
} from "../src/behaviour/stream-pace";

const rerun = "rerun: bun run --cwd packages/parts test stream-pace.test.ts";

const frame = 1000 / 60;
const endMilliseconds = 1200;
const blockLength = 160;
const cutsOf = (text: string, phrases: readonly string[] = []) =>
  wordStream(text, phrases).cuts;

type Arrival = { readonly at: number; readonly arrived: number };

type Run = {
  readonly shownAt: (at: number) => number;
  readonly behindAtArrivals: readonly number[];
  readonly largestFrame: number;
  readonly doneAt: number;
};

function replay(arrivals: readonly Arrival[], endedAt: number | null): Run {
  let pace = newStreamTiming(0);
  const shown: number[] = [];
  const behindAtArrivals: number[] = [];
  let largestFrame = 0;
  let doneAt = Number.POSITIVE_INFINITY;
  let arrived = 0;
  const last = arrivals.at(-1)?.arrived ?? 0;
  for (let step = 0; step * frame < 60_000; step += 1) {
    const now = step * frame;
    const reached = arrivals.filter((arrival) => arrival.at <= now).at(-1);
    if (reached !== undefined && reached.arrived !== arrived) {
      behindAtArrivals.push(arrived - pace.shown);
      arrived = reached.arrived;
    }
    const before = pace.shown;
    const ended = endedAt !== null && now >= endedAt ? endedAt : null;
    pace = followStream(pace, arrived, now, ended);
    largestFrame = Math.max(largestFrame, pace.shown - before);
    shown.push(pace.shown);
    if (pace.shown >= last && now >= (arrivals.at(-1)?.at ?? 0)) {
      doneAt = now;
      break;
    }
  }
  return {
    shownAt: (at) =>
      shown[Math.min(shown.length - 1, Math.floor(at / frame))] ?? 0,
    behindAtArrivals,
    largestFrame,
    doneAt,
  };
}

const longReply: readonly Arrival[] = [380, 420, 260, 510, 340, 450].map(
  (_, index, all) => ({
    at: 1500 + index * 1500,
    arrived: all.slice(0, index + 1).reduce((sum, each) => sum + each, 0),
  }),
);

describe("reveal pace", () => {
  test(`a whole paragraph eases in over frames, never in one jump (${rerun})`, () => {
    const run = replay([{ at: 500, arrived: 517 }], null);
    expect(run.shownAt(500 + frame * 2)).toBeLessThan(40);
    expect(run.largestFrame).toBeLessThan(15);
    expect(run.shownAt(1500)).toBeGreaterThan(300);
  });

  test(`a long reply never falls further behind as paragraphs arrive (${rerun})`, () => {
    const run = replay(longReply, null);
    const [, ...later] = run.behindAtArrivals;
    for (const behind of later) expect(behind).toBeLessThan(60);
  });

  test(`the reveal finishes soon after the stream ends (${rerun})`, () => {
    const endedAt = 4000;
    const run = replay([{ at: 4000, arrived: 2400 }], endedAt);
    expect(run.doneAt).toBeLessThanOrEqual(endedAt + endMilliseconds + frame);
  });

  test(`a long gap between frames catches up at once instead of lagging (${rerun})`, () => {
    const pace = followStream(newStreamTiming(0), 500, 10_000, null);
    expect(pace.shown).toBe(500);
  });

  test(`nothing is shown past what has arrived (${rerun})`, () => {
    let pace = newStreamTiming(0);
    for (let now = 0; now < 3000; now += frame) {
      pace = followStream(pace, 120, now, null);
      expect(pace.shown).toBeLessThanOrEqual(120);
    }
    expect(pace.shown).toBe(120);
  });
});

describe("reveal cuts", () => {
  test(`cuts land at word ends only (${rerun})`, () => {
    const text = "I found four seeds.";
    const cuts = cutsOf(text);
    expect(cuts.map((cut) => text.slice(0, cut))).toEqual([
      "I",
      "I found",
      "I found four",
      "I found four seeds.",
    ]);
  });

  test(`a cut never splits bold, italic or a project phrase (${rerun})`, () => {
    const text = "Try **Rain Garden** or *Dry Creek* by Pots of Mint today";
    const cuts = cutsOf(text, ["pots of mint"]);
    const shown = cuts.map((cut) => text.slice(0, cut));
    expect(shown).toContain("Try **Rain Garden**");
    expect(shown).toContain("Try **Rain Garden** or *Dry Creek*");
    for (const each of shown) {
      expect(each.split("**").length % 2).toBe(1);
      expect(each).not.toMatch(/Pots( of)?$/);
      expect(each.endsWith("*Dry")).toBe(false);
    }
  });

  test(`settled blocks are long enough to keep each frame's work small (${rerun})`, () => {
    const text = "word ".repeat(200).trim();
    const { blocks } = wordStream(text, []);
    let last = 0;
    for (const block of blocks) {
      expect(block - last).toBeGreaterThanOrEqual(blockLength);
      expect(block - last).toBeLessThan(blockLength + 6);
      last = block;
    }
  });
});

const words = (text: string) => ({ text });
const card = words("");

describe("reveal shown", () => {
  const fresh = [words("I looked for you."), card, words("Here.")];
  const wordsOf = ({ text }: { readonly text: string }) => cutsOf(text);

  test(`nothing shows before the first word is due (${rerun})`, () => {
    expect(streamView(fresh, 0.5, wordsOf)).toEqual({ count: 0, cut: null });
  });

  test(`a partly shown reply cuts at a word end (${rerun})`, () => {
    expect(streamView(fresh, 9, wordsOf)).toEqual({ count: 1, cut: 8 });
  });

  test(`a card or picture waits for the words before it, then shows whole (${rerun})`, () => {
    expect(streamView(fresh, 16, wordsOf).count).toBe(1);
    expect(streamView(fresh, 17, wordsOf)).toEqual({ count: 2, cut: null });
  });

  test(`everything shows once the pace reaches the end (${rerun})`, () => {
    expect(streamView(fresh, 22, wordsOf)).toEqual({ count: 3, cut: null });
  });
});
