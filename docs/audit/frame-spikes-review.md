# Block 7: frame-spike diagnostics and linked-unit CPU work

Draft for Claude review. The implementation and checks are complete, but **the canonical mixed simulation gain is not established**: its mean is +8.6%. The state-identical fixed-step mixed simulation improves 21.2%; this does not replace the unfavorable canonical result or establish device FPS.

Frames over 20 ms now retain bounded, preceding-frame sim/draw attribution for Shift+P and benchmark results. Six minus-one arsenal scenes let a device run isolate ownership/passive drawing; optional asynchronous swarm GPU timing and separate HUD CPU cost help distinguish the layers.

The response change reuses identity/tuning-aware math and empty sound options, rejects already-owned link candidates early, and fuses redundant position writes for a conservative ordinary linked I=0 path. The same floating-point order, scan budgets, graph/resource state and every SFX attempt are retained. Other roles/behaviors stay on the immediate path. No balance values or restricted renderer/audio settings changed.

| Three alternating pairs vs main b32459e | simMs before → after | Change | drawMs before → after | Change |
|---|---:|---:|---:|---:|
| bmr-4000 | 12.543 → 10.420 | -16.9% | 4.713 → 5.073 | +7.6% |
| mixed-4000 | 19.467 → 21.133 | +8.6% | 10.303 → 7.560 | -26.6% |

All twelve observations assert 4,000 probes, WebGL2, quality 100%, positive CPU timings, zero page errors and fixed runtime sources; jobs=1. Measured warm-up/window stays 3+15 seconds. Every unfavorable/prototype sample is retained. Current canonical rows include opt-in GPU diagnostics absent from the reference. No causal whole-loop speedup is claimed; the mixed simulation result remains open for device/JIT/GC/driver investigation.

Checks: smoke PASS; `b02e42c` EQUIVALENT, digest `1db105cf94086246`; 58 response contracts PASS; strict response graph/physics/SFX oracle `2c6d934cd02ab294`; ownership and GPU lifecycle tests PASS; recorder alignment/bounds/storage tests PASS; earlier repeated draw equivalence PASS; CODEMAP and whitespace clean. Fixed-step whole-game comparisons preserve exact actor/resource/link signatures across all measured and retained warm-up executions (571 brains, 3,779 links).

Review needs outside the edited lane: cache/hint run-start visible-size readbacks in neon-art.js if useful; inspect separate HUD allocation/raster work and its unconditional BMR-owned cell; keep the legacy failed-link sound trigger policy under Claude ownership. No after-warm-up pixel readbacks were observed, and the literal ReadPixels warning was not reproduced in this runtime. No terrain.js, neon-art.js, live-interface.js, GAME.art/terrain/sfx, card, audio, version or deploy changes.

Evidence and all pair/range details: [audit](https://github.com/rhope-ops/no-more-beyond/blob/gpt/7-frame-spikes/docs/audit/frame-spikes.md), [performance](https://github.com/rhope-ops/no-more-beyond/blob/gpt/7-frame-spikes/docs/audit/frame-spikes-performance.md), [canonical observations](https://github.com/rhope-ops/no-more-beyond/blob/gpt/7-frame-spikes/docs/audit/frame-spikes-final-bench.json), [fixed-step observations](https://github.com/rhope-ops/no-more-beyond/blob/gpt/7-frame-spikes/docs/audit/frame-spikes-fixed-sim.json).

Reusable diagnostics follow main's new Tools-first rule: tools/bench_pairs.py, tools/simprof.py and canonical allocation/readback flags on tools/drawprof.py; registered in AGENTS.md. Environment recorded by the observations: Python 3.12, Playwright 1.62, Chromium 154 + SwiftShader. Headless results are code diagnostics, not the Administrator's device FPS. The Administrator's Shift+B/Shift+P on this branch/build remains the hardware check. Block 1 continues on a separate dependent branch; no merge or deployment requested here.

## Main integration after the recorded matrix

Normal merges include main `6dd608c` (PR #16): population-based fixed bench zoom, terrain-bake settling and COPY RESULTS are retained. Spike/GPU reset now occurs exactly when the settled measurement starts; minus-one BMR ownership and all result fields remain. The 12 observations above predate this upstream measurement change and retain their source fingerprints; they are historical comparisons, not a rerun at the new zoom. This draft does not claim the mixed regression resolved. Post-merge smoke and a single BMR harness validation are recorded separately. Version 53 and main cache tags are inherited from main; GPT did not author a version bump.
