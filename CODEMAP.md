# Code Map

Read this before opening source files. It tells you which 2–3 files a task touches, so you don't have to trace the whole codebase.

**Regenerate the generated sections** after adding, removing or reordering files: `python3 tools/codemap.py`. The hand-written sections need a manual update when a system moves.

## How the code is structured

- **Static site, no build step.** `index.html` loads 40 classic scripts in order, then an inline core script runs last.
- **Layered patches.** Each revision (v26 → v37) was added as a new file that *wraps* earlier functions instead of editing them:
  ```js
  const begin = start; start = function () { begin(); /* new behavior */ };
  ```
  The core calls each module's `install*()` in a fixed sequence (below). The last installer to wrap a function runs first.
- **Consequence:** the effective behavior of a heavily wrapped function (`start` has 16 layers, `makeEnemy` 8) is spread across files. Use the override-chain table to find every layer before changing one.
- **Global scope.** Classic scripts share globals (`p`, `enemies`, `GAME`, `state`, `time`, …). Only `live-*.mjs` and their imports are ES modules.
- **Version markers.** `GAME.version` is overwritten by 9 files; the final value (37) comes from `fidelity.js`. `GAME.uiVersion` (41) is set by `live-interface.js`.

## Naming: code vs design

| Code | Design doc / Card Editor | Meaning |
|---|---|---|
| `BLK`, `block` | BMR | Starting rifle |
| `SLC`, `slice`, `dash` | SLC | Dash-cut with arrival blast |
| `SWP`, `sweep`, `laser`, `strike` | SWP / Orbital Sweep | RMB directional path strike |
| `NAM`, `nab` | NAM | Thrown gravitic capture core |
| `DRN`, `drone` | DRN | Sniper + deployable laser orbits |
| `CLR`, `path` | CLR | Double-click charged fan |
| `OVR`, `overdrive` | OVR | Time-dilation ability |
| `NVN`, `nevenite`, `nvn*` | NVN | Ability resource |
| `p` | — | The player object |
| `hive`, `spire`, `rocks` | Hive / Spire | Enemy-spawning terrain |

## Where each system lives

| System | Primary files | Notes |
|---|---|---|
| Game loop, input, base enemies, BLK/SLC base, terrain, GPU swarm | `index.html` inline core | `frame()`, `update()`, `draw()`, `makeEnemy()`, `releaseSlice()`, `levelUp()`, `initSwarmGPU()` |
| Tuning registry | `catalog.js` | All `GAME.*` constants; NVN costs and OVR contract at the bottom |
| NAM, powerups, weapon audio | `arsenal.js` | Synthesized SFX in `synthesizeSound()` |
| DRN | `drone.js` | Wrapped by `moon`, `sculpt`, `pressure`, `siege-art`, `design` |
| SWP / CLR automation, targeting | `orbital.js`, `moon.js` | `fireCLR` in orbital; `spawnSweeps` in moon |
| Weapon acquisition, ability dock | `refinement.js` (`acquireWeapon`), `moon.js` (`updateAbilityDock`), `fidelity.js` (cached dock) | |
| Ring arena, compound drafting, rifle, music | `ring.js` (70 KB, largest logic file) | `RING_WEAPONS`, `fireRingRifle`, `emitRingBullets`, `.ogg` playback |
| Enemy families, formations, artillery | `convergence-enemies.js` (`configureProbe`), `convergence.js`, `convergence-art.js` | |
| Bosses | `siege.js` (`spawnSiegeBoss`), `siege-art.js` | |
| Finale / cataclysm | `cataclysm.js` | |
| Level-up drafting, offers, rarity | `expansion.js` (`buildOffers`, `renderOffers`, `takeOffer`, `eligibleUpgrades`), `progression.js` (`rollRarity`) | `design.js` (`designCard`) defines current card behavior |
| Card text | `card-copy.js` (inheritance fragments), `editor-copy.js` (text snapshot of Card Editor) | Step 4 replaces both with `data/cards.json` |
| Card art | `card-art.js` (261 KB of SVG data), `xeno-relic.js`, `xeno-game.js` | Generator script `scripts/build-card-art.cjs` is **not in this repo** |
| Permanent progression, saves | `progression.js` (`saveMeta`, `loadMeta`), `pyramid-data.js`, `astral.js` (skill constellation), `memory.js` (Memory Circle) | localStorage key `nmb-progression-v1` |
| NVN resource | `nevenite.js` (`nvnUpdate`) | |
| OVR, live HUD, world/player clocks | `live-interface.js` (`liveActivateOVR`), `live-hud.mjs`, `hud-model.mjs`, `hud-visuals.mjs`, `dilation-model.mjs`, `live-optics.mjs` | |
| Performance, quality scaling | `performance.js` (panel: F3), `adaptive-swarm.js` (population governor), `density.js` | |
| Camera / DPS zoom | `camera.js` | |
| Menu fractal | `recursive-fractal.js`, `start-fractal.js` | |
| Benchmark | `bench.js` | Open with `#bench` (see README) |

