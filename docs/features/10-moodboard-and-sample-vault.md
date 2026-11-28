# 10 — Moodboard & Sample Vault

## Overview
Two creative-workflow utilities built directly into the project inspector: a visual **Moodboard** for storing album art / reference aesthetics inside each project, and a **Sample Vault** exporter for archiving finished bounces into a centralized sample library.

---

## What We Built
1. **Per-Project Moodboard (`add-moodboard-image` IPC)**:
   - Clicking `+` in the Moodboard section opens a native file picker filtered to `jpg`, `png`, `jpeg`, `webp`.
   - Copies the chosen image into `<projectPath>/.sxm/moodboard/` so it travels with the project folder.
   - `scanner.cjs` reads `.sxm/moodboard/` during `findProjects`, and `App.tsx` renders a responsive 2-column square image grid using `file://` URLs.
2. **Sample Vault Exporter (`send-to-vault` IPC)**:
   - Producers configure a master `sampleVaultPath` folder in **Settings → Storage & Paths**.
   - Clicking the Disc icon (`Send to Sample Vault`) next to the Bounce player copies the active bounce into `sampleVaultPath` named `<projectName><ext>`.
   - **Collision Protection**: If a file with that name already exists in the Vault, `main.cjs` automatically appends a timestamp (`<projectName>_<Date.now()><ext>`) instead of overwriting.

---

## Key Files
- `main.cjs` — `add-moodboard-image`, `send-to-vault` IPC handlers
- `preload.cjs` — `addMoodboardImage`, `sendToVault`
- `scanner.cjs` — moodboard directory scanning in `findProjects`
- `src/App.tsx` — Moodboard grid & Send to Sample Vault button
- `src/Settings.tsx` — `setVaultPath` configuration UI
