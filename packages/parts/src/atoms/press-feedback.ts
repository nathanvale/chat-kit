import { expect, userEvent } from "storybook/test";

export async function expectPressFeedback(button: HTMLElement) {
  await expect(getComputedStyle(button).filter).toBe("brightness(0.86)");
}

export async function pressByKeyboard(button: HTMLElement) {
  await userEvent.tab();
  await expect(button).toHaveFocus();
  await expect(getComputedStyle(button).outlineWidth).toBe("2px");
  await userEvent.keyboard("{Enter}");
}
