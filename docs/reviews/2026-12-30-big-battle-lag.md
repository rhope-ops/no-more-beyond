# Big battle lag removal (2026-12-30)

## Built
- `previews/westerlund/big-stage.js`: `warm()` builds all full and light programs at 8x8 with hidden canvas before `"Calling in the ships"` ends (priming nested render-state lights twice before the shadow pass, keeping warm-up materials in `kept` and pinning programs across `F.remove()` and 2nd battles, clearing the shadow map and all temporary ships/effects/host state, flushing before return, and disposing on `free()`); `step()`/`frame()` mute sun shadow intensity for 1 frame on dark-to-lit transitions then force renewal; `govern()` allows at most 1 step down and 0 steps up in fights (`!m.free && !war.over`), deferring other steps until free flight or battle end.
- `previews/westerlund/big-page.js`: splits `"Calling in the ships"` progress across ship loading (0-70%) and warm-up (70-100%).
- `previews/westerlund/big-warm.test.mjs` (+ `CODEMAP.md`): tests warm-up, 3-Fleet sharing, shader-cache retention across 2 battles, fight-safe keeper, and cold-vs-warmed Fleet/War/RNG parity. No changes needed in `fleet-draw.js` or `fx-kit.js`.

## Measurements (headless software WebGL, 120 s each, seed=5, 33 ms step clock)
| Run | Progs after (B->A) | Load s (B->A) | Mid ms (B->A) | p95 ms (B->A) | p99 / Worst ms (B->A) |
|---|---:|---:|---:|---:|---:|
| sq 1366 g0 | 48->0 | 29.1->64.3 | 5267->2477 | 9553->3872 | 61579->5616 |
| sq 1366 g4 | 42->0 | 19.7->69.4 | 1705->1149 | 3348->2134 | 48400->2286 |
| sq 1366 gov | 47->0 | 13.0->68.3 | 2062->1734 | 3365->3142 | 38464->3405 |
| fl 1366 g0 | 48->0 | 13.6->61.4 | 2204->1938 | 3664->3311 | 39886->3601 |
| fl 1366 g4 | 44->0 | 13.6->60.0 | 883->750 | 2365->2007 | 37466->2442 |
| fl 1366 gov | 47->0 | 13.3->61.1 | 1691->1622 | 3581->2891 | 38233->3468 |
| sq 2560 g0 | 49->0 | 13.1->61.0 | 6738->6039 | 17995->16382 | 40102->16617 |
| sq 2560 g4 | 42->0 | 13.3->61.0 | 4153->3669 | 13326->11853 | 37255->12777 |
| sq 2560 gov | 49->0 | 12.9->62.2 | 5001->3379 | 15823->16248 | 41687->16288 |
| fl 2560 g0 | 49->0 | 12.7->61.6 | 5665->5296 | 16384->14601 | 40127->16719 |
| fl 2560 g4 | 44->0 | 22.1->60.7 | 2692->1426 | 14078->11732 | 37046->14369 |
| fl 2560 gov | 49->0 | 12.9->61.6 | 4183->3549 | 15982->14041 | 41018->16113 |
| 2nd battle | 4->0 | 0.14->0.11 | 1359->1276 | 1499->1358 | 157492->147408 (pre-click queue flush) |

- Keeper in `gov` runs: the harness advances the game clock by 33 ms per step (while recording real render time), so `govern(33)` acted in all four `gov` runs (`gives` stepped `1->2->3->1`, full to light and back) with 0 programs built; a 3-Fleet worker check (`threads=3`) also stepped `0->4->0` with 0 programs built.
- Visual scenes (`way`, `first`, `lost`, `broken`, `map`): inspected before/after; `way`, `first`, `map` are bit-identical, `broken` (0.001%) and `lost` (0.006%) show no visible difference.

## Review findings & checks
- Review 1 (`c28a6124`, 0 MAJOR, 4 MINOR): (1) `fell.n` stuck at last `GIVES` step in free flight -> fixed & tested; (2) deferred step-down not cleared on fast frames (`m < 17.2`) -> fixed & tested; (3) warm-up shadow map left uncleared and `shadowWait` skipped full `every` interval -> cleared shadow map, muted `sun.shadow.intensity` for 1 frame then forced renewal; (4) test lacked `start()`/`frame()`/2nd battle and shader-cache eviction model -> added both.
- Review 2 (`46ea202a`, 0 MAJOR, 2 MINOR): (1) report did not show that `govern()` actually stepped in `gov` runs -> documented the 33 ms step clock and `1->2->3->1` transitions above; (2) same-seed test did not compare warmed vs cold `Fleet` state or check `Math.random` calls -> updated `big-warm.test.mjs` to assert 0 game-code `Math.random` calls during `warm()` and compare cold vs warmed `War`, `Fleet` (ids/cells/damage/pieces), and `rn()`.
- Passed on this commit: `big-warm.test.mjs` (3/3 pass; 3/3 fail on base), `big.test.mjs` (22/22), `tools/check.py --lint`, `scripts/check_content.py --all`.

## Not run & not proved
- Hardware GPU runs did not run (no GPU device in this environment; software WebGL only). Real-GPU frame timings and the <= 5 s real-GPU load budget are not proved; in software WebGL, moving the planet/moon cubemap bake from frame 1 into `warm()` raised load by ~35-55 s while cutting worst frame times by 2.4x-21x.
- After Review 1 minor fixes, `sq 1366 gov`, visual scenes, and 2nd battle re-ran in browser (0 programs); the other 11 full 120 s runs ran on `c28a6124` (same warm-up path).
