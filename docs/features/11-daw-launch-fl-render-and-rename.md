# 11 — DAW Launching, FL Studio FLAC Render & Project Rename

## Overview
Bridges the browser directly to the producer's local DAWs and filesystem—allowing one-click project opening, Finder reveal, headless FL Studio audio rendering, and optimistic in-app folder renaming.

---

## What We Built
1. **Direct DAW Launch & Finder Reveal**:
   - `launch-ableton` IPC calls `shell.openPath(filePath)` to open the `.als` or `.flp` file (or a specific historical save/backup from the **Project Files** list on double-click) in the OS-associated DAW.
   - `open-in-finder` IPC calls `shell.showItemInFolder(filePath)` to highlight the project folder in macOS Finder.
2. **Headless FL Studio Export to FLAC (`render-fl-project` IPC)**:
   - For `type === 'fl-studio'` projects, the right sidebar displays an **Export to FLAC** button.
   - Invokes `/Applications/FL Studio 2026.app/Contents/MacOS/OsxFL` via `execFileAsync` with CLI flags `['/R', '/Eflac', flpPath]`.
   - Shows a live rendering state (`isRendering[project.id]`) and triggers `loadData()` upon completion so the newly rendered `.flac` bounce appears immediately in the player.
3. **Optimistic Project Rename (`rename-project` IPC)**:
   - Inline edit button next to the project title in the right sidebar.
   - Calls `fs.promises.rename(oldPath, newPath)` in `main.cjs` while optimistically updating `projects` state and `selectedProjectId` (preserving the derived project ID prefix) before `chokidar` triggers a background rescan.

---

## Key Files
- `main.cjs` — `launch-ableton`, `open-in-finder`, `render-fl-project`, `rename-project`
- `preload.cjs` — IPC bindings
- `src/App.tsx` — Project table `Project` / `Folder` buttons, `isRenaming` inline editor, `Project Files` double-click, `Export to FLAC` button
