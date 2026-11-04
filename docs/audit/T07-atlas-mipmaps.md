# T07 zoom aliasing: bounded atlas mipmaps

Branch `gpt/T07-atlas-mipmaps`, created from main `412285d`; updated through
`d56daa6` (SLC timer follow-up). Before/after renderer and performance samples
use `412285d`; the later main change only affects the HUD, hidden in atlas shots.

The old upload in `fidelity.js` minified with LINEAR and a two-pixel transparent
gutter. It had no mip chain. The new upload uses LINEAR_MIPMAP_LINEAR, generates
levels 0–3 on every upload, and caps TEXTURE_MAX_LEVEL at 3. Cells align to eight
pixels; sixteen transparent pixels on each side leave two clear texels at level
3. The capped chain keeps coarser levels from combining neighboring cells.

Source payloads remain at most 140 pixels, the old 144−4 limit. The current 64
unique frames still draw at 140×140 inside their cells; UVs cover only the
payload, not the padding. No changes to sprite art, anchors, world dimensions,
blend mode, hitboxes or simulation. Padding changes the current atlas from
1152×1152 to 1408×1408; RGBA8 storage including levels 0–3 grows from about
5.1 MiB to 10.0 MiB. Atlas dimensions remain bounded by min(driver limit, 4096).
Canvas fallback scaling enables smoothing with quality='high' inside its saved
context, leaving the existing density fallback shapes unchanged.

## Correctness

- Starting main smoke: PASS.
- `python3 tests/perf/atlas_mips.py`: PASS under real WebGL2/SwiftShader. 112
  readbacks of adversarial opaque red/green/blue cells at exact and fractional
  LODs 0–3, including UV boundaries: **zero foreign-color channels**. The same
  test with the old two-pixel gutter and mipmapping enabled reports **3,072
  contaminated channels**, proving the control detects bleeding. Empty samples
  are rejected. Rebuild replaces the old texture; context restoration regenerates
  the bounded chain. No WebGL/page errors. Actual Canvas drawImage observes high
  smoothing quality.
- Basic equivalence vs `412285d`: EQUIVALENT (`044828a6cb938da1`).
- Draw equivalence vs `412285d`: EQUIVALENT (`0733433d47101758`, one observation per tree).
- Pre-merge smoke: PASS. Latest-main integration check follows below.

## Screenshots

`tools/screens.py` gained `--atlas-zooms`, `--renderer`, `--root`, and `--tag`.
A seeded, frozen scene uses the actual swarm renderer on a neutral background.
The load indicator/HUD are hidden because the frozen RAF does not advance load
bar steps; this is a rendering fixture.
Columns are all eight current families; rows are normal, elite, giant, giant
elite. Positions stay fixed on screen so only sprite zoom changes. This is an
atlas contact sheet, not a combat/playability capture. No image postprocessing.

Before: main `412285d`; after: this branch. Both WebGL2 and forced Canvas at
2.35 / 1.75 / 1.25 / 0.42, native 1600×900 @1. PNGs and renderer metadata:
[`T07-atlas/`](T07-atlas/). All 16 source PNGs are linked in the PR.

Reproduce (use `--root /path/to/reference --tag before` for the comparison):

```sh
python3 tools/screens.py --atlas-zooms 2.35 1.75 1.25 0.42 --tag after --out docs/audit/T07-atlas
python3 tools/screens.py --renderer canvas --atlas-zooms 2.35 1.75 1.25 0.42 --tag after --out docs/audit/T07-atlas
```

## Design candidates

None needed for this rendering fix. Device acceptance of zoomed-out clarity and
GPU timing remains a measurement; no new art or balance choice was made.

## Performance gate: OPEN — native GPU check required before merge

`python3 tools/bench_pairs.py --ref 412285d --scenarios bmr-4000 --jobs 1 --json docs/audit/T07-bmr-pairs.json`
ran three serial alternating reference/current pairs with a stable source
fingerprint. Every sample is retained. No terrain bakes, quality changes or
page errors; no timer disjoint events. This environment uses SwiftShader and
has no `/dev/dri` hardware GPU.

| Pair | Main sim / draw ms | Candidate sim / draw ms | Main GPU query ms | Candidate GPU query ms |
|---|---|---|---:|---:|
| 1 | 7.16 / 7.35 | 9.13 / 8.05 | 81.78 | 120.08 |
| 2 | 7.76 / 7.54 | 9.06 / 10.27 | 89.26 | 115.00 |
| 3 | 9.17 / 7.48 | 7.82 / 6.59 | 88.92 | 117.73 |

Mean sim **8.03 → 8.67 ms (+8.0%)**; draw **7.46 → 8.30 ms (+11.4%)**.
The sim change exceeds the README's 5% noise threshold; it is unresolved.
Draw is within the stated 15% draw noise. Mean software GPU-query time
**86.65 → 117.60 ms (+35.7%)**, with non-overlapping observed ranges
81.78–89.26 / 115.00–120.08 ms. This is an unfavorable result, not noise and
not a hardware GPU prediction. The T07 “GPU ms within noise” criterion is
**not established**. Keep the PR draft until a native GPU comparison resolves it.

The current-main harness predates T04 validity fixes. Reference pair 1 has a
599.9 ms worst interval and candidate pair 3 has 583.3 ms; T04 would invalidate
those overall frame-time attempts. These remain visible in raw evidence. No
frame-FPS claim or filtered-sample improvement is made.

Remaining engineering candidates for investigation: software trilinear sampling
cost, padded texture/cache layout, and software-renderer CPU contention. None
is claimed as the cause. Do not lower sprite resolution or change the requested
filter to hide this result. For native measurement, compare main and this branch
at the same viewport/DPR/zoom with Shift+3 (BMR), keep the tab foreground, retain
GPU samples/disjoint counts and CPU timings, and inspect the four zoom steps.
Use T04's validity fixes when available. If the native increase persists, return
a renderer fix brief before merge/deploy. No game version bump or deploy here.

## Latest-main integration

Merged `d56daa6` normally. Post-merge smoke PASS (SLC RDY readout included).
Basic equivalence vs `d56daa6`: EQUIVALENT (`044828a6cb938da1`); draw
equivalence: EQUIVALENT (`0733433d47101758`, one observation per tree). Performance samples remain the
pre-integration renderer comparison above; no claim that the HUD follow-up
resolves the software GPU increase.
