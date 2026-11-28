# 14 — Packaging, Bundled Python Venv & Distribution

## Overview
Configures Vite + TypeScript bundling and `electron-builder` packaging so the macOS `.dmg` release ships as a self-contained desktop app—including the Python `venv` needed for FLP parsing and `librosa` audio analysis.

---

## What We Built
1. **Electron + Vite Dev & Build Pipeline (`package.json`)**:
   - `npm run dev` — runs Vite dev server (`localhost:5173`).
   - `npm run electron:dev` — uses `concurrently` + `wait-on` to boot Vite and launch Electron pointing at `http://localhost:5173`.
   - `npm run build` — runs `tsc -b && vite build` to compile TypeScript and output production assets to `dist/`.
   - `npm run dist` — builds frontend and packages via `electron-builder` into `release/`.
2. **Unpacked ASAR & Python Venv Bundling (`package.json` `"build"`)**:
   - Sets `"asar": false` so Node's `child_process.execFile` can directly invoke `flp_parser.py`, `analyze_audio.py`, and `venv/bin/python3` on disk without hitting read-only ASAR archive boundaries.
   - Explicitly includes `dist/**/*`, `main.cjs`, `preload.cjs`, `scanner.cjs`, `mailer.cjs`, `package.json`, `flp_parser.py`, `analyze_audio.py`, and `venv/**/*`.
   - Targets macOS `dmg` (`appId: com.sxm.browser`, `productName: SXM Browser`, `build/icon.png`).
3. **Security & Local Media Access (`main.cjs` + `preload.cjs`)**:
   - Enables `contextIsolation: true` and `nodeIntegration: false` with a strict `contextBridge` API (`window.electronAPI`), while setting `webSecurity: false` so WaveSurfer and `<img>` tags can stream local `file://` audio bounces and moodboard images directly from disk.
4. **Legacy Tauri Artifacts (`src-tauri/`)**:
   - `src-tauri/gen/schemas/` contains generated Tauri capability/desktop schemas from an earlier experiment; the active production shell is Electron (`main.cjs`).

---

## Key Files
- `package.json` — `scripts` and `build` (`electron-builder`) config
- `main.cjs` — `BrowserWindow` setup, `isDev` vs production `dist/index.html` loading
- `preload.cjs` — `contextBridge.exposeInMainWorld('electronAPI', ...)`
