# Code Map

Read this before opening source files. It tells you which 2–3 files a task touches, so you don't have to trace the whole codebase.

The tables here are hand-written: update them when a system moves. Load order and wrapper chains are generated into `docs/load-order.md` (`python3 tools/codemap.py`; `tools/check.py` fails if stale).

## How the code is structured

- **Static site, no build step.** `index.html` loads the classic scripts in order, then an inline core script runs last.
- **One owner per system.** Weapons live in `weapon-<code>.js`, cross-cutting systems in `system-<name>.js`, drafting in `drafting.js`. The older files (`ring.js`, `design.js`, `siege.js`, ...) still hold data and helpers that the owners call; they no longer patch functions at startup.
- **Former wrapper layers** are now plain named functions: `X__Module` is the old layer from `module.js`; `X` calls it, which calls the next inner one, in the original order. To change `X`, read `X` and the `X__*` functions in the same file. Folding them into one body is optional cleanup.
- **Global scope.** Classic scripts share globals (`p`, `enemies`, `GAME`, `state`, `time`, ...). Only `live-*.mjs` and their imports are ES modules. A later script's `function X` declaration overrides an earlier one, and the inline core runs last.
- **Checks:** `.claude/skills/verify/PROJECT.md` "Checks" says which to run for which change.

## Naming: code vs design

| Code | Design doc / Card Editor | Meaning |
|---|---|---|
| `BLK`, `block` | BMR | Starting rifle |
| `SLC`, `slice`, `dash` | SLC | Dash-cut with arrival blast |
| `SWP`, `sweep`, `laser`, `strike` | SWP / backpack micro-missile artillery | Approved active ground-area missiles plus separate limited passive counter-missile pool; runtime uses conventional active missiles; enhanced activation/tree and passive counter-missile card remain pending |
| `NAM`, `nab` | NAM | Approved grenade/NVN siphon core; legacy internal names retained |
| `DRN`, `drone` | DRN | Sniper + linked polygon perimeter (T31, `weapon-drn.js`); conventional timed or enhanced toggled (DRN root) |
| `CLR`, `path` | CLR | Double-click charged fan |
| `OVR`, `overdrive` | OVR | Time-dilation ability |
| `NVN`, `nevenite`, `nvn*` | NVN | Ability resource |
| `p` | - | The player object |
| `hive`, `spire`, `rocks` | Hive / Spire | Enemy-spawning terrain |

## Where each system lives

