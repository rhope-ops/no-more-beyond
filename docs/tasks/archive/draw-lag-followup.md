# Draw-lag follow-up (GPT, Block 7 pulled forward) — Nov 3

Branch: `gpt/7-frame-spikes` → PR. Allowed files: everything in the GPT lane plus `bench.js`, `performance.js`, `tools/bench.py`, `bench/**`, new files under `tests/perf/` and `docs/audit/`. Do not edit `terrain.js`, `neon-art.js`, `live-interface.js` (Chrono look) or `GAME.art`/`GAME.terrain`/`GAME.sfx`: write needs there in the PR description.

## What is already known (don't re-investigate)
- **PR #13's "+21% drawMs" was a bench race**, not a regression: terrain warm-up had baked 3 of 39 chunks when the measurement began. After warm-up both trees draw ground in 1.32–1.33 ms. Fixed in `d234560`: `bench.js` now waits for `NMBLoad.after(['probes','terrain','terrain-detail'])`. PR #13 is merged (`cac3ac7`); its skills diff was main's Acquisition label and the cards crash was the reference containing the `ifp` bug.
- Claude fixed (v53, `d234560`): terrain flicker (no whole-floor LOD switch), Hierarch eye-halo + external-NVN overlays baked to stamps, cached `rgba()` strings, cached Chrono vignette.
- New scenario `mixed-4000` (Shift+5): every non-boss family, ~3% elites, ~0.5% primes, all weapons. Headless vs `bmr-4000`: **simMs 9.3 → 12.6 (+36%)**, drawMs 3.9 → 7.0.

## The Administrator's real device (v52, 2560×1263 @1.5×, 144 Hz)
| scenario | fps | p95 | sim | draw |
|---|---|---|---|---|
| swarm-1500 | 100.2 | 41.66 | 0.46 | 7.22 |
| swarm-4000 | 94.1 | 41.66 | 1.41 | 7.33 |
| bmr-4000 | 104 | 41.66 | 1.21 | 6.94 |
| arsenal-4000 | 33.3 | 48.62 | 1.81 | **25.72** |

## Tasks (in order; one checked commit each)
1. [x] **Frame-spike attribution.** p95 = 41.66 ms = exactly 6 refreshes at 144 Hz in every scenario, even idle, so about 1 frame in 20 hitches. Add a bounded spike recorder (ring buffer, no per-frame allocation) that, for frames over 20 ms, records which phase overran: sim, draw (per top-level `draw*`), or neither (GC/compositor/GPU). Show it in the Shift+P snapshot and the bench results (`spikes` field). Leads: headless console shows `GPU stall due to ReadPixels` (find any runtime `getImageData`/`readPixels`/`toDataURL` on a GPU canvas after load); allocation per frame (closures, arrays, template strings) causing GC.
2. [x] **Arsenal draw attribution.** `arsenal-4000` draws 3.7× `bmr-4000` on the device but not headless (GPU/raster-side). Add bench scenarios that own all weapons minus one (`arsenal-no-<code>`, six ids, keyboard not required) so the Administrator can find which weapon's drawing costs the ~19 ms. If WebGL2 `EXT_disjoint_timer_query_webgl2` is available, add GPU ms for the swarm pass to the bench row. Don't change any weapon look; list candidates.
3. [x] **mixed-4000 simulation +36%.** Profile `system-response.js` / Conclave / Hierarch links (≈3,400 links across 571 Hierarchs in this scenario) and spatial queries. Keep behaviour identical (`tools/equiv.py --ref b02e42c` must stay EQUIVALENT); bound or cache the hot path.
4. Then resume Block 1.

## Checks
`python3 tools/smoke.py`; `python3 tools/equiv.py --ref b02e42c`; `python3 tools/bench.py bmr-4000` and `mixed-4000`, 3 alternating pairs vs `main`, `--jobs 1`. Headless numbers are code-change comparisons only; the Administrator's Shift+B is the real check.


Implementation/check disposition (GPT): tasks 1–3 have checked commits; task 3 preserves behavior and reduces isolated state-identical simulation by 21.2%. **Canonical mixed sim mean is +8.6%, so the end-to-end premium is not demonstrated reduced and remains open for review/device profiling.** Full pairs and all unfavorable/prototype samples: `docs/audit/frame-spikes-performance.md`. No claim of a whole-frame/device speedup. The PR remains a review candidate; Block 1 proceeds on its own dependent branch.
