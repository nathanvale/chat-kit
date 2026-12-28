import { afterAll, beforeAll, describe, expect, jest, test } from "bun:test";
import { type ChatConnection, type ChatSnapshot, fakeConnection } from "../src";
import { followWhileOpen, keepListed } from "../src/behaviour/chat-follow";
import { browserClock } from "../src/behaviour/clock";
import { browserPage } from "./support/browser-page";
import { waitUntilAborted } from "./support/fake-connection";
import { testClock } from "./support/test-clock";

const rerun = "rerun: bun run --cwd packages/parts test chat-follow.test.ts";
const nothing = () => undefined;

let page: Awaited<ReturnType<typeof browserPage>>;
beforeAll(async () => {
  page = await browserPage();
});
afterAll(() => page.close());

async function pausedWhileOffline() {
  const clock = testClock();
  const connection = fakeConnection<never>({
    replies: [],
    chats: [{ session: "beds", title: "Beds", messages: [] }],
    clock,
  });
  let followed = 0;
  let listed = 0;
  connection.goOffline();
  const counted = {
    ...connection,
    followChat: (session: string, signal: AbortSignal) => {
      followed += 1;
      return connection.followChat(session, signal);
    },
    listChats: () => {
      listed += 1;
      return connection.listChats();
    },
  };
  const stopFollowing = followWhileOpen(counted, clock, "beds", nothing);
  const stopListing = keepListed(counted, clock, nothing);
  await page.settle(nothing);
  expect(clock.waiting(), rerun).toBe(2);
  return {
    clock,
    stopFollowing,
    stopListing,
    calls: () => ({ followed, listed }),
  };
}

test("leaving ends the pause before reconnecting at once", async () => {
  const { clock, stopFollowing, stopListing, calls } =
    await pausedWhileOffline();
  stopFollowing();
  expect(clock.waiting(), rerun).toBe(1);
  stopListing();
  expect(clock.waiting(), rerun).toBe(0);
  await page.settle(() => clock.advance(5000));
  expect(calls(), rerun).toEqual({ followed: 1, listed: 1 });
});

test("a hidden page ends its pause, and coming back joins again at once", async () => {
  const { clock, stopFollowing, stopListing, calls } =
    await pausedWhileOffline();
  stopListing();
  await page.settle(() =>
    page.window.dispatchEvent(new page.window.Event("pagehide")),
  );
  expect(clock.waiting(), rerun).toBe(0);
  const back = new page.window.Event("pageshow");
  Object.defineProperty(back, "persisted", { value: true });
  await page.settle(() => page.window.dispatchEvent(back));
  expect(calls().followed, rerun).toBe(2);
  expect(clock.waiting(), rerun).toBe(1);
  stopFollowing();
});

test("the browser's clock forgets a plan that was called off", () => {
  jest.useFakeTimers();
  try {
    const ran: string[] = [];
    const stop = new AbortController();
    browserClock.after(10, () => ran.push("called off"), stop.signal);
    browserClock.after(10, () => ran.push("kept"));
    stop.abort();
    browserClock.after(10, () => ran.push("too late"), stop.signal);
    expect(jest.getTimerCount(), rerun).toBe(1);
    jest.advanceTimersByTime(10);
    expect(ran, rerun).toEqual(["kept"]);
  } finally {
    jest.useRealTimers();
  }
});

