# Report of AG, round 3

Base: `228859a2`. Branch: `ag/westerlund-3`. Time: 2026-12-24 06:15 America/Chicago.

Baseline timing (300 days x 3 seeds, `228859a2`): `14.587 ms/day` (`13128.6 ms` total, 900 days).
Baseline referee: `node --test docs/reviews/2026-12-23-antigravity-handoff/referee.test.mjs` -> `25 pass, 0 fail`.

| Task | State | Commits | New test red (old code) | New test green (new code) | Browser proof | 300-day timing |
|---|---|---|---|---|---|---|
| AG-G1 People matter each day | proved | `3bdb8fc6` | `not ok 1 - AG-G1: crew kind and years of service set daily food, and machines eat nothing` (`'object' !== 'number'`); `not ok 2 - AG-G1: who works at a maker sets daily output, and hub plan matches the day` (`83.6 vs 83.6`) | `ok 1`, `ok 2` (`# pass 2, # fail 0`) | n/a (not required by section 5) | before `14.587 ms/day`, after `13.614 ms/day` (`-0.973 ms/day`) |
| AG-G2 Room and mood | proved | `a90d3637` | `not ok 1` (`start ship has home from toShip`); `not ok 2` (`Cannot read properties of undefined (reading 'weight')`); `not ok 3` (`0 !== 0.5`) | `ok 1`, `ok 2`, `ok 3` (`# pass 3, # fail 0`) | `game.html` seed 7, real Yard/Work/Crew buttons (0 errors): day 0 `"Mood 60 of 100"` -> day 61 no refit `"Mood 62 of 100"` vs day 62 after Greenhouse refit `"Mood 64 of 100"` | before `13.614 ms/day`, after `14.488 ms/day` (`-0.099 ms/day` vs baseline) |
| AG-G5 A count for each ship | proved | `c741ca17` | `not ok 1` (`false !== true`); `not ok 2` (`undefined !== 0`); `not ok 3` (`false !== true`) | `ok 1`, `ok 2`, `ok 3` (`# pass 3, # fail 0`) | `game.html` seed 1, real Work/Ship/Attack/Rob buttons (0 errors): before `"Record: 0 kills, 0 ships robbed."`; Ships here showed `"Not Today (Pirates, ex-Spacers Guild)"`; after `"Record: 0 kills, 1 ship robbed."` | before `14.488 ms/day`, after `14.317 ms/day` (`-0.270 ms/day` vs baseline) |
| AG-G4 What Xenoform and Demiurge knowledge makes | proved | pending | `not ok 1` (`maker uses Demiurge rule: undefined !== true`); `not ok 2` (`null !== 0`); `not ok 3` (`Demiurge electronics surplus recorded in book`) | `ok 1`, `ok 2`, `ok 3` (`# pass 3, # fail 0`) | `game.html` seed 5, real Yard/Crew/Trade/Search/Map/Ship buttons (0 errors): before `"Small farm: stopped. 20 kg supplies, 0.08 kg gas -> 7 kg food a day."`; after finding/studying/taking ruin `p218` Demiurge piece `"Small farm [Demiurge]: stopped. 400 kg supplies, 0.08 kg gas -> 500 kg food a day."` | before `14.317 ms/day`, after `11.872 ms/day` warmed / `13.788 ms/day` avg (`-0.799 ms/day` vs baseline) |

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

### AG-G5 A count for each ship
- Added `'kills'`, `'robbed'`, and `'was'` to `FREE.ship` with `countOk()` / `wasOk()` validation in `previews/westerlund/game-core.js` (`x.ship` and `x.set`); `x.give()` records `T.was = was` when ownership changes while keeping `kills` and `robbed`.
- Updated `previews/westerlund/play-world.js` (`fighter` forwards `kills`/`robbed`/`was`; `told` populates `killedBy` from `S.end.by` or opposing side fallback), `previews/westerlund/game-me.js` (`fight.end` credits `kills`; `acts.rob` increments `robbed`; `view` exposes `kills`, `robbed`, `was`, `wasName`), `previews/westerlund/game-war.js` (`clash` credits `kills` deterministically with zero extra RNG rolls), `previews/westerlund/join-pirates.js` (`rob` credits `g.lead` fallback `g.ships[0]`, and `on.meet` skips extortion hail when a pirate already yielded to an attack), `previews/westerlund/join-yard.js` (`view` includes `kills`/`robbed`/`was`), and `previews/westerlund/game-panels.js` (plain record lines on Ship tab for active ship, owned ships, and Ships here).
- Browser proof (Chromium, `game.html`, seed 1, real buttons, no prepared save/state):
  - Before (day 0, Ship tab): `"Record: 0 kills, 0 ships robbed."`
  - Pressed `Work` -> `Work ten days`, then `Ship` -> `Ships here`: listed `"Not Today (Pirates, ex-Spacers Guild)"` -> pressed `Attack` -> `"They gave up. Take the load, or let them go."` -> pressed `Take the load`.
  - After (day 11, Ship tab): `"Record: 0 kills, 1 ship robbed."` (0 page errors).
