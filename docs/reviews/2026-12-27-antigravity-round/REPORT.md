# Antigravity Round Report (2026-12-27)

- Base commit: `2c5319aa` (`origin/claude/loving-turing-ahimfn`)
- Branch: `ag/westerlund-f`
- Updated: `2026-12-27 11:38 CST`
- Scope: pure code, rules, tests, and speed work in `previews/westerlund/`. No visuals, no audio, no edits to Claude-owned files or guard files.

## Task 1: Flight Paths (`nav-path.js`, `nav-path.test.mjs`)

- Status: **done** (local commits `a5141ac1`, `f00625cf`, `91735f39`, `e394db52`; registered in `CODEMAP.md`).
- What is built:
  - `previews/westerlund/nav-path.js`: pure 3D flight-path planner using C2 quintic Hermite segments. Takes position `p`, velocity `v`, heading `n`, `up`, optional `a`, limits (`maxAccel`, `maxTurn`, optional `maxSpeed`), `radius`, `margin`, `to`, `endSpeed`, optional `endDir`, `bodies` (static or moving), `t0`, and `seed`.
  - Returns `at(t)` with `{ p, v, n, up, a, thrust, throttle, w }`, plus `replan(tNow, newBodies, overrides)` that preserves `p`, `v`, and `n` with no jump.
  - Uses exact de Casteljau degree-4 velocity Bezier subdivision (`bezier4Bounded`) for `maxSpeed`, sag-safe recursive chord subdivision (`subChordClear`, depth 12, sag `< 1e-4 m`) for collision clearance, hard-clearance fallback for soft A* routes, in-place turn collision checks (`stationaryTurnHit`), delayed arrival retry for moving bodies at the goal, lazy body reconstruction for omitted `newBodies`, and `stats.accelReset` when zero initial acceleration is required.
  - `previews/westerlund/nav-path.test.mjs`: 18 tests covering 1,000 seeded worlds (with randomized `maxSpeed` and `endDir`, 1 mm swept clearance, endpoint continuity, C2 knot checks, and final-interval turn checks), moving obstacles, crowded starts, unreachable reasons, `rotate-in-place` and `extraTurnTime` checks, `replan` continuity and omitted `newBodies`, soft-A* hard-clearance fallback (seed 120), delayed arrival, zero-length/malformed input rejection, defensive copies, determinism, and 200-body performance.
- Commands run and results (on `e394db52`):
  - `node --test previews/westerlund/nav-path.test.mjs`: **18/18 pass** (`duration_ms 3012.29`).
    - 1,000 seeded worlds: `983` ok, `17` cleanly rejected (first: seed 30), `0` swept penetrations `>= 1 mm`.
    - 200-body plan (steady-state, 150 warm-up seeds, `n=200`, `failed=6`): `median=0.2420 ms`, `p99=1.5008 ms`, `worst=1.5037 ms`.
    - `at(t)` batched (`200x100`): `median=0.00018 ms`, `p99=0.00322 ms`, `worst=0.00416 ms`.
    - Note: one earlier run hit a transient `p99=2.6241 ms` host/GC spike before settling back to `1.5008 ms`.
  - Extra layout timing (50 seeds each after 20 warm-up calls):
    - `crowded-200` (16-body ring + 184-body box): `ok=33/50`, `median=1.562 ms`, `p99=6.002 ms`, `worst=6.002 ms`.
    - `unreachable-200` (14-body shell + 186 nearby bodies): `ok=0/50`, `median=0.722 ms`, `p99=1.806 ms`, `worst=1.806 ms`.
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py --all --require-denylist`: `CONTENT CHECK PASS: 0 finding(s)`.
- Fresh external API review:
  - Round 1 (`a5141ac1`): 5 MAJOR, 7 MINOR (all fixed in `f00625cf`).
  - Round 2 (`f00625cf`): 3 MAJOR, 8 MINOR (all fixed in `91735f39`).
  - Round 3 (`91735f39`): 1 MAJOR, 9 MINOR (fixed in `e394db52`).
  - Round 4 (`e394db52`): **`VERDICT: NO MAJOR FINDINGS`** (8 minor follow-up notes: exact `hard` tolerance symmetry at closest approach, computing `accelReset` at the end across delayed branches, saving `lastHit` on hard recheck, pinning `astar-refined` strictly in seed 120, qualifying the header comment for `accelReset`).
- Choices made:
  - Omnidirectional RCS + main drive model: `thrust = unit(a)`, while `maxTurn` strictly caps nose heading rate `n(t)`.
  - Comfort margin (`margin`) is soft and optional; real body radius plus ship `radius` is hard and never dropped.
  - Bounded search reports `"no route found within search limits"` instead of claiming mathematical enclosure from 14 rays.

## Task 1B: Connect Sandbox to World (`sandbox-world.js`, `sandbox-world.test.mjs`)

- Status: **in progress** (awaiting review and final commit).

## Task 2: Time and Surprises (`nav-time.js`, `nav-time.test.mjs`)

- Status: **in progress** (draft tests passing 6/6; awaiting registration and review).

## Task 3: Gates and Navigators (`nav-gates.js`, `nav-gates.test.mjs`)

- Status: **not started**.

## Task 4: Find What Breaks (`sandbox-stress.test.mjs`)

- Status: **not started**.

## Task 5: Speed of Code That Does Not Draw (`sim.js`, `collide.js`, `pack-page.mjs`)

- Status: **not started**.

## Task 6: Faster Tests

- Status: **not started**.

## Needed from Claude

- (Will be filled from Task 1B 25-system audit, Task 4 fault catalog, and Task 6 slow Claude-owned test files.)

## Not Built / Blocked

- Push status: pending first attempt after this commit. `origin/main` (`6961625c`) still carries `.check.lock` and no local kit package is present on this VM. Per instructions, the kit will not be installed and `--no-verify` will not be used.
