# Design decisions — November 3, 2026

Owner: the Administrator. Branch: gpt/design-decisions-nov3. Docs-only checkpoint; no game/card/editor/art/audio/deploy/version changes.
Source: this session's numbered responses 1–119 and latest clarifications. Q97 expiry and Q101 additive arithmetic are now resolved; the latest Q98 swarm clarification supersedes earlier swarm-summary examples. Explicit later clarifications supersede earlier selections and assistant interpretations.
Status: APPROVED design, not a claim of implementation. Numeric card values remain Card Editor-owned.

## Latest decisions by system

### Hierarch ownership, fusion and resource accounting (Q1–26)
- Independent health and independent shields on the two bodies. Redistribute subordinate ownership when pairing, retaining exactly one owner per subordinate.
- On one paired body's death, the survivor inherits all intact subordinate links, including elite units even if the survivor is ordinary. Keep inherited links over capacity; block further recruitment until below capacity. **[APPROVED Q80]** Inheritance requires an intact partner connection at death; a former partner does not inherit after that connection has been severed.
- Two link types: subordinate links and the one partner connection have separate capacity limits. Initial subordinate capacity derives from elite/aggression status at spawn. External-NVN loss can lower currently supportable capacity.
- First-time fusion requires both Hierarchs independently at >=100% intelligence before attempting it; retain prior tactical approach/commitment policies. Once experienced, a Hierarch may initiate fusion with a new partner below 100%; the newcomer also need not reach 100% (Q16C/Q26A). Do not restore the threshold for reconnection.
- Breaking the partner connection temporarily separates the commanders and removes combined command/whole-field benefits, but NEVER cascades to intact subordinate links. Each retains its own units. Each loses pairing shield enhancement, retaining ordinary reserve-supported shielding.
- After last disruption, a recovery delay precedes visible connection rebuilding; further disruption interrupts rebuilding. No delay/rate chosen. Fresh recruits are NOT required before experienced partners can reconnect. **[APPROVED Q81–82]** After reconnection completes, the pairing shield enhancement rebuilds gradually and continued pressure can interrupt its recovery; combined intelligence returns immediately at completed reconnection. Exact shield rebuild/interruption values remain OPEN.
- Subordinate severance alone makes the affected surviving unit berserk: permanent damage, never re-enslaved, +100% movement speed, direct pursuit. No added health/damage bonus.
- Links are funded from the Hierarch's finite external NVN; allocation return/extraction must conserve fuel. Elite/aggression status supports more total subordinate links.
- NAM rapidly drains NVN per second from ANY overlapping link, including segment overlap. Sever only when that link's NVN reaches zero. Extracted allocation comes from the Hierarch's finite reserve and reduces capacity.
- NAM explosion deals ordinary unit damage; it has NO special NVN-destruction or instant-link-severance effect. This explicitly supersedes old endpoint-only qualification and detonation clearance rules.
- CLR directly intersecting a reachable link instantly severs it. Remaining allocated NVN returns to its Hierarch (Q17B); it can recruit new eligible units/rebuild while reserve remains. Berserk survivors cannot be reclaimed.
- Intervening enslaved units and Ramparts absorb/diminish CLR; killing screens without reaching the Hierarch does not destroy its external NVN. If CLR reaches/damages the Hierarch, destroy random link allocations proportional to actual shield/hull damage; exhausted allocations sever. Coefficients/random sampling remain OPEN.
- Capacity loss below active subordinate count immediately breaks excess links. This is NOT a consequence of partner-link breakage; do not invent a cascade. **[APPROVED Q83]** Forced excess-link severance removes the lowest remaining NVN allocations first. This capacity-loss selection is distinct from random allocation destruction caused by actual CLR damage to the Hierarch; tie-breaks remain OPEN.
- External-NVN stat enhancements weaken smoothly as reserve falls. Reduce maximum health and clamp current health (60/100 -> 50/50); do not preserve health percentage. Shield maximum/current fall proportionally.
- **[APPROVED Q100]** Paired Hierarchs stay close and move in tandem after fusion; death inheritance has no additional distance limit while their partner connection is intact. Exact pair geometry, shield-rebuild timing/interruption details, remaining finite replenishment details and numeric tuning remain OPEN. Q80–83 above settle broken-pair inheritance, restoration behavior and capacity-loss priority. Earlier 1.5x combined intelligence/whole-field influence, vulnerable approach and no mandatory eligibility wait retained.

