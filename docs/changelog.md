# Design document changelog

## November 8, 2026 (later): boss selection, terrain pool, SLC path damage

[APPROVED — the Administrator, Nov 8] O-56: boss title and version A/B are random; intelligence scales projectile count, cast speed, cooldown, telegraph size, health. O-51 (part): 2 fused terrains for now. SLC deals damage along its path; aim silhouettes are visual only with a dynamic count. The BMR card shown with afterimages is Postcognition (confirmed). The tick ring stays an open effect for another ability.

## November 8, 2026: the Administrator's answers to O-52–O-58; level-up notice

[APPROVED — the Administrator, Nov 8] O-52: Consumption is thematic, not a 1:1 NVN-to-power transfer. O-53: consumed enemies add their EXP value to the boss's reward on death. O-54: the Indivisible does not consume on spawn. O-55 (part): bosses leak NVN as they take damage. O-56 (part): pre-spawn alert `ANOMALY: NVN CONCENTRATION`; the selection rule stays open. O-57: not yet. O-58 (part): the final weapon costs NVN and is not a dedicated counter. HUD: the level-up notice shows only `LVL XXX` on the left channel (the `LEVEL UP` subtext is removed; code changed in `hud-ring.js`). Proposal-book round 2 (weapon picks, SLC hybrids, fused hex-network terrains, new final-weapon options) follows in `previews/proposal-book/`.

## November 8, 2026: proposal-book inputs — final weapon slot, boss roster, move kit, Consumption

[APPROVED — the Administrator, Nov 7; recorded for the proposal book, not implemented] (1) The final weapon is the "?" placeholder slot on the Node Previewer (east, between DRN and OVR); the proposal book's two options are brainstorm options for it, not choices. (2) Bosses are one enemy family at Innumeral rank. The titles Breaker, Crown, Weaver and Watcher stay (Watcher returns; this supersedes "Watcher removed" in §11 and O-03). Each title has two similar versions, A and B: 8 bosses. (3) Each version's move kit: 2 CORE moves shared by A and B of that title, 1 UNIQUE move and 1 ULTIMATE move (also unique). The kit is modular so higher difficulty can add moves later. (4) On spawn a boss pulls in all enemies on the field and consumes their NVN to fuel its power; enemy spawning stops until the boss dies. Open follow-ups (power scaling, EXP for consumed enemies, Indivisible scope, tier names, version selection, ultimate trigger, Indivisible bands) are in the proposal book's OPEN ITEMS and §16. Proposals: `previews/proposal-book/` (contract `docs/proposals/style-contract.md`). No game code changed.

## November 3, 2026: Q109 SWP minimum-radius clarification

[APPROVED — the Administrator; docs only] Immediate LMB after SWP trigger casts the smallest strike-area footprint/minimum radius at the selected center, not minimum distance from player. Updates owner/control/register wording, decision ledger and handoffs; no remaining focused clarification from Q1–119. Numeric bounds remain unchosen. No gameplay/card/art/audio/version changes; smoke NOT RUN, PR draft.

## November 3, 2026: final policy batch Q102–119 and ordinary-contact source check

[APPROVED — the Administrator; docs only] Percentage armor/percent-of-armor BMR penetration; solid Rampart walking/DSH blocking (valid SLC crosses); aura rank-then-potency priority; encounter-time contraction/intelligence severity; full-run intelligence average with 1–3s requested measurement and accuracy priority. Redesigned boss roster required from Claude before implementation. SWP click/drag/LMB-confirm/RMB-cancel, optional hold/drag/release, clamp in-arena beyond-range targets, retain aim after rejection; literal immediate-click "minimum distance" needs clarification. Controller later, fixed aim difficulty presets, SURGE: EXP. REMOVE all barrage text alerts/policy29/43; swarm alerts and visual telegraphs remain. Random-only biomes, independent equal chances/repeats allowed; Claude proposes biome mechanics; aggression-only resource shelved (O39). Source audit: ordinary enemies damage on overlap but do not hard-block/push aside during walking; no runtime test. Ledger/continuation/review handoff updated. No gameplay/card/art/audio/version changes; smoke NOT RUN, PR draft.

## November 3, 2026: Q97/Q98/Q101 clarifications — shared expiry, consecutive swarm alerts, additive EXP

[APPROVED — the Administrator; docs only] Q97 paired lines expire together, shared lifetime starts with second line. Q98 nearby separate swarm events display separately/consecutively in occurrence order; simultaneous multiple swarms use existing ABBERANT alert, no new counted-swarm summary. Keep non-swarm counted overflow handling where applicable and revisit further clutter changes only after playtesting. Q101 explicitly additive: base100/+50% upgrade/+100% pickup gives250, not300. Prior contradictory/unanswered notes superseded; durations/qualification thresholds remain OPEN. Holds preserved; no gameplay/card/art/audio/version changes; smoke NOT RUN, draft PR.

## November 3, 2026: design review Q97–101 responses — summaries and elite-barrage notice

[APPROVED — the Administrator; docs only] Q98 ordinary-queue overflow uses counted summaries preserving event types/counts; hypothetical examples recorded, no queue capacity chosen. Q99 warns ahead of elite barrages to convey extremely short inter-barrage cooldown, retaining first-barrage notice; no impact-warning duration chosen. Q100 fused Hierarchs stay close/move in tandem; no extra inheritance distance limit while partner link intact. Q97 requests explanation of paired center messages; expiry unselected. Q101 literal "B, multiplicative" conflicts with additive B/multiplicative A examples; neither arithmetic approved pending clarification. Holds preserved; no gameplay/card/art/audio/version changes; smoke NOT RUN, PR draft.

## November 3, 2026: design review Q91–96 — alert routing and readiness correction

[APPROVED — the Administrator; docs only] NVN-density warnings and VIT: CRITICAL center critical; aggression decrease center; blocked-input feedback left. Q95 renames wholly outside SWP rejection BLOCKED: SWP (stable ID 51, no payment/cooldown), leaving paired expiry unanswered. Q96 supersedes affordability-change-only readiness: sufficient NVN AND completed cooldown/recharge, transition notice whichever finishes last; cooldown alone with insufficient NVN never ready. Holds and historical alert evidence preserved. No gameplay/card/art/audio/version changes; smoke NOT RUN, draft PR. Continue Q97.

## November 3, 2026: design review Q85–90 — collection, biomes and aura cap

[APPROVED — the Administrator; docs only] Convert existing Magnets on arena-wide Acquisition unlock; replacement buff doubles EXP collected while active, including preexisting crystals. Player selects biome with Random option. Biomes have distinct hazards/modifiers, each requiring separate approval; none invented. Local aura cap counts sources whose aura reaches player; strongest effects remain effective, excess suppressed without deleting enemies. Counts/ranking/ties/stability and numeric tuning remain OPEN. Holds preserved; no gameplay/card/art/audio/version changes, smoke NOT RUN, PR draft. Continue Q91.

## November 3, 2026: design review Q79–84 — EXP pickup and Hierarch recovery

[APPROVED — the Administrator; docs only] Arena-wide Acquisition changes Magnet into a temporary +100% EXP pickup, not a permanent upgrade-wide bonus; duration/accounting/existing pickups/copy OPEN. Partner-death inheritance requires intact partner connection. Reconnection gradually rebuilds pairing shield (interruptible) and immediately restores combined intelligence. Capacity loss breaks lowest-remaining-NVN links first, distinct from random CLR-damage allocation destruction. No additional size-based NAM extraction resistance. Holds preserved; no gameplay/card/art/audio/version changes, smoke NOT RUN, PR draft. Continue Q85.

## November 3, 2026: design review Q73–78 — Surge and NVN accounting

