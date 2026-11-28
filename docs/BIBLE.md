# SXM Browser — Project Bible

> **SXM Browser** (originally *KSHMR Browser*) is a cross-DAW desktop studio hub built with **Electron, React, TypeScript, and Python** for music producers using **Ableton Live (`.als`)** and **FL Studio (`.flp`)**. It turns chaotic project folders into a searchable, playable, version-controlled creative workspace.

---

## 1. The Core Idea & Problem Statement

Music producers accumulate hundreds of project folders containing `.als` and `.flp` files, auto-saved backups, exported `.wav`/`.mp3`/`.flac` bounces, reference images, and scattered text notes. Standard OS file browsers (Finder / Explorer) cannot:
1. Preview the latest bounce directly alongside project metadata (BPM, Musical Key, Energy).
2. Group cluttered versioned saves (`Track_v1.flp`, `Track_v2_final.flp`, `Backup/`) into one clean project entry.
3. Snapshot and **A/B compare** an older mix milestone against the current mix in sync.
4. Track production streaks, completion rates, and EP/Album release pipelines.

**SXM Browser** solves this without forcing producers to move or reorganize their existing hard drive folders. All app-level metadata lives in a single JSON database (`sxm-db.json` in Electron `userData`), while per-project artifacts (moodboard images, milestone snapshots, audio analysis cache) live quietly inside a hidden `.sxm/` folder inside each project directory.

---

## 2. System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        Renderer Process (React 19 + Vite)               │
│  App.tsx • Dashboard.tsx • ProjectGraph.tsx • Settings.tsx • NotesWindow│
│  WaveSurfer.js • Framer Motion • Tailwind / Shadcn UI • themes.css      │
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
│ • extractBPM │       │   .wav watcher │       │    (pyflp BPM)         │
│   (.als XML) │       │ • nodemailer   │       │  • analyze_audio.py    │
│ • findAudio  │       │   SMTP alerts  │       │    (librosa Key & RMS) │
└──────────────┘       └────────────────┘       └────────────────────────┘
```

### Tech Stack
| Layer | Technologies |
| :--- | :--- |
| **Desktop Shell** | Electron `^29.4.6`, `electron-builder` (`asar: false`, macOS `.dmg` target) |
| **Frontend UI** | React `^19.2.8`, TypeScript `~6.0.2`, Vite `^5.4.21`, Framer Motion `^13.1.0`, Tailwind CSS + Shadcn (`@base-ui/react`), Lucide React |
| **Audio & Visualization** | `wavesurfer.js` `^7.12.11`, `react-force-graph-2d` `^1.29.1`, `react-activity-calendar` `^3.2.1`, `react-markdown` + `remark-gfm` |
| **Backend / File I/O** | Node.js `fs.promises`, `chokidar` `^3.6.0`, `fast-xml-parser` `^5.10.1`, `nodemailer` `^9.0.5` |
| **Audio / DAW Sidecars** | Python 3 `venv` with `pyflp`, `librosa`, `numpy` |

---

## 3. Data & Persistence Model

1. **Global App Database (`sxm-db.json`)**: Stored in `app.getPath('userData')` (automatically migrated from `kshmr-db.json` if present). Stores `scanPaths`, `sampleVaultPath`, `theme`, `autoPlayAudio`, `artistProfile`, `collections`, and per-project `DbData.projects[id]` (`status`, `heart`, `hidden`, `notes`, `markers`, `plays`, `opens`, `key`, `energy`).
2. **BPM Cache (`bpm-cache.json` / `bpmCache.json`)**: Stored in `userData`, keyed by `projectFilePath` and file `mtime` so unchanged `.als`/`.flp` files skip re-parsing.
3. **Per-Project Hidden Folder (`.sxm/`)**:
   - `.sxm/audioCache.json` — Cached `librosa` key & RMS energy keyed by `wavPath` + `mtime`.
   - `.sxm/moodboard/` — Local copies of inspiration images.
   - `.sxm/milestones/` — `manifest.json` plus timestamped folders containing `project.flp`/`.als` and `bounce.wav`.
   - *(Note: If multiple distinct projects share one folder, isolation uses `.sxm/<fileBase>/` during scanning.)*

---

## 4. Feature Index (The Plan & Feature Docs)

Each feature below has its own dedicated deep-dive document in `docs/features/` covering what was built, how it works under the hood, exact symbols/IPC channels, and architectural notes:

| # | Feature | Document | Primary Files |
| :--- | :--- | :--- | :--- |
| 01 | **Project Scanning, Version Grouping & Live Watcher** | [01-project-scanning-and-version-grouping.md](./features/01-project-scanning-and-version-grouping.md) | `scanner.cjs`, `main.cjs` |
| 02 | **DAW Metadata & Async BPM Extraction** | [02-daw-metadata-and-bpm-extraction.md](./features/02-daw-metadata-and-bpm-extraction.md) | `scanner.cjs`, `flp_parser.py`, `main.cjs` |
| 03 | **Audio Analysis (Key & Energy Detection)** | [03-audio-analysis-key-and-energy.md](./features/03-audio-analysis-key-and-energy.md) | `analyze_audio.py`, `scanner.cjs`, `main.cjs` |
| 04 | **Waveform Audio Player & Timestamped Markers** | [04-waveform-player-and-timestamped-markers.md](./features/04-waveform-player-and-timestamped-markers.md) | `src/App.tsx` |
| 05 | **Milestones, Restore & Synchronized A/B Comparison** | [05-milestones-and-ab-comparison.md](./features/05-milestones-and-ab-comparison.md) | `main.cjs`, `src/App.tsx` |
| 06 | **Collections, Folders, Tags, Filtering & Privacy** | [06-collections-folders-tags-and-filtering.md](./features/06-collections-folders-tags-and-filtering.md) | `src/App.tsx` |
| 07 | **Artist Profile, Streaks, Heatmap & Analytics Dashboard** | [07-dashboard-analytics-and-artist-profile.md](./features/07-dashboard-analytics-and-artist-profile.md) | `src/Dashboard.tsx` |
| 08 | **Project Mind Map (2D Force Graph)** | [08-project-mind-map.md](./features/08-project-mind-map.md) | `src/components/ProjectGraph.tsx` |
| 09 | **Markdown Notes & Floating Always-On-Top Notepad** | [09-markdown-notes-and-floating-notepad.md](./features/09-markdown-notes-and-floating-notepad.md) | `src/NotesWindow.tsx`, `main.cjs`, `src/App.tsx` |
| 10 | **Moodboard & Sample Vault** | [10-moodboard-and-sample-vault.md](./features/10-moodboard-and-sample-vault.md) | `main.cjs`, `src/App.tsx`, `src/Settings.tsx` |
| 11 | **DAW Launching, FL Studio FLAC Render & Rename** | [11-daw-launch-fl-render-and-rename.md](./features/11-daw-launch-fl-render-and-rename.md) | `main.cjs`, `src/App.tsx` |
| 12 | **Bounce Watcher & SMTP Email Notifications** | [12-bounce-watcher-and-email-notifications.md](./features/12-bounce-watcher-and-email-notifications.md) | `mailer.cjs`, `main.cjs` |
| 13 | **Multi-Theme Engine, Cyanic Ocean & UI Polish** | [13-theming-system-and-ui-architecture.md](./features/13-theming-system-and-ui-architecture.md) | `src/themes.css`, `src/index.css`, `src/Settings.tsx` |
| 14 | **Packaging, Bundled Python Venv & Distribution** | [14-packaging-and-distribution.md](./features/14-packaging-and-distribution.md) | `package.json`, `main.cjs`, `preload.cjs` |
