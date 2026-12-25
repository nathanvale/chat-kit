import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { chatFrom, newChat } from "../../behaviour/chat";
import { ChatsList } from "./chats-list";

const chats = [
  newChat<never>("new-chat-0"),
  chatFrom<never>("shade", "What can I plant in a small shady yard?"),
  chatFrom<never>("rain", "Will it rain this week?"),
  chatFrom<never>("snacks", "Snacks for a long walk"),
];

const phone = { viewport: { value: "phone" } };

const meta = {
  title: "Patterns/Chats list",
  component: ChatsList<never>,
  args: {
    name: "Garden helper",
    chats,
    activeId: "shade",
    open: false,
    modal: false,
    inert: false,
    loading: false,
    onNew: fn(),
    onChoose: fn(),
  },
  decorators: [
    (Story) => (
      <div className="reader">
        <Story />
        <main className="main" />
      </div>
    ),
  ],
  parameters: {
    layout: "fullscreen",
    docs: { story: { inline: false, height: "480px" } },
  },
} satisfies Meta<typeof ChatsList<never>>;

export default meta;

type Story = StoryObj<typeof meta>;

export const BesideTheThread: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const list = canvas.getByRole("list", { name: "Chats" });
    await expect(list.children).toHaveLength(4);
    const shade = canvas.getByRole("button", {
      name: "What can I plant in a small shady yard?",
    });
    const filled = [...list.querySelectorAll(".side-row")].filter(
      (row) => getComputedStyle(row).backgroundColor !== "rgba(0, 0, 0, 0)",
    );
    await expect(filled).toEqual([shade]);
    await expect(shade).toHaveAttribute("aria-current", "true");
    const [newChatButton] = canvas.getAllByRole("button", { name: "New chat" });
    newChatButton?.focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onNew).toHaveBeenCalledTimes(1);
    await userEvent.click(
      canvas.getByRole("button", { name: "Will it rain this week?" }),
    );
    await expect(args.onChoose).toHaveBeenCalledExactlyOnceWith(chats[2]);
  },
};

export const OpenDrawer: Story = {
  args: { open: true, modal: true },
  globals: phone,
  play: async ({ canvas }) => {
    const drawer = canvas.getByRole("dialog", { name: "Chats" });
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("aria-modal", "true");
    await expect(drawer.getBoundingClientRect().width).toBe(288);
  },
};

export const ClosedDrawer: Story = {
  args: { inert: true },
  globals: phone,
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await expect(canvas.queryByRole("navigation")).toBeNull();
  },
};

export const NoChats: Story = {
  args: { chats: [] },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 2, name: "Chats" }),
    ).toBeVisible();
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
  },
};

export const Loading: Story = {
  args: { chats: [], loading: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(1);
    await expect(
      canvasElement.querySelectorAll(".side-list.skeleton .side-row"),
    ).toHaveLength(4);
  },
};

export const LoadingOnAPhone: Story = {
  args: { chats: [], loading: true, open: true, modal: true },
  globals: phone,
};

export const ManyChats: Story = {
  args: {
    chats: Array.from({ length: 40 }, (_, week) =>
      chatFrom<never>(
        `week-${String(week)}`,
        `What do I do in week ${String(week + 1)}?`,
      ),
    ),
    activeId: "week-2",
  },
  play: async ({ canvasElement }) => {
    const side = canvasElement.querySelector(".side");
    await expect(side?.clientHeight).toBe(window.innerHeight);
    await expect(side?.scrollHeight).toBeGreaterThan(window.innerHeight);
  },
};

export const AroundTheList: Story = {
  args: {
    aboveList: (
      <button type="button" className="side-row">
        About this garden
      </button>
    ),
    belowList: <p className="side-note">Nothing planted yet</p>,
  },
  play: async ({ canvas }) => {
    const above = canvas.getByRole("button", { name: "About this garden" });
    await expect(above.nextElementSibling?.id).toBe("chats-label");
    await expect(
      canvas.getByText("Nothing planted yet").previousElementSibling?.tagName,
    ).toBe("UL");
  },
};
