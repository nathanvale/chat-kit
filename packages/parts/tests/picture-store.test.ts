import { describe, expect, test } from "bun:test";
import type { ClipboardReader } from "../src/behaviour/picture-clipboard";
import { pictureStore } from "../src/behaviour/picture-store";

type Shrunk = {
  readonly file: File;
  readonly width: number;
  readonly height: number;
};

const png = (name: string): File =>
  new File([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)], name);
const shrunk = (name: string): Shrunk => ({
  file: new File([], name),
  width: 40,
  height: 30,
});
const fileNamed = (name: string): unknown => expect.objectContaining({ name });
const ready = (name: string) => ({
  file: fileNamed(name),
  preview: {
    src: `blob:${name}`,
    alt: "Picture you added",
    width: 40,
    height: 30,
  },
});

const setUp = (
  shrink: (file: File) => Promise<Shrunk | null> = (file) =>
    Promise.resolve(shrunk(file.name)),
  clipboard: ClipboardReader | null = null,
) => {
  const live = new Set<string>();
  const store = pictureStore({
    shrink,
    clipboard: () => clipboard,
    previews: {
      createObjectURL: (file) => {
        const url = `blob:${file instanceof File ? file.name : "unnamed"}`;
        live.add(url);
        return url;
      },
      revokeObjectURL: (url) => {
        if (!live.delete(url)) throw new Error(`${url} was already released`);
      },
    },
  });
  return {
    store,
    live,
    ...store.actions,
    shown: (): unknown => store.read(),
    take: (): unknown => store.actions.take(),
  };
};

const heldShrinks = () => {
  const waiting = new Map<string, PromiseWithResolvers<Shrunk | null>>();
  const begun = new Map<string, PromiseWithResolvers<void>>();
  const beginning = (name: string): PromiseWithResolvers<void> => {
    const known = begun.get(name) ?? Promise.withResolvers<void>();
    begun.set(name, known);
    return known;
  };
  return {
    shrink: (file: File): Promise<Shrunk | null> => {
      const held = Promise.withResolvers<Shrunk | null>();
      waiting.set(file.name, held);
      beginning(file.name).resolve();
      return held.promise;
    },
    begins: (name: string): Promise<void> => beginning(name).promise,
    finish: (name: string): void => waiting.get(name)?.resolve(shrunk(name)),
  };
};

describe("adding a picture", () => {
  test("goes from none through adding to ready, telling listeners", async () => {
    const { store, add, shown } = setUp();
    const seen: string[] = [];
    const stop = store.subscribe(() => seen.push(store.read().kind));
    expect(store.read()).toEqual({ kind: "none" });
    await add(png("rose"));
    expect(seen).toEqual(["adding", "ready"]);
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("rose"),
    });
    stop();
    await add(png("fern"));
    expect(seen).toEqual(["adding", "ready"]);
  });

  test("replaces the old picture and releases it", async () => {
    const { live, add, shown } = setUp();
    await add(png("rose"));
    await add(png("fern"));
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("fern"),
    });
    expect([...live]).toEqual(["blob:fern"]);
  });

  test("refuses what is no picture and keeps the picture already there", async () => {
    const { add, shown } = setUp();
    await add(png("rose"));
    await add(new File(["seeds"], "seeds"));
    expect(shown()).toEqual({
      kind: "refused",
      reason: "wrong-type",
      kept: ready("rose"),
    });
  });

  test.each([
    ["gives nothing", () => Promise.resolve(null)],
    ["fails", () => Promise.reject(new Error("No canvas"))],
  ])("cannot open a picture when shrinking %s", async (_, shrink) => {
    const { store, add } = setUp(shrink);
    await add(png("rose"));
    expect(store.read()).toEqual({
      kind: "refused",
      reason: "cannot-open",
      kept: null,
    });
  });

  test("ignores the late result of a replaced picture", async () => {
    const held = heldShrinks();
    const { live, add, shown } = setUp(held.shrink);
    const first = add(png("rose"));
    await held.begins("rose");
    const second = add(png("fern"));
    await held.begins("fern");
    held.finish("fern");
    await second;
    held.finish("rose");
    await first;
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("fern"),
    });
    expect([...live]).toEqual(["blob:fern"]);
  });

  test("ignores the late result of a removed picture", async () => {
    const held = heldShrinks();
    const { store, live, add, remove } = setUp(held.shrink);
    const adding = add(png("rose"));
    await held.begins("rose");
    remove();
    held.finish("rose");
    await adding;
    expect(store.read()).toEqual({ kind: "removed" });
    expect(live.size).toBe(0);
  });

  test("ignores the late refusal of a removed file", async () => {
    const { store, add, remove } = setUp();
    const adding = add(new File(["seeds"], "seeds"));
    remove();
    await adding;
    expect(store.read()).toEqual({ kind: "removed" });
  });
});

