# Report of AG

Base: `7eda4fe86913b706f2096664088aff4ef7fd2228` (`origin/claude/loving-turing-ahimfn`). Last commit: `50bcbca8` + AG-A4 survey / AG-A5 polish (this commit). Time: 2026-12-23 16:19 CST (America/Chicago).

| Task | State | Commits | Command | Result, copied from the output | Not done, not proved |
|---|---|---|---|---|---|
| AG-A1 | done | `e4fadf55` | `node previews/westerlund/run-tests.mjs --jobs=4` (batches across all 109 files); `python3 tools/check.py --lint`; `node previews/westerlund/run-tests.mjs --jobs=3 game.test game-panels join-supply` (also matched `join-game.test.mjs`); `game-desk.mjs`; `game-meet.mjs`; `game-play.mjs`; browser `supply.work` toggle | Baseline: 96 green, 13 red/no-end, 1484 ok (109 files). After AG-A1: `CHECK PASS: lint ok`; `green 80 s game.test.mjs 49 ok`; `green 81 s join-game.test.mjs 19 ok`; `green 25 s game-panels.test.mjs 3 ok`; `RED 165 s join-supply.test.mjs 21 ok \| not ok 3`. Browser `supply.work`: `SUPPLY.WORK BROWSER CHECK PASS` (`Start` -> `Stop` -> `Start`, saved `on: [ 'refine.4.0' ]`). `game-desk.mjs`: `35 works 15, broken 0`. | `game-desk.mjs` screenshot timed out at 30000 ms under SwiftShader after `works 15, broken 0`. `game-play.mjs` exited at `pace('star map')` (`r.mid` undefined because SwiftShader rendered only 1 frame in 4 s). `join-economy.test.mjs` #2 re-ran green in AG-A2 merge 1/9. |
| AG-A2 | done | `a5738db3` (1/9), `ee2a21fb` (2/9), `7f3c16b9` (3/9), `403eea6e` (4/9), `355fbf37` (5/9), `dc82c9cd` (6/9), `136a0343` (7/9), `95e19751` (8/9), `d4194a2d` (9/9, `bff3ae43`) | All 9 exact SHAs merged in order; lint + affected tests + `game.test` + `game-panels` at every merge; `game-desk.mjs` after 8/9 and 9/9. | Verifier PASS (`#11`). `CHECK PASS: lint ok`; green: `adrift` 15, `battle` 64, `game-panels` 3, `game.test` 49, `join-game` 19; `game-desk.mjs`: `51 works 18, broken 0`. | `game-desk.mjs` screenshot timed out at 30000 ms under SwiftShader. `melee-old.json` needs regeneration decision (see `Needed from Claude`). |
| AG-A3 | done | `dc4355a3` (batch 1), `0b5fea75` (`join-pirates` #11) | `run-tests.mjs` on all red files; `python3 tools/check.py --lint` | Verifier PASS (`#15`). Fixed 8 files: `play-world` 13 ok, `join-kilo` 32 ok, `join-holdings` 21 ok, `join-modules` 29 ok, `join.test.mjs` 35 ok, `join-salvage` 24 ok, `sandbox-attack` 17 ok, `join-pirates` 29/30 ok (was NO END 300 s; #11 fixed via `news.passed`). `join-leaders` #12 passed alone (1.24 ms avg, 58561 bytes). Also fixed earlier during AG-A2: `join-supply` #3, `join-economy` #2, `pirates-talk` #2. | Full 2x `--jobs=2` sweep of all 109 files not run (deferred to AG-A4/final check). Left red per L6: `melee.test.mjs`, `join-pirates` #1, `join-leaders` #28. |
| AG-A4 | part | this commit | `run-tests.mjs --jobs=3 --minutes=6 join-economy.test leaders.test join-supply.test` (+ earlier post-9/9 timings) | Survey only (per coordinator #19; no test refactors yet). Files > 60 s (baseline -> post-`bff3ae43`): `join-economy` 337 s -> 278 s (38/39 ok, red #35), `join-story` 312 s -> 193 s (23/25 ok), `join-leaders` 287 s -> 180 s (39/40 ok, red #28), `leaders` 260 s -> 190 s (35 ok), `join-supply` 231 s -> 133 s (26 ok), `game.test` 142 s -> 81 s (49 ok), `join-salvage` 93 s -> 80 s (24 ok), `join.test` 86 s -> 75 s (35 ok), `join-modules` 65 s -> 38 s (29 ok), `battle` 64 s -> 34 s (64 ok), `join-crew` 269 s (23 ok), `join-pirates` 155 s (29/30 ok), `join-kilo` 91 s (32 ok), `join-game` 76 s (19 ok). | Refactor/split for <8 min on 4 cores deferred until after Blocks B-E (priority order). `join-economy` #35 newly noted under `Needed from Claude`. |
| AG-A5 | part | `50bcbca8`, polish (this commit) | `node --test previews/westerlund/ag-a5.test.mjs` (red-first then green); `python3 tools/check.py --lint`; `join-story.test.mjs`; `sandbox-play.mjs` trader/joiner diagnostics | Verifier PASS (`#18`). Red-first `ag-a5.test.mjs`: 4 failed (#1, #2a, #2d, #3), 2 already green (#2b, #2c). After repairs + `x.make()` return guard in `join-story.js:26`: `ag-a5.test.mjs` `6 ok`, `CHECK PASS: lint ok`, `game.test` 49 ok, `join-game` 19 ok, `game-panels` 3 ok. Fixed: `game-me.js` (`w.hexes[k]?.done`), `join-story.js` (`first tank` booked in `my.loan` if `x.make` succeeds, mid-trip `begin` guard), `quests.js` (`faults()` carry/tow count <= 1). #2f `this.near`: `17aff0f1` already guarded `!this.near(a) \|\| !this.near(b)` in `game-war.js:52`. #4 trader 100d: seeds 1/3 gained +175k/+180k; seed 2 ended at 21,966 cr (`goods` -13,984, `thieves` -1,956, `stores` -2,094) because daily `lot()` capped sales at 5,000 cr/day (three deals sold at exactly 5,000). #6 joiner 365d: `stepped: 0 of 6` (`leaders.take` never called despite 11-15 `call`s and up to 342k cr). | `join-story.test.mjs`: 23/25 ok; red #17 (`exu.volunteer` seed 1 reached day 2144 `end: stay` without office) and #19 (`g.w.ships[g.w.me.ship]` undefined after loss mid-loop). #5 seeker income not yet investigated; #6 joiner route-gate tuning left for design/balance (see `Needed from Claude`). |

## Tests: baseline and now

Baseline run on `7eda4fe86913b706f2096664088aff4ef7fd2228` (4 cores, `--jobs=4`, except `game-long.test.mjs` run with `--jobs=1`): **109 unique test files, 96 green, 13 red/no-end, 1484 ok.** (Batched after a restart and tool 600 s limit; `join-pirates.test.mjs` ran with `--minutes=6`.)

### Red / no-end at baseline vs README §4

| File | State | Time | Ok | Failures (copied) | Compared with README §4 |
|---|---|---|---|---|---|
| `join-pirates.test.mjs` | NO END | 360 s | 0 ok | `not ok 1 - 5 years on the real core: each pirate ship is a ship of the world, goods and money balance, small and quick` | expected (did not end on old heads) |
| `join-economy.test.mjs` | RED | 337 s | 37 ok | `not ok 2 - it writes only its own part, all is plain, and the limits of time and size hold for 3 years` | NEW (green in §4; check with `--jobs=1` in AG-A3) |
| `join-supply.test.mjs` | RED | 231 s | 21 ok | `not ok 3 - a careful simple player, 20 seeds and 2 years: never empty, never a tug, and stores cost 10 to 20% of all that comes in` | expected (seed 19) |
| `intel-pair.test.mjs` | RED | 150 s | 7 ok | `not ok 2 - ships that are worth the same are an even fight, and the staff knows it: 3 Union ships for one of No More Beyond, 5 for two of The Congress` | expected (outside AG scope) |
| `join-salvage.test.mjs` | RED | 97 s | 17 ok | `not ok 1 - cut: ...`, `not ok 5 - repair on the spot, ...`, `not ok 15 - modules: ...`, `not ok 18 - a wreck of a ship from the builder ...` | expected |
| `pirates-talk.test.mjs` | RED | 97 s | 12 ok | `not ok 2 - no best answer: each of pay, bluff, run and fight is the best somewhere, also when the player may refuse` | expected |
| `join.test.mjs` | RED | 86 s | 34 ok | `not ok 8 - a new ship: built, boarded, sold for less than it cost` | NEW (not listed in §4) |
| `join-modules.test.mjs` | RED | 65 s | 24 ok | `not ok 3 - repair: a yard takes credits and machine parts, people on board take parts and more days, and not all` | expected |
| `join-holdings.test.mjs` | RED | 48 s | 20 ok | `not ok 4 - pirates ask, take a part, and a holding falls only when it was weak before` | expected |
| `intel-film.test.mjs` | RED | 43 s | 1 ok | `not ok 1`, `2`, `3`, `4`, `5`, `6`, `8` | expected (outside AG scope) |
| `game-panels.test.mjs` | RED | 31 s | 2 ok | `not ok 1 - every order of a joined system has a control on the page, or a reason why not` | expected (`supply.work`); **GREEN (3 ok) after AG-A1** |
| `intel.test.mjs` | RED | 27 s | 11 ok | `not ok 1 - the table of odds is the one that the fights give now` | expected (outside AG scope) |
| `play-world.test.mjs` | RED | 2 s | 12 ok | `not ok 6 - the systems change the ships that fight: crew, enemy and research are in the battle` | NEW (not listed in §4) |

Green at baseline though flagged in §4 old tree: `join-rescue.test.mjs` (18 ok, 198 s), `join-story.test.mjs` (25 ok, 312 s), `game-long.test.mjs` (1 ok, 254 s, `--jobs=1`), `eco.test.mjs` (39 ok, 14 s).

### Baseline browser scripts (on `7eda4fe8`)

- `node game-desk.mjs "$THREE_DIR" /tmp/nmb-desk`: `47 works 15, broken 0`, then `page.screenshot: Timeout 30000ms exceeded.` after `fonts loaded`.
- `node game-meet.mjs "$THREE_DIR" /tmp/nmb-meet`: exit code `0`; `101 8 errors console Failed to load resource: net::ERR_FAILED`. Forecast shown: `Auto2Wins 0 to 5%`, `Flee3Escapes 95 to 100%`.
- `node game-play.mjs "$THREE_DIR" --seed=7 --fights=1`: `9.5 new game worker here`, `15.0 pace place: 5 FPS, middle 17 ms, worst 2602 ms, our script 2.2 ms, at most 2 ms, heap 79 MB, picture size 1`, `17.6 You bought 50.0 t of fuel for 185 credits.`, then `TypeError: Cannot read properties of undefined (reading 'toFixed')` at `game-play.mjs:10` inside `pace('star map')` because SwiftShader rendered only 1 frame in 4 s (`l.shift()` left an empty array).

### AG-A1 `supply.work` verification

- `python3 tools/check.py --lint`: `CHECK PASS: lint ok`
- `node previews/westerlund/run-tests.mjs --jobs=3 game.test game-panels join-supply`:
  - `green 80 s game.test.mjs 49 ok`
  - `green 81 s join-game.test.mjs 19 ok`
  - `green 25 s game-panels.test.mjs 3 ok`
  - `RED 165 s join-supply.test.mjs 21 ok | not ok 3 - a careful simple player, 20 seeds and 2 years: never empty, never a tug, and stores cost 10 to 20% of all that comes in`
- Real-browser `supply.work` check (with `refine` fitted via `put(load(me.mods[0]), 'refine', 'person')` and `5000` kg ore, loaded from `localStorage`, Ship tab):
  - `before: {"text":"Small refinery: stopped. 1,100 kg ore, 0.16 kg gas -> 418 kg plate, 100 kg machine parts a day.Start","label":"Start","do":"x|supply|work|%7B%22id%22%3A%22refine.4.0%22%2C%22on%22%3Atrue%7D"}`
  - `after Start: {"text":"Small refinery: running. 1,100 kg ore, 0.16 kg gas -> 418 kg plate, 100 kg machine parts a day.Stop","label":"Stop","do":"x|supply|work|%7B%22id%22%3A%22refine.4.0%22%2C%22on%22%3Afalse%7D"} says: The module is updated.`
  - `saved on list: [ 'refine.4.0' ]`
  - `after Stop: {"text":"Small refinery: stopped. 1,100 kg ore, 0.16 kg gas -> 418 kg plate, 100 kg machine parts a day.Start","label":"Start","do":"x|supply|work|%7B%22id%22%3A%22refine.4.0%22%2C%22on%22%3Atrue%7D"} says: The module is updated.`
  - `SUPPLY.WORK BROWSER CHECK PASS`
- `node game-desk.mjs "$THREE_DIR" /tmp/nmb-desk`: `35 works 15, broken 0`, then `page.screenshot: Timeout 30000ms exceeded.`

## Tables that were asked for

### Baseline files over 60 s

| File | State | Time | Ok |
|---|---|---|---|
| `join-pirates.test.mjs` | NO END | 360 s | 0 ok |
| `join-economy.test.mjs` | RED | 337 s | 37 ok |
| `arms.test.mjs` | green | 337 s | 18 ok |
| `join-story.test.mjs` | green | 312 s | 25 ok |
| `join-crew.test.mjs` | green | 292 s | 21 ok |
| `join-leaders.test.mjs` | green | 287 s | 40 ok |
| `leaders-rise.test.mjs` | green | 274 s | 38 ok |
| `intel-trail.test.mjs` | green | 262 s | 1 ok |
| `leaders.test.mjs` | green | 260 s | 35 ok |
| `game-long.test.mjs` | green | 254 s | 1 ok |
| `join-supply.test.mjs` | RED | 231 s | 21 ok |
| `join-lost.test.mjs` | green | 206 s | 1 ok |
| `join-rescue.test.mjs` | green | 198 s | 18 ok |
| `intel-war.test.mjs` | green | 191 s | 8 ok |
| `join-all.test.mjs` | green | 189 s | 11 ok |
| `intel-plain.test.mjs` | green | 184 s | 1 ok |
| `intel-news.test.mjs` | green | 181 s | 9 ok |
| `intel-pair.test.mjs` | RED | 150 s | 7 ok |
| `game.test.mjs` | green | 142 s | 49 ok |
| `move-enemy.test.mjs` | green | 135 s | 2 ok |
| `balance.test.mjs` | green | 127 s | 5 ok |
| `strength.test.mjs` | green | 126 s | 10 ok |
| `pirates-war.test.mjs` | green | 120 s | 7 ok |
| `intel-answer.test.mjs` | green | 118 s | 1 ok |
| `play.test.mjs` | green | 98 s | 20 ok |
| `join-salvage.test.mjs` | RED | 97 s | 17 ok |
| `join-game.test.mjs` | green | 97 s | 19 ok |
| `pirates-talk.test.mjs` | RED | 97 s | 12 ok |
| `join.test.mjs` | RED | 86 s | 34 ok |
| `pirates.test.mjs` | green | 86 s | 14 ok |
| `fitout.test.mjs` | green | 80 s | 6 ok |
| `leaders-war.test.mjs` | green | 74 s | 7 ok |
| `leaders-sides.test.mjs` | green | 73 s | 19 ok |
| `sandbox-play.test.mjs` | green | 68 s | 10 ok |
| `port-traffic.test.mjs` | green | 66 s | 5 ok |
| `battle.test.mjs` | green | 64 s | 64 ok |
| `join-modules.test.mjs` | RED | 65 s | 24 ok |
| `port-loads.test.mjs` | green | 62 s | 2 ok |

## Choices I made

- AG-A1 `join-supply.js`: `game-core.js` calls `view(w, my)` without `x`, so `viewRooms(w)` reads the player ship's design directly via `designOf` (already exported by `join-yard.js`) and `PARTS` (`parts.js`), matching `yard.rooms` (`kind === 'maker' && op`).
- AG-A1 `game-panels.js`: rendered `v.supply.makers` inside the Ship tab Stores block using existing `h`, `btn`, `GOOD`, `num`, `esc`, and existing `.line` markup (no CSS edits). Values under 1 kg display two decimals so daily reactor gas does not round to `0 kg gas`. Slag is omitted from the player output line.
- AG-A1 `game-panels.test.mjs`: added a `maker` scene that fits a real `refine` module (`op: 'person'`) and adds ore so both tests in `game-panels.test.mjs` verify `supply.work` end-to-end without weakening any assertion.

## Needed from Claude

- `melee-old.json` (`melee.test.mjs`): merge 7/9 (`0556616a`, `adrift.js` / `spill`) changed battle rules (`spill.step`, `spill.wishes`, `mood` lost count of spilled crew, `Y.home` dv reserve), so `melee.test.mjs` hashes no longer match the pre-`spill` `melee-old.json` (e.g., `spc-R-role1 mma-P-ship1: leaves 6 -> leaves 5`). `melee-old.json` was not regenerated per rule L6. Confirm whether to regenerate `melee-old.json` (`node melee-old.mjs write`) after `AG-A3`.
- `join-pirates.test.mjs` #1: seed 3 finishes with `days: 525` (asserts `> 700`); every other check passed (`bad: 0`, `most: 5`, `gap: 150`, `heard: 48`, `rich: 0.00066`, `sold: 11`, `balance: 1.5e-13`, `save: 17037`, `ms: 0.81`, `max: 13.09`). Needs balance tuning (amnesty/mutiny rates), not done per L6.
- `join-leaders.test.mjs` #28: `{"none":{"raids":33,"exu":33,"held":0},"peace":{"raids":0,"exu":0,"held":0},"aim":{"raids":35,"exu":35,"held":0},"block":{"raids":10,"exu":10,"held":475}}`. Baseline `none` already sent 33/33 raids to `exu`, so `aim` (35/35) cannot exceed `1.4 * none`. Needs seed or test-setup change from Claude, not loosened per L6.
- `join-economy.test.mjs` #35 (`credit can be spent: a faction that lives on it still buys food, and in 8 wars of 4 years nobody is hungry or dark for long`): failed during AG-A4 timing survey (38/39 ok); not yet diagnosed.
- AG-A5 #5 (seeker income after finds): not yet investigated; needs buyer/use design decision from Claude before adding new economy sinks/payouts.
- AG-A5 #6 (joiner first step to office): `sandbox-play.mjs` `joiner` seeds 1-6 over 365 days gave `stepped: 0 of 6` (`leaders.take` never called despite 11-15 `call`s and up to 342k cr); needs design/route-gate tuning from Claude.
- Block E (`#76`): (1) `hub-data.js`: `hub.test.mjs` #1 fails pre-existing on `'bay: bay'`; (2) `hub.js`: no exported mount function (`game.js` uses `hub-view.js` `hubView()` directly); (3) `battle.js`: wire grade-4 reactor restart, drive `jumpSoon`, and light `burn` hooks when `ON` is flipped `true`; (4) `strength.js`: re-measure `STRENGTH`/`SIZE` with `ON=true` before flipping `ON`.
- Block B (`#93`): (1) `show-field-kit.js` lines 40-41, 51, 54, 67, 73, 74, 82 still assume 2 ships (safely wrapped by `wrapStage()` in `show-field.js`); (2) `game-me.js`: wire `play-world.js` `gather(w, sides, place)` when starting a meeting fight; (3) `AG-B5` part: sensor gating if `danger()` is wired into `view()`, replacing `SOFT_ENEMIES` default with who/where enemy scaling, start distance from who saw whom first, and 200-fight class/place + escape-share tables; (4) `AG-B3` part: 1,000-order shown-vs-measured loyalty calibration check and captain-order UI preview.
- Block C (`#114`): (1) `game-war.js` + `join-economy.js`: wire `stow()` from `199af62e` (`space.test` #5); note `Staff.held` in `game-war.js:43` already filters `P.site != null || P.kind === 'gate'`; (2) `join-salvage` #15 expects old 300 t HOLD refusal while starter now has 550 t cargo module; (3) `AG-C3` part: `join-holdings.js` not yet in `SYSTEMS` (needs `holdings` desk tab in `game-panels.js`), step 2 not built, founder table is 6 seeds x 5y vs 20; (4) `AG-C1` pacing: `miner`/`searcher` warned/quiet shares slightly off README targets.
- Block D (`#123`): (1) migrate direct `kind==='capital'` lookups to `asks.home { f }` in `join-economy.js`, `join-research.js`, `join-salvage.js`, `join-story.js`, `game-me.js`, `join-rescue.js`, `join-pirates.js`; (2) `join-economy.js`: check `asks.siege { at }` at besieged capitals; (3) wire playable battle to `join-leaders.js` `'great.join'` (and optional docking check on `supply`); (4) `mma` extinctions in 5/6 games (add hidden-base rule if target <=1/6); (5) `>=30seeds` 4/6 vs 5/6 target.

## Wave 2 merged

| Task | Branch / SHA | Merge SHA | Command | Result | Not done, not proved |
|---|---|---|---|---|---|
| AG-E2 + AG-E4 | `ag/westerlund-e` `580c4e7d` | `580c4e7d` (fast-forward) | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 clear.test game.test game-panels` | Verifier-2 PASS (`#32`). `CHECK PASS: lint ok`; `4 of 4 files green` (`clear.test` 8 ok, `game-panels` 3 ok, `join-game` 19 ok, `game.test` 49 ok). | `game-desk.mjs` skipped (another `chrome-headless-shell` process active). |
| AG-B1 | `ag/westerlund-b` `c719ac15` | `701783a8` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 melee-group.test adrift.test battle.test play-world.test game.test game-panels`; `game.test` #5 alone | Verifier PASS (`#36`). `CHECK PASS: lint ok`; `adrift` 15, `play-world` 13, `battle` 64, `melee-group` 5, `game-panels` 3, `join-game` 19, `game.test` 48/49 parallel (#5 pass alone 9.8 s). | Minor non-blocking items noted in `#36`. |
| AG-C1 | `ag/westerlund-c` `c21ebdfc` | `0ab0c498` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 game-life.test game-panels.test game.test join-game` | Verifier PASS (`#42`). Resolved `game.js` import conflict (`summary, asked, around`). `CHECK PASS: lint ok`; `4 of 4 files green` (`game-life` 4 ok, `game-panels` 3 ok, `join-game` 19 ok, `game.test` 49 ok). | `game-desk.mjs` deferred; minor pacing items noted in `#42`. |
| AG-D1 | `ag/westerlund-d` `aca39fa3` | `bbcdf0cd` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs` on `leaders-great`, `leaders-war`, `leaders-kilo`, `game-panels`, `join-game`, `game.test`, `join-leaders` | Verifier-2 PASS (`#46`). Resolved `CODEMAP.md` conflict. `CHECK PASS: lint ok`; green: `leaders-great` 4, `leaders-war` 7, `leaders-kilo` 21, `game-panels` 3, `join-game` 19, `game.test` 49. | `join-leaders.test.mjs` hit 360 s timeout twice under Wave 2 CPU load (re-run in quiet final sweep; `block-d` measured 39/40 with `#28` passing). |
| AG-E3 + AG-E1 | `ag/westerlund-e` `999149de` | `6932b20f` | `git diff --check`; `grep "export const ON =" makers.js`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 --minutes=6 makers.test join-modules.test game-panels.test game.test`; `game.test` #5 alone | Verifier-2 PASS (`#52`, `#74`). `export const ON = false;`; `CHECK PASS: lint ok`; `makers` 9, `join-modules` 29, `game-panels` 3, `join-game` 19, `game.test` 48/49 parallel (#5 pass alone 7.4 s). | `game-desk.mjs` deferred until quiet sweep; `hub.test` #1 pre-existing `'bay: bay'`. |
| AG-B2 + B4 + B5 + B3 | `ag/westerlund-b` `7168dcfe` | `77c75aad` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 --minutes=6 adrift.test danger.test game-arena.test melee-captains.test melee-group.test melee-page.test melee-world.test play-world.test game-panels.test` | Verifier PASS (`#58`, `#77`, `#83` part, `#91`). Auto-merged cleanly. `CHECK PASS: lint ok`; `9 of 9 files green` (`melee-group` 5, `play-world` 13, `melee-world` 3, `melee-captains` 3, `game-arena` 4, `melee-page` 2, `danger` 3, `adrift` 15, `game-panels` 3). | Partial items for `AG-B5`/`AG-B3` and `show-field-kit.js` listed under `Needed from Claude`. |
| AG-C2 + C4 + C5 | `ag/westerlund-c` `c7d45906` | `dfca5a74` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 --minutes=6 haul.test pirates-deals.test rivals.test game-panels.test space.test join-salvage.test game.test` | Verifier PASS (`#68`, `#97`). Resolved `CODEMAP.md` and `game-panels.js` (`salvage.lead` + `maker/grade` details). `CHECK PASS: lint ok`; `6 of 8 green` (`game-panels` 3, `join-game` 19, `pirates-deals` 5, `haul` 6, `rivals` 4, `game.test` 49). | Known L6/cross-block reds: `space.test` #5 (needs `stow()` in `game-war.js` & `join-economy.js`), `join-salvage` #15 (expects old 300 t refusal; starter now 550 t cargo). |
| AG-D2 | `ag/westerlund-d` `649eeb2e` | `68fefa30` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 --minutes=6 leaders-great.test leaders-kilo.test leaders-war.test game-panels.test game.test` | Verifier-2 PASS (`#96`). Auto-merged cleanly. `CHECK PASS: lint ok`; `6 of 6 files green` (`leaders-kilo` 21, `leaders-great` 6, `game-panels` 3, `leaders-war` 7, `join-game` 19, `game.test` 49). | `>=30seeds` 4/6 vs 5/6 target noted in `#89`. |
| AG-C3 (part) + C5 minors | `ag/westerlund-c` `904010af` | `6759dec4` | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 --minutes=6 join-holdings.test rivals.test game-panels.test game.test` | Verifier PASS part (`#112`). Auto-merged cleanly. `CHECK PASS: lint ok`; `5 of 5 files green` (`game-panels` 3, `rivals` 4, `join-holdings` 23, `join-game` 19, `game.test` 49). | `join-holdings.js` not yet in `SYSTEMS`; step 2 not built (`Needed from Claude`). |
| AG-D3 + AG-D4 | `ag/westerlund-d` `c6a7b8fe` | merged (this commit) | `git diff --check`; `python3 tools/check.py --lint`; `run-tests.mjs --jobs=4 --minutes=6 leaders-great.test leaders-kilo.test leaders-war.test game-panels.test game.test` | Verifier-2 PASS (`#119`). Auto-merged cleanly. `CHECK PASS: lint ok`; `6 of 6 files green` (`leaders-great` 10, `leaders-kilo` 21, `game-panels` 3, `leaders-war` 7, `join-game` 19, `game.test` 49). | `mma` extinctions 5/6 games & playable `'great.join'` noted under `Needed from Claude`. |

## Faults that I found and did not repair

- Baseline `intel.test.mjs` #1, `intel-film.test.mjs` #1–6 & #8, `intel-pair.test.mjs` #2 (left red per handoff).
- Baseline `join-economy.test.mjs` #2, `join.test.mjs` #8, `play-world.test.mjs` #6, `join-holdings.test.mjs` #4, `join-modules.test.mjs` #3, `join-salvage.test.mjs` #1/5/15/18, `join-supply.test.mjs` #3, `pirates-talk.test.mjs` #2, `join-pirates.test.mjs` (NO END): queued for AG-A2/AG-A3.
- `game-desk.mjs` screenshot times out at 30 s under SwiftShader after all 15 desk controls complete (`broken 0`).
- `game-play.mjs` `pace('star map')` throws when fewer than 2 animation frames complete in 4 s under SwiftShader.
