---
"@repo/parts": minor
---

Return `"sent"`, `"failed"` or `"refused"` from `useChat().send`, attach a kit-generated `id` to `OutgoingMessage` that saved questions echo in `sentId` to clear waiting sends and mark history, hold waiting sends as a list on `Chat.sending`, and return a named `PutBackResult` from `putBack` with the older picture file when a newer picture is held.
