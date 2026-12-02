# 16 — SoundCloud-Style Waveform Comments & The Listening Room

**Status:** `Built & Subagent E2E Verified (PR #4)`
**GitHub Issues:** [#4](https://github.com/SilverVape/SXM-Browser/issues/4), [#5](https://github.com/SilverVape/SXM-Browser/issues/5)
**Owner:** Saksham / Antigravity
**Created:** 2026-12-02
**Last Updated:** 2026-12-02

---

## 1. Idea & Problem Statement
Producers stop finishing tracks for two big reasons:
1. **Friction capturing mix feedback while listening**: Previously, dropping a waveform marker required an undocumented `Shift+Click`, had no way to delete or convert it into a Track Task, and could attach to the wrong project in shared folders.
2. **Spreadsheet fatigue**: Scrolling a 120-row file table makes it hard to connect emotionally with your best songs. Producers need a distraction-free, Spotify/SoundCloud-like **Listening Room** where they only hear the songs they love or are actively finishing.

---

## 2. Design & Specification
- **SoundCloud-Style Right-Click Waveform Comments (#4)**:
  - Right-click (`onContextMenu`) anywhere on `.player-waveform` (or click the `💬` playhead comment button) to open a clamped comment popover at that exact timestamp.
  - Checkbox toggle **"Also add as Track Task"** (checked by default) creates a timestamped `TrackTask` in the same action.
  - Upgraded waveform pins (`.marker-dot`) display `@timestamp`, comment text, `+Task` (1-click convert), and `×` (delete) on hover; clicking the pin seeks straight to the timestamp.
  - Resolves `playingProject` by `currentAudio.projectId` first for shared-folder accuracy.
- **The Listening Room (#5)**:
  - Dedicated sidebar nav item (`Listening Room` with `Headphones` icon).
  - Filter pills: `Loved`, `Focus Pipeline`, and `All Bounces`.
  - Hero Now-Playing stage with cover/moodboard artwork (or spinning vinyl fallback), inline Stage selector, BPM/Key/LUFS chips, Play/Pause/Prev/Next/Heart, `Inspect Track`, and `Open in DAW`.
  - Live **Waveform Comments** panel next to the hero card to post, seek, convert to task, or delete comments, plus a clean `Up Next` queue.

---

## 3. Implementation
- **[src/components/ListeningRoom.tsx](../../src/components/ListeningRoom.tsx)**: Created lazy-loaded Listening Room view (`15.59 kB` chunk).
- **[src/App.tsx](../../src/App.tsx)**:
  - Added `addWaveformComment`, `deleteWaveformComment`, and `convertCommentToTask`.
  - Added `Listening Room` left-sidebar nav item and `<Suspense>`-wrapped `<ListeningRoom />`.
  - Upgraded `.player-waveform` with `onContextMenu`, clamped SoundCloud comment popover, `💬` playhead comment button, and rich `.marker-dot` tooltips.

---

## 4. Verification
- **Build (`npm run build`)**: Passed with 0 errors (`ListeningRoom` code-split at `15.59 kB`).
- **Subagent Live Electron CDP E2E QA** (port `9235`):
  - Listening Room nav, 3 filter pills (`Loved` / `Focus` / `All Bounces`), hero stage + queue + playback: **PASS**.
  - Real `contextmenu` right-click on `.player-waveform` → popover opens → post `"QA snare check"` with `"Also add as Track Task"` checked → `.marker-dot` pin renders, Listening Room comment stream updates, AND Track Task appears in Right Inspector: **PASS**.
  - Cleanup (delete comment + delete task) left `sxm-db.json` spotless: **PASS**.
  - Console errors / uncaught exceptions: **0**.

---

## 5. Changelog
- **2026-12-02**: Built and E2E-verified Phase 2A (#4 SoundCloud-style right-click waveform comments + #5 Listening Room). Opened PR #4.
