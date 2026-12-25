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

## Westerlund preview (`previews/westerlund/`)

One static three.js page. It does not change the game. State: `docs/status/westerlund.md`. All names below are in that folder; `stills/` holds pictures.

| Area | Files | Notes |
|---|---|---|
| Page shell | `index.html` `now.js` (the tab Game now: the live pages) `orders.js` (the list of the Maintainer's requests, with the state of each) `pending.js` (the tab Pending Approval) `pending-drafts.js` `page.css` `show.css` `show-charts.css` `show-panels.css` `app.js` `data.js` `ranks.js` `stage.js` `scale-bar.js` | `app.js`: tabs, views, picks (database `picks` and localStorage). `data.js`: fleets, `catalog()`, cues, sounds |
| Ship building | `yard.js` `kit.js` `form.js` `scale-form.js` `arms.js` `arms-gfd.js` `arms-mma.js` `arms-nmb.js` `arms-xft.js` `gun-fit.js` `mouths.js` `true-size.js` `panels.js` `skin.js` `plating.js` `lite.js` `fit-out.js` `craft-gear.js` `slab-jsn.js` `small.js` `draft.js` `draft-gate.js` `draft-tile.js` `draft-hall.js` `draft-mid.js` `draft-more.js` `draft-glass.js` `draft-xft.js` `draft-box.js` `draft-uic.js` `draft-jsn.js` `draft-small.js` | `yard.js` `assemble()` turns a yard's parts into a model; `mouths.js`: where shots start; `plating.js`: plates, edges and own light in the hull shader; `fit-out.js`: small parts at true size; `draft-*.js`: parts of the models that looked like toys (live), of the scale wall (`draft-tile.js`) and the dock hall (`draft-hall.js`), and one draft that waits: `draft-gate.js`; `draft.js`: the switch `?draft`, and `waits()` for a model whose new look waits (list: `pending-drafts.js`) |
| Fleets and roles | `fleet-cng.js` `fleet-exu.js` `fleet-gfd.js` `fleet-jsn.js` `fleet-mma.js` `fleet-nmb.js` `fleet-spc.js` `fleet-xft.js` `roles-cng.js` `roles-exu.js` `roles-gfd.js` `roles-jsn.js` `roles-mma.js` `roles-nmb.js` `roles-spc.js` `roles-xft.js` `hull-cng.js` `hull-exu.js` `hull-gfd.js` `spc-hulls.js` `station-cng.js` `station-gfd.js` | One file per faction; `hull-*.js` and `spc-hulls.js` are shared hull shapes |
| New shapes | `new-cng.js` `new-exu.js` `new-exu-craft.js` `new-exu-roles.js` `new-jsn.js` `new-mma.js` `new-nmb.js` `new-spc.js` `wing-jsn.js` `wing-nmb.js` `campaign-nmb.js` `carrier-bay.js` `board-craft.js` `weapon-things.js` | Sets that wait for a Yes; fighters, carriers, campaign and boarding craft |
| Perdition's Reach bodies | `reach-kit.js` `reach-a.js` `reach-b.js` `reach-c.js` `reach-r.js` `reach-s.js` |  |
| Mining and boarding rigs | `rig-kit.js` `rig-cng.js` `rig-exu.js` `rig-jsn.js` `rig-mma.js` `rig-nmb.js` `rig-spc.js` |  |
| Colonies and places | `colony.js` `colony-cng.js` `colony-exu.js` `colony-gfd.js` `colony-jsn.js` `colony-mma.js` `colony-nmb.js` `colony-spc.js` `colony-xft.js` `world.js` |  |
| Shipyards and defenses | `works-exu.js` `works-jsn.js` `works-mma.js` `works-nmb.js` `works-nmb-new.js` `works-nmb-ring.js` `works-nmb-outpost.js` `works-nmb-middle.js` `works-nmb-colony.js` `nmb-ring-land.js` `works-spc.js` `works-xft.js` `works-yard.js` `works-form.js` | List `WORKS` in `data.js`; `works-nmb-ring.js` (shapes) and `nmb-ring-land.js` (land, clouds, air, light): three ring stations to choose from, not in the live stations; film `show-nmb-ring.js`; `works-nmb-outpost.js`: three outposts to choose from, `works-nmb-middle.js`: three middle stations to choose from, `works-nmb-colony.js`: three colonies to choose from (asteroid, ice rock, moon), film of all three `show-nmb-outpost.js` |
| Living port | `port.js` `port-data.js` `port-site.js` `port-view.js` `port-page.js` `port-gear.js` `port-skin.js` `dock-cng.js` `dock-mma.js` `dock-asi.js` | Rules `port.js` (no drawing); docks of their own: `dock-cng.js` The Congress, `dock-mma.js` the Reach, `dock-asi.js` the ASI (stations: `station-asi.js`) |
| Combat and damage (rules) | `battle.js` `battle-ships.js` `shipdata.js` `parts.js` `doctrine.js` `sight.js` `sim.js` `collide.js` `crew.js` `people.js` `staff.js` `work.js` `deeds.js` `field.js` `field-battle.js` `melee.js` `danger.js` `field-data.js` `deposit.js` `ship-rules.js` `ship-yard.js` `research.js` `xeno-lab.js` `research-war.js` `traits.js` `perks.js` `mood.js` `hire.js` `captains.js` `abilities.js` `loyal.js` | No drawing; `battle-ships.js` is written by `shipdata.js` |
| Construction | `build.js` `build-data.js` `build-view.js` `build-gear.js` `build-dock.js` `blueprint.js` `plan-models.mjs` `plan-exu.js` `plan-sample.js` | `plan-*.js` are written by `plan-models.mjs`; `plan-big-*.js` hold cities, Sovereigns, and yards and forts of kilometres |
| Demiurges | `demi-field.js` `fleet-dem.js` `hero-demis.js` `home-demis.js` `near-demis.js` `place-demis.js` `ring-demis.js` `ruins-demis.js` `ships-demis.js` `works-dem-comet.js` `show-dem-comet.js` `show-demi-ruins.js` `show-demi-ships.js` `show-ring.js` `show-stored.js` `demi-form.js` `demi-lore.js` `quests-demi.js` `join-demis.js` (test of the names of Demiurges and Xenoforms: `alien-names.test.mjs`) | Names, texts, technologies, quests; no drawing (the first pictures are refused); `works-dem-comet.js` (shapes) and `show-dem-comet.js` (film): a comet, three forms to choose from; plan `docs/tasks/westerlund-demiurge.md` |
| Free interface (second version, in work) | `free.html` `free.css` `free-main.js` `free-kit.js` `free-map.js` `free-trade.js` `free-fight.js` `free-data.js` | `free.html#5` shows one screen alone; `mount(el, number)` in `free-main.js` puts it in a box. Screens 5 (chart), 11 (trade), 29 (fight plan, with the real rules of `battle.js`). `free-data.js` is baked from the rules, not written by hand. Pictures: `stills/free/` |
| By hand | `pack-page.mjs` `walk.mjs` | `pack-page.mjs` makes a copy of the page with under 45 code files of fixed names for the artifact; `walk.mjs` opens each show-room version on a forced light computer; usage in their heads |
| Crew spill | `spill.js` `spill-draw.js` (test `spill.test.mjs`) | who goes out of a broken ship (from the sim cells), drawn in the fleet battle and damage films; `Fleet.castaways()` is the list for rescue |
| One world (rules of the game) | `game-core.js` `game-systems.js` `game-hex.js` `game-map.js` `game-war.js` `game-me.js` `game-trade.js` `game-gates.js` `game-pirates.js` `game-bot.js` `join-rescue.js` `join-salvage.js` `space.js` `join-quests.js` `join-run.js` `join-story.js` `join-economy.js` `join-demis.js` `join-research.js` `join-yard.js` `yard-modules.js` `makers.js` `join-safe.js` `game-stars.js` `join-crew.js` `game-sight.js` `game-regions.js` `game-life.js` `signs.js` `signs.test.mjs` `game-feel.mjs` `hide-grid.mjs` `join-hub.js` `join-pirates.js` `pirates-deals.js` `rivals.js` `join-rivals.js` `join-kilo.js` `kilo-data.js` `kilo-long.mjs` `sandbox-play.mjs` | No drawing. Contract: `docs/tasks/westerlund-world.md`. `game-core.js`: state, clock, dice, save, tools `x`; `game-war.js`: fleets and yards as one war; `game-trade.js`, `game-pirates.js`: old stand-ins until their sessions join; `game-bot.js`: a player for the tests |
| Faction leaders (rules) | `leaders-data.js` `leaders.js` `leaders-sides.js` `leaders-know.js` `leaders-talk.js` `leaders-rise.js` `leaders-war.js` `leaders-gates.js` `join-leaders.js` `leaders-kilo.js` `leaders-news.js` `leaders-aims.js` `leaders-great.js` | No drawing; `join-leaders.js` joins them to the one world; tables in `leaders-data.js`; tests `leaders*.test.mjs`, players that play for them `leaders-try.mjs` |
| The game page | `game.html` `game.css` `game.js` `game-host.js` `game-serve.js` `game-worker.js` `game-look.js` `game-models.js` `game-fight.js` `game-panels.js` `clear.js` `clear.test.mjs` `game-play.mjs` `game-desk.mjs` `game-meet.mjs` `run-tests.mjs` | The world runs in a worker. `game-panels.js`: the desk, one control for each order of each system (`game-panels.test.mjs` finds an order without one); `clear.js`: up to 5 urgent one-number-and-cause lines and 30-day event causes from `view()`; `game.js`: orders and panels; `game-look.js`: map with hexes, view from the ship; `game-fight.js`: the playable fight between two ships of the world; `game-play.mjs` plays the page in a browser, `game-desk.mjs` presses each control of the desk, `game-meet.mjs` opens a fight (by hand, need three); `run-tests.mjs`: each test file of the folder alone, one line for each |
| Economy | `eco-data.js` `eco.js` `eco-war.js` `eco-news.js` `join-economy.js` `eco-supply.js` `join-supply.js` `eco-ship.js` | No drawing. Numbers; market, places and their war; link to `build-war.js`; what a trader knows; the link to the one world; stores, ammunition and making on board; the stores of the player's ship; the price of a used ship. Tests `eco.test.mjs` `eco-war.test.mjs` `join-economy.test.mjs` `join-supply.test.mjs` |
| Hexagon charts, word before a choice | `radar.js` `radar.css` `radar-data.js` `radar-powers.js` `radar-page.js` `moods.js` `foresee.js` `foresee-acts.js` `foresee-names.js` (tests `radar.test.mjs` `foresee.test.mjs`) | `radar.js` draws; `radar-data.js` and `foresee.js` run in the host; `radar-page.js` hangs them on the game page; sources and lines for other owners: `docs/tasks/westerlund-radar.md` |
| Ship hub | `hub.html` `hub.js` `hub.css` `hub-view.js` `hub-rooms.js` `hub-people.js` `hub-room.js` `hub-room-kit.js` `hub-room-things.js` `hub-room-berths.js` `hub-room-drive.js` `hub-room-bridge.js` `hub-room-reactor.js` `hub-room-arms.js` `hub-room-hold.js` `hub-room-life.js` `hub-room-make.js` `hub-room-field.js` `hub-room-bay.js` `hub-room-shot.js` `hub-room-store.js` `hub-room-ice.js` `hub-room-wheel.js` `hub-room-out.js` `hub-room-mounts.js` `hub-room-print.js` `hub-room-draw.js` `hub-light.js` `hub-bake.mjs` `hub-bake-work.mjs` `human.js` `human-act.js` `human-ways.js` `human-others.js` `human-moves.js` `human-body-1.js` `human-body-2.js` `human-body-3.js` `human-shots.mjs` `hub-data.js` `join-hub.js` `hub-play.mjs` | The player's own ship, a flight into a module, people at work, moves. `hub-view.js`: ship, cut, camera, words; `hub-rooms.js`: which part has which room; `hub-room.js`: the list of the rooms, `hub-room-*.js`: their forms; `hub-people.js`: tasks and walks; `hub-data.js`: modules and who is off watch, no drawing; `join-hub.js`: its part in the one world (who is where, how well, what a move changes); `hub.html`: alone, with a new world; `hub-play.mjs` plays it in a browser (by hand, needs three). Plan: `docs/tasks/westerlund-hub.md`; test `hub.test.mjs` |
| All screens, now and new (`screens.html`) | `screens.html` `screens.js` (list, switch, keys) `screens.css` `screens-list.js` `screens-kit.js` (marks in the perspective of a stored picture, labels, bar) `screens-world.js` `screens-system.js` `screens-trade.js` `screens-plan.js` `screens-shots.js` (made: cameras) `screens-scenes.js` `screens-sets-fight.js` (the 3D scenes); by hand: `screens-desk.mjs` `screens-bake.mjs` (pictures) `screens-now.mjs` (present screens) `screens-check.mjs` (overlap, cut, size, contrast) | A new screen: a scene in `screens-scenes.js`, a module `screens-<name>.js`, its name in the list of `screens.js`, its choices in `screens-check.mjs`. |
| Tags, quests, generator | `tags.js` `content.js` `tag-models.mjs` `quests.js` `quest-world.js` `space-gen.js` | `content.js` is written by `tag-models.mjs` |
| Effects | `fx-core.js` `fx-kit.js` `fx-live.js` `fx-fine.js` `fx-pane.js` `fx-beam.js` `fx-blast.js` `fx-fire.js` `fx-gas.js` `fx-gather.js` `fx-hull.js` `fx-planet.js` `fx-shield.js` `fx-space.js` `own-fire.js` | `fx-kit.js` for films, `fx-live.js` for live views |
| Rescue, salvage, towing | `join-rescue.js` `join-salvage.js` (their part in the one world) `join-lost.test.mjs` (a lost ship in each campaign) `rescue.js` (pods, calls, who comes, the way on) `salvage.js` (wreck as a ledger, claims, work, market) `tow.js` (tow, repair, refit, a wreck as a ship) `rescue-data.js` (all numbers and faction tables) | Plan and state: `docs/tasks/westerlund-rescue.md`. Tests beside them |
| Sound | `show-sound.js` `sound-cues.js` `sound-world.js` `sound-bus.js` `sound-heavy.js` (made by a tool) `sound-tab.js` `sound-names.js` (the Sounds tab); in the game: `game-sound.js` (effects, interface, the two buttons) `game-music.js` (which piece when, streamed); by hand: `game-audio.mjs` (the files that the game needs, for the upload) `game-hear.mjs` (measures level and speed in a browser); test `game-sound.test.mjs` | Audio files come from `tools/music/westerlund_*.py` |
| Show room: frame | `show.js` `show-field.js` `show-field-sight.js` `show-field-kit.js` (test `field-stage.test.mjs`) `show-field-view.js` | `show.js`: the elements that are not ships |
| Show room: weapons | `show-weapons.js` `show-weapons-kit.js` `show-weapons-guns.js` `show-weapons-guns9.js` `show-weapons-missiles.js` `show-weapons-shields.js` `show-weapons-panes.js` `show-weapons-iron.js` `show-weapons-needles.js` `show-weapons-em.js` `show-arms-board.js` `show-arms-break.js` `show-arms-disable.js` `show-arms-heat.js` `show-arms-hold.js` `show-arms-reach.js` `show-xeno-flesh.js` `show-xeno-gravity.js` `hole-law.js` (the limit of a hole in space) `show-xeno-scales.js` |  |
| Show room: mines, neven, anchors, aliens | `show-mines.js` `show-mines-kit.js` `show-mines-strike.js` `show-strike-kit.js` `show-neven.js` `show-neven-kit.js` `fx-surge.js` `show-surge.js` `show-surge-kit.js` `show-anchors.js` `show-anchors-kit.js` `show-minds.js` `show-minds-a.js` `show-minds-b.js` `fleet-mi1.js` `fleet-mi2.js` `fleet-mi3.js` `fleet-mi4.js` `fleet-mi5.js` `fleet-mi6.js` | Gravity well, living mine, mines that strike, neven weapons, energy weapons that their ships can hardly hold (`docs/tasks/westerlund-energy.md`), hull teams, six directions for the new alien faction (`docs/tasks/westerlund-mines-and-minds.md`) |
| Show room: damage | `show-damage.js` `show-damage-kit.js` `show-damage-blasts.js` `show-damage-camera.js` `show-damage-crew.js` `show-damage-modules.js` |  |
| Show room: world | `show-sky.js` `show-sky-kit.js` `show-sky-capital.js` `show-sky-gates.js` `show-sky-gate-kit.js` `show-sky-gate-ways.js` `show-sky-mining.js` `show-sky-planets.js` `show-sky-first.js` `show-sky-skies.js` `show-sky-wild.js` `show-nmb-ring.js` `show-nmb-outpost.js` `show-world-build.js` `show-world-campaign.js` |  |
| Show room: charts and screens | `show-charts.js` `show-charts-kit.js` `show-charts-ai.js` `show-charts-dock.js` `show-charts-dock-trade.js` `show-charts-hex.js` `show-charts-hex-turns.js` `show-charts-hub.js` `show-charts-hub-orders.js` `show-charts-map.js` `show-charts-map-sys.js` `show-charts-map-trips.js` `show-charts-map-ways.js` `show-charts-war.js` `show-panels.js` `show-panels-kit.js` `show-panels-build.js` `show-panels-combat.js` `show-panels-fight.js` `show-panels-flight.js` `show-panels-menu.js` `show-panels-research.js` |  |
| Tests (`node --test`) | `run-tests.test.mjs` `battle.test.mjs` `blueprint.test.mjs` `build.test.mjs` `collide.test.mjs` `deposit.test.mjs` `dock-asi.test.mjs` `dock-cng.test.mjs` `field.test.mjs` `game.test.mjs` `game-long.test.mjs` `port.test.mjs` `port-big.test.mjs` `port-cargo.test.mjs` `port-loads.test.mjs` `port-stores.test.mjs` `port-tank.test.mjs` `port-traffic.test.mjs` `port-look.mjs` `port-spec.mjs` `sim.test.mjs` `tags.test.mjs` | Full lane runs them (`scripts/check.local.sh`) |
| Model checks (by hand, need three) | `aim-check.mjs` `build-fit.mjs` `clip.mjs` `connect.mjs` `dock-asi-fit.mjs` `dock-cng-fit.mjs` `port-fit.mjs` | Usage: the header of each file |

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

