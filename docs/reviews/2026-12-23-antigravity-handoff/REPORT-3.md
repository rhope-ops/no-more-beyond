# Report of AG, round 3

Base: `228859a2`. Branch: `ag/westerlund-3`. Time: 2026-12-24 06:15 America/Chicago.

Baseline timing (300 days x 3 seeds, `228859a2`): `14.587 ms/day` (`13128.6 ms` total, 900 days).
Baseline referee: `node --test docs/reviews/2026-12-23-antigravity-handoff/referee.test.mjs` -> `25 pass, 0 fail`.

| Task | State | Commits | New test red (old code) | New test green (new code) | Browser proof | 300-day timing |
|---|---|---|---|---|---|---|
| AG-G1 People matter each day | proved | `3bdb8fc6` | `not ok 1 - AG-G1: crew kind and years of service set daily food, and machines eat nothing` (`'object' !== 'number'`); `not ok 2 - AG-G1: who works at a maker sets daily output, and hub plan matches the day` (`83.6 vs 83.6`) | `ok 1`, `ok 2` (`# pass 2, # fail 0`) | n/a (not required by section 5) | before `14.587 ms/day`, after `13.614 ms/day` (`-0.973 ms/day`) |
| AG-G2 Room and mood | proved | pending | `not ok 1` (`start ship has home from toShip`); `not ok 2` (`Cannot read properties of undefined (reading 'weight')`); `not ok 3` (`0 !== 0.5`) | `ok 1`, `ok 2`, `ok 3` (`# pass 3, # fail 0`) | `game.html` seed 7, real Yard/Work/Crew buttons (0 errors): day 0 `"Mood 60 of 100"` -> day 61 no refit `"Mood 62 of 100"` vs day 62 after Greenhouse refit `"Mood 64 of 100"` | before `13.614 ms/day`, after `14.488 ms/day` (`-0.099 ms/day` vs baseline) |

## Details by task

### AG-G1 People matter each day
- Added `FOOD` / `EATS` tables and `asks.food` to `previews/westerlund/join-crew.js` (person 1.8 kg, cyborg 2.1, xeno 2.6, tissue 2.6; machine/body 0; recruit x1.1 to 3-yr veteran x0.85; `known()` traits only).
- Split `planWork()` from `state()` in `previews/westerlund/join-hub.js` and exposed `asks.work` with `good`, `speed`, `waste`, `risk` so `join-supply.js` uses the exact same `work.js` result as the hub plan without calling `facts()` / `supply.view()`.
- Wired `hub.work` and `crew.food` into `today()`, `works()`, `step()`, `view()`, `empty()`, `tug()`, `asks.day`, `asks.state`, and `asks.makers` in `previews/westerlund/join-supply.js`.
- Careful simple player with full `SYSTEMS` (incl. `crew`), 6 seeds x 365 days: stores cost **18.3% of income** (cost 45,494 cr, income 248,225 cr; within 10–20%).
- Fresh review (read-only subagent): NO MAJOR FINDINGS; MINOR #1 (all-machine 0-food consistency in `empty`/`tug`/`state`/`view`), #2 (`after` dependency), #3 (comment), and #4 (test edge cases) repaired before commit.
- Checks: `ag-g1.test.mjs` 2/2 pass, `hub.test.mjs` 22/22 pass, `game-panels.test.mjs` 3/3 pass, `game.test.mjs` 50/50 pass, `join-crew.test.mjs` 23/23 pass, `join-supply.test.mjs` 25/26 pass (test 3 is in section 2 red list), `python3 tools/check.py --lint` `CHECK PASS`.

### AG-G2 Room and mood
- Added `'home'` to `FREE.ship` and `homeOk()` validation (rejects non-plain objects, extra keys, `undefined` subfields, out-of-range `[0,1]` for `weight`/`green`/`own`, negative/non-finite `room`) in `previews/westerlund/game-core.js` (`x.ship` and `x.set`).
- Updated `size()` in `previews/westerlund/join-yard.js` to return `home: q.home` from `toShip(d)`, and extended `step()` old-save backfill to populate `home` when missing.
- Updated `needs()` in `previews/westerlund/mood.js` so designless faction ships (`!ship.parts?.length`) get middle values `0.5` for `weight`/`fun` (matching `room`/`own`) instead of `0`, while preserving battle-ship tests in `mood.test.mjs`.
- Browser proof (Chromium, `game.html`, seed 7, real buttons, no prepared save/state):
  - Before (day 0, Crew tab): `"4 people. Mood 60 of 100. Pay for a year: 13,870 credits."`
  - After without refit (Year 2499, day 61, Crew tab): `"4 people. Mood 62 of 100. Pay for a year: 13,870 credits."`
  - After adding Greenhouse via Yard tab ("Show the parts for sale" -> Greenhouse -> "Put it in" -> "Ask for the price" -> "Change your ship", Year 2499, day 62, Crew tab): `"4 people. Mood 64 of 100. Pay for a year: 13,870 credits."` (0 page errors).
- Fresh review (read-only subagent): 1 MAJOR (`homeOk` accepted `undefined` subfields) and 3 MINOR (`room <= 1e5` cap, partial `home` fallback in `mood.js`, extra test assertions) — all repaired and re-verified before commit.
- Checks: `ag-g2.test.mjs` 3/3 pass, `mood.test.mjs` 30/30 pass, `game.test.mjs` 53/53 pass, `python3 tools/check.py --lint` `CHECK PASS`.

## Choices I made
- AG-G1: `join-supply.js` passes `crew: W.good` and `speed: W.speed` from `hub.work` into `make()`, so mass conservation (`in = out + slag`) always holds via `yieldOf`'s cap at 1. An all-machine ship (`food === 0`) is excluded from food-empty warnings and tug triggers.
- AG-G2: In `mood.js`, `plain = !ship.parts?.length` distinguishes designless world hulls from battle-ship fixtures (which have `parts`), giving faction ships `0.5` middle values without altering `mood.test.mjs`.

## Needed from Claude
- None yet.

## Faults that I found and did not repair
- None yet.
