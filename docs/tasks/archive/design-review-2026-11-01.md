# Section-by-section design review — November 1, 2026

Documentation branch: `gpt/design-review-nov1`, based on PR #8. PR #9 remains a separate successor and is not merged into this branch. PRs #7, #8 and #9 were all open/unmerged at review start.

## Progress
- [x] §1: provisional population ambition, survival loop and approved Wall role recorded.
- [x] §2 combat-clock start: first hostile spawn on normal and skipped openings.
- [x] §2 previous mission time means both date and run duration.
- [x] §2 mission date: start, user’s local day/month, fictional year after 2200.
- [x] §2 previous-mission NVN extracted: total collected, including spent fuel; starting fuel excluded.
- [x] §2 mission continuity: lifetime totals, deployment ID/new-run boundary, interrupted records, first-life display, local date/duration formats and advancing fictional year approved.
- [x] §2 opening direction recorded: ~20 seconds, sensor guidance, triangulation, Shard wave, submergence/normal spawning and first-run NVN reveal.
- [x] Record Echo-funded activation/SLC affordability, DSH controls/invulnerability/replacement, discovery retry/returning runs, NVN camera cue and space-only skipping.
- [x] §3 stationary/single aim, mouse confirm/cancel direction, DSH/SLC safety and collection-qualified onboarding reward recorded.
- [x] §3 SLC Space-release exception, immediate DSH, idle-RMB SWP/context cancel, NAM click-confirm, double-click CLR retention, held-LMB BMR and 99% provisional slowdown/difficulty-only scaling recorded.
- [ ] Remaining §3 CLR confirmation/controller details O-43; continue with §4 resources; DRN NVN proposal O-44 carried to weapon/economy review. Remaining onboarding details: DSH and activation nodes, HUD/tutorial edge cases (O-41/O-42), then continue document order. Exact initial fictional year, diagnostic copy and save cadence remain open.
- [ ] Continue in document order through controls, resources, paths/weapons, OVR, drafts/progression, world, enemies/bosses, presentation/audio and performance.

