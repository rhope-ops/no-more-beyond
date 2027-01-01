# Job 16: The Rest of the Combat Plan (`lock.html`)

**Date:** 2027-01-01 | **Branch:** `ag/combat` (base `aa1b919f`) | **Scope:** Steps 1–7, 9, 10 (pictures only), 11 *(Step 8 runs separately on `ag/modules`)*

## What Changed
- **`lock-plan.js` (Steps 1, 2, 3, 9):**
  - **Fighters & carriers:** 2 alternating attack groups; shields hold ~3 s under nominal fire (single flak multiplier inside `hitSingle`); own guns/flak pick single fighters; rolling clear damages pursuers; losing the carrier scatters fighters (`1.25×` carrier weak-point damage).
  - **Radial `Q` escort/squadron orders:** top `Press / Hold / Break off`, bottom `Focus my target / Flank / Screen me`, using `lock-cursor.js` ghost cursor (zero pointer lock). All 6 orders have real effects (`press` continuous escort fire/damage bonus, `flank` side-hit multiplier + slide, `break` shield regen, `screen` fighter/convoy defense, `focus` target switch).
  - **Mercy & flight:** losing foes (<28% hull) make a one-time flee or hail decision; fleeing foes actually fold out via `folderTimeOf(s)`. Unanswered hails expire after 8 s (auto-refuse) so prompts never freeze. `Accept` (`[Y] Spare (+Renown)`) grants honor renown; `Take offer` (`[G]`) pays bounty/repair plates; `Refuse` (`[N]`) gives desperate `+18%` lock / `+15%` harm.
  - **Faction tactics & slug types:** all 9 factions have distinct tactics (`solveMul`, `rangePref`, `boards`, `cutters`, `grabs`, `flanks`); pre-battle slugs (`Standard / Sabot / Ion / Flak`) picked before battle with zero in-battle prose.
- **`lock-encounters.js` (Steps 4, 5, 6, 7 & Single-Prompt Queue):**
  - **The chase (both ways):** `folderTimeOf` strictly fixed by engine/ship size (`18..78 s`, flying never changes it); 4 fractional hazards (`mine`, `trap`, `wreck [W]`, `ambush`) fit every engine size.
  - **Boarding (both ways):** strictly blocked on **Congress (`cng`), ASI (`asi`), and Reach (`mma`)**; 1 pod in flight, 5 s cooldown, 3-pod supply, requires weakened hull/crew to capture via `f.ends()`.
  - **Perdition's Reach:** organic grab → pull (reels to `near`) → bite loop, counterable with dodge/burn, never instant-loss.
  - **Guild cutters:** strip real modules via `f.wreck()` on crippled ships so `s.x` factors genuinely degrade.
  - **Prompt discipline:** strictly one active prompt at a time (including mercy hails and active Reach grabs). Prompts project from their real source ship (`pr.from`) toward own ring; dodging a prompt rolls/slides the ship clear; misses never end the fight.
- **`lock-run.js` (Step 11):** random fights, real hull carry-over (never refilled on goal failure; 50% bounty replacement fee on ship loss), port after every 3 fights (repairs only what bounties afford), bounties (including mercy offers), **Combat Efficiency %**, **Commander Renown `F E D C B A S`** (starts `D`), 1–2 persistent rivals (non-overlapping with rare elites), `localStorage` persistence (`toJSON`/`fromJSON`), rock/gas cover & ambush (`coverMul` 0.65 / 0.85, gas `lockMul` 0.55), and mission goals (`convoy`, `courier` scaled by engine size, `holdout`).
- **Step 10 (pictures only, zero game code):** 3 first-person bridge combat concept JPGs in `docs/reviews/2026-12-31-combat-plan/10-bridge-fp-*.jpg`.
- **UI & integration (`lock.js`, `lock-roster.js`, `lock-hud.js`, `lock-page.js`, `lock.css`, `lock-lesson.js` v28):** `The Run` mode tab, custom Scenario/Terrain/Slugs pickers (isolated from Quick Match), paused/over guards on `Q`/`B`/`Y`/`G`/`N`, `KeyW` wreck-cover counter, distinct end-screen texts per outcome, opaque radial menu plates, non-overlapping hail banner, and hidden wing labels during active prompts.

## Proof & Checks
- **Node tests:** `lock-plan.test.mjs` **9/9 PASS** (all Steps 1–7, 9, 11 + R1/R2 locks), `lock-roster.test.mjs` **4/4**, `lock-real.test.mjs` **6/6**, `lock-shields-neven.test.mjs` **8/8**, `lock-crew.test.mjs` **6/6**, `gun-list.test.mjs` **7/7** (**40/40 PASS**), `lock-lesson.test.mjs` core checks **5/5 PASS**.
- **Repo checks:** `scripts/check.sh --fast` **CHECK PASS**; `python3 scripts/check_content.py --all` **CONTENT CHECK PASS**.
- **Headless Chrome E2E (`1366×768`, `1707×960`, `2560×1440`):** `0` JS/page errors, `0` non-audio HTTP errors, `0` overflow (`1366/1366`). Verified The Run (`D → C → B`, 2 rivals, Port stop after 3), Fighters (2 groups) + open Radial `Q` (all 6 orders), Mercy hail one-at-a-time (`[Y]`/`[G]`/`[N]` + live `KeyG` offer), and Reach tether + boarding block + Gas nebula + Sabot slugs.

## Reviews & Visual Proofs (`docs/reviews/2026-12-31-combat-plan/`, 1.1 MB total)
- **Code review (`ag-check.mjs code` vs `aa1b919f`):** 2 rounds (`$0.98`, 2-call cap) — R1 (10 MAJOR, 7 MINOR) & R2 (10 MAJOR, 3 MINOR) all repaired and locked by deterministic tests in `lock-plan.test.mjs` (40/40 PASS).
- **Visual review (`ag-check.mjs visual`):** Step 10 bridge concepts (`visual-bridge-last.json`, `$0.10`): **0 real visual MAJORs**, 0 toy/plastic, 0 brand likeness. Live Chrome shots (`visual-last.json`, R1+R2): **0 UI MAJORs** on all 4 shots (`01` Run/Port, `02` opaque full-opacity Q radial, `03` clean one-at-a-time Mercy hail, `04` Reach tether clear of wing labels); 1 remaining MAJOR in R2 is pre-existing Perdition's Reach bone-hull/shield texture (untouched by Job 16).
- Files: `01-run-port-1366.jpg`, `02-fighters-q-radial-1707.jpg`, `03-mercy-boarding-1707.jpg`, `04-reach-gas-2560.jpg`, `10-bridge-fp-union.jpg`, `10-bridge-fp-nmb.jpg`, `10-bridge-fp-combat.jpg`.

## Not Proved
- Real-GPU hardware FPS (SwiftShader only), optional `sounds/*.mp3` playback, 3rd code-review pass on final R2 repair commit (2-call cap), and 3D stage meshes for fighters/pods/mines/freighters/nebula clouds (currently represented in tactical ring/HUD vector layer). Pre-existing cracked-egg Federation shield shader & Reach bone-ship blotch texture in `lock-stage.js` are untouched.
