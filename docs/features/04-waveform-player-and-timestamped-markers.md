# 04 — Waveform Audio Player & Timestamped Markers

## Overview
A persistent bottom audio player powered by `WaveSurfer.js` that lets producers audition bounces across their entire library, navigate tracks with smart Next/Previous controls, and leave **timestamped feedback markers** directly on the waveform.

---

## What We Built
1. **WaveSurfer.js Integration (`src/App.tsx`)**:
   - Renders a normalized bar waveform (`barWidth: 2`, `barGap: 2`, `barRadius: 2`, `height: 30`) backed by an HTML5 `Audio` element (`audioElementRef`).
   - Encodes local file paths into `file://` URLs (`encodeURIComponent` per segment) so tracks with spaces, `#`, or `[` characters load reliably.
   - Displays loading spinner (`isAudioLoading`), current time / total duration (`formatTime`), and volume slider + mute toggle.
   - Respects `dbData.autoPlayAudio !== false` preference when selecting a project, or forces playback when clicking a Play button directly (`forcePlay`).
2. **Smart Track Navigation (`playNext`, `playPrevious`)**:
   - Scans `filteredProjects` for the next/previous project that actually has audio bounces (`wavFiles.length > 0`) and automatically selects + plays it.
   - `playPrevious` mirrors standard media players: if playback is past `3` seconds (`getCurrentTime() > 3`), it seeks back to `0` instead of jumping to the previous project.
3. **Bounce Selector**:
   - In the right sidebar, a `<select>` dropdown lists all discovered bounces for the selected project (sorted newest-first), allowing instant switching between mixdowns.
4. **Timestamped Waveform Markers (`AudioMarker`)**:
   - **Create**: `Shift + Click` anywhere on `.player-waveform` computes the clicked timestamp `(x / rect.width) * audioDuration` and opens an inline floating input above the waveform. Pressing `Enter` saves `{ time, text }` into `dbData.projects[playingProjectId].markers[currentAudio.path]`.
   - **View & Seek**: Saved markers appear as glowing accent dots along the bottom of the waveform with hover tooltips showing the note text; clicking a dot seeks WaveSurfer directly to `marker.time / audioDuration`.

---

## Key Files
- `src/App.tsx` — `wavesurfer` initialization, `togglePlay`, `togglePlayGlobal`, `playNext`, `playPrevious`, `.bottom-player` JSX, `markers` layer
- `src/index.css` — `.bottom-player`, `.player-waveform`, `.marker-dot`, `.marker-tooltip`
