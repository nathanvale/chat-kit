import type { Clock } from "./clock";
import type { ChatConnection, ChatSnapshot, SavedChat } from "./connection";

const reconnectMilliseconds = 1000;

function reconnectPause(clock: Clock, signal: AbortSignal): Promise<void> {
  return new Promise((settle) => {
    if (signal.aborted) {
      settle();
      return;
    }
    const goOn = () => {
      signal.removeEventListener("abort", goOn);
      settle();
    };
    signal.addEventListener("abort", goOn);
    clock.after(reconnectMilliseconds, goOn, signal);
  });
}

async function followOnce<Card>(
  connection: ChatConnection<Card>,
  session: string,
  signal: AbortSignal,
  show: (update: ChatSnapshot<Card> | "missing") => void,
): Promise<"missing" | "ended"> {
  for await (const update of connection.followChat(session, signal)) {
    if (signal.aborted) return "ended";
    show(update);
    if (update === "missing") return "missing";
  }
  return "ended";
}

async function follow<Card>(
  connection: ChatConnection<Card>,
  clock: Clock,
  session: string,
  signal: AbortSignal,
  show: (update: ChatSnapshot<Card> | "missing") => void,
  onMissing: () => void,
): Promise<void> {
  while (!signal.aborted) {
    const [result] = await Promise.allSettled([
      followOnce(connection, session, signal, show),
    ]);
    if (result.status === "fulfilled" && result.value === "missing") {
      onMissing();
      return;
    }
    await reconnectPause(clock, signal);
  }
}

export function followWhileOpen<Card>(
  connection: ChatConnection<Card>,
  clock: Clock,
  session: string,
  show: (update: ChatSnapshot<Card> | "missing") => void,
): () => void {
  let stopped = false;
  let stop = new AbortController();
  const start = () => {
    if (stopped) return;
    stop = new AbortController();
    void follow(connection, clock, session, stop.signal, show, () => {
      stopped = true;
      stop.abort();
    });
  };
  const pause = () => stop.abort();
  const resume = (event: PageTransitionEvent) => {
    if (event.persisted) start();
  };
  start();
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", resume);
  return () => {
    stop.abort();
    window.removeEventListener("pagehide", pause);
    window.removeEventListener("pageshow", resume);
  };
}

export function keepListed<Card>(
  connection: ChatConnection<Card>,
  clock: Clock,
  show: (chats: readonly SavedChat[]) => void,
): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  let latest = 0;
  const read = async (): Promise<void> => {
    latest += 1;
    const own = latest;
    const current = () => !signal.aborted && own === latest;
    while (current()) {
      const [listed] = await Promise.allSettled([connection.listChats()]);
      if (!current()) return;
      if (listed.status === "fulfilled") {
        show(listed.value);
        return;
      }
      await reconnectPause(clock, signal);
    }
  };
  void read();
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") void read();
    },
    { signal },
  );
  return () => stop.abort();
}
