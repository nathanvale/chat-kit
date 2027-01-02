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
  "grow-effect",
  "grow-resize",
  "shrink",
  "scroll-report",
  "jump",
  "ask",
] as const;

type FollowAction = (typeof actions)[number];

type FollowModel = {
  following: boolean;
  scrollTop: number;
  scrollHeight: number;
  lastTop: number;
  lastEnd: number;
};

function endOf(scrollHeight: number): number {
  return Math.max(0, scrollHeight - viewportHeight);
}

function syncModel(model: FollowModel) {
  const movedUp = model.scrollTop < model.lastTop - 1;
  const movedDown = model.scrollTop > model.lastTop + 1;
  const currentEnd = endOf(model.scrollHeight);
  const preGrowthEnd = Math.min(currentEnd, model.lastEnd);
  model.lastTop = model.scrollTop;
  model.lastEnd = currentEnd;
  if (movedUp) model.following = preGrowthEnd - model.scrollTop <= followSlack;
  else if (movedDown) {
    model.following =
      model.following || currentEnd - model.scrollTop <= followSlack;
  }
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

function followEnd(model: FollowModel) {
  model.scrollTop = endOf(model.scrollHeight);
  model.lastTop = model.scrollTop;
  model.lastEnd = model.scrollTop;
}

type SequenceRun = {
  readonly page: BrowserPage;
  readonly scroll: ScrollPage;
  readonly box: ReturnType<BrowserPage["window"]["document"]["createElement"]>;
  readonly messages: ChatMessage<SeedCard>[];
  readonly model: FollowModel;
  step: number;
};

async function applyAction(run: SequenceRun, action: FollowAction) {
  const { page, scroll, box, messages, model } = run;
  switch (action) {
    case "move-far":
    case "nudge": {
      const delta = action === "move-far" ? 250 : 25;
      box.dispatchEvent(new page.window.Event("wheel", { bubbles: true }));
      const nextTop = Math.max(0, box.scrollTop - delta);
      box.scrollTop = nextTop;
      model.scrollTop = nextTop;
      return;
    }
    case "grow-effect": {
      model.scrollHeight += 300;
      scroll.setHeight(model.scrollHeight);
      run.step += 1;
      await page.draw(renderThread(messages, run.step));
      syncModel(model);
      if (model.following) followEnd(model);
      return;
    }
    case "grow-resize": {
      model.scrollHeight += 250;
      scroll.setHeight(model.scrollHeight);
      await page.settle(() => {
        scroll.notifyResize();
      });
      syncModel(model);
      if (model.following) followEnd(model);
      return;
    }
    case "shrink": {
      model.scrollHeight = Math.max(800, model.scrollHeight - 200);
      scroll.setHeight(model.scrollHeight);
      const clamped = Math.min(box.scrollTop, endOf(model.scrollHeight));
      box.scrollTop = clamped;
      model.scrollTop = clamped;
      await page.settle(() => {
        scroll.notifyResize();
      });
      syncModel(model);
      if (model.following) followEnd(model);
      return;
    }
    case "scroll-report": {
      await page.settle(() => {
        box.dispatchEvent(new page.window.Event("scroll"));
      });
      syncModel(model);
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
        model.following = true;
        followEnd(model);
      }
      return;
    }
    case "ask": {
      model.scrollHeight += 200;
      scroll.setHeight(model.scrollHeight);
      run.step += 1;
      messages.push(
        asked(`q-${String(run.step)}`, `Question ${String(run.step)}`),
      );
      await page.draw(renderThread(messages, run.step));
      model.following = true;
      followEnd(model);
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

  test(`matches the follow model across generated sequences (${rerun})`, async () => {
    for (let index = 0; index < 30; index += 1) {
      await page.clear();
      page.window.sessionStorage.clear();
      scroll.setHeight(1800);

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
        model: {
          following: true,
          scrollTop: 1400,
          scrollHeight: 1800,
          lastTop: 1400,
          lastEnd: 1400,
        },
      };

      const sequence = generateSequence(17 + index * 97, 12);
      const history: string[] = [];

      for (const action of sequence) {
        history.push(action);
        await applyAction(run, action);
        const trace = `run=${String(index)} sequence=[${history.join(" -> ")}] (${rerun})`;
        expect(box.dataset.following, trace).toBe(String(run.model.following));
        expect(box.scrollTop, trace).toBe(run.model.scrollTop);
      }
    }
  });
});