## Large files: don't read in full

| File | KB | Why it's large | Instead |
|---|---|---|---|
| `card-art.js` | 261 | Inline SVG strings per card | Search by card ID |
| `ring.js` | 70 | Arena + drafting + rifle | Search for the function |
| `design.js` | 50 | v33 design integration | Search for the function |
| `index.html` | 61 | Markup + 47 KB inline core | Search; core functions are listed above |

## Developer hooks

- **Backquote (`)**: developer pause
- **F3**: performance panel
- **`#qa` surfaces** in several files are gated to the host `terminal.local` (the old OpenAI environment), so they are inert on any other host.

<!-- GENERATED:BEGIN -->
## Load order

Scripts load in this order, then the inline core in `index.html` runs last. The core defines the base functions and calls each module's `install*()` in the sequence below; each install wraps functions defined before it.

| # | File | KB | Functions | Wraps |
|---|---|---|---|---|
| 1 | `xeno-relic.js` | 4 | 6 | 0 |
| 2 | `xeno-game.js` | 2 | 3 | 1 |
| 3 | `card-art.js` | 261 | 1 | 1 |
| 4 | `recursive-fractal.js` | 3 | 3 | 0 |
| 5 | `start-fractal.js` | 3 | 3 | 0 |
| 6 | `catalog.js` | 5 | 0 | 0 |
| 7 | `arsenal.js` | 13 | 22 | 0 |
| 8 | `performance.js` | 3 | 8 | 0 |
| 9 | `progression.js` | 12 | 19 | 0 |
| 10 | `expansion.js` | 15 | 25 | 0 |
| 11 | `camera.js` | 2 | 6 | 0 |
| 12 | `cataclysm.js` | 8 | 16 | 0 |
| 13 | `power.js` | 2 | 6 | 0 |
| 14 | `flourish.js` | 2 | 6 | 0 |
| 15 | `drone.js` | 8 | 10 | 0 |
| 16 | `orbital.js` | 11 | 20 | 0 |
| 17 | `density.js` | 13 | 30 | 0 |
| 18 | `moon.js` | 21 | 15 | 29 |
| 19 | `refinement.js` | 14 | 16 | 23 |
| 20 | `sculpt.js` | 15 | 13 | 16 |
| 21 | `pressure.js` | 16 | 20 | 22 |
| 22 | `ring.js` | 70 | 65 | 40 |
| 23 | `relic.js` | 41 | 46 | 16 |
| 24 | `siege.js` | 27 | 31 | 26 |
| 25 | `siege-art.js` | 31 | 26 | 5 |
| 26 | `convergence.js` | 36 | 34 | 20 |
| 27 | `convergence-enemies.js` | 15 | 12 | 7 |
| 28 | `convergence-art.js` | 20 | 21 | 12 |
| 29 | `memory.js` | 18 | 16 | 9 |
| 30 | `pyramid-data.js` | 18 | 0 | 0 |
| 31 | `design.js` | 50 | 41 | 55 |
| 32 | `card-copy.js` | 12 | 4 | 1 |
| 33 | `astral.js` | 19 | 15 | 4 |
| 34 | `adaptive-swarm.js` | 6 | 12 | 7 |
| 35 | `editor-copy.js` | 40 | 0 | 0 |
| 36 | `nevenite.js` | 12 | 17 | 11 |
| 37 | `fidelity.js` | 11 | 8 | 3 |
| 38 | `live-optics.mjs` | 5 | 1 | 0 |
| 39 | `live-hud.mjs` | 24 | 24 | 2 |
| 40 | `live-interface.js` | 6 | 9 | 4 |
| 41 | `index.html (inline core)` | 45 | 62 | 0 |

Imported ES modules (via `live-hud.mjs`): `hud-model.mjs`, `hud-visuals.mjs`, `dilation-model.mjs`

## Install sequence

`installMoon()` → `installRefinement()` → `installSculpt()` → `installPressure()` → `installRing()` → `installRelic()` → `installSiege()` → `installConvergence()` → `installMemoryCircle()` → `installAdaptiveSwarm()` → `installDesignV33()` → `installAstral()` → `installNevenite()` → `installFidelity()` → `installXenoRelic()` → `installLiveInterface()`

## Override chains

Functions wrapped by 3+ files, in install order. The **last** file listed runs first when the function is called; it usually calls the previous one. To change behavior, edit the layer that owns it, or add the change at the end of the chain.

| Function | Base | Wrapped by (install order) |
|---|---|---|
| `start` | `index.html (inline core)` | `moon.js` → `refinement.js` → `sculpt.js` → `pressure.js` → `ring.js` → `relic.js` → `siege.js` → `convergence.js` → `convergence-art.js` → `memory.js` → `adaptive-swarm.js` → `design.js` → `astral.js` → `nevenite.js` → `fidelity.js` → `live-interface.js` |
| `initPressureUI` | `pressure.js` | `ring.js` → `relic.js` → `siege.js` → `convergence.js` → `memory.js` → `adaptive-swarm.js` → `design.js` → `astral.js` |
| `makeEnemy` | `index.html (inline core)` | `pressure.js` → `ring.js` → `relic.js` → `siege.js` → `convergence-enemies.js` → `memory.js` → `design.js` → `astral.js` |
| `updatePressure` | `pressure.js` | `ring.js` → `relic.js` → `siege.js` → `convergence.js` → `memory.js` → `design.js` → `astral.js` |
| `throwNab` | `arsenal.js` | `moon.js` → `refinement.js` → `sculpt.js` → `ring.js` → `siege.js` → `convergence.js` |
| `draw` | `index.html (inline core)` | `ring.js` → `relic.js` → `siege-art.js` → `design.js` → `nevenite.js` |
| `drawAutoDrone` | `orbital.js` | `moon.js` → `sculpt.js` → `pressure.js` → `siege-art.js` → `design.js` |
| `renderOffers` | `expansion.js` | `refinement.js` → `convergence-art.js` → `design.js` → `nevenite.js` → `xeno-game.js` |
| `updateOrbital` | `orbital.js` | `moon.js` → `refinement.js` → `sculpt.js` → `convergence.js` → `memory.js` |
| `deployDrone` | `drone.js` | `refinement.js` → `ring.js` → `convergence.js` → `design.js` |
| `detonateNab` | `arsenal.js` | `moon.js` → `refinement.js` → `ring.js` → `design.js` |
| `drawCLR` | `orbital.js` | `moon.js` → `refinement.js` → `sculpt.js` → `pressure.js` |
| `drawDrone` | `drone.js` | `moon.js` → `sculpt.js` → `pressure.js` → `siege-art.js` |
| `loadMeta` | `progression.js` | `siege.js` → `memory.js` → `adaptive-swarm.js` → `design.js` |
| `recycle` | `index.html (inline core)` | `ring.js` → `siege.js` → `convergence-enemies.js` → `convergence-art.js` |
| `rightUp` | `arsenal.js` | `moon.js` → `sculpt.js` → `ring.js` → `convergence.js` |
| `updateArsenal` | `arsenal.js` | `moon.js` → `refinement.js` → `sculpt.js` → `ring.js` |
| `acquireWeapon` | `refinement.js` | `sculpt.js` → `ring.js` → `convergence.js` |
| `awakenSpire` | `index.html (inline core)` | `ring.js` → `siege.js` → `design.js` |
| `beginCataclysm` | `cataclysm.js` | `ring.js` → `siege.js` → `design.js` |
| `cancelCLR` | `orbital.js` | `moon.js` → `refinement.js` → `sculpt.js` |
| `captureNab` | `arsenal.js` | `moon.js` → `convergence.js` → `design.js` |
| `damageEnemy` | `camera.js` | `pressure.js` → `memory.js` → `design.js` |
| `drawExpansionGround` | `expansion.js` | `pressure.js` → `ring.js` → `relic.js` |
| `drawGround` | `index.html (inline core)` | `refinement.js` → `ring.js` → `relic.js` |
| `drawWeaponAftermath` | `refinement.js` | `sculpt.js` → `pressure.js` → `design.js` |
| `eligibleUpgrades` | `expansion.js` | `refinement.js` → `pressure.js` → `design.js` |
| `emitRingBullets` | `ring.js` | `siege.js` → `design.js` → `live-interface.js` |
| `enemyXP` | `index.html (inline core)` | `pressure.js` → `ring.js` → `relic.js` |
| `hitRifle` | `pressure.js` | `ring.js` → `convergence-enemies.js` → `design.js` |
| `leftWeaponDown` | `orbital.js` | `moon.js` → `refinement.js` → `sculpt.js` |
| `releaseSlice` | `index.html (inline core)` | `refinement.js` → `convergence.js` → `nevenite.js` |
| `ringCardDescription` | `ring.js` | `siege.js` → `convergence.js` → `design.js` |
| `ringManualCast` | `ring.js` | `convergence.js` → `memory.js` → `design.js` |
| `takeOffer` | `expansion.js` | `pressure.js` → `siege.js` → `convergence-art.js` |
| `terrain` | `index.html (inline core)` | `ring.js` → `siege-art.js` → `design.js` |
| `timeScale` | `arsenal.js` | `convergence.js` → `design.js` → `live-interface.js` |
| `triggerAutoDrone` | `orbital.js` | `moon.js` → `refinement.js` → `pressure.js` |
| `updateAbilityDock` | `moon.js` | `refinement.js` → `convergence-art.js` → `fidelity.js` |
| `updateDps` | `camera.js` | `moon.js` → `pressure.js` → `design.js` |
| `updateDrone` | `drone.js` | `moon.js` → `pressure.js` → `ring.js` |
<!-- GENERATED:END -->
