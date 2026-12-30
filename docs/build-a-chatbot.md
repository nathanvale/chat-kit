# Build a chatbot

You write four things: words, colours, cards and a connection. The Parts do the rest.

The code below is from the [Example](../apps/example), a small garden chatbot. A test fails if this page and the Example stop matching.

## Start

- Copy `apps/example` to a new folder in `apps`. Leave out `node_modules`, `dist`, `tests` and `bunfig.toml`.
- In `package.json`, change the name and the port.
- There, remove the `test` script, `@repo/test-support`, `axe-core` and `playwright`. Put them back when you add tests.
- In `turbo.json`, remove the `test` part.
- In `index.html`, change the title.
- In `.fallowrc.json`, add your `tsconfig.json` beside the one from the Example.
- Run `bun install` in the main folder.
- Run `bun run dev` in your new folder.

Then write your four things. `bun run check` refuses code that is still a copy of the Example.

Before you commit, the checks also ask for:

- your folder's name in `GLOSSARY.md`
- your files in `public-surface.json`, beside the ones from the Example
- a changeset (`bun run --bun changeset add`)

The Parts are not published, so a chatbot lives in this repository for now.

## 1. Words

`src/words.ts` holds its name, greeting and first suggestions.

```ts
export const words: ChatWords = {
  name: "Potting Shed",
  greeting: "What shall we grow?",
  placeholder: "Ask about your garden",
  working: "Looking through the seed packets.",
  footnote: "Potting Shed can be wrong. Check the seed packet too.",
};
```

## 2. Colours

`src/colours.css` changes named colours. The first value is for light, the second for dark.

```css
  --ground: light-dark(#fbf7ee, #10190f);
  --surface: light-dark(#f2ebda, #1b281a);
```

- Load it after `@repo/parts/styles.css`, so yours win.
- Leave a colour out to keep the one from the Parts.

## 3. Cards

`src/cards.tsx` says how each card is drawn. This one shows quick replies until the person answers.

```tsx
    case "replies":
      return turn.choice.state === "open" ? (
        <QuickReplies
          replies={card.replies}
          label="Quick replies"
          busy={turn.busy}
          onSend={(reply) => turn.choose(reply, reply)}
        />
      ) : null;
```

- `turn.choose(choice, text)` sends the text and remembers the choice.
- `IdeaCards` and `PictureCard` are ready to use too.

## 4. Connection

`src/connection.ts` carries messages. The Example uses a pretend one, so it needs no server or key.

```ts
export const connection = fakeConnection<ExampleCard>({ replies: replyTo });
```

For a real chatbot, write these four functions (the type is `ChatConnection`):

- `listChats` returns the saved chats.
- `startChat` makes a chat and returns its session.
- `sendMessage` sends words, a picture or an answer to a card.
- `followChat` gives the whole chat again each time it changes. It can yield `"missing"` when a chat no longer exists, and the screen then says so and offers a new chat.

Each message passed to `sendMessage` carries `message.id`. Return that value as `sentId` on the saved question in `followChat`, or the message stays shown as waiting.

## Put it together

`src/main.tsx` hands the four things to one screen.

```tsx
  <ChatScreen
    words={words}
    starters={starters}
    connection={connection}
    drawCard={drawCard}
    spokenCard={spokenCard}
    storageKey="potting-shed.text-size"
    pictures
  />,
```

- `storageKey` remembers the text size. Give each chatbot its own.
- `spokenCard` gives a screen reader the words for a card.
- `pictures` is the picture switch. Remove that line to turn pictures off.

## Pictures

A picture can be sent with or without words. In a real connection, `sendMessage` finds it in `message.picture`:

- `file` is a JPEG, already made smaller. Upload this.
- `alt` is what a screen reader speaks. It always says "Picture you added", so save better words if you have them.
- `width` and `height` are its size in pixels. Save them, so nothing jumps while it loads.

Not tried yet on a real iPhone: the camera, the photo library and pasting.

## See every Part

Run `bun run dev` in `apps/storybook`, then open `http://localhost:6107`.

## Safe to change

- Page colours: `--ground`, `--surface`, `--raised`, `--raised-hover`, `--side-ground`, `--hairline`.
- Text colours: `--ink`, `--ink-soft`, `--link`, `--warn`.
- Main button: `--primary-ground`, `--primary-ink`, `--primary-hover`.
- Small touches: `--hover`, `--selection`, `--current-row`, `--chosen-size`, `--scrim`.
- Letters: `--sans`.
- Corners, borders and backgrounds of `.asked`, `.idea`, `.idea-card`, `.picture-card` and `.pill`.

Leave the layout of `.thread`, `.messages`, `.dock` and `.box` alone. Scrolling depends on it.
