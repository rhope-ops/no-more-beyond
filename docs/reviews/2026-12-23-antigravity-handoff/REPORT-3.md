# Report of AG, round 3

Base: `228859a2`. Branch: `ag/westerlund-3`. Time: 2026-12-24 06:15 America/Chicago.

Baseline timing (300 days x 3 seeds, `228859a2`): `14.587 ms/day` (`13128.6 ms` total, 900 days).
Baseline referee: `node --test docs/reviews/2026-12-23-antigravity-handoff/referee.test.mjs` -> `25 pass, 0 fail`.

| Task | State | Commits | New test red (old code) | New test green (new code) | Browser proof | 300-day timing |
|---|---|---|---|---|---|---|
| AG-G1 People matter each day | proved | pending | `not ok 1 - AG-G1: crew kind and years of service set daily food, and machines eat nothing` (`'object' !== 'number'`); `not ok 2 - AG-G1: who works at a maker sets daily output, and hub plan matches the day` (`83.6 vs 83.6`) | `ok 1`, `ok 2` (`# pass 2, # fail 0`) | n/a (not required by section 5) | before `14.587 ms/day`, after `13.614 ms/day` (`-0.973 ms/day`) |

## Details by task

### AG-G1 People matter each day
- Added `FOOD` / `EATS` tables and `asks.food` to `previews/westerlund/join-crew.js` (person 1.8 kg, cyborg 2.1, xeno 2.6, tissue 2.6; machine/body 0; recruit x1.1 to 3-yr veteran x0.85; `known()` traits only).
- Split `planWork()` from `state()` in `previews/westerlund/join-hub.js` and exposed `asks.work` with `good`, `speed`, `waste`, `risk` so `join-supply.js` uses the exact same `work.js` result as the hub plan without calling `facts()` / `supply.view()`.
- Wired `hub.work` and `crew.food` into `today()`, `works()`, `step()`, `view()`, `empty()`, `tug()`, `asks.day`, `asks.state`, and `asks.makers` in `previews/westerlund/join-supply.js`.
- Careful simple player with full `SYSTEMS` (incl. `crew`), 6 seeds x 365 days: stores cost **18.3% of income** (cost 45,494 cr, income 248,225 cr; within 10–20%).
- Fresh review (read-only subagent): NO MAJOR FINDINGS; MINOR #1 (all-machine 0-food consistency in `empty`/`tug`/`state`/`view`), #2 (`after` dependency), #3 (comment), and #4 (test edge cases) repaired before commit.
- Checks: `ag-g1.test.mjs` 2/2 pass, `hub.test.mjs` 22/22 pass, `game-panels.test.mjs` 3/3 pass, `game.test.mjs` 50/50 pass, `join-crew.test.mjs` 23/23 pass, `join-supply.test.mjs` 25/26 pass (test 3 is in section 2 red list), `python3 tools/check.py --lint` `CHECK PASS`.

## Choices I made
- AG-G1: `join-supply.js` passes `crew: W.good` and `speed: W.speed` from `hub.work` into `make()`, so mass conservation (`in = out + slag`) always holds via `yieldOf`'s cap at 1. An all-machine ship (`food === 0`) is excluded from food-empty warnings and tug triggers.

## Needed from Claude
- None yet.

## Faults that I found and did not repair
- None yet.
