# Load order and wrapper chains (generated)

Look-up reference, not start-up reading. Regenerate with `python3 tools/codemap.py` after adding, removing or reordering files; only the part between the markers is rewritten.

<!-- GENERATED:BEGIN -->
## Load order

Scripts load in this order, then the inline core in `index.html` runs last. The core defines the base functions and calls each module's `install*()` in the sequence below. System owners call named steps directly; remaining assignments are listed for cleanup.

| # | File | KB | Functions | Wraps |
|---|---|---|---|---|
| 1 | `bench.js` | 19 | 16 | 0 |
| 2 | `xeno-relic.js` | 5 | 6 | 0 |
| 3 | `xeno-game.js` | 2 | 4 | 0 |
| 4 | `card-art.js` | 261 | 1 | 1 |
| 5 | `recursive-fractal.js` | 3 | 3 | 0 |
| 6 | `start-fractal.js` | 2 | 4 | 0 |
| 7 | `catalog.js` | 34 | 0 | 0 |
| 8 | `neon-art.js` | 28 | 33 | 0 |
| 9 | `terrain.js` | 30 | 36 | 1 |
| 10 | `tuning.js` | 9 | 16 | 0 |
| 11 | `arsenal.js` | 1 | 4 | 0 |
| 12 | `performance.js` | 15 | 26 | 0 |
| 13 | `progression.js` | 6 | 9 | 0 |
| 14 | `expansion.js` | 7 | 8 | 0 |
| 15 | `camera.js` | 0 | 3 | 0 |
| 16 | `cataclysm.js` | 4 | 10 | 0 |
| 17 | `power.js` | 2 | 6 | 0 |
| 18 | `flourish.js` | 3 | 7 | 0 |
| 19 | `drone.js` | 2 | 1 | 0 |
| 20 | `orbital.js` | 3 | 2 | 0 |
| 21 | `density.js` | 10 | 20 | 0 |
| 22 | `moon.js` | 6 | 8 | 0 |
| 23 | `refinement.js` | 4 | 6 | 0 |
| 24 | `sculpt.js` | 6 | 6 | 0 |
| 25 | `pressure.js` | 5 | 14 | 0 |
| 26 | `ring.js` | 29 | 38 | 0 |
| 27 | `relic.js` | 18 | 29 | 0 |
| 28 | `siege.js` | 8 | 21 | 0 |
| 29 | `siege-art.js` | 12 | 17 | 0 |
| 30 | `convergence.js` | 10 | 16 | 0 |
| 31 | `convergence-enemies.js` | 9 | 11 | 0 |
| 32 | `convergence-art.js` | 3 | 7 | 1 |
| 33 | `memory.js` | 17 | 18 | 0 |
| 34 | `pyramid-data.js` | 11 | 0 | 0 |
| 35 | `design.js` | 18 | 20 | 0 |
| 36 | `drafting.js` | 14 | 21 | 0 |
| 37 | `card-copy.js` | 12 | 4 | 1 |
| 38 | `astral.js` | 9 | 12 | 0 |
| 39 | `adaptive-swarm.js` | 6 | 16 | 0 |
| 40 | `editor-copy.js` | 46 | 0 | 0 |
| 41 | `nevenite.js` | 13 | 24 | 1 |
| 42 | `fidelity.js` | 8 | 9 | 0 |
| 43 | `live-optics.mjs` | 6 | 1 | 0 |
| 44 | `live-interface.js` | 7 | 17 | 0 |
| 45 | `hud-ring.js` | 21 | 29 | 0 |
| 46 | `weapon-blk.js` | 6 | 12 | 0 |
| 47 | `weapon-slc.js` | 10 | 14 | 0 |
| 48 | `weapon-swp.js` | 25 | 39 | 0 |
| 49 | `weapon-nam.js` | 15 | 29 | 0 |
| 50 | `weapon-drn.js` | 14 | 25 | 0 |
| 51 | `weapon-clr.js` | 10 | 20 | 0 |
| 52 | `system-response.js` | 21 | 33 | 0 |
| 53 | `system-world.js` | 49 | 57 | 0 |
| 54 | `system-combat.js` | 7 | 17 | 0 |
| 55 | `system-bosses.js` | 14 | 8 | 0 |
| 56 | `system-saves.js` | 7 | 10 | 0 |
| 57 | `system-ui.js` | 9 | 11 | 0 |
| 58 | `system-music.js` | 10 | 18 | 0 |
| 59 | `system-sfx.js` | 9 | 7 | 0 |
| 60 | `index.html (inline core)` | 39 | 53 | 0 |

Imported ES modules: `music/game-adapter.mjs`, `music/engine.mjs`, `music/session.mjs`, `music/config.mjs`, `music/digest.mjs`

## Install sequence

`installMoon()` → `installRefinement()` → `installSculpt()` → `installPressure()` → `installRing()` → `installRelic()` → `installSiege()` → `installConvergence()` → `installMemoryCircle()` → `installAdaptiveSwarm()` → `installDesignV33()` → `installAstral()` → `installNevenite()` → `installFidelity()` → `installXenoRelic()` → `installLiveInterface()`

## Override chains

Functions wrapped by 3+ files, in install order. The **last** file listed runs first when the function is called; it usually calls the previous one. To change behavior, edit the layer that owns it, or add the change at the end of the chain.

| Function | Base | Wrapped by (install order) |
|---|---|---|
<!-- GENERATED:END -->
