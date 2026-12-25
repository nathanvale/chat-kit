import { join } from "node:path";
import { type SceneName, scenes } from "./scenes";

export type SourceWords = {
  readonly name: string;
  readonly greeting: string;
  readonly placeholder: string;
  readonly working: string;
  readonly footnote: string;
  readonly beforeReason: string;
  readonly afterReason: string;
  readonly loadingAsked: string;
  readonly loadingReply: string;
  readonly starters: readonly string[];
  readonly rowAboveTheList: string;
  readonly noteBelowTheList: string;
};

declare global {
  interface Window {
    sourceWords?: SourceWords;
  }
}

function parsedText(line: string): string | null {
  if (!line.startsWith('"')) return null;
  const text: unknown = JSON.parse(line);
  return typeof text === "string" ? text : null;
}

export function recordedWords(
  code: string,
  opening: RegExp,
): readonly string[] {
  const lines = code.split("\n").map((line) => line.trimStart());
  return lines.flatMap((line, place) => {
    if (!opening.test(line)) return [];
    const text = lines.slice(place + 1).find((next) => next.startsWith('"'));
    return text === undefined ? [] : [parsedText(text) ?? ""];
  });
}

function first(code: string, opening: RegExp): string {
  const text = recordedWords(code, opening)[0];
  if (text === undefined || text === "") {
    throw new Error(
      `The source recording has no words after ${String(opening)}. Repair: correct that line in src/source-words.ts.`,
    );
  }
  return text;
}

export async function recordedSourceWords(
  baseline: string,
): Promise<SourceWords> {
  const codeOf = (scene: SceneName) =>
    Bun.file(
      join(baseline, "scenes", scene, "desktop-light-standard.html.txt"),
    ).text();
  const empty = await codeOf("empty");
  const sending = await codeOf("sending");
  const loading = await codeOf("loading-thread");
  const waiting = first(await codeOf("waiting-for-a-person"), /^<circle cx/);
  const reason = scenes["waiting-for-a-person"].snapshots[0].waitingFor;
  const [beforeReason, afterReason] = waiting.split(reason);
  const placeholder = /^\s*<textarea .*placeholder=("(?:[^"\\]|\\.)*")/m.exec(
    empty,
  )?.[1];
  if (
    beforeReason === undefined ||
    afterReason === undefined ||
    placeholder === undefined
  ) {
    throw new Error(
      "The source recording has no waiting line or placeholder. Repair: correct their reading in src/source-words.ts.",
    );
  }
  return {
    name: first(empty, /^<span class="side-name"/),
    greeting: first(empty, /^<div class="welcome/),
    placeholder: parsedText(placeholder) ?? "",
    working: first(sending, /^<p class="working"/),
    footnote: first(sending, /^<p class="dock-note"/),
    beforeReason,
    afterReason,
    loadingAsked: first(loading, /^<p class="asked"/),
    loadingReply: first(loading, /^<p class="said"/),
    starters: recordedWords(
      empty,
      /^<button aria-disabled="false" class="idea"/,
    ),
    rowAboveTheList: first(empty, /^<button class="side-row"/),
    noteBelowTheList: first(empty, /^<p class="side-note"/),
  };
}
