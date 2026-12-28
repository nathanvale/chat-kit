import { describe, expect, test } from "bun:test";
import { stillSending } from "../src/behaviour/chat";
import { chatStore } from "../src/behaviour/chat-store";
import { fakeConnection } from "../src/behaviour/fake-connection";
import { testClock } from "./support/test-clock";

const rerun = "rerun: bun run --cwd packages/parts test outgoing-id.test.ts";

describe("B1 & B3: outgoing message ids", () => {
  test("two fresh stores generate distinct ids across reloads and devices", async () => {
    const ids: string[] = [];
    const makeStore = () =>
      chatStore<never>({
        startChat: () => Promise.resolve("chat-1"),
        sendMessage: (_session, message) => {
          ids.push(message.id);
          return Promise.resolve();
        },
      });
    await makeStore().actions.send({ text: "What likes shade?" });
    await makeStore().actions.send({ text: "What likes shade?" });
    expect(ids[0]?.length, rerun).toBeGreaterThan(0);
    expect(ids[1]?.length, rerun).toBeGreaterThan(0);
    expect(ids[0], rerun).not.toBe(ids[1]);
  });

  test("generates unique ids when crypto.randomUUID is unavailable on plain http", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(crypto, "randomUUID");
    const ids: string[] = [];
    try {
      Object.defineProperty(crypto, "randomUUID", {
        configurable: true,
        value: undefined,
      });
      const store = chatStore<never>({
        startChat: () => Promise.resolve("chat-1"),
        sendMessage: (_session, message) => {
          ids.push(message.id);
          return Promise.resolve();
        },
      });
      await store.actions.send({ text: "One?" });
      await store.actions.send({ text: "Two?" });
    } finally {
      if (descriptor === undefined)
        Reflect.deleteProperty(crypto, "randomUUID");
      else Object.defineProperty(crypto, "randomUUID", descriptor);
    }
    expect(ids[0]?.length, rerun).toBeGreaterThan(0);
    expect(ids[1]?.length, rerun).toBeGreaterThan(0);
    expect(ids[0], rerun).not.toBe(ids[1]);
  });

  test("stillSending clears only on matching sentId, never by count or words", () => {
    const waiting = { id: "own-id", text: "Thanks" };
    const otherQuestion = {
      kind: "asked" as const,
      id: "server-1",
      content: [
        { kind: "words" as const, id: "w-1", text: "What time is it?" },
      ],
    };
    const sameWords = {
      kind: "asked" as const,
      id: "server-2",
      content: [{ kind: "words" as const, id: "w-2", text: "Thanks" }],
    };
    const matched = {
      kind: "asked" as const,
      id: "server-3",
      sentId: "own-id",
      content: [{ kind: "words" as const, id: "w-3", text: "Thanks" }],
    };
    expect(stillSending(waiting, [otherQuestion]), rerun).toEqual(waiting);
    expect(stillSending(waiting, [sameWords]), rerun).toEqual(waiting);
    expect(stillSending(waiting, [matched]), rerun).toBeNull();
  });
});

describe("B6: fake connection returns the outgoing id", () => {
  test("fakeConnection echoes the outgoing id on the saved question", async () => {
    const clock = testClock();
    const connection = fakeConnection<never>({
      replies: [[]],
      clock,
      pace: 10,
    });
    const start = connection.startChat();
    clock.advance(10);
    const session = await start;
    const sending = connection.sendMessage(session, {
      id: "outgoing-abc",
      text: "What likes shade?",
    });
    clock.advance(10);
    await sending;
    for await (const snapshot of connection.followChat(
      session,
      new AbortController().signal,
    )) {
      const [asked] = snapshot.messages;
      expect(asked, rerun).toMatchObject({
        kind: "asked",
        sentId: "outgoing-abc",
      });
      break;
    }
  });

  test("a connection that never returns sentId keeps the waiting message on screen", async () => {
    const store = chatStore<never>({
      startChat: () => Promise.resolve("chat-1"),
      sendMessage: () => Promise.resolve(),
    });
    await store.actions.send({ text: "What likes shade?" });
    store.streamed("chat-1", {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [
        {
          kind: "asked",
          id: "server-1",
          content: [
            { kind: "words", id: "server-1-words", text: "What likes shade?" },
          ],
        },
      ],
    });
    expect(
      store
        .read()
        .active.messages.some(
          (message) => message.kind === "asked" && message.sending === true,
        ),
      rerun,
    ).toBe(true);
  });
});
