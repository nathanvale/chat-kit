import { useEffect } from "react";

const pressable = "button, a[href], summary";
const letGo = ["pointerup", "pointercancel", "dragstart"] as const;

function holdUntilLetGo(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return;
  const held =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>(pressable)
      : null;
  if (held === null || held.matches(":disabled, [aria-disabled='true']")) {
    return;
  }
  held.dataset.pressed = "";
  const release = () => {
    delete held.dataset.pressed;
    for (const kind of letGo) removeEventListener(kind, release, true);
  };
  for (const kind of letGo) addEventListener(kind, release, true);
}

export function useHeldControls() {
  useEffect(() => {
    addEventListener("pointerdown", holdUntilLetGo, {
      capture: true,
      passive: true,
    });
    return () => {
      removeEventListener("pointerdown", holdUntilLetGo, true);
    };
  }, []);
}
