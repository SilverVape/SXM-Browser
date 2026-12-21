# SXM Browser — Master Bible

> **SXM Browser** (originally *KSHMR Browser*) is a cross-DAW desktop studio hub — and **Jira / Linear for Music Producers** — built with **Electron, React 19, TypeScript, and Python** for **Ableton Live (`.als`)** and **FL Studio (`.flp`)**. It turns chaotic project folders into a searchable, playable, version-controlled production pipeline.

---

## 1. Documentation Lifecycle (Living Docs System)

Every time we brainstorm, build, fix, or ship anything in this repository, we maintain three living layers inside `docs/`:

1. **Master Bible (`docs/BIBLE.md`)** — The single source of truth for product vision, architecture, data model, shipped features, and the **Master Ideas & Roadmap Backlog**.
2. **Feature Lifecycle Docs (`docs/features/<nn>-<slug>.md`)** — One dedicated file per feature tracking its full lifecycle: `Idea & Problem` → `Design & Spec` → `Implementation` → `Verification` → `Changelog` → `Next Phases`. Use [TEMPLATE.md](./features/TEMPLATE.md) for new features.
3. **Daily Engineering Logs (`docs/daily/YYYY-MM-DD.md`)** — Chronological log of what was built, fixed, verified, decided, and queued each day. Use [TEMPLATE.md](./daily/TEMPLATE.md).

---

## 2. Core Vision & Problem Statement

Music producers accumulate hundreds of project folders containing `.als` and `.flp` files, auto-saved backups, exported `.wav`/`.mp3`/`.flac` bounces, reference images, and scattered notes. Standard OS file browsers (Finder / Explorer) cannot:
1. Preview the latest bounce directly alongside project metadata (BPM, Musical Key, Energy, LUFS/Peak, VST Plugins).
2. Group cluttered versioned saves (`Track_v1.flp`, `Track_v2_final.flp`, `Backup/`) into one clean project entry without polluting sibling projects in shared folders.
3. Track a track's actual production stage (`Idea` → `Arrangement` → `Mixing` → `Mastering` → `Released` → `Archived`), priority, and timestamped mixdown tasks.
4. Snapshot and **A/B compare** an older mix milestone against the current mix in sync.
5. Track production streaks, completion rates, and EP/Album release pipelines.

**SXM Browser** solves this without forcing producers to move or reorganize their existing hard drive folders. All app-level metadata lives in `sxm-db.json` (Electron `userData`), while per-project artifacts live quietly inside a hidden `.sxm/` folder inside each project directory.

---

## 3. System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    Renderer Process (React 19 + Vite)                   │
│  App.tsx • KanbanBoard.tsx • Dashboard.tsx • ProjectGraph.tsx           │
│  Settings.tsx • NotesWindow.tsx • Zustand (store.ts) • react-virtuoso   │
│  WaveSurfer.js • Framer Motion • Tailwind v3 + Shadcn • themes.css      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ window.electronAPI (contextBridge)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     Preload & Electron Main Process                     │
│  preload.cjs • main.cjs (IPC Handlers, Tray, Chokidar, Metadata Queue)  │
└──────┬────────────────────────┬────────────────────────┬────────────────┘
       │                        │                        │
       ▼                        ▼                        ▼
