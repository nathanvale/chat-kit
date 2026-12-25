export type Clock = {
  readonly after: (milliseconds: number, run: () => void) => void;
};

export const browserClock: Clock = {
  after: (milliseconds, run) => {
    setTimeout(run, milliseconds);
  },
};
