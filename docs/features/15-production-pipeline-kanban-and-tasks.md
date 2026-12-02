# 15 — Production Pipeline, Kanban Board & Track Tasks (Jira for Music Producers)

**Status:** `Phase 1 Shipped (PR #3 — main@5962c24)`
**Owner:** Saksham / Antigravity
**Created:** 2026-12-01
**Last Updated:** 2026-12-02

---

## 1. Idea & Problem Statement
Music producers struggle to finish tracks because project browsers treat every song as a flat file list with a binary `Active` / `Done` toggle. Furthermore:
- Clicking **Play** on a new song did not update the right-hand inspector, forcing extra clicks to inspect or edit the song currently playing.
- The right-hand inspector had grown into a long vertical scroll mixing playback, metadata, milestones, plugins, notes, and moodboard all at once.
- There was no structured way to see where every track sits in the production pipeline (`Idea` → `Arrangement` → `Mixing` → `Mastering` → `Released`) or to capture actionable, timestamped mixdown tasks ("tighten sub @ 1:14", "de-ess vocal hook @ 0:48").

---

## 2. Design & Specification
- **Play → Inspector Sync**: Any `togglePlay(audioPath, audioName, projectId)` call with a `projectId` immediately selects that project (`setSelectedProjectId`) and opens the right inspector (`setIsRightSidebarOpen(true)`).
- **6-Stage Production Pipeline**: `Idea`, `Arrangement`, `Mixing`, `Mastering`, `Released`, `Archived`, with backward-compatible normalization (`''` → `Idea`, `'Active'` → `Arrangement`, `'Done'` → `Released`).
- **Track Priority**: `urgent`, `high`, `medium`, `low`, `none` pinned in the inspector header and surfaced as badges on Kanban cards.
- **Kanban Board View (`Board`)**: 5 active drag-and-drop columns (`Idea`, `Arrangement`, `Mixing`, `Mastering`, `Released`) with inline Play/Pause, BPM/Key chips, priority badges, and subtask progress bars.
- **3-Tab Right Inspector**:
  - `Track`: Bounce player, Actionable Tasks & Mix Notes (quick-add, optional `@timestamp` from live playhead via Zustand `usePlayerTimeStore`, seek-on-click, `+ Mixdown` & `+ Release` 1-click templates, progress bar), Collections.
  - `Versions`: Milestones + A/B Compare, Project Files, Export to FLAC, Reveal in Finder.
  - `Creative`: Key/Energy/LUFS/Peak specs, Detected Plugins, Markdown Notes, Moodboard.

---

## 3. Implementation
- **[src/types/production.ts](../../src/types/production.ts)**: Added `ProductionStage`, `TrackPriority`, `TrackTask`, `PRODUCTION_STAGES`, `BOARD_STAGES`, `STAGE_META`, `PRIORITY_META`, `TASK_TEMPLATES` (`mixdown`, `release`), `normalizeStage()`, and `getNextStage()`.
- **[src/components/KanbanBoard.tsx](../../src/components/KanbanBoard.tsx)**: Created lazy-loaded drag-and-drop Kanban board component with HTML5 drag/drop stage updates, inline audio playback, privacy-blur support, and task progress bars.
- **[src/App.tsx](../../src/App.tsx)**:
  - Synced `togglePlay` to right inspector.
  - Added `priority` and `tasks` to `DbData.projects[id]`.
  - Added CRUD helpers (`setProjectStage`, `setProjectPriority`, `addTrackTask`, `toggleTrackTask`, `deleteTrackTask`, `applyTaskTemplate`, `seekToTaskTimestamp`).
  - Added `Board` navigation item in left sidebar and `<Suspense>`-wrapped `<KanbanBoard />`.
  - Upgraded table rows with color-coded stage badges and task count pills (`✓ done/total`).
  - Refactored Right Inspector into the 3-tab Track Sheet (`Track` | `Versions` | `Creative`).
- **[src/Dashboard.tsx](../../src/Dashboard.tsx)**: Aligned `doneProjects` (`Released`) and `activeProjects` (`Arrangement`, `Mixing`, `Mastering`) with the 6-stage pipeline.

---

## 4. Verification
- **TypeScript + Vite Build (`npm run build`)**: Passed with 0 errors (`QuickSearchModal` code-split at 7.52 kB, `KanbanBoard` at 7.91 kB).
- **Live Electron E2E (Subagent CDP QA against real FL Studio library)**:
  - Play → Inspector Sync: **PASS**.
  - Topbar Search auto-switch off Dashboard + Clear (`×`): **PASS**.
  - `⌘K` Quick Song Finder modal (search, inline Play, select → inspector sync): **PASS**.
  - Kanban Board (5 columns, inline search filtering `120 → 3 → 120`, 5 priority filter pills): **PASS**.
  - Rich Markdown Notes (`Write` / `Preview` toggle, 7-button formatting toolbar, `h2`/`strong`/`em`, mixed bullet + task list `list-style-type: disc`, real CDP click toggling `- [ ]` → `- [x]`): **PASS**.
  - Console errors / uncaught exceptions: **0**.

---

## 5. Next Phases
- **Phase 2**: Smart Bounce Ranking + Pin Primary Bounce, Loudness-Matched Reference Track A/B, Collection Sprint deadlines & progress bars, keyboard shortcuts (`1–6` stage move, `T` quick-add task at playhead), auto-advance prompt when all Mixdown tasks complete.

---

## 6. Changelog
- **2026-12-01**: Built and verified Phase 1 (Play → Inspector sync, 6-stage pipeline, priority, Kanban board, 3-tab inspector, timestamped mix tasks & templates).
- **2026-12-01**: Added `QuickSearchModal` (`⌘K`), expanded full-metadata song search + Dashboard auto-switch + Clear (`×`), added Kanban Board inline search & priority filter pills, restored full `.markdown-body` typography, added Write/Preview toggle + Markdown toolbar + AST-line-based interactive GFM checkboxes. Subagent E2E QA passed 100%.
- **2026-12-02**: Squashed and merged PR #3 into `main` (`5962c24`).