### DRN and CLR controls (Q27–36)
- Passive target order: elite with highest current health (furthest breaks ties); then ranged; then nearest ordinary enemy. Can target immune enemies; no automatic immunity detection.
- Drones sit around a circle and form a closed polygon of straight links, dynamically configured by total drone count. Perfect player following/no lag retained. Base count/minimum geometry and radius remain OPEN/editor-owned.
- Conventional pre-NVN perimeter: free timed deployment and cooldown, damage only. Enhanced perimeter: activation fee + ongoing NVN drain, toggled; cooldown begins at shutdown and is BRIEF, strictly <2 s (not a chosen exact value).
- Damage repeats while touching, with per-enemy interval preventing duplicate corner hits. Slow applies only during contact.
- Enhanced perimeter destroys ordinary rounds, not artillery/ground zones. Sustained beams cross by default; upgrades may stop beams, with effects/values editor-owned. Inside-origin non-crossing attacks remain unblocked.
- CLR: double-click, hold second click to charge, release fires; early release weaker; RMB cancels even fully charged. Mobile charge and ability-switch cancellation retained.
- Pause preserves aim/charge but requires fresh confirmation after resume. Releasing in menu cannot commit; retain SLC's Space press/release exception, never substitute LMB.
- DRN OVR rules retained: passive auto-resumes, active stops/drain stops and needs manual reactivation.

### SWP (Q37–41)
- Centre fixed during radius selection; cancel/restart to reposition.
- Wholly outside selection rejects confirmation without payment/cooldown and alerts BLOCKED: SWP (Q95 latest correction; formerly SWP: TARGETING FAILURE). Partially outside casts still waste outside missiles, no redistribution/refund.
- Limited passive counter-missile pool recovers spent ammunition TOGETHER after a shared cooldown. No reserve for elite follow-ups; a barrage may exhaust the pool, subject to editor-defined allowance. Incoming artillery always exceeds counters.
- Instant launch, ~0.2 s simulation travel bound, amber -> bright green -> faint green until original impact retained. Active ascent instant; 1.5–2 simulation s offscreen-to-impact retained. Counts/payment/timing values not invented.

### SLC, Interdict and progression hold (Q42–48, Q66)
- Already inside Interdict: reject SLC with no payment and BLOCKED: SLC (latest alert wording).
- If Interdict-shortened endpoint is obstructed, retreat along the route to the closest valid location to the intended destination, preview it, charge normally. Q47 reiterates nearest-valid behavior; do not replace it with stationary paid cast. No-valid-location-at-all remains OPEN.
- Destination clearance is the player's collision footprint. Translate across terrain/Needles/Rampart if endpoint valid; no arena exit. Arrival displacement/safety retained.
- Interdict boss-only at baseline; progressively more elite tiers receive it at higher difficulty. Tier/mode mapping OPEN.
- Existing saves retain SLC access. Granting a specific activation node is provisional pending progression redesign.
- HOLD Q45 discovery Echo guarantee: it must change because future node/card may not exist. Do not implement an SLC-price top-up or treat activation-node architecture as finalized. Future replacement guarantee/unlock structure OPEN.