[APPROVED — the Administrator; docs only] Surge halves remaining activation costs and ongoing DRN drain, including active perimeter; retain positive minimum for paid skills, exact value/rounding OPEN. Shared NAM depletion divides final fuel proportionally to extraction rates. Eligible elites/bosses regenerate siphoned external NVN, never CLR-destroyed fuel; record replenishment as generated fuel. Q76 write-in requests +100% EXP after arena-wide Acquisition instead of simple Magnet retirement; pickup-versus-upgrade scope/duration remain explicitly unresolved for Q79. All holds preserved. No gameplay/card/art/audio/version changes; smoke NOT RUN, PR draft.

## November 3, 2026: design review Q67–72 — OVR collapse and SWP dome contact

[APPROVED — the Administrator; docs only] Collapse affects the full disk with uniform damage, back-loaded channel-time growth, an instant player-origin shockwave and an expanding front hitting each enemy once. Descending SWP missiles contact a three-dimensional OVR dome; their normal contact blast is clipped outside and replaces ground impact. No second instant collapse hit inferred. Exact curves/front timing/dome geometry remain OPEN; duration/cooldown and progression holds preserved. Decision ledger and continuation handoff advance to Q73. No gameplay/card/art/audio/version changes; runtime smoke NOT RUN, PR remains draft.

## November 3, 2026: design review Q1–66 checkpoint

[APPROVED — the Administrator, Nov 3; docs only] Complete decisions and corrections saved in docs/tasks/design-decisions-nov3.md. Hierarch independent bodies/ownership/inheritance and non-cascading partner severance; reserve-funded links, NAM segment siphoning/no detonation severance, CLR direct cuts versus brain-damage reserve destruction, smooth weakening/health clamp; DRN targeting/polygon/toggle/contact rules; SWP targeting/counter-pool recovery; SLC Interdict endpoint safety and progression guarantee HOLD. Alert active view revised through ID 54, paired insertion/boss lines, BLOCKED wording, Legendary+ integration exclusions, retired duplicate swarm alerts; Reactor Surge costs -50%. Needle periodic counter refresh, local aura cap/baseline 1/2/3 with difficulty/aggression scaling; random no-repeat bosses at 3/6/9/12, overlap and separate final slot, Watcher removed. User resolves separate Wall into existing Rampart; source still had stale Wall text, implementation not verified. Later main artillery changes preserved. No gameplay/card/editor/deploy/version changes. Branch-current smoke NOT RUN; draft PR pending executable validation.


## November 3, 2026: v52 visuals in game
The Administrator: port tuner defaults as v1 approved; Claude's terrain pick = volcanic; Chrono approved as previewed; ship new SFX and music. Status tags updated in §3 Chrono, §6 CLR, §10 terrain and §11 enemy art (partly built; gaps listed inline). New minimal load bar shows the current loading step.

## November 3, 2026: CLR flash, Hierarch halo, Chrono preview
[APPROVED] (the Administrator, Nov 3): CLR presentation is an instant sector-wide flash with a charge line passing ½/¾ marks; Hierarch eye-halo; Scythe sickles removed (small flair); thicker physical Rampart plate; angrier NAM. [PROPOSED] Chrono aiming presentation. §6 CLR and §11 updated.

## November 3, 2026: enemy art revisions
[APPROVED direction] (the Administrator, Nov 3): external NVN in NVN colour as a powered-up glow; NVN shield as a barely offset neon-blue outline; slower Hierarch pulse; Stalker V body; Torrent takes the old Stalker body; wider Monolith shield; Rampart W plate in front. §11 updated.

## November 3, 2026: non-repeating terrain and enemy rank/state visuals
[APPROVED] (the Administrator, Nov 3): hybrid terrain (unique per-run landmarks over hex-stitched detail that never repeats next to itself); rank = size + eyes + rotating ring from Innumeral up, broken outline retired; Hierarch link-scaled pulsing NVN glow instead of a ring; aggression tier = sensor flare. [PROPOSED] external NVN = seam light + motes + shield shell, pending review. §10 and §11 updated.

## November 2, 2026: sound effects and boss music start
The Administrator: hybrid SFX method; full catalog built (§14 Weapon sound); new threat alert for elite/boss telegraphs; boss music starts at 14:50.

## November 2, 2026: level types and the Visual Tuner
[APPROVED direction] (the Administrator, Nov 2): four level types (volcanic, lunar, earth-like, venusian), each an inert-looking world with subtle machinery beneath; no separate main arena (ring realized organically per level); machinery revealed by zoom-out and run progression, never disruptive or enemy-like; volcanic magma cooled and dim. §10 updated; new O-51. Visual Tuner artifact added for enemies (nine families), weapon effects and terrains, with shared-save presets Claude ports on "sync visuals".

## November 2, 2026: final NULL timing and review preparation
[APPROVED] (the Administrator, Nov 2): DELEGATION: NULL at 14:50 (890 s), superseding 14:55. Music §14 and current grouped inventory reconciled; main runtime bossApproachAt remains 895 pending separate implementation. User requested all checks and review preparation. Static documentation checks performed on exact remote snapshots; branch-current smoke blocked by absent Python Playwright/browser and shell GitHub credentials. Automatic review rejected dependency installation pending permission; no bypass. PR remains draft until smoke can pass. See docs/audit/design-decisions-nov2-review-checks.md.

## November 2, 2026: Hierarch linked pair replaces physical fusion
[APPROVED] (the Administrator, Nov 2): higher aggression speeds merger decision; no minimum wait, option to add later. Approach continues below 100%; vulnerable throughout, no protected stage, NAM particularly potent. Converging Hierarchs develop lightning-like close NVN interlink and remain two bodies orbiting/moving in unison with unsettling spider-like motion. Gain powerful NVN shield, requiring removal even after all enslaved units die. Prior single-body health sum/no-extra-durability/protected-final-stage rules superseded; two-body health/shield/group ownership/severance consequences OPEN. Berserk speed +100% (2×). Integrated main e625352 audio changes preserving latest music/archive decisions; 14:50/14:55 NULL conflict remains OPEN. Docs only; branch-current smoke/artillery matrix/interceptor FPS tests not run.

## November 2, 2026: Claude score replaces GPT's
The Administrator: Perihelion approved as the only run track for now; GPT's music removed from the game and archived (`archive/music/`). Boss score fades in with DELEGATION: NULL and starts at full emergence; start-screen theme added to the plan; Tidal Dominion re-imagined as Tidal Lock. Open: NULL time 14:50 (the Administrator) vs 14:55 (alert inventory). §14 updated.

## November 2, 2026: external-reserve weakening and shield generation
[APPROVED] (the Administrator, Nov 2): external NVN depletion immediately weakens enhancements; internal death NVN scales with size/type. Lowest-aggression ordinary units have no external NVN. Shields are a non-consuming byproduct of external NVN, so NAM weakens shield units as well as Hierarchs; CLR destroys external reserve proportional to damage, coefficient/basis OPEN. Hierarch creates link, funding not inferred; out-of-range intelligence returns to baseline over 2 simulation seconds. Exact stat/health adjustment, shield curves and aura interpolation OPEN. Docs only; smoke/artillery matrix/interceptor FPS tests not run.

## November 2, 2026: aggression external-NVN enhancement and temporary Hierarch influence
[APPROVED] (the Administrator, Nov 2): aggression tiers grant greater external NVN at spawn, strengthening units and increasing surviving NVN death loot; elites enhanced by default and gain substantially more with aggression. Shield units generate through external NVN. Remaining external NVN drops on death unless destroyed by CLR. Hierarch aura adds no external reserve; temporarily empowers, intelligence rapidly decays out of range. Permanent ownership persists until link severed/depleted; NAM or CLR severance immediately causes same berserk outcome. NAM GEN owns pull radius; blast remains uncapped, adjust through tuning. Baseline reserve, shield cost, CLR rate, link-reserve source/stat loss and aura decay coefficients OPEN. Docs only; smoke/matrix/FPS tests not run.

