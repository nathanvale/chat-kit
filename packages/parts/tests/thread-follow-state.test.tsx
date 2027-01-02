import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { type ChatMessage, Thread } from "../src";
import {
  type BrowserPage,
  browserPage,
  installScrollSupport,
  type ScrollPage,
} from "./support/browser-page";
import {
  asked,
  gardenChat,
  gardenWords,
  reply,
  type SeedCard,
  words,
} from "./support/chat-messages";

const rerun =
  "rerun: bun run --cwd packages/parts test thread-follow-state.test.tsx";
const followSlack = 60;
const viewportHeight = 400;

const actions = [
  "move-far",
  "nudge",
  "step-down",
  "climb-run",
  "grow-effect",
  "grow-resize",
  "shrink",
  "scroll-report",
  "jump",
  "ask",
  "pause",
] as const;

type FollowAction = (typeof actions)[number];

type ReaderState = {
  following: boolean;
  climbed: number;
  place: number;
  height: number;
};

function endOf(height: number): number {
  return Math.max(0, height - viewportHeight);
}

function nextSeed(seed: number): number {
  return (seed * 1664525 + 1013904223) >>> 0;
}

function generateSequence(
  initialSeed: number,
  length: number,
): readonly FollowAction[] {
  let seed = initialSeed;
  const list: FollowAction[] = [];
  for (let index = 0; index < length; index += 1) {
    seed = nextSeed(seed);
    const picked = actions[(seed >>> 16) % actions.length];
    if (picked !== undefined) list.push(picked);
  }
  return list;
}

function renderThread(
  messages: readonly ChatMessage<SeedCard>[],
  step: number,
) {
  const base = gardenChat(messages);
  return (
    <Thread
      chat={{
        ...base,
        id: "shade",
        session: "shade",
        state: "working",
        step: `step-${String(step)}`,
      }}
      busy={false}
      draft=""
      words={gardenWords}
      onDraft={() => {}}
      onSend={() => {}}
      onAsk={() => {}}
      ideas={[]}
      drawCard={() => undefined}
    />
  );
}

function readerMovedUp(reader: ReaderState, delta: number) {
  const nextPlace = Math.max(0, reader.place - delta);
  const moved = reader.place - nextPlace;
  reader.place = nextPlace;
  if (reader.following) {
    reader.climbed += moved;
    if (
      endOf(reader.height) - reader.place > followSlack ||
      reader.climbed > followSlack
    ) {
      reader.following = false;
      reader.climbed = 0;
    }
  } else if (endOf(reader.height) - reader.place <= followSlack) {
    reader.following = true;
    reader.climbed = 0;
  }
}

function readerMovedDown(reader: ReaderState, delta: number) {
  const nextPlace = Math.min(endOf(reader.height), reader.place + delta);
  if (nextPlace <= reader.place + 1) return;
  reader.place = nextPlace;
  reader.climbed = 0;
  if (endOf(reader.height) - reader.place <= followSlack) {
    reader.following = true;
  }
}

function threadGrew(reader: ReaderState, delta: number) {
  reader.height += delta;
  if (reader.following) reader.place = endOf(reader.height);
}

type SequenceRun = {
  readonly page: BrowserPage;
  readonly scroll: ScrollPage;
  readonly box: ReturnType<BrowserPage["window"]["document"]["createElement"]>;
  readonly messages: ChatMessage<SeedCard>[];
  readonly reader: ReaderState;
  step: number;
  unreportedScroll: boolean;
};

async function deliverScrollReport(run: SequenceRun) {
  await run.page.settle(() => {
    run.box.dispatchEvent(new run.page.window.Event("scroll"));
  });
  run.unreportedScroll = false;
}

