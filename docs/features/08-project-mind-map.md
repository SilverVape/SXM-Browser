# 08 — Project Mind Map (2D Force Graph)

## Overview
Visualizes the entire project library as an interactive 2D force-directed constellation (`selectedCollectionId === 'mindmap'`), linking projects to shared BPMs, musical keys, rating tiers, and genre/descriptor tags.

---

## What We Built
1. **Filename Metadata Parser (`parseProjectMetadata`)**:
   - Parses structured producer naming conventions such as `Artist - Song Name, 128bpm, F#min, (GOLD), Future Bass`.
   - Extracts:
     - `prefix` (before ` - `)
     - `rating` tier inside parentheses (e.g., `(GOLD)`, `(SILVER)`), creating `Tier: ...` tags
     - `BPM` (2–3 digit numbers with optional `bpm`)
     - `Key` (`[A-G][#b]?(min|maj|m|M|major|minor)`)
     - Remaining comma-separated genre/mood descriptors as tag nodes.
2. **Force-Directed Graph (`ForceGraph2D`)**:
   - Uses `react-force-graph-2d` inside a `ResizeObserver`-tracked container so the canvas automatically fills the viewport.
   - Creates two node groups: `project` nodes (`val: 5`) and shared `tag` nodes (`val: 2`), connected by links (`source: projectNode.id`, `target: tagId`).
3. **Custom Canvas Renderer (`paintNode`)**:
   - Draws glowing project nodes (`#fbbf24` for `GOLD`, `#9ca3af` for `SILVER`, `#4F46E5` default) with `ctx.shadowBlur = 10` and crisp labels.
   - Tag labels dynamically appear when zoomed in (`globalScale > 1.5`) to keep the macro view clean.
4. **Interactive Navigation (`handleNodeClick`)**:
   - Clicking a **project node** opens that project in the right-hand inspector sidebar.
   - Clicking a **tag node** smoothly pans and zooms the camera (`centerAt(node.x, node.y, 1000)`, `zoom(8, 2000)`) onto that cluster.

---

## Key Files
- `src/components/ProjectGraph.tsx` — `parseProjectMetadata`, `ProjectGraph`
- `src/App.tsx` — `selectedCollectionId === 'mindmap'` view switch
