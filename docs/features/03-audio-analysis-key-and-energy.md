# 03 — Audio Analysis (Key & Energy Detection)

## Overview
Automatically analyzes each project's latest audio bounce (`.wav`, `.mp3`, `.flac`) using Python and `librosa` to detect its musical key (e.g., `F# Minor`) and overall energy level (`Low`, `Medium`, `High`), displaying them as badges in the project table and right-hand inspector.

---

## What We Built
1. **Python Audio Analyzer (`analyze_audio.py`)**:
   - Loads the first `30.0` seconds at `sr=22050` via `librosa.load` for fast turnaround.
   - **Key Detection (`get_key_from_chroma`)**: Computes STFT chromagram (`librosa.feature.chroma_stft`), sums across time, and correlates against rotated **Krumhansl-Schmuckler** major and minor key profiles across all 12 pitch classes (`C` through `B`) using `np.corrcoef`.
   - **Energy Classification**: Computes mean RMS energy via `librosa.feature.rms` (`> 0.15` → `High`, `> 0.05` → `Medium`, else `Low`).
2. **Apple Silicon Stability Fix**:
   - `librosa` / OpenBLAS could trigger `SIGSEGV` crashes on Apple Silicon when multi-threaded inside subprocesses. `analyze_audio.py` pins `OMP_NUM_THREADS`, `OPENBLAS_NUM_THREADS`, `MKL_NUM_THREADS`, `VECLIB_MAXIMUM_THREADS`, and `NUMEXPR_NUM_THREADS` to `"1"` before importing `numpy` or `librosa`.
3. **Per-Project Disk Caching (`.sxm/audioCache.json`)**:
   - `analyzeAudioFile(projectDir, wavPath, lastModified)` in `scanner.cjs` invokes the bundled `venv/bin/python3` and caches `{ mtime, wavPath, result }` inside `<projectDir>/.sxm/audioCache.json`.
   - Subsequent scans read `audioCache.json` directly in `findProjects` if `mtime` and `wavPath` match.
4. **Background Execution**:
   - Unanalyzed projects are queued into `processMetadataQueue()` in `main.cjs` and streamed to the UI via `metadata-updated`, plus an explicit `analyze-audio` IPC handler is exposed via `preload.cjs`.

---

## Key Files
- `analyze_audio.py` — `get_key_from_chroma`, `analyze`
- `scanner.cjs` — `analyzeAudioFile`, cache lookup in `findProjects`
- `main.cjs` — `processMetadataQueue`, `analyze-audio` IPC handler
- `src/App.tsx` — Key & Energy badges in project rows and right sidebar inspector
