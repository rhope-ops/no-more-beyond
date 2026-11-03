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

Pending: minus-one arsenal ownership scenarios and nonblocking optional swarm GPU timer queries.

## Task 3

Pending: profile and optimize mixed-family simulation while preserving exact behavior.
