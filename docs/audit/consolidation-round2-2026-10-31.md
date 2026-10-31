# Consolidation round 2 — October 31, 2026

This round preserves gameplay while removing another set of legacy call chains. Card migration remains with Claude and is outside this round.

| Area | Before | After |
|---|---|---|
| Earned-level cost | Assigned during the design installer | Declared `levelCost` in the drafting/progression owner |
| Finale entry | Four nested legacy functions | One entry function, preserving gates, loot settlement, cleanup and side-effect order |
| Powerup collection | Base helper plus outer NVN hook | One function, preserving the NVN hook even when a definition is absent |
| Weapon sound | Cache-preparation function calling a second voice-gating function | One function, preserving preparation and voice-gate order |
| Run recording | Base recording plus outer swarm metadata | One idempotent function, retaining both original save writes and reward/metadata order |

Six legacy-named helper declarations were removed: the precise count in `system-*.js` and `weapon-*.js` fell from 26 to 20. The earlier count of 45 was a broad search-line count that accidentally included callers, not a valid helper count. It was corrected to the user before this checkpoint. Counts here do not include all startup assignments or helpers still in legacy modules.

## Validation

- Baseline and final SMOKE PASS.
- 48 focused checks pass, including new run-record idempotency and paused/undefeated finale-entry guards.
- All seven scenarios are stable across repeats in both trees and equivalent to `a8393b7`: saves, skills, bosses, finale, cards, OVR and drawing.
- Basic deterministic digest is unchanged: `57434db69b158a82`.
- Conformance remains 76 PASS, four explicit MANUAL Force-policy reviews, zero FAIL.
- CODEMAP and changed script cache keys updated. No card data, values, balance curves or release version changed. All browser checks were muted.

## Progress estimate

Before this round, structural cleanup was estimated at roughly 75% complete (70–80% range), with 6–10 focused engineering/test hours remaining across approximately 3–5 rounds. This is a weighted backlog judgment, not a measured percentage of lines rewritten. It excludes Claude's card migration, balance tuning, publication and new features. Remaining owner relocations, compatibility checks and allocation/pooling work account for most of the uncertainty. This round moves that backlog forward; it does not establish a precise new completion percentage.

Next candidates are the save-loading compatibility chain, remaining UI/world chains and startup-assigned functions, followed by allocation work under representative combat. Existing save migration snapshots must retain their order and refunds. Live card-copy dependencies must remain until replacements are verified. Rejected sprite-capacity recommendations remain withdrawn.
