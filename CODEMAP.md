# Code Map

Read this before opening source files. It tells you which 2–3 files a task touches, so you don't have to trace the whole codebase.

**Regenerate the generated sections** after adding, removing or reordering files: `python3 tools/codemap.py`. The hand-written sections need a manual update when a system moves.

## How the code is structured

- **Static site, no build step.** `index.html` loads the classic scripts in order, then an inline core script runs last.
- **One owner per system.** Weapons live in `weapon-<code>.js`, cross-cutting systems in `system-<name>.js`, drafting in `drafting.js`. The older files (`ring.js`, `design.js`, `siege.js`, ...) still hold data and helpers that the owners call; they no longer patch functions at startup.
- **Former wrapper layers** are now plain named functions: `X__Module` is the old layer from `module.js`; `X` calls it, which calls the next inner one, in the original order. To change `X`, read `X` and the `X__*` functions in the same file. Folding them into one body is optional cleanup.
- **Global scope.** Classic scripts share globals (`p`, `enemies`, `GAME`, `state`, `time`, ...). Only `live-*.mjs` and their imports are ES modules. A later script's `function X` declaration overrides an earlier one, and the inline core runs last.
- **Checks before every commit:** `tools/smoke.py`, `tools/equiv.py --ref <reference in AGENTS.md>`, and for saves, bosses, finale, cards, OVR or drawing `tools/equiv_scenarios.py --ref <reference>`.

## Naming: code vs design

| Code | Design doc / Card Editor | Meaning |
|---|---|---|
| `BLK`, `block` | BMR | Starting rifle |
| `SLC`, `slice`, `dash` | SLC | Dash-cut with arrival blast |
| `SWP`, `sweep`, `laser`, `strike` | SWP / backpack micro-missile artillery | Approved active ground-area missiles plus separate limited passive counter-missile pool; runtime still uses legacy directional sweep |
| `NAM`, `nab` | NAM | Approved grenade/NVN siphon core; legacy internal names retained |
| `DRN`, `drone` | DRN | Approved sniper + linked perimeter; runtime still uses laser orbits |
| `CLR`, `path` | CLR | Double-click charged fan |
| `OVR`, `overdrive` | OVR | Time-dilation ability |
| `NVN`, `nevenite`, `nvn*` | NVN | Ability resource |
| `p` | - | The player object |
| `hive`, `spire`, `rocks` | Hive / Spire | Enemy-spawning terrain |

## Where each system lives

