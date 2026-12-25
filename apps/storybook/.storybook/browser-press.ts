import { userEvent } from "vitest/browser";

window.browserPress = (element) => userEvent.click(element);