describe("missing chat and reconnects", () => {
  const emptySnapshot: ChatSnapshot<never> = {
    state: "idle",
    waitingFor: null,
    step: null,
    messages: [],
  };

  function scriptedConnection(
    events: readonly ("snapshot" | "drop" | "end" | "missing")[],
  ) {
    let calls = 0;
    let cursor = 0;
    const connection: ChatConnection<never> = {
      listChats: () => Promise.resolve([]),
      startChat: () => Promise.resolve("beds"),
      sendMessage: () => Promise.resolve(),
      followChat: async function* (_, signal) {
        calls += 1;
        while (!signal.aborted && cursor < events.length) {
          const event = events[cursor];
          cursor += 1;
          if (event === "snapshot") {
            yield emptySnapshot;
          } else if (event === "missing") {
            yield "missing";
            return;
          } else if (event === "drop") {
            throw new Error("Connection dropped.");
          } else if (event === "end") {
            return;
          }
        }
        await waitUntilAborted(signal);
      },
    };
    return { connection, calls: () => calls };
  }

  function hideAndRestorePage() {
    page.window.dispatchEvent(new page.window.Event("pagehide"));
    const back = new page.window.Event("pageshow");
    Object.defineProperty(back, "persisted", { value: true });
    page.window.dispatchEvent(back);
  }

  test("B2: after missing, following stops even across pagehide and pageshow", async () => {
    const clock = testClock();
    const { connection, calls } = scriptedConnection(["missing"]);
    const seen: (ChatSnapshot<never> | "missing")[] = [];
    const stop = followWhileOpen(connection, clock, "gone", (update) => {
      seen.push(update);
    });
    await page.settle(nothing);
    expect(calls(), rerun).toBe(1);
    expect(seen, rerun).toEqual(["missing"]);
    expect(clock.waiting(), rerun).toBe(0);

    await page.settle(() => clock.advance(5000));
    expect(calls(), rerun).toBe(1);

    await page.settle(hideAndRestorePage);
    await page.settle(() => clock.advance(5000));
    expect(calls(), rerun).toBe(1);
    stop();
  });

  test("B2: after missing, following stops even when closing the iterator throws", async () => {
    const clock = testClock();
    let calls = 0;
    const connection: ChatConnection<never> = {
      listChats: () => Promise.resolve([]),
      startChat: () => Promise.resolve("beds"),
      sendMessage: () => Promise.resolve(),
      followChat: () => {
        calls += 1;
        return {
          [Symbol.asyncIterator]: () => ({
            next: () =>
              Promise.resolve({ value: "missing" as const, done: false }),
            return: () => Promise.reject(new Error("Cleanup failed.")),
          }),
        };
      },
    };
    const seen: (ChatSnapshot<never> | "missing")[] = [];
    const stop = followWhileOpen(connection, clock, "gone", (update) => {
      seen.push(update);
    });
    await page.settle(nothing);
    expect(calls, rerun).toBe(1);
    expect(seen, rerun).toEqual(["missing"]);
    expect(clock.waiting(), rerun).toBe(0);

    await page.settle(() => clock.advance(5000));
    expect(calls, rerun).toBe(1);

    await page.settle(hideAndRestorePage);
    await page.settle(() => clock.advance(5000));
    expect(calls, rerun).toBe(1);
    stop();
  });

  test("B2: after missing, following stops even when closing the iterator hangs", async () => {
    const clock = testClock();
    const hung = Promise.withResolvers<IteratorResult<"missing">>();
    let calls = 0;
    const connection: ChatConnection<never> = {
      listChats: () => Promise.resolve([]),
      startChat: () => Promise.resolve("beds"),
      sendMessage: () => Promise.resolve(),
      followChat: () => {
        calls += 1;
        return {
          [Symbol.asyncIterator]: () => ({
            next: () =>
              Promise.resolve({ value: "missing" as const, done: false }),
            return: () => hung.promise,
          }),
        };
      },
    };
    const seen: (ChatSnapshot<never> | "missing")[] = [];
    const stop = followWhileOpen(connection, clock, "gone", (update) => {
      seen.push(update);
    });
    await page.settle(nothing);
    expect(calls, rerun).toBe(1);
    expect(seen, rerun).toEqual(["missing"]);
    expect(clock.waiting(), rerun).toBe(0);

    await page.settle(() => clock.advance(5000));
    expect(calls, rerun).toBe(1);

    await page.settle(hideAndRestorePage);
    await page.settle(() => clock.advance(5000));
    expect(calls, rerun).toBe(1);
    hung.resolve({ value: undefined, done: true });
    stop();
  });

  test("B3: a drop or clean end still tries again after a second", async () => {
    const clock = testClock();
    const { connection, calls } = scriptedConnection([
      "drop",
      "end",
      "snapshot",
    ]);
    const seen: (ChatSnapshot<never> | "missing")[] = [];
    const stop = followWhileOpen(connection, clock, "beds", (update) => {
      seen.push(update);
    });
    await page.settle(nothing);
    expect(calls(), rerun).toBe(1);
    expect(clock.waiting(), rerun).toBe(1);

    await page.settle(() => clock.advance(1000));
    expect(calls(), rerun).toBe(2);
    expect(clock.waiting(), rerun).toBe(1);

    await page.settle(() => clock.advance(1000));
    expect(calls(), rerun).toBe(3);
    expect(seen, rerun).toEqual([emptySnapshot]);
    stop();
  });

  type FollowStep = "snapshot" | "drop" | "end" | "missing";
  const alphabet: readonly FollowStep[] = [
    "snapshot",
    "drop",
    "end",
    "missing",
  ];

  function allSequences(maxLength: number): readonly (readonly FollowStep[])[] {
    const sequences: FollowStep[][] = [];
    const build = (prefix: FollowStep[], targetLength: number) => {
      if (prefix.length === targetLength) {
        sequences.push(prefix);
        return;
      }
      for (const step of alphabet) build([...prefix, step], targetLength);
    };
    for (let length = 1; length <= maxLength; length += 1) build([], length);
    return sequences;
  }

  function expectedOutcome(sequence: readonly FollowStep[]) {
    let calls = 1;
    let sawMissing = false;
    for (const step of sequence) {
      if (step === "missing") {
        sawMissing = true;
        break;
      }
      if (step === "drop" || step === "end") calls += 1;
    }
    return { calls, sawMissing };
  }

  test("B2/B3 property: never read again after missing, always read again after drop or end", async () => {
    const sequences = allSequences(4);
    const mismatches: string[] = [];
    for (const sequence of sequences) {
      const expected = expectedOutcome(sequence);
      const clock = testClock();
      const { connection, calls } = scriptedConnection(sequence);
      const stop = followWhileOpen(connection, clock, "beds", nothing);
      await page.settle(nothing);
      for (let tick = 0; tick < sequence.length + 2; tick += 1) {
        await page.settle(() => clock.advance(1000));
      }
      if (expected.sawMissing) {
        await page.settle(hideAndRestorePage);
        await page.settle(() => clock.advance(1000));
      }
      if (
        calls() !== expected.calls ||
        (expected.sawMissing && clock.waiting() !== 0)
      ) {
        mismatches.push(
          `${sequence.join(",")}: got calls=${String(calls())} waiting=${String(clock.waiting())}, expected calls=${String(expected.calls)}`,
        );
      }
      stop();
    }
    expect(sequences.length, rerun).toBe(340);
    expect(mismatches, rerun).toEqual([]);
  });
});
