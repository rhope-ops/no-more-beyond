# Rebuild readiness — October 31, 2026

Engineering readiness checkpoint. Reference: `a47036f`; main documentation `5d6156f` merged. PR #8 remains stacked on `gpt/art-followups`.

## Save ownership checkpoint

`loadMeta` owns the base load, pre-Ring refund, audio migration, Memory refund, swarm settings and design migration in execution order. Six historical snapshots remain separate; the innermost parse alone marks read failure unavailable. The Ring refund helper was removed from `ring.js`. No schema, balance or refund formula changed.

`tests/rebuild/saves.py --ref a47036f` passes twelve fixtures, comparing every read, intermediate saved object, final state, availability and repeated load. Covers missing, malformed, primitive, partial, pre-Ring, schema 26/30/33, invalid fields, old audio and storage read/write failures. Failed writes cannot guarantee persisted idempotency; the fixture retries a successful write before checking repeat loads. Zero-rank materialization on reload is existing behavior, so the contract compares invested ranks. Trace digest `bb689f20cb80d872`.

Baseline: SMOKE PASS; 48 focused checks PASS. Save checkpoint: SMOKE PASS; deterministic digest `57434db69b158a82` equivalent to `a47036f`. Browser tests use headless Chromium with audio muted.

## Acceptance

Both requested engineering blocks are complete through passing changes and the explicit evidence-based deferrals below. Ready for Claude review and balance/card migration work; human/device acceptance and publication are separate gates. No live artifact was published.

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

## Current-art performance and allocation review

Final code shares each artillery warning's identical fill/rim geometry: four Path2D objects instead of five per artillery draw, and one full-size hex build per warning instead of two. Fill/stroke order, colors, progress geometry, cell admission and impacts are unchanged. Six Canvas pixel comparisons (271 cells, warning and impact phases) exactly match `433a81d`.

`tests/rebuild/profile.py --ref 433a81d` alternates independent reference/current contexts twice per scene, 1280×720, WebGL2/SwiftShader, current art, 180 warmup + 600 measured 1/60-second ticks. Mixed scene: 600 enemies with ordinary melee, shields, snipers, brains and Batteries. Stress diagnostic: 4,000. All weapon paths are granted rank 3 Planetary; health/NVN are maintained for profiling. These are controlled workload fixtures, not earned-build balance, enemy capacity or player-device FPS. Cast totals, exact damage ledger, population bounds, peak hostile/link/core counts and clock match across all repeats and trees. See `rebuild/profile.json` for source fingerprints, CPU/allocation samples and exact scene populations/activity.

| Scene | Simulation before / after ms (two repeats) | Drawing before / after ms (two repeats) |
|---|---|---|
| Mixed | .912, 1.073 / 1.052, 1.065 | 1.062, 1.189 / 1.101, 1.042 |
| Stress | 6.753, 3.462 / 3.081, 3.469 | 3.186, 1.731 / 1.538, 1.578 |

The mixed mean simulation difference is +6.6%, above the nominal 5% noise guide, but pair differences oppose one another and the unchanged reference varies by 17.6%. The stress reference has a large first-run outlier. The final change contains no simulation edits. These samples do not establish a causal simulation regression or speedup; the ranges are preserved rather than hiding the outlier. Mixed drawing improves about 4.8% in the mean, within the documented ±15% drawing noise. No overall rendering speedup is claimed.

Sampled temporary bytes attributed to `drawConvergenceArtillery` fall from 11.08/12.72 MB to 9.70/10.52 MB in mixed combat (about 15% mean), but remain about 12.7 MB in stress. These are stochastic cumulative allocation estimates including collected objects, not retained heap or leak evidence. The enemy loop remains the largest sampled allocation attribution; arithmetic/native boxing cannot be assigned to a specific reusable object from that attribution alone. An experimental coordinate lookup table was rejected: it was faster in drawing but increased sampled temporary allocation, and is absent from final code.

