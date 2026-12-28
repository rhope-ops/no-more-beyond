# Antigravity Round Report (2026-12-27)

- Base commit: `2c5319aa` (`origin/claude/loving-turing-ahimfn`)
- Branch: `ag/westerlund-f`
- Updated: `2026-12-27 21:12 CST`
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

- Status: **done** (local commits `194e5f3b`, `716af6de`, `d964fb7e`, `3c99aa3c`, `969e93f1`, `71d429cc`, `700cc046`, `13c1479a`; registered in `CODEMAP.md`).
- What is built:
  - `previews/westerlund/sandbox-world.js`: pure bridge connecting the Union sandbox (`start-union`, `union-mission`, `pass`, `duel`) to the one world (`game-core`, `game-systems`). Modifies neither side's files; writes go strictly through `game.x()` tools.
  - `fromSandbox` / `toWorld` / `fromWorld`: keeps absent `ship`, `hull`, `name`, `mods`, `faction`, and `captain` distinct from `null` so partial patches preserve live world values (including non-`exu` factions, refitted mods, captain records, and un-refitted ship metadata), catches malformed `fromSandbox` inputs, validates raw cargo, performs atomic `try/catch` rollback, reuses wrecks via `shipMeta.worldShipId`, inherits omitted hold/wear/crew/tags and re-homes named crew on replacement, uses a sandbox-only static captain record so `toWorld(g, fromWorld(g))` stays a byte-for-byte no-op, omits unknown `tonnes` symmetrically, and extracts unfiltered `nearbyShips` plus `place`.
  - `toFightSetup` / `saveFight` / `loadFight` / `fromFightResult`: builds Pass or Duel setups from real world ships and crews with exact stock enforcement (no deleted `s.mods`, exact `mod.kind === 'slug'` check, `WeakMap` watermark cache for `countsFor`), full `openSnap` rollback across sheet construction, `wrapBattleRoll` / `wrapInitialBattleRoll` RNG draw tracking (matching two consecutive draws against `dice(seed)` so constructor `Pass.look()` draws are counted with zero draws lost), plain-JSON `saveFight`/`loadFight` for both `Pass` (including mid-turn `_flightArgs` rebuild via `fly()`) and `Duel`, `fightId` and open-fight `opts.place`/`opts.foes` guards, `battle.turns` validation, unified `bridge`/`fold` casualties, symmetric `wearScale: 1.0`, and `ships[id].supply = { missiles: 0, slugs: 0 }` so `join-supply.js:99` does not double-charge ammunition on `fight.end`.
  - `previews/westerlund/sandbox-world.test.mjs`: 7 tests covering round-trips across all ship/life combos, partial re-sync (credits-only on `spc`, omitted `mods`/`hull`/`name` after refit, un-refitted metadata preservation), malformed inputs, `toFightSetup` throw rollback, replacement inheritance, wreck transitions, exact 1-shot slug/fold stock, direct hold conservation, `Duel` determinism, mid-fight `saveFight`/`loadFight` in both `Pass` (including mid-turn) and `Duel` matching uninterrupted runs, 200 seeds through fight + 30 world days, and live 25-system probe.
- Commands run and results (on `13c1479a`):
  - `node --test previews/westerlund/sandbox-world.test.mjs`: **7/7 pass** (`duration_ms 112245.16`).
    - 200 seeds summary: `pass=160, duel=40, outcomes=crew,guns,hopeless,hull,vote, maxBalance=4.97e-15`.
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py previews/westerlund/sandbox-world.js previews/westerlund/sandbox-world.test.mjs`: `CONTENT CHECK PASS: 0 finding(s)`.
- Fresh external API review:
  - Rounds 1–7 found and drove fixes for ammo double-charging (`join-supply.js:99`), symmetric wear, wreck reuse, partial-patch defaults, `fromSandbox` error handling, `openSnap` sheet rollback, and mid-fight `saveFight`/`loadFight` persistence.
  - Round 8 (`13c1479a`): **`VERDICT: NO MAJOR FINDINGS`** (14 minor follow-up notes: captainless `debt`/design holder, `typeof === 'number'` before finite check, yard `tonnes` resolution, derived yard `mods` marker, `x.set()` for small crew/debt updates, `game.log.slice()` snapshot in `rollbackGame`, `_flightArgs` schema validation + `try/catch` in `loadFight`, stamping `fightId` on battle, checking `bridge`/`fold` castaway semantics against `westerlund-world.md`, cloning inputs in `toFightSetup().createFight`, rejecting unknown `mode`/non-finite `seed`, `clearShip` reuse/refusal, asserting exact scrapped starter key in `stripDeadSupplyShips`, and adding a `Duel` mid-turn save test).
- Verified 25-row `SYSTEMS` audit table (run live against `game-systems.js`):

| System | Status | Evidence / Conflict |
| --- | --- | --- |
| `map` | Conflicts | `nmb` capital `p3` (`South Shoal`) and `mma` capital `p6` (`Lantern`) are static `kind: 'capital', tags: ['kind:place','body:gas',...]`; conflicts with moving ring world and Reach colony+shipyard capital ship (2026-12-26 08:20/08:27). |
| `war` | Ready | `front: ['p6']`, `wars`, `sovereigns`; `mma` at war with all. |
| `pirates` | Ready | `posts`, `deals`, 21 `acts`; `den` -> `ok:false`. |
| `me` | Conflicts | `me.act('go',{to:'y1.b6:0,-11'})` -> `ok:true, days:1` (hex-by-hex jump conflicts with 2026-12-27 point 8 click-to-fly 3D smooth arcs + time dilation). `me.act('gate',{to:'nonexistent'})` -> `ok:false`. |
| `gates` | Conflicts | No `view()`, `w.sys.gates={}`, static 1-to-1 `link` (`p15`<->`p24`, `p16`<->`p25`), no navigator sight, no nevenite cost, no mass limit/recharge. |
| `trade` | Ready | `buy` `food` 100 kg -> `ok:true, credits:-9`. |
| `yard` | Needs change | `modules: [], fitted: [], here: false`; needs fitted `mods` for `hub`/`supply` ammo tracking. |
| `research` | Ready | `parts, craft, build, counter, xeno, demi`, live `uic` news; `open` -> `ok:false` (needs 30000 cr). |
| `leaders` | Conflicts | Reach (`mma`) has 5 `tissue` leaders (`mma-pilot-1..5`, `seat:'pilot'`) instead of divine leader `Mouth of Heaven`; `mma` doors stay `false` even at `+100` (conflicts with 08:15 docking); `gfd` at `+100`: `dock:true, trade:false, crew:false`; `cng` has 9 `mind`, `asi` has `The Intelligence:mind`, `nmb` has 7 `director`. |
| `run` | Ready | `mode:'sandbox'`, live `leads` step `shadow`. |
| `quests` | Needs change | Rumors (`gate-watch@7`) fit; does not grant navigator sight or relics yet. |
| `demis` | Ready | `search` -> `ok:true, days:6, ran:6`. |
| `crew` | Conflicts | Skill names differ from `start-union.js`, no `navigator` dept/gate-sight/apprentice, no GFD own-station recruit / MMA no-recruit enforcement; Reach ship (`mma-P-ship3`) has numeric `crew: 181` (conflicts with 2026-12-26 08:15 living ships, no human crew). |
| `supply` | Needs change | Stores tracked (`food: 3692.1`, `fuel: 23280`, `parts: 4160`), `ammo: {missiles:null, slugs:null}` when `s205` has `mods: []`; `game.setup(fighter)` triggers `supply`'s `fight` hook stocking booked `missiles`/`slugs`. Note: `join-supply.js:99` double-charges if `ships[id].supply` is omitted on `fight.end` (bridged in `sandbox-world.js`). |
| `hub` | Needs change | `view()` returned `null` (needs fitted `mods`); note 2026-12-24 decision refused crew pictures and hub interiors (pure data ok). |
| `damage` | Ready | Live Pass fight damage mapped onto `fighter(S).parts` indices. |
| `rescue` | Ready | `tow: {days:12, credits:6000, to:'p18'}`. |
| `salvage` | Ready | `to:'p18'`. |
| `kilo` | Ready | `structures, leads, ally, found, guard, notes, news`. |
| `life` | Ready | `region: y1.b6/ice`, `watch:'some'`, `near`. |
| `rivals` | Ready | `list:[], scene:null, log:[]`. |
| `holdings` | Ready | `band:null, list:[]`. |
| `story` | Ready | `begin` offers separate campaign starts e.g. `nmb.pilot`. |
| `moods` | Ready | `seen.nmb` moods matrix across factions. |
| `log` (`join-ships.js`) | Ready | `files.nmb`, `offers, ships, marks`. |

- Choices made:
  - Kept `fromFightResult()` setting `ships[id].supply = { missiles: 0, slugs: 0 }` so `join-supply.js` is not modified while preventing double-charging.
  - Kept `wearScale: 1.0` so hull damage maps symmetrically between consecutive fights.
  - Kept flat `BRIDGE.fuelPerTurnKg` (`120` kg/turn) because `Pass` and `Duel` expose no per-ship burn or delta-v telemetry.
  - Note: `fromWorld().nearbyShips` is unfiltered (caller applies sight/view rules).



## Task 2: Time and Surprises (`nav-time.js`, `nav-time.test.mjs`)

- Status: **done** (local commits `dcb0a13c`, `dcdff70b`, `40bc6b35`, `124b7949`, `a97470af`, `acc5843f`, `a85e5cb9`; registered in `CODEMAP.md`).
- What is built:
  - `previews/westerlund/nav-time.js`: pure smooth time-dilation controller (`DEFAULTS`, `stepTime`, `acknowledge`, state create/restore helpers). No drawing, no `Math.random`, no `Date`.
  - Runs fast during quiet cruise (`cruiseScale: 600`, cap `maxScale: 3600`) and slows smoothly in log-scale (`slowDownRate: 12`, `speedUpRate: 2.2`, `substepRealSec: 0.05`) when unusual contacts enter sensor range or approach (`timeToEnter`).
  - Handles anti-tunneling crossing splits, bounded prediction latches (`maxLatchAheadSimSec: 1200`, `maxLatchRealSec: 1.5`), absent-contact release hysteresis (`releaseHysteresisSec: 0.8`), per-contact hold budgets (`maxHoldRealSec: 8`), cooldown re-encounter (`retriggerCooldownSimSec: 1800`), escalation caps (`maxEscalations: 2`), `maxRealDtPerStep: 10`, null `opts` guards, and sub-EPS `realDt` state preservation.
  - `previews/westerlund/nav-time.test.mjs`: 10 tests covering quiet cruise, single anomaly expiry/recovery, acknowledgement and capped escalation, cooldown and continuous presence, two-event arbitration, anti-tunneling and latching, invalid config/restore and pruning, `cooldown=0` and `Infinity`/`NaN` `timeToEnter`, and 500 deterministic seeded flights.
- Commands run and results (on `a85e5cb9`):
  - `node --test previews/westerlund/nav-time.test.mjs` (run together with neighbor and `nav-gates` tests): **10/10 pass**.
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py`: `CONTENT CHECK PASS: 0 finding(s)`.
- Fresh external API review:
  - Rounds 1–7 found and drove fixes for cooldown re-encounter, active escalation, exact crossing splits, `cooldown=0` continuous loop, `Infinity`/`NaN` `timeToEnter`, latch bounding, flickering contact hysteresis charging, quiet-cruise hysteresis skip, sub-EPS `realDt`, and null `opts` guards.
  - Round 8 (`a85e5cb9`): **`VERDICT: NO MAJOR FINDINGS`** (8 minor follow-up notes: top-rank escalation past cap, `acknowledge('all')` covering release-window contacts, updating `primaryId` immediately on acknowledge, latch expiry with zero cooldown, masked-contact hold charging, naming clarity for `severity`, cross-engine `Math.log`/`Math.exp` rounding, and broader seeded `timeToEnter`/pause tests).