## November 2, 2026: NAM enhancement, NVN partition and uncapped blast growth
[APPROVED] (the Administrator, Nov 2): call it NAM enhancement; same base/enhanced throw-delay-explosion and fuse. Internal NVN drops on death; external NVN siphoned by NAM/destroyed by CLR, superseding internal-siphon/death-deduction model. Damage and explosion radius rise with attracted NVN using same uncapped model; exact function/coefficients OPEN. Pull radius upgradeable, does not grow from fuel. Large enemies resist slow; siphon resistance only tentative. Elite regeneration delay begins at last siphoning contact. Two overlapping Mythic cores double rate with finite-reserve conservation; consecutive throws cause slightly staggered detonations. External eligibility/shield-link/CLR accounting and upgrade mapping OPEN. No card values/game changes; smoke/matrix/FPS tests not run.

## November 2, 2026: SWP timing endpoints and normal boundary blast
[APPROVED] (the Administrator, Nov 2): SWP launch instantaneous, ascent extremely fast; provisional 1.5–2 s delay measured from disappearing offscreen to impact in simulation time. Supersedes instant-versus-short-burst OPEN choice. At OVR contact, normal damaging missile explosion occurs there and replaces intended ground impact; no duplicate ground blast. Interior blast reach/exact geometry remain OPEN. Docs only; smoke/artillery matrix/interceptor FPS tests not run.

## November 2, 2026: SWP return delay and OVR contact explosion
[APPROVED provisional tuning] (the Administrator, Nov 2): active return/strike delay ~1.5–2 s so targeted units cannot move far. [APPROVED] descending simulation-speed missiles explode on contact whether OVR expansion reaches them or they reach a fully expanded bubble. Initial ascent's fast clearance remains distinct. Exact timing clock/endpoints, contact geometry, explosion damage/interior effects and scheduled ground-impact accounting OPEN; no new card values or damage behavior inferred. Docs only; smoke/artillery matrix/interceptor FPS profiling not run.

## November 2, 2026: DRN correction, average intelligence and simulation-speed notices
[APPROVED] (the Administrator, Nov 2): passive DRN resumes automatically after OVR; only active needs manual input, superseding manual passive restart. Boss uses run-average intelligence at spawn. Alerts are outside bubble and occur/animate at simulation speed. Mixed-unit coordination is swarm behavior with alerts TBD, no per-unit/combined format selected. SWP return question clarified as descent to selected ground area after ascent, not only self-targeting; exact delay/bubble response still OPEN. Docs only; smoke/artillery matrix/interceptor FPS tests not run.

## November 2, 2026: fast SWP ascent, manual DRN restart and concurrent emergence
[APPROVED] (the Administrator, Nov 2): SWP initial ascent is too fast for OVR formation overlap; offscreen return takes time, with upgradeable return speed. Counter-missiles likewise clear formation, then continue interception with simulation slowdown outside bubble during OVR. Supersedes tentative SWP destroy-on-contact; return/bubble geometry remains OPEN. Passive and active DRN both need manual post-OVR reactivation; control/economics OPEN. Boss kill with >0 time wins; alive at 0.00 loses, increments as fine as 0.01 s, no grace. Boss/Mega emerge throughout four seconds while warnings flash concurrently. No new speeds/card values/visual stage timings selected. Docs only; smoke/build-matrix/FPS tests remain unrun.

## November 2, 2026: conservative deadline coefficients and warning reconciliation
[APPROVED provisional tuning] (the Administrator, Nov 2): start with 10 s removed per difficulty level and 10 s per intelligence tier, separately/additively, retaining 60 s minimum. Prior 5/10/15 values were candidates, not a progression. Exact tier/reference mappings remain OPEN. [APPROVED] notices at 10/20/30/40/50 s for a 60 s encounter accepted; supersedes earlier provisional 15 s first-delay target. First warning must not occur instantly. Stable alert IDs unchanged. Docs only; no branch-current smoke, artillery matrix or interceptor FPS profiling run.

## November 2, 2026: additive deadline reductions and proportional simulation warnings
[APPROVED] (the Administrator, Nov 2): difficulty and intelligence reductions separate/additive, not multiplicative; replaces universal combined 15 s/level interpretation. [APPROVED provisional tuning] difficulty 5/10/15 s per level (meaning OPEN), minimum 60 s; intelligence reduction mapping OPEN. Countdown simulation-time. Approves notices at sixths of encounter: increasing at 1/6–3/6, critical 4/6, supercritical 5/6, expiry 6/6. At 60 s this gives 10 s first notice, conflicting with prior provisional 15 s target; flagged for reconciliation. Sequential alerts reaffirmed; brighter neon red/larger/different flashing only tentative styling. Docs only; no smoke/build-matrix/FPS tests run.

## November 2, 2026: approved Indivisible deadline and serial alerts
[APPROVED] (the Administrator, Nov 2): replace unavoidable damage with deadline/cataclysm/white blast/disconnection and normal defeat SIGNAL: LOST. All encounters have 180 s baseline from full spawn, reduced 15 s per intelligence/difficulty level (level definition/combination/floor/clock OPEN). Spawn intelligence determines boss skills/damage/decisions. Density warnings equally spaced according to encounter duration/intelligence/difficulty; first warning delayed, about 30→15 s [APPROVED provisional tuning]. Exact scaling/critical positions OPEN. RDY: {ABILITY}, DISABLED: {ABILITY}; announce every swarm spawn/coordination event. Competing alerts flash in series; combine intelligently only if density later requires it. Series timing/order/bounded backlog OPEN. Docs only; requested smoke/build-matrix/FPS tests not run.

## November 2, 2026: grouped alerts, aggression decreases and final timing correction
[APPROVED] (the Administrator, Nov 2): #6 AGGRESSION INCREASED: {TIER}, append #47 AGGRESSION DECREASED: {TIER} on tier decrease. #9 at 14:00; #7 DELEGATION: NULL corrected to 14:55. Retire #33 message for now; suspend #40–41 for cutscene integration; #44 explicitly tagged cards only. #42 notice confirmed, exact punctuation ambiguous. Inventory now starts with a logically grouped current view preserving every ID; historical source/checkpoints remain. Tentative boss deadline/density/cataclysm proposal explicitly OPEN, reserved #48–50 not approved. No game/card edits, smoke, artillery build tests or interceptor FPS profiling.

## November 2, 2026: swarm event distinction and 14-minute delegation
[APPROVED] (the Administrator, Nov 2): #7 DELEGATION: NULL at 14:00, replacing old boss-emergence trigger. #22 SURGE: FAILSAFE; #23 HORIZON: INCREASED. #30–32 ALERT: {UNIT NAME} SWARM when units spawn; append #46 ANOMALY: {UNIT NAME} SWARM when coordinated behavior begins. Use approved unit names, not generic unit types. Event eligibility, mixed-group formatting, repetition and priority remain OPEN; #7/#9 simultaneous presentation unresolved. Docs only; no smoke, artillery build matrix or interceptor FPS profiling run.

## November 2, 2026: numbered alert replacements and Acquisition terminology
[APPROVED] (the Administrator, Nov 2): record explicit alert replacements/retirements against stable IDs; preserve runtime snapshot separately. VIT critical <=20%, rearm at >=80% nominal; weapon-obtained only on first unlock; tagged-card integration separate. Append #44 tagged-card integration and #45 recovery nominal without renumbering. Rename collection category Accumulation to Acquisition; remove its power-up after arena-wide upgrade. #22 effect explained and #23 identified as camera stage; their final copy/disposition and #30–32 swarm warning design remain OPEN. No gameplay/card/editor changes. Current-branch smoke, artillery matrix and interceptor profiling NOT run.

