# 13 — Multi-Theme Engine, Cyanic Ocean & UI Architecture

## Overview
A CSS custom-property theming engine supporting **12 distinct themes**—anchored by the **Cyanic Ocean (Web Inspiration)** default theme—combined with Tailwind CSS, Shadcn/Base-UI primitives, Framer Motion spring transitions, and Emil Kowalski easing tokens.

---

## What We Built
1. **Cyanic Ocean / Web Inspiration Theme (`.theme-cyanic`, `.theme-inspiration`)**:
   - Deep midnight obsidian base (`#040910`) layered with multi-stop radial petrol/cerulean gradients (`--app-bg-image`) and an inline SVG fractal-noise film grain overlay (`body::before` at `opacity: 0.04`).
   - Frosted dark-petrol glass panels (`rgba(6, 17, 28, 0.72)` with `20px` backdrop blur and inner cyan edge highlights), sky-cyan accents (`#38bdf8`), glowing active table rows, and cyan-tinted scrollbars.
   - Configured as the boot default in `index.html`, `src/App.tsx`, `src/NotesWindow.tsx`, `src/Settings.tsx`, and `sxm-db.json`.
2. **13 Additional Built-In Themes (`src/themes.css`)**:
   - `NextWork Leather` (`.theme-nextwork` — warm espresso `#211e1d` / leather `#1b1918` dark editorial theme with `Geist Sans`, `IBM Plex Mono`, warm taupe pill CTAs `#58504d`, and `#11cca6` mint accents, inspired by `nextwork.ai`).
   - `NextWork Paper` (`.theme-nextwork-light` — warm alabaster `#f8f5f1` / warm white `#fdfbf9` light editorial theme with `#1b1918` ink, warm-brown ambient shadows, and matching typography).
   - `Slate`, `Teenage Engineering` (`.theme-te` — industrial light beige with brutalist `2px` hard shadows, `Space Mono`, flat backdrops, and neon orange `#ff3300`), `Monokai Pro`, `Solarized Dark`, `AMOLED Pitch`, `Liquid Glass`, `Nord`, `Gruvbox`, `Tokyo Night`, `Synthwave '84`, and `Catppuccin Macchiato`.
3. **Motion & Design System (`src/index.css`, `src/components/ui/`)**:
   - Custom easing tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`) and `@media (prefers-reduced-motion: reduce)` support.
   - `Framer Motion` `AnimatePresence` transitions for the right inspector drawer, Settings modal, and staggered project rows.
   - Shadcn / `@base-ui/react` UI primitives (`Button`, `Input`, `Badge`, `Card`, `Dialog`, `DropdownMenu`, `ScrollArea`, `Select`, `Slider`, `Tabs`, `Tooltip`).
4. **Settings Modal (`src/Settings.tsx`)**:
   - Three-tab frosted glass modal: **Appearance** (Theme Palette selector, Privacy Mode), **Storage & Paths** (multi-path `scanPaths` manager, `sampleVaultPath`), and **Preferences** (Autoplay toggle, Danger Zone cache reset).

---

## Key Files
- `src/themes.css` — All 12 CSS variable theme definitions
- `src/index.css` — Layout styles, `.theme-cyanic` polish, `.theme-te` overrides, motion tokens
- `src/Settings.tsx` — `SettingsModal`
- `index.html` — Initial `<body class="theme-cyanic">`
- `src/components/ui/*` — Reusable UI primitives
