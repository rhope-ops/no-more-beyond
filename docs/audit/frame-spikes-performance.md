# Final canonical pairs — frame-spike follow-up

Reference main: `b32459e`. Three alternating base/current pairs per scene, one browser job. Fixed runtime fingerprint, unchanged 3 s warm-up + 15 s measurement. Every observation: 4,000 probes, WebGL2, quality 100%, positive CPU timings, zero page errors. All samples retained.

| Scene / pair | simMs before → after | Change | drawMs before → after | Change |
|---|---:|---:|---:|---:|
| bmr-4000 / 1 | 13.57 → 10.23 | -24.6% | 4.61 → 5.26 | +14.1% |
| bmr-4000 / 2 | 12.79 → 9.89 | -22.7% | 5.95 → 3.81 | -36.0% |
| bmr-4000 / 3 | 11.27 → 11.14 | -1.2% | 3.58 → 6.15 | +71.8% |
| bmr-4000 / mean | 12.543 → 10.420 | -16.9% | 4.713 → 5.073 | +7.6% |

bmr-4000 base ranges: {'simMs': [11.27, 13.57], 'drawMs': [3.58, 5.95]}.
bmr-4000 current ranges: {'simMs': [9.89, 11.14], 'drawMs': [3.81, 6.15]}.
| mixed-4000 / 1 | 20.62 → 22.38 | +8.5% | 13.56 → 7.49 | -44.8% |
| mixed-4000 / 2 | 21.05 → 21.49 | +2.1% | 10.21 → 7.44 | -27.1% |
| mixed-4000 / 3 | 16.73 → 19.53 | +16.7% | 7.14 → 7.75 | +8.5% |
| mixed-4000 / mean | 19.467 → 21.133 | +8.6% | 10.303 → 7.560 | -26.6% |

mixed-4000 base ranges: {'simMs': [16.73, 21.05], 'drawMs': [7.14, 13.56]}.
mixed-4000 current ranges: {'simMs': [19.53, 22.38], 'drawMs': [7.44, 7.75]}.

The canonical mixed **simulation mean increased 8.6%**, positive in all three pairs. The requested end-to-end +36% premium is therefore **not demonstrated eliminated**. Retain that result as unresolved; do not describe these observations as a whole-game or device speedup. BMR sim changed -16.9% despite little response work in that scene, illustrating substantial whole-loop variability. Current rows also include opt-in GPU query diagnostics absent from the reference. Scheduling, GC, JIT and differing live-loop evolution remain hypotheses, not an isolated explanation.

Separate, state-identical fixed-step mixed simulation: 571 brains / 3,779 links, two retained JIT warm-up executions per context, then three measured pairs: 3.745 → 2.951 ms/tick (-21.2%), all three lower. This excludes RAF/drawing and disables sound identically. It demonstrates lower isolated simulation CPU on this fixture, not a replacement for the canonical result. See `frame-spikes-fixed-sim.json`; its before/after actor/resource/link signatures match exactly.

Post-change CPU sampling attributes about 185 ms inclusive to the disjoint response entry paths (`responseSteer` + `responseDeferMove`), versus about 360 ms in the earlier profile. These profiles have overhead and are not normalized proof of a frame-time gain. Sampled allocations persist: roughly 3.41 MB now appears under `responseFormation` versus 3.38 MB under the old steering stack; source-level write reduction did not remove all VM allocation. SFX sampled bytes were 1.11 MB versus 1.18 MB, approximate sampling rather than proof of a byte-exact reduction. No zero-GC claim.

The complete original/prototype matrices and cold/getter/options experiments remain in the audit. No inconvenient sample was discarded. Device acceptance and the canonical mixed-simulation finding remain open. Full accepted observations: `frame-spikes-final-bench.json`.
