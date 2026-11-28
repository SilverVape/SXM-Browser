# 02 — DAW Metadata & Async BPM Extraction

## Overview
Extracts tempo (BPM) directly from both Ableton Live (`.als`) and FL Studio (`.flp`) project files without requiring the user to open either DAW, using an asynchronous background queue and disk cache so large libraries load instantaneously.

---

## What We Built
1. **Ableton Live `.als` Parser (`extractBPM`)**:
   - `.als` files are gzipped XML documents.
   - Reads the file buffer, decompresses via `zlib.gunzip`, parses XML with `fast-xml-parser` (`ignoreAttributes: false`, `attributeNamePrefix: '@_'`), and reads `Ableton.LiveSet.MasterTrack.DeviceChain.Mixer.Tempo.Manual['@_Value']`.
2. **FL Studio `.flp` Parser (`extractFLPBPM` + `flp_parser.py`)**:
   - `.flp` files use a proprietary binary format.
   - Spawns `flp_parser.py` via `execFile`, which uses `pyflp.parse(file_path)` to read `proj.tempo` and outputs JSON `{"bpm": ...}`.
   - Silences `pyflp` logging (`logging.CRITICAL`), truncates exception strings to 200 chars (preventing giant binary dumps in stderr), and exits with code `0` so Node's `execFile` handles parse errors gracefully.
3. **BPM Disk Cache**:
   - `main.cjs` stores `{ [projectFilePath]: { mtime, bpm } }` in `app.getPath('userData')`.
   - During `findProjects`, if the file's `mtimeMs` matches the cached `mtime`, BPM is populated immediately with zero parsing overhead.
4. **Non-Blocking Background Queue (`processMetadataQueue`)**:
   - Projects missing `bpm` (or audio analysis) are pushed to `metadataQueue` during `scan-projects`.
   - `processMetadataQueue()` processes items sequentially in the background and emits `metadata-updated` over IPC to `mainWindow`, updating React state live as each project resolves.

---

## Key Files
- `scanner.cjs` — `extractBPM`, `extractFLPBPM`
- `flp_parser.py` — `main()` using `pyflp`
- `main.cjs` — `metadataQueue`, `processMetadataQueue`, `scan-projects`
- `preload.cjs` — `onMetadataUpdated`
- `src/App.tsx` — `onMetadataUpdated` listener merging updated `bpm` into `projects` state
