# Probe look "Blend": in-game before/after preview (2026-12-12)

Decision: `docs/DECISIONS.md` row 2026-12-12 "Probe and structure look" (the Blend column of https://claude.ai/artifact/WjPFZGToabyCUobbMwqupZ).

Each PNG shows BEFORE (main 66dcd44) on the left and AFTER (branch `claude/probe-look-blend`) on the right.

| File | Zoom | HUD stop | Look after |
|---|---|---|---|
| `1close-s1.png`, `1close-s05.png` | 0.06 | Surface | probes A with cross lines; structures A; borders A |
| `2basin-s1.png`, `2basin-s05.png` | 0.28 | Basin | probes A; structures A; borders A |
| `3region-s1.png`, `3region-s05.png` | 0.50 | Region | probe cluster icons A; borders A |
| `4far-s1.png`, `4far-s05.png` | 0.72 | Orbit | probe cluster icons E (outline); structures A; borders A |

`s1` = `localStorage nmb.renderScale = 1`; `s05` = `0.5` (640x360 back buffer at 1280x720).

How the shots were made: headless Chromium through `tools/browser.py` `launch()` (software GL), viewport 1280x720, a fresh M2.5 world (seed 424242, directive "collection"), 600 sim steps of 0.1 s, the camera on the player Core, 2.5 s of frames per zoom. The before and after runs are separate runs, so probe positions and owner cells differ a little; the same seed gives the same Core, Relay and Cache.

Notes for the reviewer:
- Before, the territory overlay painted each 64x48 owner cell as a solid square, and at render scale 0.5 the square edges were jagged. After, owner regions are smooth shapes (bilinear membership of the 4 nearest cells) with a light edge line of 1.6 screen px (0.8 px per side between two owners), never under 1 back-buffer px.
- Ring meshes (bucket 6) are shared by the Core mandala rings, rival gyro rings, target rings, halos and anchor collars; all of them take the style A ring look (light line, 50% owner tint).