- Choices made:
  - Log-scale integration keeps slow-down and ramp-up perceptually smooth with no jumps.
  - Unknown `familiar` contacts do not slow time.

## Task 3: Gates and Navigators (`nav-gates.js`, `nav-gates.test.mjs`)

- Status: **done** (standalone; NOT wired into `game-gates.js` or `game-systems.js`; local commits `a898d0cd`, `e6db8c33`, `61ab47b3`; registered in `CODEMAP.md`).
- What is built:
  - `previews/westerlund/nav-gates.js`: pure gate and navigator rules implementing 2026-12-26 and 2026-12-27 decisions. No drawing, no `Math.random`, no `Date`.
  - Enforces origin presence, seen destination gate, nevenite fuel cost, mass limits and recharge (`50000` t, `12` h), single mothership gate crossing, Reach capital lock, apprentice ride-along gate learning and graduation, relic gate imprinting, glimpsed-gate attempts by near-max navigators with disaster rolls (`misjump_lost`, `folder_burnout`, `hull_breach`, `xeno_encounter`), faction secret-gate policies (open/judged/closed/apart, ASI blindness, player shard override), autonomous fleet folding waves, and folder tether discovery/origin/lock checks.
  - `previews/westerlund/nav-gates.test.mjs`: 6 tests covering gate checks, multi-gate apprentices and relics, elite glimpsed-gate seed sweep and disaster effects (no hull healing), secret-gate sync and ASI blindness/shard rules, mothership/fleet/tether rules, and undecided settings/log caps.
- Commands run and results (on `61ab47b3`):
  - `node --test previews/westerlund/nav-gates.test.mjs` (run together with neighbor and `nav-time` tests): **6/6 pass**.
- Fresh external API review:
  - Round 1 (`a898d0cd`): 7 MAJOR findings fixed in `e6db8c33`.
  - Round 2 (`e6db8c33`): **`VERDICT: NO MAJOR FINDINGS`**.
  - Round 3 (`61ab47b3`, restored glimpsed sweep, ASI denial, `trustPenalty`, and refueled log-cap tests): **`VERDICT: NO MAJOR FINDINGS`** (12 minor notes left as standalone follow-ups: secret-gate re-eligibility on crew/faction change, `mothership_crossed` ordering before `lockedOutgrown`, clue eligibility sync, `factionsHaveIt` actor scoping, ride-along counter for auto-graduation, `graduateApprentice` guard, `pendingEvents` cap/drain, `hull_breach` low-hull penalty, `foldFleet` summary reason, `useRelic` `used` check when reusable, single-clone fleet fold, restoring fleet wave `gateId` assertions).
- Undecided, open, and proposed settings kept configurable in `DEFAULT_SETTINGS`:
  - `captainIsNavigator`: `'none'` (`'none' | 'some' | 'all'`, undecided 2026-12-27 09:04) and `captainNavigatorFactions: []`.
  - `hexSizeKm`: `1000000` (undecided 2026-12-27 10:28).
  - `allowLegacyEdgeArrival`: `false` (metadata only; open 2026-12-26 19:37).
  - `glimpseBaseSuccess`: `0.35`, `glimpseMaxLevelBonus`: `0.25`, `glimpseDisasters` (open 2026-12-27 08:47).
  - `apprenticeGatesToGraduate`: `null` (manual graduation default; open tuning).
  - `relicSingleUse`: `true` (open tuning).
  - `regularShipsHaveFolders`: `true`, `firstShipFolderByBackground`, `startingKnownGatesMode`: `'home-only'`, `fleetRequiresAllNavigators`: `false` (open 2026-12-27 09:04–09:25).
  - `mixedCrewDiscoveryMode`: `'clues'`, `mixedCrewCluesNeeded`: `3` (open 2026-12-27 08:52).
  - `tether`: `discoveredByPlayer: false`, `factionsHaveIt: false`, `extraNevenitePerPulledTonneKg: 0.004`, `extraHeatPerPulledShip: 25`, `failureRiskPerPulledShip: 0.08`, `canDragEnemy: true`, `canRescueDryShip: true`, `requiresXenoRecord: true` (proposals 2026-12-27 09:28).

## Task 4: Find What Breaks (`sandbox-stress.test.mjs`, `wreck-work.js`, `hex-scene.js`)

- Status: **done** (local commits `7b26ffcc`, `1dc02430`; `sandbox-stress.test.mjs` registered in `CODEMAP.md`).
- What is built and fixed:
  - `previews/westerlund/sandbox-stress.test.mjs`: plays the Union sandbox from new game to first reward across 360 seeds covering all 3 lives, all 8 ships, all 12 goods, all 8 bads, all 6 traits, and careless choices. Uses recursive live-object `checkFinite` (catches numeric `NaN`, `Infinity`, and unexpected `undefined`), per-seed `try/catch` action traces, reachability counters, loop/dead-end fault recording, no-op checks, save/load snapshot equality, and targeted regression/fault probes.
  - `previews/westerlund/wreck-work.js`:
    - Line 55 (`scrap()`): requires `m.at === 'main'` and exact `got <= this.free() + 1e-6`.
    - Line 65 (`fewer(n)`): falls back to assigned human crew if no idle crew remain, clears `m.job = null; m.comes = m.went = false;` before splicing, and clears `calls = false` when no crew remain outside.
  - `previews/westerlund/hex-scene.js`:
    - Line 86 (`hide`): when combat interrupts hiding, returns early without disabling the drive or claiming undetected, with neutral text `'They catch you before you can settle in behind the rock.'`.
