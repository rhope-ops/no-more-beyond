# v54 on the Administrator's device (Shift+B, 2026-11-04)

Chrome, 2272×1311 CSS px at 1.5× (≈3408×1966 rendered, 6.7 MP per full-screen layer), 144 Hz (frame budget 6.94 ms).
Raw panel output is in the Nov 4 chat; numbers below are derived from it and from `bench.js` / `performance.js`.

## Conclusions

1. **The game's own CPU work is not what limits frame rate.** sim + draw is 1.2–3.5 ms in 9 of 11 rows (18–50% of the 6.94 ms budget), GPU swarm pass 0.11–0.33 ms, HUD 0.32–0.49 ms. Yet `swarm-1500` — no weapons, fewest enemies — averages 11.17 ms per frame (89.5 FPS). ≈9.9 ms per frame is unmeasured: compositing, Canvas 2D rasterization, SVG filters or GPU work outside the timed swarm pass.
2. **Regression vs v40 on the same machine: swarm-1500 144 → 89.5 FPS (−38%)**, while p95 doubled 6.96 → 14.1 ms. Caveat: v40 ran at zoom 2.35 and v54 at 1.75 (see `bench/README.md` "Camera"), so the view is not identical; but the scene got cheaper for the CPU, not dearer.
3. **Frames are bimodal: 144 Hz or 72 Hz.** p95 ≈ 14 ms = two refreshes. 89.5 FPS means ≈61% of frames miss a vsync ((11.17 − 6.94) / 6.95). The browser falls to half rate whenever a frame's compositor/GPU work slightly exceeds 6.94 ms. Small changes in unmeasured work flip whole runs between ≈90 and ≈140 FPS: `swarm-4000` 142.2 vs `swarm-1500` 89.5 with 2.7× fewer enemies.
4. **Suspects (unproven; none can be ranked from this data):**
   - The SVG HUD (`#native-hud`) with `feGaussianBlur` filters (`bar-glow`, `text-glow`, `text-pulse`): any per-frame change re-rasterizes the filtered region at 1.5×.
   - GPU rasterization of Canvas 2D work on `#floor` and `#c` (terrain chunk `drawImage`s, glows, `shadowBlur`). `drawMs` times only the JS calls; the raster cost lands in the unmeasured part.
   - Three always-visible full-resolution layers (`#floor`, `#swarm`, `#c`) plus the CSS Chrono `filter` on `#floor`/`#swarm`.
   - Less likely: the v54 `#artillery` WebGL2 canvas. It is `visibility:hidden` while no barrage is live (`hideArtilleryGPU`, `system-world.js:308`), so it should not composite in `swarm-1500`; it does add a second WebGL context.
   - Against "more terrain on screen" as the cause: `swarm-4000` shows more area (zoom 1.25) than `swarm-1500` (1.75) and ran faster.
5. **Two rows are invalid.** `arsenal-no-drn` (94.4 FPS, p95 7.1 ms) and `arsenal-no-clr` (40.5 FPS, p95 7.1 ms): mean frame time far exceeds p95, so a few frames lasted hundreds of ms (no-clr: the slowest 5% average ≥ 360 ms). Quality also dropped to 90% / 80%, so adaptive resolution moved before the window froze it. Likely tab focus or a long stall. Discard both; rerun.
6. **The spike counter disagrees with the frame list.** `swarm-1500` reports 232 spikes > 20 ms, but p99 = 15.3 ms allows at most ≈13 frames above 15.3 ms in ≈1,340 frames. `perfFrameBegin` reads the game loop's `rawDt` while `bench.js` uses rAF timestamps; one of them is wrong (clamped dt, double counting, or chrono/logic-tick time). Spike counts (and the "none" attribution) can't be used until this is fixed.
7. **`mixed-4000` is the only near-CPU-bound row:** sim + draw 6.56 ms = 94% of budget, p99 24 ms, and 16 terrain bakes fell inside the window (contaminated). `swarm-4000` and `arsenal-no-blk` also baked 3–4 chunks in-window.
8. **Leave-one-out can't attribute cost yet.** Against `arsenal-4000` 90.4 FPS: no-blk +16%, no-slc +48%, no-swp −5%, no-nam −1%. With a bimodal 72/144 cadence and one sample each, a +48% jump is one run landing on the fast mode. SLC is a candidate, not a finding. Repeat each 3× after the fixes below.

## What to do (tasks T04–T06 in `docs/tasks/master-plan.md`)

- Bench validity (GPT): print `worstMs` and the share of frames at 1/2/3+ refreshes; mark a row INVALID when mean > 1.5 × p95, quality changed, or the tab lost focus; reconcile the spike counter with the rAF list; fail the row on bakes in window.
- Layer A/B (GPT build, the Administrator run): `#bench&off=hudfx,hud,floor,c,chrono,artillery` flags that hide or simplify one layer at a time, run as a single Shift+B pass of `swarm-1500` per flag. The flag that moves `swarm-1500` from ≈90 to ≈144 names the cause. Also capture one Chrome Performance trace (GPU + Compositor tracks) during `swarm-1500`.
- Then fix the named layer (e.g. HUD glows into a cached bitmap, or terrain composed into fewer, larger draws).
