import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MessageBox } from "../src/components/message-box/message-box";

test("a message box without pictures keeps the source chat's page code", () => {
  expect(
    renderToStaticMarkup(
      <MessageBox
        draft="Peas"
        placeholder="Ask about your garden"
        busy={false}
        onDraft={() => undefined}
        onSend={() => undefined}
      />,
    ),
  ).toBe(
    '<form class="box" style="view-transition-name:dock"><label class="sr-only" for="message-box">Message</label><textarea id="message-box" rows="1" enterKeyHint="send" placeholder="Ask about your garden">Peas</textarea><button type="submit" class="send" aria-label="Send"><svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V5.5M6 11.5l6-6 6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></button></form>',
  );
});