## November 2, 2026: simulation-time interception and tuning-review pause
[APPROVED] (the Administrator, Nov 2): automatic SWP counter-missiles follow simulation time, so aiming delays them; profile their processing/FPS burden. OVR upgraded-duration cooldown remains held. Artillery density follows surviving Torrent count; choose a round-long warning floor and elite/intelligence/aggression reductions through movement/SLC/SWP build tests before proposed values. Alerts at first barrage and major escalation; boss and Mega emergence each 4 s total. Pause further design questions for a complete alert/trigger inventory. No game/card edits; profiling/build-matrix tests not run in this docs-only checkpoint.

## November 2, 2026: OVR shutdown economics and clock baseline
[APPROVED] (the Administrator, Nov 2): no refund for cancelled SWP missiles; whole salvo should launch within ~0.2 s or less, with instant launch versus short burst still open. DRN sniper and perimeter stop during OVR; active deactivates, stops drain and requires manual reactivation. Outside aiming, OVR countdown advances in real time; unlocked aiming still advances it at 0.5% simulation speed. Cancelled-cell feedback flashes bright green then stays faint green until originally scheduled impact. Interceptor timing-clock question remains open: player SWP counter-missiles are distinct from the enemy Stalker. Docs only.

## November 2, 2026: OVR boundary follow-up
[APPROVED] (the Administrator, Nov 2): OVR cancels unlaunched SWP salvo missiles and disables passive interception; existing NAM remains outside with overlapping pull/siphon field clipped, and continued bubble contact pushes NAM away. Drones collapse onto the player on OVR entry. Airborne SWP disable-on-contact remains [OPEN], only a tentative "maybe B". Refunds, already-airborne counter-missiles and DRN drain/protection/redeployment remain open. Documentation only.

## November 2, 2026: OVR aim countdown, expansion and rapid interception
[APPROVED] (the Administrator, Nov 2): Monolith exposed core extremely fragile. Omniversal-unlocked OVR aiming uses 0.5% simulation speed and countdown advances at that speed; duration value unchanged, real-time expiry prolonged. Bubble expands from zero at player centre; new SWP projectiles do not fire and must not overlap it. NAM outruns expansion, described as propelled outward with extra speed if needed; other boundary cases remain open. SWP interception cancels a strike on offscreen interceptor arrival with ~0.2 s maximum travel, then amber→green feedback; exact clock/stages remain open. Documentation only.

## November 2, 2026: berserk pursuit, shield semantics and OVR gating
[APPROVED] (the Administrator, Nov 2): berserk survivors move faster and path directly at the player regardless of unit type. CLR deals 100% damage to shield health unless an explicit shield percentage reduction applies; reduction grows with elites/aggression. Rampart is physical screening; NVN shields spawn by type/aggression. OVR aimed abilities require Omniversal unlock; the unlocked aim-speed wording and OVR-specific clock need clarification, without actual timer extension. Two seconds becomes upgradeable base duration. Preserve a reachable SLC artillery pocket, with near-perfect execution at extreme intelligence/higher difficulty. Global aggression affects spawn-time enemies only; Hierarch aura upgrades existing units. Monolith core answer "yes" is ambiguous and remains open. No game/card changes.

## November 2, 2026: permanent severance, Hierarch protection and aim switching
[APPROVED] (the Administrator, Nov 2): siphoning severs a link at external-NVN depletion. Released berserk survivors are permanently damaged and cannot be enslaved again; other damage/regeneration consequences remain open. Retain linked protection at 30/60/90% for 1/2/3+ links, 0% with none. Baseline Hierarch starts alone; higher difficulty/intelligence adds already-enslaved units, with counts/scaling open. CLR permits movement throughout charging; requesting another ability cancels current aim/charge and enters that ability. Existing RMB cancel-only gesture retained. Documentation only; no game/card edits.

## November 2, 2026: opening artillery targets and Hierarch migration
[APPROVED provisional tuning] (the Administrator, Nov 2): first barrage approximately 9–12 impact cells total, 3-second warning at normal world speed, gradual time-based escalation over the first two minutes; exact ramp/endpoints remain open. [APPROVED] (the Administrator, Nov 2): NAM progressively severs links during siphoning and clears eligible remaining links at detonation; either endpoint inside the blast qualifies, crossing segment alone does not. Exclusive ownership and physical fusion replace takeovers/nested brains; elite Hierarchs may enslave elites, ordinary Hierarchs may not. Siphon efficiency unchanged; defensive/recovery/reacquisition rules still open. Docs only; no gameplay tuning applied.

## November 2, 2026: new soundtrack in game
The Administrator: runs play Core Collapse (newest), Kaleidoscope or Tidal Dominion; Indivisible plays Siege Mind. Old soundtrack files, the boss stinger and superseded song versions deleted. §14 Soundtrack and O-23 updated.

## November 2, 2026: Hierarch tactical control and opening-artillery playtest
[APPROVED] (the Administrator, Nov 2): baseline Hierarch intelligence comes only from enslaved units, activates immediately at 100%, and uses strongest-only overlapping command influence; high intelligence approaches near-certain sophisticated tactics. Fusion combines remaining health without added durability; approach is interruptible before a protected final commitment stage. Both Hierarchs must sustain 100% for some time, then one evaluates fusion versus keeping separate groups; no automatic eligibility-triggered merger. Future higher-difficulty variants may add age growth, stacking, durability and faster fusion; exact values/stage details remain open. The Administrator died to the first artillery barrage and reported excessive telegraph count and extremely short impact timing. Approved easier early artillery; exact opening density/time/ramp remain O-34. Documentation only, no runtime tuning or difficulty modes implemented.

## November 2, 2026: general path categories and card migration decisions
[APPROVED] (the Administrator, Nov 2): PWR/GEN/AUX are general categories with weapon-specific assignments, not rigid restrictions. Corrected SLC to PWR damage/explosion radius, GEN travel range and AUX cooldown/NVN consumption, superseding the earlier entry below. SWP PWR carries damage and explosion radius per missile, not telegraph footprint; NAM/CLR PWR are damage-only, with geometry reassignment still open. Ordinary cooldown/cycle reductions generally belong to GEN, with weapon-specific variation and SLC's explicit AUX assignment. Approved confirmed NAM siphon wording migration while holding replacement effects/values; one ordinary core and Mythic-only extras remain. Delta P improves shield-penetration energy efficiency; coefficients remain open. No new rank values, game/card edits or publication.

## November 2, 2026: SLC PWR geometry exception
[APPROVED] (the Administrator, Nov 2): SLC PWR retains damage, travel-range and explosion-radius gains across its 10 ranks, without restoring retired geometry caps. Exact gains remain editor-owned; no new card values, engine-budget changes or game implementation. Other Force policies remain open.

## November 2, 2026: aiming speed 0.5%
The Administrator: try 0.5% for the aiming slowdown. `GAME.shared.chrono.scale` = 0.005 (v50).

## November 2, 2026: aiming speed 1%
The Administrator: aiming should visibly move, at 1% or 0.5%. Measured: the old value was a true 0.1%, about 1 px per 10 s for a 100 unit/s enemy. `GAME.shared.chrono.scale` is now 0.01 (0.5% can be tried live in Shift+T). The O-50 time-scale item is resolved.

## November 2, 2026: Claude merge review
Merged PRs #7, #8, #9 and #11 into main. §3 Chrono: the [APPROVED provisional] 1% aiming speed conflicts with the Nov 1 summary's 0.1%. Added an inline conflict note pointing to O-50; no decision taken, and code stays at 0.1%.