async function applyAction(run: SequenceRun, action: FollowAction) {
  const { page, scroll, box, messages, reader } = run;
  switch (action) {
    case "move-far":
    case "nudge": {
      const delta = action === "move-far" ? 300 : 20;
      box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
      box.scrollTop = Math.max(0, box.scrollTop - delta);
      readerMovedUp(reader, delta);
      run.unreportedScroll = true;
      return;
    }
    case "step-down": {
      if (run.unreportedScroll) await deliverScrollReport(run);
      const delta = 80;
      box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
      box.scrollTop = Math.min(endOf(reader.height), box.scrollTop + delta);
      readerMovedDown(reader, delta);
      await deliverScrollReport(run);
      return;
    }
    case "climb-run": {
      for (let count = 0; count < 5; count += 1) {
        box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
        box.scrollTop = Math.max(0, box.scrollTop - 15);
        readerMovedUp(reader, 15);
        reader.height += 150;
        scroll.setHeight(reader.height);
        run.step += 1;
        await page.draw(renderThread(messages, run.step));
        if (reader.following) reader.place = endOf(reader.height);
        run.unreportedScroll = false;
      }
      return;
    }
    case "grow-effect": {
      threadGrew(reader, 300);
      scroll.setHeight(reader.height);
      run.step += 1;
      await page.draw(renderThread(messages, run.step));
      run.unreportedScroll = false;
      return;
    }
    case "grow-resize": {
      threadGrew(reader, 250);
      scroll.setHeight(reader.height);
      await page.settle(() => {
        scroll.notifyResize();
      });
      run.unreportedScroll = false;
      return;
    }
    case "shrink": {
      if (run.unreportedScroll) await deliverScrollReport(run);
      reader.height = Math.max(800, reader.height - 200);
      scroll.setHeight(reader.height);
      const clamped = Math.min(box.scrollTop, endOf(reader.height));
      const wasClamped = clamped < box.scrollTop - 1;
      box.scrollTop = clamped;
      if (
        !reader.following &&
        wasClamped &&
        endOf(reader.height) - clamped <= followSlack
      ) {
        reader.following = true;
        reader.climbed = 0;
      }
      reader.place = reader.following ? endOf(reader.height) : clamped;
      await page.settle(() => {
        scroll.notifyResize();
      });
      return;
    }
    case "scroll-report": {
      await deliverScrollReport(run);
      return;
    }
    case "jump": {
      const jump = page.window.document.querySelector(
        'button[aria-label^="Jump"]',
      );
      if (jump instanceof page.window.HTMLButtonElement) {
        await page.settle(() => {
          jump.click();
        });
        reader.following = true;
        reader.climbed = 0;
        reader.place = endOf(reader.height);
        run.unreportedScroll = false;
      }
      return;
    }
    case "ask": {
      reader.height += 200;
      scroll.setHeight(reader.height);
      run.step += 1;
      messages.push(
        asked(`q-${String(run.step)}`, `Question ${String(run.step)}`),
      );
      await page.draw(renderThread(messages, run.step));
      reader.following = true;
      reader.climbed = 0;
      reader.place = endOf(reader.height);
      run.unreportedScroll = false;
      return;
    }
    case "pause": {
      if (run.unreportedScroll) await deliverScrollReport(run);
      scroll.advance(1100);
      reader.climbed = 0;
      return;
    }
    default: {
      const unhandled: never = action;
      throw new Error(`Unhandled action: ${String(unhandled)}`);
    }
  }
}

describe("thread follow generated sequences", () => {
  let page: BrowserPage;
  let scroll: ScrollPage;

  beforeEach(async () => {
    page = await browserPage();
    scroll = installScrollSupport(page, {
      scrollHeight: 1800,
      clientHeight: viewportHeight,
    });
  });

  afterEach(async () => {
    scroll.restore();
    await page.close();
  });

  test(`matches the reader model across generated sequences (${rerun})`, async () => {
    for (let index = 0; index < 40; index += 1) {
      await page.clear();
      page.window.sessionStorage.clear();
      scroll.setHeight(1800);
      scroll.advance(1100);

      const messages: ChatMessage<SeedCard>[] = [
        asked("q-0", "What likes shade?"),
        reply("r-0", words("r-0-words", "Ferns and hostas.")),
      ];
      await page.draw(renderThread(messages, 0));

      const box = page.window.document.querySelector("section.thread");
      if (!(box instanceof page.window.HTMLElement)) {
        throw new Error(`No thread section drawn. ${rerun}`);
      }

      const run: SequenceRun = {
        page,
        scroll,
        box,
        messages,
        step: 0,
        unreportedScroll: false,
        reader: {
          following: true,
          climbed: 0,
          place: 1400,
          height: 1800,
        },
      };

      const sequence = generateSequence(17 + index * 97, 16);
      const history: string[] = [];

      for (const action of sequence) {
        history.push(action);
        await applyAction(run, action);
        const trace = `run=${String(index)} sequence=[${history.join(" -> ")}] (${rerun})`;
        expect(box.scrollTop, trace).toBe(run.reader.place);
        if (!run.unreportedScroll) {
          expect(box.dataset.following, trace).toBe(
            String(run.reader.following),
          );
        }
      }
    }
  });
});