- Commands run and results (on `1dc02430`):
  - `node --test previews/westerlund/sandbox-stress.test.mjs`: **1/1 pass** (`duration_ms 203460.40`).
    - Summary: `seeds=360 lives=3 ships=8 goods=12 bads=8 persons=6 reach={"hex":360,"boarded":270,"guestCame":270,"leftCrew":67,"paid":360} faults=0 reportedFaults=5`.
  - `node --test previews/westerlund/wreck-work.test.mjs previews/westerlund/hex-scene.test.mjs previews/westerlund/union-robot.test.mjs previews/westerlund/nav-time.test.mjs previews/westerlund/nav-gates.test.mjs`: **49/49 pass** (`33/33` neighbor tests, `10/10` `nav-time`, `6/6` `nav-gates`; `duration_ms 18330.19`).
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py previews/westerlund/sandbox-stress.test.mjs previews/westerlund/wreck-work.js previews/westerlund/hex-scene.js`: `CONTENT CHECK PASS: 0 finding(s)`.
- Fresh external API review:
  - Round 1 (`7b26ffcc`): 3 MAJOR, 7 MINOR (all 3 MAJORs and key minors fixed in `1dc02430`: neutral fault labels with no AI model names, recursive finite check replacing regex-only stringify, reachability and loop fault tracking, worker cleanup, neutral `hide` text).
  - Round 2 (`1dc02430`): **`VERDICT: NO MAJOR FINDINGS`** (10 minor follow-up notes: tighten `sTight` free room between `kg/2` and `yield`, check `go()` arrival explicitly, report unfinished `runDuel()` at turn 40, exercise `hex:*` movement and wreck visits under careless play, tighten hex `act()` exemptions, restrict `makeCaptain()` fallback fault codes, split targeted probes into separate tests, attach full steps/fix metadata in console array, prefer aboard assigned crew in `Site.fewer()`).

## Task 5: Speed of Code That Does Not Draw (`sim.js`, `collide.js`, `sim-bench.mjs`, `pack-page.mjs`)

- Status: **done** (local commits `1412b533`, `a1bff0dc`; `sim-bench.mjs` registered in `CODEMAP.md`).
- What is built and optimized:
  - `previews/westerlund/sim-bench.mjs`: 50-fight benchmark across 4 scenarios (solo, rock collision, ship-vs-ship, rotating habitat), per-step timing across all `15,000` steps, full unrounded SHA-256 state digest (`log`, `fx`, `hits`, `bangs`, `pods`, `podsLost`, every body `p/q/v/o/com/m/R/vent/gas/chunks`, chunk `cells/bit/live/pre/m/on`, unit `own/dmg/fuel/cuts/ang`, joint `ok/stress/torn/told`), `--mem` 10-minute probe requiring `--expose-gc`, and `--dir` support to compare directly against pre-change `2c5319aa`.
  - `previews/westerlund/sim.js`: inline `Math.hypot` and hoisted typed arrays in `hit()`; `this.changed.size` guard, indexed body loop, and 1-chunk fast path in `split()`; reusable key+value scratch arrays in `burn()`; indexed body loop and in-place venting in `step()` with copied `v: [...c.body.v]` in `shatter()` debris `fx`; allocation-free `bits()` scan preserving external `.bit = true` writers.
  - `previews/westerlund/collide.js`: persistent `Rig.inOrder` broadphase list, hoisted broadphase fields, `d2` fast-reject/skip in `meet()`, cached `rotReady` matrix and hoisted `J` scalars in `spin()`, unrolled `pose()` multiply, hoisted grid arrays + `scanCells:` early break + `n > 1` guard in `skin()`, `hasPods` early exit in `steer()`, and unrolled `Pairs.find()` writes.
- Command:
  - `node --expose-gc previews/westerlund/sim-bench.mjs --dir=/tmp/sim-orig --save=<scratch>/sim-before-full.json` (with `2c5319aa` `sim.js`/`collide.js`)
  - `node --expose-gc previews/westerlund/sim-bench.mjs --compare=<scratch>/sim-before-full.json --mem --save=<scratch>/sim-after-full.json` (3 solo runs)
- Results (solo, zero competing jobs, `EQUIVALENCE PASS: 50/50 exact unrounded full-state digests and event logs match` on all 3 runs):

| Run | 50 fights median (ms) | p99 (ms) | worst (ms) | total (ms) | 15,000 steps median (ms) | p99 (ms) | worst (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before (`2c5319aa`) | 42.507 | 77.673 | 101.187 | 2319.701 | 0.067 | 1.117 | 5.844 |
| After solo 1 | 38.026 | 79.635 | 84.710 | 2127.518 | 0.057 | 1.096 | 5.053 |
| After solo 2 | 39.823 | 77.766 | 89.031 | 2167.449 | 0.057 | 1.092 | 4.692 |
| After solo 3 | 36.412 | 80.116 | 91.412 | 2116.233 | 0.055 | 1.070 | 7.546 |

- 10-minute memory probe (`18,000` steps at `1/30 s`, `--expose-gc`, Solo Run 1):
  - `quiet-10min`: heap `7.86 -> 7.86 MB`, rss `129.61 -> 128.46 MB`, `fx 342 -> 342`, `bodies 109 -> 109`, `pairsUsed 576 -> 576`, `log 14 -> 14`.
  - `periodic-hits-10min` (undrained): heap `7.81 -> 7.95 MB`, rss `140.94 -> 127.70 MB`, `fx 344 -> 362` (`+18`; renderer/caller must drain `s.fx`).
  - `periodic-hits-drained-10min` (`s.fx.length = 0`): heap `7.85 -> 7.90 MB`, rss `128.08 -> 128.48 MB`, `fx 0 -> 0`.
  - Conclusion: no unbounded leak in bodies, chunks, rigs, pairs, or log; `s.fx` grows slowly on new hits only if the caller never drains it.
- Unit tests and checks (on `a1bff0dc`):
  - `node --test previews/westerlund/sim.test.mjs previews/westerlund/collide.test.mjs previews/westerlund/blast.test.mjs`: **40/40 pass** (`duration_ms 18586.53`).
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py previews/westerlund/sim.js previews/westerlund/collide.js previews/westerlund/sim-bench.mjs CODEMAP.md`: `CONTENT CHECK PASS: 0 finding(s)`.
- `pack-page.mjs` sizes (built outside repo with `rollup@5.2.1`; warning: no audio folder):
  - `app` (`--no-bench`): `40` code files, `11,189,584` bytes; start: `3` files, `1,589,843` bytes.
  - `game` (`--page=game`): `44` code files, `17,078,630` bytes; start: `4` files, `3,117,460` bytes.
- Headless Chromium cold-start (`5` runs each, CPU-only headless Chromium, `0` page errors — **no FPS claimed because this VM has no real GPU**):
  - `app` (`index.html`): `DOMContentLoaded` med `323.89 ms` (p99/worst `360.97 ms`); `load` med `326.06 ms` (p99/worst `361.62 ms`); `ready` med `3154.72 ms` (p99/worst `3413.16 ms`).
  - `game` (`game.html`): `DOMContentLoaded` med `257.72 ms` (p99/worst `315.04 ms`); `load` med `299.14 ms` (p99/worst `367.24 ms`); `ready` med `325.10 ms` (p99/worst `405.41 ms`).
- Note: temporary `/tmp/pack`, `/tmp/pack-app`, `/tmp/pack-game`, and `/tmp/sim-orig` directories were deleted after measuring.
- Fresh external API review:
  - Round 1 (`1412b533`): 1 MAJOR (incomplete rounded digest) plus minor notes on `fx.v` aliasing, external `.bit` writers, and `burn()` snapshot objects — all fixed in `a1bff0dc`.
  - Round 2 (`a1bff0dc`): **`VERDICT: NO MAJOR FINDINGS`** (8 minor follow-up notes: digest `s2`/rock/World counters, add explicit `solo: true` World and hab-in-World cases, include opening hit inside step timing, encode `NaN`/`Infinity`/`-0` in JSON replacer, `meet()` fallback sort for large bursts, rename `whole20` and remove dead `TMP`, note debris `fx.v` snapshot change).

## Task 6: Faster Tests

- Status: **done** (local commits `d30bba8e`, `35b7440a`; `ag-g8.test.mjs`, `join-supply.test.mjs`, `join-pirates.test.mjs`, `game-core.js`, `game-hex.js`, `game-war.js`, `join-leaders.js`, `join-pirates.js`, `join-quests.js`, `leaders.js`).
- Source optimizations (exact-equivalence, verified `world-before.json: 10/10` exact SHA-256 of `g.save()`):
  - `game-core.js`: `rel()` thresholds and `this.listeners` `Map<kind, system[]>` dispatch in constructor and `drain()`.
  - `game-hex.js`: `parse()` `indexOf` parser (with `TypeError` guard on missing delimiters), `placesAt()` and `byField()` `.push()` instead of O(n^2) spread copies, deduplicated `plan()`, inlined `base()`, single-pass `pals()`.
  - `game-war.js`: `ROAD_CACHE` `WeakMap`, `of()`, `block()`, `near()`, `path()`, O(k) `search()`, and `dig()` route reuse.
  - `join-leaders.js`: `copy()` fast path skipping `Map`/`Set` checks on plain objects.
  - `join-pirates.js`: `port()` precomputed maps, `bySys` buckets, lazy-hex fallback in `roads(i)`, null `hexAt` guard in setup/`sys()`, `Math.hypot` in `far()`, and frozen cached `home()` arrays.
  - `join-quests.js`: `dress(w, list, onlySys)` skips allocations outside `onlySys`.
  - `leaders.js`: `say()` avoids `Object.fromEntries` for non-seat rules; single-pass `policy()`.
- Test parallelizations (exact same seeds, assertions, and console output; hardened `messageerror`, exit-without-message, and `terminate()` cleanup):
  - `ag-g8.test.mjs`: `fair()` runs the 100 seeds x 3 full 3v3 `Melee` fights across 4 `worker_threads` with JSON `FAIR_WEAPONS` dispatch.
  - `join-supply.test.mjs`: `careful()` runs seeds `1..20` x `730` days across 4 `worker_threads`, sorted by `seed`.
- Command: `node previews/westerlund/run-tests.mjs <file> --jobs=1` (solo, idle CPU, 1 file at a time):