## Implementation backlog
- [ ] DRN: elites of any family first, using highest-health/furthest rule, then ranged. Preserve both criteria pending O-44 ordering. Targets immune enemies; no automatic pre-shot awareness. Supersedes earlier ranged-only/awareness assumptions.
- [ ] DRN: base free sniper + conventional damaging laser perimeter; NVN adds ordinary-projectile destruction and stronger damage/slowing. Barrier follows player perfectly, no lag; cannot intercept artillery missiles/ground zones or non-crossing inside-origin attacks. Base active cadence/duration and remaining geometry remain O-44.
- [ ] NAM: conventional grenade before NVN; magnetic pull/siphon after permanent activation. Automatic detonation only; release siphoned pickups at detonation, deduct internal extraction from later death NVN, leave EXP unchanged and respect terrain/Needle collision.
- [ ] NAM: one core until an explicit Mythic; remove ordinary extra-core gains via Claude/editor migration. Described second core launches slightly later and arcs randomly near the first; delay/separation/overlap details remain O-37. Verify existing GEN count/repeats against this restriction.
- [ ] SWP interception must expose safe routes extremely quickly; provisional ~0.2 s amber/~0.2 s green stages need exact interpretation/total timing. Barrage impact times shorten over the run; preserve readable strategic escape cues.
- [ ] SWP has no passive enemy attack. Card unlocks free reactive barrage interception, after red telegraphs appear: brief delay, selected sites cancel with yellow/amber flash then green. DRN owns elite-first/current-health enemy targeting and card-unlocked non-damageable awareness, within its ranged-threat role pending O-44 exceptions.
- [ ] Flat activation fees for NVN-enabled active skills including DRN/SWP; DRN retains ongoing toggle drain. Define costs O-04, no per-intercept surcharge. Preserve BMR/free passives and previously free DSH unless explicitly changed.
- [ ] Active SWP attacks fixed ground area. Outside-arena missile assignments are wasted, without redistribution, density amplification or refund. Show incoming-strike and OUT-OF-BOUNDS overlays; exact art/wholly invalid selection remain O-45. Conventional pre-NVN active is free; first permanent node adds paid NVN payload/potency.
- [ ] SLC: retain one base charge/sequential HUD recovery; in-run extra charge editor-owned, possible node charge not new approved tuning. No DSH fallback after SLC unlock.
- [ ] SLC: valid-endpoint shimmer/blocking for terrain or immovable/immune enemies, allow translation across terrain/needles, prohibit arena exit, show paid stop at first Interdict intersection. Resolve already-inside-field and invalid shortened-endpoint cases O-41.
- [ ] Verify user-reported SLC explosion-hit cooldown/NVN-refund Mythic in Card Editor/code. weapon-slc.js releaseSlice pays once; sliceCast adjusts recharge by explosion-area count via slcRefundPerEnemy; this owner does not establish NVN refund/Mythic binding. Do not invent a refund rate or silently declare it implemented. Preserve explicit exception to ordinary cooldown-only refund policy.
- [ ] Apply shared GEN generative functionality to output/count and/or activation frequency, with editor-owned effects/values. This supersedes the narrower GEN-speed-only wording; PWR damage/AUX special enhancements unchanged.
- [x] Remove duplicate draft-card catalog from active design: named weapon/universal cards and milestone tables removed, reusable contracts/system limits retained, generic deprecated Automation reference preserved. Historical reports and card source data untouched. Review permanent-node appendix separately in §9.
- [ ] Apply shared PWR direct damage/GEN activation speed/AUX special enhancements across all weapons, superseding earlier per-weapon role proposals. Claude/editor audit must resolve old mapped effects/labels; do not invent rank values.
- [ ] BMR: permanently free firing, useful base form, NVN damage/small armor penetration, tight fan with shared/overlapping extra projectiles and editor-defined widening milestone.
- [ ] Reconcile intended enemy armor with provisional unmerged code before adding BMR penetration or another damage-reduction layer. Evidence: responseArmorDamage in system-response.js uses family armor plus elite bonus, counter-source bypass; convergence-enemies.js invokes it. User describes intended armor as not yet implemented. No complete design/human acceptance inferred.
- [x] Draft-card documentation boundary applied; permanent-node roster remains for §9 review. Card Editor remains authoritative; historical audits retained.
- [ ] Roll ordinary quality at/above editor-authored minima with eligible relative weights, apply authored offset without exceeding Legendary/Supercluster; do not hard-code path-rank floors. Offset values/application unresolved O-47.
- [ ] At each path's rank 10, enable one-stat repeatable cards across the full Common–Legendary spectrum while retaining rank cap/milestone state. Define stats/gains/offer weights/editor data with Claude.
- [ ] Keep named Legendary/Mythic/Omniversal ranks/power authored, without ordinary random-quality scaling. Preserve displayed Planetary–Cosmic names; internal discussion shorthand is not a label rollback.
- [ ] Enforce one of two Mythics per weapon/run, specific Legendary pairs, retained component investment and drafted acquisition. No blanket max-Legendary gate; per-card requirements must be editor-authored.
- [ ] Separate Omniversal type/tier from ordinary random rarity rolls; specific chosen-Mythic recipes across 2+ weapons, drafted acquisition. Recipe/card effects pending O-46/O-29.
- [ ] Audit existing Card Editor minimum-tier fields with Claude, then implement path floors/higher rolls and ordinary repeatable spectrum. Third path upgrade minimum Uncommon; offset/full schedule/display-band mapping unresolved O-47. No card data edits here.
- [ ] Rename player-facing paths everywhere to PWR/GEN/AUX, coordinating UI/runtime/cards/generated copy and preserving save IDs or explicit migration. Historical audits/editor-owned legacy node names remain reference.
- [ ] Preserve meaningful base-form path upgrades and existing counters; NVN activation generally boosts damage/counter effectiveness. Define per-weapon base/enhanced effects O-41.
- [ ] Implement first-pass SWP PWR damage/blast, GEN missile count, AUX readiness/passive cadence; ordinary range/min-max footprint fixed. Potential Legendary geometry changes unapproved.
- [ ] Implement first-pass DRN PWR potency, GEN network, AUX fuel efficiency/sniper cadence after path/node/card redesign.
- [ ] Remove time eligibility gates; suppress orphaned Legendaries until the Administrator/Claude assign paths in editor. Rank-10 assigned path unlocks offer eligibility, not an automatic grant.
- [ ] Implement two Mythics per weapon requiring two same-weapon Legendaries; cross-weapon Omniversal from two or more weapons' Mythics only after recipes/rank/coexistence decisions O-46/O-29. Existing Mythic gates must be revised.
- [ ] Build reviewable SWP visual prototype: approved 8/12/16/24/32/48… side stages, provisional thresholds, minimal interior missile/formation and/or descending silhouette paths. No exact-impact preview or density fill. Random centres inside polygon; edge splash may extend outside.
- [ ] Interception feedback: after hostile barrage/red markers appear, a brief delay precedes random site cancellation with yellow/amber flash then green safe hexes. Show upward player missiles, no offscreen interception explosion/animation, no replacement sites or survivor retargeting.
- [ ] DRN formation permits slight rotation/adjustment; destroying projectiles uses no additional fuel beyond ongoing drain.
- [ ] SWP: constant missile count/payment while resizing, minimum-size quick confirm, maximum octagon, inward-increasing side complexity only (no density fill/impact preview), random area impacts. Side stages approved for prototype; thresholds/higher-complexity mapping remain O-45.
- [ ] SWP optional passive barrage interception: random reduction of incoming impact sites, absent at initial unlock. Define amount/timing/readable telegraph removal and all bound interactions O-45.
- [ ] DRN complete perimeter: destroy incoming projectiles, damage/slow crossing enemies, upgrade potency; free sniper passive. Resolve geometry/follow and exceptional-projectile behavior O-44.
- [ ] NVN economy: node-based starting reserve/passive recovery, lower ordinary drops supporting regular judicious casts, NAM recovery progression/conservation. No numeric card values selected.
- [ ] DRN: ranged-threat passive sniper, toggled/draining NVN-link barrier, elevated bodies, damage/slow links, empty-fuel latch; resolve O-44 and redesign paths/nodes/specializations before implementation.
- [ ] SWP: replace orbital sweep with backpack missile passive/active, centre/radius selection with faint min/max overlays, density-dependent 8-multiple polygon, random small full-overlap impacts. Resolve O-45; rework all paths/nodes/specializations and budgets.
- [ ] Deprecate separate DRN/SWP Automation cards/offers/behavior while retaining inherent passives. Preserve historical descriptions in §5/§6. Claude performs Card Editor migration; no source/generated cards edited here.
- [ ] Implement §3 per-ability mouse bindings: stationary/single aim; Space release fires SLC, RMB cancels; DSH instant/uncancellable; NAM click-confirm; SWP idle-RMB/context cancel; CLR double-click/full-charge cancel. Honor held-LMB BMR resumption. Resolve CLR confirmation/controller details O-43.
- [ ] Implement provisional 99% aim slowdown and difficulty option after defining setting values; no aggression scaling.
- [ ] Implement DSH enemy traversal/terrain boundaries and post-dash vulnerability, SLC safe arrival displacement/protection after defining exceptional cases O-41.
- [ ] Finalize discovery on first NVN collection, then normal spawning; award qualifying deployment an SLC-affording Echo minimum at results with non-duplicating accounting.
- [x] DRN NVN toggle approved, barrier redesign recorded; current runtime remains unchanged pending O-44 implementation/migration.
- [ ] Implement space-only skip and release-to-rearm, mandatory introductory ground sequence until discovery, then returning impact/immediate needle emergence. Define durable discovery checkpoint O-42.
- [ ] Implement DSH tap/movement-facing fallback, no Chrono/cost/damage, brief invulnerability and replacement by SLC. Define collision, timings and first-mission Echo guarantee O-41.
- [ ] Implement discovery camera cue/return and collection lock, coordinated with simulation/clock/spawn pause and combat-ring reveal. Preserve ordinary returning-run behavior after discovery.
- [ ] Integrate ~20-second opening, authored sensor alerts/idle arrow, pronounced triangulation sequence, rewardless sensor kill, Shard-only wave and sensor submergence/regular spawning. O-30 retains exact timing/placement and space-to-ground cut details; release-to-rearm is approved.
- [ ] Implement Needle naming and slightly narrower base across player-facing presentation; verify doors/spawn/collision alignment, including provisional boss/Mega variants (O-36). Historical paths and code identifiers unchanged by this documentation edit.
- [ ] Redesign permanent first nodes for all six NVN activations, preserve base weapon availability and define elite effectiveness; implement DSH→SLC and save/refund migration after O-41/O-15 decisions. No rank values invented; Claude owns Card Editor migration.
- [ ] Implement OVR in-run acquisition card and visibility gate; define card details O-14.
- [ ] Implement first-run NVN discovery, guaranteed last-wave drop, paused alert/reveal, persistent hidden-bar anchors and lower ordinary drop rate after O-04/O-42 decisions. Preserve exact authored text/case in §2.
- [ ] Opening mission records: approved date/duration, lifetime totals, deployment IDs and interruption-safe persistence in §2; implement and verify migration/non-duplication/restart behavior. Exact initial year, diagnostic copy and checkpoint cadence remain O-31. Standalone `previews/opening-claude.html` is on main and #7–#9; it is not integrated with the playable game or persistent mission records.
- [ ] Opening combat-clock gate: approved first-hostile start (§2); implement with the complete opening. Not implemented, merged or human accepted.
- [ ] Wall enemy: approved role, not implemented or human accepted. Resolve O-40 before implementation; no geometry, counter or numeric values chosen.
- Existing engineering packages are complete within their scopes; review/merge, Card Editor migration and human/device acceptance remain separate. Retain the rebuild/hardening reports and combat-card migration checklist as evidence/backlog sources.