Required `tools/bench.py bmr-4000` runs were executed twice before and twice after. Early before sim/draw: 4.74/.76 and 4.15/.68 ms; later after: 9.13/1.36 and 7.50/1.17. This prompted a new exact built-in comparison in reference/current/current/reference order, one reused muted browser and fresh contexts: reference 4.03/.65 and 4.81/.80; current 3.92/.65 and 3.93/.67. No regression is demonstrated by the contemporary alternating comparison. The earlier slow samples remain in `bench/results/rebuild-*-v48.json`. No simulation speedup is claimed. The v37 README baseline (15.08/3.84) comes from a different session/environment and cannot establish a percentage improvement. `rebuild/rifle-paired.json` preserves the full contemporary data.

### Performance dispositions

| Remaining proposal | Evidence and reason to defer |
|---|---|
| Pool hostile sniper, passive sniper/reflection projectiles | The mixed scene exercises ranged rounds; they do not dominate the sampled allocation list. Hostile/reflection admission has existing hard budgets; passive sniper has a timer/lifetime bound rather than a hard array cap. Adding cross-owner pool reset/recycle contracts without an isolated dominant allocation would add stale-hit/source-field risk. Reflection-heavy advanced-card tuning remains a separate controlled diagnostic after Claude's specialization migration. No leak or pooling speedup is claimed. |
| Pool NAM cores and sweep descriptors; replace bounded filter counters | Four core peaks are exercised and casts/damage repeat exactly. These admissions are cooldown-driven and small compared with per-enemy work. Current samples do not justify new cached-count invariants or more reset state. Keep existing hard runtime budgets; reconsider if advanced-card profiling isolates a material cost. |
| Scratch buffers for other ring queries | DRN already uses `drnScratch`; other queries may nest through damage/kill callbacks. A shared buffer could corrupt collision order. No additional safe caller dominates the current profile enough to justify that risk. |
| Dirty-only grid, enemy specialization, BMR broad phase | Grid/radius/boss-list and collision ordering contracts remain live. The current rifle and mixed samples show no stable new regression; these are larger independent optimizations requiring a separate equivalence experiment, not cleanup prerequisites. No gameplay limits changed. |
| Adaptive resolution and real-device draw fidelity | Current hysteresis cuts quality only below 58 FPS and recovers at 60 with CPU headroom. It does not cut quality to chase 144 Hz. Retuning needs fresh foreground real-device measurements under the approved 60 FPS floor; rejected capacity tests cannot supply them. Human warning/HUD/door clarity and compositor/GPU cost remain unaccepted. |

## Integration and final validation

- SMOKE PASS. Basic deterministic digest `57434db69b158a82`, EQUIVALENT to `433a81d`.
- 55 focused response/cleanup checks PASS, no page errors. Includes exact NAM reserve→fuel→detonation pickup→collection accounting, repeat non-duplication, payment/admission, Conclave recovery/takeover, artillery terrain/Interdict/contraction/overlap and committed-probe preservation, intelligence transitions, boss run-average behavior, alerts and live Spire gating.
- All seven broad scenarios repeat-stable in both trees and equivalent to `a47036f`: saves, skills, bosses, finale, cards, OVR and draw. This does not claim the new blocked-walk contract matches the defective old code; that has its own fail-before/pass-after evidence.
- Twelve save traces match every intermediate write and final state; six artillery warning/impact images are pixel-identical.
- Executable conformance checks: {'PASS': 76, 'MANUAL': 4}; no blocking checks/page errors. Four Force-limit policies remain explicitly MANUAL. Built/hard source-claim mapping remains {'MANUAL': 201, 'PASS': 59}; this broader manual inventory is not a set of automated passes. Retired limits were not restored. Generated historical design-rules reports were not overwritten.
- Early fractal: first playback 1533.5 ms, DOMContentLoaded 3618.9 ms with catalog delayed 1.5 seconds. Pause/resume, reduced motion and hidden-menu checks pass. These local timings do not guarantee deployed loading speed.
- Existing localhost playtest responds HTTP 200: http://127.0.0.1:61778/index.html. No visible browser was opened. All browser launches muted.

