export type Clock = {
  readonly after: (
    milliseconds: number,
    run: () => void,
    signal?: AbortSignal,
  ) => void;
};

export const browserClock: Clock = {
  after: (milliseconds, run, signal) => {
    if (signal?.aborted === true) return;
    const forget = () => clearTimeout(timer);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", forget);
      run();
    }, milliseconds);
    signal?.addEventListener("abort", forget, { once: true });
  },
};