No gameplay, Card Editor, publication or version changes are authorized by this review.

Review preference: ask larger batches of related questions so the Administrator can answer several decisions together; wait for answers before moving to the next segment.

## Execution preference and validation
The Administrator prefers all future repository tweaks online/cloud. This checkpoint uses GitHub tools only; the local checkout remains at the prior checkpoint and must not be overwritten or force-pushed. No new cloud execution session was created. Documentation-only content checks were performed in memory; smoke was not run because no cloud command runner is bound here. Prior local smoke results do not validate this new documentation checkpoint. Gameplay is unchanged.

- [x] §4 NVN economy direction and linked §6 DRN/SWP redesign recorded; separate Automation deprecated, historical references retained. Next: focused missile/barrier recommendations and decisions, then resume §5 path rules. Values remain open.

- [x] SWP payload/preview/interception and DRN projectile-defense answers recorded; side-step alternatives are suggestions only. Complete DRN perimeter interpreted from affirmative answer; user may correct. Next discussion: side progression and unresolved geometry/interception boundaries, then §5 path rules.

- [x] SWP side stages/visual-pass direction/edge splash/safe interception and DRN slight-motion/no-extra-fuel decisions recorded. Next: resume §5 path structure, base/NVN upgrade application and Legendary/Mythic gates. No visual prototype or gameplay was built in this documentation checkpoint.

