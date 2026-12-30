import type { ChatConnection } from "@repo/parts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { startSide } from "./start-side";
import type { Side } from "./side";
import { sourceChat } from "./source-chat";
import { sourceSnapshot } from "./source-messages";

type SideProps = Parameters<Side>[0];

type ServerCall = (call?: {
  readonly data?: unknown;
  readonly signal?: AbortSignal;
}) => unknown;

declare global {
  interface Window {
    sourceServer: Readonly<Record<string, ServerCall>>;
  }
}

const { chatScreen, welcomeScreen, savedChatScreen, ChatsList, emptyCard } =
  sourceChat();

const quietReader = {
  name: "Reader",
  card: emptyCard,
  shelf: [],
  once: { firstQuestions: "answered", noteSeen: true },
  note: null,
  notes: "",
};

async function* followSource(
  connection: ChatConnection<never>,
  session: string,
  signal: AbortSignal,
) {
  for await (const snapshot of connection.followChat(session, signal)) {
    if (snapshot === "missing") return;
    yield sourceSnapshot(snapshot);
  }
}

async function firstSnapshot(
  connection: ChatConnection<never>,
  session: string,
) {
  const once = new AbortController();
  for await (const snapshot of followSource(connection, session, once.signal)) {
    once.abort();
    return snapshot;
  }
  return null;
}

function serverFor(connection: ChatConnection<never>): Window["sourceServer"] {
  return {
    readChats: () => connection.listChats(),
    readOpenChat: async (call) => {
      const session = String(call?.data);
      return {
        session,
        chat: await firstSnapshot(connection, session),
        enrichment: [],
      };
    },
    streamChat: (call) =>
      Promise.resolve(
        followSource(
          connection,
          String(call?.data),
          call?.signal ?? new AbortController().signal,
        ),
      ),
    startChat: () => connection.startChat(),
    sendToChat: () => connection.sendMessage("", { id: "", text: "" }),
    readReader: () => Promise.resolve(quietReader),
  };
}

function sourceRouter(props: SideProps, queryClient: QueryClient) {
  const root = createRootRoute({
    loader: () => props.textSize,
    component: Outlet,
  });
  const chat = chatScreen.update({ id: "/_chat", getParentRoute: () => root });
  const children = [
    welcomeScreen.update({ id: "/", path: "/", getParentRoute: () => chat }),
    savedChatScreen.update({
      id: "/chat/$session",
      path: "/chat/$session",
      getParentRoute: () => chat,
    }),
  ];
  return createRouter({
    routeTree: root.addChildren([chat.addChildren(children)]),
    context: { queryClient },
    history: createMemoryHistory({
      initialEntries: [props.open === null ? "/" : `/chat/${props.open}`],
    }),
  });
}

function LoadingList({ textSize }: SideProps) {
  return (
    <div className="reader" data-text-size={textSize}>
      <ChatsList
        chats={[]}
        activeId=""
        books={[]}
        shelf={[]}
        open
        modal={false}
        inert={false}
        loading
      />
    </div>
  );
}

function SourceChat(props: SideProps) {
  const [{ router, queryClient }] = useState(() => {
    window.sourceServer = serverFor(props.connection);
    const queryClient = new QueryClient();
    return { router: sourceRouter(props, queryClient), queryClient };
  });
  if (props.list === "loading") return <LoadingList {...props} />;
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

startSide(SourceChat);
