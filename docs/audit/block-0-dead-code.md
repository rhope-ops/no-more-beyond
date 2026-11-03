# Block 0.3 dead-code and module sweep

Only functions proven unreferenced, overwritten before initialization, or empty
were retired. Current gameplay owners and renderer/fallback outputs remain.
All classic root scripts are loaded by `index.html`; the removed source files
form the one orphaned root module group described below. Media, historical
archives, authoring tools and Claude's preview sources are retained.

## Overwritten declarations

The script load order is synchronous. Each earlier declaration below is
replaced before the inline core runs installers; no top-level capture retains
the older body. The actual last-loaded definition is unchanged:

| Earlier declaration removed | Live owner retained |
|---|---|
| `ring.js: buildRingFinale` | `system-bosses.js` |
| `convergence.js: updateConvergenceAutos` | `system-combat.js` |
| `convergence-enemies.js: updateConvergenceWorld` | `system-world.js` |
| `memory.js: memoryStatus` | `system-saves.js` |
| `weapon-slc.js: dashTarget` | inline core in `index.html` |

The older SLC function was already shadowed; removing it does not implement or
change destination validation. That behavior remains Block 3.1 work.

## Empty hooks

Removed six empty declarations plus nine no-effect call sites:
`drawAutoDrone`, `drawConvergenceDronePreview`, `drawSpireWear`,
`updateDistantHives`, `updateSpireHulls`, `ringManualCast`.
Arguments were literals or the existing `dt` value, with no discarded effects.
The large-collision regression's obsolete no-op stubs were removed; its actual
factory, collision, double-hit, pooling and grid-membership assertions remain.

## Recursive unreferenced sweep

`tools/deadcode.py unreferenced` removed the following after those roots were
retired:

```
removed function convergence-art.js: buildConvergenceProbeAtlas (976 chars)
removed function drafting.js: siegeRankLimit (184 chars)
removed function moon.js: denseNamTarget (914 chars)
removed function sculpt.js: drawNaturalSpires (1088 chars)
removed function system-world.js: spawnConvergenceFormation (50 chars)
removed function system-world.js: artilleryReach (207 chars)
removed function weapon-swp.js: triggerAutoSweep (644 chars)
```

The scanner now includes benchmark and card-art consumers in its reference
source. Previously excluding `bench.js` caused its live nested `setup` and
`percentile` callbacks to be falsely reported unreferenced. Neither was removed.
Protected Claude-lane files were not sweep targets.

## Orphaned module group

No production, preview, test or authoring loader imports `live-hud.mjs`; its
three dependency modules have no consumers outside that orphaned group. The
current HUD has already moved to `hud-ring.js`. Removed:

| File | Bytes |
|---|---|
| `live-hud.mjs` | 25123 |
| `hud-model.mjs` | 6175 |
| `hud-visuals.mjs` | 3652 |
| `dilation-model.mjs` | 8155 |

`tools/codemap.py` now discovers the actual relative ES-module imports from the
loaded scripts instead of hard-coding the obsolete SVG HUD group. This keeps
the music module dependencies listed without changing any music code. Current
art fallback builders, generated card-copy providers, and schema-refund data
remain as documented in the retained-boundary audit.

## Validation

- 18 root declarations removed (five shadowed, six empty, seven recursively
  unreferenced); four orphaned modules removed, totaling 43,105 bytes.
- Final unreferenced rescan: zero removals. Layers report: zero removable dead
  globals; five dynamic/art/UI aliases explicitly retained as unsafe.
- Direct SMOKE PASS; `tools/equiv.py --ref b02e42c` EQUIVALENT, both digests
  `1db105cf94086246`.
- Actual giant/BMR collision fixture: two stable runs in each tree, equivalent
  digest `916f1b8c07c40f4c` against `c64de69`; all assertions retained.
- Save read/write/refund traces: all 12 fixtures equivalent to `c64de69`,
  digest `bb689f20cb80d872`.
- CODEMAP discovers the five actual imported music modules and regenerates
  identically on a second run. Diff check clean.
