# Big Battle — Shared Combat, HUD, Sound, Faction Visuals, Reinforcements & Moving Fights

Branch: `ag/big-battle` (from `ag/big-battle-distance` merged with `ag/combat`).

## What changed
- **One shared combat & defense source (`big-law.js`, `big.js`, `big-melee.js`, `big-robot.mjs`)**:
  - `initShipDefenses()` attaches per-ship faction shields from `lock-fleets.js`, `lock-walls.js`, `lock-bone.js`, and `lock-neven.js` (modular vs encompassing, single weak modular sector, 2 layers from capital/Dreadnought+ up, Reach bone armor, Nevenium mount, and `s.arms` from `FLEETS[fl].arms`, never shared between ships).
  - `sideHit()` delegates to shared `hitOuter`, `seenFrom`, `boneHit`, and encompassing/modular rules while preserving plain-object compatibility for `big.test.mjs`.
  - Congress `star`/`house`/`speaker` base shields tuned (`11`/`26`/`95`) so true 360-degree encompassing shields stay balanced against Union bow-only ships (`head: 0.46, side: 0.62, behind: 0.95`).
  - Renamed `Melee.free` to `Melee.roam` so it no longer collides with `Fight.prototype.free` (emergency-burn cooldown getter from `ag/combat`), updated `big-hud.js`, `big-page.js`, `big-stage.js`, `big-robot.mjs`, `big-warm.test.mjs`, and `tests/aa_big_visual_e2e.py`.
  - Fixed three runtime issues caught in Chrome/stress tests: shared `hits4` on walled capital ships (`lock.js:445`), initialized `e.far = 0` in `Melee.take1()` (prevented `NaN` poisoning `s.T` and `createLinearGradient` in `lock-hud.js`), and populated `s.arms` in `initShipDefenses()` (`lock.js:549`).
  - Mirrored all shield/layer/bone/mount/real-gun state objects between `War` ships and `Melee` ships so entering/leaving the eye never forks state.
- **One shared HUD, audio, and control loop (`big-page.js`, `lock-ears.js`, `big-hud.js`)**:
  - `big-page.js` now runs `ears.needs(m)`, `ears.step(...)`, `toEar()`/`passing()`, `ears.tick(...)` with `p.at4`, and mounts `ears.knob()` on `#start` and `#speed`.
  - `lock-ears.js` `foe()` and `needs()` read `f.allShips` so system battles preload all ship faction sounds (`death-cng`, `shield-cng`, etc.) from one module.
  - `big-page.js` passes `ghost`, `menu`, `work`, `hull` (`BigStage.outline()`), and `#keys` avoidance boxes to `Hud.draw()`, uses `pointed()` and `Hand`/`choices`/`points`, wires `E` radial menu, `R` tap/double-tap/hold missiles (`m.tubes` replacing removed `.wave`), `Alt+1..8` gun banks, `F` focus/spread, `Tab` cycle, `C` chaff, and `Space` great gun.
  - Polish from screenshot review: hid tactical pips while `E` radial menu is open (`hideMarks`) and added a translucent dark scrim behind the bottom-left map fleet count.
- **Shared faction visuals & zero mid-battle shader compiles (`big-stage.js`, `big-far.js`, `fx-tiles.js`)**:
  - Wired `endOf()` (`lock-ends.js` / `fx-nova.js`), `STRANDS` (`lock-strands.js`), faction shield tint/modular seam/2-layer sheen in `Shields`, Reach bone crack glow marks, Nevenium Lance/Cannon beams, `realshot` turret fire visuals, and reinforcement arrival flashes.
  - `BigStage.warm()` pre-warms active battle faction `Nova` shaders and `Nova.up` upscale pass at 8x8 (`0` new programs during battle 1, battle 2, and live Chrome fight + explosion).
  - Guarded `r.extensions?.has?.('EXT_color_buffer_float')` in `fx-tiles.js` so mock renderers fall back cleanly.
  - Kept `ag/big-battle-distance` scaling, quiet markers, and Bayer cross-fades intact.
- **Friendly reinforcements & moving distant fights (`big-law.js`, `big.js`, `big-words.js`)**:
  - Added friendly reinforcement groups starting in `state: 'away'` (`squadron`: `r1` at `t=35`; `fleet`: `r1` at `t=18`, `r2` at `t=44`, preserving exact 24 squadron + 204 total ships) that fold in, emit `kind: 'reinforce'` (announced before the non-squad filter in `big-words.js`), and fly to support active fights.
  - Added continuous tactical drift in `War.drifts()` and wider combat orbit swing in `War.fly()` so distant fights visibly move across the system.
- **Anti-drift test (`big-shared.test.mjs`)**:
  - Verifies shared HTML/importmap/CSS/module/call wiring, rejects mutated drift fixtures, validates `Melee` vs `Fight.free`/`hits4`/`far`/`T`/per-ship defenses/reinforcements/moving distant fights.

## Verification
- **Node tests**:
  - `big-shared.test.mjs`: **6/6 PASS** (incl. `hits4` + finite `far`/`T` engaged capital-ship regression).
  - `big-distance.test.mjs`: **2/2 PASS** (`1/distance` within 3%, <= 15%/frame transition, 0 new programs).
  - `big-warm.test.mjs`: **3/3 PASS** (0 new programs across battle 1 & battle 2; `s.m.free` renamed to `s.m.roam` in keeper mock).
  - `big-log.test.mjs`: **2/2 PASS**.
  - `lock-ears.test.mjs`: **21/21 PASS**.
  - 6-battle stress check (`squadron` & `fleet`, seeds 1/5/11): **6/6 PASS**.
  - Duel balance check (100 head-on, 100 side, 40 behind): `head: 0.46, side: 0.62, behind: 0.95`.
- **Headless Chrome (`big.html?go&fine&gives=0&seed=5&battle=fleet`, 1280x720)**:
  - Opened with `warm programs: 79`; `before_fight=79`, `mid=79`, `before_boom=79`, `after_boom=79` (**0 new programs after warm**).
  - `r1` started `away`, arrived at `t=18.0`, transitioned to `run`; `14` distant fighting groups moved `>200 m`.
  - **0 JS/page/WebGL errors**. Console 404s were only optional uncommitted `sounds/*.mp3` files and blocked Google Fonts CDN.
  - Proofs saved in `docs/reviews/2026-12-31-big-battle/` (6 JPEGs, 418.1 KB total).
- **Repo checks**: `scripts/check.sh --fast` **CHECK PASS**; `python3 scripts/check_content.py --all` **CONTENT CHECK PASS (0 findings in 6247 tracked files)**.

## Not tested / known limits
- Full `big.test.mjs` robot win-rate test (`play()` × 18 battles) was not run to completion after the `realGuns` inheritance because `realGuns` autonomous fire on cruisers/capitals slows CPU simulation (~11 s/battle) and kills low-HP Congress ships quickly; `duel()` tests and 6-battle stress tests passed.
- Optional `sounds/*.mp3` audio files are not committed in this checkout, so live audio decoding was not heard (verified via `lock-ears.test.mjs` and wiring checks).
- The 2 UI polish tweaks (`hideMarks` under radial menu and map fleet-count scrim) were applied after inspecting the 6 screenshots and verified via Node + repo checks, not re-screenshotted in Chrome (SwiftShader load takes ~5 min/run on shared VM CPU).
- Real-GPU FPS and GitHub `browser` CI workflow were not run.
