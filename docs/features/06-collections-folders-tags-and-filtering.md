# 06 — Collections, Folders, Tags, Filtering & Privacy

## Overview
Organizes large project libraries using user-created Collections (EPs, Albums, Playlists), auto-discovered Folders and `#tags`, multi-criteria filtering, favorite-first sorting, and screen-sharing Privacy Mode.

---

## What We Built
1. **Collections (`EP`, `Album`, `Playlist`)**:
   - Created from the left sidebar (`+` button next to Collections).
   - Stored in `dbData.collections` with `id`, `name`, `type`, `projects` (array of project IDs), `status` (`Draft`, `In Progress`, `Mixed`, `Mastered`, `Released`, `Archived`), and `lastModified`.
   - Projects can be toggled into/out of multiple collections via pill buttons in the right sidebar (`toggleProjectInCollection`).
   - Viewing a collection displays a dedicated `collection-header-panel` with track count, last modified timestamp, and release status selector (`updateCollectionStatus`).
2. **Dynamic Folders & `#Tags`**:
   - Automatically aggregates `project.topFolder` counts under **Folders** and parsed `#tag` / `[tag]` tokens under **Tags** in the left sidebar for one-click filtering.
3. **Topbar Search & Filters (`filteredProjects`)**:
   - Live case-insensitive text search on `project.name`.
   - Status filter dropdown (`All Status`, `Active`, `Done`, `-`) and `Hide Done` toggle button.
   - Project status cycles (`''` → `Active` → `Done` → `''`) on badge click (`toggleStatus`).
4. **Favorites-First Sorting**:
   - Hearted projects (`dbData.projects[id].heart`) always pin to the top, followed by `lastModified` descending.
5. **Privacy Mode & Per-Project Hide**:
   - Global **Privacy Mode** (toggled in Settings) and per-project **Hide** (`EyeOff` button calling `toggleHidden`) apply the `.privacy-blur` CSS class to project titles so producers can stream or share screens without leaking unreleased track names.

---

## Key Files
- `src/App.tsx` — `filteredProjects`, `createCollection`, `toggleProjectInCollection`, `updateCollectionStatus`, `toggleHeart`, `toggleStatus`, `toggleHidden`, left sidebar navigation
- `src/Settings.tsx` — Global Privacy Mode toggle
- `src/index.css` — `.privacy-blur`, `.collection-item`, `.status-badge`
