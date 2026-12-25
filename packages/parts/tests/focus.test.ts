import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createElement } from "react";
import { useHeldControls } from "../src";
import { useDrawer, useEscape } from "../src/behaviour/focus";
import { type BrowserPage, browserPage } from "./support/browser-page";

const rerun = "rerun: bun run --cwd packages/parts test focus.test.ts";

let page: BrowserPage;
beforeEach(async () => {
  page = await browserPage();
});
afterEach(() => page.close());

const press = (id: string) =>
  page.settle(() => {
    document.getElementById(id)?.click();
  });

function DrawerPage({ narrow }: { readonly narrow: boolean }) {
  const drawer = useDrawer(narrow);
  useEscape(drawer.modal, drawer.close);
  return createElement(
    "main",
    { "data-modal": drawer.modal },
    createElement(
      "button",
      { id: "chats", ref: drawer.chatsRef, onClick: drawer.toggle },
      "Chats",
    ),
    createElement(
      "aside",
      { inert: drawer.hidden },
      createElement("button", { id: "new", ref: drawer.newChatRef }, "New"),
      createElement("button", { id: "row", onClick: drawer.hide }, "Mint"),
    ),
  );
}

const drawerState = () => ({
  modal: document.querySelector("main")?.getAttribute("data-modal"),
  hidden: document.querySelector("aside")?.hasAttribute("inert"),
  focused: document.activeElement?.id,
});

describe("the drawer", () => {
  test(`opening moves focus in and closing returns it to its button (${rerun})`, async () => {
    await page.draw(createElement(DrawerPage, { narrow: true }));
    expect(drawerState()).toEqual({
      modal: "false",
      hidden: true,
      focused: "",
    });
    await press("chats");
    expect(drawerState()).toEqual({
      modal: "true",
      hidden: false,
      focused: "new",
    });
    await press("chats");
    expect(drawerState()).toEqual({
      modal: "false",
      hidden: true,
      focused: "chats",
    });
  });

  test(`Escape closes an open drawer, and another key does not (${rerun})`, async () => {
    await page.draw(createElement(DrawerPage, { narrow: true }));
    await press("chats");
    const key = (name: string) =>
      page.settle(() => {
        page.window.document.dispatchEvent(
          new page.window.KeyboardEvent("keydown", { key: name }),
        );
      });
    await key("a");
    expect(drawerState().modal).toBe("true");
    await key("Escape");
    expect(drawerState()).toEqual({
      modal: "false",
      hidden: true,
      focused: "chats",
    });
  });

  test(`choosing a chat hides the drawer and leaves focus alone (${rerun})`, async () => {
    await page.draw(createElement(DrawerPage, { narrow: true }));
    await press("chats");
    document.getElementById("row")?.focus();
    await press("row");
    expect(drawerState()).toEqual({
      modal: "false",
      hidden: true,
      focused: "row",
    });
  });

  test(`a wide screen neither hides the list nor makes it modal (${rerun})`, async () => {
    await page.draw(createElement(DrawerPage, { narrow: false }));
    expect(drawerState()).toMatchObject({ modal: "false", hidden: false });
    await press("chats");
    expect(drawerState()).toMatchObject({ modal: "false", hidden: false });
  });
});

function HeldPage() {
  useHeldControls();
  return createElement(
    "main",
    null,
    createElement(
      "button",
      { id: "free" },
      createElement("span", { id: "inside" }, "Water"),
    ),
    createElement("button", { id: "off", disabled: true }, "Off"),
    createElement("button", { id: "quiet", "aria-disabled": "true" }, "Quiet"),
    createElement("p", { id: "text" }, "Words"),
  );
}

describe("held controls", () => {
  const pointer = (
    id: string,
    kind: string,
    options: { readonly button?: number; readonly isPrimary?: boolean } = {},
  ) => {
    page.window.document.getElementById(id)?.dispatchEvent(
      new page.window.PointerEvent(kind, {
        bubbles: true,
        button: 0,
        isPrimary: true,
        ...options,
      }),
    );
  };
  const held = () =>
    [...document.querySelectorAll("[data-pressed]")].map(({ id }) => id);

  beforeEach(async () => {
    await page.draw(createElement(HeldPage));
  });

  test.each(["pointerup", "pointercancel", "dragstart"])(
    `a control stays pressed until %s (${rerun})`,
    (release) => {
      pointer("inside", "pointerdown");
      expect(held()).toEqual(["free"]);
      pointer("text", release);
      expect(held()).toEqual([]);
    },
  );

  test.each([
    ["a second finger", "free", { isPrimary: false }],
    ["another mouse button", "free", { button: 2 }],
    ["a disabled control", "off", {}],
    ["a control that says it is disabled", "quiet", {}],
    ["plain text", "text", {}],
  ] as const)(`%s holds nothing (${rerun})`, (_, id, options) => {
    pointer(id, "pointerdown", options);
    expect(held()).toEqual([]);
  });

  test(`a page that has gone away no longer holds controls (${rerun})`, async () => {
    await page.draw(createElement("button", { id: "free" }, "Water"));
    pointer("free", "pointerdown");
    expect(held()).toEqual([]);
  });
});
