# T08 preliminary vagueness and conflict inventory

Evidence preparation only. No values are selected; no `docs/design.md` edits.
T08 remains DESIGN and requires T03 DONE. This review reads the corrected PR #27
candidate `d7f50b6`, not only the older design text on main `d56daa6`. After T03
merges, Claude must check the resulting diff before treating this as final.

[Source design at this review](https://github.com/rhope-ops/no-more-beyond/blob/d7f50b61178b016686c06ef5806d30da562f8486/docs/design.md).
Authority for Q1–119: `docs/tasks/design-decisions-nov3.md` on that same candidate;
Nov 4 D1–D4/T24–T26 in the queue supersede older conflicting summaries.

`T08/approved-inventory.json` retains 138 source blocks with explicit APPROVED
text or an inherited APPROVED heading, exact line spans and source SHA256.
102 blocks have at least one review keyword; this is **not** a count of missing
numbers. Binary policies (e.g. no automatic NAM), conservation rules and visual
references do not require invented constants. Table/list blocks can contain
several rules. The grouped checklist below accounts for numerical and behavioral
gaps across the sections; OPEN-register references consolidate their duplicates.
A001 is status-tag metadata, not a gameplay rule. Source block IDs are audit IDs,
not new design decision IDs. Existing O-nn IDs and owner boundaries remain.

## Missing parameters or definitions to carry forward

No proposed card ranks, recipes or new mechanic designs are authored below.
"Candidate" means what an owner must present or measure, not an approved value.
Rows can aggregate several related source clauses; each missing parameter is
listed rather than treating a whole paragraph as settled by one existing number.

| Gap | Source / blocks | Parameters still needed | Owner / validation |
|---|---|---|---|
| G01 | §1 pillars; A002–003 | Which hardware/display/resolution defines the 60 FPS acceptance floor; scale is an ambition, not a mandatory 20–45k population | ADMINISTRATOR + CC; T06/device profile, O-01/O-25 |
| G02 | §2 opening; A004–008 | Individual shot durations inside ~20 s target; capsule exit/free-control timing; movement threshold; needle position/range bounds; probe investigation motion | DESIGN/CC; O-30 storyboard and input timing |
| G03 | §2 opening; A005–008 | Triangulation timing, whether it has physical collision/damage, sensor-needle submergence; authored Shiver count, release cadence and transition | DESIGN/CC; O-30, no general-roster substitute |
| G04 | §2 returning/discovery; A009–012 | Durable discovery/retry checkpoint; reveal/pan/return durations, pause/restart sequencing and automatic collection edge cases; later-run start fuel | DESIGN/CC; O-42 persistence/retry contracts |
| G05 | §2 guidance; A012 | Exact inactivity timer start within approved 3–5 s guidance range; arrow motion/readability | DESIGN/CC; O-30 user guidance |
| G06 | §2 title/feed; A013–023 | Title fade/pan placement/timing/type treatment; diagnostic scroll rate and font size; sensor baselines/anomalies/copy; initial fictional year >2200; mission autosave cadence; precise skip cut point | DESIGN/CC; O-30/O-31 visual/record tests. Existing wording/date format/iteration semantics are settled |
| G07 | §2 progression + O-02/O-33 | Normal early spawn and health/EXP curve; operational definition of competent/average/weak builds and survival probability; camera population/time/DPS stages | DESIGN/ADMINISTRATOR; 30 s report + human trials, LVL 2–4 at minute one / LVL 60 at 15:00 remain targets, not measured competence |
| G08 | §3 Chrono; A024–030 | Fixed difficulty aim-slowdown preset values; future controller mappings and simultaneous-input edge behavior after keyboard/mouse stable | DESIGN/ADMINISTRATOR; O-43. Baseline 0.5%, aggression independence and CLR sequence settled |
| G09 | §4 fuel; A031–035 | Lower ordinary drop probability, elite/boss/external scale handling, starting-reserve upgrade values, discovery exception; capacity/reduction limits where editor-owned | DESIGN + editor; O-04/O-42. D1 fixes ordinary base 0.5; costs unchanged; do not reopen D1 |
| G10 | §4 recovery; A034–035; §8 A092 | Passive generation rate and active rate/value gains, card/node eligibility and stacking | CC/editor; O-05, collection/generation ledgers |
| G11 | §4/§5 activation; A031/A036; §9 A093 | Base versus NVN-enabled numbers/elite efficiency, first-node cost/prerequisites, migration/reset and first-run guarantee architecture | DESIGN/CC + ADMINISTRATOR; O-41/O-15, **HOLD** on guarantee/architecture until explicit successor decision; T24–T26 owns new tree |
| G12 | §5 paths; A037–040; §8 A089–092 | Post-cap eligible single stats, values/offer weights and offset application/weights above authored minimum | CC/editor; O-07/O-47. Rank cap 10 and return to ordinary spectrum are settled |
| G13 | §5 Mythic/Omniversal; A041–046/A088 | Specific Legendary pairs, transformations, card-specific prerequisite ranks, Omniversal recipes/effects and offer weights | CC/editor; O-08/O-29/O-46/T22; no generic max-rank requirement |
| G14 | §6 BMR; A049 | NVN passive damage/percent-of-armor penetration, fan geometry per upgrade; reviewed base balance | CC/editor + DESIGN; O-12/O-41. Percent versus percentage points already resolved |
| G15 | §6 SLC/DSH; A050–054 | DSH distance/cooldown/invulnerability; arrival displacement extent, transition protection, immovable/immune footprint rules; no-valid-endpoint response; destination shimmer/blocking presentation | DESIGN/CC; O-41. One base charge, sequential recovery, Space release, no DSH fallback and nearest valid shortened endpoint settled |
| G16 | §6 SWP; A055–063 | Conventional/enhanced payload count, damage/blast radius, paid cost/cooldown; min/max footprint radius and centre range; polygon stage thresholds; optional higher small-footprint complexity | DESIGN + editor; O-41/O-45, footprint/impact sampling and ledger checks |
| G17 | §6 SWP passive; A056–057/A061 | Counter capacity/count upgrade mapping, shared recovery, amber/bright-green durations and response budget inside existing ~0.2 simulation-second travel bound | DESIGN + CC/editor; O-45/O-50, late/elite-barrage readability; no reserve automatically held for follow-ups |
| G18 | §6 SWP targeting; A058–062 | Ground projection boundary precision, legal-centre region, two-overlay art and restrained interior motif; missile ascent/return trajectories and phase velocities | DESIGN/CC; O-45/O-50, visual prototype. Q109 minimum-radius click and Q110 rejection persistence are settled |
| G19 | §6 NAM; A064–071 | Shared base/enhanced fuse, base blast damage/radius, throw speed/range/trajectory; slow/pull curve and size resistance | DESIGN + editor; O-37; no early manual detonation, no extra size siphon resistance |
| G20 | §6 NAM reserves; A066–068 | Internal/external reserves by type/size/rank/spawn aggression; enhancement/shield curves, CLR actual shield/hull damage-to-destruction coefficient; eligible regen rates/delays/ceiling accounting | DESIGN/CC; O-37/O-38/O-50; finite-ledger and conservation tests |
| G21 | §6 NAM siphoning; A066–071 | Per-second external/link/network extraction rates, brain-versus-subordinate efficiency, fuel-driven uncapped blast damage/radius function and coefficients; recovery fraction target for weak/developed/perfect placement | DESIGN + editor; O-37; use measured collected fuel, not nominal refund. No new cap/linearity chosen |
| G22 | §6 NAM Mythic; A070–071 | Second-core throw delay, separation bounds, arc randomness; individual replacement card effects/rows needing new design | CC/editor; O-37/T22. Finite shared-pool proportional final split and staggered fuse behavior already settled |
| G23 | §6 DRN; A072–076 | Base/minimum drone count, polygon radius/contact geometry, conventional duration/cooldown, damage/contact interval, slow; enhanced fee/drain and exact shutdown cooldown below 2 s; per-upgrade gains | DESIGN + editor; O-44. Target ordering, ordinary-round interception, beam default passage, no lag/no gaps and OVR restart rules settled |
| G24 | §6 CLR; A077–081 | Nonlinear charge-to-damage function, movement penalty/gains, successive obstruction transmission, shield energy conversion, Delta P efficiency and Rampart bonus; efficient 50%-obscuration implementation | DESIGN + editor; O-12/O-50. 100% shield damage absent explicit reduction is settled; numerical baselines are pre-balance |
| G25 | §7 OVR; A082–086 | Acquisition eligibility/rarity and upgrade values (D1 fixes activation100), world slowdown curve, expansion duration/geometry and displacement along solids; BMR empowerment damage/release-speed multipliers; NAM outward speed; dome collision dimensions | DESIGN + editor/CC; O-14/O-37/O-50, projectile/field collision tests |
| G26 | §7 OVR cooldown; A083/A087 | Extension/cooldown normalization beyond old 2 s baseline | **HELD**, owner handoff only. Existing active clock semantics are settled; do not generate another broad questionnaire |
| G27 | §7 collapse; A087 | Back-loaded channel-time growth function, damage coefficient, modest radius extension/full-duration increase, front speed and clock, shockwave presentation | DESIGN/CC; O-37. Uniform whole disk/once-per-enemy expanding front/no second shockwave hit settled |
| G28 | §8 cards; A088–092 | Omniversal/Innate exact art scales and reduced-motion treatment; subtitle/extra-stat-row typography/spacing | CC/editor; O-29/art references, screenshot comparison. These presentation choices are not combat-balance coefficients |
| G29 | §9 tree; A093 | Three-branch capstones, utility/OVR unlock, costs and complete old-node mapping/refund, income/run targets | **CLAUDE-ONLY T24–T26**; old A/B roster and costs are historical starting point, no GPT node choices |
| G30 | §10 biomes; A094 | Available biome pool/unlock conditions; each hazard/modifier separately proposed; landmark/detail counts, reveal strengths/seams and native terrain budget for remaining biomes | DESIGN/CC; O-51/Q118. Random-only/equal independent choices/repeats already settled |
| G31 | §10 Needles; A095–096 | Narrower base proportion, visual/collision/spawn alignment, periodic roster refresh cadence/investment–recent-damage blend/ties, notice lead time; boss/Mega emergence door choreography | CC + DESIGN; O-16/O-36/T17. 4 s concurrent boss/Mega emergence direction and normal 0.2+0.5 s door reference remain constraints |
| G32 | §11 families; A097–105 | Shiver intercept probability; Scythe slice speed/distance/cadence; Vector orbit/evasion; Stalker dash range/placement/prediction/close-shot cadence; Lancer packs/projectile bursts/elite beam values; Rampart durability/CLR bonus; Monolith movement/core/shield values | DESIGN + CC/editor; O-12/O-38/O-40. No new Stalker/Monolith ids/mechanics designed here |
| G33 | §11 Torrent; A098–105 | First group time/share/burst policy; artillery range reference and admission, retreat band/speed, spacing and within-swarm test; Normal cooldown interpolation, warning/prediction/learning/elite second-volley and SLC-pocket margins | DESIGN/CC; T08/T13/T14/O-34/O-50; detailed candidate sheet in T08-evidence.md |
| G34 | §11 art; A106 | Rank size steps, eye/ring/flare/growth scales, NVN dots/shield outline/halo, projectile/readability treatments and effect budgets not yet approved in tuner | CC; O-17/T15/visual sync, native GPU tests. T15 later authorizes porting tuner defaults on main 16d74be; retain that approval and request approval only for new proposals |
| G35 | §11 armor/shields; A108/A117 | Armor/penetration coefficients; NVN eligibility/health/reduction by rank/aggression; Monolith weak-core health, vulnerability window, ordinary-under-fire hold and elite regen/rebuild rates | DESIGN + editor/CC; O-38/O-50. Physical Rampart screen differs from NVN shield |
| G36 | §11 Hierarch baseline; A109–111 | Enslavement time, capacity/base-intelligence contribution by unit, very large aura radius/buff strength, re-entry/interpolation over approved 2 s decay, near-certain tactic probability curve | DESIGN/CC; O-38/O-48/O-49; finite network and strongest-only ordinary aura. 100% command threshold settled |
| G37 | §11 Hierarch higher difficulty; A112 | Enslavement-age intelligence growth, stacking command/added durability/faster merge rates | DESIGN/CC, future variants only, not Normal; O-48 |
| G38 | §11 Hierarch pairing; A113–115 | Spawn escort count, tactical decision rate/aggression curve, approach range/separation/motion/visual budget; pair shield capacity, recovery delay/link-build rate and interruption rules | DESIGN/CC; O-48/O-49. Independent HP/shields, experienced eligibility and inheritance conditions settled |
| G39 | §11 Hierarch fuel; A115–116 | Link/partner allocation amount and capacity scaling from reserve/elite/aggression, NAM link drain, random CLR allocation loss coefficient/sampling and lowest-allocation tie-break; stat weakening curves | DESIGN/CC; O-37/O-49. Brain reduction table 0/30/60/90%, physical interception, ordinary death berserk and +100% movement are retained constraints |
| G40 | §11 response; A118–119 | Time-normalized DPS/kills expectations, rise/fall/smoothing, spawn/reward/event multipliers, learning probabilities, family tactics/coordination transitions and committed attack durations | DESIGN/CC; O-33/O-38; model-check fixed behavior probabilities at intelligence 0 too |
| G41 | §11 auras; A120–122 | Link-charge duration, source cap, equal-rank potency comparison/ties, stable suppression/reevaluation, increased counts and Interdict higher-difficulty tiers | DESIGN/CC; O-18. Baseline 1/2/3, elite-rank-first ordering and player-reaching locality settled |
| G42 | §11 bosses; A123–126 | Ordinary weights/encounter details; Indivisible new attack proposal, shield/auras, intelligence tier/reference table, contraction severity/curve | DESIGN/CC + ADMINISTRATOR; O-03/O-19/Q108. Ordinary schedule and 180−10D−10I / 60 s provisional deadline plus 0.01 s win/lose rule already specified |
| G43 | §12; A127 | Positive paid-cost floor/rounding after multiplicative Surge discount; temporary SURGE: EXP duration; sparse pickup drop probability/gap/lifetime and refresh behavior | DESIGN + editor/CC; O-20. Discount −50%, additive +100% EXP at collection and retained Surge 6 s are settled |
| G44 | §13 HUD/alerts; A128–131 | Queue bounds, allowed non-swarm summary suffix/copy, simultaneous-swarm qualification, paired shared lifetime and exact critical style; hidden-bar anchor/compass/reveal; real-device HUD geometry acceptance | CC + DESIGN; O-22/O-35/O-42. No new barrage text; occurrence order/two rows/third replaces oldest and ready=affordable+cooled are settled |
| G45 | §14 audio; A133 | Score structure/stem intensity/transition curves and emergence passage; boss escalation that develops in 60–90 s; native loudness acceptance | CC; O-23/T10. Boss approach time 890 s is already chosen and now implemented; no GPT music decisions |
| G46 | §15; A134 | Exact simplification thresholds/budgets for new effects and device acceptance matrix; reconcile cosmetic→resolution→new-birth fallback with current controller | CC + ADMINISTRATOR; O-25/T06. Explicitly disclosed safety budgets stay finite; no silent gameplay-output cap |

A135–138 are OPEN-register summaries of the same gaps (G08–46), not additional
approvals. Appendix A remains a historical roster under O-15; T24 must map every
node and T22 owns individual card numbers. Vision/art/audio wording without a
numeric gameplay effect belongs to visual/audio references and approval, not
an invented balance constant. A097's 90% defense counter direction is already a
number with explicit weapon exceptions; it is not a universal shield-bypass rule.

## Conflicts and stale summaries to reconcile after T03

These are findings, not silent edits. Clear later authority can fix wording;
remaining options must be presented to the Administrator. No resolved policy is reopened.

| ID | Conflict / evidence | Authority or next action |
|---|---|---|
| C01 | Queue T12 title says 0.1; its spec/T08/D1 say 0.5. D1 fixes ordinary 0.5, costs unchanged | Use D1; reconcile title. This evidence PR leaves design ownership intact |
| C02 | Queue T18 first paragraph says DAB blocked by NVN shields; D3 and the later same paragraph say pass through, zero shielded-enemy damage | D3 controls. T18 must retain pass-through with shield-damage upgrades, not invent blocking |
| C03 | T08 names `GAME.world.artillery.interval`; actual owner is `GAME.enemyCombat.artillery.interval`; current beat is 4.6/(1+I), not a fixed 4.6 s | Correct owner/clock in the future brief; distinguish successful volley spacing from clock attempts |
| C04 | T08's ×1.6 range has no unique current reference: orbitRange[7]=550, common fireRange=780, but actual shared volley has no range admission | the Administrator/Claude must define a new artillery range and whether it gates participation; candidates in evidence sheet |
| C05 | §6 SWP opening “after telegraphs/very brief delay” vs later instant launch on barrage and ~0.2 s simulation travel | Nov 2 later refinement controls: instant launch, cancel at offscreen arrival. No added response wait |
| C06 | §3 CLR table still says exact confirmation open, while approved Q27–36 sequence is in the DRN bullet block | Move/reference CLR sequence from its owner; no new input decision. Existing cancel/switch/pause semantics retained |
| C07 | §7 still calls active clock open after explicit real-time-outside-aim / simulation-during-aim approvals; O-14 echoes it | Reconcile wording only. Duration/cooldown extension normalization remains HELD, so do not select a new curve |
| C08 | §2 Boss cadence row says schedule OPEN beside approved 3/6/9/12; live code still uses 3/7/11/13.5 min | Q57–66 settles intended schedule. Separate runtime migration from documentation acceptance |
| C09 | §6 NAM says main is still capture and combat branch unmerged; #17 is now merged. Current runtime still siphons internal NVN, unlike approved external-only partition | Refresh status, then migration brief; merged siphoning is not proof that approved resource partition is implemented |
| C10 | §11 contains historical 9–12-cell/3 s first-barrage/ramp wording inside a superseded paragraph; O-34 has leftover “exact ramp” language | Nov 4 no ring cap/no scripted early ramp controls. Tune early Torrent spawning, keep 4096 cell budget; future warning tuning distinct |
| C11 | §13 earlier HUD bullets say 3 s/3.6 s and danger priority 1.5 s, later §13/ledger says arrival-order/no invented preemption, provisional 1 s ordinary and paired expiry | Latest ledger controls routing/order and shared expiry; do not combine incompatible old lifetimes/priorities. Exact lifetime still a gap |
| C12 | §13 earlier artillery notices conflict with retired barrage text; its AUTO chip needs to distinguish inherent passive behavior from deprecated separate Automation cards | Q114–115 and §5 deprecation control; preserve genuine swarm alerts and inherent passive modes |
| C13 | §14 claims runtime bossApproachAt=895 still needs updating; main catalog.js is 890 | Stale implementation note, not a new timing question |
| C14 | §9/Appendix A show A/B 96-node tree and first-node activation hold; Nov 4 T24 requests three branches and utility OVR unlock | CLAUDE-ONLY T24 resolves new structure; keep old implementation description/history until reviewed mapping/migration exists |
| C15 | Current main starts with SLC and 100 NVN; approved new first deployment has DSH and zero before discovery | Do not call the current bot a measurement of the future first-run tutorial/Normal economy; O-41/O-42/T24 implementation remains |
| C16 | Intended all-Torrent range/spacing/fragility differs from current simple orbit at 550 and no shared-volley range guard | T14 requires an explicit specification; no number-only “range multiplier” can implement those rules |
| C17 | §11 existing fixed brain/armor/regen code may disagree with retained approved rules despite merges | Keep approved 0/30/60/90 linked protection and finite-reserve newer decisions separate from provisional built values; T21 must map owners and migration, not treat code as design acceptance |

## Batched owner questions (not another Q1–119 questionnaire)

1. **Normal pacing/economy (T08):** choose an early spawn envelope and first-Torrent gate/share from the measured sheet; specify whether NVN “regular casts” means an SLC-equivalent budget or a named mixed loadout, and choose its 3-minute target. D1/D2 stay fixed.
2. **Torrent movement/range (T08):** choose the range reference/admission rule, distance band and retreat-speed reference, plus within-swarm and spacing metrics. Existing proposed 0.8–1.0 band/0.9 speed are candidates only. Set cooldown interpolation explicitly; the 10→8 s direction must not be divided by (1+I) a second time.
3. **Encounter/mechanic values (T21/Claude):** work through G15–27/G32–42 as owner value sheets and separate attack/biome proposals. Preserve all settled policies/holds; request only missing coefficients/geometry/recipes at the appropriate stage.
4. **Editor/visual/audio work (CC):** G10–14/G22–24/G28/G34/G43–45 go through existing editor/tuner/preview workflows. No speculative card/visual values enter engineering code.

T08e completes this preliminary inventory, not T08 or T21. Main16d74be subsequently marks T15 defaults authorized/DONE and adds T27; retain those newer decisions. Re-run this inventory against the
actual merged design before setting T08 DONE and unblocking implementation rows.