Normal-start scripted diagnostic (landing animation skipped, first earned offer selected, .1-second steps; no granted cards/invulnerability/refill): defeat at 84.9 simulated seconds, level 3, 164 kills, peak 544 enemies. NVN ledger: 100 initial + 31.85978479 collected − 75 spent = 56.85978479, error 0. No boss reached. Sparse/cold draw samples from this controller are not used for performance conclusions. The result does not establish human survivability or balance.

## Handoff gates

1. Claude reviews/merges PR #8 (still stacked on `gpt/art-followups`) and migrates cards using `docs/tasks/combat-card-migration.md`. Card source/generated text and all per-rank values are untouched here.
2. Balance decisions: Force-limit reconciliation, NAM/Tidal Lock/Delta P specialization wording/effects, provisional aggression/intelligence/boss warning/damage and emergence staging. O-39 remains exploratory. No invented rank tables or enemy caps.
3. Human/device acceptance: earned builds, warning/escape readability under clutter, boss grace/deadline, HUD/player/door art, audio and foreground 60 FPS with headroom. Scripted fixtures are not approval of these items.
4. Publication: Claude only, after review and acceptance. No release/version bump, Card Editor sync or live publication performed.

Remaining structural and performance items each have an explicit disposition above; none is silently counted as implemented. The rejected maximum-upgrade capacity results remain withdrawn. Continue from Claude review/migration and human balance acceptance, not from an unsupported cleanup percentage.

## Block 0.2 re-review (2026-11-03)

Four safe post-cleanup folds are complete: the now-single-step experience
absorption wrapper, the two straight-line orbital startup steps, the legacy
invulnerability guard into the current damage receiver (guard order preserved),
and the Pressure Mark helper into its existing damage owner. Pressure Mark's
only current run-state writer sets it false; its old Ring node always returned
zero, so the unreachable bonus body was retired. Serialized diagnostic defaults
remain unchanged.

Every previously retained boundary was re-reviewed; these are intentional
contracts rather than duplicate live implementations:

| Retained item | Current reason to keep it |
|---|---|
| `update__base` / OVR `update` | Separate early-return simulation paths from NVN maintenance and exception-safe `liveOVR.ticking` cleanup. |
| `closestRelicLoot__base` | Keep the pure bounded search distinct from keyed/alive-entry cache admission and fallback. |
| `buildProjected__base` / `buildPilotFrames` | Both remain reachable on procedural-builder failure; deleting them would change fallback behavior. |
| `ringCardDescription` / `compoundRows` / `convergenceCardRows` | Live generated-card and Xenoform consumers still need these providers; copy migration belongs to Claude. |
| Memory aliases / schema snapshots | Startup bindings select the current tree UI; separate historical snapshots preserve refund order and costs. |
| Render/HUD aliases and captured fallbacks | Runtime renderer selection and explicitly captured fallback references are live; the five unsafe globals are not dead layers. |
| Remaining installer aliases | These bind authoritative named owners without adding nested bodies; removing aliases would remove API names, not duplicate execution. |
| Coherent Ring/Relic/pressure/memory/design modules | Live subsystem boundaries remain; renaming files alone does not remove competing ownership. |

`levelCost` was already a declaration in `drafting.js` at this branch base; the
older cleanup note describing it as a future installer move is superseded.
Legacy numeric-node gains were reviewed and retired/centralized in Block 0.1,
not deferred to a future tree migration. No art fallback, card-copy provider,
clock behavior or refund schema was changed by this structural pass.

Block 0.2 validation: direct SMOKE PASS; `tools/equiv.py --ref b02e42c` EQUIVALENT (`1db105cf94086246` in both trees); CODEMAP regenerated and diff check clean. Final block performance pairs remain a separate gate.
