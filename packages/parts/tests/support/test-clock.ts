import type { FakeConnectionClock } from "../../src";

export type TestClock = FakeConnectionClock & {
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
    after: (milliseconds, run) => {
      planned.push({ due: now + milliseconds, run });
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
