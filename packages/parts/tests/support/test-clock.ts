import type { Clock } from "../../src";

export type TestClock = Clock & {
  readonly advance: (milliseconds: number) => void;
  readonly waiting: () => number;
};

export function testClock(): TestClock {
  let now = 0;
  let planned: { readonly due: number; readonly run: () => void }[] = [];

  function nextDue(limit: number) {
    return planned
      .filter(({ due }) => due <= limit)
      .toSorted((a, b) => a.due - b.due)[0];
  }

  return {
    after: (milliseconds, run, signal) => {
      const plan = { due: now + milliseconds, run };
      planned.push(plan);
      signal?.addEventListener(
        "abort",
        () => {
          planned = planned.filter((each) => each !== plan);
        },
        { once: true },
      );
    },
    advance: (milliseconds) => {
      const limit = now + milliseconds;
      for (let next = nextDue(limit); next; next = nextDue(limit)) {
        const { due, run } = next;
        planned = planned.filter((each) => each !== next);
        now = due;
        run();
      }
      now = limit;
    },
    waiting: () => planned.length,
  };
}
