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
- Final smoke, equivalence, draw comparison and BMR CPU observations: pending.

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
