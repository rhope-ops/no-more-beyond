# Card Editor migration for combat response (Claude only)

Do not sync until these entries have been reviewed in the editor. Numeric replacements for card ranks remain design decisions; the base-system values below are not new rank tables.

| Editor entry | Required migration | Live implementation / verification |
|---|---|---|
| NAM base / Force (`NAM_force`) | Replace capture count, absorbed mass and per-enemy damage rows with base blast and NVN-fuel potency terminology. Confirm existing potency multipliers against the fuel formula before publishing. | `namExplosionDamage`: base damage + siphoned NVN × `GAME.response.nam.damagePerNVN` × existing potency. No instant capture deaths. |
| NAM Generation (`NAM_generation`) | Describe extra manual cores; remove intake/capture-count claims. Review any projectile/travel-speed row whose value is still absent. | One manual payment per cast; existing count, spread and core limits remain. |
| NAM Recurrence (`NAM_recurrence`) | Review duration/cycle rows; remove captured-unit recurrence claims. Do not invent missing per-rank rows. | `namPullDuration`, existing cooldown progression; finite reserves shared by overlapping fields. |
| Event Horizon (`eventHorizon`) | Describe the existing fixed radius upgrade; remove growth-per-captured-unit language. Distinguish pull radius from fuel-grown blast radius. | Existing rank radius gain remains; fuel never expands the pull area. |
| Tidal Lock (`tidalLock`) | Existing text promises 1% size/damage per projectile; runtime now supplies `internalRate` fuel per swallowed shot. Choose approved replacement text/value, then synchronize code and editor. | Still absorbs hostile shots; current conversion is provisional and is not the old 1% effect. |
| Singularity / NAM mythic (`namMythic`) | Describe repeated non-capturing collapses. Remove reused mass/fuel claims. | Each repeat starts with zero siphoned fuel; spent reserves cannot be credited twice. |
| NAM permanent nodes (Appendix A legacy roster) | Audit each capture/mass node against `designNamDuration`, potency/range, Tidal Wake and unused capture flags. Mark unsupported effects pending redesign. | No new permanent-node values approved here. |
| CLR base / Force / Delta P (`deltaP`) | CLR bypasses Bulwark shields; do not promise physical-shield fracture from these hits. Decide the remaining Delta P role before release. | Existing CLR bypass and source-specific vulnerability gates remain. |
| All Generation / Recurrence cards | Resolve existing CYCLE rows on Generation versus cooldown progression on Recurrence; fill projectile/travel/delay rows only from approved editor values. | Pre-existing O-07 mismatch remains; combat fixes do not define rank tables. |

Claude's release sequence: review each affected editor card; record new editor version IDs and approved rows; sync with `tools/sync_cards.py`; review generated diff; run smoke, combat checks and broad scenarios; publish separately. This checklist changes neither `data/cards.json` nor `editor-copy.js`.

## Engineering handoff after rebuild checks

The exact card list above remains pending Claude review; no source/generated cards or per-rank values were changed by the rebuild. The live NAM ledger now has focused coverage for once-per-cast payment, rejected admission, finite reserve debit, detonation pickup, repeat non-duplication and collection. CLR/Delta P and Tidal Lock still need the design/editor decisions listed above. Four Force-limit policies remain explicitly manual; do not restore retired caps to satisfy historical limits. Final test references and structural/performance dispositions: [rebuild-readiness audit](../audit/rebuild-readiness-2026-10-31.md).

## Block 0.1 permanent-node ownership pass

Existing schema-33 coefficients are now in `GAME.permanentNodes.gains`; no values or editor copy changed. Shared NAM mass/capture-named coefficients still implement the existing potency formula and remain subject to the NAM permanent-node review above. CLR shield-pressure coefficients also retain their current values; relocation does not approve new fracture behavior. See [node-gain audit](../audit/block-0-node-gains.md) for scope and remaining legacy review.
