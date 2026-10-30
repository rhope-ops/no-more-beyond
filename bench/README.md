# Benchmark

`bench.js` runs fixed, seeded scenarios and reports frame timing. It does nothing unless the URL ends in `#bench`.

| Scenario | Setup |
|---|---|
| `swarm-1500` | 1,500 probes, player idle |
| `swarm-4000` | 4,000 probes, player idle |
| `bmr-4000` | 4,000 probes, BLK firing continuously (targets the known FPS regression) |
| `arsenal-4000` | 4,000 probes, BLK firing, all weapons owned |

Each scenario: 3 s warm-up, 15 s measured. Probes are invulnerable and the population is held constant, so runs differ only by code. Adaptive resolution and cosmetic shedding are frozen during measurement.

## Two ways to run it

**On your own machine (real FPS).** In the game, press **Shift+B** to run every scenario (about 75 seconds), or **Shift+1 / 2 / 3 / 4** for swarm-1500 / swarm-4000 / bmr-4000 / arsenal-4000 alone (about 20 seconds). The page reloads into the benchmark; keep the tab in front and read the panel. Adding `#bench` or `#bench=bmr-4000` to the address and reloading does the same where the address is editable. This is the only valid source of player-facing FPS.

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
