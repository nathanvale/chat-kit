import type { ChatConnection } from "@repo/parts";
import type { Scene } from "../scenes";

const newSession = "new-session";

function never<Answer>(): Promise<Answer> {
  return new Promise<Answer>(() => undefined);
}

type SceneConnection = {
  readonly connection: ChatConnection<never>;
  readonly showNextSnapshot: () => void;
};

export function sceneConnection(scene: Scene): SceneConnection {
  let shown = 0;
  const waiting = new Set<() => void>();

  function changed(signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      waiting.add(resolve);
      signal.addEventListener("abort", () => resolve(), { once: true });
    });
  }

  async function* followChat(session: string, signal: AbortSignal) {
    let sent = -1;
    while (!signal.aborted) {
      const snapshot = scene.snapshots[shown];
      if (session === scene.open && snapshot !== undefined && sent !== shown) {
        sent = shown;
        yield snapshot;
      } else {
        await changed(signal);
      }
    }
  }

  return {
    connection: {
      listChats: () => Promise.resolve(scene.saved),
      startChat: () =>
        scene.sending === "fails" ? Promise.resolve(newSession) : never(),
      sendMessage: () =>
        scene.sending === "fails"
          ? Promise.reject(new Error("The garden shed is offline. Try again."))
          : never(),
      followChat,
    },
    showNextSnapshot: () => {
      shown += 1;
      for (const wake of waiting) wake();
      waiting.clear();
    },
  };
}