test("removing a ready picture releases it", async () => {
  const { store, live, add, remove } = setUp();
  await add(png("rose"));
  remove();
  expect(store.read()).toEqual({ kind: "removed" });
  expect(live.size).toBe(0);
});

test("closing a refusal removes no picture", async () => {
  const { store, add, remove } = setUp();
  await add(new File(["seeds"], "seeds"));
  remove();
  expect(store.read()).toEqual({ kind: "none" });
});

describe("sending", () => {
  test("takes nothing when there is no picture", () => {
    expect(setUp().take()).toEqual({ kind: "none" });
  });

  test("does not take a picture that is still being added", async () => {
    const { store, add, take } = setUp();
    const adding = add(png("rose"));
    expect(take()).toEqual({ kind: "still-adding" });
    await adding;
    expect(store.read().kind).toBe("ready");
  });

  test("empties the box and keeps the preview alive for the thread", async () => {
    const { store, live, add, take } = setUp();
    await add(png("rose"));
    expect(take()).toEqual({ kind: "taken", picture: ready("rose") });
    expect(store.read()).toEqual({ kind: "none" });
    expect([...live]).toEqual(["blob:rose"]);
  });

  test("takes the kept picture after another file was refused", async () => {
    const { add, take } = setUp();
    await add(png("rose"));
    await add(new File(["seeds"], "seeds"));
    expect(take()).toEqual({ kind: "taken", picture: ready("rose") });
  });

  test("puts a failed picture back so it can be taken again", async () => {
    const { live, add, take, putBack, shown } = setUp();
    await add(png("rose"));
    take();
    expect(putBack()).toEqual({ kind: "put-back" });
    expect(shown()).toEqual({
      kind: "failed-to-send",
      picture: ready("rose"),
    });
    expect(take()).toEqual({ kind: "taken", picture: ready("rose") });
    expect([...live]).toEqual(["blob:rose"]);
  });

  test("puts nothing back when the message had no picture", async () => {
    const { store, live, add, take, putBack } = setUp();
    await add(png("rose"));
    take();
    take();
    expect(putBack()).toEqual({ kind: "none" });
    expect(store.read()).toEqual({ kind: "none" });
    expect(live.size).toBe(0);
  });

  test("hands the older picture back when a newer picture is ready", async () => {
    const { store, live, add, take, putBack, shown } = setUp();
    await add(png("rose"));
    take();
    await add(png("fern"));
    const returned = putBack();
    expect(returned.kind).toBe("not-put-back");
    expect(returned.kind === "not-put-back" ? returned.file.name : "").toBe(
      "rose",
    );
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("fern"),
    });
    expect([...live]).toEqual(["blob:fern"]);
    store.release();
    expect(live.size).toBe(0);
  });

  test("hands the older picture back when a newer picture is still opening", async () => {
    const held = heldShrinks();
    const { store, live, add, take, putBack, shown } = setUp(held.shrink);
    const first = add(png("rose"));
    await held.begins("rose");
    held.finish("rose");
    await first;
    take();
    const opening = add(png("fern"));
    await held.begins("fern");
    const returned = putBack();
    expect(returned.kind).toBe("not-put-back");
    expect(returned.kind === "not-put-back" ? returned.file.name : "").toBe(
      "rose",
    );
    expect(live.size).toBe(0);
    held.finish("fern");
    await opening;
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("fern"),
    });
    expect([...live]).toEqual(["blob:fern"]);
    store.release();
    expect(live.size).toBe(0);
  });

  test("leaving releases the picture being sent and the one in the box", async () => {
    const { store, live, add, take } = setUp();
    await add(png("rose"));
    take();
    await add(png("fern"));
    store.release();
    expect(store.read()).toEqual({ kind: "none" });
    expect(live.size).toBe(0);
  });
});

