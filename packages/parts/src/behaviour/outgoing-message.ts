import type { CardAnswer } from "./chat";
import type { SendResult } from "./chat-store";
import type { OutgoingMessage } from "./connection";
import {
  heldPicture,
  type PictureActions,
  type PictureIntakeState,
  type PictureStore,
} from "./picture-store";

type FailedSend = {
  readonly chat: string;
  readonly turn: number;
  readonly answer?: CardAnswer;
};

type WrittenMessage = {
  readonly text: string;
  readonly pictures: PictureStore;
  readonly failed: FailedSend | null;
};

type FailedMessage = WrittenMessage & { readonly failed: FailedSend };

export type LeavingMessage = {
  readonly from: "box" | "asked";
  readonly written: FailedMessage;
  readonly outgoing: Omit<OutgoingMessage, "id">;
};

type BoxView = {
  readonly text: string;
  readonly picture: PictureIntakeState;
  readonly pictureActions: PictureActions;
  readonly failed: boolean;
  readonly returns: number;
};

type OutgoingStore = {
  readonly read: () => BoxView;
  readonly subscribe: (listener: () => void) => () => void;
  readonly opened: (chat: string) => void;
  readonly write: (text: string) => void;
  readonly takeWritten: () => LeavingMessage | null;
  readonly takeAsked: (text: string, answer?: CardAnswer) => LeavingMessage;
  readonly ended: (message: LeavingMessage, result: SendResult) => void;
  readonly release: () => void;
};

const hasPicture = ({ pictures }: WrittenMessage): boolean => {
  const state = pictures.read();
  return state.kind === "adding" || heldPicture(state) !== null;
};

const isEmpty = (message: WrittenMessage): boolean =>
  message.text.trim().length === 0 && !hasPicture(message);

const outgoingPicture = (
  taken: ReturnType<PictureActions["take"]>,
): Pick<OutgoingMessage, "picture"> => {
  if (taken.kind !== "taken") return {};
  const { file, preview } = taken.picture;
  const { alt, width, height } = preview;
  return { picture: { file, alt, width, height } };
};

const outgoingAnswer = (
  answer: CardAnswer | undefined,
): Pick<OutgoingMessage, "answer"> => (answer === undefined ? {} : { answer });

export const outgoingStore = (
  newPictures: () => PictureStore,
  firstChat: string,
): OutgoingStore => {
  const listeners = new Set<() => void>();
  const live = new Set<PictureStore>();
  const kept = new Map<string, readonly FailedMessage[]>();
  const held = new Map<number, readonly FailedMessage[]>();
  let chat = firstChat;
  let turns = 0;
  let returns = 0;

  const emptyMessage = (): WrittenMessage => {
    const pictures = newPictures();
    live.add(pictures);
    pictures.subscribe(() => {
      if (box.pictures === pictures) show(box);
    });
    return { text: "", pictures, failed: null };
  };
  const viewOf = ({ text, pictures, failed }: WrittenMessage): BoxView => ({
    text,
    picture: pictures.read(),
    pictureActions: pictures.actions,
    failed: failed !== null,
    returns,
  });

  let box = emptyMessage();
  let view = viewOf(box);

  function show(next: WrittenMessage): void {
    box = isEmpty(next) ? { ...next, failed: null } : next;
    view = viewOf(box);
    for (const listener of listeners) listener();
  }

  function letGo({ pictures }: WrittenMessage): void {
    live.delete(pictures);
    pictures.release();
  }

  function keep(message: FailedMessage): void {
    const { chat: own } = message.failed;
    kept.set(
      own,
      [...(kept.get(own) ?? []), message].toSorted(
        (a, b) => a.failed.turn - b.failed.turn,
      ),
    );
  }

  function comeBack(countReturn = true): void {
    const [oldest, ...later] = kept.get(chat) ?? [];
    if (oldest === undefined || !isEmpty(box)) return;
    kept.set(chat, later);
    const before = box;
    if (countReturn) returns += 1;
    show(oldest);
    letGo(before);
  }

  function opened(next: string): void {
    if (next === chat) return;
    chat = next;
    const { failed } = box;
    if (failed !== null) {
      keep({ ...box, failed });
      show(emptyMessage());
    }
    comeBack();
  }

  function takeWritten(): LeavingMessage | null {
    const leaving = box;
    const taken = leaving.pictures.actions.take();
    if (taken.kind === "still-adding") return null;
    if (taken.kind === "none" && isEmpty(leaving)) return null;
    show(emptyMessage());
    const failed = leaving.failed ?? { chat, turn: (turns += 1) };
    return {
      from: "box",
      written: { ...leaving, failed },
      outgoing: {
        text: leaving.text,
        ...outgoingPicture(taken),
        ...outgoingAnswer(failed.answer),
      },
    };
  }

  const matchesCard = (card: string) => (message: WrittenMessage) =>
    message.failed?.answer?.card === card && !hasPicture(message);

  function holdAnswer(turn: number, { card }: CardAnswer): void {
    const replaced = matchesCard(card);
    const here = kept.get(chat) ?? [];
    const parked = here.filter(replaced);
    kept.set(
      chat,
      here.filter((message) => !replaced(message)),
    );
    const { failed } = box;
    if (failed !== null && replaced(box)) {
      parked.push({ ...box, failed });
      show(emptyMessage());
    }
    if (parked.length > 0) held.set(turn, parked);
  }

  function dropAnswer(targetChat: string, { card }: CardAnswer): void {
    const replaced = matchesCard(card);
    const here = kept.get(targetChat) ?? [];
    kept.set(
      targetChat,
      here.filter((message) => !replaced(message)),
    );
    here.filter(replaced).forEach(letGo);
    if (chat === targetChat && replaced(box)) show({ ...box, text: "" });
  }

  function takeAsked(text: string, answer?: CardAnswer): LeavingMessage {
    const turn = (turns += 1);
    if (answer !== undefined) holdAnswer(turn, answer);
    const answered = outgoingAnswer(answer);
    const failed = { chat, turn, ...answered };
    return {
      from: "asked",
      written: { ...emptyMessage(), text, failed },
      outgoing: { text, ...answered },
    };
  }

  return {
    read: () => view,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    opened,
    write: (text) => {
      const { failed } = box;
      show({
        ...box,
        text,
        failed: failed && { chat: failed.chat, turn: failed.turn },
      });
    },
    takeWritten,
    takeAsked,
    ended: ({ from, written }, result) => {
      const parked = held.get(written.failed.turn) ?? [];
      held.delete(written.failed.turn);
      if (result === "refused" && from === "asked") {
        letGo(written);
        for (const older of parked) keep(older);
        comeBack(false);
        return;
      }
      for (const older of parked) letGo(older);
      if (from === "asked" && written.failed.answer !== undefined) {
        dropAnswer(written.failed.chat, written.failed.answer);
      }
      if (result === "sent") {
        letGo(written);
      } else {
        written.pictures.actions.putBack();
        keep(written);
      }
      comeBack();
    },
    release: () => {
      for (const pictures of live) pictures.release();
      live.clear();
      kept.clear();
      held.clear();
      show(emptyMessage());
    },
  };
};
