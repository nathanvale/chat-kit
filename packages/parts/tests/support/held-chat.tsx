import { StrictMode } from "react";
import { type ChatConnection, type ChatState, useChat } from "../../src";
import type { OutgoingMessage } from "../../src/behaviour/connection";
import { heldPicture } from "../../src/behaviour/picture-store";
import { useOutgoingMessage } from "../../src/patterns/chat-screen/use-outgoing-message";
import { type BrowserPage, browserPage } from "./browser-page";
import { testClock } from "./test-clock";

export const newChatName = "new chat";
export const savedSessions = ["beds", "pots"] as const;
export type ChatName = (typeof savedSessions)[number] | typeof newChatName;

type SentMessage = Pick<OutgoingMessage, "text" | "answer"> & {
  readonly picture: number | null;
};
type Attempt = {
  readonly chat: ChatName;
  readonly message: SentMessage;
  end: "waiting" | "sent" | "failed";
};
type ShownBox = {
  readonly chat: ChatName;
  readonly text: string;
  readonly picture: number | null;
  readonly state: string;
  readonly busy: boolean;
};

type Written = ChatState<never> & {
  readonly message: ReturnType<typeof useOutgoingMessage>;
};

const pngStart = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);

function heldPictures(page: BrowserPage) {
  const opening: (() => void)[] = [];
  const reading: ((picture: boolean) => void)[] = [];
  const live = new Set<string>();
  const real = {
    create: URL.createObjectURL.bind(URL),
    revoke: URL.revokeObjectURL.bind(URL),
    open: Object.getOwnPropertyDescriptor(globalThis, "createImageBitmap"),
    clipboard: Object.getOwnPropertyDescriptor(navigator, "clipboard"),
  };
  let begun = Promise.withResolvers<void>();
  let lastWidth = 0;
  URL.createObjectURL = (file) => {
    const address = real.create(file);
    live.add(address);
    return address;
  };
  URL.revokeObjectURL = (address) => {
    live.delete(address);
    real.revoke(address);
  };
  Object.defineProperty(globalThis, "createImageBitmap", {
    configurable: true,
    value: () => {
      lastWidth += 1;
      const width = lastWidth;
      const held = Promise.withResolvers<object>();
      opening.push(() =>
        held.resolve({ width, height: 1, close: () => undefined }),
      );
      begun.resolve();
      return held.promise;
    },
  });
  Object.assign(page.window.HTMLCanvasElement.prototype, {
    getContext: () => ({
      fillRect: () => undefined,
      drawImage: () => undefined,
    }),
    toBlob: (done: (blob: Blob) => void) => done(new Blob(["leaf"])),
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      read: () => {
        const held = Promise.withResolvers<readonly object[]>();
        reading.push((picture) =>
          held.resolve(
            picture
              ? [
                  {
                    types: ["image/png"],
                    getType: () => Promise.resolve(new Blob([pngStart])),
                  },
                ]
              : [],
          ),
        );
        return held.promise;
      },
    },
  });
  const restore = (
    target: object,
    name: string,
    before: PropertyDescriptor | undefined,
  ) => {
    if (before === undefined) Reflect.deleteProperty(target, name);
    else Object.defineProperty(target, name, before);
  };
  return {
    opening,
    reading,
    live,
    onceOpening: async (run: () => unknown) => {
      begun = Promise.withResolvers<void>();
      const opens = begun.promise;
      await page.settle(async () => {
        await run();
        await opens;
      });
    },
    restore: () => {
      URL.createObjectURL = real.create;
      URL.revokeObjectURL = real.revoke;
      restore(globalThis, "createImageBitmap", real.open);
      restore(navigator, "clipboard", real.clipboard);
    },
  };
}

