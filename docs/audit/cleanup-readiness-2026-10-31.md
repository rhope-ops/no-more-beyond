# Balance-readiness cleanup and first-load fractal

The loading-screen delay had two causes: the menu fractal waited for deferred scripts/page initialization, and initial loading stalls could put decorative motion into the six-second recovery state intended to protect combat performance.

The menu now mounts its animation as soon as its markup exists. The small animation library loads before it; gameplay setup can proceed afterward. Loading/menu stalls no longer trigger combat motion recovery. Reduced motion, explicit pause, hidden menus and document visibility still govern playback. No video was re-encoded or visual profile changed.

A fresh HTTP-cache test deliberately delayed `catalog.js` by 1.5 seconds. Before the fix, the video was requested at about 2.36 seconds and first played at 8.79 seconds. After the final changes it was requested at .186 seconds and first played at .215 seconds, before DOMContentLoaded at 1.96 seconds. These are controlled local startup timings, not a promise about the published artifact or slow networks. The regression also verifies pause/resume, reduced motion and menu hiding. Raw timelines are in `cleanup-readiness/fractal-before.json` and `fractal-after.json`.

## Tuning and ownership changes

| Area | Current owner |
|---|---|
| NAM base pull duration | `GAME.abilities.nab.pullDuration`; `namPullDuration()` derives rank/node bonuses |
| CLR base and rank charge time | `GAME.paths.baseChargeTime` and existing milestone table; `clrChargeTime()` derives the current value |
| Engine budgets | `GAME.shared.limits`; legacy `SIEGE`/`CONVERGENCE` names reference that same object |
| Arena geometry/aura budget | `GAME.enclosure`; legacy `RING` references it |
| Automatic-cast factors | `GAME.automation`, read directly by weapon behavior |
| Numeral unlock/chance | `GAME.elites`, including threshold, hold, smoothing and chance growth |
| Boss timing, attacks, escorts and warning geometry | `GAME.bossCombat`; simulation and warnings share geometry |
| Legendary timing, Echo rewards and history | `GAME.progression` |
| Ordinary rarity staging | `GAME.drafting.rarity` |
| Powerup duration | Existing `GAME.powerups` entries now feed the live expiry times |

These preserve the values the running game actually used. Historical installer assignments that overwrote different catalog defaults were removed. Per-frame updates and card application no longer write derived NAM/CLR timings into global defaults. Old saved CLR-charge and aura-budget tuning paths migrate to their canonical replacements.

The inactive old normalizer, `ringLimits` and `GAME.upgradeCaps` tables were retired. The live normalizer moved to the combat owner. Its obsolete startup eight-round stat clamp was removed under the approved uncapped Generation rule; actual projectile/core/effect budgets remain. A focused check verifies that normalization does not erase earned counts and another verifies live engine-budget tuning.

Boss attack state and damage moved out of `siege.js` into `system-bosses.js`; boss spawn's three-layer static chain became one function. The settings/pause behavior now lives in the UI owner instead of replacing the pause function during UI initialization. CODEMAP and script cache keys were updated.

No Card Editor source/generated copy, permanent-node values, approved mechanics or release version was changed. This is a cleanup checkpoint, not completion of every historical code-review item.

## Verification

- Final SMOKE PASS: six weapons, OVR and drafting.
- 46 focused response/cleanup checks pass.
- All seven broad scenarios run twice against both trees and match `49fc53a`: saves, skills, bosses, finale, cards, OVR and drawing. This comparison covers existing sampled behavior; it does not erase the intentional startup clamp fix or replace human acceptance.
- Conformance: 76 checks pass, four Force-limit policy checks are explicitly MANUAL, no failing checks or page errors. Generation checks now assert full rank application, rank bounds and actual emission budgets rather than obsolete stat ceilings. Force growth remains tested; hard range policy still needs reconciliation with approved Card Editor/design values. Manual is not a pass.
- Local HTTP test servers now accept a larger startup connection queue. Earlier burst loads produced missing-script fixture failures; complete repeated comparisons passed after that change. Native-browser favicon 404 noise is prevented by an explicit empty icon. Test launchers force audio muted.
- Paired existing `bmr-4000` CPU regression samples: before 2.40/2.52 ms simulation and .59/.58 ms drawing; after 2.61/2.40 and .60/.54. Mean simulation change is approximately +1.8%, within the documented 5% noise band. No speedup, device FPS or sprite-capacity conclusion is claimed. Raw measurements are in `cleanup-readiness/bmr-*.json`.

The five retired-cap failures were not solved by imposing old balance limits. One was replaced with the approved Generation contract; the four unresolved Force policies are recorded as manual review. Generated `design-rules` reports were left untouched.

## Remaining cleanup and card work

Continue remaining static-chain/legacy-owner work (4.3/4.4), including moving `levelCost` out of its startup assignment, and the allocation/pooling work (5.3) under representative combat. Descriptive/generated registry metadata and unreviewed legacy permanent-node gains are distinct from the audited balance controls above; do not invent replacement card values during relocation.

Claude's editor migration checklist remains `docs/tasks/combat-card-migration.md`. NAM/CLR specialization text/behavior and Force-limit policy need review before card migration and balance acceptance. Only Claude syncs and publishes. The rejected sprite-capacity results remain withdrawn.
