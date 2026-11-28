# 07 — Artist Profile, Streaks, Heatmap & Analytics Dashboard

## Overview
The default landing view (`selectedCollectionId === 'dashboard'`) turns the producer's local project activity into a Notion-style personal studio hub with an interactive 365-day production heatmap, streak tracking, and library analytics.

---

## What We Built
1. **Notion-Style Artist Profile (`ArtistProfile`)**:
   - Full-width header banner supporting either uploaded images/GIFs (`select-image-file` IPC) or cycling CSS gradients (`handleBannerGradient`).
   - Overlapping circular avatar (clickable to upload a custom image, or falls back to the artist's initial) and inline-editable artist name saved to `dbData.artistProfile`.
2. **8 KPI Stat Cards**:
   - **Total Projects**, **Active WIPs**, **Tracks Finished**, **Current / Longest Streak (days)**, **Completion Rate (%)**, **Signature Key** (most frequent key across library), **Signature BPM** (most frequent BPM), and **Total Sessions** (sum of project save files + milestones).
3. **365-Day Production Activity Heatmap**:
   - Uses `react-activity-calendar` fed by `activityData` computed in `useMemo`.
   - Aggregates `modified` timestamps from all `projectFiles` and `lastModified` over the past year, bucketed into 5 intensity levels (`0–4`) styled dynamically with `color-mix(in srgb, var(--accent) ...)`.
   - Calculates both `currentStreak` and `longestStreak` across the 365-day window.
4. **Quick-Jump Lists**:
   - **Currently Focused (Active)** (up to 5 active WIPs) and **Recent Releases (Done)** (up to 5 finished tracks). Clicking any item switches to `All Projects` and selects + previews that project.

---

## Key Files
- `src/Dashboard.tsx` — `Dashboard` component, `useMemo` analytics & streak engine, `ActivityCalendar`, profile handlers
- `src/App.tsx` — `updateArtistProfile`, `selectedCollectionId === 'dashboard'`
- `main.cjs` — `select-image-file` IPC dialog
