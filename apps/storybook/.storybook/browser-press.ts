import { userEvent } from "vitest/browser";

declare global {
  interface Window {
    browserPress?: (element: Element) => Promise<void>;
  }
}

window.browserPress = (element: Element) => userEvent.click(element);
