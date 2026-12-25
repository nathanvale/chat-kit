---
chat-kit: patch
---

The Parts and the Apps now get the same type-checked lint as the other packages, and the Storybook settings are type-checked.

Template-owned edit: the template's `eslint.config.mjs` names only its own packages, so the Parts and the Apps need their own block there, and the built Storybook must be ignored.
