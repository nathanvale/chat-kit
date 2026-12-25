import { useEffect, useState } from "react";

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

export function useTextSize(
  storageKey: string,
  sent: TextSize = "standard",
): readonly [TextSize, (size: TextSize) => void] {
  const [textSize, setTextSize] = useState<TextSize>(() =>
    typeof document === "undefined"
      ? sent
      : textSizeOf(cookieTextSize(storageKey) ?? sent),
  );
  useEffect(() => {
    if (cookieTextSize(storageKey) !== null) return;
    const before = window.localStorage.getItem(storageKey);
    if (before === null) return;
    keepTextSize(storageKey, textSizeOf(before));
    setTextSize(textSizeOf(before));
  }, []);
  function choose(size: TextSize) {
    setTextSize(size);
    keepTextSize(storageKey, size);
  }
  return [textSize, choose];
}