## November 1, 2026: merge-preparation reconciliation
Recorded available conversation Segments 13–16 and current handoff: Shiver/Scythe/Vector/Lancer/Hierarch/Monolith/Rampart/Torrent/Stalker names, distinct empowered elites and temporary auras, permanent exclusive enslavement, berserk release, 100% command activation and extreme-aggression physical fusion with 1.5× combined intelligence and battlefield influence. Preserved provisional legacy defenses while flagging conflicts. O-48 holds six unanswered Segment 17 questions; O-49 holds NAM/Hierarch migration conflicts. OVR provisional playtest now uses at most 2 seconds and a simulation-time cooldown starting at end, 10 seconds minus up to 5 proportional to use. SWP active remains missiles, passive interception a separate limited counter-missile pool. User supplied Segments 1–12, completing the summary: incorporated CLR obstruction/energy/moving-charge, OVR economy/bubble/projectiles/restrictions, artillery/global aggression/temporary auras and Monolith/Rampart distinctions. O-50 records conflicting earlier rules without choosing values. Documentation only; no new card values, runtime, internal-ID migration or publication changes.

## November 1, 2026: DRN consistent elite priority and barrier boundaries
The Administrator superseded ranged-only targeting: highest-health elite furthest from the player regardless of family, then ranged enemies. Both health/distance criteria are retained; their ordering when they disagree remains O-44. DRN targets immune enemies rather than recognizing immunity before firing; earlier upgrade-awareness wording requires explicit reconciliation. Base DRN has free sniper/conventional damaging laser perimeter; NVN adds projectile destruction and stronger damage/slowing. Perimeter follows the player perfectly without lag. It destroys crossing ordinary rounds but cannot intercept artillery missiles, cancel ground-impact zones or stop non-crossing inside-origin attacks. No card values, gameplay or publication changed.

## November 1, 2026: NAM grenade/NVN progression and rapid SWP safety feedback
The Administrator defined pre-NVN NAM as a powerful thrown grenade; NVN activation adds its magnetic pull/siphon. Siphoned fuel drops at automatic detonation, with no manual detonation. Internal extraction reduces the same enemy's later NVN kill reward; EXP remains unchanged. Pull respects terrain/Needle collision. NAM has one core until a Mythic: the described second core launches slightly later and arcs randomly near the first. Exact delay/separation and incidental overlap accounting remain open; ordinary extra-core gains require migration, not new invented card values.

SWP interception must resolve extremely quickly to inform barrage movement. Proposed ~0.2 s amber/~0.2 s green visual stages are provisional; exact total response timing remains open. Barrage impact times decrease over the run, demanding strategic evasion. Documentation only; main/unmerged implementation distinctions retained, no gameplay/card/publication/version changes.

## November 1, 2026: SWP boundary loss, reactive interception and DRN targeting correction
The Administrator confirmed that outside-arena missile assignments are wasted rather than redistributed. SWP targeting shows distinct incoming-strike and OUT-OF-BOUNDS overlays. A smart boundary node remains unapproved. Counter-missiles react after a hostile artillery barrage/red telegraphs appear; after a very brief delay, some random sites cancel with a yellow/amber flash then green, retaining no replacement/retargeting rule. SWP has no passive enemy-targeting attack: the elite-first/current-health priority and upgradeable non-damageable-target awareness belong to DRN. Retain DRN's ranged-threat role pending its focused review; recognition timing remains unresolved. SWP's conventional pre-NVN active is free; permanent NVN enhancement adds paid payload potency. This corrects the prior SWP/DRN attribution, without altering historical changelog entries or editor data. Online documentation only; no gameplay, local commands/tests, publication or version change.

## November 1, 2026: SWP passive acquisition, flat activation costs and targeting intelligence
The Administrator clarified that SWP initially has no passive missiles; cards grant them, and the resulting passive is free. All NVN-enabled activated skills other than BMR have flat activation costs, including DRN alongside its sustained toggle/drain. Preserve previously free DSH absent an explicit revision. SWP passive prioritizes highest-health elite then highest-health non-elite; smart recognition of invulnerable/no-damage targets is an upgrade rather than baseline awareness. User also referenced DRN awareness; exact shared scope remains unresolved. Active missiles attack committed ground positions, not enemies, and their centres never leave the selected footprint. Arena-edge valid-area redistribution is tagged smart-versus-dumb targeting, potentially node-unlocked: do not silently concentrate the full payload into a smaller area and reward poor aim. Exact baseline/upgrade handling remains O-45. Online documentation only; no runtime/card/editor/local changes.

## November 1, 2026: SLC charges, Interdict truncation and valid destinations
The Administrator confirmed one base charge, an additional charge earned in-run and a potential further permanent-node charge, with sequential recovery matching the HUD. O-28 is resolved and retired. SLC may translate across terrain/needles to valid destinations; destination shimmer and visible blocking feedback must prevent arrival inside immovable terrain or immune enemies. A committed SLC aimed into Interdict travels until its first boundary intersection, stops and still pays. After SLC unlocks there is no DSH fallback. Potential Mythic recharge changes remain editor work, not a new card definition.

The Administrator reports an existing explosion-hit-based cooldown/NVN-refund Mythic. Current weapon-slc source verifies a cooldown adjustment and manual NVN payment, but that owner does not verify the reported NVN refund or its Mythic binding. Record as an editor/implementation audit item. Shared resource policy now permits explicitly authored NVN-refund exceptions without making all cooldown refunds return fuel. Online documentation only; no runtime/card changes.

## November 1, 2026: Remove duplicate draft-card catalog; broaden GEN
The Administrator approved applying the documentation boundary: design owns weapon base/NVN behavior and shared rules; Card Editor owns individual card names/effects/values, milestones, assignments and recipes. Removed named weapon/universal card definitions and weapon milestone/Legendary tables, plus superseded orbital/drone catalog blocks. Preserved reusable effect/payment/preview/defense contracts and existing system limits. Retained generic deprecated SWP/DRN Automation behavior in §5 as previously requested; historical reports and card sources remain unchanged. The permanent-node appendix is held for the separate §9 tree review, not silently deleted with draft cards. O-13's old SWP card-data question is superseded by editor migration; its ID is retired.

GEN now means generative functionality, covering output/projectile count and/or activation frequency. PWR remains direct damage and AUX special enhancements. This is an online documentation-only edit; no gameplay, Card Editor data, generated copy or publication change.

## November 1, 2026: Shared path roles and BMR identity
The Administrator defined PWR as direct damage, GEN as reduced time between activations and AUX as special enhancements across all weapons, superseding earlier per-weapon roles and GEN-count/AUX-cadence proposals. BMR never consumes NVN; permanent enhancement adds damage and small armor penetration. Upgrades develop range/pierce/spread/count/speed; a tight fan accommodates extra projectiles by sharing/overlapping space, with widening assigned to a milestone in the editor.

The Administrator questioned named-card definitions in the design doc. Retained them temporarily pending a boundary decision; no card catalog deletion was authorized yet. Flagged armor status conflict: user describes intended enemy armor as unimplemented, while the unmerged response code contains provisional percentage reduction/counter bypass. This is not evidence of accepted complete armor design. Documentation only, online checkpoint.

## November 1, 2026: Ordinary quality rolls and rank-10 repeatables
The Administrator confirmed rolling only among eligible qualities at/above editor-authored minimums; offsets raise quality beyond the minimum but never above internal Legendary (displayed Supercluster). Editor data, not an inferred rank formula, supplies minimums. Universal stat families are repeatables; each weapon path returns after rank 10 as a one-stat repeatable across the full Common–Legendary spectrum. The numbered path cap remains ten. Named Legendaries/Mythics/Omniversal have fixed authored ranks/power rather than random ordinary-quality scaling. Existing Planetary/Stellar/Cluster/Intergalactic/Supercluster/Cosmic names remain; Common–Legendary/Mythic is internal discussion shorthand. Offset amounts and repeatable gains remain editor-owned and unresolved, with no values invented. Online documentation only.

