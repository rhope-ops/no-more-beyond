# Probe rebuild: in-game before/after next to the approved preview (2026-12-12)

Gate (the Administrator, 2026-12-12, through the coordinator): no visual change merges or goes live until in-game screenshots sit next to the approved preview (https://claude.ai/artifact/WjPFZGToabyCUobbMwqupZ, the Blend column) and the Administrator says yes.

Each PNG: BEFORE (main 922ae6d) | AFTER (branch `claude/probe-rebuild`) | the approved preview panel.

| File | Zoom | Preview panel |
|---|---|---|
| `basin.png` | 0.28 (HUD Basin) | Basin (159 probes) |
| `region.png` | 0.50 (HUD Region) | Basin (the preview has no Region panel) |
| `far.png` | 0.72 (HUD Orbit) | Far (3,500 probes) |

What changed: every probe draws its own species silhouette (the 7 preview outlines, by lineage) at every zoom. It stands facing the camera, with its foot on the ground and its nose up, as in the preview. Style A (spectrum facets, light rim) applies below Orbit, and style E (outline only) at Orbit. The per-cell cluster icons (R61) are gone.

How the shots were made (`shots2.py` here): headless Chromium through `tools/browser.py` `launch()` (software GL), 1280x720, render scale 1, a fresh M2.5 world (seed 424242, directive "collection"), 600 sim steps. Then, for the screenshot set-up only, the swarm is filled to 3,740 probes in 7 factions around the player Core (900/600/450/400/450/350/350, like the preview's Far panel), factions 0–6 are mapped to the 7 lineages, open prompts are resolved, and the sim is frozen, so before and after show the same still scene. Rival probes under fog stay hidden (fog of war), so the in-game Basin view shows fewer species than the preview. Data: `before-run.json`, `after-run.json`.

Frame rate in the same runs (software GL, 12 s per zoom, sim frozen):

| Zoom | main FPS (frame p50) | rebuild FPS (frame p50) |
|---|---|---|
| Basin | 5.58 (183 ms) | 5.58 (183 ms) |
| Region | 5.17 (200 ms) | 5.00 (200 ms) |
| Far | 6.00 (167 ms) | 5.33 (183 ms) |

At Far, the rebuild draws all 3,740 probes, where main drew per-cell icons; that costs about 11% FPS on software GL.

Higher count at Orbit (fresh review MINOR 1): the same harness with the fill scaled ×4.38 stopped at 7,818 probes (the per-faction quota of the 16,384 Low-tier pool). Far, zoom 0.72: main 6.25 FPS (frame p50 167 ms), rebuild 5.58 FPS (183 ms), also about −11%. At 16k–64k probes, the E59 render stride is the safety valve, as before.