describe("pasting", () => {
  const clipboardWith = (picture: File): ClipboardReader => ({
    read: () =>
      Promise.resolve([
        { types: ["image/png"], getType: () => Promise.resolve(picture) },
      ]),
  });
  const emptyClipboard: ClipboardReader = {
    read: () => Promise.resolve([]),
  };

  test("adds the picture on the clipboard", async () => {
    const { pasteFromClipboard, shown } = setUp(
      undefined,
      clipboardWith(png("rose")),
    );
    await pasteFromClipboard();
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("pasted"),
    });
  });

  test.each([
    ["an empty clipboard", emptyClipboard],
    ["a browser without a clipboard", null],
  ])("says there is nothing to paste for %s", async (_, clipboard) => {
    const { add, pasteFromClipboard, shown } = setUp(undefined, clipboard);
    await add(png("rose"));
    await pasteFromClipboard();
    expect(shown()).toEqual({
      kind: "refused",
      reason: "nothing-to-paste",
      kept: ready("rose"),
    });
  });

  test("a paste into the box adds its picture, and a paste without one is left alone", async () => {
    const { store, paste, take, shown } = setUp();
    const added = Promise.withResolvers<void>();
    store.subscribe(() => {
      if (store.read().kind === "ready") added.resolve();
    });
    let prevented = 0;
    const pasting = (...files: readonly File[]) => ({
      clipboardData: { files, getData: () => "" },
      preventDefault: () => {
        prevented += 1;
      },
    });
    paste(pasting(new File(["soil"], "note", { type: "text/plain" })));
    expect(shown()).toEqual({ kind: "none" });
    expect(prevented).toBe(0);
    paste(pasting(new File([png("rose")], "rose", { type: "image/png" })));
    await added.promise;
    expect(prevented).toBe(1);
    expect(take()).toEqual({ kind: "taken", picture: ready("rose") });
  });

  test("an empty clipboard does not stop a picture being added", async () => {
    const held = heldShrinks();
    const { store, add, pasteFromClipboard, shown } = setUp(
      held.shrink,
      emptyClipboard,
    );
    const adding = add(png("rose"));
    await held.begins("rose");
    await pasteFromClipboard();
    expect(store.read()).toEqual({ kind: "adding", kept: null });
    held.finish("rose");
    await adding;
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("rose"),
    });
  });

  test("a picture that opens during the clipboard read waits for its end", async () => {
    const held = heldShrinks();
    const clipboard =
      Promise.withResolvers<Awaited<ReturnType<ClipboardReader["read"]>>>();
    const { add, take, pasteFromClipboard, shown } = setUp(held.shrink, {
      read: () => clipboard.promise,
    });
    const adding = add(png("rose"));
    await held.begins("rose");
    const pasting = pasteFromClipboard();
    held.finish("rose");
    await adding;
    expect(shown()).toEqual({ kind: "adding", kept: ready("rose") });
    expect(take()).toEqual({ kind: "still-adding" });
    clipboard.resolve([]);
    await pasting;
    expect(shown()).toEqual({
      kind: "refused",
      reason: "nothing-to-paste",
      kept: ready("rose"),
    });
  });

  test("a late clipboard does not undo a newer choice", async () => {
    const clipboard =
      Promise.withResolvers<Awaited<ReturnType<ClipboardReader["read"]>>>();
    const { add, pasteFromClipboard, shown } = setUp(undefined, {
      read: () => clipboard.promise,
    });
    const pasting = pasteFromClipboard();
    await add(png("fern"));
    clipboard.resolve(await clipboardWith(png("rose")).read());
    await pasting;
    expect(shown()).toEqual({
      kind: "ready",
      picture: ready("fern"),
    });
  });
});