## November 1, 2026: Exclusive transformative Mythics and ordinary offer floors
The Administrator approved specific Legendary prerequisite pairs for two alternative Mythics per weapon, with only one chosen per weapon/run. Mythics should fundamentally break the weapon's power and retain prerequisite Legendaries/investment. Max-ranked prerequisites are a likely balance expectation, not a blanket hard gate; requirements can vary by card. Mythics and Omniversal require drafting after eligibility, never automatic grants. Omniversal is a distinct card tier/type with specific chosen Mythics from two or more weapons, not an ordinary rarity roll.

Repeatable upgrades retain a Common–Legendary spectrum. Path upgrades honor minimum-tier fields already owned by the Card Editor and may roll higher; the third path upgrade has an Uncommon minimum. Offset/roll details and reconciliation with existing display bands remain O-47; no per-rank table or card data was invented. Documentation only, online checkpoint.

## November 1, 2026: PWR/GEN/AUX, assigned Legendaries and paired Mythics
The Administrator renamed the paths Force→PWR, Generation→GEN and Recurrence→AUX while retaining ten ranks, 3/6/9 milestones, capstone and separately drafted path Legendary. Base weapons retain their counters; drafted paths improve base forms, while NVN activation generally adds damage and stronger counter effectiveness. Approved first-pass SWP and DRN path roles; ordinary SWP cast range/min-max footprint are expected fixed, with possible Legendary changes not yet approved.

Remove time eligibility gates: rank 10 in an assigned path is the prerequisite; orphaned Legendaries stay unavailable until the Administrator/Claude assign them in the editor. Retired O-09/O-10 as superseded. Each weapon now has two Mythics, each requiring two of its Legendaries. Omniversal requires Mythics from two or more weapons; recipes/ranks/coexistence and effects remain O-29/O-46. Active design terminology updated; historical reports and editor-owned legacy node names preserved. Runtime/UI/card/source-generated migrations are backlog work. Documentation only, edited online.

## November 1, 2026: SWP visual prototype and safe interception feedback
The Administrator approved side stages 8/12/16/24/32/48… for SWP's visual prototype, with provisional thresholds and maximum-size octagon retained. Impact centres are random inside the polygon; complete edge explosions may extend beyond it. The targeting footprint should include a minimal missile icon/formation and/or descending paths with missile silhouettes, to be explored in the first visual pass, not treated as accepted art or exact impact preview. Intercepted hostile sites remain cancelled without replacements; their hexes change blue/green safe while surviving sites retain positions/timing. Show interceptor launches upward, with offscreen interception and no explosion/interception animation. DRN may rotate/adjust slightly; destroying projectiles has no added fuel consumption beyond ongoing drain. Documentation only; implementation, card migration and visual/device acceptance remain pending.

## November 1, 2026: Missile targeting, interception upgrade and DRN projectile defense
The Administrator confirmed constant missile count and NVN cost while resizing each SWP cast; upgrades change count. Immediate LMB confirmation uses the minimum footprint. The maximum footprint is always an octagon, even with extreme missile counts; side count decreases while expanding and is the concentration cue, without density dots/shading. Exact side progression remains under discussion. Missile impacts are random throughout the area and never previewed; only footprint/min-max bounds are previewed. SWP's optional passive barrage-defense upgrade randomly removes incoming impact sites; initial weapon unlock does not intercept. DRN and SWP passive attacks are free. DRN forms a complete linked perimeter (interpreting the affirmative perimeter answer), destroys incoming projectiles and harms/slows enemies crossing it, with upgradeable potency. Remaining geometry, interception feedback, values and edge cases stay O-44/O-45. Documentation only; no gameplay or card-data edits.

## November 1, 2026: NVN economy, linked DRN barrier and SWP missile artillery
The Administrator approved zero starting fuel without permanent reserve upgrades, node-unlocked modest passive recovery and regular judicious casting; full-capacity starting reserves through nodes remain an expected/provisional endpoint without values. NAM recovery starts weak and improves through nodes, ideally recouping most cost on a good placement and full cost/small surplus on ideal Conclave use.

DRN passive sniper targets ranged threats; the toggled NVN-draining active becomes an elevated drone network with damaging/slowing NVN links, replacing rotating ground lasers. Empty fuel shuts it off until explicitly restarted. SWP becomes backpack micro-missile artillery with highest-health passive targeting and an active centre/radius-selected area barrage, small random missile impacts and full overlapping damage; density governs polygon complexity in multiples of eight. O-44/O-45 retain mechanics and value questions; all affected paths/nodes/specializations need redesign.

The Administrator explicitly deprecated separate DRN/SWP Automation because inherent passive modes fill that role. Retained old behavior/card descriptions as reference; remove separate cards/offers/behavior in future implementation and Claude's Card Editor migration. O-11 additional tiers is retired. Documentation only, committed through GitHub; no gameplay/card-data changes or local execution.

## November 1, 2026: Aim bindings and difficulty-based Chrono
The Administrator approved 99% aiming slowdown (1% simulation speed) as the provisional baseline, with reduced slowdown a difficulty option and no aggression scaling. SLC specifically remains hold-Space/release-Space, cancellable by RMB; DSH is instant and uncancellable. NAM uses Q to aim/LMB to confirm/RMB to cancel. SWP starts on RMB only when idle; during any aim RMB exclusively cancels. CLR retains double-click LMB pending playtesting, with full-charge cancellation and exact confirmation sequence still open. BMR resumes only when LMB is held, without an unconditional repress requirement. Approved specifications only, not implemented or human accepted. This checkpoint is edited directly through GitHub; local checkout untouched and no local smoke run under the user's online-only preference.

## November 1, 2026: Dash safety, deliberate aiming and discovery reward
The Administrator approved DSH traversing ordinary enemies with brief invulnerability but respecting terrain/boundaries and ignoring Interdict; overlap is dangerous once DSH ends. SLC must explode/displace on arrival so the dash itself is safe, with later normal damage. Approved stationary, single-ability aiming with BMR suspended, left-click confirmation/right-click cancellation direction, and cancellable full CLR charge. Aiming must visibly advance the world; proposed 99% slowdown and pressure-dependent reductions remain provisional/open in O-43. DRN NVN-consuming on/off operation is exploratory O-44, not a silently approved balance change. Collection of the first NVN completes discovery and enables normal needle spawning; that deployment’s results must afford SLC through an Echo minimum. Exact bindings, arrival safety and accounting remain open. Documentation only; runtime/card data unchanged.

## November 1, 2026: DSH, tutorial continuity and space-only skip
The Administrator approved Echo-funded activation nodes with first-mission earnings sufficient for SLC at minimum; DSH is a shorter, non-damaging dash with brief invulnerability and is replaced by SLC. Approved proposed tap/direction/no-Chrono/no-NVN DSH controls. Initial fuel is zero; only the introductory swarm’s final kill drops NVN. Discovery holds collection and pauses simulation, clock and spawning through the bar reveal, with a small camera zoom/pan onto NVN and return. Combat ring appears with the first hostile; guidance can appear earlier. Introductory ground content repeats if the player dies before discovery; after discovery later runs omit the sensor and authored swarm, and a regular needle emerges immediately after impact. Only the space scene can be skipped; the applicable ground scene remains mandatory, and Space release is required before mobility input. Exact timing, discovery checkpoint and reward-guarantee mechanics remain open. Documentation only, not implemented or human accepted.

## November 1, 2026: Opening, Needles and NVN activation progression approved
The Administrator set an approximately 20-second cinematic target; approved exit-time control and movement-triggered sensor, idle probe guidance, authored Parameter Update alerts, a rewardless sensor kill, pronounced dead-probe then player triangulation, a Shard-only first wave, sensor-needle submergence and subsequent normal spawning by the larger needle. Renamed Spires to Needles in the design and approved a slightly narrower base; runtime terminology/art remain unchanged.

