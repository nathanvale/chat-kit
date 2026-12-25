---
chat-kit: patch
---

Commits work again once the repository has a remote main: the staged Fallow gate now sees each package's own installed dependencies.

Template-owned edit: `scripts/check-fallow-gate.ts` links only the top `node_modules` folder into its temporary copy, which refuses every commit here, so the repair cannot wait for the next template upgrade.
