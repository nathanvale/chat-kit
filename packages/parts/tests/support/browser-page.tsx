import { Window } from "happy-dom";
import type { ReactNode } from "react";

export type BrowserPage = {
  readonly window: Window;
  readonly draw: (drawing: ReactNode) => Promise<void>;
  readonly settle: (run: () => unknown) => Promise<void>;
  readonly clear: () => Promise<void>;
  readonly close: () => Promise<void>;
};

const pageNames = [
  "window",
  "document",
  "Element",
  "HTMLElement",
  "addEventListener",
  "removeEventListener",
  "IS_REACT_ACT_ENVIRONMENT",
] as const;

export async function browserPage(): Promise<BrowserPage> {
  const before = pageNames.map(
    (name) =>
      [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  );
  const window = new Window({ url: "http://localhost/" });
  const given = [
    window,
    window.document,
    window.Element,
    window.HTMLElement,
    window.addEventListener.bind(window),
    window.removeEventListener.bind(window),
    true,
  ];
  for (const [index, name] of pageNames.entries()) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value: given[index],
    });
  }
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const newRoot = () => {
    const place = document.createElement("div");
    document.body.append(place);
    return createRoot(place);
  };
  let root = newRoot();
  const settle = (run: () => unknown) =>
    act(async () => {
      await run();
    });

  return {
    window,
    settle,
    draw: (drawing) => settle(() => root.render(drawing)),
    clear: async () => {
      await settle(() => root.unmount());
      document.body.replaceChildren();
      root = newRoot();
    },
    close: async () => {
      await settle(() => root.unmount());
      await window.happyDOM.close();
      for (const [name, held] of before) {
        if (held === undefined) Reflect.deleteProperty(globalThis, name);
        else Object.defineProperty(globalThis, name, held);
      }
    },
  };
}