- [x] §5 PWR/GEN/AUX names/structure, base-form gains, orphan suppression/time-gate removal, paired Mythics and Omniversal direction recorded. Next: define Mythic pairs/ranks/coexistence/Omniversal prerequisites without inventing card effects or values; then resume weapon sheets. Historical O-09/O-10 resolved/superseded.

- [x] §5 exclusive Mythic alternatives/specific pairs, soft max-rank expectation, retained investments and drafted cross-weapon Omniversal confirmed. Linked §8 minimum-tier/offset direction recorded. Next: focused ordinary-tier/floor/offset questions, then return to §6 BMR. Actual recipes/effects remain editor work with Claude.

- [x] Linked §8 ordinary-tier/minimum/offset/repeatable rules recorded; actual minimums remain editor-owned. Next: resume §6 BMR base/NVN form and path identity, leaving detailed offset and post-cap stat values to editor/design O-47.

- [x] BMR answers recorded; no independent per-weapon PWR/GEN/AUX definitions. Next: explain named-card duplication/ownership and agree design-doc boundary, then continue §6 SLC. Armor status discrepancy remains explicit for later enemy review.

- [x] Approved card boundary applied and GEN generative role recorded. Next: §6 SLC/DSH, especially arrival safety, Interdict blocked-cast payment, charge baseline and terrain routing. No card effects/values to re-author here.

