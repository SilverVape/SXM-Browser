---
trigger: always_on
description: Keep the local docs/ Master Bible, feature lifecycle docs, and daily logs updated on every piece of work.
---

# Living Documentation Lifecycle Rule

Whenever you brainstorm, design, implement, fix, or ship any feature or bug fix in this workspace, you MUST update the local `docs/` folder before finishing:

1. **Master Bible (`docs/BIBLE.md`)**:
   - Add new brainstormed ideas to **Section 6: Master Ideas & Roadmap Backlog**.
   - Update feature statuses (`Idea` → `Phase X Built` → `Shipped`) and add new rows to **Section 5: Shipped Features Index** when new features are created.
   - Keep architecture and data model sections accurate if new modules, stores, or DB fields are introduced.

2. **Feature Lifecycle Doc (`docs/features/<nn>-<slug>.md`)**:
   - Update the relevant feature's lifecycle doc (or create a new numbered doc from `docs/features/TEMPLATE.md` for a new feature) covering its `Status`, `Idea & Problem Statement`, `Design & Specification`, `Implementation`, `Verification`, and dated `Changelog` entry.

3. **Daily Log (`docs/daily/YYYY-MM-DD.md`)**:
   - Append today's completed work, verification results, key decisions, and next steps to `docs/daily/<today>.md` (creating it from `docs/daily/TEMPLATE.md` if it does not exist yet).