function heldConnection() {
  const attempts: Attempt[] = [];
  let settleSend: ((sent: boolean) => void) | null = null;
  let settleStart: ((sent: boolean) => void) | null = null;
  let started = 0;
  const newSessions = new Set<string>();
  const connection: ChatConnection<never> = {
    listChats: () =>
      Promise.resolve(
        savedSessions.map((session) => ({ session, title: session })),
      ),
    startChat: () => {
      started += 1;
      const session = `started-${String(started)}`;
      return new Promise((resolve, reject) => {
        settleStart = (sent) => {
          newSessions.add(session);
          if (sent) resolve(session);
          else reject(new Error("The shed is locked."));
        };
      });
    },
    sendMessage: (session, { text, picture, answer }) => {
      const attempt: Attempt = {
        chat: savedSessions.find((saved) => saved === session) ?? newChatName,
        message: {
          text,
          picture: picture?.width ?? null,
          ...(answer === undefined ? {} : { answer }),
        },
        end: "waiting",
      };
      attempts.push(attempt);
      return new Promise((resolve, reject) => {
        settleSend = (sent) => {
          attempt.end = sent ? "sent" : "failed";
          if (sent) resolve();
          else reject(new Error("The shed is locked."));
        };
      });
    },
    followChat: async function* (_, signal) {
      await new Promise<void>((settle) => {
        signal.addEventListener("abort", () => settle(), { once: true });
      });
      yield* [];
    },
  };
  const answerWaiting = (sent: boolean) => {
    const waiting = settleStart ?? settleSend;
    if (settleStart === null) settleSend = null;
    settleStart = null;
    waiting?.(sent);
  };
  return { attempts, connection, answerWaiting, newSessions };
}

export type HeldChat = Awaited<ReturnType<typeof heldChat>>;

export async function heldChat() {
  const page = await browserPage();
  const pictures = heldPictures(page);
  const { attempts, connection, answerWaiting, newSessions } = heldConnection();
  const clock = testClock();
  let latest: Written | null = null;
  function Probe() {
    const chat = useChat(connection, { clock, open: savedSessions[0] });
    latest = { ...chat, message: useOutgoingMessage(chat) };
    return null;
  }
  await page.draw(
    <StrictMode>
      <Probe />
    </StrictMode>,
  );
  const now = (): Written => {
    if (latest === null) throw new Error("The chat was never drawn.");
    return latest;
  };
  const box = (): ShownBox => {
    const { active, busy, message } = now();
    return {
      chat:
        savedSessions.find((saved) => saved === active.session) ?? newChatName,
      text: message.text,
      picture: heldPicture(message.pictures.state)?.preview.width ?? null,
      state: message.pictures.state.kind,
      busy,
    };
  };
  const submit = { preventDefault: () => undefined };

  return {
    attempts,
    box,
    notice: () => now().message.notice?.words ?? null,
    livePictures: pictures.live,
    waiting: () => ({
      opening: pictures.opening.length,
      reading: pictures.reading.length,
    }),
    open: (name: ChatName) =>
      page.settle(() => {
        const { chats, openChat, startNew } = now();
        const chat = chats.find(({ session }) =>
          name === newChatName
            ? session === null || newSessions.has(session)
            : session === name,
        );
        if (chat === undefined) startNew();
        else openChat(chat);
      }),
    type: (words: string) =>
      page.settle(() => now().message.write(`${now().message.text}${words}`)),
    clearWords: () => page.settle(() => now().message.write("")),
    choose: () =>
      pictures.onceOpening(() => {
        void now().message.pictures.add(new File([pngStart], "leaf.png"));
      }),
    pressPaste: () =>
      page.settle(() => {
        void now().message.pictures.pasteFromClipboard();
      }),
    clipboardGives: async (picture: boolean) => {
      const give = pictures.reading.shift();
      await page.settle(() => give?.(picture));
    },
    clipboardPictureOpens: async () => {
      const give = pictures.reading.shift();
      await pictures.onceOpening(() => give?.(true));
    },
    pictureOpens: async () => {
      const finish = pictures.opening.shift();
      await page.settle(() => finish?.());
    },
    pressSend: () =>
      page.settle(() => {
        const { message } = now();
        message.send(submit);
      }),
    answer: (text: string, card: string) =>
      page.settle(() => now().message.ask(text, { card, choice: text })),
    connectionAnswers: (sent: boolean) =>
      page.settle(() => answerWaiting(sent)),
    leave: () => page.clear(),
    close: async () => {
      await page.close();
      pictures.restore();
    },
  };
}