First-run mobility becomes human-like DSH, upgraded permanently to SLC by its first weapon-tree node. All weapons retain base forms; each tree’s first node unlocks NVN effects and base forms are relatively ineffective against elites. This supersedes unconditional starting SLC and the blanket no-unlock-node rule. OVR requires an in-run acquisition card and remains hidden until then. First-run NVN UI is hidden until the last first-wave kill drops NVN and triggers the approved detection/recovery alert: background pauses through the alert and NVN-bar reveal, then resumes for collection. Overall NVN drop rate must decrease. O-41/O-42 preserve missing mechanics, migration and tutorial definitions; O-30/O-36 retain timing/art details. Documentation only, not implemented, merged or human accepted; no Card Editor or gameplay changes.

## November 1, 2026: Mission-record continuity approved
The Administrator approved lifetime collected NVN across all outcomes, iteration as a deployment identifier beginning at zero, and new-run creation as the deployment boundary independent of cinematic progress. Approved periodic interruption-safe records, immediate finalization on death/victory/retirement, first-life empty history, local start stamps `YYYY-MM-DD HH:MM:SS`, separate `HH:MM:SS` run durations and yearly advancement of the fictional year. Exact initial year remains undecided. Records do not alter Echoes or spendable NVN. Documentation only; persistence and cinematic integration are not implemented by this checkpoint.

## November 1, 2026: Extracted NVN means total collected
The Administrator approved previous-mission extracted NVN as total collected during the run, including collected NAM fuel and fuel subsequently spent, excluding starting fuel. Lifetime aggregation and persistence remain O-31. Documentation only; no resource or reward changes.

## November 1, 2026: Mission start date and fictional year
The Administrator approved dating each mission by its start, using the user’s local day and month and a fictional year after 2200. Exact year and whether it advances remain O-31. This specifies the opening diagnostic record, not a change to system time or gameplay. Documentation only.

## November 1, 2026: Opening records include date and duration
The Administrator clarified that the opening diagnostic feed must show both the previous mission date and its run duration. O-31 retains exact formats, date event/timezone, first-life display and persistence questions. The standalone Claude opening prototype exists on main; full playable opening integration and persistent mission diagnostics remain pending. Documentation only.

## November 1, 2026: Combat-clock start approved
The Administrator approved starting simulated combat time at the first hostile spawn on both normal and skipped openings (§2). Cinematic and pre-hostile exploration time do not consume the combat timeline. O-30 retains its remaining opening questions. Approved specification only; the complete opening and its clock gate remain unimplemented and unaccepted.

## November 1, 2026: Survival loop, provisional swarm scale and Wall concept
The Administrator approved treating 20k–45k enemies as a provisional ambition subordinate to readable escape routes and the 60 FPS floor. Clarified the Geometry Wars-inspired survival loop: clear space, move there, deal damage, repeat. Added the approved role of a dedicated movement-blocking Wall enemy in §11; O-40 preserves undecided behavior and interactions. Documentation only: no gameplay, card values, release or acceptance changes.

## October 31, 2026: Playable combat-response implementation (provisional tuning)
Implemented the approved aggression/intelligence layer, distributed swarm events, Conclave networks, finite NVN siphoning and non-capturing NAM, directional Bulwarks with source-based shield bypass, adaptive synchronized artillery, run-average final boss response, OVR collapse damage, and arch-door emergence. Existing owners call the new response module directly. New base values are marked provisional in the registry; Card Editor text/stat migrations and real-device balance acceptance remain outstanding. No live artifact deployment.

## October 31, 2026: HUD clearance and player-resolution fix (GPT review branch)
Moved LVL outside the far arc with opening-view clearance, preserving fixed on-screen placement. Player bakes now follow projected canvas resolution in bounded resolution bands with a 24-entry cache. Gameplay, OVR radius and the player silhouette are unchanged. Completed the section-by-section source/check review; findings and remaining manual acceptance are in `docs/audit/design-review-2026-10-31.md`. No live deployment or version bump.

## 2026-10-31: Approved combat and intelligence redesign (documentation only)
Recorded the Administrator's review decisions: hold-to-fire BMR; flexible card-path themes (O-06 and O-32 resolved); normal Spire door timing; three notification channels and EXP-arc meaning; damaging OVR collapse; NAM pull/siphon/explosion replacing capture/mass; Conclave linked brains and nonlinear growth; directional Bulwarks with CLR bypass; time-normalized aggression, tactical cooperation and adaptive predictive artillery; final boss based on run-average intelligence with build-dependent resistance removed from the approved design. New systems remain APPROVED, not implemented. O-37–O-39 track outstanding tuning/accounting and an exploratory aggression-exclusive resource. Legacy NAM cards/nodes require review through Claude's Card Editor workflow. No game version bump or deployment.
History for `docs/design.md`. The design doc states only current truth; what changed, when and why lives here. Newest first.

## October 31, 2026: FPS target
- Decided by the Administrator (§15 Policy): 60 FPS is the floor; above it, use headroom up to the display refresh rate. Quality cuts protect only the 60 FPS floor. Relevant to plan step 3 (adaptive resolution), whose code already drops quality only below 58 FPS. Documentation only.

## October 31, 2026: Spire arch spawning, HUD opening-zoom fix, more alerts
- Decided by the Administrator: enemies spawn from the arch at a Spire's base; when the Spire has fully erupted the arch slices open, the doors retract and enemies pour out (§10). Timing open as O-36.
- Decided by the Administrator: at the opening zoom the HUD ring must not overlap the player model (it currently covers the `LVL` text) and the model must render sharp, not pixelated or blurry (§13 HUD).
- O-35 widened: more critical alerts are needed, not only surge and aggression.

## October 31, 2026: HUD damage arc and alerts
- §13 HUD: damage-direction arc and boss-spawn / Mega Spire critical alerts built (art branch). New O-35: the surge and aggression alerts in the art style have no game mechanic behind them.

## October 30, 2026: Tactical Neon in the game (art branch)
- **§13 Art direction** rewritten for the approved Tactical Neon style (palette owners, dark lunar ground, rim-coloured obsidian probes, size follows hitbox, Innate diamond player placeholder). **§10** terrain now describes dark ground and rim/vermilion contrast.
- **§13 HUD** replaces the Best HUD Proposal description with the ground ring, radial notices, critical alerts, top readouts and skill bar. Readiness notices change from near the NVN arc (2.25 s) to radial right/left (3 s). O-22 now asks for a real-device comparison against preview variant A.
- **§7 OVR**: bubble radius = 1.5x the HUD ring, centred on it; one radius drives visual and slowing; outside slowed, inside real time; Time Echo effect and 0.85 s collapse.
- **§11 Synchronized artillery**: provisional values approved by the Administrator; walking and SLC escape distances grow with Battery count, capped by reach. O-34 stays open for final values.
- **BMR** heading uses the full name, Block Materiel Rifle; player-facing text in the game now says BMR (internal id stays BLK).
- Game code on branch `art/tactical-neon`; merges to main after the playtest.

## October 30, 2026: synchronized artillery
- Decided by the Administrator: all Batteries fire on one shared beat; more Batteries make the combined hex field larger and denser. Every volley guarantees a partial walking route to safety and a longer safe gap reachable only by SLC. Impact hexes pulse around their perimeter and fade instead of fragmenting.
- Updated the §11 Families row for Battery and added **Synchronized artillery [APPROVED]** under Artillery telegraphs. New open item O-34 holds the numeric values, seeded with the art-preview starting values.
- Documentation only; the game code still uses dispersed artillery.

