# Block 0.1: permanent-node gain ownership

The schema-33 tree has 96 nodes. `designPyramidNodes()` generates their ids from
`PYRAMID_DATA`; all 83 ids referenced by `designApplyNodes()` belong to that live
tree. `startAfterDesign()` invokes this function after the older startup steps.
Those entries cannot be deleted as obsolete skill ids.

The 57 fractional coefficients in `designApplyNodes()` now live in
`GAME.permanentNodes.gains`. Each shared coefficient identifies the nodes it
serves in a catalog comment. Values, sum groupings, multiplication order and
run-state ownership are unchanged. The unit gains and downstream utility effects are completed in the follow-up
audit below. No card values,
copy or save keys changed.

Thirteen current nodes are handled outside this function: blkPenetrator,
blkRicochetLattice, slcReturnVector, swpIonTrace, namTidalWake,
drnConvergentOrbit, clrPressureLance, utilityGuidedThought,
utilityConsideration, utilityGlancingImpact, utilityFailsafeShell,
utilityCrystalTransit and utilityCollectionPulse. Their absence from this
function is not evidence of dead code.

`tests/scenarios/skills.js` now applies every node independently at its maximum
rank to the same initial player state and records the resulting player state.
The scenario runner injects that same fixture into the reference checkout;
therefore it checks relocation against the actual original arithmetic rather
than a second copy of the new implementation. Existing purchase/UI coverage is
retained. This fixture checks node application, not every downstream combat use.

## Legacy classification and deletion

`installDesignV33()` replaces the purchasable tree with the 96 generated ids.
`loadMeta()` admits only those ids, refunds earlier schemas, and clears their
old investments. `buyMemorySkill()` admits only current nodes. None of the
literal legacy `rank()` ids below belongs to that current roster.
`ringRank()` explicitly returns zero except for draft1/draft2/draft3, which map
to the live utility choice/reroll/banish nodes. These three mappings remain.

The following 97 unreachable calls and their conditional bonuses were deleted.
Startup defaults, run-state properties and schema-refund metadata are retained;
zero-argument no-op startup/update/reward hooks were removed. DRN's live base
fire duration moved unchanged from the obsolete node table to
`GAME.abilities.drone.fireDuration`; saved tuning overrides migrate to the new path, preserving an explicitly saved canonical value. Unused DRN/SWP gain entries were retired.
No procedural art or fallback drawing code changed.

| Owner / function | Dead node calls |
|---|---|
| `convergence-art.js` / `startAfterConvergenceArt` | `ringRank('vector1')` |
| `convergence.js` / `selectConvergenceTargets` | `ringRank('reson3')` |
| `expansion.js` / `resetExpansion` | `rank('aegis')`, `rank('autonomy')`, `rank('banish')`, `rank('breach')`, `rank('channel')`, `rank('choice')`, `rank('convergence')`, `rank('focus')`, `rank('frenzy')`, `rank('horizon')`, `rank('insight')`, `rank('overclock')`, `rank('pyre')`, `rank('reroll')`, `rank('resilience')`, `rank('restoration')`, `rank('stability')`, `rank('thermal')` |
| `memory.js` / `startAfterMemory` | `ringRank('vector3')` |
| `memory.js` / `updatePressureAfterMemory` | `ringRank('bastion6')` |
| `moon.js` / `startAfterMoon` | `rank('drnAutoLinks')` |
| `progression.js` / `applyPermanent` | `rank('barrage')`, `rank('bulwark')`, `rank('collector')`, `rank('convergence')`, `rank('force')`, `rank('horizon')`, `rank('incision')`, `rank('learning')`, `rank('mending')`, `rank('plating')`, `rank('precision')`, `rank('reactor')`, `rank('renewal')`, `rank('shell')`, `rank('stride')`, `rank('vessel')` |
| `ring.js` / `absorbExperienceAfterRing` | `ringRank('assim5')`, `ringRank('assim6')` |
| `ring.js` / `initRingPlayer` | `ringRank('command2')`, `ringRank('command4')`, `ringRank('reson4')`, `ringRank('reson5')` |
| `ring.js` / `processRingEffects` | `ringRank('reson5')`, `ringRank('vector5')` |
| `ring.js` / `recycleBeforeRing` | `ringRank('assim2')`, `ringRank('command6')`, `ringRank('reprisal4')` |
| `ring.js` / `ringDamage` | `ringRank('reprisal6')`, `ringRank('reson1')`, `ringRank('reson2')`, `ringRank('reson6')`, `ringRank('thermal2')`, `ringRank('thermal3')`, `ringRank('vector2')` |
| `ring.js` / `updateRing` | `ringRank('bastion1')`, `ringRank('bastion4')`, `ringRank('bastion5')`, `ringRank('phase3')`, `ringRank('vector6')` |
| `siege.js` / `siegeEnemyXP` | `ringRank('assim4')` |
| `system-combat.js` / `acquireWeapon` | `rank('drnControl')`, `ringRank('command1')`, `ringRank('command4')` |
| `system-combat.js` / `playerDamageModel` | `ringRank('bastion2')`, `ringRank('bastion3')`, `ringRank('phase6')`, `ringRank('reprisal1')`, `ringRank('reprisal3')`, `ringRank('reprisal5')` |
| `system-combat.js` / `playerDamageWithFailsafe` | `ringRank('phase1')` |
| `system-ui.js` / `bankLevels` | `ringRank('assim3')` |
| `system-world.js` / `updateSiegeSwarm` | `ringRank('phase5')` |
| `weapon-drn.js` / `resetDrone` | `rank('autonomy')`, `rank('convergence')`, `rank('drnCore')`, `rank('drnCycle')`, `rank('drnOptics')`, `rank('drnPyre')`, `rank('horizon')`, `rank('overclock')` |
| `weapon-swp.js` / `resetOrbitalAfterMoon` | `rank('drnAutoLinks')` |
| `weapon-swp.js` / `resetOrbitalBase` | `rank('drnAutoCore')`, `rank('drnAutoCycle')`, `rank('drnAutoLinks')`, `rank('drnControl')`, `rank('swpControl')`, `rank('swpCore')`, `rank('swpCycle')`, `rank('swpLinks')` |
| `weapon-swp.js` / `updateOrbital` | `ringRank('thermal1')` |