| Test file | Before (s) | After (s) | Change | Subtests (`ok`) |
| --- | ---: | ---: | ---: | ---: |
| `join-economy.test.mjs` | 294 | 225 | -69 s (-23.5%) | 39 -> 39 |
| `game-long.test.mjs` | 263 | 220 | -43 s (-16.3%) | 1 -> 1 |
| `join-crew.test.mjs` | 255 | 207 | -48 s (-18.8%) | 24 -> 24 |
| `bow-group.test.mjs` | 226 | 223 | -3 s (-1.3%) | 1 -> 1 |
| `join-leaders.test.mjs` | 214 | 166 | -48 s (-22.4%) | 40 -> 40 |
| `join-pirates.test.mjs` | 205 | 172 | -33 s (-16.1%) | 30 -> 30 (31 after R2 test) |
| `ag-g8.test.mjs` | 189 | 68 | -121 s (-64.0%) | 8 -> 8 |
| `leaders-rise.test.mjs` | 170 | 143 | -27 s (-15.9%) | 38 -> 38 |
| `join-supply.test.mjs` | 162 | 64 | -98 s (-60.5%) | 26 -> 26 |
| `fight-groups.test.mjs` | 119 | 107 | -12 s (-10.1%) | 30 -> 30 |
| **Total (10 slowest)** | **2,097** | **1,595** | **-502 s (-23.9%)** | **237 -> 237** |

- Full 12-part suite (`node previews/westerlund/run-tests.mjs --part=k/12 --jobs=4`, `k=1..12`):
  - `223` test files total: `220` green on first pass (`2,443` `ok` subtests, `12` files with skipped tests).
  - `2` CPU-contention timing checks re-verified green solo: `join-holdings.test.mjs` (`32 s`, `23 ok`, earlier contended by an orphaned `game-long.test.mjs` process) and `nav-path.test.mjs` (`3 s`, `18 ok`, contended by `ag-g8.test.mjs` workers).
  - `1` pre-existing failure on Claude-owned `content.js`: `tags.test.mjs` Test 1 (`content.js was written from the present models`).
  - Effective result: **`222/223` green** (zero Task 6 regressions).
- Fresh external API review:
  - Round 1 (`d30bba8e`): 1 MAJOR (`join-pirates.js` `port().roads(i)` lazy-hex fallback outside start-of-day `ids`) plus minor notes on `Math.hypot`, null `hexAt`, frozen `home()`, `parse()` error, and worker lifecycle cleanup — all fixed in `35b7440a` (re-verified: `ag-g8.test.mjs` `8 ok`, `join-supply.test.mjs` `26 ok`, `join-pirates.test.mjs` `31 ok`, `world-before: 10/10`, `parse` `TypeError: true`).
  - Round 2 (`35b7440a`): **`VERDICT: NO MAJOR FINDINGS`**.

## Task 7A: Firing Solution, Track Lock & Deterministic Cradle/Evasive (`firing-solution.js`, `firing-solution.test.mjs`)

- Status: **done** (local commit `fb448991`; registered in `CODEMAP.md`).
- What is built (per approved Option 1 REC — no "Yomi" jargon, no RNG fatality, no seat cushions):
  - `previews/westerlund/firing-solution.js`: pure physics-based Track Lock engine mapped to `gate.js` `read` (`0..3`), `projectTarget()` (physical reachability check at `scale=1.0` without floor), `openFiringSolution()` / `evaluateSolution()` (hit probability + subsystem/weak-spot precision only, no magic plate penetration), deterministic Cradle / Emergency Evasive (`cradleLinted` state, `bioStress`/G-load accumulation, uncrewed `drone`/`digital` shear exemption, passive `driveHeat` cooling `0.05/s` + overheat gate `>= 1.8`), `dt=0` filter guard, `loadState()` contradiction checks, and null-prototype maps.
  - `previews/westerlund/firing-solution.test.mjs`: 5 tests covering 60/10/1 Hz tolerances (`sustainedTurn`, `velTurn`, `fixedNoseTurn`, `accelRamp`), `gate.js` `read` parity, reachability, `bioStress`/G-load incap guards, `driveHeat` cooling, and save/load determinism.