## October 30, 2026: BMR name (O-21 resolved)
- Decided by the Administrator: BMR is the rifle's name everywhere and replaces BLK. Removed O-21 from the register and its inline tag in §13 Art direction. The code and in-game menu still say BLK; the rename is a separate code task.
- Documentation only.

## October 30, 2026: opening skip and cinematic text decisions
- **Skip.** Decided by the Administrator: hold Space for about 2 seconds to skip, available on every run. Releasing early refills the bar and it disappears. Space is skip-only during the opening and becomes SLC once the opening is skipped or finished.
- **Text.** Decided by the Administrator: the all-caps rule does not apply to opening cinematic text; the diagnostic feed is expected to be all lowercase. The Westerlund 1 title keeps its specified case.
- **O-30 narrowed.** Removed the resolved parts (hold duration, early release, skip availability, SLC handoff after skipping). Still open: skipped player's ready state, whether firing is latched on skip, what a still-held Space does at the moment of skipping, plus all timings and encounter values.
- Documentation only.

## October 30, 2026: opening sequence specification
- Recorded the Administrator's approved Orbit → Arrival → Sensor → Alert → Emergence sequence in §2, including the ship/capsule, armored human and gel exit, investigating probe, warning perimeter and first swarm.
- Added the exact Westerlund 1 / W243 e / italic Neven title, Omniversal-white styling, mission-history preamble and context-paced diagnostic feed.
- Recorded first-enemy HUD reveal, persistent rifle fire after the first LMB activation, and hold-Space skip with a draining bar and an already-open sensor needle.
- Updated player identity, controls, rifle and Spire/HUD cross-references. New open items O-30–O-32 retain unspecified timings, encounter values, mission-record semantics and input interactions; normal Spire rosters remain unchanged.
- Documentation only: no game code, assets, deployment or preview site changed. Preview workflow discussed in chat is not an implementation assignment.

## October 30, 2026: restored lost decision
- The October 29 restructure (b8d978e) overwrote a decision committed 18 minutes earlier by another session (18a9d87): Card Editor stat rows are the authoritative per-rank values. Restored into O-07.

## October 29, 2026: restructure for single-source editing
- **Structure.** Ownership table added (design doc / Card Editor / CODEMAP / changelog). One home per fact, with links elsewhere. Per-weapon facts (behavior, base values, milestones, limits, Legendaries, Mythic, Automation) gathered onto one sheet per weapon (§6); shared weapon rules in §5. Base values and per-weapon range/count limits moved off the Performance section onto the sheets.
- **Open items.** One register (§16) with permanent IDs O-01 to O-28; inline tags point to it. Old open-question numbers 1–22 retired. Duplicates merged (boss cadence, OVR, camera thresholds, Spire rosters, Indivisible, Balance).
- **Card numbers.** Decided: the Card Editor owns every card number. Exact Legendary, Mythic, Automation, per-rank and milestone numbers removed from the doc (all present in the editor), except SWP Automation's 60% geometry, which is not yet in the editor.
- **Decisions recorded:**
  - Automation unlocks when any one path reaches rank 10 (not 10 total).
  - Mythics need all three path Legendaries; the 8:00 Mythic time gate was never approved and is removed (code: `drafting.js`, commit 423a3bf).
  - OVR capacity starts at 2.00 s (revised during HUD iteration; the mockup's 3.00 s is superseded).
  - All enemy projectiles are neon red with visual priority (Seer's orange removed).
  - Nevenite drops less often than EXP. Nevenite recovery has two kinds, passive (accumulation over time) and active (drop rate and/or amount), each as a card and a permanent node; replaces the undefined "Nevenite Recovery" family text.
  - SWP Generation controls how many sweeps fire at once; "reduce recast interval" is a cooldown effect and belongs to SWP Recurrence.
  - Elites start with one aura per rank tier and gain 1–3 over the run; Indivisible may carry all auras (balance open).
  - NAM Automation removed (moved to Excluded ideas).
- **Stale text removed:** three-path split "not yet in the game" (steps 2.1–2.2 landed); "gameplay still two-path"; NVN cost paragraph citing old files and 20/35/40 values (removed in plan step 1.4); decided items 13–14 and completed item 17 dropped from open questions; change instructions phrased as specs (title-screen gap "reduce by one third", soundtrack "replaces the old rule"); code file names.
- Earlier the same day: validation tiers (4k / 30k / 45k, 60k no-crash only), swarm readability item, controller wording, 6 FPS issue withdrawn, base values marked pre-balance.

## October 29, 2026: v37 code audit (former Section 18)
Every status tag was checked against the code. Most [BUILT] tags held. These changed:

| Section | Before | After | Evidence |
| :---- | :---- | :---- | :---- |
| 6. OVR | APPROVED | BUILT | `liveActivateOVR()` in `live-interface.js`, bound to O; capacity 2 s, recharge ×3, 100 NVN in `catalog.js` |
| 13. HUD | APPROVED | BUILT, pending mockup comparison | Radial NVN / VIT / OVR instruments in `live-hud.mjs` |
| 13. Cards | APPROVED | BUILT | Xenoform Relic treatment (`xeno-relic.js`), fractal backgrounds (`recursive-fractal.js`) |
| 13. Title screen | APPROVED | BUILT | `start-fractal.js` |
| 14. Soundtrack | APPROVED, not built | OPEN: system built, score not delivered | Tiered playback in `ring.js`; six placeholder tracks plus boss stinger in `audio/` |
| 5. SLC charges | Two charges | One at base, two with Long Goodbye | `design.js` sets `sliceMaxCharges=2` only on Long Goodbye |

Confirmed as written: base weapon values (Section 15), Chrono at 12%, milestones for all six weapons, swarm density modes and controller, 15:00 run with the Watcher at 10:00, NVN costs 30 / 50 / 75 / 100, powerups and first drop at about 48 s, Numeral rule (5,000 DPS for 10 s, 2.5% to 7%), 96 permanent nodes in 7 sectors, Interdict boss-only, three default card choices, weapon affinity 20% capped at 3×.

Still APPROVED, not built: the three-path weapon split (Section 8), red hexagonal artillery telegraphs, final enemy art.


## 2026-10-30: Force range limits match the game
User decision: the Force hard limits on the weapon sheets now record the in-game maxima at rank 10, Intergalactic (measured by GPT's audit, tests/conformance): SLC range 780 to 1000 and arrival radius 220 to 250; SWP range 920 to 1400; NAM throw 520 to 865 and radius 280 to 415; CLR range 850 to 1200. Gameplay unchanged.

## 2026-10-30: Enemy projectiles are neon red (v39)
Built the APPROVED rule in section 11: every enemy projectile (sniper, pulse, other) is drawn neon red with a translucent halo, after particles, so it takes visual priority. tests/conformance hostiles-red now passes (30/30 sampled pixels red). Simulation unchanged (equiv EQUIVALENT); bench bmr-4000 draw 2.18 ms vs 2.28 ms at v38.

## 2026-10-30: Level curve targets LVL 50 at 15:00 (v44)
User decision: a full run ends around LVL 50 (was about 100; play reached LVL 221 by 4:27). Levels are fast early and slow past the halfway mark. Total EXP to reach level L = finalXp × ((L−1)/49)^4.94, fitted to simulated EXP income. Levels still come from kills only.

## 2026-10-30: No Generation count caps; level curve shifted right (v45)
User decision: Generation counts have no cap of their own (balance and engine budgets limit them); the weapon sheets' Generation caps are removed. LVL 2 now needs about 11 kills (2 EXP); the curve is shifted later (exponent 4.94 → 3.88): LVL 10 ≈ 1:20, 20 ≈ 3:50, 30 ≈ 7:05, 40 ≈ 10:50, 50 ≈ 15:00 at baseline kill income. With EXP-gain cards (same kills): about 54 at 15:00 with some Assimilation, about 63 with all.
