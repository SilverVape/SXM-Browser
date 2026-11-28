# 09 — Markdown Notes & Floating Always-On-Top Notepad

## Overview
Full GitHub-Flavored Markdown (GFM) project notes with interactive task checklists—available both inline in the right-hand inspector and in a dedicated **always-on-top Floating Notepad window** that stays visible while working inside Ableton Live or FL Studio.

---

## What We Built
1. **Inline Markdown Inspector (`src/App.tsx`)**:
   - Toggle between edit mode (`<textarea>`) and rendered Markdown (`<ReactMarkdown>`) by clicking the edit icon or clicking directly on the note area.
   - Persists immediately to `dbData.projects[id].notes` via `updateNotes`.
2. **Floating Always-On-Top Window (`createNotesWindow` + `NotesWindow.tsx`)**:
   - Launched via the pop-out button in the inspector/table row (`open-notes-window` IPC) or from the macOS menu bar **System Tray** (`createTray` → `Floating Notes`).
   - Configured with `alwaysOnTop: true`, `titleBarStyle: 'hiddenInset'`, and routed via hash `#/notes` in `src/main.tsx`.
3. **Interactive GFM Checkboxes (`toggleCheckbox`)**:
   - Uses `remark-gfm` and a custom `input` renderer in `NotesWindow.tsx`.
   - Clicking any `- [ ]` / `- [x]` checkbox in rendered mode toggles the exact checkbox index in the underlying Markdown string and saves directly to `sxm-db.json` without entering edit mode.
4. **Cross-Window Sync**:
   - `NotesWindow` listens to `onProjectsChanged` (with a 5s fallback interval) and applies the active `db.theme` (`theme-cyanic` fallback) so both windows stay visually and data-synchronized.

---

## Key Files
- `src/NotesWindow.tsx` — `NotesWindow`, `toggleCheckbox`, `renderers`
- `src/main.tsx` — `#/notes` hash router
- `main.cjs` — `createNotesWindow`, `createTray`, `open-notes-window` IPC
- `src/App.tsx` — inline Markdown editor & pop-out triggers