| System | Owning file | Notes |
|---|---|---|
| Game loop, input, base update/draw | `index.html` inline core | `frame()`, `update()`, `draw()` |
| Tuning registry | `catalog.js` | All `GAME.*` constants: `abilities.*` (per weapon), `permanentNodes.gains` (existing skill-node coefficients), `paths` (three-path ranks/milestones), `legends`, `mythics`, `hybrids`, `families`, `drafting`, `player`, `enemyCombat`, `shared.chrono` |
| Live tuning panel | `tuning.js` | Shift+T; edits `GAME.*`, saves overrides in localStorage `nmb-tuning-v1`, re-applied after installs by `tuningApplyLate()` in the core |
| Drafting, offers, path ranks, milestones | `drafting.js` | Cards, eligibility, `takeOffer`, stat gains; rarity names in `progression.js` |
| BLK / SLC / SWP / NAM / DRN / CLR | `weapon-blk.js` ... `weapon-clr.js` | Each weapon's live behavior and its milestone helpers |
| World: terrain, spires, spawning, camera | `system-world.js` | |
| Combat: damage, enemies, projectiles | `system-combat.js` | `damageEnemy`, `makeEnemy` |
| Bosses and finale | `system-bosses.js` | Spawn/escorts, live boss attack state machine and damage; warning geometry shares `GAME.bossCombat` |
| Music (run rotation, boss score) | `system-music.js` | Reads game state (incl. named signals: health, elites, chrono, ovr, kills, boss-*) and drives `music/game-adapter.mjs` (engine/session/config in `music/`; variant takes, serial decode); track list `data/music/index.json`; workshop `previews/sound-workshop/`; Claude tracks `tools/music/claude_tracks.py` (Perihelion), `claude_song.py` (builders, Indivisible), `claude_runs.py` (run tracks, menu) + Music Desk `previews/claude-audio/` (built by `tools/music/build_desk.py`) |
| Sound effects (hybrid catalog, voice caps, budgets) | `system-sfx.js` | `sfx(name, {size, level})`; definitions `SFX_DEF`; tunables `GAME.sfx`; samples `audio/sfx/` + `samples.json` built by `tools/music/claude_sfx.py`; UI hover/click/scroll via delegated listeners. Triggers live in each owner (weapons, `siege.js` deaths, `system-response.js` elites/telegraphs/links, `system-world.js` artillery/Needles, `hud-ring.js` criticals, `memory.js` purchases) |
| Saves, permanent progression, run records | `system-saves.js` | `loadMeta`, `saveMeta`, `recordRun`; localStorage key `nmb-progression-v1` |
| Menus, offers screen, HUD writes | `system-ui.js` | In-run HUD (ground ring, notices, critical alerts, top readouts, skill bar): `hud-ring.js` (`NMBHUD`; layout in `GAME.hud`). `live-hud.mjs` (SVG) is no longer loaded; `hud-model.mjs`/`hud-visuals.mjs`/`dilation-model.mjs` serve the review pages only |
| Card text | `data/cards.json` -> `editor-copy.js` | Generated by `tools/sync_cards.py`; never hand-edit |
| Card faces and art | `card-face.css`, `xeno-relic.js`, `xeno-game.js`, `card-art.js` | Search `card-art.js` by card ID; never read it in full |
| NVN pickups | `nevenite.js` | Living reserves/siphoning are owned by `system-response.js` |
| Aggression, intelligence, Conclave, elite telegraphs, boss response | `system-response.js` | Calls from world/combat owners; base tuning in `GAME.response` |
| OVR, world/player clocks | `live-interface.js`, `dilation-model.mjs` | |
| Performance, quality scaling | `performance.js` (F3 panel), `adaptive-swarm.js`, `density.js` | |
| Benchmark | `bench.js` | `#bench`; see `bench/README.md` |

## Large files: don't read in full

| File | KB | Why it's large | Instead |
|---|---|---|---|
| `card-art.js` | 261 | Inline SVG strings per card | Search by card ID |
| `ring.js` | 41 | Arena data, rifle helpers | Search for the function |
| `index.html` | 56 | Markup + inline core | Search; core functions are listed above |

## Tuning ownership

`GAME` holds defaults. `namPullDuration()` and `clrChargeTime()` derive current-player values without overwriting them. `SIEGE`/`CONVERGENCE` alias `GAME.shared.limits`; `RING` aliases `GAME.enclosure`; `ASTRAL_ELITES` aliases `GAME.elites`. Automatic-cast factors read `GAME.automation` directly. Remaining `GAME.art.atlas*` writes are generated render metadata, not balance defaults.

The menu fractal mounts immediately after its markup, before game initialization. Startup stalls no longer enter combat motion recovery; reduced motion, hidden menus and developer pause still stop the animation.

## Developer hooks

