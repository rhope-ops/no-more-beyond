---
name: sync-visuals
description: Port approved presets from the Visual Tuner artifact into GAME.palette, GAME.art and the drawers. Use when Tyler or a brief says "sync visuals" or asks to port tuner looks into the game.
---
# Visual sync

Visual Tuner: https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj (source `previews/tuner/`, built by `previews/tuner/build.sh` into `previews/visual-tuner.html`).

- Database: collection `items` (one doc per item: `params`, `version`, `approved`, `approvedParams`) and `items/<key>/versions`.
- Port **only `approvedParams`**: palette → `GAME.palette`; enemy/terrain/effect params → `GAME.art` and the owning drawers in `neon-art.js`, `terrain.js` and the weapon files. If an item has no `approvedParams`, list it for Tyler; don't port `params`.
- Profile before and after with `tools/drawprof.py` (FPS first). Cut fidelity rather than frame rate, and report the delta.
- Write to the tuner database only to record what was ported.
- Report each item as: approved + ported / approved + not ported (why) / not approved.
