import { describe, expect, spyOn, test } from "bun:test";
import { stillSending } from "../src/behaviour/chat";
import { chatStore } from "../src/behaviour/chat-store";
import { fakeConnection } from "../src/behaviour/fake-connection";
import { testClock } from "./support/test-clock";

const rerun = "rerun: bun run --cwd packages/parts test outgoing-id.test.ts";

describe("outgoing message ids", () => {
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
    expect(stillSending([waiting], [otherQuestion]), rerun).toEqual([waiting]);
    expect(stillSending([waiting], [sameWords]), rerun).toEqual([waiting]);
    expect(stillSending([waiting], [matched]), rerun).toEqual([]);
  });
});

describe("fake connection returns the outgoing id", () => {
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
      if (snapshot === "missing")
        throw new Error(`The new chat was not found. ${rerun}`);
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

describe("multiple waiting sends", () => {
  const seedPicture = (name: string) => ({
    file: new File([Uint8Array.of(137, 80, 78, 71)], name, {
      type: "image/png",
    }),
    alt: name,
    width: 40,
    height: 30,
  });

  const savedQuestion = (id: string, text: string, sentId: string) => ({
    kind: "asked" as const,
    id,
    sentId,
    content: [{ kind: "words" as const, id: `${id}-words`, text }],
  });

  const waitingIds = (
    messages: ReturnType<
      ReturnType<typeof chatStore<never>>["read"]
    >["active"]["messages"],
  ) =>
    messages
      .filter((message) => message.kind === "asked" && message.sending === true)
      .map((message) => message.id);

  test("new chat and unloaded saved chat both keep every waiting message in order until its own id arrives", async () => {
    for (const open of [undefined, "saved-1"]) {
      const sentIds: string[] = [];
      const store = chatStore<never>(
        {
          startChat: () => Promise.resolve("started-1"),
          sendMessage: (_session, message) => {
            sentIds.push(message.id);
            return Promise.resolve();
          },
        },
        open,
      );
      expect(await store.actions.send({ text: "One?" }), rerun).toBe("sent");
      expect(await store.actions.send({ text: "Two?" }), rerun).toBe("sent");
      const [firstId, secondId] = sentIds;
      if (firstId === undefined || secondId === undefined) {
        throw new Error(`Expected two sent ids. ${rerun}`);
      }
      expect(waitingIds(store.read().active.messages), rerun).toEqual([
        firstId,
        secondId,
      ]);
      const session = open ?? "started-1";
      store.streamed(session, {
        state: "working",
        waitingFor: null,
        step: null,
        messages: [savedQuestion("s-2", "Two?", secondId)],
      });
      expect(waitingIds(store.read().active.messages), rerun).toEqual([
        firstId,
      ]);
      store.streamed(session, {
        state: "idle",
        waitingFor: null,
        step: null,
        messages: [
          savedQuestion("s-1", "One?", firstId),
          savedQuestion("s-2", "Two?", secondId),
        ],
      });
      expect(waitingIds(store.read().active.messages), rerun).toEqual([]);
    }
  });

  test("failing a second send removes only its own waiting message and releases only its picture preview", async () => {
    const created: string[] = [];
    const revoked: string[] = [];
    const createPreview = spyOn(URL, "createObjectURL").mockImplementation(
      () => {
        const url = `blob:preview-${String(created.length + 1)}`;
        created.push(url);
        return url;
      },
    );
    const revokePreview = spyOn(URL, "revokeObjectURL").mockImplementation(
      (url: string) => {
        revoked.push(url);
      },
    );
    try {
      const sentIds: string[] = [];
      let failNext = false;
      const store = chatStore<never>(
        {
          startChat: () => Promise.resolve("chat-1"),
          sendMessage: (_session, message) => {
            sentIds.push(message.id);
            return failNext
              ? Promise.reject(new Error("The shed is locked."))
              : Promise.resolve();
          },
        },
        "chat-1",
      );
      expect(
        await store.actions.send({
          text: "First?",
          picture: seedPicture("first.png"),
        }),
        rerun,
      ).toBe("sent");
      failNext = true;
      expect(
        await store.actions.send({
          text: "Second?",
          picture: seedPicture("second.png"),
        }),
        rerun,
      ).toBe("failed");

      const [firstId] = sentIds;
      if (firstId === undefined) throw new Error(`Missing first id. ${rerun}`);
      expect(waitingIds(store.read().active.messages), rerun).toEqual([
        firstId,
      ]);
      expect(revoked, rerun).toEqual(["blob:preview-2"]);

      store.streamed("chat-1", {
        state: "idle",
        waitingFor: null,
        step: null,
        messages: [savedQuestion("s-1", "First?", firstId)],
      });
      expect(waitingIds(store.read().active.messages), rerun).toEqual([]);
      expect(revoked, rerun).toEqual(["blob:preview-2", "blob:preview-1"]);
    } finally {
      createPreview.mockRestore();
      revokePreview.mockRestore();
    }
  });

  test("sent judges arrival by its own id when an earlier send is still waiting", async () => {
    const answers: { readonly id: string; readonly resolve: () => void }[] = [];
    const store = chatStore<never>(
      {
        startChat: () => Promise.resolve("chat-1"),
        sendMessage: (_session, message) => {
          const pending = Promise.withResolvers<void>();
          answers.push({ id: message.id, resolve: () => pending.resolve() });
          return pending.promise;
        },
      },
      "chat-1",
    );
    store.streamed("chat-1", {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [],
    });

    const first = store.actions.send({ text: "One?" });
    answers[0]?.resolve();
    expect(await first, rerun).toBe("sent");

    const second = store.actions.send({ text: "Two?" });
    const secondId = answers[1]?.id;
    if (secondId === undefined) throw new Error(`Missing second id. ${rerun}`);
    store.streamed("chat-1", {
      state: "idle",
      waitingFor: null,
      step: null,
      messages: [savedQuestion("s-2", "Two?", secondId)],
    });
    answers[1]?.resolve();
    expect(await second, rerun).toBe("sent");
    expect(store.read().working, rerun).toBe(false);
  });
});
