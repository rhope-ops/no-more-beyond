# War repairs of Westerlund: state for the next session (2026-12-25)

Branch `local/westerlund-ag3-war`, head `e1616e86`, tree clean, lint passes. NOT pushed: a new machine sees it only after somebody brings the branch there. All paths are from the root of the repository; the code is in `previews/westerlund/`.

## Commits of round 2
| Commit | What |
|---|---|
| `36bc4bce` | a Sovereign at its capital uses a tenth of the usual gas (`BERTH` in eco-data.js) |
| `83c4ee98` | a war and a peace hold 30 days, the ASI 15 (`FIRM`, `firm()`, `turned()`, `choose()` in game-war.js; politics() in leaders-war.js; warOf() in join-leaders.js) |
| `e1616e86` | convoys bring food, gas and farm supplies first (`URGENT`), ships without gas burn none (both in join-economy.js) |

`game-war.js` does not parse in the six commits `855df070` to `7c9cb486` (repaired in `c1b39323`): a bisect must skip them.

## Proved
- Hungry or dark days, 16 worlds of 4 years, with the measure of join-economy 35: `de8844c6` 1481, longest 208; `e1616e86` 213, longest 40 (limit of the test: 120).
- Four new tests of round 2 in ag-war-fix.test.mjs. Each failed on the code before its repair: Sovereign at the berth, news of war, farm supplies, ships without gas. The three "supply" tests pass on `e1616e86`.
- Changes of war and peace, seeds 1 to 6, 730 days: 131 to 162 before (87 % ASI); 50 49 35 49 26 26 on `83c4ee98`, mean 39 (60 % ASI).
- Green on `83c4ee98`: ag-war-fix, join-leaders, leaders, leaders-war, leaders-sides, leaders-rise, fix-gate-tow, g12-small-repairs, w12-hauls, join-kilo, great-host, ag-g6, ag-g10, game-life.

## Open
1. No full test file has run on `e1616e86`. Do not merge before that.
2. The ASI makes 60 % of the changes; the target is half at most. Seeds 5 and 6 have 26 changes, the target is 35 to 70. `FIRM.asi` 30 did not help (62 %). The new test "news: a war" allows 75 %: lower it when the share is right.
3. A few pairs (0 to 2 of 28, without the Reach) are at war for all 730 days.
4. signs 5 and join-story 17: chance or fault? The comparison on 10 other seeds has not started. signs 5 was red on `de8844c6` and `b137446b`, green on `7991b464` and `83c4ee98`. join-story 17: 0 of its 6 games have an office before the merge, 1 of 6 on `b137446b` and `7991b464`; with asi.splinter on seeds 2 to 8: 2 of 7 then, 1 of 7 on `b137446b`.
5. Time limits, red on a machine with load 20 to 37, to repeat on a quiet one: join-economy 2 (red on `b137446b` too), signs 4, ag-x1 2 (54.57 ms a day).
6. join-pirates 1 (seed 3: 620 days with pirates, needs 700) and intel 1: red on `b137446b` too, not repeated in round 2.
7. join-economy 5 was red one time on `36bc4bce` (seed 2, electronics on the last day) and green later.
8. The Xenoform numbers (17 lost, 211 ships lost to them, 19,000 kg, six seeds) are from before round 2. Measure again.
9. The page was not looked at in a browser (meeting at the dock, panels).

## Next step
In `previews/westerlund/`, with `THREE_DIR` and `NODE_PATH` set to an installed `three`, run `node --test <name>.test.mjs` for: join-economy ag-war-fix fix-gate-tow g12-small-repairs w12-hauls join-kilo great-host ag-g6 ag-g10 game-life signs join-leaders ag-x1 join-story leaders-rise join-salvage pirates-war join-pirates. Then `python3 tools/check.py --lint` from the root. Then open points 2, 4 and 8.

## How to measure again (the probes were scratch files)
- Hunger: `create({ seed, systems: SYSTEMS without leaders, research, yard, crew })` from game-systems.js, 1460 days, seeds 1 to 16; each day `sys.me.meet = null; g.day(); if (w.fight) g.auto()`; count each faction with a home and `sys.trade.state[f].fed` or `.lit` under .5, and the longest run.
- War and peace: all systems, 730 days, the same loop; `rel(w, a, b) === 'war'` (game-core.js) for each pair without `mma`; count the changes, those with `asi`, and the days between two.
- join-story 17: `real(background, seed)` of story-real.mjs, count `led`.
- signs 5: the function `go` inside that test, with other seeds; compare the money with and without listening.
- An older commit: make a second checkout of it, or load its files with `git show` through a module hook.
