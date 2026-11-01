# Rebuild readiness — October 31, 2026

Work in progress. Reference: `a47036f`; main documentation `5d6156f` merged. PR #8 remains stacked on `gpt/art-followups`.

## Save ownership checkpoint

`loadMeta` owns the base load, pre-Ring refund, audio migration, Memory refund, swarm settings and design migration in execution order. Six historical snapshots remain separate; the innermost parse alone marks read failure unavailable. The Ring refund helper was removed from `ring.js`. No schema, balance or refund formula changed.

`tests/rebuild/saves.py --ref a47036f` passes twelve fixtures, comparing every read, intermediate saved object, final state, availability and repeated load. Covers missing, malformed, primitive, partial, pre-Ring, schema 26/30/33, invalid fields, old audio and storage read/write failures. Failed writes cannot guarantee persisted idempotency; the fixture retries a successful write before checking repeat loads. Zero-rank materialization on reload is existing behavior, so the contract compares invested ranks. Trace digest `bb689f20cb80d872`.

Baseline: SMOKE PASS; 48 focused checks PASS. Save checkpoint: SMOKE PASS; deterministic digest `57434db69b158a82` equivalent to `a47036f`. Browser tests use headless Chromium with audio muted.

## Remaining

UI/world consolidation and startup assignments; justified legacy ownership and dead-code audit; representative profiling and allocation work; interaction/final validation; localhost and fractal verification. Card migration, balance policy, real-device/human acceptance and publication remain separate. No readiness claim yet.

## UI/world and legacy ownership checkpoint

The offer chain now renders base cards, conditionally adds free-redraw controls, then always applies editor copy and Xenoform faces. Banked levels preserve the 100-iteration guard, learning multiplier, bank update and healing order. The performance panel preserves visibility, force and quarter-second gates. Pause owns its settings/developer guards and play/pause transition.

Spire update/awakening and height move from the inline core to the world owner. Ridge/finale guards, one-time sizing, existing-hive boss hull decoration, opening argument, birth budgets and critical-alert admission remain in order. Terrain, style, wall radius and radius-drawing chains are folded. Card-screen rendering moves out of `ring.js`; card-text providers remain unchanged. `saveMeta` and save status move from `progression.js` into saves. Critical damage and manual-aim clock formulas become declarations in combat and live-interface; rank admission becomes a drafting declaration.

`deadcode.py unreferenced` removed `designHex` and `drawRelicSpires`; no callers were found. The tool mutates files, so these deletions receive the same smoke/equivalence checks as owner moves. Layer report finds zero removable dead global layers; five unsafe/art/UI aliases are retained. Focused suite: 51 PASS. Seven scenarios repeat-stable in both trees and equivalent to `a47036f`, basic digest `57434db69b158a82` unchanged. Post-deletion SMOKE PASS, basic EQUIVALENT and all twelve save traces match the baseline. Final broad checks follow the performance/defect work.

### Explicit retained structural work

| Item | Evidence and disposition |
|---|---|
| `update__base` plus OVR `update` | The core simulation has early returns for pause, landing, round transition and death. The outer clock deliberately performs NVN maintenance on the non-play path and uses `try/finally` to clear `liveOVR.ticking` on exceptions. Retain this simulation/clock boundary; flattening would obscure the clock contract. A future core-module split is independent of balance readiness. |
| `closestRelicLoot__base` | Uncached 3×3-grid search plus capacity fallback, behind a separate keyed/alive-entry cache. Retain the pure search/cache boundary; merging does not remove duplicate execution. |
| `buildProjected__base`, `buildPilotFrames` | Art fallback invoked only if the preferred procedural builder cannot supply frames. Retain pending explicit fallback/asset policy, not as dead production behavior. |
| Card copy / `ringCardDescription`, `compoundRows`, `convergenceCardRows` aliases | Live consumers in offers, card catalog and Xenoform rendering. Existing rendered-card equivalence passes. Claude's migration must determine final text and stat ownership; removing providers now would break copy paths. |
| Memory skill aliases and schema snapshots | `skillPath`, `skillPathCost`, `buySkill`, `canBuy`, reset/render/show aliases bind the live pyramid UI after legacy node snapshots. Snapshots are required for refunds. The skill scenario compares purchases, refunds and UI across both trees. Keep these API bindings until a separate tree/module migration; numeric legacy gains are not re-authored here. |
| Render/HUD aliases and captured fallbacks | `drawCompactPilot`, `drawGround`, `relicBeam`, `relicMuzzle`, `relicFallbackPilot`, `nvnDraw`, `fidelityDrawHud`, `fidelityLegacyHud`, `updateRingHUD` select current art or retain earlier fallback references during initialization. Layer analysis explicitly marks five globals unsafe for automatic retirement. Real-device visual acceptance remains separate; no relocation merely to reduce counts. |
| Remaining installer aliases | `addNabGem`, `beginUpgrade`, powerup callbacks, `enemyXP`, `crawlPose`, `siegeNamVolley` bind existing named owners. These are references, not additional function bodies or nested wrappers; their named targets remain authoritative. |
| Legacy module names | Ring arena/aura/geometry, Relic assets/loot, pressure level-bank/input, memory investment/tree UI and design permanent-node application remain coherent subsystems with live callers. Moving every function solely to eliminate historical filenames adds churn without removing competing ownership. Further splits require an independent module boundary or measured hot path. |

This closes the structural block through completed consolidation plus concrete deferrals. It does not claim all historical files can be deleted or every startup binding is a declaration.

## Confirmed walking escape defect

A solid rock at x=117 was missed by a walk from x=-3 to x=237 with a 1.5-second warning at base speed: it lies outside the starting grid bucket and does not overlap the destination. The existing checker considered only starting-cell rocks for the segment, so it advertised this blocked route as executable. The regression fails on `c6cc5ee` and passes with the fix. Walking candidates now check the segment against the live terrain list. This runs only during volley pocket selection, not once per enemy/frame. Dash retains its actual Interdict/arrival behavior; no warning, speed, resource or balance value changed.

Also added a live NAM manual-cast ledger check: three admitted cores pay once; automation rejection and full-pool rejection pay nothing. Validation recorded at the checkpoint.

Obstacle checkpoint: 53 focused checks PASS, SMOKE PASS, basic digest EQUIVALENT to `c6cc5ee`. The new obstacle contract intentionally differs from the old code; no claim of equivalence for that defect.
