import { useEffect, useState, useSyncExternalStore } from "react";

export type TextSize = "standard" | "larger" | "largest";

export const textSizes: readonly {
  readonly value: TextSize;
  readonly label: string;
}[] = [
  { value: "standard", label: "Standard text" },
  { value: "larger", label: "Larger text" },
  { value: "largest", label: "Largest text" },
];

export function textSizeOf(saved: string | null | undefined): TextSize {
  return textSizes.find((size) => size.value === saved)?.value ?? "standard";
}

function cookieTextSize(storageKey: string): string | null {
  const pair = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${storageKey}=`));
  return pair === undefined ? null : pair.slice(storageKey.length + 1);
}

function keepTextSize(storageKey: string, size: TextSize) {
  document.cookie = `${storageKey}=${size}; path=/; max-age=31536000; samesite=lax`;
}

function textSizeStore(storageKey: string, sent: TextSize) {
  const listeners = new Set<() => void>();
  let chosen: TextSize | null = null;

  function choose(size: TextSize) {
    chosen = size;
    keepTextSize(storageKey, size);
    for (const listener of [...listeners]) listener();
  }

  return {
    choose,
    read: () => chosen ?? textSizeOf(cookieTextSize(storageKey) ?? sent),
    readSent: () => sent,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useTextSize(
  storageKey: string,
  sent: TextSize = "standard",
): readonly [TextSize, (size: TextSize) => void] {
  const [store] = useState(() => textSizeStore(storageKey, sent));
  const textSize = useSyncExternalStore(
    store.subscribe,
    store.read,
    store.readSent,
  );
  useEffect(() => {
    if (cookieTextSize(storageKey) !== null) return;
    const before = window.localStorage.getItem(storageKey);
    if (before !== null) store.choose(textSizeOf(before));
  }, []);
  return [textSize, store.choose];
}
