# Benchmark

`bench.js` runs fixed, seeded scenarios and reports frame timing. It does nothing unless the URL ends in `#bench`.

| Scenario | Setup |
|---|---|
| `layers` | swarm-1500 baseline + six presentation exclusions (see T05 below) |
| `swarm-1500` | 1,500 probes, player idle |
| `swarm-4000` | 4,000 probes, player idle |
| `bmr-4000` | 4,000 probes, BLK firing continuously (targets the known FPS regression) |
| `arsenal-4000` | 4,000 probes, BLK firing, all weapons owned |
| `mixed-4000` | 4,000 probes of every non-boss family (~3% elite, ~0.5% prime), BLK firing, all weapons owned (Shift+5) |

SWP diagnostics (explicit URL/CLI only; excluded from Shift+B): `swp-4000`
casts the approved conventional salvo whenever ready; `swp-stress-4000` bypasses
cooldown and attempts a whole 16-missile payload each frame against 4,000 probes.
The latter intentionally exceeds legal gameplay cadence, exercises SWP's
1,600-object admission ceiling, and reports `swpCasts`/`swpPeak`. It is a rendering
and pool diagnostic, not a balance or player-FPS scenario. Use the same existing
`tools/bench.py` / `tools/drawprof.py` commands for both.

**Camera (v54+):** each scenario holds the zoom the game itself reaches at that population (`relic.js` zoom ladder, time gate ignored): 1,500 probes -> 1.75, 4,000 -> 1.25. Before v54 the bench stayed at the start zoom 2.35, which showed ~3.5x less area than a player sees at 4,000 probes, so **v54+ results are not comparable with earlier runs** (headless mixed-4000 draw: 4.09 ms at 2.35 -> 7.08 ms at 1.25, sim unchanged). Override for a test with `#bench=mixed-4000&zoom=0.42` (the game's widest stage). Each result records `zoom`.

**Warm-up (v54+):** at least 3 s, then measuring waits until terrain has gone 1 s without a chunk bake (cap 15 s), because a zoomed-out view needs more chunks than the load-time warm-up bakes. Results record `warmupS` and `bakesInWindow`; any bake in the measured window invalidates that attempt.

**Copy:** the results panel has a COPY RESULTS button (Clipboard API, falls back to a selected textarea).

**Validity (T04):** each row prints `VALID` or `INVALID (reasons)`. An attempt is invalid if mean frame time exceeds 1.5 × p95, any rAF interval or callback wall-clock gap reaches ≥500 ms, quality changes during measurement, the document is hidden or a window blur occurs, or terrain bakes inside the window. A hidden document at window start also invalidates it. Quality is compared against its exact value at measurement start. Focus/visibility events are latched, so returning to the tab does not erase contamination.

An invalid scenario is rerun **once**, with a fresh setup, warm-up and window. JSON `results` holds the final attempt per scenario (which can still be invalid); `attempts` and the copy panel retain **both** attempts and reasons. Never treat an invalid final attempt as a usable comparison. The callback gap uses `performance.now()` at each bench callback because queued rAF timestamps can split a synchronous stall across intervals. `worstCallbackMs` retains that wall-clock evidence separately; spike counts and frame percentiles still use rAF timestamps. The 500 ms guard also rejects isolated stalls on very slow headless runs where p95 itself can be high.

Each row includes `worstMs`, `meanMs`, `frameCount`, `rafOver20`, `refreshMs`/`refreshHz`, and `refreshIntervalPct` (one, two, threePlus). Refresh is estimated from the median rAF interval; each interval is rounded to its nearest multiple of that median, with a minimum of one. This is an estimate of observed cadence, **not hardware refresh detection**: if most callbacks miss vsync, the median can be two or more display refreshes. Percentages sum to 100 before display rounding.

Each scenario: 3 s+ warm-up, 15 s measured. Probes are invulnerable and the population is held constant, so runs differ only by code. Adaptive resolution and cosmetic shedding are frozen during measurement.

## Two ways to run it

**On your own machine (real FPS).** In the game, press **Shift+B**, then **ALL SCENARIOS**, to run every scenario (about 3½ minutes, longer if attempts are invalid), or **Shift+1 / 2 / 3 / 4** for swarm-1500 / swarm-4000 / bmr-4000 / arsenal-4000 alone (about 20 seconds). The page reloads into the benchmark; keep the tab in front and read the panel. Adding `#bench` or `#bench=bmr-4000` to the address and reloading does the same where the address is editable. This is the only valid source of player-facing FPS.

**Headless, by Claude (code-change comparison).** `python3 tools/bench.py [scenario] --label NAME` saves `bench/results/NAME-vNN.json`. It uses software rendering, so displayed FPS is meaningless (about 4 FPS, dominated by software compositing). **Compare `simMs` and `drawMs` only**, which measure the game's own CPU work per frame.

## Reading results

- `simMs`: simulation CPU time per frame. Headless run-to-run noise is about ±3%. Treat changes under 5% as noise.
- `drawMs`: drawing/submission CPU time. Noise is about ±15%; use it for large effects only.
- `p95Ms` / `p99Ms`: frame-time percentiles. Meaningful on a real device only.
- 60 FPS needs `simMs + drawMs` well under 16.7 ms, leaving room for the browser and GPU.

## Baseline (v37, headless, 2026-10-29)

| Scenario | simMs | drawMs | sim + draw |
|---|---|---|---|
| swarm-1500 | 7.18 | 2.83 | 10.0 |
| swarm-4000 | 13.08 | 2.98 | 16.1 |
| bmr-4000 | 15.08 | 3.84 | 18.9 |
| arsenal-4000 | 12.81 | 3.04 | 15.9 |

What this already shows:
- Simulation cost scales with population: 2.7× the probes costs 1.8× the simulation time.
- At 4,000 probes, simulation plus drawing (16.1 ms) already fills a 60 FPS frame budget on this machine, before the browser's own work.
- BLK firing adds about 2.0 ms of simulation (+15%) and 0.9 ms of drawing (+29%) over idle at the same population.
- `arsenal-4000` costs less than `bmr-4000` because, with CLR owned, holding fire starts a CLR charge that pauses BLK. Treat it as a different workload, not a cheaper one.
- Neither explains a drop to ~6 FPS (about 167 ms per frame). The regression is likely in GPU or compositing work, which headless software rendering can't measure, or in a state this benchmark doesn't reach yet (active skill effects, kills and pickups). A real-device run is the next step.

Full numbers: `bench/results/baseline-v37.json`.

## Real device (v40, 2026-10-30, user's PC)

Chrome, 3840×2160 at 144 Hz, browser window 2560×1263 CSS px at 1.5× (about 3840×1895 rendered), WebGL2, quality 100%.

| Scenario | FPS | p95 ms | p99 ms | simMs | drawMs |
|---|---|---|---|---|---|
| swarm-1500 | 144 (cap) | 6.96 | 6.96 | 0.28 | 0.25 |
| swarm-4000 | 143.9 | 6.96 | 6.96 | 0.65 | 0.32 |
| bmr-4000 | 144 (cap) | 6.96 | 6.96 | 0.73 | 0.33 |
| arsenal-4000 | 121.4 | 6.96 | 41.66 | 0.78 | 2.19 |

- This CPU runs the game's own work about 12× faster than the headless machine (bmr-4000: 1.06 ms vs 11.3 ms).
- Only arsenal-4000 drops below the refresh cap: drawing is 6.6× bmr's, and 1% of frames take 40+ ms (hitches, likely weapon-effect overdraw or GPU/compositing at near-4K).
- The first all-scenario run (bmr 77.8 fps, arsenal 0.1 fps) is discarded: the tab was not held in front for the whole run.

## Before vs after consolidation (same machine, same session, 2026-10-30)

v37 (b4181d7, before the cleanup) and v41, alternated, two runs each, headless. sim + draw ms per frame:

| Scenario | v37 | v41 | Change |
|---|---|---|---|
| bmr-4000 | 12.63 | 11.00 | -13% |
| arsenal-4000 | 13.19 | 10.55 | -20% |
| swarm-4000 | 10.67 | 9.70 | -9% (within noise) |

The earlier "41% lower" comparison against the v37 baseline table was mostly machine-to-machine variance between sessions; this same-session comparison replaces it.

## Maximum-upgrade sprite capacity (2026-10-31)

The older arsenal scenario does not exercise every weapon. Use [the dedicated capacity benchmark](capacity/README.md) for max upgrades, all manual/automatic triggers and doubled emission counts. Hardware results and fixture limitations: [capacity report](../docs/audit/sprite-capacity-2026-10-31.md). The Administrator rejected the test conditions. Its results and enemy-budget recommendations are withdrawn from gameplay planning; benchmark redesign is deferred while code cleanup resumes.

## Rebuild-readiness comparison (2026-10-31)

Current-art profiling and the exact built-in rifle comparison are recorded in [the rebuild audit](../docs/audit/rebuild-readiness-2026-10-31.md) and [raw paired rifle evidence](../docs/audit/rebuild/rifle-paired.json). An alternating reference/current/current/reference run measured reference simulation 4.03/4.81 ms and drawing .65/.80; current simulation 3.92/3.93 and drawing .65/.67. Earlier serial samples were much noisier and remain under `results/rebuild-*-v48.json`. No regression is demonstrated by the contemporary pair; no causal simulation speedup is claimed. The historical v37 baseline is a different session/environment and cannot support a percentage improvement. Mixed/stress drawing and allocation results, including explicit deferrals, are separate from real-device FPS and withdrawn capacity conclusions.


## Frame-spike and arsenal attribution (Block 7)

Shift+B now runs the existing five scenes plus six all-weapons-minus-one scenes: `arsenal-no-blk` (BMR), `arsenal-no-slc`, `arsenal-no-swp`, `arsenal-no-nam`, `arsenal-no-drn`, `arsenal-no-clr`. A hash such as `#bench=arsenal-no-drn` selects one. The actual owned/excluded ids are saved with each row. Removing BMR also releases held fire. These scenes test ownership/passive drawing; they do not activate every manual weapon or represent a maximum-upgrade build. Compare the rows in one session on the Administrator's device before attributing its arsenal draw cost.

Results include bounded `spikes` (browser rAF intervals >20 ms during the benchmark), recent records, sim/draw/none counts and phase means. T04 fixes the mismatch with percentiles: the main loop skips callbacks under its 90 Hz cap, so its accepted-frame `rawDt` can span two rAF intervals. Neither clock was clamped or double-counted; they measured different intervals. Bench now feeds the same intervals to both its frame list and spike recorder, and suppresses counting again from the accepted-frame clock. Spike totals cannot exceed `rafOver20`. CPU attribution uses the most recent completed game frame; skipped callbacks have no new game CPU sample. Outside benchmarks Shift+P retains accepted-game-frame intervals, explicitly labelled by `spikes.clock`. `none` means unmeasured work/GC/compositor/GPU/scheduling are candidates, not a diagnosis. The HUD runs in another RAF callback; `hudMs` is its separate smoothed CPU cost. Shift+P/F4 shows this information too.

`gpuMs` is the mean of available, valid `EXT_disjoint_timer_query_webgl2` results for the **swarm pass only**. Four queries are reused asynchronously; a full queue skips timing, disjoint/lost-context results are invalidated, and unsupported/missing data is null/n/a. No blocking result read or GPU finish is used. This does not measure Canvas2D weapons, HUD, terrain raster or compositor cost. Query timing is opt-in during benchmarks/Shift+P and can itself add diagnostic overhead.

Run one browser job: `python3 tools/bench.py mixed-4000 --jobs 1`. For three alternating canonical pairs of both required scenes: `python3 tools/bench_pairs.py --ref <main-sha> --jobs 1 --json docs/audit/<name>.json`. The shared startup adapter uses HTTP queue 64/navigation 120 seconds in both trees; measured warm-up and window stay 3 + 15 seconds. All samples and source fingerprints are retained/asserted.

T04 regression checks: `node tests/perf/bench_validity.cjs` tests cadence and every validity reason; `python3 tests/perf/bench_validity.py` forces one real 500 ms main-thread stall through the production headless benchmark and verifies INVALID, one retry, retained attempts and the rAF spike bound.

### Compositor layer A/B pass (T05)

Press **Shift+B**, then **LAYERS**, or open `#bench=layers`. This runs
`swarm-1500` with a baseline and one row for each of `hudfx`, `hud`, `floor`,
`c`, `chrono`, and `artillery`. Each row resets the scene seed, warms up,
measures for 15 seconds, and uses the T04 validity/retry rules. COPY RESULTS
and JSON retain every attempt and its `off` flag. **ALL SCENARIOS** in the
Shift+B chooser keeps the normal benchmark suite; Shift+1–5 still run directly.

For an individual comparison use `#bench=swarm-1500&off=hudfx` (substitute
any flag above), or `python3 tools/bench.py swarm-1500 --off hudfx --label NAME`.
`python3 tools/bench.py layers --label NAME` runs the whole pass headlessly.

- `hudfx`: override filters on the native SVG HUD and its descendants, including
  attributes created after setup.
- `hud`: hide `#native-hud` and `#hud`.
- `floor`, `c`, `artillery`: hide that canvas with CSS visibility.
- `chrono`: override CSS filters on `#floor` and `#swarm`, including inline
  writes while aiming. It leaves Chrono timing and the canvas vignette/ring intact.

These are presentation-only exclusions. Simulation, HUD updates, canvas draw
calls and GPU submissions continue; a hidden canvas does not measure its drawing
cost removed. The flags apply only in benchmark mode, never ordinary play.
The idle swarm scene may have no active Chrono filter or artillery pixels, so
a null result for those flags does not clear them. During T06, also capture
aiming/barrage states in a Chrome trace and keep viewport, zoom and browser
constant. A frame-time change identifies a candidate layer; a trace is needed
to separate SVG filtering, raster work and compositing. No visual defaults change.

Functional check: `python3 tests/perf/bench_layers.py` runs the full production
pass and checks independent URL flags, late SVG nodes, inline Chrono writes,
ordinary-play isolation and the keyboard chooser. It saves raw observations to
`docs/audit/T05-layers.json`; SwiftShader numbers do not diagnose the device GPU.

T12 pickup-load diagnostic: `python3 tools/bench.py bmr-4000 --pickups 384 --label t12-pickups` (or `#bench=bmr-4000&pickups=384`). Seeds a fixed field
near the player, holds fuel full and freezes ages across 4–9.5 s so every
measured frame exercises the bounded crystal renderer, including shimmer.
Rows report `pickupLoad` and final `pickups`; require both to equal 384.
This deliberately holds decay ages; it measures sustained maintenance/drawing,
not natural drop rates, lifetime correctness, collection or device FPS. Compare
with an identical benchmark adapter on the reference tree; retain invalid
attempts under the usual validity rules. Without the parameter, fixtures and
normal play are unchanged.
