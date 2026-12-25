import { afterAll, beforeAll, expect, jest, test } from "bun:test";
import { fakeConnection } from "../src";
import { followWhileOpen, keepListed } from "../src/behaviour/chat-follow";
import { browserClock } from "../src/behaviour/clock";
import { browserPage } from "./support/browser-page";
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