- [x] §6 SLC decisions recorded; O-28 resolved (one base charge). Next in order: SWP remaining base/NVN and activation/aim boundary questions, then NAM siphon specializations/accounting. Numeric/card details stay editor-owned.

- [x] SWP/DRN attribution corrected: SWP never passively attacks enemies; DRN owns elite-first/current-health targeting and upgraded awareness. Outside-arena SWP assignments are wasted with incoming-strike/OUT-OF-BOUNDS overlays. Reactive interception shows red→yellow/amber flash→green after a brief delay. Free conventional pre-NVN active and paid NVN enhancement approved.

- [x] NAM grenade/NVN distinction, detonation fuel release, conserved later death drops, collision, no manual detonation and Mythic-only extra cores recorded. Rapid SWP cancellation feedback and decreasing barrage impact times recorded.

- [x] DRN elite-first any-family/highest-health-furthest targeting, immune-target behavior, conventional base/NVN barrier, perfect following and no artillery interception recorded. Exact health/distance ordering preserved as open.

## Next-chat handoff
Next: §6 CLR, then OVR and remaining document order. DRN answers recorded: highest-health elite furthest from player regardless of family, then ranged. Both criteria retained; if health and distance select different elites, exact ordering remains O-44. Do not silently restore ranged-only eligibility. DRN targets immune enemies; automatic pre-shot recognition rejected. Earlier card-awareness discussion needs explicit reconciliation before any exception is implemented. Conventional base has free sniper/damaging laser perimeter; permanent NVN adds ordinary-round destruction and stronger damage/slowing. Perfect centered following, no lag. No missile/artillery-ground-zone interception or protection from inside-origin attacks that do not cross links. Activation fee + sustained drain/no per-intercept fees/empty-fuel latch remain settled. Base-active cadence/duration and link geometry remain open.

NAM and SWP decisions remain in design and backlog. NAM one core until an explicit Mythic, grenade before NVN, magnetic after, detonation-only pickups, conserved later death NVN, EXP unchanged/collision respected/no manual detonation. SWP rapid reactive artillery interception, provisional ~0.2 s amber/~0.2 s green stages, shortening barrage times; no passive enemy attacks, boundary waste/two overlays, free conventional active.

The Administrator asked whether discussion can continue in regular chat and then be saved through Work. Yes: preserve latest commit/branch, accepted decisions and unresolved items in a compact handoff; Work must fetch current remote and reconcile before committing. Do not assume a regular chat has repository write access. Online-only repository edits persist; no local commands/tests here. PR #7/#8/#9 last checked open/stacked, main 5d6156f; no merges. Keep engineering completion separate from new implementation/human acceptance. Card catalog stays editor-owned; node appendix awaits §9.


## Merge preparation from 62393fc
- [x] Branch `gpt/design-review-merge-prep` created from exact remote checkpoint; fetched and merged origin/main (already ancestor, no merge commit required).
- [x] Preserved checkpoint NAM/DRN/SWP, resources, path, card-boundary and onboarding approvals; corrected GEN's stale speed-only sentence.
- [x] Recorded available Segments 13–16: mobile/ranged roles, nine names, permanent exclusive Hierarch enslavement, command probability, physical fusion and berserk survivors.
- [x] Recorded requested provisional OVR cooldown and separate limited SWP counter-missile pool; corrected code-map description without renaming internal IDs.
- [x] User supplied the complete Segments 1–12 summary plus initial NAM/DRN review. Reconciled CLR, OVR, cross-system, artillery, aggression, melee and Monolith/Rampart rules; preserved source snapshot at `docs/audit/design-review-conversation-summary-2026-11-01.txt`. Conflicts remain O-50, not missing history.
- [ ] Obtain answers to all six Segment 17 questions (O-48); resolve migration inconsistencies O-49 and existing open items before implementing affected systems.

This section supersedes the historical Next-chat handoff above. The six Segment 17 questions were recovered at the larger message limit; their answers remain absent. Scope/evidence/remaining conflicts: `docs/tasks/archive/design-review-merge-prep.md`. This turn changes documentation only. The full PR to main inherits substantial prior engineering from the source branch; those files are not new edits by this merge-preparation turn.
