# Repository glossary

This file owns this repository's domain words.
Follow [the glossary map](GLOSSARY-MAP.md) for context glossaries.
While designing, run `domain-modeling`: it finds the terms and records them here.

## Language

Add terms as `**Term**:` followed by their meaning.
Use `_Avoid_:` for words a name and agent-doc prose must refuse.

### Domain words

**Apps**:
The workspace folder for things a person opens in a browser. Each one uses the Parts and adds nothing to them.

**Storybook**:
The one browsable catalogue of every Part, in every state it can take.

**Example**:
A small made-up chatbot built only from Patterns, its own words, colours, cards and Connection.

**Look check**:
The comparison of the source chat and the moved chat: the same made-up messages, sizes and themes, page code and pictures side by side.

**Parts**:
The library itself: everything a project installs to draw a chatbot.

**Atom**:
One small thing, such as a button or a line of text. It uses no other Part except icons and colours.

**Component**:
A few Atoms doing one job, such as the Message box. It knows nothing about the whole screen.

**Pattern**:
Components working together, such as the whole Thread. It takes messages and actions from a project and never fetches anything.

**Behaviour**:
What a Part does that has no picture of its own, such as reply timing, scroll following and focus.

**Chat**:
One conversation: its title, its messages and what it is doing now.

**Connection**:
How a project carries messages between the chat and whatever answers. The Parts call it and never replace it.

**Fake connection**:
A Connection with made-up messages that streams, fails, retries and goes offline without a model, a key or a network call.
_Avoid_: mock

**Card**:
A project's own content inside a Thread, drawn by the project through a slot.

**Slot**:
A place in a Part that a project fills with its own words or drawing.

**Notice**:
A line that tells the person something went wrong or is waiting for someone.
_Avoid_: toast, alert

**Dock**:
The strip pinned under the Thread that holds the Message box.

**Thread**:
The scrolling list of messages in one Chat.

**Card turn**:
What a Card is told when it is drawn: its place, the answer already given to it, whether the chat is busy, and how to send an answer.

**Chat snapshot**:
The state of one Chat at one moment, as the Connection reports it.

**Outgoing message**:
What a person sends: words, a Picture, or both.

**Failed message**:
An Outgoing message the Connection could not send. It stays whole, belongs to its Chat, and comes back to the Message box when that Chat is open and the box is empty.

**Outgoing picture**:
The picture file in an Outgoing message, with its size and spoken description, so the Thread can keep its place before it loads.

**Saved chat**:
A Chat the Connection can open again, known by its session and title.

**Missing chat**:
A Saved chat the Connection can no longer find. The Parts stop following it, show a Notice and offer a New chat.

**Picture**:
An image with words describing it. A picture a person adds stays in the browser until the Connection sends it.

**Picture intake**:
Choosing, pasting, checking and shrinking a Picture before it is sent.

**Picture preview**:
The small Picture above the Message box, with its state and a remove button.

**Picture card**:
A Card holding one Picture and its buttons.

**Idea**:
One suggestion a person can choose. Choosing it sends an ordinary message.

**Idea card**:
A Card holding one Idea, drawn in a set of three.

**Quick replies**:
A row of Suggestion chips.

**Starters**:
The first Quick replies a new Chat offers, before anything has been asked.

**Suggestion chip**:
A small pill that sends its own words when tapped.

**Message box**:
Where a person writes, adds a Picture and sends.

**Message**:
One entry in a Thread: what the person asked, what came back, a Card or a problem.

**Jump arrow**:
The round button that returns a person to the newest Message.

**Working line**:
The quiet line that says a reply is on its way.

**Chats list**:
The side list of every Chat, a drawer on narrow screens.

**Chat row**:
One Chat in the Chats list.

**Title bar**:
The top strip with the chat's title and the Text size control.

**Text size**:
The person's choice of Standard, Larger or Largest text.

**Chat screen**:
The whole page of a chatbot: Chats list, Title bar and Thread.

**Welcome**:
The empty Thread: a greeting, the Message box and Quick replies.

**Loading thread**:
The shapes shown while a saved Chat opens.

**Skeleton line**:
A plain shape standing in for text that has not arrived.

**Spinner**:
A turning ring that says something is being prepared.

**Pill button**:
The round-ended button for an action, main or quiet.

**Icon button**:
A square button that holds only an Icon and has a spoken name.

**Icon**:
A small drawn symbol.

**Formatted text**:
Reply text with bold, italic and a project's own links.

**Foundations**:
Colours, type, spacing, the reset and press feedback that every Part stands on.

**Stream timing**:
How fast an arriving reply is shown, word by word.

**Thread follow**:
Staying at the end while a Thread grows, and keeping a person's place when they scroll away.

**Announcement**:
Words given to a screen reader when a reply is complete.

**Drawer**:
The Chats list on a narrow screen, opened over the Thread.

**Chat words**:
The words a project gives the Parts: its name, greeting, placeholder and notes.

**Scene**:
One made-up moment of a chat that the Look check draws and records, such as an empty Chat or a reply half way in.

**Side**:
Which chat the Look check draws: the source chat or the Kit.

**Kit**:
This repository's own chat, built from the Parts, as the Look check draws it.

**Control**:
Something in a Scene a person can press or type in, recorded at rest, hovered, focused, pressed and disabled.

**Device**:
A screen size the Look check draws each Scene on: phone, tablet or desktop.

**Theme**:
Light or dark, as the Device asks for it.