Current `designApplyNodes()` coefficients are live assignments consumed by the
current gameplay/render/UI owners, including CLR shield pressure in
`convergence-enemies.js` and NAM pull duration in `weapon-nam.js`. The separate
legacy node rosters remain necessary for refund costs. Historical run-record
Echo bonus handling already lives in `GAME.progression.legacyEchoBonus` and is
retained for compatibility with existing run metadata.

## Validation (2026-11-03)

- Published cloud checkout: baseline and final direct `python3 tools/smoke.py`
  printed `SMOKE PASS` and `drafting: ok`.
- `python3 tools/equiv.py --ref b02e42c`: EQUIVALENT, digest
  `1db105cf94086246` in both trees.
- `python3 tools/equiv_scenarios.py --ref HEAD --scenario skills --jobs 2`:
  EQUIVALENT, 112 phases including 96 independent nodes; both repeated runs in
  each tree have digest `6b52a06c9fe2d129`, zero page errors. Here HEAD was
  `c64de69c4220ba2b270ed6d66f4c49c7c187233e`, the branch before relocation.
- `git diff --check`: clean. CODEMAP regenerated with `tools/codemap.py`.
- One smoke attempt timed out during concurrent browser startup; the subsequent
  run passed after the competing gameplay-equivalence run completed. No runner
  assertions or timeouts were changed.
- Initial coefficient relocation alone changes event-driven startup work.
  The later dead-branch/utility cleanup touches per-frame paths and is measured
  by the final three-pair Block 0 benchmark.

The legacy-call deletion also passes direct smoke, the `b02e42c` gameplay digest, and the expanded 112-phase skill scenario against `c64de69` (two stable runs per tree, digest `6b52a06c9fe2d129`, no page errors). Performance pairs are recorded separately in `block-0-1-bench.json`.

The initial benchmark target used broad conditional-expression rewriting during
branch deletion: three pairs averaged sim 12.3367 → 14.2700 ms (+15.67%) and
draw 3.0800 → 2.7100 ms (−12.01%), with one current simulation sample at
23.92 ms. These preliminary measurements remain in `block-0-1-bench.json`.
That rewrite was replaced with minimal branch deletion preserving the original
hot-loop statements. Direct smoke and gameplay equivalence pass for the smaller
edit; all 56 combat checks pass, including the new saved-tuning migration check.
The final block benchmark must measure the completed cleanup; the preliminary
numbers are not an acceptance or speedup claim.

Cloud startup robustness: smoke/equivalence navigation now uses the same
120-second allowance as their existing readiness waits. Gameplay assertions,
simulation duration and benchmark measurement windows are unchanged.

## Completion audit: unit gains and utility effects

The first pass left five unit-sized gains implicit. `blkPierce`,
`utilityPossibility`, `utilityRevision`, `utilityErasure` and `utilityPlatedFrame`
now have their unchanged coefficient of 1 in `GAME.permanentNodes.gains`
(62 coefficients total). The base offer count of 3 is unchanged.

The existing Glancing Impact reduction, Failsafe Shell duration/rank extension/
cooldown, Collection Pulse interval and pickup-speed contributions now live in
`GAME.permanentNodes.utility`. XP and NVN keep their distinct existing formulas:
this cleanup does not reconcile their different transit multipliers. Numeric
configuration is read outside the NVN/arena pickup loops; no objects are added
per frame. Rank/boolean gates and pulse-clock advancement are preserved.

The seven weapon-special nodes already read `GAME.abilities.*` (Penetrator,
Ricochet Lattice, Return Vector, Ion Trace, Tidal Wake, Convergent Orbit,
Pressure Lance). Guided Thought already reads `GAME.drafting.offerWeight`;
Consideration is a boolean redraw entitlement. Collection Reach also contributes
to the existing collection paths above. None is dead.

Two focused checks were added to the actual response suite before the port:
56 existing checks passed and both new checks failed because their registry was
missing. They cover projectile reduction, ranked immunity and cooldown rearming,
actual XP/NVN pickup movement, pulse clocks and live configuration overrides.
Default values are copied from their owning functions, never inferred from card
text or newly chosen. The original 96-node comparison remains intact.

After relocation: all 58 actual response checks PASS, including both focused
cases and saved DRN override migration; zero page errors.
See `block-0-utility-checks.json` for the before/after ownership evidence.

Session-limit handoff: final utility relocation also passes direct SMOKE PASS
and `b02e42c` EQUIVALENT (`1db105cf94086246`). Final three-pair performance
acceptance and seven repeated scenario checks are still pending; Block 0 is not
declared done. The jobs=2 saves attempt timed out during startup in both trees;
its successful repeats matched, but that is not an accepted stability result.
See `block-0-resume.md` for the exact next commands and serialized retry plan.
