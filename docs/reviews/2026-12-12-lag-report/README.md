# Lag and bug report: live game v2.2.0-m25 (TOP PRIORITY, not fixed yet)

- Asked by: the Administrator, 2026-12-11 20:51 CST (via the NMB chat): "The live game page (v2.2.0-m25) is unplayably laggy, with tons of glitches and bugs. Make this top priority."
- Full request: find the causes in the code and with a headless play run (frame time, steps per second, console errors, a few scripted minutes of play at 2560x1440); add an on-screen debug readout (FPS, frame and sim ms, renderer and GPU name, error count) so the next load reports what happened; fix what you find; pass the fixes through a fresh review and a headless play run; republish the game artifact; list every bug found and fixed.
- Status 2026-12-11 20:56 CST: baseline measured (below). No fix, no readout, no PR yet. The session stopped here at the Administrator's request (budget).

## Baseline play run (main 8d5a366, 2026-12-11 20:50 CST)

Command: `python3 docs/reviews/2026-12-12-lag-report/play.py <repo root> 180 base.json` (serves the repo, opens `/v2.html` in headless Chromium at 2560x1440, DPR 1, runs 6 phases of about 30 s). Raw output: `base-run.json` in this folder.
It wraps `engine.step` and `renderer.draw` on the instance to time them, and counts rAF frame intervals.

| Phase | FPS | Frame ms p50 / p95 / max | renderer.draw ms p50 / p95 | sim ms per frame p50 / p95 | Sim steps/s | Game phase | Open modals |
|---|---|---|---|---|---|---|---|
| boot idle | 1.4 | 700 / 750 / 750 | 0.7 / 1.4 | 0.0 / 0.1 | 0.7 | intro | radial |
| play 1x | 1.4 | 700 / 783 / 967 | 0.7 / 1.1 | 0.0 / 0.0 | 0.7 | intro | radial |
| play 4x | 1.2 | 783 / 967 / 967 | 0.8 / 3.2 | 0.0 / 0.0 | 0.1 | contemplation | radial, modalDirective |
| 4x pan + zoom | 1.2 | 800 / 1083 / 1233 | 0.8 / 1.6 | 0.0 / 0.0 | 0.0 | contemplation | radial, modalDirective |
| 8x (setSpeed(8) stayed 4) | 1.3 | 783 / 867 / 883 | 0.6 / 1.1 | 0.0 / 0.0 | 0.0 | contemplation | radial, modalDirective |
| 1x + clicks | 1.4 | 700 / 950 / 1117 | 0.7 / 1.3 | 0.0 / 0.2 | 0.5 | contemplation | radial |

- Page errors: 0. Console: 4 warnings "GPU stall due to ReadPixels"; the game source has no readPixels call (`grep -rn readPixels src/` = 0), so they are probably from the harness screenshot (confidence: medium).
- WebGL: SwiftShader (software GL). The game picked hardware tier Low (cap 16,384), probes 29.
- LIMIT: headless uses software GL, so absolute frame times are not the Administrator's real frame times. The facts that hold on any machine: the JS in `renderer.draw` and `engine.step` costs < 1 ms per frame, so the 700 ms frames are GPU or other main-thread work; and the sim-rate defect below.

## Suspected causes (guesses until each is measured; confidence in brackets)

1. **Sim runs in slow motion when FPS is low (high, code-read + numbers).** `src/main.js` frame(): `rawDt = Math.min(0.05, ...)`. At 1.4 FPS a frame adds only 0.05 s of game time, so 1x runs at 0.7 steps/s instead of 10 (7% speed). Below 20 FPS the whole game slows. Fix idea: cap rawDt higher (for example 0.25 s) and let `planSimSteps` (max 4 steps per frame, remainder dropped) bound the work; check that the R27 step tests and A45/parity numbers still hold.
2. **GPU or full-screen fill cost at 2560x1440 (medium).** Full-screen passes: R67 skybox triangle, planet `PLANET_FS` (fog, terr, lens textures, biomes, day/night), atmosphere shell, HUD 2D canvas at full size. Measure first: run play.py at 1280x720 and 2560x1440 and compare; try a render-scale option (draw the WebGL canvas at 0.5–0.75 scale on large screens and upscale) and per-pass timing with `EXT_disjoint_timer_query_webgl2` on a real GPU.
3. **Other main-thread work per frame outside renderer.draw (medium).** The HUD block in frame() writes innerHTML for probes/explored/crust every HUD tick and runs `document.querySelectorAll('[data-alt]')`; the 2D HUD overlay `_drawHudOverlay` and `_drawEquatorialLimbPulses` draw on a 2560x1440 canvas. Measure with a Performance trace (`page.context.tracing` or CDP Profiler) before changing anything.
4. **The intro and the radial menu stay open (high, seen in the run).** After Escape x3 and a click on the first dialog button, the game stayed in phase `intro` with the `radial` menu open for 60 s; then `modalDirective` blocked the sim (0 steps/s). Either the play script does not find the real Begin control, or the start flow has a bug. Check the start flow by hand in the headless page (screenshot each step).
5. **setSpeed(8) is clamped to 4 (low; may be by design).** Check `GAME.pacing` speed list and the UI.

## Next steps (in order)

1. Make play.py start a real game: find the Begin / directive controls in `v2.html`, close the radial, choose a directive, and assert phase `accumulation` before the timed phases. Add a 1280x720 run.
2. Add the debug readout: always on for now (toggle key, saved in localStorage): FPS, frame ms p50/p95, sim ms, sim steps/s, renderer and GPU name (`WEBGL_debug_renderer_info`), hardware tier and cap, count of errors (window `error` + `unhandledrejection`), game version. The renderer already has an F9-style profiler (`renderer.showProfiler`, `src/renderer.js` about line 5290–5350, toggled in `src/main.js` about line 2118): extend it, do not add a second one.
3. Fix cause 1, measure; then causes 2–5 by measurement.
4. Tests: a unit test for the dt cap (sim keeps 10 steps/s at 1x when FPS is 5); keep `tests/live_loop.test.mjs` green; `scripts/check.sh`; play.py before/after numbers in the PR.
5. Fresh review (nmb-reviewer, 0 MAJOR), merge, rebuild the bundle (`python3 tools/build_v2_bundle.py`), republish the game artifact (deliver skill), read it back, headless-check it, and list every bug found and fixed for the Administrator.
