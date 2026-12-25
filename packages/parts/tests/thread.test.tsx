import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { Thread } from "../src";
import { asked, gardenChat, reply, words } from "./support/chat-messages";

const rerun = "rerun: bun run --cwd packages/parts test thread.test.tsx";

const drawnFor = (session: string) =>
  renderToString(
    <Thread
      chat={{
        ...gardenChat([
          asked("asked", "Hi"),
          reply("reply", words("words", "Hello.")),
        ]),
        session,
      }}
      busy={false}
      draft=""
      words={{
        name: "Garden",
        greeting: "Hello",
        placeholder: "Ask",
        working: "Looking.",
        footnote: "Check the label.",
      }}
      onDraft={() => {}}
      onSend={() => {}}
      onAsk={() => {}}
      ideas={[]}
      drawCard={() => undefined}
    />,
  );

describe("a thread drawn on the server", () => {
  test(`it stays hidden until its script has found the saved place (${rerun})`, () => {
    const page = drawnFor("shade");
    expect(page).toContain('data-settling=""');
    expect(page).toContain('sessionStorage.getItem("thread-place:shade")');
    expect(page.indexOf("<script>")).toBeGreaterThan(
      page.indexOf("Check the label."),
    );
  });

  test(`a session name cannot end the script early (${rerun})`, () => {
    const page = drawnFor("</script><b>shade</b>");
    expect(page.match(/<\/script>/gu)).toHaveLength(1);
    expect(page).toContain("\\u003c/script>\\u003cb>shade");
  });
});
