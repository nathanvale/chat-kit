import { flushSync } from "react-dom";
import { useEffect, useRef, useState } from "react";

const narrowQuery = "(max-width: 62em)";

export function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(narrowQuery);
    const follow = () => {
      setNarrow(query.matches);
    };
    follow();
    query.addEventListener("change", follow);
    return () => {
      query.removeEventListener("change", follow);
    };
  }, []);
  return narrow;
}

export function useEscape(active: boolean, onEscape: () => void): void {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const listen = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", listen);
    return () => {
      document.removeEventListener("keydown", listen);
    };
  }, [active]);
}

export function focusById(id: string): boolean {
  const target = document.getElementById(id);
  if (target === null) return false;
  target.focus();
  return document.activeElement === target;
}

export function useDrawer(narrow: boolean) {
  const [open, setOpen] = useState(false);
  const chatsRef = useRef<HTMLButtonElement>(null);
  const newChatRef = useRef<HTMLButtonElement>(null);
  function show() {
    flushSync(() => {
      setOpen(true);
    });
    newChatRef.current?.focus();
  }
  function close() {
    flushSync(() => {
      setOpen(false);
    });
    chatsRef.current?.focus();
  }
  return {
    open,
    modal: narrow && open,
    hidden: narrow && !open,
    chatsRef,
    newChatRef,
    show,
    close,
    toggle: open ? close : show,
    hide: () => {
      setOpen(false);
    },
  };
}