### Alerts and Reactor Surge (Q49–56 and latest ID-specific review)
- Left/right notices in arrival order, provisional 1 simulation second per ordinary notice. Combine identical pending notices with count; suffix/queue cap/overflow OPEN.
- Center has its own queue, max two simultaneously visible; a third replaces oldest. No invented critical priority/preemption of ordinary queue.
- Existing simulation-clock rule retained. Critical location/style review remains partial; do not promote proposed locations to approvals.
- Earlier affordability-change-only readiness rule SUPERSEDED by Q96 below: both sufficient NVN and completed cooldown/recharge are required, with readiness transition whichever completes last. Off cooldown alone is insufficient.
- Mixed coordination exact copy ANOMALY: ABBERANT SWARM (preserve the Administrator's spelling).
- Reactor Surge remains, now reduces skill NVN costs by 50% instead of doubling manual recharge. Existing duration retained; Q73–75 below resolve stacking/order/DRN drain coverage; exact positive minimum/rounding OPEN.
- Alert #2 INSERTION: SUCCESSFUL; new line ORDER: INVESTIGATE 1 simulation second later.
- Alert #10 ANOMALY: INDIVISIBLE-CLASS; new line INTELLIGENCE: {percentage} 1 simulation second later.
- #11 SIGNAL: LOST; restored reference, defeat-screen location retained unless separately changed.
- Retire #30/#31; #32 covers ALL single-unit-type mass spawns. #46 single-type coordination retained; mixed is separate.
- #42 BLOCKED: {ABILITY}, superseding DISABLED wording, including OVR and Interdict.
- #44 only Legendary+ upgrades (Supercluster/Cosmic/Omniversal), NOT weapon/skill acquisitions or final PWR/GEN/AUX capstones. Supersedes tagged-only gate; do not extend to all card selections.
- Stable IDs retained; additions 51 wholly outside SWP rejection (BLOCKED: SWP), 52 mixed swarm, 53 ORDER, 54 INTELLIGENCE. These IDs differ from discussion question numbers. #43 is cadence policy, not extra message.
- Remove retired entries from active view; retain historical source evidence separately. #40/#41 remain suspended opening copy.

### Needles, auras, bosses and Rampart (Q57–66)
- Periodically reevaluate Needle's two counter-family choices, visibly announce roster change before new composition spawns. Blend investment and recent damage. Refresh cadence, weights/ties OPEN.
- Baseline elite aura counts fixed Numeral 1/Innumeral 2/Prime 3; difficulty/aggression increase counts, no baseline +1–3 age growth. Preserve spawn-only global aggression policy. Caps/scaling/tier maps OPEN.
- Limit simultaneous aura sources in player's vicinity, not one global cap. Q89–90 below define locality by aura reaching the player and strongest-effect suppression; exact count/comparison/ties/stability remain OPEN.
- Bosses at 3/6/9/12 minutes, random Breaker/Crown/Weaver without consecutive repeats. Spawn on schedule even if prior boss survives, bounded ordinary capacity.
- Indivisible has a SEPARATE reserved slot at 15:00; surviving ordinary bosses remain. Remove Watcher from intended roster/timeline, no 10-minute Watcher.
- Q65 correction: no separate Wall enemy; use Rampart. Current source still contained separate Wall paragraph/O-40 alongside Rampart physical screening, so this is a stale-doc reconciliation, NOT proof of implemented movement collision. Preserve Rampart art/physical screen, do not invent elongated-body/new formation geometry.
- Q66 SLC crosses Rampart when endpoint valid; no separate Wall/SLC mechanic.

### OVR collapse and descending SWP contact (Q67–72)
- Q67 A: collapse damages the entire disk, extending modestly beyond the bubble; retain the slight full-duration radius increase. It is not boundary-only damage.
- Q68 A: uniform damage throughout the affected area; no radial falloff.
- Q69 B: damage growth is back-loaded with channel time; the final portion contributes disproportionately more. No curve, exponent, multiplier or card value chosen.
- Q70 B with explicit correction: an instant shockwave originates at the player when OVR ends; an expanding damage front hits each enemy once as it reaches them. Do not substitute one instantaneous area-wide damage application. Exact front speed/clock and shockwave presentation remain OPEN; a separate second damage hit is not approved.
- Q71 B: a descending SWP missile's contact explosion is clipped at the OVR boundary; its blast cannot damage inside. Preserve its normal outside damage/radius and replacement of intended ground impact, with no duplicate ground explosion.
- Q72 B: descending SWP missiles collide with the surface of a three-dimensional OVR dome, potentially before reaching the ground. Do not use only projected ground-position/footprint contact. Exact dome dimensions and missile collision geometry remain OPEN.
- Preserve Indivisible immunity, baseline no-knockback collapse, duration/cooldown normalization HOLD and all earlier launch/return restrictions. These are design approvals only.

### Reactor Surge, collection upgrade and NVN accounting (Q73–78)
- Q73 A: Reactor Surge's 50% discount includes DRN ongoing drain, including an already-active perimeter, as well as activation fees.
- Q74 A: multiply the remaining cost after other reductions by 0.5. An existing 20% reduction plus Surge gives 60% total reduction, not 70%.
- Q75 A: paid skills retain a positive minimum cost; exact minimum and rounding remain OPEN. No minimum is imposed on expressly free base/passive actions by this decision.
- Q76 write-in, verbatim: "increase experience gained by 100% once that upgrade is unlocked". Context: Magnet disposition after arena-wide Acquisition. This supersedes simply removing Magnet without a replacement benefit. Q79 below resolves this as a temporary replacement pickup, not an upgrade-wide permanent bonus; Q85–86 below resolve conversion and collection-time accounting; duration/EXP-bonus stacking/copy remain OPEN.
- Q77 A: if two NAM cores exhaust a shared reserve, distribute final fuel proportionally to their extraction rates; no duplicate credit.
- Q78 conditional yes: regenerating elites/bosses can recreate siphoned external NVN up to their original spawn reserve, recording it as generated fuel; CLR-destroyed NVN does NOT regenerate and reduces the recoverable ceiling. Retain existing eligibility/delays and no regeneration while siphoned; ordinary non-regenerating units gain no new regeneration.
- These are documentation approvals, not implementation; duration/cooldown and progression holds remain.

### Collection pickup and Hierarch recovery clarifications (Q79–84)
- Q79 A: once arena-wide Acquisition unlocks, Magnet becomes a temporary +100% EXP pickup. No permanent EXP bonus is granted by the Acquisition upgrade. Q85–86 below resolve affected EXP and existing-pickup conversion; buff duration/EXP-bonus stacking/revised copy remain OPEN.
- Q80 A: subordinate-link inheritance on partner death requires an intact partner connection at death; a former partner gets no inheritance after severance.
- Q81 A: pairing shield enhancement rebuilds gradually after reconnection; continued pressure can interrupt recovery. Exact rate/interruption rules remain OPEN.
- Q82 A: combined intelligence returns immediately when reconnection completes; the already-approved recovery delay and connection rebuilding remain required.
- Q83 A: forced capacity-loss severance removes links with the lowest remaining NVN allocation first. This does not replace the distinct random allocation destruction caused by CLR damage to the Hierarch. Equal-allocation tie-breaks remain OPEN.
- Q84 A: NAM has no extra size-based NVN extraction resistance. Larger reserves can take longer to drain; size-based slow/displacement resistance remains.
- All six options approved; no numeric tuning, editor values, implementation or acceptance inferred.

### Collection accounting, biome choice and aura cap (Q85–90)
- Q85 A: at arena-wide Acquisition unlock, convert already-dropped Magnet pickups into the temporary +100% EXP pickup; future drops use that replacement.
- Q86 A: double EXP collected while the buff is active, including crystals already on the ground. Do not permanently double crystals generated during the buff for collection afterward. Buff duration, interaction with other EXP bonuses and revised copy remain OPEN.
- Q87 A: player selects the biome per run, with a Random option. Random pool/weights, availability/unlock rules and selection interface details remain OPEN.
- Q88 B: biomes change gameplay through distinct terrain hazards or combat modifiers. EACH specific hazard/modifier requires a separate approved design; none is chosen by this answer. Visuals remain Claude-owned and unaccepted biome implementations are not implied.
- Q89 A: count aura sources whose aura actually reaches the player toward the local source cap, rather than all nearby sources by a fixed distance.
- Q90 A: strongest effects remain effective when too many sources qualify; suppress excess effects without deleting enemies. Source count, cross-type strength comparison, ties and stable reevaluation remain OPEN; no ranking formula selected.
- Documentation approvals only; preserve all earlier holds, pending implementation and device-validation requirements.

### Alert routing, blocked SWP and readiness correction (Q91–96)
- Q91 A: all three boss NVN-density warning variants (IDs 48–50) appear center, classified critical.
- Q92 A: VIT: CRITICAL (ID 13) appears center critical; preserve <=20% trigger and >=80% rearm.
- Q93 A: AGGRESSION DECREASED: {TIER} (ID 47) appears center, matching aggression increases.
- Q94 A: BLOCKED: {ABILITY} and wholly outside SWP-target rejection appear left; right remains readiness.
- Q95 explicit correction: rename SWP: TARGETING FAILURE to BLOCKED: SWP specifically for wholly outside targeting rejection. Preserve no payment/cooldown and stable ID 51; do not merge/retire its distinct trigger. This response did NOT select paired-center expiry behavior; that remains OPEN.
- Q96 latest correction: "weapons should say RDY when they have both the NVN and off cooldown, not just being off cooldown". Ready requires sufficient NVN AND completed cooldown/recharge; announce the transition when both are satisfied, whichever becomes satisfied last. Cooldown-only completion with insufficient NVN is not ready. This supersedes the older affordability-change-only trigger, including its suppression of a notice when NVN became sufficient before cooldown completed. Preserve existing ownership/ability eligibility; no repeated per-frame notices.
- These are documentation approvals/corrections only; preserve simulation clocks, two visible center rows/third replaces oldest, all holds and pending runtime validation.

### Alert summaries, elite barrages and paired proximity (Q97–101 responses)
- Q97 asks "what are these?" about paired center messages: INSERTION: SUCCESSFUL then ORDER: INVESTIGATE, and ANOMALY: INDIVISIBLE-CLASS then INTELLIGENCE: {percentage}; each second line arrives 1 simulation second later. This asks whether both lines expire together or each on its own lifetime; neither chosen. Explain before requesting a selection.
- Q98 A: when the ordinary alert queue fills, combine queued events into counted summaries preserving event types and counts instead of discarding oldest unseen notices. Normal arrival order/identical-pending coalescing retained; exact capacity/summary copy/summary order OPEN, no priority reordering approved.
- Illustrative Q98 scenarios requested by the Administrator (hypothetical, not measured runtime or approved new copy): if several single-family swarm announcements fill the queue, summarize each actual family with its count; if simultaneous pickups/level/boss-death notices fill it, aggregate repeated event types and retain each type/count. Capacity is not yet chosen. Aim/OVR slowdown alone is not claimed to overflow queues because notices/events follow simulation time.
- Q99 write-in: "when elite barrages will occur so the player knows the cooldown will be extremely short." Use advance elite-barrage notification as the escalation trigger, retaining first-barrage notice. The short cooldown is between barrages, not a selected shorter warning-to-impact duration. Exact advance timing, repeat-notice cadence within rapid elite sequences and explanatory copy remain OPEN; no count/aggression threshold selected.
- Q100 A with clarification: fused Hierarchs stay close and move in tandem; no additional inheritance distance limit while partner connection is intact. Preserve no inheritance after severance (Q80); exact separation/motion values unchosen.
- Q101 literal response: "B, multiplicative". Offered A was multiplicative (base 100 +50% upgrade =>150, then doubled =>300), offered B additive (+50% +100% =>250). Selection and descriptor conflict. Preserve both literally; do NOT approve either 300 or 250 until the Administrator clarifies. EXP buff duration/editor numbers remain OPEN.
- Historical checkpoint: Q97 expiry/Q101 arithmetic were unresolved here and are resolved by the latest-clarification section below. No game/card/editor/art/audio/deploy/version changes.

### Latest clarifications — Q97, Q98 and Q101 (supersede earlier unresolved notes)
- Q97 A: authored insertion/order and boss/intelligence pairs expire together; the second line starts their shared display lifetime. Exact lifetime remains tuning; keep the two-center-row/third-replaces-oldest policy.
- Q98 latest: separate swarm events close together produce separate alerts consecutively in occurrence order. No automatic merging based on proximity/identical swarm type. Simultaneous multiple swarms are ABBERANT swarming, already covered by ANOMALY: ABBERANT SWARM (ID 52); exact eligibility/simultaneity window OPEN. This supersedes the illustrative six-Shiver/four-Lancer swarm-summary example, not the underlying separate spawn/coordination roles.
- Q98 "that's fine" retains counted overflow handling for other ordinary types when the actual bounded queue fills; the repeated VIT/NVN pickup example remains illustrative, not chosen copy/capacity. Default is consecutive occurrence order. Do not introduce more clutter-driven aggregation now; revisit if in-game playtesting proves distracting. No priority reordering.
- Q101 explicit "additive" resolves earlier "B, multiplicative": +100% EXP pickup adds to other EXP percentage bonuses; base100 with +50% upgrade and pickup =>250, not300. Collection-time application to preexisting crystals retained; no permanent upgrade-wide bonus.
- Earlier question-only/contradictory notes above are historical evidence superseded by this section. Q97/Q101 no longer need clarification. No new numeric duration, card rank value or implementation approval inferred.

### Final policy batch (Q102–119)
- Q102 A: enemy armor is percentage damage reduction.
- Q103 A with wording correction: BMR penetration ignores a PERCENT of the enemy's armor, not percentage points. Example only, not a card value: 20% penetration against 50% armor leaves 40% reduction. Preserve user's word "percent"; no new penetration coefficient.
- Q104 A: Rampart living body blocks walking/DSH; SLC crosses with valid destination. The Administrator requested checking ordinary-enemy movement: source-only audit of main ecfeecf finds ordinary contact damage without hard player/enemy blocking or player-driven push-aside; separation is enemy-to-enemy. See docs/audit/normal-enemy-contact-2026-11-03.md. No runtime test or ordinary-enemy redesign claimed.
- Q105 A: local aura-cap strength comparison uses elite rank first, effect potency second; exact equal-rank cross-type comparison/ties remain tuning.
- Q106 A: Indivisible arena contraction follows elapsed fraction of its deadline, intelligence determines severity; not remaining health.
- Q107 write-in: full-run average intelligence, measured every 1–3 seconds, prioritizing accuracy. Retain simulated-time weighting and spawn snapshot. Current main already integrates intelligence * dt each simulation update and freezes integral/time at boss spawn; this is finer-grained and must not be discarded merely to downsample. No shared-versus-boss-only deadline tier table chosen; exact mapping remains balance work.
- Q108 B: redesigned Indivisible attack roster must be proposed/approved before encounter implementation. Claude owns the proposal; no new attacks invented.
- Q109 write-in: default SWP starts with right-click only when no other weapon is being triggered, not hold. LMB immediately fires at "minimum distance" (literal wording retained); drag increases radius and LMB confirms; subsequent RMB always cancels. Optional Controls toggle uses hold RMB/drag/release to cast. If cursor is beyond max range but inside arena, clamp cast to nearest legal point to cursor; accurate preview required. Preserve outside-arena rules. **[RESOLVED by the Administrator]** "smallest strike-area; minimum radius." Immediate LMB uses the minimum footprint radius at the selected center, not minimum distance from player. This explicit clarification supersedes the earlier ambiguous wording.
- Q110 A: after wholly outside rejection, show BLOCKED: SWP, stay in targeting for adjustment, no payment/cooldown.
- Q111 A: controller mapping is a separate pass after keyboard/mouse controls stabilize.
- Q112 A: fixed difficulty presets for reduced aim slowdown; values through testing. Existing baseline 0.5% and aggression independence retained.
- Q113 A: replacement EXP pickup alert SURGE: EXP, duration unchosen; Q101 additive accounting retained.
- Q114 latest: REMOVE ALL barrage text alerts. Visual language teaches barrages; existing swarm alerts when elite Torrents swarm are sufficient. This supersedes first-barrage, escalation and Q99 elite-barrage warnings. Retire stable ID29 and policy43 without reusing IDs; do not remove telegraphs or fabricate a swarm event per shot.
- Q115: see Q114; no separate barrage-alert cadence/wording decision remains.
- Q116 correction: RANDOM ONLY biome selection for now, superseding earlier player-selection/Random option. Availability/unlock pool not selected.
- Q117 B: independent equal chances among available biomes; consecutive repeats allowed.
- Q118 A: Claude proposes each biome's mechanics for separate approval; no hazards/modifiers selected here.
- Q119 A: shelve aggression-exclusive resource idea, retain approved NVN economy. Former O-39 removed from active open register and recorded among excluded/deferred ideas.
- All explicit holds, card/editor ownership and separate implementation/runtime acceptance preserved. This ends the broad policy questionnaire; Q109 wording is now clarified as smallest strike area/minimum radius; no outstanding focused clarification remains from this questionnaire. Next work is documentation reconciliation/review, branch smoke, Claude design proposals and separate engineering/migration/balance.

## Remaining work / next batch
- Broad policy questions Q1–119 recorded. Do not generate more batches from numeric tuning/editor/test work. Q109 is clarified: immediate LMB casts the minimum-radius footprint at the selected center; deadline tier table remains explicit balance work, not a selected A/B mapping.
- OVR collapse/front/dome numeric tuning remains OPEN; existing-held duration/cooldown normalization (do not reopen unless the Administrator chooses), NVN cost/recovery balance, exact positive minimum/rounding and temporary EXP-pickup duration (Q101 additive stacking and Q113 SURGE: EXP copy settled); ordinary rarity offsets/repeatables; permanent progression architecture explicitly held; Claude-proposed biome hazards/modifiers and Random availability (independent equal weights/repeats chosen Q117); remaining learning/defense tuning and alert presentation. Q98 overflow and Q100 inheritance range resolved; Q114–115 supersede Q99 and remove all barrage text alerts.
- Honor newer main artillery decisions (O-34 superseded): never restore old 9–12 hard cap or removed ring cap. Refresh current main before any next edits.
- Opening alerts 40/41 suspended; music/art/Card Editor remain Claude's lane. No game/card/editor/deploy changes authorized by this docs session.
- Inspect O-40 reconciliation, O-17, O-25 real-device work, editor-only O-07/O-08/O-46/O-47 separately; do not treat tests/editor work as unanswered design percentages.

## Validation and handoff
- Exact remote main snapshot: ecfeecf79519992355b68fa101f00e060296fc72. Latest main art/audio/performance/controls work preserved.
- Static Markdown scope/content checks only; no executable repository/browser is present in this chat workspace, so current-branch smoke NOT RUN. Do not reuse earlier agents' SMOKE PASS.
- No equivalence/benchmark/device FPS or human acceptance claimed. Draft PR until Claude/credentialed runner completes required branch-current smoke.

## Retained earlier approvals — T03a reconciliation
The Q1–119 revisions do not supersede unrelated Nov 2 approvals. The [41-row removal map](../audit/pr20-removal-map.md) records the clause-level evidence. Restored in design.md §11: ordinary command/aura and permanent enslavement rules, vulnerable tactical approach and existing two-body presentation, future higher-difficulty variants, recruitment/spawn eligibility, ordinary-Hierarch death berserk, linked-defender interception and the provisional 0/30/60/90% brain-reduction table, plus linked-unit coordination/damage/modest-health benefits. Nov 3 finite-reserve funding, independent paired HP/shields, intact-pair inheritance, no-cascade severance, segment siphoning and damage-only NAM explosion remain controlling where they revise Nov 2. DRN base-form/presentation/card-migration details and NAM brain/subordinate efficiency are also retained. This is preservation of previously recorded approvals, not another response batch, new tuning or implementation acceptance.
