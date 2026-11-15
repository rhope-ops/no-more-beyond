# GPT task: the Administrator's pending design decisions (Nov 2)

**Branch:** `gpt/design-decisions-nov2` from current `origin/main` → pull request to `main`. Claude reviews and merges.
**Allowed files:** `docs/design.md` (small find-and-replace edits only, never a whole-file rewrite), `docs/changelog.md`, this file, plus new files under `docs/tasks/` or `docs/audit/`. No game code, no `catalog.js`, no `data/cards.json`/`editor-copy.js`, no Card Editor writes, no deploy.

## How to run the session
The Administrator decides; you propose. For each item give 2–3 options with trade-offs (numbers where possible), recommend nothing as settled, and record only what the Administrator explicitly answers. Mark answered items [APPROVED] (or [APPROVED provisional tuning]) with "the Administrator, Nov 2". Leave unanswered items [OPEN]. Keep a running summary at the end of this file so the session can resume.

## Decision queue (blocking order)
1. **Card Editor migration (blocks Claude's card sync):** the four Force policies from `docs/audit/rebuild-readiness-2026-10-31.md` (MANUAL in conformance); NAM card wording for the siphon model (O-37, `docs/tasks/combat-card-migration.md` table: NAM_force, NAM_generation, NAM_recurrence, Event Horizon, Tidal Lock, Singularity, permanent NAM nodes); Delta P role; Generation vs Recurrence cycle rows (O-07). The output should be wording/values Claude can enter into the editor, or an explicit "hold".
2. **O-48** (Hierarch tactical control, the six Segment 17 questions) and **O-49** (NAM blast-link severance vs pull/network siphoning; old takeover/recovery rules vs permanent enslavement/fusion/berserk).
3. **O-50 remainder.** The aim time scale is resolved: 0.5% is BUILT in v50. Still open: CLR movement while charging vs stationary aim; whether another ability cancels the current aim; shield energy/penetration vs full CLR bypass; OVR clock/boundary/legacy upgrades/projectile budgets; instant interception vs amber/green feedback; artillery saturation vs a guaranteed SLC pocket; whether aggression applies to new or existing enemies.
4. **Tuning items the Administrator can judge after the v50 playtest:** O-34 artillery, O-35 alert wording/priorities, O-36 boss/Mega emergence, O-37 NAM/OVR numbers, O-38 aggression curves.
5. **Music (O-23):** in-run rotation (Core Collapse newest / Kaleidoscope / Tidal Dominion) and boss score (Siege Mind) are decided and BUILT (Nov 2). Still open: roles for Jovian Mass, Great Red Silence and Celestial Ascendant (e.g. menu, death screen, phase tracks, unused), whether to keep the unchosen Sovereign and Fracture/Unison auditions, and full-length development.

## Checks before pushing
`git fetch origin` and confirm `git merge-base --is-ancestor origin/main HEAD`; `git diff --check`; smoke (`.venv/run_smoke.py`) must still pass. Docs only, so equiv/bench are not needed. Never force-push.

## Running summary
- [APPROVED] the Administrator, Nov 2 (corrected): SLC PWR = damage/explosion radius; GEN = travel range; AUX = cooldown/NVN consumption. Supersedes the initial B answer's travel-range assignment. General categories permit weapon-specific assignments; no restored retired geometry caps or new rank values.
- [APPROVED] the Administrator, Nov 2: SWP PWR = damage/explosion radius per missile, not telegraph footprint. NAM/CLR PWR = damage-only; destination paths for removed geometry gains remain [OPEN O-07].
- [APPROVED] the Administrator, Nov 2: migrate confirmed NAM siphon wording now; hold effects/rows requiring new designs or values. No approval of ordinary extra cores, repeated collapses or projectile-conversion values. One ordinary core; additional cores require explicit Mythic.
- [APPROVED] the Administrator, Nov 2: Delta P improves CLR energy efficiency through shields; coefficients [OPEN].
- [APPROVED] the Administrator, Nov 2: GEN generally owns ordinary cycle/cooldown reductions; vary by weapon, including SLC cooldown on AUX. Replacement AUX effects/rows remain [OPEN O-07].
- [APPROVED] the Administrator, Nov 2: O-48 baseline answers 1A/2A/3A/4A/5A/6B: enslaved-unit intelligence only; immediate 100% influence; strongest-only overlap; near-certain advanced tactics at high intelligence; sum remaining fusion health without added durability; interruptible approach then protected commitment. Exact timing/protection/defensive-stat details remain open.
- [APPROVED] the Administrator, Nov 2: both Hierarchs sustain 100% for some time before one tactically evaluates merging versus separate groups (e.g. opposite field sides). Not an automatic hard-coded merger on reaching threshold. Duration/evaluation details open.
- [APPROVED future difficulty direction] the Administrator, Nov 2: enslavement-time intelligence growth, stacking ordinary command bonuses, extra fusion durability and faster fusion belong to higher difficulties, which are not implemented. No values approved.
- [PLAYTEST / APPROVED direction] the Administrator, Nov 2: died at first artillery barrage; excessive telegraph count and extremely fast impacts. Easier opening artillery is required; exact density/warning/ramp remain [OPEN O-34]. No code tuning performed.
- [APPROVED provisional tuning] the Administrator, Nov 2: first artillery barrage ~9–12 cells TOTAL, 3 s warning at normal world speed; gradual time-based density/speed ramp over first 2 minutes. Ramp curve/later endpoints/clock anchor [OPEN O-34]. No code change.
- [APPROVED] the Administrator, Nov 2: NAM severance both progressively during siphoning and for remaining eligible links at detonation. Either endpoint inside blast radius qualifies; crossing segment alone does not. Brain/subordinate siphon-efficiency distinction retained.
- [APPROVED] the Administrator, Nov 2: exclusive ownership and physical fusion replace remote takeovers/nested brains. Elite Hierarchs can enslave elites; ordinary Hierarchs cannot.
- [OPEN] Next: remaining O-49 severance threshold, recovery/reacquisition and defender protection; then O-50. Artillery exact ramp/endpoints await further tuning decisions.
- Main update dc9bc93 reports Claude's baseline smoke failure at b76ba17 (NAM dealt no damage, 3/3); undiagnosed, not attributable to this docs branch. Preserve that handoff and require current-branch smoke before merge.
- [APPROVED] the Administrator, Nov 2: siphon severance at external-NVN depletion; released berserk survivors permanently damaged and cannot be enslaved again. Other combat/NVN consequences of damage remain [OPEN], not inferred.
- [APPROVED] the Administrator, Nov 2: retain 1/2/3+ link brain reduction 30/60/90% (0 links = 0%) plus existing physical screening. Baseline Hierarch starts alone; higher intelligence/difficulty grants additional enslaved starting units; exact counts/scaling open.
- [APPROVED] the Administrator, Nov 2: CLR movement throughout charge; another ability request cancels current aim/charge and enters the new ability. Existing RMB cancel-only gesture retained.
- [OPEN] Next batch: clarify permanent-damage scope, then remaining O-50 shield model/OVR clocks/boundaries/interception/artillery/global aggression. No numeric card values inferred.
- [APPROVED] the Administrator, Nov 2: permanently damaged berserk units gain move speed and path directly at player regardless of unit type; no additional combat/NVN penalty inferred. Speed gain open.
- [APPROVED] the Administrator, Nov 2: CLR 100% damage against shields unless explicit shield % reduction applies; reduction increases with elites/aggression. Rampart physical screening is distinct from NVN shields, which spawn by type/aggression. Coefficients/eligibility open.
- [APPROVED] the Administrator, Nov 2 (clarified): Monolith exposed core extremely fragile; brief follow-up usually kills it. Exact values open.
- [APPROVED] the Administrator, Nov 2: OVR aimed abilities require Omniversal unlock; once unlocked "aim speed during OVR is equal to the normal speed", apparent extension from player perspective only, no actual timer extension. Exact meaning/clock open. Duration upgrades can exceed 2-second BASE; gains/cooldown normalization open.
- [APPROVED] the Administrator, Nov 2: SLC escape pocket guaranteed; extreme intelligence and higher difficulty may require almost perfect timing. Global aggression affects spawns only; Hierarch aura can upgrade existing units.
- [OPEN] Next batch: Monolith core clarification, OVR normal-speed meaning/clock and boundary interactions, interception feedback. Preserve unresolved decisions.
- [APPROVED] the Administrator, Nov 2: Omniversal-unlocked OVR aim = normal 0.5% simulation; OVR countdown advances at simulation speed during aim (0.5%), not a raised duration value. OVR clock outside aim still open.
- [APPROVED] the Administrator, Nov 2: bubble starts at zero/player centre. New SWP projectiles do not fire and should not overlap bubble; clarify pre-existing missiles/queued casts/passive interception and other boundary cases. NAM outruns expansion, which propels it outward and can accelerate it if needed.
- [APPROVED provisional timing] the Administrator, Nov 2: interceptor travel ~0.2 s maximum, cancellation on offscreen arrival then amber→green; no visible interception explosion. Exact clock/stage/persistence open. User curious about visual appearance; concept illustration, not gameplay implementation.
- [OPEN] Next: clarify OVR/SWP/NAM/DRN boundary cases requested by the Administrator; remaining interception timing-clock/stage details and OVR active clock outside aim.
- Session preference: batch several related questions per response; record only explicit answers.
- [OPEN] Remaining card replacements/values are held for explicit decisions/editor work; the policy/wording batch is answered. O-48's six policy questions answered; its remaining tuning stays open. Early-artillery initial targets and first O-49 policy batch now answered; continue remaining O-49 details. Later O-50/tuning/music items remain open.
- Remote branch created from main at `0fa989ca93fab7ac6807c515b7c64b47507773a7`. Local fetch failed (`.git/FETCH_HEAD`: permission denied); use GitHub APIs and verify main ancestry before branch writes. No local game/card files edited.
- Validation limitation: local checkout is older than the remote branch. A local smoke run cannot validate current main; Claude must run branch-current smoke before merge. No equivalence or performance claim.

- Integrated main's Nov 2 v51 music handoff at `b76ba17`: rotation/boss score already decided; remaining music questions narrowed accordingly. Main merge preserves all gameplay/music files unchanged relative to that main snapshot.

- Follow-up main 8d25723 changes only tools/smoke.py to wait up to 20 s for NAM damage instead of fixed 4 s; diagnosis attributes prior failure to slow-host simulation timing. Preserve this test fix; current-branch smoke still not run here.

- Synced main through `4738cbe` in this checkpoint; main changed none of this session's three docs. Branch-current smoke remains unrun; only added-line whitespace, ancestry and docs scope verified.

### Latest checkpoint: OVR boundary follow-up
- [OPEN; tentative preference] the Administrator, Nov 2: airborne SWP missiles may disable/destroy on bubble contact ("maybe B"). Not approved.
- [APPROVED] the Administrator, Nov 2: cancel unlaunched SWP salvo remainder; passive SWP counter-missiles disabled during OVR.
- [APPROVED] the Administrator, Nov 2: existing NAM core outside; clip pull/siphon field overlapping bubble. Bubble continues pushing NAM away if it catches the core.
- [APPROVED] the Administrator, Nov 2: drones collapse onto player as OVR begins; drain/protection/redeployment not inferred.
- [OPEN] Next batch: confirm tentative airborne SWP handling, cancelled-salvo economics, DRN collapse/resume/drain, and OVR clock outside aiming/interception timing clock. Remaining O-34–O-38 tuning and music queue still pending.

### Latest checkpoint: OVR economics/clock and feedback
- [APPROVED] the Administrator, Nov 2: cancelled SWP launches receive no refund; whole salvo launch window about 0.2 s or less, possibly instantaneous. Exact instant/short-burst cadence open; do not infer payment/damage changes.
- [APPROVED] the Administrator, Nov 2: DRN sniper and active perimeter stop during OVR. Active shuts off with no drain, requires manual reactivation afterward. Passive restart timing open.
- [APPROVED] the Administrator, Nov 2: OVR countdown runs in real time outside aiming; Omniversal aim still advances countdown at 0.5% simulation pace.
- [APPROVED] the Administrator, Nov 2: bright-green cancelled-cell flash then faint green through scheduled impact.
- [OPEN] Interceptor clock unanswered: user asked whether this is the Stalker. Clarified SWP counter-missile belongs to player; Stalker is an enemy. No timing-clock decision inferred.
- [OPEN] Next batch: interceptor clock, upgraded-duration cooldown normalization; then remaining artillery/alerts/emergence/NAM/aggression tuning. Tentative airborne SWP destruction remains open.

### Latest checkpoint: alert inventory requested before further decisions
- [APPROVED] the Administrator, Nov 2: automatic SWP interceptor travel follows simulation time; aiming delays these missiles too. Mark processing demand and profile FPS impact before acceptance. Current redesigned interception is not implemented; no burden measured here.
- [HOLD] the Administrator, Nov 2: upgraded-duration OVR cooldown formula undecided (option C).
- [APPROVED testing direction] the Administrator, Nov 2: choose artillery warning floor over the round through tests; elites/intelligence/aggression lower it further. Run movement/SLC/SWP upgrade build matrix and propose tuning afterward. No numeric floor/modifiers chosen; tests pending.
- [APPROVED] the Administrator, Nov 2: later barrage density follows surviving Torrent count; first-barrage plus major-escalation alert policy; boss AND Mega emergence 4 s total, stage breakdown open.
- Current priority: show all alerts and triggers before ANY further doc-decision questions. Inventory `docs/audit/alert-inventory-2026-11-02.md` distinguishes source-confirmed runtime, approved pending implementation and legacy hidden outputs. Source inspection only, not visual/runtime validation.

### New-chat handoff
- Numbered alert inventory now has stable review IDs #1–43, separate phase/boss/readiness variants. Preserve IDs on replacement/retirement; append future IDs. #43 is approved replacement cadence for current runtime #29.
- Continuation prompt: `docs/tasks/archive/design-decisions-nov2-next-chat.md`. The Administrator's immediate priority remains alert replacement review before any other document decisions. No new gameplay decision in this indexing checkpoint.

### Latest checkpoint: numbered alert replacements / swarm-warning priority
- [APPROVED] the Administrator, Nov 2: exact replacements and removals saved in alert inventory checkpoint; #1–43 preserved, #44 tagged-card integration and #45 VIT nominal recovery appended. #6 omitted/unreviewed, not removed. #30–43 review continues.
- [APPROVED] VIT critical <=20%, no repeat until nominal >=80%; weapon obtained only first unlock; tagged cards get separate integration alert. Acquisition replaces collection category Accumulation everywhere; collection power-up removed after arena-wide upgrade. No effect/value changes inferred for renamed surge notices.
- [OPEN] #22 legacy phase1 immunity explanation provided (existing 30 s cooldown, rank-based duration); no removal approved. #23 is camera stage, distinct from actual #30–32 spawn notices; user requests split. Their replacement wording/timing remains open.
- Immediate next response: explain #22/#23 concisely, show current #30–32 and options for swarm warning copy/timing; flag #7 trigger mismatch. Finish alert review before other design questions. Existing #33–43/#6 await review.
- Checks: remote main still 4738cbe; PR #12 open/draft, head fd1a96e at start. Docs-only scope, stable IDs and added-line whitespace checked; current-branch smoke NOT run. Artillery build matrix/interceptor FPS profiling pending.

### Latest checkpoint: swarm wording/timing and corrected #7
- [APPROVED] the Administrator, Nov 2: #7 DELEGATION: NULL fires at 14:00; supersedes old boss-Needle trigger. #22 SURGE: FAILSAFE (effect unchanged); #23 HORIZON: INCREASED (camera stage).
- [APPROVED] the Administrator, Nov 2: spawn notices #30–32 ALERT: {UNIT NAME} SWARM; new #46 ANOMALY: {UNIT NAME} SWARM on coordinated behavior beginning. Use canonical unit names, not unit types; existing IDs preserved. No new mandatory coordination imposed.
- [OPEN] Eligible behavior events, mixed-unit group wording, repetition/priority; #7 and #9 both at 14:00 require presentation decision.
- User requests next questions: continue remaining alert review (#6, #33–42, #44 eligibility), then remaining O-35 policy as needed. #43 shares #29's approved copy/cadence; thresholds still OPEN. No re-asking #22/#23 disposition.
- Current-branch smoke NOT run; requested artillery matrix and interceptor processing/FPS profiling remain pending. Docs-only/whitespace/ID/scope/ancestry checks only.

### Latest checkpoint: grouped current alert view / aggression / tentative boss deadline
- [APPROVED] the Administrator, Nov 2: #6 AGGRESSION INCREASED: {TIER}; new #47 AGGRESSION DECREASED: {TIER} on tier decrease. #9 at 14:00, #7 at 14:55 (supersedes 14:00). #33 message removed for now. #40–41 suspended pending cutscene integration. #44 tagged cards only, no rarity-based automatic selection.
- [APPROVED notice, punctuation OPEN] #42 answered "correct" after a question offering existing and colon variants; clarify punctuation only. #34–39 unanswered.
- [OPEN tentative proposal] might remove unavoidable damage; probably 3 min auto-loss from full boss spawn, density notices every 30 s, critical at 1 min remaining, supercritical at 30 s, cataclysm/white Indivisible blast -> blackout/disconnection -> normal defeat SIGNAL: LOST. Preserve tentativeness; do not approve damage removal, timer, intelligence applicability or terminal sequence. Reserve #48–50 for proposed density copy.
- Grouped current inventory now appears first (all #1–50 exactly once in current view), historical runtime/checkpoints retained below. Grouping is editorial, not approved priority/routing.
- Next batch: confirm tentative boss package/intelligence scope/cadence; readiness #34–39; #42 punctuation; swarm repeats/mixed names and notification priority. Suspended opening questions stay suspended. Other O-34–O-38 work after alerts.
- Current main refreshed 4738cbe; docs-only scope/added-line whitespace/stable IDs/ancestry checks. Current-branch smoke NOT run; artillery matrix and interceptor FPS profiling still pending.

### Latest checkpoint: boss deadline approved / scaled warnings / serial alerts
- [APPROVED] the Administrator, Nov 2: full previous tentative terminal package approved: remove unavoidable damage; auto-loss cataclysm, overwhelming white Indivisible blast, blackout/disconnection, normal defeat SIGNAL: LOST. Applies to every encounter. 180 s baseline starts fully spawned; higher intelligence/difficulty removes 15 s per level.
- [OPEN] "Level" scale/combination, duration floor, countdown clock, simultaneous kill-expiry priority. Do not assume player LVL, invent coefficients/floor or keep old low-intelligence exemption.
- [APPROVED] boss intelligence at spawn determines skills/damage/decision making; exact intelligence input remains OPEN.
- [APPROVED] density notices #48–50 equally spaced based on encounter duration/intelligence/difficulty; first notice delayed, not immediate. [APPROVED provisional tuning] ~30 s baseline toward ~15 s first warning. Exact spacing/count/critical-supercritical positions OPEN; fixed 60/30 remaining from old proposal needs reconciliation.
- [APPROVED] #34–39 RDY: {ABILITY}; #42 DISABLED: {ABILITY}. Announce every swarm spawn/coordination event. Competing alerts flash serially, no overlap; smart combination only if too dense. Timing/order/bounded backlog OPEN.
- Next concise batch: deadline level definition/combination, floor, scaled warning positions, countdown clock, series display timing/backlog. Do not re-ask approved copy/events/terminal package. #40–41 remain suspended.
- Docs-only checks: stable grouped IDs #1–50, added-line whitespace/scope/main ancestry; current-branch smoke NOT run, artillery matrix/interceptor FPS profiling pending.

### Latest checkpoint: additive reduction / 60-second floor / sixths / simulation clock
- [APPROVED] the Administrator, Nov 2: difficulty and intelligence reductions separate, additive, not multiplicative; no universal combined 15 s/level. [APPROVED provisional tuning] difficulty 5/10/15 s per level; clarify whether these are alternative coefficients or a progression. Intelligence reduces duration further, mapping/value OPEN.
- [APPROVED provisional tuning] minimum duration 60 s. Conceptual T=max(60,180-D-I). No new coefficients chosen.
- [APPROVED] countdown simulation-time; proportional sixths accepted: #48 T/6,2T/6,3T/6; #49 4T/6; #50 5T/6; expiry T. Five notices + expiry, not six notices + expiry.
- [OPEN numeric conflict] T=60 yields first notice 10 s; prior provisional first-delay range had 15 s lower target. Ask whether accepted proportional schedule supersedes that older provisional target; do not silently shift/clamp.
- [APPROVED] sequential presentation reaffirmed. [OPEN tentative styling] critical alerts perhaps brighter neon red/larger/different flashing. No critical queue jump, flash duration, size or color selected.
- Next concise batch: difficulty coefficient interpretation, intelligence reduction scale/value, first-warning numeric reconciliation; then resume unresolved design queue without re-asking resolved alert copy/clock/floor/terminal sequence. Critical styling/backlog can remain OPEN pending preview/performance validation.
- Current-branch smoke NOT run; artillery build matrix and interceptor processing/FPS profiling remain pending. Docs-only whitespace/ID/scope/ancestry checks only.

### Latest checkpoint: conservative coefficients / alert timing reconciled
- [APPROVED provisional tuning] the Administrator, Nov 2: use 10 s removed per difficulty level and 10 s per intelligence tier, separate/additive; retain provisional 60 s minimum. Previous 5/10/15 were alternatives, not progressively larger steps. Provisional T=max(60,180-10D-10I); tier/reference definitions still OPEN, no player-LVL mapping.
- [APPROVED] first warning at 10 s for T=60 and proportional 10/20/30/40/50 s schedule accepted; older provisional 15 s lower target superseded. Intent: first notice not instant. Do not reopen this reconciliation.
- Alert copy/cadence review substantially answered; #40–41 remain suspended. Remaining visual/series backlog/mixed-name/escalation details OPEN. Proceed to remaining design queue rather than repeatedly reopening resolved alerts.
- Next related batch may resolve OVR airborne SWP (tentative destruction), airborne interceptors, passive DRN restart, boss kill/expiry ordering and boss/Mega 4 s emergence staging. Duration-upgrade OVR cooldown formula stays held unless the Administrator chooses to revisit.
- Docs-only stable IDs/whitespace/scope/ancestry checks; current-branch smoke NOT run; artillery build matrix and interceptor processing/FPS profiling PENDING.

### Latest checkpoint: SWP ascent/return / DRN manual / exact expiry / concurrent emergence
- [APPROVED] the Administrator, Nov 2: active SWP initial launch/ascent fast enough OVR formation never overlaps; once out of sight, return takes time and return speed can increase through upgrades. Supersedes tentative destruction on bubble contact, not instant impacts. Exact speeds/travel/return and returning-path bubble geometry OPEN.
- [APPROVED] counter-missile launch likewise clears bubble formation; already-airborne missiles continue interception and slow with simulation outside bubble when OVR starts. No new active/passive SWP launches during OVR, unlaunched cancellation/no refund unchanged.
- [APPROVED] passive DRN manually reactivated after OVR too; no automatic mode restart. Control/fee handling OPEN, no invented passive activation charge.
- [APPROVED] boss death with time >0 wins; alive at 0.00 loses; increments as fine as 0.01 s. No grace or zero-time win; retain simulation clock.
- [APPROVED] boss/Mega emerge throughout four seconds while warnings flash; no 2+2 or 3+1 staging. Detailed curve/door/release choreography OPEN.
- Next: remaining concrete interaction gaps (SWP descending return/bubble, DRN restart control, intelligence-at-spawn input), then O-34–O-38 tuning; do not re-ask these five resolved decisions. Artillery matrix/interceptor profiling require separate authorized engineering/harness; not done in docs-only lane. OVR duration-upgrade cooldown formula held.
- Checks: stable #1–50, added-line whitespace, docs-only scope/main ancestry; current-branch smoke NOT run, artillery matrix/FPS profiling PENDING.

### Latest checkpoint: corrected DRN restart / average intelligence / simulation alerts
- [APPROVED correction] the Administrator, Nov 2: passive DRN automatically resumes at OVR end; active requires manual input. Supersedes preceding both-modes-manual answer. No passive restart key/fee inferred.
- [APPROVED] run-average intelligence snapshotted at boss spawn determines skills/damage/decision making. Do not re-ask current-vs-average; exact average-to-deadline-tier mapping OPEN.
- [APPROVED] alerts outside bubble and occur/animate at simulation speed; aim/OVR slows playback. [APPROVED classification] mixed-unit coordination is swarm behavior, alerts TBD. Do not choose separate/combined unit names yet.
- [QUESTION, not decision] SWP return: the Administrator asked when it returns/if targeting self. Explain return is active missile descent toward chosen ground area after initial ascent/offscreen travel; return delay unchosen. Near-player target or bubble moving into target area exposes OPEN descending-path interaction; no hold/boundary detonation/destruction/passage approved.
- Next: answer SWP clarification and resolve intended descent/bubble rule only if needed, then remaining O-34–O-38 tuning. Keep mixed-unit alert design TBD and opening #40–41 suspended. Existing matrix/interceptor profiling needs separate engineering task, not performed here.
- Checks: stable grouped #1–50, added-line whitespace/docs-only scope/main ancestry; current-branch smoke NOT run; artillery matrix/interceptor FPS profiling PENDING.

### Latest checkpoint: SWP return/strike delay and bubble-contact explosion
- [APPROVED provisional tuning] the Administrator, Nov 2: return/strike delay about 1.5–2 s to prevent targeted units moving far; exact timing endpoints/clock OPEN, return-speed upgrades retained without invented ranks.
- [APPROVED] descending missiles slow at simulation speed outside OVR; if expanding bubble reaches one, it explodes on contact; if it reaches fully expanded bubble, same explosion on contact. Initial ascent still too fast for formation overlap. User's "too slow" phrasing does not negate either explicitly approved contact case.
- [OPEN] contact blast damage/radius/interior effect, exact contact geometry and whether scheduled ground-impact accounting transfers/cancels. No player damage/duplicate blast/ground cancellation inferred.
- Prior return-question-only checkpoint superseded. Next related batch can settle return timing clock/endpoints, contact-explosion effects/accounting, then remaining O-34–O-38. No repeat of ascent/DRN/intelligence/alert-clock decisions.
- Docs only; stable #1–50, whitespace/scope/main ancestry checks. Current-branch smoke NOT run; artillery matrix and interceptor processing/FPS profiling PENDING.

### Latest checkpoint: instant launch / offscreen-to-impact clock / normal contact blast
- [APPROVED] the Administrator, Nov 2: instantaneous SWP launch, extremely fast ascent out of sight. Provisional 1.5–2 s is offscreen-to-impact in simulation time, not input-to-impact. Prior ~0.2 s/instant cadence choice resolved in favor of instant.
- [APPROVED] missile produces normal damaging explosion at OVR contact, replacing intended ground impact. No second ground blast. Interior blast reach/contact geometry and numeric phase/upgrade values remain OPEN; no special player damage inferred.
- User requests bulk questions and estimated percentage left across design doc. Register has 42 broad entries; includes partially answered decisions, tests/editor work, suspended opening and concurrent audio lane. Any percentage is a rough discussion-work estimate, not item-completion or implementation coverage. Do not treat all 42 as untouched or resolved entry rows as automatically closed.
- Next bulk batch: NAM O-37 fuel-to-blast scaling, size/extraction resistance, fuse relationship, elite regeneration delay anchor and Mythic overlap/detonation scheduling. Read relevant NAM sheet; record only answers, no rank values. Artillery endpoint tuning still awaits requested build matrix; music remains Claude audio lane.
- Docs-only stable #1–50, whitespace/scope/main ancestry checks; current-branch smoke NOT run; artillery matrix and interceptor FPS profiling PENDING.

### Latest checkpoint: NAM enhancement / external-only siphoning / uncapped blast
- [APPROVED] the Administrator, Nov 2: use enhancement terminology; basic/enhanced share throw-delay-explosion and fuse time, no new fuse value selected.
- [APPROVED] damage and explosion radius both increase with siphoned/"attracted" NVN, same uncapped model, no maximum. Exact growth function/coefficients OPEN, not automatically linear. Pull radius can increase through upgrades, remains fixed during cast rather than fuel-grown. Category mapping/values editor-owned OPEN; earlier PWR=damage-only not silently remapped.
- [APPROVED correction] internal NVN=dropped on death; external=siphoned by NAM/destroyed by CLR. Supersedes previous internal extraction and death-drop deduction. External reserve eligibility, shield/link relation, destruction vs pickup accounting OPEN. Preserve finite-reserve accounting/EXP unchanged; do not invent external reserves on every enemy.
- [APPROVED] large units resist slow. [OPEN tentative] maybe resist siphon, not approved. Ordinary elite regen delay anchors last siphoning contact; top-tier/boss immediate-after-siphon retained.
- [APPROVED] overlapping two Mythic cores double total extraction rate, not split; conserve finite external reserve. Consecutive throws/shared per-core fuse produce slightly offset detonations. Exact offset/exhaustion allocation OPEN.
- Next bulk batch: external reserve eligibility and shield/link relation, CLR destroyed-NVN accounting, whether external reserve left on enemy drops on death, growth function held/testing versus selection, and pull-radius category destination. Do not re-ask answered enhancement/fuse/rate/detonation policies; no per-rank numbers.
- Docs-only whitespace/scope/main ancestry checks; current-branch smoke NOT run, artillery matrix/interceptor FPS profiling PENDING.

### Latest checkpoint: aggression reserves / temporary aura / GEN radius
- [APPROVED] the Administrator, Nov 2: more external NVN at spawn from aggression tiers makes units stronger in every way, rewards more NVN death loot. Elites enhanced with external NVN by default, substantially more via aggression. Ordinary lowest-aggression baseline amount remains OPEN; no coefficient invented.
- [APPROVED] shield units generate through external NVN; consumption/scaling relationship OPEN. Remaining external NVN drops alongside internal at death unless destroyed by CLR; NAM-siphoned reserve cannot be double-dropped.
- [APPROVED] Hierarchs do not grant external NVN; temporary aura buff, intelligence rapidly falls out of range. Keep prior permanent ownership distinct from aura influence; range departure is not itself severance/berserk. Link reserve source and decay/stat-buff details OPEN.
- [APPROVED] any link severed/depleted causes immediate same berserk state, including CLR; prior permanent damage/no re-enslavement retained.
- [APPROVED] NAM pull-radius upgrades GEN. Blast growth remains uncapped and adjusts through testing; exact curve/coefficients held, do not re-ask cap/curve choices.
- Next bulk batch: losing external NVN vs retained spawn stats, shield generation spending vs scaling, CLR destruction rate, link-reserve source without adding unit NVN, rapid aura-decay tuning, ordinary baseline reserve. These are unanswered consequences, not changes to approved spawn-only aggression.
- Docs-only whitespace/scope/main ancestry checks; current-branch smoke NOT run, artillery matrix/interceptor FPS profiling PENDING.

### Latest checkpoint: immediate weakening / non-consuming shields / 2-second aura recovery
- [APPROVED] the Administrator, Nov 2: external NVN depletion immediately weakens its granted enhancements. Internal death reserve scales with unit size/type. Lowest-aggression ordinary units have no external NVN; elite default enhancement retained.
- [APPROVED] shields generated as byproduct of external NVN without reserve drain. NAM siphons that reserve to weaken shield units, not only Hierarchs. CLR destruction proportional to damage; exact coefficient/damage basis OPEN.
- [APPROVED] Hierarch creates link. Link creation funding/accounting remains OPEN; do not infer transfer cost or subordinate donation from creator identity.
- [APPROVED contextual answer] leaving Hierarch range returns unit to baseline intelligence over 2 simulation seconds (user says "rapidly recovers" in answer to baseline-return options). No linear interpolation/re-entry rule chosen.
- [OPEN] maximum-health/current-health adjustments when external stats drop, shield function, CLR coefficient, funding and exact interpolation. Don't re-ask drain/creator/lowest-aggression/2 s choices.
- Next bulk batch: remaining Hierarch fusion eligibility/commitment protection/defensive-stat combination and berserk speed, with values provisional/held where appropriate; avoid micro-question loops on settled NVN rules.
- Docs-only whitespace/scope/main ancestry checks; current-branch smoke NOT run; artillery matrix/interceptor FPS profiling PENDING.

### Latest checkpoint: vulnerable linked Hierarch pair / shield / 2× berserk
- [APPROVED] the Administrator, Nov 2: aggression speeds decision to merge; no minimum sustained-eligibility time, retain option to add later. Initial ≥100% eligibility retained; falling below after approach starts does not abort.
- [APPROVED correction] never protected, vulnerable throughout; NAM especially potent, no multiplier chosen. Physical single-body fusion replaced by close visible powerful NVN interlink; approach lightning-like effect, two bodies move in unison/orbit in unsettling spider-like manner.
- [APPROVED] powerful NVN shield for linked pair; removing all enslaved units doesn't immediately give unshielded full damage. Shield must be destroyed/removed too. Previous single-body summed-health/no-added-durability model superseded; HP pools, shield shared/separate, group ownership, severance/one-body-death behavior OPEN.
- [APPROVED] berserk move speed +100% (2×). No new health/damage stat bonus.
- Existing 1.5× combined command intelligence and global influence retained pending explicit change, not reopened automatically. No protected-commitment timing question remains.
- Next bulk batch: paired HP/shield, severing inter-Hierarch link, one-body death, subgroup ownership, NVN shield counter behavior. Values remain OPEN.
- Main advanced to e625352 (Claude music replacement/archive); reviewed and preserved music §14/changelog plus entire main tree via two-parent integration. Main audio handoff flags DELEGATION: NULL 14:50 versus our 14:55; leave OPEN, no silent timing choice. Music content no longer GPT rotation; do not ask obsolete auditions.
- Docs-only decision edits; stable alerts unchanged, whitespace/scope/main ancestry checks. Current-branch smoke NOT run, artillery matrix/interceptor FPS profiling PENDING; no claims from main's tests.

### Latest checkpoint: NULL 14:50 / requested checks and PR review preparation
- [APPROVED] the Administrator, Nov 2: #7 DELEGATION: NULL at 14:50 (890 s), superseding 14:55; current inventory/music design reconciled. Main runtime bossApproachAt=895 remains separately owned implementation work, recorded in PR.
- User requested all checks and prepare review request if passed. Remote main e625352 merged via reviewed two-parent integration, preserving Claude audio changes; no game-code/card/editor edits.
- Static checks run on exact connector-fetched remote snapshots: docs scope, whitespace, stable IDs, decision consistency and ancestry. Report docs/audit/design-decisions-nov2-review-checks.md.
- Smoke BLOCKED, not PASS: no Python Playwright or Chromium in cloud runtime; GitHub shell clone lacks credentials. Automatic approval review rejected Playwright dependency installation under user install-permission rule; no retry/bypass. Python smoke/equiv/performance not claimed. PR kept draft pending runtime smoke; requested artillery build matrix/interceptor FPS profiling still PENDING.
- Current unresolved Hierarch linked-pair health/shield/severance/one-body-death/group ownership remain OPEN, not decisions made during review prep.