**Measurement**:
The page code, sizes, colours and motion settings the Look check reads from a Scene.

**Recording**:
Everything the Look check keeps from one Side: a picture and Measurements for each Scene and Control. A Recording is never replaced.

**Still scene**:
A Scene with every animation finished or held at its start, so two Recordings of it match.

**Checksum**:
A short code worked out from a file's contents, which shows whether a Recording has changed.

**Message content**:
One thing inside a Message: words, a Picture or a Card. A Message holds several, in order.

**Card answer**:
Which Card a person answered and which choice they made. It is saved with the Message, so a reopened Chat still shows it.

**Card choice**:
Whether a Card is still open, has a chosen answer, or belongs to an earlier moment.

**Clock**:
What a Behaviour asks to run something later. A test gives its own Clock and moves it by hand, so nothing sleeps.

**Scripted reply**:
The steps a Fake connection plays as one reply, such as words, a Card, a wait for a person or a problem.

**Story**:
One Part drawn in one state in the Storybook, with any checks that belong to that state.

**Stories file**:
The file beside a Part that holds all its Stories, named after the Part.

**Default export**:
The one value a tool reads from a file it opens by name, such as a Stories file or a settings file.

**Vitest**:
The test runner that opens every Story in a real browser and fails when one breaks.

**Clipboard**:
What the person last copied, words or a Picture, ready to paste into the Message box.

**Shrink**:
To redraw a Picture smaller as a new file before it is sent, which also drops where it was taken.

**Browser test**:
A test that runs Parts in a real browser, because drawing, pasting and opening pictures need one.

**Use**:
How the name of a React hook starts, as in `usePictureIntake`: a Part calls it to take on a Behaviour.

**Scene choice**:
Which Scenes, Devices, Themes and text sizes one run of the Look check draws. Without one it draws every Scene.

**Baseline**:
The Recording of the source chat that the Kit is held to. It never changes, so nobody updates it to make a Difference go away.

**Compare**:
To draw one Side and set it beside the Baseline, page code by page code, Measurement by Measurement and pixel by pixel.

**Difference**:
One place where the drawn Side and the Baseline disagree, such as a missing Scene, a changed line, a Measurement or a picture.

**Left behind on purpose**:
A named element of the source chat that the Kit does not carry, with its reason. Compare takes only that element out of the source's page code, and every report lists it.

**Fixed on purpose**:
One attribute of one element that the Kit changed after the move, with its source value, its Kit value and its reason, and the one background colour that may change with it. Every report lists it.

**Draw again**:
To repeat a drawing whose only Difference is a few stray pixels. It passes only when a later try matches the Baseline exactly, and the report names it either way.

**Prove**:
To plant one small Fault at a time and show that Compare reports it and nothing else.

**Fault**:
A wrong thing planted on purpose, such as a one pixel move, to show that a check would catch it.

**New chat**:
A Chat in which nothing has been sent yet. The Connection does not know it, so it has no session.

**Reader**:
The person using a Chat: who asks, chooses on Cards and reads the replies.

**Browser page**:
The page a test draws Parts on. It is held in memory, unless the test is a Browser test.

**Styles**:
The rules that say how Parts look. One list loads every Part's Styles in the order the look needs.

**Reset**:
The first Styles in the list. They remove what each browser adds by itself, so every Part starts from the same place.

**Colours**:
The named colours every Part uses, each with a light and a dark value. A project changes a name and never a Part.

**Page base**:
What every page holding Parts needs before the first Part: its margin, its letters, the ring around the focused button and the colour of chosen text.

**Press feedback**:
The small dip and dimming a button shows while a finger or a mouse holds it.

**Hidden text**:
Words a screen reader speaks that nobody sees.

**Text size control**:
The three buttons in the Title bar that set the Text size.

**Focus**:
Where typing and keys go now. A Behaviour moves it when something opens, closes or sends, so a person never loses their place.

**Press**:
Touching or clicking a control. The control looks pressed until the person lets go.

**Held controls**:
The controls a person is pressing right now, marked so they look pressed at once.

**Escape**:
The key that closes whatever is open on top, such as the Drawer.

**Narrow**:
A screen too thin to show the Chats list beside the Thread, so the list becomes a Drawer.

**Place**:
Where a person was in a Thread, saved so a reopened Chat returns there.

**Stream pace**:
The rules Stream timing follows: how many letters are due, where words may be cut and what waits its turn.

**Vite**:
The tool that turns an App's files into the page a browser opens, and serves them while a person writes code.

**Build a chatbot**:
The one page guide to the four things a project writes: words, colours, cards and a Connection. Its code is the Example's own.

**Spoken card**:
The words a screen reader says for a Card. The project writes them, because only it knows its Cards.

**State**:
What something is doing or offering right now, such as a Chat that is working, a Picture intake with a Picture ready or a Control being pressed.

## Words that need a qualifier

<!-- BEGIN:agent-repo-template-glossary -->

## Template words

Bootstrap wrote these words, and the Template upgrade rewrites them; a check refuses a hand edit inside this Marked block. Write this repository's own words above it.

**ADR**:
A decision record: one hard-to-reverse design decision and its trade-offs.

**Repository hook**:
This repository's own pre-commit step: an executable file the repository owns
and the template never writes, at the path the first comment in
`.githooks/pre-commit` names. The template's commit hook runs it first; a
non-zero exit stops the commit, and after a zero exit the template's checks
still run.

<!-- END:agent-repo-template-glossary -->
