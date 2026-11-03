# Frame spikes and draw-lag follow-up

Branch `gpt/7-frame-spikes`, base main `0a9946c`. PR #13's terrain warm-up race is resolved on main; this work does not reopen it.

## Task 1: bounded frame-spike recorder

A 128-record typed-array ring records accepted game-frame intervals over 20 ms. Each interval is paired with the **preceding** frame's CPU work. The recorder times 38 direct draw calls in their owner, reuses fixed storage, and names sim, the dominant timed draw call, draw work outside those calls, or `none`. Several short CPU phases can jointly exceed budget; the dominant phase is reported in that case. `none` means unmeasured work, GC, compositor, GPU or scheduling are candidates, not a proven cause. The separate HUD animation callback is outside the main frame's measured CPU work.

Shift+P/F4 shows the counts, eight recent records and draw-phase means. It uses the existing recorder rather than installing temporary function wrappers. Canonical bench rows include `spikes`; recording resets at the measurement boundary. Serialization allocates only on snapshot/result requests, never on the recorder's frame path. Buffer wrap and omitted history are explicit.

Checks: smoke PASS; `b02e42c` EQUIVALENT (`1db105cf94086246`); repeated draw comparison to `0a9946c` EQUIVALENT (`0733433d47101758`), both trees stable, seven phases, zero errors. `node tests/perf/spikes.cjs` covers preceding-frame attribution, sim/draw/none, uninstrumented draw work, wrap, storage identity, pause and reset.

Three alternating canonical BMR pairs, one browser job: mean simMs 13.603 → 12.850 (-5.5%); drawMs 5.573 → 5.383 (-3.4%). Samples vary in both directions, so this is not a causal speedup claim. Raw pairs, all metadata and spike records: `frame-spikes-task1-bench.json`. The benchmark startup adapter is identical in both trees (queue 64, navigation 120 s); canonical 3 s warm-up + 15 s measurement remains unchanged. Runtime source fingerprint is asserted fixed.

Readback/allocations audit: `python3 tests/perf/observe.py --json docs/audit/frame-spikes-readbacks.json`. Test-only API hooks observed 26 `getImageData` calls during load and 26 during run-start warm-up, **zero during measurement**, and no JS `readPixels` or `toDataURL` calls. The literal ReadPixels console warning was not reproduced here. Traces identify terrain normalisation during load and `neon-art.js:visibleSize` from `buildProbeAtlas` during run start. These do not prove the real-device periodic hitch's cause.

Sampling includes collected allocations and adds overhead; its timings are not canonical benchmark evidence. Largest sampled stacks include `updateSiegeSwarm` (13.6 MB), iterator `next` (2.8 MB), `Math.hypot` (1.18 MB), `resolveRocksBase` (1.05 MB), HUD `drawBar` (0.95 MB) and HUD `stamp` (0.79 MB). Samples do not identify exact object types or establish a GC pause. Preserve these leads for mixed-response profiling and real-device spike reports. The recorder itself creates no objects, arrays, closures or strings per frame.

Restricted-file needs for Claude: review whether the atlas/visible-size readback can be cached across run start or created with appropriate readback context hints in `neon-art.js`; review sampled HUD allocations and its separately scheduled draw cost in `hud-ring.js`. No renderer/fidelity, terrain, Chrono, audio or restricted GAME settings were changed.

## Task 2

Implemented six scenarios: `arsenal-no-blk` (BMR), `arsenal-no-slc`, `arsenal-no-swp`, `arsenal-no-nam`, `arsenal-no-drn`, `arsenal-no-clr`. Shift+B includes them after the existing five scenarios. Each owns exactly the other five weapons, including removal of initially equipped BLK/SLC; excluding BMR also releases its held-fire input. This changes benchmark setup only, not weapon looks or live bindings.

Optional `EXT_disjoint_timer_query_webgl2` timing wraps the existing swarm pass. It is enabled only during a bench or Shift+P diagnostic, with four reused query objects, availability polling before reading, skipped samples when full, generation tags to reject late warm-up results, and invalidation on disjoint/loss. No `finish`, result wait, readPixels or per-frame query allocation. Unsupported/unavailable timing is null/n/a. Rows expose `gpuMs`, status/sample/disjoint metadata, actual owned/excluded weapons and HUD CPU cost from its separate RAF callback. Swarm GPU time does not measure weapon Canvas2D raster, terrain, HUD or compositor GPU time.

Checks: six real benchmark setup cases PASS (`frame-spikes-arsenal.json`), including no damage from excluded BMR; mock GPU lifecycle tests PASS; smoke PASS; `b02e42c` EQUIVALENT; repeated draw vs `7e0d1b5` EQUIVALENT, seven stable phases, no errors. An actual `arsenal-no-drn` export reports five expected owned weapons, WebGL2, 4,000 probes, quality 100%, GPU timing supported with 65 valid samples and zero disjoint events. Evidence: `bench/results/frame-spikes-arsenal-no-drn-v52.json`.

Three alternating mixed pairs vs `7e0d1b5`, jobs 1: simMs 22.653 → 23.200 (+2.4%), drawMs 10.030 → 11.033 (+10.0%). This diagnostic feature is not a speedup; retain the draw increase and noisy samples. Full observations: `frame-spikes-task2-bench.json`. Final task-3 verification will repeat both required scenarios on fixed final sources.

Real-device candidates (not conclusions): DRN passive orbit drawing, the independently animated HUD ability bar as ownership grows, and active CLR/NAM raster effects when those are actually triggered. No visual change was made. Tyler should compare the same Shift+B session's six minus-one rows with arsenal-4000, using phase, HUD and swarm-GPU data. New setups do not turn all manual abilities on, and removing BMR removes its workload; this is ownership attribution, not an earned-build or maximum-active-effects test.

## Task 3

Pending: profile and optimize mixed-family simulation while preserving exact behavior.
