# T05 compositor layer A/B flags

Branch: `gpt/T05-layer-ab`, created from main `9951349`. T04 PR #26 is
merged as a dependency so every layer uses its validity and retry checks.
No design values or art defaults changed.

## Behavior

`#bench=layers`, or Shift+B → LAYERS, runs seven swarm-1500 rows: baseline,
then `hudfx`, `hud`, `floor`, `c`, `chrono`, `artillery`. Each setup resets the
scene seed. Each row uses the normal warm-up/settling and 15-second measurement;
one invalid attempt is retried and both attempts remain in copied text/JSON.
An individual `#bench=swarm-1500&off=<flag>` also works. The CLI accepts `--off`.

Benchmark setup now resets RNG for each scene/retry; older reports used a
cumulative seed. CPU samples across that change are observations, not an
identical-state speedup measurement.

The exclusions use CSS, leaving simulation and draw calls running. This isolates
presentation/compositing exclusions rather than claiming to remove drawing CPU.
The HUD filter override covers later SVG nodes; the Chrono override wins over
later inline filter writes. Ordinary play never installs the style or bench RNG.

## Checks

- Starting-main smoke: PASS.
- `node tests/perf/bench_validity.cjs`, `spikes.cjs`, `gpu_timer.cjs`: PASS.
- `python3 tests/perf/bench_layers.py`: PASS, seven VALID first attempts, 1,500 probes each, zero page errors; raw
  observations in `T05-layers.json`. Includes individual URL flags, late HUD
  nodes, Chrono inline writes, ordinary-play isolation and the Shift+B chooser.
- Before the final main merge: smoke PASS; basic equivalence vs `9951349`
  EQUIVALENT (`044828a6cb938da1`); draw equivalence EQUIVALENT
  (`0733433d47101758`, one observation per tree).
- Final main merge: `412285d` (upstream T11 HUD fix). Post-merge checks and
  serial BMR CPU observations follow below. Post-merge smoke PASS; basic
  equivalence vs `412285d` EQUIVALENT (`044828a6cb938da1`); draw equivalence
  EQUIVALENT (`0733433d47101758`, one observation per tree). The seven-row raw pass above predates
  that upstream HUD update; it is functional evidence, not a device baseline.

## Candidates for T06 (no cause selected)

- SVG HUD filtering: compare `hudfx` and `hud` against baseline.
- Floor or main-effects canvas raster/compositing: compare `floor` and `c`.
- Chrono CSS filtering: compare `chrono` during aiming, in addition to the idle
  pass. Idle swarm may have no active filter; a null result does not clear it.
- Artillery canvas/layer: compare `artillery` during a barrage. Idle swarm may
  have no artillery pixels; a null result does not clear it.

Keep browser, viewport, zoom and foreground focus constant. Retain invalid rows
but exclude them from comparisons. Capture one Chrome trace spanning the actual
lag/aim/barrage states; Claude identifies the cause and writes a separate fix
brief. Headless SwiftShader observations verify the harness, not device GPU cost.

## Serial BMR CPU observations after the T11 merge

Same 1280×720 headless Chromium/SwiftShader environment, jobs=1; reference
`f46c36a` = main `412285d` plus T04, then working tree `d307429` with T05.
Raw samples: `bench/results/T05-before-v54.json` and `T05-after-v54.json`.

| Sample | Validity | simMs | drawMs | Terrain bakes | Page errors |
|---|---|---:|---:|---:|---:|
| Before | VALID, attempt 1 | 7.76 | 7.18 | 0 | 0 |
| After | VALID, attempt 1 | 7.89 | 7.90 | 0 | 0 |

Sim +1.7%, draw +10.0%: within the README's stated sim/draw noise bands.
This is one serial pair and setup RNG now resets, so it establishes neither
an identical-state speedup nor a device FPS result. No per-frame game code
was added by T05. Both complete raw reports are retained.
