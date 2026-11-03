# Block 0.3a: v52 unused bakes and script scanning

Base: `0bb52b1`, the cleanup branch after merging published main `71b79f0`.

Removed the 16 unused 128×128 `relicLensFrames` canvases and their source
readback, plus the 24 unused 256×256 `siegeHoleFrames` canvases and bake.
That eliminates 40 persistent canvases / 7,340,032 raw RGBA bytes (7 MiB),
excluding browser/GPU overhead. The unused `buildConvergenceProbeAtlas` function
was already removed in 0.3. Production no longer loads the obsolete probe atlas
or NAM bitmap; the siege preload counter derives from the remaining source list.
No live drawer, palette, terrain bake or version changed.

Retained assets with evidence:

- `art/probes-v29.webp`: consumed by the opening preview and its artifact builder.
- `art/ground-v28.webp`: consumed by the same preview/builder and `render_art.py`;
  additionally, `buildSiegeTerrain()` still produces `siegeExterior`, which
  `drawNeonGround()` draws outside the ring. Deleting it would change live visuals.

The obsolete probe-image callback also warmed the live probe/GPU caches.
Removing that side effect produced one extra CPU `fill` in menu/skills drawing.
The warm-up is preserved on window load, after installers and late tuning,
without fetching an unused image. The draw scenario must remain equivalent.

## Cleanup-tool regression

v52 added a short inline load-bar script before the gameplay core. Six cleanup
and mapping tools selected the first script, hiding gameplay consumers and
installers. `htmlscripts.py` selects the largest inline JavaScript block as the
core, preserves edit offsets, and supplies *all* inline JavaScript to dead-code
reference counting. External scripts and JSON data are excluded. Relative module
imports still appear in CODEMAP.

Three focused regressions failed before this correction: a real caller was
incorrectly removed from a temporary fixture, the installer walk was empty, and
CODEMAP omitted that installer. All four tests now pass, including an additional
edit-offset / script-type check. No tool is authorized to sweep Claude's art,
audio or generated-copy owners; the specifically named hole bake above is the
backlog's explicit exception.

## Visual evidence

`block-0-3a-before.png` and `block-0-3a-after.png` are native Playwright captures
of the same seeded 1280×720 scene: eight enemy types, a live NAM core and a NAM
burst, v52 terrain and HUD. Startup assets, fonts and sound loading complete
before capture. Gameplay and HUD clocks are held for comparison. Companion JSON
records cache counts, source fingerprints and page errors. The helper is retained
under `tests/cleanup/bake_visuals.py` for reproduction.

Visual result: byte-identical PNGs, SHA-256 `874af3de545aada8691a99615855f2ec737ca2c3b8f1d1d9fd7d06be3b99f300`.
Both captures have zero page errors; caches change 16/24 → 0/0.
Draw scenario: seven phases, two stable observations per tree;
`0bb52b1` and working both `aaa1ed4c1d7e20e9`, zero page errors.

The corrected scanner also found two newly orphaned v52 helpers:
`vectorTicks` and `relicConePath`. Both have no callers and were deleted;
live vector/CLR drawing remains in its owning functions.

Final direct smoke: SMOKE PASS (all six weapons deal damage; drafting OK).
`tools/equiv.py --ref b02e42c`: EQUIVALENT, both `1db105cf94086246`.
Concurrent startup caused a discarded smoke navigation timeout; the serial run
above passed with unchanged assertions and the existing 120-second allowance.
