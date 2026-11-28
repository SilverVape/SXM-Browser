# 05 — Milestones, Restore & Synchronized A/B Comparison

## Overview
Provides lightweight, DAW-agnostic version control ("Milestones") for any project—snapshotting both the `.flp`/`.als` project file and its current bounce—paired with a one-click **Restorable Backup** flow and a real-time **Synchronized A/B Mix Comparer**.

---

## What We Built
1. **Saving Milestones (`save-milestone` IPC)**:
   - Triggered from the `+` button in the right sidebar's Milestones section.
   - Creates `<projectPath>/.sxm/milestones/<timestamp>/`.
   - Copies the active `.flp` or `.als` file as `project<ext>` and, if a bounce exists, copies the latest bounce as `bounce<ext>`.
   - Appends `{ id, timestamp, note, hasAudio, projectExt }` to `.sxm/milestones/manifest.json`.
2. **Safe Milestone Restore (`restore-milestone` IPC)**:
   - Confirms with the user before overwriting.
   - Automatically backs up the current project file to `<projectPath>/Backup/<currProjFile>.bak` first, then copies `project<ext>` from the milestone folder back over the active project file (or creates `Restored_Project<ext>` if missing).
3. **Synchronized A/B Audio Comparison (`CompareABState`)**:
   - Clicking **Compare A/B** on any milestone with audio starts playing the latest bounce (`Track A: Current Mix`) on `WaveSurfer` while loading the milestone's `bounce.wav` (`Track B`) into a hidden `<audio ref={compareAudioRef} />`.
   - **Time & Transport Sync**: `wavesurfer` `play`, `pause`, and `seeking` events mirror directly onto `compareAudioRef.current` so both mixes stay phase-aligned in time.
   - **Instant Mute-Toggle Switching**: Switching between **Current Mix (A)** and **Milestone (B)** toggles `wavesurfer.setVolume(volume)` vs `compareAudioRef.current.volume = volume` (muting the inactive deck to `0`), giving glitch-free, zero-latency A/B referencing in the bottom player bar.

---

## Key Files
- `main.cjs` — `save-milestone`, `restore-milestone` IPC handlers
- `preload.cjs` — `saveMilestone`, `restoreMilestone`
- `scanner.cjs` — reads `.sxm/milestones/manifest.json` during scan
- `src/App.tsx` — `compareAB` state, `compareAudioRef` sync effects, Milestones sidebar UI, bottom player A/B toggle pill
