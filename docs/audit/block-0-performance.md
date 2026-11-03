# Block 0 final headless benchmark

Reference: `f98368b`, latest main merged in `4520777`. Three alternating base/current pairs; fixed repaired sources, no competing browser/check/build jobs. Existing startup adapter and all assertions/timeouts unchanged. Every observation: 4,000 probes, WebGL2, quality 100%, positive timings, zero page errors. Canonical measurement: 3 s warm-up + 15 s measurement.

| Pair | simMs before → after | Change | drawMs before → after | Change |
|---|---:|---:|---:|---:|
| 1 | 14.600 → 10.520 | -27.9% | 5.850 → 6.400 | +9.4% |
| 2 | 12.740 → 12.470 | -2.1% | 5.160 → 6.090 | +18.0% |
| 3 | 13.170 → 10.360 | -21.3% | 4.470 → 6.240 | +39.6% |
| Mean | 13.503 → 11.117 | -17.7% | 5.160 → 6.243 | +21.0% |

Ranges (all samples retained):

- base: simMs [12.74, 14.6]; drawMs [4.47, 5.85].
- current: simMs [10.36, 12.47]; drawMs [6.09, 6.4].

Under 5% is noise; bench/README.md also cautions that drawing varies about ±15%. These headless CPU observations do not establish device FPS or a causal speedup. No samples were discarded. Full observations and metadata: [block-0-bench-final.json](block-0-bench-final.json).

The canonical draw increase is +1.083 ms (+21.0%), positive in all three pairs. It exceeds the documented noise guidance and remains an unresolved finding. Simulation improvement varies from -2.1% to -27.9%; do not turn the mean into a causal speedup claim.

Investigation: the benchmark records exponentially smoothed `perf.drawMs` (0.92 previous + 0.08 current) after a real-time 3 s warm-up. At this software-rendering rate, warm-up contains few frames; the benchmark also advances the moving world on the real frame loop. This can affect comparability, but it is not a demonstrated explanation for the increase. Final projectile counts were base/current 1/0, 1/1, 0/1 and do not establish a workload explanation. No production drawing function was changed in this resume.

A separate frozen-scene diagnostic uses the unchanged canonical 4,000-probe setup, deterministic RNG, 10 warm-up draws and 60 measured direct draws per tree, native CPU timing and nested draw-function instrumentation. Both trees have the identical probe-state digest `a8c9fab00fb13129e8b049b96bd646918e3fc27833f358c25c89aea8cb7972f3`, WebGL2, quality 100% and zero page errors. Total direct draw mean: 4.745 → 4.893 ms (+3.1%). Nested means: ground 2.457 → 2.582 ms; enemy states 0.687 → 0.680 ms; GPU swarm 0.740 → 0.638 ms. Nested timings overlap. The diagnostic does not reproduce or isolate the live benchmark increase; it has no moving simulation and does not replace those results.

Evidence: [block-0-draw-diagnostic.json](block-0-draw-diagnostic.json). Reproduce with `python3 tests/cleanup/draw_profile.py`. Next performance step: profile the canonical moving workload and gather the requested real-device Shift+B/Shift+P data; keep the +21.0% finding open. No renderer, terrain or fidelity changes were made to chase this result.