┌──────────────┐       ┌────────────────┐       ┌────────────────────────┐
│ scanner.cjs  │       │   mailer.cjs   │       │  Python Sidecars       │
│ • findProjects       │ • chokidar     │       │  • flp_parser.py       │
│ • extractBPM │       │   .wav watcher │       │    (pyflp BPM & VSTs)  │
│   (.als XML) │       │ • nodemailer   │       │  • analyze_audio.py    │
│ • findAudio  │       │   SMTP alerts  │       │    (Key, Energy, LUFS) │
└──────────────┘       └────────────────┘       └────────────────────────┘
```

### Tech Stack
| Layer | Technologies |
| :--- | :--- |
| **Desktop Shell** | Electron `^29.4.6`, `electron-builder` (`asar: false`, macOS `.dmg` target) |
| **Frontend UI** | React `^19.2.8`, TypeScript `~6.0.2`, Vite `^5.4.21`, Zustand, `react-virtuoso`, Framer Motion `^13.1.0`, Tailwind CSS v3 + Shadcn (`@base-ui/react`), Lucide React |
| **Audio & Visualization** | `wavesurfer.js` `^7.12.11`, `react-force-graph-2d` `^1.29.1`, `react-activity-calendar` `^3.2.1`, `react-markdown` + `remark-gfm` |
| **Backend / File I/O** | Node.js `fs.promises`, `chokidar` `^3.6.0`, `fast-xml-parser` `^5.10.1`, `nodemailer` `^9.0.5` |
| **Audio / DAW Sidecars** | Python 3 `venv` with `pyflp`, `librosa`, `numpy` |

---

## 4. Data & Persistence Model

1. **Global App Database (`sxm-db.json`)**: Stored in `app.getPath('userData')`. Stores `scanPaths`, `sampleVaultPath`, `theme`, `autoPlayAudio`, `artistProfile`, `collections`, and per-project `DbData.projects[id]` (`status` / `ProductionStage`, `priority`, `tasks`, `heart`, `hidden`, `notes`, `markers`, `plays`, `opens`, `key`, `energy`, `lufs`, `peak`, `plugins`, `linkedAudioPath`).
2. **BPM & Plugin Cache (`bpm-cache.json` / `bpmCache.json`)**: Stored in `userData`, keyed by `projectFilePath` and file `mtime`.
3. **Per-Project Hidden Folder (`.sxm/`)**:
   - `.sxm/audioCache.json` — Cached `librosa` key, RMS energy, LUFS, and True Peak keyed by `wavPath` + `mtime`.
   - `.sxm/moodboard/` — Local copies of inspiration images.
   - `.sxm/milestones/` — `manifest.json` plus timestamped folders containing `project.flp`/`.als` and `bounce.wav`.
   - Multi-project shared folder isolation uses `.sxm/<fileBase>/` and filename-scored audio matching.

---

## 5. Shipped Features Index

| # | Feature | Lifecycle Doc | Primary Files | Status |
| :--- | :--- | :--- | :--- | :--- |
| 01 | **Project Scanning, Version Grouping & Multi-Project Isolation** | [01-project-scanning-and-version-grouping.md](./features/01-project-scanning-and-version-grouping.md) | `scanner.cjs`, `main.cjs` | `Shipped` |
| 02 | **DAW Metadata, Async BPM & VST Plugin Extraction** | [02-daw-metadata-and-bpm-extraction.md](./features/02-daw-metadata-and-bpm-extraction.md) | `scanner.cjs`, `flp_parser.py`, `main.cjs` | `Shipped` |
| 03 | **Audio Analysis (Key, Energy, LUFS & Peak)** | [03-audio-analysis-key-and-energy.md](./features/03-audio-analysis-key-and-energy.md) | `analyze_audio.py`, `scanner.cjs`, `main.cjs` | `Shipped` |
| 04 | **Waveform Audio Player, Sync & Timestamped Markers** | [04-waveform-player-and-timestamped-markers.md](./features/04-waveform-player-and-timestamped-markers.md) | `src/App.tsx`, `src/store.ts` | `Shipped` |
| 05 | **Milestones, Restore & Synchronized A/B Comparison** | [05-milestones-and-ab-comparison.md](./features/05-milestones-and-ab-comparison.md) | `main.cjs`, `src/App.tsx` | `Shipped` |
| 06 | **Collections, Folders, Tags, Camelot Sort & Privacy** | [06-collections-folders-tags-and-filtering.md](./features/06-collections-folders-tags-and-filtering.md) | `src/App.tsx` | `Shipped` |
| 07 | **Artist Profile, Streaks, Heatmap & Analytics Dashboard** | [07-dashboard-analytics-and-artist-profile.md](./features/07-dashboard-analytics-and-artist-profile.md) | `src/Dashboard.tsx` | `Shipped` |
| 08 | **Project Mind Map (2D Force Graph)** | [08-project-mind-map.md](./features/08-project-mind-map.md) | `src/components/ProjectGraph.tsx` | `Shipped` |
| 09 | **Markdown Notes & Floating Always-On-Top Notepad** | [09-markdown-notes-and-floating-notepad.md](./features/09-markdown-notes-and-floating-notepad.md) | `src/NotesWindow.tsx`, `main.cjs`, `src/App.tsx` | `Shipped` |
| 10 | **Moodboard, Sample Vault & Native Drag-Out** | [10-moodboard-and-sample-vault.md](./features/10-moodboard-and-sample-vault.md) | `main.cjs`, `src/App.tsx`, `src/Settings.tsx` | `Shipped` |
| 11 | **DAW Launching, FL Studio FLAC Render & Rename** | [11-daw-launch-fl-render-and-rename.md](./features/11-daw-launch-fl-render-and-rename.md) | `main.cjs`, `src/App.tsx` | `Shipped` |
| 12 | **Bounce Watcher & SMTP Email Notifications** | [12-bounce-watcher-and-email-notifications.md](./features/12-bounce-watcher-and-email-notifications.md) | `mailer.cjs`, `main.cjs` | `Shipped` |
| 13 | **Multi-Theme Engine, Cyanic Ocean & UI Architecture** | [13-theming-system-and-ui-architecture.md](./features/13-theming-system-and-ui-architecture.md) | `src/themes.css`, `src/index.css`, `src/Settings.tsx` | `Shipped` |
| 14 | **Packaging, Bundled Python Venv & Distribution** | [14-packaging-and-distribution.md](./features/14-packaging-and-distribution.md) | `package.json`, `main.cjs`, `preload.cjs` | `Shipped` |
| 15 | **Production Pipeline, Kanban Board & Track Tasks (Jira for Producers)** | [15-production-pipeline-kanban-and-tasks.md](./features/15-production-pipeline-kanban-and-tasks.md) | `src/types/production.ts`, `src/components/KanbanBoard.tsx`, `src/components/QuickSearchModal.tsx`, `src/App.tsx` | `Phase 1 Shipped` |
| 16 | **SoundCloud-Style Waveform Comments & Listening Room** | [16-waveform-comments-and-listening-room.md](./features/16-waveform-comments-and-listening-room.md) | `src/components/ListeningRoom.tsx`, `src/App.tsx` | `Shipped (PR #12)` |
| 17 | **Release Builder, Studio Timer, Smart Bounces, Ref A/B, Readiness Ring & Demo Roulette** | [17-release-builder-timer-bounces-ref-roulette.md](./features/17-release-builder-timer-bounces-ref-roulette.md) | `src/components/ReleaseBuilder.tsx`, `src/components/ReadinessRing.tsx`, `src/components/DemoRouletteModal.tsx`, `src/App.tsx` | `Shipped (PR #13)` |

---

## 6. Master Ideas & Roadmap Backlog

All product ideas, producer pain points, and upcoming phases live here. Move ideas into `docs/features/` once they enter active design/implementation.

### Phase 1 — Production Pipeline Foundation (`Shipped — PR #3`)
- [x] **Play → Right Inspector Sync**: Clicking Play on any track immediately selects it and syncs the inspector.
- [x] **6-Stage Pipeline & Priority**: `Idea` → `Arrangement` → `Mixing` → `Mastering` → `Released` → `Archived` + `Urgent` / `High` / `Medium` / `Low` / `None`.
- [x] **Drag-and-Drop Kanban Board + Inline Search & Priority Filters**: Visual pipeline columns with inline audio playback, subtask progress bars, board search, and priority filter pills.
- [x] **Universal Song Search & `⌘K` Quick Song Finder**: Spotlight-style Quick Song Finder (`QuickSearchModal.tsx`) with inline Play, keyboard navigation, and full-metadata search (name, folder, BPM, key, tags, plugins, bounces, notes, tasks, stage, priority) + auto-switch off Dashboard/Mind Map.
- [x] **3-Tab Right Inspector (`Track` | `Versions` | `Creative`)**: Clean decluttered track sheet.
- [x] **Timestamped Mix Tasks & Templates**: Actionable checklist items that can stamp the live `@timestamp`, seek on click, and populate via `+ Mixdown` / `+ Release` 1-click templates.
- [x] **Rich Markdown Notes**: Restored full Markdown typography (`h1–h4`, `strong`, `em`, `ul`/`ol`, `blockquote`, `code`/`pre`, `table`, `hr`, `del`), Write/Preview toggle, formatting toolbar, and interactive GFM task checkboxes (`- [ ]` ↔ `- [x]`).

### Phase 2 — "Finish Songs, Not Hard Drive Loops" Core (`Shipped — PR #12 & PR #13`)
- [x] **SoundCloud-Style Waveform Comments** ([#4](https://github.com/SilverVape/SXM-Browser/issues/4)): Right-click anywhere on the waveform to drop a timestamped comment pin directly on the wave; hover/click to preview & jump; 1-click convert any comment into an actionable Track Task.
- [x] **Listening Room ("Loved & Focus" Player Mode)** ([#5](https://github.com/SilverVape/SXM-Browser/issues/5)): A dedicated, distraction-free streaming-style player interface (Spotify/SoundCloud feel for your own unreleased music) that ONLY plays your hearted/focus tracks — built for focused listening and rapid feedback without folder clutter.
- [x] **Visual EPs & Albums (Release Builder)** ([#6](https://github.com/SilverVape/SXM-Browser/issues/6)): Turn Collections into real visual EPs/Albums with custom cover art, drag-to-order tracklist, BPM/Camelot flow visualizer, target release date countdown, and per-track completion rings.
- [x] **Song Time Tracker & Studio Timer** ([#7](https://github.com/SilverVape/SXM-Browser/issues/7)): Track hours spent per song (auto-timer when launching the DAW + manual session timer) with a visual "Time Invested" meter and Session Exit Ritual ("Leave a Breadcrumb").
- [x] **Smart Bounce Ranking & Pin Primary Bounce** ([#8](https://github.com/SilverVape/SXM-Browser/issues/8)): Automatically prefer `_master` / `_final` / `_mix` / newest export over raw stems/recordings, plus a 1-click Pin button (`📌`) to lock a project's default bounce.
- [x] **Loudness-Matched Reference Track A/B** ([#9](https://github.com/SilverVape/SXM-Browser/issues/9)): Drop any commercial reference `.wav`/`.mp3` onto a track and toggle A/B with automatic LUFS gain-matching (`-9 LUFS` target) and manual dB trim slider.
- [x] **Collection Sprints & Release Deadlines** ([#6](https://github.com/SilverVape/SXM-Browser/issues/6)): Target release dates, overdue/countdown badges, and EP readiness progress bars.

### Phase 3 — Finishing Psychology & Studio Collaboration (`Core Shipped — PR #13`)
- [x] **Active Focus Cap (WIP Limit)** ([#10](https://github.com/SilverVape/SXM-Browser/issues/10)): Cap active tracks (default 5) with a gentle non-blocking Focus Cap banner when exceeding WIP.
- [x] **Finish Line Readiness Ring (0–100%)** ([#10](https://github.com/SilverVape/SXM-Browser/issues/10)): Visual SVG completion ring per track (Inspector, Kanban cards, Release Builder) computed from bounce, BPM/Key, tasks, LUFS/stage, and art/notes.
- [x] **Session Exit Ritual ("Leave a Breadcrumb")** ([#7](https://github.com/SilverVape/SXM-Browser/issues/7)): When stopping a session timer, a 1-line prompt pins the very next thing to fix tomorrow to the top of the track's Tasks.
- [x] **Demo Roulette / Vault Triage** ([#11](https://github.com/SilverVape/SXM-Browser/issues/11)): Rapid Tinder-style review of forgotten >14-day-old / Idea projects (`Revive to Focus`, `Skip`, `Archive`).
- [ ] **Stem & Export Packager**: 1-click zip bundle of Final Master + Instrumental + Acapella + BPM/Key metadata sheet + Cover Art for labels/collaborators.
- [ ] **Quick Voice Memo Capture**: Record a 15-second hum/lyric/mix idea directly from the mic into a track's `.sxm/` folder and attach it to a task or timestamp.
- [ ] **Plugin Dependency Audit & Search**: Filter all projects using a specific VST (e.g., "show every track using Serum or FabFilter Pro-Q 3") and flag missing plugins before opening old projects.
- [ ] **Version Diff Summary**: Compare two `.flp`/`.als` milestones to show BPM changes, added/removed plugins, and LUFS delta (`-11.2 → -8.4 LUFS`).
- [ ] **Shareable Private Review Link**: Export a lightweight static HTML or cloud preview link with waveform + client/collaborator timestamped comments that sync back as Track Tasks.
- [x] **Ableton / FL Studio Smart Templates Launcher**: Create a new track directly inside any EP/Album Release Builder (`New Song` → Ableton `.als` or FL Studio `.flp` built-in empty template), auto-organized into `<ProjectsDir>/<Collection>/<Song>/`, added to the tracklist, and launched directly in the DAW.
- [ ] **Audio Similarity & Harmonic Mashup Finder**: Recommend tracks in your vault with compatible BPM (±5%) and Camelot key for mashups, DJ sets, or album transitions.
