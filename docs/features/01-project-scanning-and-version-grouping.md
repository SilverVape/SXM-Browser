# 01 — Project Scanning, Version Grouping & Live Watcher

## Overview
Automatically discovers Ableton Live (`.als`) and FL Studio (`.flp`) projects across one or more user-configured directories, groups incremental save files into a single logical project row, extracts `#tag` / `[tag]` metadata, discovers audio bounces, and keeps the UI live-synced with the filesystem.

---

## What We Built
1. **Parallel Directory Scanner (`findProjects`)**: Recursively scans configured `scanPaths` using `fs.promises` and `Promise.all`, ignoring `node_modules`, `.git`, and `.sxm`.
2. **Backup Counting**: Detects `Backup/` subdirectories, counts `.als`/`.flp` backup files (`backupCount`), and includes them in `projectFiles` for reference without cluttering the main list.
3. **Version Grouping (`getBaseName`)**: Producers save files like `Song_v1.flp`, `Song_2.flp`, `Song_final.als`, or `Song_recovered.flp`. `findProjects` strips extensions, tags, and version suffixes (`v\d+`, `\d+(_\d+)*`, `final`, `copy.*`, `recovered.*`), groups by base name, sorts newest-first by `mtimeMs`, and surfaces the latest file as the primary project while keeping older saves in `versions` and `projectFiles`.
4. **Tag Inheritance (`parseTags`)**: Parses `#tag` and `[tag]` tokens from both the parent folder name and the project filename into a deduplicated lowercase `tags` array.
5. **Audio Bounce Discovery (`findAudioFiles`)**: Searches up to `maxDepth = 2` for `.wav`, `.mp3`, and `.flac` files, explicitly skipping `Backup`, `Sliced audio`, `stems`, and `samples` folders so raw sample packs don't pollute project bounces. Results are sorted newest-first by `mtimeMs`.
6. **Live Filesystem Watcher (`setupProjectWatcher`)**: Uses `chokidar` (`depth: 3`, ignoring dotfiles) on all `scanPaths` to watch `addDir`, `unlinkDir`, `add`, `unlink`, and `change` events. Debounces refreshes by `1000ms` and pushes `projects-changed` to `mainWindow.webContents`.
7. **Legacy DB Migration**: On startup in `main.cjs`, automatically renames `kshmr-db.json` to `sxm-db.json` if migrating from the earlier *KSHMR Browser* branding.

---

## How It Works (Architecture & Key Symbols)
- **IPC Channel**: `scan-projects` in `main.cjs` -> `window.electronAPI.scanProjects(dirPaths)` in `preload.cjs`.
- **Scanner**: `findProjects(dir, rootDir, projects, bpmCache)` and `findAudioFiles(dir, depth, maxDepth)` in `scanner.cjs`.
- **Performance Decoupling**: Commit `b18c873` decoupled heavy BPM and audio analysis from `findProjects` so the initial directory scan returns immediately with cached metadata while uncached items are pushed to `metadataQueue` in `main.cjs`.
- **Window Safety**: Commit `e1cc873` added `!mainWindow.isDestroyed()` checks before sending IPC events to prevent `UnhandledPromiseRejectionWarning` on window close.

---

## Key Files
- `scanner.cjs` — `findProjects`, `findAudioFiles`
- `main.cjs` — `setupProjectWatcher`, `scan-projects` IPC handler, DB migration
- `preload.cjs` — `scanProjects`, `updateWatcher`, `onProjectsChanged`
- `src/App.tsx` — `loadData`, `onProjectsChanged` subscription
