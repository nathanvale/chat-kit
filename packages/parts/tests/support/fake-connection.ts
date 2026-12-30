import {
  type ChatSnapshot,
  type FakeConnection,
  type FakeConnectionOptions,
  fakeConnection,
  type OutgoingMessage,
} from "../../src";
import { type TestClock, testClock } from "./test-clock";

export type PlantCard = { readonly plant: string };
type Fixture = {
  readonly clock: TestClock;
  readonly connection: FakeConnection<PlantCard>;
};

export const rerun =
  "rerun: bun run --cwd packages/parts test fake-connection.test.ts";
export const pace = 10;
export const wholeReply = 10_000;

export function gardenConnection(
  options: Omit<FakeConnectionOptions<PlantCard>, "clock" | "pace">,
): Fixture {
  const clock = testClock();
  return { clock, connection: fakeConnection({ ...options, clock, pace }) };
}

export async function arrived<T>(
  { clock }: Fixture,
  asked: Promise<T>,
): Promise<T> {
  clock.advance(pace);
  return asked;
}

export async function startedChat(fixture: Fixture): Promise<string> {
  return arrived(fixture, fixture.connection.startChat());
}

export async function send(
  fixture: Fixture,
  session: string,
  message: Omit<OutgoingMessage, "id"> & { readonly id?: string },
): Promise<void> {
  await arrived(
    fixture,
    fixture.connection.sendMessage(session, { id: "msg-test", ...message }),
  );
}

export function follow(
  { connection }: Fixture,
  session: string,
  signal: AbortSignal,
): AsyncIterator<ChatSnapshot<PlantCard> | "missing"> {
  const snapshots = connection.followChat(session, signal);
  return snapshots[Symbol.asyncIterator]();
}

export function waitUntilAborted(signal: AbortSignal): Promise<void> {
  return new Promise<void>((settle) => {
    if (signal.aborted) settle();
    else signal.addEventListener("abort", () => settle(), { once: true });
  });
}

export async function snapshotOf(
  { connection }: Fixture,
  session: string,
): Promise<ChatSnapshot<PlantCard>> {
  for await (const snapshot of connection.followChat(
    session,
    new AbortController().signal,
  )) {
    if (snapshot === "missing") {
      throw new Error(`Chat ${session} was missing. ${rerun}`);
    }
    return snapshot;
  }
  throw new Error(`No snapshot came for ${session}. ${rerun}`);
}