| System | Owning file | Notes |
|---|---|---|
| Game loop, input, base update/draw | `index.html` inline core | `frame()`, `update()`, `draw()` |
| Tuning registry | `catalog.js` | All `GAME.*` constants: `abilities.*` (per weapon), `permanentNodes` (existing node coefficients and utility effects), `paths` (three-path ranks/milestones), `legends`, `mythics`, `hybrids`, `families`, `drafting`, `player`, `enemyCombat`, `shared.chrono` |
| Live tuning panel | `tuning.js` | Shift+T; edits `GAME.*`, saves overrides in localStorage `nmb-tuning-v1`, re-applied after installs by `tuningApplyLate()` in the core |
| Drafting, offers, path ranks, milestones | `drafting.js` | Cards, eligibility, `takeOffer`, stat gains; rarity names in `progression.js` |
| BLK / SLC / SWP / NAM / DRN / CLR | `weapon-blk.js` ... `weapon-clr.js` | Each weapon's live behavior and its milestone helpers |
| World: spires, spawning, camera, enemy state overlays (`drawEnemyStates`), synchronized artillery | `system-world.js` | Artillery hex cells render as GPU instances on their own WebGL2 canvas `#artillery` (`drawArtilleryGPU`; above `#swarm`, below `#c`, outside the Chrono filter); Canvas 2D paths are the fallback; threat lines stay on `ctx` |
| Level terrain (biomes, landmarks, chunk LOD, machinery reveal) | `terrain.js` | `TERRAIN.prepare/warm/draw`; tunables `GAME.terrain`; source of truth for looks: Omniversal Tuner `previews/tuner/` |
| Enemy art (family drawers, overlays, glow) | `neon-art.js` | Params `GAME.art.enemies` / `GAME.art.states`; weapon looks `GAME.fx` (CLR in `weapon-clr.js`, NAM in `weapon-nam.js`, Chrono in `live-interface.js`) |
| Load bar | `index.html` (top of body) | `NMBLoad.begin/end/track/step` |
| Combat: damage, enemies, projectiles | `system-combat.js` | `damageEnemy`, `makeEnemy` |
| Bosses and finale | `system-bosses.js` | Spawn/escorts, live boss attack state machine and damage; warning geometry shares `GAME.bossCombat` |
| Music (run rotation, boss score) | `system-music.js` | Reads game state (incl. named signals: health, elites, chrono, ovr, kills, boss-*) and drives `music/game-adapter.mjs` (engine/session/config in `music/`; variant takes, serial decode); track list `data/music/index.json`; workshop `previews/sound-workshop/`; Claude tracks `tools/music/claude_tracks.py` (Perihelion), `claude_song.py` (builders, Indivisible), `claude_runs.py` (run tracks, menu), `claude_fusion.py` (Nov 8 drum-and-bass x synthwave batch) + Music Desk `previews/claude-audio/` (built by `tools/music/build_desk.py`) |
| Omniversal Tuner (artifact: visuals, SFX, GAME values, menus and screens, Card Editor; live game copy) | `previews/tuner/` (parts a–h, `omni-hook.js`, value descriptions `game-docs/*.json`); Card Editor page `previews/card-editor/index.html` | Built by `tools/build_tuner.py` → `previews/omniversal-tuner.html` + `.venv/omni/`; approved values written back by `tools/sync_tuner.py`; procedure `.claude/skills/sync-tuner/SKILL.md` |
| Sound effects (hybrid catalog, voice caps, budgets) | `system-sfx.js` | `sfx(name, {size, level})`; definitions `SFX_DEF`; tunables `GAME.sfx`; samples `audio/sfx/` + `samples.json` built by `tools/music/claude_sfx.py`; UI hover/click/scroll via delegated listeners. Triggers live in each owner (weapons, `siege.js` deaths, `system-response.js` elites/telegraphs/links, `system-world.js` artillery/Needles, `hud-ring.js` criticals, `memory.js` purchases) |
| Saves, permanent progression, run records | `system-saves.js` | `loadMeta` (incl. tree-schema migrations; v33 → 34 full refund, T25), `saveMeta`, `recordRun`; localStorage key `nmb-progression-v1` |
| Permanent node trees (data, Skills screen, node effects) | `pyramid-data.js` (roster + v33 refund table), `design.js` | `designPyramidNodes` builds `SKILLS`; `designRenderSkills`/`designShowSkill` draw the tabbed pyramids (CSS: `menus.css` §7); `designApplyNodes` applies gains (`GAME.permanentNodes.gains`, one per node id); purchase path/refund helpers in `memory.js`. Effects that need behavior (T25b) live with their owners: `blkBreach` (weapon-blk.js), `slcArrive` seams (weapon-slc.js), `swpScorchAt`/`swpCluster` and the `swp*()` geometry getters (weapon-swp.js), `namEventHorizon` (weapon-nam.js), `designDamageTaken` (convergence-enemies.js: Kill Box, Overpressure, Projection Mastery), Reserve nodes and cost cuts (nevenite.js), Second Wind (`playerDamageModel`, system-combat.js); values `GAME.permanentNodes.effects` |
| Menu look (start screen, Skills chrome, History, Settings, Pause, Results) | `menus.css` | Tactical Neon pass (v53); loaded last and overrides legacy menu rules in ring/flourish/progression/moon/memory CSS. Claude's redesign proposal: `previews/menu-claude.html` |
| Menus, offers screen, HUD writes | `system-ui.js` | In-run HUD (ground ring, notices, critical alerts, top readouts, skill bar): `hud-ring.js` (`NMBHUD`; layout in `GAME.hud`). the unused SVG HUD module group was retired in Block 0.3 |
| Card text | `data/cards.json` -> `editor-copy.js` | Generated by `tools/sync_cards.py`; never hand-edit |
| Card faces and art | `card-face.css`, `xeno-relic.js`, `xeno-game.js`, `card-art.js` | Search `card-art.js` by card ID; never read it in full |
| NVN pickups | `nevenite.js` | Living reserves/siphoning are owned by `system-response.js` |
| Aggression, intelligence, Conclave, elite telegraphs, boss response | `system-response.js` | Calls from world/combat owners; base tuning in `GAME.response` |
| OVR, world/player clocks | `live-interface.js`, `system-combat.js` | |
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

## Load order, install sequence, override chains
Generated look-up tables: [docs/load-order.md](docs/load-order.md) (`python3 tools/codemap.py` regenerates them).