- Fresh review (read-only subagent): PASS (0 MAJOR findings; 4 MINOR findings — `g.lead` credit in pirate `rob`, `formerly yours` wording for `was === 'me'`, away-ship tally display, and `x.ship`/`play-world` test coverage — all fixed before commit).
- Checks: `ag-g5.test.mjs` 3/3 pass, `game-panels.test.mjs` 3/3 pass, `game.test.mjs` 50/50 pass, `referee.test.mjs` 25/25 pass, `python3 tools/check.py --lint` `CHECK PASS`.

### AG-G4 What Xenoform and Demiurge knowledge makes
- Updated `previews/westerlund/game-core.js` (`x.make` records `w.book[g].demiurge` when `why === 'demiurge'`, keeping `balance() < 1e-9` and zero bytes overhead when unused).
- Updated `previews/westerlund/join-demis.js` (`acts.take` checks both `my.piece` and existing `demi-*` mods on the hull to enforce 1 Demiurge piece per ship).
- Updated `previews/westerlund/join-research.js` (`asks.xeno` and `view.xeno` count completed `xeno:*` studies; Xenoform pieces stay research-only and are never installed).
- Updated `previews/westerlund/join-supply.js` (`techOf` returns `'xeno'` after studying a Xenoform piece for human-designed makers; `hasDemi` applies `DEMIURGE` 1.25x rule capped at `DEMIURGE.most` = 500 kg/day total per ship with hold-room check and `'demiurge'` book source; `planMakers` keeps `view`/`asks.makers` matching `works()`).
- Updated `previews/westerlund/game-panels.js` (plain `[Demiurge]` / `[Xenoform study]` tags on Ship tab makers, and `redo()` sets `op = 'person'` on civil interactive parts added via Yard UI so newly refitted makers work in `Making on board`).
- Browser proof (Chromium, `game.html`, seed 5, real buttons, no prepared save/state):
  - Installed Small farm via Yard tab, staffed via Crew tab, bought Supplies via Trade tab.
  - Before (Ship tab): `"Small farm: stopped. 20 kg supplies, 0.08 kg gas -> 7 kg food a day."`
  - Found ruin `p218` via Search tab, flew there via Map (`Look` -> `Go to`), dismissed encounter (`Fly on`), studied ruin and took Demiurge piece via Search tab.
  - After (Ship tab): `"Small farm [Demiurge]: stopped. 400 kg supplies, 0.08 kg gas -> 500 kg food a day."` (0 page errors).
- Fresh review (read-only subagent): PASS (0 MAJOR findings; 3 MINOR findings — tiny remaining `demiLeft` fallback / hold-full guard, exact-input trade-circle test, and idle maker tag precedence — all fixed and re-verified before commit).
- Checks: `ag-g4.test.mjs` 3/3 pass, `join-demis.test.mjs` 11/11 pass, `research.test.mjs` 12/12 pass, `game-panels.test.mjs` 3/3 pass, `game.test.mjs` 50/50 pass, `join-supply.test.mjs` 25/26 pass (test 3 is in section 2 red list), `python3 tools/check.py --lint` `CHECK PASS`.

## Choices I made
- AG-G1: `join-supply.js` passes `crew: W.good` and `speed: W.speed` from `hub.work` into `make()`, so mass conservation (`in = out + slag`) always holds via `yieldOf`'s cap at 1. An all-machine ship (`food === 0`) is excluded from food-empty warnings and tug triggers.
- AG-G2: In `mood.js`, `plain = !ship.parts?.length` distinguishes designless world hulls from battle-ship fixtures (which have `parts`), giving faction ships `0.5` middle values without altering `mood.test.mjs`.
- AG-G5: `clash()` in `game-war.js` credits kills round-robin to surviving winning ships without adding any `x.r()` roll so world RNG stays unchanged; `join-pirates.js` `on.meet` does not start a pirate extortion talk when `w.sys.me?.meet?.yields` is already true so a yielding pirate can be robbed on the page.
- AG-G4: `w.book[g].demiurge` tracks only the extra surplus mass above mass-in (`q.out[g] * (1 - 1 / DEMIURGE.gives)`) while also adding to `w.book[g].made`, so `balance()` stays exact (`< 1e-9`) and the book explicitly names Demiurge surplus as its own source. Demiurge output is capped at 500 kg/day total across all running makers on a ship, and capped to free cargo room (`room(S)`).

## Needed from Claude
- None yet.

## Faults that I found and did not repair
- None yet.