- Commands run and results (on `fb448991`):
  - `node --test previews/westerlund/firing-solution.test.mjs`: **5/5 pass** (`duration_ms 377.0`).
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py`: `CONTENT CHECK PASS: 0 finding(s)`.
- Fresh external API review:
  - Rounds 1–10 caught and drove fixes for continuous `aFiltered`, `dt=0` bypass, G-load incap enforcement, physical reachability, uncrewed shear, passive heat cooling, and tolerance tightening.
  - Round 11 (`fb448991`): **`VERDICT: NO MAJOR FINDINGS`**.

## Task 7B: Macro LOD 300-Ship Fleet Combat Engine (`scale-battle.js`, `scale-battle.test.mjs`)

- Status: **done** (local commit `e5b9b467`; registered in `CODEMAP.md`).
- What is built (per approved Option 1 REC):
  - `previews/westerlund/scale-battle.js`: pure deterministic Structure-of-Arrays (SoA) typed-array macro fleet combat engine supporting 300+ ships (150v150), 6-arc directional shields, swept projectiles/beams/flak with zero-allocation static spatial-grid visitors (`_q`), proportional-navigation homing missiles, chaff spoofing with dynamic cell radius, vacuum-conserved tumbling debris (`debrisDrag: 0`), exact linear momentum conservation across spall, free drift, flak intercepts (`MISSILE_MASS = 2.5`, `FLAK_MASS = 0.25`), projectile->debris merges, and missile->debris merges, smooth `staleThreatTrack` decay (no flicker), subordinate division delegation with skill/bridge latency, flagship direct helm/lock/single-use Firing Solution click, and two-tier LOD hero handoff (`selectHeroTier`, `promoteToDetailSim`, `syncFromDetailSim`, `releaseFromDetailSim`, `drainHeroHits`).
  - Hero-tier ownership: macro skips kinematics, shields, cooling, and weapon heat additions for promoted hero ships while keeping macro weapons, PD, chaff, and `clickFlagshipSolution` bonus firing active; queued `heroPendingEvade` and debris impulses transfer cleanly through promotion/release/sync (`tonnes`, `ammo`, `missiles`, `chaff`, `evadeConsumed`).
  - Strict `saveScaleBattle` / `loadScaleBattle`: validates all float arrays for finiteness, all index/enum arrays, `pendingOrder.oid`, `activeWindow` schema, `lastSolutionEval`, `heroIncomingHits`, all `DEFAULTS`/`FS_DEFAULTS` keys, `shipIds` strings, query-radius upper bounds (`pRadius <= 500`, `mBlastR <= 1000`, `flakRadius <= 500`, `missileBlastR <= 1000`, `maxShipRadius <= 5000`, `maxDebrisRadius <= 2000`), Float32-consistent `maxShipRadius`/`maxDebrisRadius` updates, and deep-copied loaded objects.
  - `previews/westerlund/scale-battle.test.mjs`: 8 tests covering 300-ship dynamic battle, hero handoff/demotion/death/overflow merge/promoted flagship fire, flagship commands/latency/broken bridge, deterministic Cradle/Evasive and drone/digital exemption, cell-border/long-beam/debris-blocking/hold-braking/dead-drive/momentum conservation (spall, drift, flak, projectile->debris, missile->debris), save/load determinism and corrupt payloads (including Float32 radius rounding), and CPU benchmark + `--expose-gc` heap stability.
- Commands run and results (on `e5b9b467`, idle CPU, **no FPS claimed because this VM has no real GPU**):
  - `node --expose-gc --test previews/westerlund/scale-battle.test.mjs`: **8/8 pass** (`duration_ms 2900.32`).
    - `FIXED 300-alive x 120 steps`: `med=0.851ms`, `p99=2.220ms`, `worst=2.369ms`.
    - `300 ships x 1800 steps`: `med=0.545ms`, `p99=1.272ms`, `worst=2.462ms`, `heapDelta=0.10MB` (`shotsFired=5182`, `beamsFired=1357`, `flakFired=7458`, `missilesFired=1735`, `chaffDeployed=940`, `shieldHits=3750`, `hullHits=2275`, `projDebrisHits=953`, `missileIntercepts=1262`, `flakIntercepts=1164`, `missileSpoofs=1027`, `debrisShipHits=626`, `debrisSpawned=4360`, `kills=281`, `evasiveCount=8`).
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - `python3 scripts/check_content.py previews/westerlund/scale-battle.js previews/westerlund/scale-battle.test.mjs`: `CONTENT CHECK PASS: 0 finding(s)`.
- Fresh external API review:
  - Rounds 1–7 fixed 12+ MAJOR findings covering chunked sweeps, earliest-hit ordering, basis orthonormalization, full save validation, hero demotion/purge/overflow, vacuum drift & inelastic merge mass/momentum, zero-alloc visitors, hero weapons/heat ownership, bounded query radii, and Float32 radius rounding.
  - Round 8 (`e5b9b467`): **`VERDICT: NO MAJOR FINDINGS`**.

## Destruction & Effects Fidelity Upgrade Plan

Grounded directly in `previews/westerlund/sim.js`, `previews/westerlund/collide.js`, and `previews/westerlund/blast.js`:

1. **Two-tier LOD handoff (`scale-battle.js` <-> `sim.js`/`collide.js`/`blast.js`):** promote up to `maxHeroShips` (default `16`) priority ships near the camera/flagship/locked target via `selectHeroTier()` and `promoteToDetailSim()`, keeping 300+ ships simulated at macro cost while hero wrecks run full Voronoi fracture and `Front` blast occlusion. Sync back `hull`, `shields`, `tonnes`, `heat`, `ammo`, `missiles`, `chaff`, `a`, `u`, `structuralStrain`, and `evadeConsumed` via `syncFromDetailSim()` / `releaseFromDetailSim()`.
2. **Adaptive blast cube-map resolution in `blast.js`:** `N = 16` (`BINS = 6 * 16 * 16 = 1,536` bins) and `FRONT.cells = 6,000` work cleanly for small blasts (`FRONT.small = 20`), but large hero capital blasts (`r > FRONT.small * 3`) suffer angular stair-stepping on hull shadows. Add an adaptive `N = 24` (`3,456` bins) scratch tier for hero blasts while retaining the `FRONT.cells` cap and deterministic `load(d, r, e)` attenuation.
3. **Decoupled secondary micro-shard pool:** keep cosmetic/light-mass shards in a fixed SoA ring pool outside `collide.js`'s `World` (`LIMIT.work = 5,000`, `LIMIT.search = 1,200`, `LIMIT.bricks = 6,000`, `LIMIT.contacts = 1,500`, `LIMIT.blows = 60`) so large breakups add visual density without spending rigid-body solver budget or starving hero ship-vs-ship contacts.
4. **Pre-snap joint stress telemetry:** both `blast.js:36` and `sim.js:163` already test `j.stress > j.hold * .3` (`j.stress / j.hold` inside `hit()` and `wrench()`). Emit deterministic pre-snap stress events (position, joint axis, `stress / hold` fraction, material) into `sim.fx` before release so Claude's renderer can drive groan sparks, seam glows, and hairline hull cracks before a section tears free.
5. **Breached-compartment venting gas plumes & thermal glow:** extend `sim.js` venting records and `scale-battle.js` debris `dHeat` cooling into renderer-readable plume events (origin, vent direction, remaining pressure, heat `0..1`) for persistent gas trails, white-hot spall, and cooling embers.
6. **Directional 6-arc shield-ripple events:** expose a small fixed ring buffer of `{ targetIdx, arc, normal, energy, t }` events from `scale-battle.js` `applyDamage()` (`hitArcIndex`, arcs `0..5`) so Claude's renderer can draw localized impact ripples, grazing flashes, and failing-face arcs without scanning shield diffs per frame.

## Needed from Claude

### Out-of-scope sandbox faults found in Task 4 (files owned by Claude)

1. **`previews/westerlund/union-mission.js:72` — negative `credits`, `dead`, and `left` accepted in `done()`**
   - Seed: `9999`. Steps: start a Mission with `s.at = 'hex'`, then call `m.done({ dead: -5, left: -3, credits: -500 })`.
   - Observed: money drops (`-575` credits) and crew rises (`12 -> 20`). Proposed fix: clamp `credits`, `dead`, and `left` to `>= 0`.
2. **`previews/westerlund/union-mission.js:42,54` — unlimited `surveyor` chart pay**
   - Seed: `501`. Steps: pick `surveyor` (`mods.chart: true`), then bounce between two adjacent hexes with `act('scan')`.
   - Observed: `s.scans` increments on already-visited hexes (`scans=6 -> 15000` credits). Proposed fix: track unique charted hex IDs in a set.
3. **`previews/westerlund/union-mission.js:56` — wrong `pressed` crew payday message at crew floor**
   - Seed: `502`. Steps: pick `pressed`, finish with `dead: 8, saved: 0` (hitting crew floor `4`), then finish `pay`.
   - Observed: prints `"You brought everybody home."`. Proposed fix: check `!s.hex.dead && !s.hex.left` (and `r.home === 3`).
4. **`previews/westerlund/union-mission.js:61` — `veteran` reward wastes skill point at max 5**
   - Seed: `503`. Steps: set `gunnery` (or `engineering`) to `5`, earn `>= 4` stars, pick `veteran`.
   - Observed: skill stays `5` while printing `"<Skill> goes up to 5."`. Proposed fix: raise next skill below `5`, or report max `5`.
5. **`previews/westerlund/visit.js:11` — `act('jump')` succeeds at `min === 0`**
   - Steps: `new Visit({ min: 0 }).act('jump')`. Observed: returns `{ min: 0, text: "The folder’s charging..." }`. Proposed fix: refuse when `this.min < FOLDS`.

### Pre-existing test failure in Claude-owned data

- **`previews/westerlund/tags.test.mjs` Test 1:** `content.js was written from the present models` (regenerate `content.js` from present models).

### World-system conflicts found in Task 1B

- **Conflicts with newer decisions (2026-12-26 / 2026-12-27):**
  - `map`: `nmb` capital `p3` and `mma` capital `p6` are static planet places instead of the moving ring world and Reach colony+shipyard capital ship.
  - `me`: `me.act('go', ...)` performs hex-by-hex jumps instead of click-to-fly 3D smooth arcs with time dilation.
  - `gates`: static 1-to-1 `link` with no `view()`, no navigator sight, no nevenite cost, and no mass limit/recharge (standalone rules built in `nav-gates.js`).
  - `leaders`: Reach (`mma`) uses 5 `tissue` leaders instead of `Mouth of Heaven`, and `mma` docking stays `false` at `+100`.
  - `crew`: skill names differ from `start-union.js`, no `navigator` dept/apprentice/gate-sight, no GFD own-station / MMA no-recruit enforcement, and Reach ships carry numeric `crew: 181` instead of living ships with no human crew.
- **Needs change before sandbox integration:**
  - `yard`, `hub`, `supply`: need fitted `mods` for full ammo/hub views; `join-supply.js:99` double-charges missiles/slugs on `fight.end` if `ships[id].supply` is omitted (`sandbox-world.js` passes `{ missiles: 0, slugs: 0 }`).
  - `quests`: rumors (`gate-watch@7`) do not grant navigator sight or relics yet.

### Wiring hooks for new pure modules (all standalone, not yet wired into `flight.js` / `pass*` / `duel*` / `game-gates.js` / renderers)

1. **`nav-path.js`:** call `planPath()` / `replan()` on click-to-fly destinations; read `at(t)` (`p`, `v`, `n`, `up`, `a`, `thrust`, `throttle`, `w`) to draw ship arcs, engine plumes, and trails.
2. **`nav-time.js`:** step `stepTime()` each frame during cruise, feed sensor-range anomalies and `timeToEnter`, and call `acknowledge()` on player stop/scan/dismiss.
3. **`nav-gates.js`:** replace static 1-to-1 `game-gates.js` links once `captainIsNavigator` and `hexSizeKm` settings are decided; wire apprentice ride-alongs, relics, secret-gate policies, and autonomous fleet folding waves.
4. **`sandbox-world.js`:** call `fromSandbox` / `toWorld` / `fromWorld` and `toFightSetup` / `saveFight` / `loadFight` / `fromFightResult` to connect the Union sandbox and `Pass`/`Duel` fights to `game-systems.js`.
5. **`firing-solution.js`:** integrate `trackLock` (`read` `0..3`), `SOLUTION_LABELS` (`"Firing Solution"` / `"SOLUTION FOUND"`), `projectTarget()` lead arc, `openFiringSolution()` / `evaluateSolution()` click window, `canVtolSnap()` / `triggerVtolSnap()` lateral vector snaps, and deterministic `cradleLinted` / emergency evasive HUD arcs into `gate.js` / `pass*` / `duel*` / `fx-*` (replace `"Read"` UI copy with `"Firing Solution"` and display `"SOLUTION FOUND"` on lock).
6. **`scale-battle.js`:** drive instanced ship, projectile, missile, chaff, and tumbling-debris meshes from live `exportRenderSnapshot()` typed arrays (including `radius`, `hasVtol`, `vtolGimbal`, `vtolDirX/Y/Z` for pivoting VTOL thruster pods and `clsId === 6` Sovereign scaling); expose `HERO_TIERS` (`laptop: 12`, `balanced: 16`, `desktop: 36`, `ultra: 48`) as a user hardware-tier setting; drain `drainShieldEvents()` (6-arc ripples) and `drainSpillEvents()` (macro crew-spill events into `SpillDraw` / `adrift.js`) each frame; bind flagship HUD/order panels to `exportFlagshipHud()` (`label`, `solutionFound`, `statusText`, `hasVtol`, `vtolCooldown`), `issueFlagshipOrder()` (including `{ type: 'vtol', dir }`), `openFlagshipSolution()`, and `clickFlagshipSolution()`; connect `selectHeroTier()` / `promoteToDetailSim()` (now carrying `hasVtol`, `vtolCooldown`, `pendingVtol`) / `syncFromDetailSim()` (`vtolConsumed`, `vtolCooldown`) / `releaseFromDetailSim()` / `drainHeroHits()` to `sim.js`/`collide.js`/`blast.js`.
7. **`sim.js` & `blast.js` fidelity hooks:** drain `sim.drainTelemetry()` for pre-snap `joint-strain` seam glow/sparks and `vent-plume` gas breaches; poll `sim.activePlumes()` for live moving breach origins and decaying pressure; `blast.js` automatically enables the `N = 24` cube-map shadow tier whenever `r > FRONT.hero` (`60`).
8. **`bg-theater.js`:** render distant horizon dots, faction streaks (`rail`/`lance`/`missile`/`beam`/`flak`/`fold`), flashes (including capital `reactorBloom`), and drifting hulks from `exportTheaterSnapshot()`; pass `extractMacroSignal(scaleBattleSim)` each step for live tide and flagship-death shock coupling; feed `drainReinforcements()` onto the `innerRadius` spawn ring and call `absorbRetreat()` (supports `cls 0..6` including `sovereign`) when a ship flees the macro battle. For pocket-to-pocket transitions: show advance targets from `listAdvanceTargets()`, run smooth drifting-sector transit via `beginSectorTransit()` / `stepSectorTransit()` (bridging `nav-path.js` and `nav-time.js`), demote cleared pockets with `demotePocketToTheater()` (preserves `hasVtol` and `sovereign`), and promote the chosen target sector into the next `scale-battle.js` pocket with `promoteSectorToMacro()` (which drains the Tier-3 sector, sizes carrying spacing from hull radii, and calls `recenterTheater()` to keep the active pocket at `[0, 0, 0]`).
9. **Visual/Art approvals pending Maintainer decision (Claude owns repo renderers & hull files):** after the Maintainer picks Firing Solution Proposal A, B, or C and signs off on proposed missing 3D hull blueprints (`14` hulls across `9` factions; `XFT` complete) and `7` VTOL small/medium retrofits, port the approved 3D hull meshes and HUD overlays into `fleet-*.js`, `new-*.js`, `gate.js`, and `fx-*`.

## Task 8: Pure-Code Fidelity Upgrades (`blast.js`, `sim.js`, `scale-battle.js`)

- Status: **done** (branch `ag/westerlund-f`, commit `517a5fa5`; verified, externally reviewed `VERDICT: NO MAJOR FINDINGS`).
- What is built:
  - `previews/westerlund/blast.js` (+ `blast.test.mjs`): added `FRONT.hero = 60`, zero-GC static `N = 24` scratch buffers (`BINS24 = 3,456` vs `BINS16 = 1,536`), parameterized `bin(x, y, z, n)` and `lump(b, n)` with exact `N = 16` parity when `r <= 60`, `Front.res`/`this.near` tier tracking, and safe `lit()` returning `1` before the first burst.
  - `previews/westerlund/sim.js` (+ `sim.test.mjs`): added bounded `telemetry` buffer (`maxTelemetry = 256`), `emitTelemetry()`, `drainTelemetry()`, `activePlumes()`, and `body.ventMax` / `body.cutLocal`. Emits pre-snap `joint-strain` in `hit()` and `wrench()` when a joint survives with `q > 0.3`, and `vent-plume` in `split()` and tank-vent `modules()`. Leaves `s.fx` and the RNG stream untouched.
  - `previews/westerlund/scale-battle.js` (+ `scale-battle.test.mjs`): added bounded `shieldEvents` and `spillEvents` rings (`DEFAULTS.maxShieldEvents = 128`, `DEFAULTS.maxSpillEvents = 128`), zero-RNG `eventHash()`, `drainShieldEvents()`, `drainSpillEvents()`, `stats.crewSpilled`, 6-arc shield-ripple events in `applyDamage()`, macro crew-spill events in `applyDamage()` (non-fatal breach) and `killShip()` (fatal kill; 1-pilot fighters hold until kill; `drone`/`digital`/hero ships exempt), `exportRenderSnapshot()` event counts, and strict `saveScaleBattle()`/`loadScaleBattle()` validation and deep-copy restore.
- Verification run:
  - `node --expose-gc --test previews/westerlund/blast.test.mjs previews/westerlund/sim.test.mjs previews/westerlund/collide.test.mjs previews/westerlund/scale-battle.test.mjs previews/westerlund/firing-solution.test.mjs`: **58/58 pass** (`duration_ms 19134.32`).
    - `FIXED 300-alive x 120 steps`: `med=0.800ms`, `p99=6.259ms`, `worst=6.836ms` (run alongside concurrent tasks; solo prior idle `p99=2.041ms`).
    - `300 ships x 1800 steps`: `med=0.499ms`, `p99=1.990ms`, `worst=6.542ms`, `heapDelta=0.17MB`, `crewSpilled=6614`.
  - `sim-bench.mjs` exact unrounded full-state SHA-256 equivalence vs `2c5319aa`: **`EQUIVALENCE PASS: 50/50 exact unrounded full-state digests and event logs match`** (before `med=47.63ms` / step `0.079ms` -> after `med=39.021ms` / step `0.054ms`).
  - Fresh external API review (`diff-fidelity.patch`, 596 lines): **`VERDICT: NO MAJOR FINDINGS`** (5 minor notes recorded).
- Interactive UI prototype artifact (outside repo): `vernier_firing_solution.html` (optical coincidence Vernier reticle prototype mirroring `gate.js` and `firing-solution.js` rules; `CRAFT CHECK PASS` 0 fail / 0 note; `CONTENT CHECK PASS` 0 findings; Playwright checked at `1440x900` and `375x812` dark/light with `0px` overflow and `0` console errors).

## Task 9: Tier-3 Procgen Dynamic Background Battle Theater & Sector Transit (`bg-theater.js`, `bg-theater.test.mjs`)

- Status: **done** (branch `ag/westerlund-f`; registered in `CODEMAP.md`; verified, externally reviewed `VERDICT: NO MAJOR FINDINGS`).
- What is built:
  - `previews/westerlund/bg-theater.js` (commit `5f8b88e1`): pure, deterministic, zero-GC-per-step Tier-3 procgen background theater wrapping around `scale-battle.js` (`20–200+ km` spherical shell, strictly outside `innerRadius`). Includes `FACTION_STYLES` (`exu`, `gfd`, `nmb`, `cng`, `mma`, `asi`, `uic`, `spc`, `jsn`, `xft`), `THEATER_SCALES` (`skirmish: 12`, `fleet: 24`, `siege: 36`, `armada: 48`), flat SoA TypedArray pools (`craft`, `streaks`, `flashes`, `hulks`), sector lifecycle (`closing -> engaged -> breaking0/1 -> cleared0/1 -> wreck-field`), capital `reactorBloom` flashes, `extractMacroSignal()` tide & one-time flagship death morale shock coupling, `drainReinforcements()` inward-facing wings on `innerRadius`, `absorbRetreat()` validation & intake, `exportTheaterSnapshot()`, and direct-construct strictly validated `saveBackgroundTheater()` / `loadBackgroundTheater()`.
  - **Pocket-to-Pocket Sector Transit (commit `a065eb18` on `ag/westerlund-f`):** added `listAdvanceTargets(th, opts)` (urgency ranking with zero-distance bearing guard), `recenterTheater(th, shift)` (floating-origin shift for `anchorPos`, sectors, craft, streaks, flashes, hulks, reinforcements), `demotePocketToTheater(th, macroSim, opts)` (returns surviving player ships, converts heavy debris into drifting hulks, resets all mutable fields on wreck-field slot reuse), `promoteSectorToMacro(th, sectorId, carryingFleet, opts)` (drains Tier-3 sector to prevent double-simulation, recenters active pocket origin at `[0, 0, 0]`, preserves `approachDir` Y component, scans for free debris slots when transferring hulks), `beginSectorTransit(th, macroSim, targetSectorId, opts)` (offsets flagship start by `th.anchorPos`, routes around `wreck-field` hazards via private `transitObstacles()` and `nav-path.js`, configures `nav-time.js` with `maxHoldRealSec: 60`), and `stepSectorTransit(th, transit, realDt)` (uses `nav-time.js` `severity` scale with distance-band rank escalation, advances `bg-theater` in lockstep, performs bounded smooth target-drift replanning via `transit.path.replan()` gated outside `arrivalRange + 500 m`).
  - `previews/westerlund/bg-theater.test.mjs`: 8 tests covering shell geometry & faction signatures (`gfd` lances, `xft` folds, `cng` agility), 600-step battle arc, live `scale-battle.js` tide/shock coupling, reinforcement/retreat bridge, determinism + strict save/load validation, 48-sector 1,800-step CPU & heap benchmark, Test 7 (`listAdvanceTargets` ranking, `nav-path` + `nav-time` transit burn, `p`/`v`/`n` continuity across drifting-sector replans, live standoff convergence), and Test 8 (full `demotePocketToTheater` -> `promoteSectorToMacro`, relative `activeHulks`/`activeDebris` parity, positive & invalid `recenterTheater`).
- Verification run:
  - `node --expose-gc --test previews/westerlund/bg-theater.test.mjs`: **8/8 pass** (`duration_ms 466.77 ms`).
    - `bg-theater armada (48 sectors) x 1800 steps`: `med=0.034ms`, `p99=0.383ms`, `worst=1.044ms`, `heapDelta=0.19MB` (`streaksSpawned=5825`, `lancesFired=1851`, `foldsFired=1868`, `flashesSpawned=3812`, `kills=559`, `hulksSpawned=599`, `reactorBlooms=64`, `sectorsCleared=30`, `reinforcementsQueued=30`).
  - `node --expose-gc --test --test-concurrency=1 previews/westerlund/bg-theater.test.mjs previews/westerlund/scale-battle.test.mjs previews/westerlund/nav-path.test.mjs previews/westerlund/nav-time.test.mjs`: **45/45 pass** (`duration_ms 7203.13 ms`).
  - Fresh external API review:
    - Base theater (`5f8b88e1`): R1 flagged `loadBackgroundTheater()` validation gaps -> fixed; R2 **`VERDICT: NO MAJOR FINDINGS`**.
    - Sector Transit: R1–R3 drove fixes for floating-origin `anchorPos` frame reconciliation in `beginSectorTransit()`, `nav-time.js` `severity` field + `60 s` approach hold cap, `demotePocketToTheater()` reuse resets, free debris-slot scan in `promoteSectorToMacro()`, `approachDir[1]` in `spawnWing()`, zero-distance bearing guard, smooth drifting-sector `replan()` with arrival-band guard, and hardened Test 7/8 assertions; R4 **`VERDICT: NO MAJOR FINDINGS`**.

## Task 10: Firing Solution Terminology, Configurable Hero Tiers, True-Scale Sovereign & Two-Tier Broadphase, and Pure-Code VTOL Rules (2026-12-27 20:14 CST)

- Status: **done** (branch `ag/westerlund-f`; verified, independently reviewed `VERDICT: NO MAJOR FINDINGS`).
- What is built:
  - `previews/westerlund/firing-solution.js` (+ `firing-solution.test.mjs`): exported `SOLUTION_LABELS` (`meterName: 'Firing Solution'`, `lockedText: 'SOLUTION FOUND'`, `acquiringText: 'Firing Solution'`, `evadeText: 'EVADE ADVISED'`), added `solutionFoundThreshold` and 8 `vtol*` parameters to `DEFAULTS` / `POSITIVE_CFG_KEYS` / `CFG_RANGES`, added `hasVtol` / `vtolCooldown` to ship normalization, timer-boundary stepping, and strict `loadState()` validation, exported `canVtolSnap()` and `triggerVtolSnap()` (locks bow heading `s.n`, imparts lateral/brake `deltaV`, bleeds hostile lock `1.6x` faster, adds drive heat, exposed gimbal strain, and lateral Cradle G-load with drone/digital exemption, normalizes `-0`), and extended `trackArcMetrics()`, `openFiringSolution()`, and `evaluateSolution()` with `label`, `solutionFound`, and `statusText`.
  - `previews/westerlund/scale-battle.js` (+ `scale-battle.test.mjs`): exported `HERO_TIERS` (`laptop: 12`, `balanced: 16`, `desktop: 36`, `ultra: 48`; explicit `maxHeroShips` overrides `hardwareTier`; strictly validated in `loadScaleBattle()`), rescaled `SHIP_CLASSES` to Westerlund hull proportions (`18 m` fighter `radius: 9` -> `1,480 m` capital `radius: 420` -> `3,400 m` **`sovereign`** `id: 6`, `radius: 980`, `tonnes: 2,800,000`), implemented **Two-Tier Broadphase** (`gridCellSize: 400` spatial hash for `radius <= 400` ships + flat `bigShipIdx` direct sweep for `radius > 400` capitals/flagships/sovereigns across projectiles, missiles, and debris; rebuilt on `loadScaleBattle()`), added pure-code VTOL SoA arrays (`hasVtol`, `vtolCooldown`, `vtolTimer`, `vtolGimbal`, `vtolDirX/Y/Z`, `heroPendingVtol`, `heroPendingVtolDir`), `triggerShipVtolSnap()`, flagship `{ type: 'vtol', dir }` order, hero-tier VTOL queuing parity with `heroPendingEvade`, AI tactical VTOL snaps, `stats.vtolSnaps`, `exportRenderSnapshot()` (`radius`, `hasVtol`, `vtolGimbal`, `vtolDirX/Y/Z`), and `exportFlagshipHud()` (`label`, `solutionFound`, `statusText`, `hasVtol`, `vtolCooldown`).
  - `previews/westerlund/bg-theater.js` (+ `bg-theater.test.mjs`): added `sovereign` (`id: 6`) to `CLASS_NAMES`/`CLASS_ID` and `absorbRetreat()` (`cls 0..6`), preserved `hasVtol` and `sovereign` across `demotePocketToTheater()` -> `promoteSectorToMacro()`, and widened carrying-fleet and wing spawn spacing from `SHIP_CLASSES` radii.
- Verification run (2026-12-27 20:13 CST):
  - `node --expose-gc --test --test-concurrency=1 previews/westerlund/firing-solution.test.mjs previews/westerlund/scale-battle.test.mjs previews/westerlund/bg-theater.test.mjs previews/westerlund/nav-path.test.mjs previews/westerlund/nav-time.test.mjs previews/westerlund/blast.test.mjs previews/westerlund/sim.test.mjs previews/westerlund/collide.test.mjs`: **97/97 pass** (`duration_ms 32473.62 ms`); modified subset re-run after final minor edits: **25/25 pass** (`duration_ms 4482.15 ms`).
    - `scale-battle FIXED 300-alive x 120 steps`: `med=0.686ms`, `p99=2.275ms`, `worst=2.731ms` (no FPS claimed).
    - `scale-battle 300 ships x 1800 steps`: `med=0.524ms`, `p99=1.847ms`, `worst=3.531ms`, `heapDelta=0.19MB` (`vtolSnaps=10`, `kills=279`, `crewSpilled=7327`).
    - `bg-theater armada (48 sectors) x 1800 steps`: `med=0.036ms`, `p99=0.216ms`, `worst=0.556ms`, `heapDelta=0.12MB`.
  - Independent fresh-context external API review: R1 flagged minor comment/`-0` consistency notes (plus 3 diff-context items verified present in unchanged lines); after applying the minor fixes and providing raw unchanged helper definitions, R2 returned **`VERDICT: NO MAJOR FINDINGS`**.
- Interactive 3D WebGL preview artifacts (outside repo, real Westerlund 3D ships and PBR hull shader, all craft-checked, content-checked, and Playwright-verified at `1440x900` and `375x812` dark/light with `0` console errors and `0px` horizontal overflow):
  - `firing_solution_proposals.html` (Proposals A Optical Glass [REC], B Tactical Bridge Plot, C Diegetic Combat Minimal over live 3D ships; baseline `vernier_firing_solution.html` untouched until Maintainer picks A/B/C).
  - `vtol_thruster_showcase.html` (7 existing small/medium 3D hulls with animated 3D VTOL pods beside fixed-drive twins + 1:1 metre 3D True-Scale Lineup from `18 m` *Lamplighter* to `3,406 m` *Pax Solaris*).
  - `missing_ships_design_language.html` (politics-first 10-faction audit separating deliberate doctrinal absences from 14 missing 3D hulls rendered in each faction's existing 3D design language beside an existing hull).
  - `westerlund_ship_roster_and_vtol_plan.md` (complete 10-faction roster, `MMA` = Perdition's Reach origin, politics-first archetype table, VTOL/true-scale rules spec).

## Task 11: Random Firing Solution Gate Regeneration, Differential Vernier Needles & Ship Architecture Notes (2026-12-27 21:12 CST)

- Status: **done** (branch `ag/westerlund-f`; verified, externally reviewed `VERDICT: NO MAJOR FINDINGS`).
- What is built:
  - `previews/westerlund/firing-solution.js` (+ `firing-solution.test.mjs`): added deterministic per-shot random window bearing regeneration (`windowSeq`, per-ship `lastWindowAngle`, `zone` / `windowAngle` separated by `>= 1.1 rad` from prior gate on every `openFiringSolution()` call), exported `needleAngleAt(win, weaponIdx, T)` returning instantaneous differential-speed needle bearing/offset/width/inside status (returning `null` on invalid index or non-finite `T`), monotonic `windowSeq` handling with safe-integer bounds (`<= 1e9`), and strict `loadState()` validation.
  - `previews/westerlund/scale-battle.js` (+ `scale-battle.test.mjs`): added per-team `windowSeq: [0, 0]` and `lastWindowAngle: [null, null]`, wired into `openFlagshipSolution()`, `saveScaleBattle()`, `validateActiveWindow()` (strict `zone === windowAngle` in `[0, TAU)` and bounded safe-integer `windowSeq`), cross-field consistency checks between `activeWindow` and per-team `windowSeq`/`lastWindowAngle`, explicit legacy save migration, and post-reload continuation parity tests.
  - `docs/reviews/2026-12-27-antigravity-round/SHIP-NOTES.md`: full politics-first 10-faction audit (297 live ships, `MMA` = Perdition's Reach origin, deliberate doctrinal absences), complete serious naval architecture specifications & measured 3D Yard dimensions for all **14 redesigned missing ships** (`15` builders; Congress *Quorum* Star + Diamond), all **7 VTOL small/medium retrofits**, and true-scale `18 m -> 3,406 m` alignment.
- Verification run (2026-12-27 21:02 CST):
  - Full sequential Westerlund subset (`firing-solution`, `scale-battle`, `bg-theater`, `nav-path`, `nav-time`, `nav-gates`, `blast`, `sim`, `collide`): **103/103 pass** (`duration_ms 33074.58 ms`); hardened post-review re-run (`firing-solution.test.mjs`, `scale-battle.test.mjs`): **16/16 pass** (`duration_ms 3790.39 ms`, `FIXED 300-alive med=0.577ms p99=1.939ms worst=3.014ms`, `300 ships x 1800 steps med=0.505ms heapDelta=0.19MB`).
  - Independent fresh-context external API review: R1 flagged 1 MAJOR (`windowAngle` omitted in `validateActiveWindow`) plus 6 minors (all fixed); R2 returned **`VERDICT: NO MAJOR FINDINGS`** (4 minor boundary/edge notes recorded for future hardening: partial-deletion save edge case, `1e9` sequence wrap, out-of-bounds `needleAngleAt` `inside` flag, and fresh-seed duplicate sequence assertion).
  - `python3 tools/check.py --lint`: `CHECK PASS: lint ok`.
  - Interactive 3D preview artifacts (outside repo, rebuilt with zero-CDN inline Three.js IIFE + automatic 3D software rasterizer fallback so they never black-screen under strict CSP; all verified `CRAFT CHECK PASS` 0 fail/0 note, `CONTENT CHECK PASS` 0 findings, and strict-CSP sandboxed-iframe Playwright checked at `1440x900` and `375x812` dark/light):
    - `vernier_firing_solution.html` (promoted **Optical Glass** baseline with multi-revolution differential weapon needles, open caliper gate, random `>= 65 deg` gate bearing jump on every volley, crimson enemy counter-shot needle, and outer contracting Enemy Firing Solution arc).
    - `firing_solution_proposals.html` (Proposals A/B/C synced to zero-CDN inline 3D + real differential Vernier on Proposal A).
    - `vtol_thruster_showcase.html` (7 existing small/medium 3D hulls with animated 3D VTOL pods + 1:1 metre 3D True-Scale Lineup).
    - `missing_ships_design_language.html` (all 14 redesigned missing ships / 15 Yard-validated 3D builders rendered side by side with existing faction hulls).

## Everything Unbuilt & Pending Decisions (Handoff Checklist for Claude & Maintainer)

### 1. Standalone Pure-Code Modules Built Here, NOT Yet Wired Into Live Game UI/Renderers (Claude-owned files)
- **`nav-path.js`:** not yet wired into `flight.js` / `show*` click-to-fly 3D arcs, engine plumes, or trails.
- **`nav-time.js`:** not yet wired into cruise clock / sensor anomaly slowdown or player stop/scan/acknowledge UI.
- **`nav-gates.js`:** standalone rules complete; NOT wired into `game-gates.js` or `game-systems.js` (awaiting Maintainer decisions on undecided settings below).
- **`sandbox-world.js`:** bridge complete; NOT wired into Union sandbox (`union-*`, `far-*`, `pass*`, `duel*`) or `game.html` loop.
- **`firing-solution.js`:** NOT wired into `gate.js`, `pass-dial.js`, `pass*`, `duel*`, or `fx-*` — live game still shows `"Read"` instead of `"Firing Solution"` / `"SOLUTION FOUND"`, has fixed reticle geometry instead of Optical Glass + random `zone` regeneration + differential `needleAngleAt()`, and does not surface deterministic Cradle / Emergency Evasive or VTOL lateral snaps.
- **`scale-battle.js`:** NOT wired into instanced Three.js rendering (`exportRenderSnapshot()`), hardware-tier UI picker (`HERO_TIERS`: `12/16/36/48`), 6-arc shield ripple shaders (`drainShieldEvents()`), macro crew-spill visual bridge (`drainSpillEvents()` -> `SpillDraw` / `adrift.js`), flagship HUD/orders (`exportFlagshipHud()`, `issueFlagshipOrder()`), or live Hero Tier `sim.js`/`collide.js`/`blast.js` promotion/demotion loop.
- **`bg-theater.js`:** NOT wired into distant horizon backdrop renderer (`exportTheaterSnapshot()`), macro tide coupling (`extractMacroSignal()`), reinforcement/retreat ring edges, or pocket-to-pocket advance transit UI (`listAdvanceTargets()`, `beginSectorTransit()`, `stepSectorTransit()`, `demotePocketToTheater()`, `promoteSectorToMacro()`).
- **`sim.js` & `blast.js` fidelity telemetry:** `sim.drainTelemetry()` (`joint-strain` pre-snap sparks/seam cracks, `vent-plume` breaches) and `sim.activePlumes()` are ready in pure code but NOT yet rendered in `fx-*`.

### 2. Visual, 3D Hull & Audio Assets NOT Built in Repo (Awaiting Maintainer Sign-Off / Claude Implementation)
- **14 Missing Faction Ships (15 builders, detailed in `SHIP-NOTES.md`):** none are yet ported into repo `fleet-*.js`, `new-*.js`, `roles-*.js`, or `data.js`/`content.js`. Includes the explicitly canon-ordered **Perdition's Reach Living Mothership** (*First Mother*, `P/mothership1`, DEC 2026-12-26 L1336), UIC's missing fighter (*Peer Guard*, `A/fighter1`, DEC L340), EXU *Monitor 31* & *Signal Mast*, SPC *Paydirt*, JSN *Silent Watch* & *Blind Eye*, NMB *Bonded Courier*, UIC *Sample Return*, GFD *Privy Purse*, Reach *Wet Nurse*, Congress *Quorum* (Star + Diamond) & *Heat Ledger*, and ASI *Sunk Trap* (Folder Anchor, DEC L408).
- **7 VTOL Variable-Thruster Small/Medium 3D Pod Retrofits (`SHIP-NOTES.md` §4):** pure-code VTOL physics/snap rules exist in `firing-solution.js`/`scale-battle.js`, but animated 3D gimbal pods/shutters/bio-vents are not yet built into repo hull meshes (`fleet-*.js`/`new-*.js`).
- **Optical Glass Firing Solution HUD in live game:** approved as baseline; still needs live canvas/WebGL integration into `pass-dial.js` / `gate.js` / `pass.js` (with random gate bearing jump on fire, differential weapon needles, crimson enemy counter-shot needle, and outer contracting Enemy Firing Solution ring).
- **Audio & SFX:** no audio files created or updated (out of scope for this round; VTOL snap bursts, Optical Glass lock chime, pre-snap hull groans, and venting hiss remain unbuilt).

### 3. World-System Conflicts & Out-of-Scope Faults Still Open in Repo
- **`game-systems.js` conflicts with 2026-12-26/27 decisions (see Task 1B 25-row audit table above):**
  - `map`: `nmb` capital `p3` and `mma` capital `p6` are still static planet places instead of moving ring world + Reach living colony/shipyard capital ship.
  - `me`: still performs hex-by-hex jumps instead of click-to-fly 3D arcs (`nav-path.js`) + time dilation (`nav-time.js`).
  - `gates`: still static 1-to-1 links with no `view()`, navigator sight, nevenite fuel, or mass/recharge rules (`nav-gates.js`).
  - `leaders`: Reach (`mma`) still uses 5 `tissue` leaders instead of `Mouth of Heaven`, and docking stays `false` at `+100`.
  - `crew`: skill names differ from `start-union.js`, no `navigator` dept/apprentice/gate-sight, no GFD own-station / MMA no-recruit rules, and Reach ships still carry numeric `crew: 181` instead of living crewless ships.
  - `yard`, `hub`, `supply`, `quests`: need fitted `mods` support, `join-supply.js:99` double-charge fix, and navigator-sight/relic quest rewards.
- **5 Claude-owned sandbox bugs (Task 4):** `union-mission.js` lines 42/54, 56, 61, 72 and `visit.js` line 11 (detailed under "Needed from Claude" above).
- **Pre-existing test failure:** `previews/westerlund/tags.test.mjs` Test 1 (`content.js` out of sync with present models).

### 4. Undecided Game Settings & Real-Hardware Verification Still Open
- **Undecided decisions (kept configurable in `nav-gates.js` `DEFAULT_SETTINGS`):**
  - `captainIsNavigator` (`'none' | 'some' | 'all'`, DEC 2026-12-27 09:04).
  - `hexSizeKm` (`1000000`, DEC 2026-12-27 10:28).
  - Open tuning & proposals: `allowLegacyEdgeArrival`, `glimpseBaseSuccess`, `glimpseMaxLevelBonus`, `apprenticeGatesToGraduate`, `relicSingleUse`, `regularShipsHaveFolders`, `firstShipFolderByBackground`, `startingKnownGatesMode`, `fleetRequiresAllNavigators`, `mixedCrewDiscoveryMode`, and all `tether` proposal rules.
- **Real-GPU FPS & draw-call profiling:** unrun on this CPU-only VM (all timing figures reported are CPU step milliseconds only; 60 FPS GPU budget with instanced 300-ship fleet + 16–48 Hero Tier ships + Tier-3 theater must be measured on real desktop/laptop GPUs before locking default `HERO_TIERS`).

## Branch Status

- `origin/main` (`61ff3088`, PR #160 removing the Archimedes kit install) was merged cleanly into `ag/westerlund-f` (`a871d713`) with zero conflicts.
- Push status: Tasks 1–11 + `SHIP-NOTES.md` + `REPORT.md` committed and pushed to `origin/ag/westerlund-f`. No merge to `main` or `claude/*`.




