---
"@repo/parts": minor
---

Add the `textSize` prop to the chat screen and publish `textSizeOf`, so a server can draw the saved text size. Without the prop, a page drawn on a server now takes the saved size when it starts, and the text size buttons work.