- **Backquote (`)**: developer pause
- **F3**: performance panel
- **Shift+P / F4**: performance snapshot (2 s draw breakdown, copied to clipboard)
- **Shift+L**: bank 50 levels; **Shift+K**: gain 50 levels with random auto-picks
- **Shift+B / Shift+1..4**: benchmark
- **Shift+T**: live tuning panel (edit `GAME.*`, COPY DIFF for chat, RELOAD applies load-time values)

<!-- GENERATED:BEGIN -->
## Load order

Scripts load in this order, then the inline core in `index.html` runs last. The core defines the base functions and calls each module's `install*()` in the sequence below. System owners call named steps directly; remaining assignments are listed for cleanup.

| # | File | KB | Functions | Wraps |
|---|---|---|---|---|
| 1 | `bench.js` | 6 | 8 | 0 |
| 2 | `xeno-relic.js` | 5 | 6 | 0 |
| 3 | `xeno-game.js` | 2 | 4 | 0 |
| 4 | `card-art.js` | 261 | 1 | 1 |
| 5 | `recursive-fractal.js` | 3 | 3 | 0 |
| 6 | `start-fractal.js` | 3 | 3 | 0 |
| 7 | `catalog.js` | 25 | 0 | 0 |
| 8 | `neon-art.js` | 21 | 16 | 0 |
| 9 | `tuning.js` | 9 | 16 | 0 |
| 10 | `arsenal.js` | 1 | 4 | 0 |
| 11 | `performance.js` | 7 | 13 | 0 |
| 12 | `progression.js` | 5 | 7 | 0 |
| 13 | `expansion.js` | 7 | 8 | 0 |
| 14 | `camera.js` | 0 | 3 | 0 |
| 15 | `cataclysm.js` | 4 | 11 | 0 |
| 16 | `power.js` | 2 | 6 | 0 |
| 17 | `flourish.js` | 3 | 7 | 0 |
| 18 | `drone.js` | 2 | 1 | 0 |
| 19 | `orbital.js` | 3 | 2 | 0 |
| 20 | `density.js` | 10 | 20 | 0 |
| 21 | `moon.js` | 7 | 9 | 0 |
| 22 | `refinement.js` | 4 | 6 | 0 |
| 23 | `sculpt.js` | 7 | 7 | 0 |
| 24 | `pressure.js` | 5 | 14 | 0 |
| 25 | `ring.js` | 30 | 39 | 0 |
| 26 | `relic.js` | 19 | 29 | 0 |
| 27 | `siege.js` | 8 | 21 | 0 |
| 28 | `siege-art.js` | 14 | 18 | 0 |
| 29 | `convergence.js` | 11 | 17 | 0 |
| 30 | `convergence-enemies.js` | 10 | 11 | 0 |
| 31 | `convergence-art.js` | 5 | 10 | 1 |
| 32 | `memory.js` | 17 | 19 | 0 |
| 33 | `pyramid-data.js` | 18 | 0 | 0 |
| 34 | `design.js` | 14 | 18 | 0 |
| 35 | `drafting.js` | 13 | 22 | 0 |
| 36 | `card-copy.js` | 12 | 4 | 1 |
| 37 | `astral.js` | 18 | 19 | 0 |
| 38 | `adaptive-swarm.js` | 6 | 16 | 0 |
| 39 | `editor-copy.js` | 46 | 0 | 0 |
| 40 | `nevenite.js` | 10 | 20 | 1 |
| 41 | `fidelity.js` | 8 | 9 | 0 |
| 42 | `live-optics.mjs` | 5 | 1 | 0 |
| 43 | `live-interface.js` | 5 | 15 | 0 |
| 44 | `hud-ring.js` | 20 | 28 | 0 |
| 45 | `weapon-blk.js` | 5 | 11 | 0 |
| 46 | `weapon-slc.js` | 6 | 11 | 0 |
| 47 | `weapon-swp.js` | 9 | 20 | 0 |
| 48 | `weapon-nam.js` | 11 | 25 | 0 |
| 49 | `weapon-drn.js` | 8 | 18 | 0 |
| 50 | `weapon-clr.js` | 7 | 18 | 0 |
| 51 | `system-response.js` | 19 | 29 | 0 |
| 52 | `system-world.js` | 31 | 47 | 0 |
| 53 | `system-combat.js` | 7 | 21 | 0 |
| 54 | `system-bosses.js` | 14 | 8 | 0 |
| 55 | `system-saves.js` | 5 | 8 | 0 |
| 56 | `system-ui.js` | 9 | 11 | 0 |
| 57 | `system-music.js` | 8 | 16 | 0 |
| 58 | `system-sfx.js` | 9 | 7 | 0 |
| 59 | `index.html (inline core)` | 37 | 53 | 0 |

Imported ES modules (via `live-hud.mjs`): `hud-model.mjs`, `hud-visuals.mjs`, `dilation-model.mjs`

## Install sequence

`installMoon()` → `installRefinement()` → `installSculpt()` → `installPressure()` → `installRing()` → `installRelic()` → `installSiege()` → `installConvergence()` → `installMemoryCircle()` → `installAdaptiveSwarm()` → `installDesignV33()` → `installAstral()` → `installNevenite()` → `installFidelity()` → `installXenoRelic()` → `installLiveInterface()`

## Override chains

Functions wrapped by 3+ files, in install order. The **last** file listed runs first when the function is called; it usually calls the previous one. To change behavior, edit the layer that owns it, or add the change at the end of the chain.

| Function | Base | Wrapped by (install order) |
|---|---|---|
<!-- GENERATED:END -->
