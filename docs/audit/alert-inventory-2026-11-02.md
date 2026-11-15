# Alert inventory — current review November 3, 2026

Current approvals: the Administrator's Nov 2 review plus Nov 3 Q1–119 responses/corrections, including latest barrage-alert retirement and ID-specific corrections, stored in docs/tasks/design-decisions-nov3.md.
Source main snapshot for this checkpoint: ecfeecf79519992355b68fa101f00e060296fc72. This is approved design, not runtime validation.
Stable IDs retained: 1–54. New IDs 51 SWP wholly outside rejection (BLOCKED: SWP), 52 mixed swarm, 53 ORDER, 54 INTELLIGENCE.
Question numbers in chat are NOT alert IDs. Retired IDs absent from active view. #29 and its #43 cadence policy are now RETIRED (Q114–115); neither is an active barrage text alert.
Q91–94 approve previously proposed density/VIT critical routing, aggression-decrease center and blocked-input left. Exact critical styling remains OPEN.

## Placeholder values
| Placeholder | Values |
|---|---|
| {UNIT NAME} | SHIVER, SCYTHE, VECTOR, STALKER, LANCER, HIERARCH, MONOLITH, RAMPART, TORRENT; actual eligible event unit |
| {TIER} | VERY LOW, LOW, MEDIUM, HIGH, VERY HIGH, EXTREME, CRITICAL |
| {WPN} | BMR, SLC, SWP, NAM, DRN, CLR |
| {ABILITY} | SLC, SWP, NAM, DRN, CLR, OVR as applicable |
| {CARD NAME} | Authored qualifying Legendary+ upgrade name, not acquisition or PWR/GEN/AUX capstone |
| {percentage} | Run-average intelligence at boss spawn; bounds/rounding OPEN |
| Repeated-event count | Identical pending events combined; suffix format OPEN |

## Presentation
- Ordinary left/right notices display consecutively in occurrence order, provisional 1 simulation second each. Q98 latest: close swarm events stay separate, not counted/merged by temporal proximity or identical family. Simultaneous multiple swarms use the existing ABBERANT alert (ID52); exact simultaneous-event qualification OPEN. Retain identical-pending/count-preserving overflow summaries for non-swarm ordinary events where applicable; queue capacity/summary copy/order/suffix OPEN. Revisit additional clutter handling only after playtesting, no priority reordering.
- Center has its own queue, max TWO visible simultaneously; a third replaces oldest. Q97 A: authored pairs expire together, shared lifetime starts when second line appears. Exact lifetime and critical flash selection remain OPEN; third-row replacement remains unchanged.
- Alerts outside OVR bubble animate on simulation time. Paired messages #2/#53 and #10/#54 separate by 1 simulation second.
- Q96 latest correction: readiness requires BOTH sufficient NVN and completed cooldown/recharge. Emit RDY on transition to usable readiness, whichever condition completes last; off cooldown with insufficient NVN is not ready. This supersedes the earlier affordability-change-only trigger; preserve existing ownership/eligibility, no repeated per-frame notice.
- #44 uses Legendary+ (Supercluster/Cosmic/Omniversal), excludes weapon/skill acquisition and final PWR/GEN/AUX capstones. Supersedes explicitly-tagged-only gate.
- Q114–115: no first-barrage/escalation/elite-barrage text alerts. Visual barrage language and existing eligible elite-Torrent swarm alerts provide warning; do not remove impact telegraphs or convert every shot into a swarm event.
- Boss density deadlines remain max(60,180-10D-10I) provisional, simulation clock, five warnings at sixths; positive-time kill wins, alive at 0.00 loses. D/I mapping OPEN.

## Mission and environment

| ID | Text | Location | Trigger / constraints |
|---:|---|---|---|
| 2 | INSERTION: SUCCESSFUL | Center | Insertion completes. |
| 53 | ORDER: INVESTIGATE | Center | 1 simulation second after #2. |
| 3 | DELEGATION: HIGH | Center | 4:00. |
| 4 | DELEGATION: MEDIUM | Center | 8:00. |
| 5 | DELEGATION: LOW | Center | 12:00. |
| 7 | DELEGATION: NULL | Center | 14:50. |
| 8 | ANOMALY: STRUCTURAL ACTIVITY DETECTED | Center | Mega Needle emergence. |
| 9 | ANOMALY: SEISMIC ACTIVITY DETECTED | Center | 14:00. |
| 23 | HORIZON: INCREASED | Left | Camera stage increases. |

## Bosses and outcome

| ID | Text | Location | Trigger / constraints |
|---:|---|---|---|
| 10 | ANOMALY: INDIVISIBLE-CLASS | Center | Final boss appears. |
| 54 | INTELLIGENCE: {percentage} | Center | 1 simulation second after #10; run-average snapshot. |
| 48 | ANOMALY: INCREASING NVN DENSITY | Center critical | T/6, 2T/6, 3T/6. |
| 49 | ANOMALY: CRITICAL NVN DENSITY | Center critical | 4T/6. |
| 50 | ANOMALY: SUPERCRITICAL NVN DENSITY | Center critical | 5T/6. |
| 11 | SIGNAL: LOST | Defeat screen | Restored stable reference; not a new transient center flash. |
| 24 | TERMINATED: BREAKER | Left | Breaker death. |
| 25 | TERMINATED: CROWN | Left | Crown death. |
| 26 | TERMINATED: WEAVER | Left | Weaver death. |

## Aggression and swarms

| ID | Text | Location | Trigger / constraints |
|---:|---|---|---|
| 6 | AGGRESSION INCREASED: {TIER} | Center | Tier increases. |
| 47 | AGGRESSION DECREASED: {TIER} | Center | Tier decreases. |
| 32 | ALERT: {UNIT NAME} SWARM | Left | Single-unit-type mass spawn, including Torrent/Lancer; close separate swarm events remain separate/consecutive. Simultaneous multiple swarms follow existing ABBERANT ID52 per latest Q98. |
| 46 | ANOMALY: {UNIT NAME} SWARM | Left | Single-family coordinated behavior begins. |
| 52 | ANOMALY: ABBERANT SWARM | Left | Mixed-unit coordination; latest Q98 also identifies simultaneous multiple swarms as ABBERANT, covered here. Exact eligibility/simultaneity window OPEN; do not relabel merely close separate events. Preserve the Administrator's spelling. |

## Player and temporary surges

| ID | Text | Location | Trigger / constraints |
|---:|---|---|---|
| 13 | VIT: CRITICAL | Center critical | <=20%; repeats suppressed until >=80%. |
| 45 | VIT: NOMINAL | Left | >=80% recovery, rearm #13. |
| 12 | OVR: ENGAGED | Left | OVR starts. |
| 15 | LVL: INCREASED | Left | Level increases. |
| 21 | ACTIVE: SAMSARA PROTOCOL | Left | Existing lethal-hit prevention. |
| 22 | SURGE: FAILSAFE | Left | Existing failsafe event. |
| 17 | SURGE: VIT | Left | Mending pickup. |
| 18 | SURGE: DMG | Left | Overcharge pickup. |
| 19 | SURGE: ACQ → SURGE: EXP after unlock | Left | Collection pickup before arena-wide Acquisition; afterward temporary +100% base EXP pickup (Q113 SURGE: EXP), additive with other bonuses (Q101). Existing Magnets convert; applies at collection including preexisting crystals. Duration OPEN, no permanent upgrade-wide bonus. |
| 20 | SURGE: NVN | Left | Reactor Surge: activation costs and DRN ongoing drain -50%, including active perimeter; multiply remaining cost by 0.5, positive minimum (value OPEN). Replaces recharge effect. |

## Acquisition, readiness and blocked input

| ID | Text | Location | Trigger / constraints |
|---:|---|---|---|
| 16 | {WPN}: OBTAINED | Left | First weapon acquisition only. |
| 44 | {CARD NAME}: INTEGRATED | Left | Legendary+ upgrade only; no weapon/skill acquisition or final PWR/GEN/AUX capstones. |
| 34 | RDY: SLC | Right | Sufficient NVN AND completed cooldown/recharge; notice on transition whichever completes last, not cooldown alone with insufficient fuel. |
| 35 | RDY: SWP | Right | Sufficient NVN AND completed cooldown/recharge; notice on transition whichever completes last, not cooldown alone with insufficient fuel. |
| 36 | RDY: NAM | Right | Sufficient NVN AND completed cooldown/recharge; notice on transition whichever completes last, not cooldown alone with insufficient fuel. |
| 37 | RDY: DRN | Right | Sufficient NVN AND completed cooldown/recharge; notice on transition whichever completes last, not cooldown alone with insufficient fuel. |
| 38 | RDY: CLR | Right | Sufficient NVN AND completed cooldown/recharge; notice on transition whichever completes last, not cooldown alone with insufficient fuel. |
| 39 | RDY: OVR | Right | Sufficient NVN AND completed cooldown/recharge; notice on transition whichever completes last, not cooldown alone with insufficient fuel. |
| 42 | BLOCKED: {ABILITY} | Left | OVR-disabled attempts; replaces DISABLED. Exception (T27 O-41, the Administrator; copied Nov 7): SLC refused because the player is inside Interdict shows exactly DISABLED: SLC. |
| 51 | BLOCKED: SWP | Left | Wholly outside selection specifically; no cost/cooldown. Stable trigger retained separately from ID 42. |

## Opening guidance (suspended, not retired)

| ID | Text | Location | Trigger / constraints |
|---:|---|---|---|
| 40 | Parameter Update: / Investigate and report. | Left (SUSPENDED) | Sensor probe spawns; await opening integration. |
| 41 | Parameter Update. / NVN detected. / Recover NVN. | Left (SUSPENDED) | Discovery sequence; await opening integration. |

## Historical evidence (superseded)
Retired IDs: 1, 14, 27, 28, 29, 30, 31, 33. #43's barrage-warning policy is retired too; no ID reuse. #11 is restored as SIGNAL: LOST. Q114–115 remove ALL barrage-specific text warnings; retain visual telegraphs/SWP safe colors and eligible elite-Torrent swarm alerts, not a new swarm event for each volley. Historical tables below intentionally retain old copy/IDs for provenance; do not use them as current design.

# Alert inventory — November 2, 2026

Source snapshot: main `4738cbe6b02c52889bfdc550cece6c84458a9b90`; design decisions from `gpt/design-decisions-nov2`. This is a static source/approved-design inventory, not runtime or visual validation. Text alerts/readiness/pickup notices are included; menu/result screens, persistent meters and geometric telegraphs are separate. No new alert is approved by this inventory.

Stable review numbers **1–50** identify individual message variants. Preserve these numbers when replacing wording, changing triggers or retiring an alert; append future entries with new numbers. They are review references, not new runtime IDs. Number 43 is the approved replacement policy for current alert 29.

## Current grouped review — the Administrator, Nov 2

This is the current consolidated decision view. IDs are stable references, **not display order or priority**. Earlier runtime tables and checkpoints below are historical evidence; this view supersedes their outdated OPEN notes and #7 timing. All changes are documentation only and await implementation. The latest approvals below promote #48–50 from tentative proposals to approved density-warning copy; scaled cadence is approved below; difficulty/intelligence reduction coefficients remain partly OPEN.

### Mission progression and environment

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 2 | INSERTION: SUCCESSFUL; BEGIN INVESTIGATION | APPROVED | Insertion completes. |
| 3 | DELEGATION: HIGH | APPROVED | Existing 4:00 phase transition. |
| 4 | DELEGATION: MEDIUM | APPROVED | Existing 8:00 phase transition. |
| 5 | DELEGATION: LOW | APPROVED | Existing 12:00 phase transition. |
| 9 | ANOMALY: SEISMIC ACTIVITY DETECTED | APPROVED | 14:00. |
| 7 | DELEGATION: NULL | APPROVED; latest correction | 14:50 (890 s); supersedes 14:55, earlier 14:00 and boss-Needle mapping. |
| 8 | ANOMALY: STRUCTURAL ACTIVITY DETECTED | APPROVED | Mega Needle awakening; direction removed. Emergence spans the full 4 s while warnings flash. |
| 23 | HORIZON: INCREASED | APPROVED | Camera stage increases; not swarm coordination. |

### Aggression, swarm spawning and coordinated behavior

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 6 | AGGRESSION INCREASED: {TIER} | APPROVED | Aggression tier increases. |
| 47 | AGGRESSION DECREASED: {TIER} | APPROVED; new ID | Aggression tier decreases; no smoothing/threshold changes inferred. |
| 30 | ALERT: {UNIT NAME} SWARM | APPROVED | Announce every Torrent swarm spawn. |
| 31 | ALERT: {UNIT NAME} SWARM | APPROVED | Announce every Lancer swarm spawn. |
| 32 | ALERT: {UNIT NAME} SWARM | APPROVED | Announce every other swarm spawn; use actual unit name. |
| 46 | ANOMALY: {UNIT NAME} SWARM | APPROVED | Announce every coordinated-behavior event when it begins; eligible behavior definitions OPEN; mixed-unit coordination is swarm behavior with alerts TBD. |
| 29 | ALERT: BARRAGE | APPROVED | First barrage and major escalation. |
| 43 | Policy reference for #29; no separate concurrent message | APPROVED | First-barrage/major-escalation cadence; escalation thresholds OPEN. |

### Player status and temporary surges

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 12 | OVR: ENGAGED | APPROVED | OVR engages. |
| 13 | VIT: CRITICAL | APPROVED | VIT <=20%; suppress repeats until recovery >=80%. |
| 45 | VIT: NOMINAL | APPROVED | Recovery reaches >=80%; rearms #13. No initial-health notice approved. |
| 15 | LVL: INCREASED | APPROVED | Level increases. |
| 17 | SURGE: VIT | APPROVED | Mending pickup; effect unchanged. |
| 18 | SURGE: DMG | APPROVED | Overcharge pickup; effect unchanged. |
| 19 | SURGE: ACQ | APPROVED | Collection pickup; remove power-up after arena-wide Acquisition. Existing-drop/active-effect handling OPEN. |
| 20 | SURGE: NVN | APPROVED | Reactor Surge pickup; effect unchanged. |
| 21 | ACTIVE: SAMSARA PROTOCOL | APPROVED | Existing lethal-hit prevention event; no effect rename inferred. |
| 22 | SURGE: FAILSAFE | APPROVED | Existing legacy Failsafe event; effect unchanged. |

### Weapons, tagged cards and readiness

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 16 | {WPN}: OBTAINED | APPROVED | First unlock of a weapon only. |
| 44 | {CARD NAME}: INTEGRATED | APPROVED; clarified | Explicitly tagged cards only; no rarity-based automatic selection. Tag assignment/editing implementation separate. |
| 34 | RDY: SLC | APPROVED | Existing usability/readiness trigger retained; no new key/cost/duration suffix approved. |
| 35 | RDY: SWP | APPROVED | Existing usability/readiness trigger retained; no new key/cost/duration suffix approved. |
| 36 | RDY: NAM | APPROVED | Existing usability/readiness trigger retained; no new key/cost/duration suffix approved. |
| 37 | RDY: DRN | APPROVED | Existing usability/readiness trigger retained; no new key/cost/duration suffix approved. |
| 38 | RDY: CLR | APPROVED | Existing usability/readiness trigger retained; no new key/cost/duration suffix approved. |
| 39 | RDY: OVR | APPROVED | Existing usability/readiness trigger retained; no new key/cost/duration suffix approved. |
| 42 | DISABLED: {ABILITY} | APPROVED | Every attempt to use an OVR-disabled ability, including repeated attempts. |

### Boss arrival, elimination and deadline

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 10 | ANOMALY: INDIVISIBLE ENEMY / INTELLIGENCE QUOTIENT {percentage} | APPROVED | Final boss appears; snapshot run-average intelligence at spawn for skills, damage and decision making. |
| 24 | TERMINATED: BREAKER | APPROVED | Breaker dies. |
| 25 | TERMINATED: CROWN | APPROVED | Crown dies. |
| 26 | TERMINATED: WEAVER | APPROVED | Weaver dies. |
| 48 | ANOMALY: INCREASING NVN DENSITY | APPROVED | At encounter elapsed T/6, 2T/6 and 3T/6; simulation-time. |
| 49 | ANOMALY: CRITICAL NVN DENSITY | APPROVED | At 4T/6 elapsed (two-thirds); simulation-time. |
| 50 | ANOMALY: SUPERCRITICAL NVN DENSITY | APPROVED | At 5T/6 elapsed (five-sixths); expiry at T. |

### Suspended opening guidance

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 40 | Parameter Update: / Investigate and report. | SUSPENDED | Await cutscene integration; preserve authored text for later review. |
| 41 | Parameter Update. / NVN detected. / Recover NVN. | SUSPENDED | Await cutscene integration; preserve authored text for later review. |

### Retired messages (IDs reserved)

| # | Copy / disposition | Decision | Trigger / constraints |
|---|---|---|---|
| 1 | KINETIC INSERTION / BRACE | RETIRED | Message removed. |
| 11 | SELF-DESTRUCTION / MISSION FAILED | RETIRED | Message removed; no underlying deadline change approved by this retirement. |
| 14 | ADAPTIVE SHIELD / {amount} ABSORB | RETIRED | Message removed; shield retained. |
| 27 | THE WATCHER IS SILENT · KEEP ACCUMULATING | RETIRED | Legacy death message removed. |
| 28 | INDIVISIBLE / BREAK THE SHIELD | RETIRED | Duplicate final-boss instruction removed. |
| 33 | ARENA DISCHARGE / UNAVOIDABLE DAMAGE | RETIRED | Both message and unavoidable-damage mechanic replaced by the approved deadline/cataclysm sequence. |

### Final-boss deadline and outcome — APPROVED, the Administrator, Nov 2
- Every Indivisible encounter has a deadline from **fully spawned**, baseline 180 seconds. Difficulty and intelligence reduce it **separately and additively, not multiplicatively**. **[APPROVED provisional tuning — the Administrator, Nov 2, latest]** begin conservatively with **10 seconds per difficulty level** and **10 seconds per intelligence tier**. Prior 5/10/15 alternatives were candidate coefficients, not a progression. Difficulty/intelligence tier boundaries and zero/reference-level mapping still require definition; no mapping to player LVL is approved.
- **[APPROVED provisional tuning]** minimum encounter duration 60 seconds. Provisional rule: T = max(60, 180 − 10D − 10I) seconds, where D and I count difficulty levels and intelligence tiers above their baseline references. Exact reference/tier mappings remain OPEN; no additional multiplier inferred.
- **[APPROVED — the Administrator, Nov 2]** Boss skills, damage and decision making use run-average intelligence snapshotted at spawn; not instantaneous intelligence. No dynamic mid-fight rescale approved.
- Replace unavoidable damage with timed auto-loss. At expiry a cataclysm causes Indivisible to explode in an overwhelming white blast; black out the screen with a disconnection effect, then show `SIGNAL: LOST` on the normal defeat screen.
- **[APPROVED]** countdown uses simulation time, including simulation slowdown during aim/OVR. Warning schedule uses the same clock.
- **[APPROVED]** proportional six-boundary schedule: #48 at T/6, 2T/6, 3T/6; #49 at 4T/6; #50 at 5T/6; terminal defeat at T. There are five notices and then expiry, not six notices plus expiry. Baseline T=180: notices at 30/60/90/120/150 s, expiry 180 s. First warning is not immediate.
- **[APPROVED clarification — the Administrator, Nov 2]** T=60 gives notices at 10/20/30/40/50 s and expiry at 60 s. This is accepted and supersedes the earlier provisional 15 s first-warning lower target; the requirement is that the first notice does not fire instantly.
- **[APPROVED — the Administrator, Nov 2]** Timer/combat increments can be as small as 0.01 s. Boss killed with >0 remaining is victory; boss alive at 0.00 means defeat/cataclysm, no zero-time win or grace. Terminal visual stage timing remains OPEN.

### Presentation — APPROVED, the Administrator, Nov 2
**[APPROVED — the Administrator, Nov 2]** Alerts are outside the bubble and occur/animate at simulation speed, including aim/OVR slowdown. Competing alerts flash in series instead of overlapping. Every swarm spawn/coordination event is announced. If that becomes too visually dense, smart combination is a conditional follow-up, not an approved immediate aggregation algorithm. The Administrator reaffirmed sequential presentation; do not infer critical preemption/reordering. **[OPEN visual suggestion]** critical notices might use more vibrant neon red, larger text or different flashing; no treatment or value selected. Serial flash/hold duration, ordering across channels and bounded backlog/overflow handling remain OPEN. Logical grouping above is not a chosen priority ordering.

### Latest related interaction checkpoint — APPROVED, the Administrator, Nov 2
- Boss/Mega emergence spans all four seconds while warnings flash, not a separate warning stage followed by emergence.
- Active SWP launches/ascent clear bubble formation too quickly for overlap; after going out of sight, missiles take time to return, with upgradeable return speed. Counter-missiles likewise clear formation; OVR still slows their simulation outside the bubble and they continue interception. No new SWP launches during OVR. Earlier tentative destroy-on-contact is superseded.
- **[APPROVED correction — the Administrator, Nov 2]** Passive DRN resumes automatically at OVR end; active DRN requires manual input. Supersedes manual passive restart; no passive restart control/fee added.
- Latest return delay/contact rule is recorded below; phase/upgrade values, interior blast reach/exact contact geometry and visual warning/door choreography remain OPEN. No gameplay or numeric card changes.

### SWP return timing and OVR contact — the Administrator, Nov 2
- **[APPROVED provisional tuning]** Return/strike delay approximately 1.5–2 simulation seconds from disappearing offscreen to impact, to prevent targeted units moving far. Launch instantaneous, ascent extremely fast; no extra 0.2 s burst selected. No per-rank values authored.
- **[APPROVED]** Descending missiles move slowly at simulation speed outside OVR. If expanding bubble reaches a descending missile, it explodes on contact. If descending missile reaches fully expanded bubble, it also explodes on contact. Initial rapid ascent still clears bubble formation; it does not confer return-leg immunity.
- **[APPROVED — the Administrator, Nov 2]** Normal damaging missile explosion at OVR contact replaces the intended ground impact; normal damage/radius rules, no second ground explosion. Interior blast reach and exact contact geometry OPEN; no new player-damage rule inferred.
- This resolves the earlier question-only checkpoint: return is descent toward selected SWP ground area, with contact response now explicitly chosen.

### Latest unanswered alert questions
- Core alert copy/cadence review answered. Provisional coefficients now 10 s per difficulty level and 10 s per intelligence tier; T=60 first-warning 10 s explicitly accepted. No re-asking the old coefficient or first-warning questions. Exact tier/reference mappings remain OPEN for implementation/tuning.
- Resolve serial presentation timing and bounded backlog without silently dropping the approved every-event notices.
- Mixed-unit coordination is swarm behavior; alerts TBD (copy/trigger/format not selected). Eligible behavior definitions and barrage major-escalation threshold remain OPEN.
- #40–41 remain suspended for cutscene integration.
- Pending engineering tests unchanged: current-branch smoke NOT run, artillery build matrix and interceptor FPS profiling NOT run.

## Historical runtime inventory and prior decision checkpoints
The material below retains the original source snapshot and decision trail. Consult the current grouped review above for final wording/status; do not revive superseded questions.

## Runtime: top-centre

| # | Message | Trigger |
|---|---|---|
| 1 | KINETIC INSERTION / BRACE | Run enters its falling/insertion state. |
| 2 | THE LANDING HAS AWAKENED SOMETHING | Insertion ends; gameplay time is between 0 and 7 seconds. |
| 3 | ENCIRCLEMENT / PHASE II | Phase changes at 4:00. CONTACT is the initial persistent phase label, not a separate transition alert. |
| 4 | REVELATION / PHASE III | Phase changes at 8:00. |
| 5 | DISCHARGE / PHASE IV | Phase changes at 12:00. |
| 6 | AGGRESSION INCREASED / {tier} | Aggression crosses upward into a higher tier; no corresponding decrease alert. |
| 7 | BOSS SPAWN IMMINENT / {boss, direction, seconds} | A fresh boss Needle awakens. Current scheduled boss Needles: 3:00, 7:00, 11:00, 13:30; countdown text currently uses the 3 s riseTime, not the newly approved 4 s. |
| 8 | MEGA SPIRE AWAKENED / {direction} / OUTSIDE THE RING | Fresh Mega Needle awakens; outside-ring suffix only when applicable. Six currently wake at 3:00; same-frame alerts overwrite in the one-slot system. |
| 9 | DISCHARGE IMMINENT / {seconds remaining} | Round clock first exceeds 14:00; remaining time to 15:00 sampled when triggered. |
| 10 | INDIVISIBLE / RUN INTELLIGENCE {percent} | Final boss is created at round-duration threshold (15:00 baseline); run-average intelligence is frozen. |
| 11 | SELF-DESTRUCTION / MISSION FAILED | High-intelligence final encounter (average >=50%) reaches its 180 s deadline; run ends immediately, so alert may not remain visible. |

## Runtime: left of player

| # | Message | Trigger |
|---|---|---|
| 12 | OVR ENGAGED / TIME DILATION {duration} | OVR transitions from inactive to active. |
| 13 | VIT CRITICAL / {vitality} | Living player crosses from above 25% vitality to 25% or lower; can retrigger after recovery. |
| 14 | ADAPTIVE SHIELD / {amount} ABSORB | Player shield changes from zero/nonpositive to positive. |
| 15 | LVL {level} | Player level increases; latest observed level is displayed on the left notice channel. "LEVEL UP" subtext removed (the Administrator, Nov 8). |
| 16 | {CARD NAME} / INTEGRATED | Player selects and integrates a draft card. |
| 17 | MENDING / 3% VIT PER SECOND | Mending power-up collected. |
| 18 | OVERCHARGE / DAMAGE ×2 | Overcharge power-up collected. |
| 19 | MAGNET / ALL FRAGMENTS CONVERGE | Magnet power-up collected. |
| 20 | REACTOR SURGE / MANUAL RECHARGE ×2 | Reactor Surge power-up collected. |
| 21 | SECOND DESCENT / SIGNAL RESTORED | Owned Second Descent prevents a lethal hit, once per run; restores 35% maximum vitality. |
| 22 | FAILSAFE / {duration}s | Owned phase1 Failsafe triggers on a surviving damaging hit while its 30 s cooldown is ready. This text belongs to the legacy phase1 binding, not every permanent failsafe implementation. |
| 23 | SWARM HORIZON {stage} / {count} CONTACTS | Enemy-count and time/DPS-adjusted camera-stage gates advance; count gates 1,000/3,500/8,500/17,000/26,000/30,000 with baseline time gates 75/165/300/450/630/720 s. |
| 24 | BREAKER / SILENCED | A Breaker boss death is settled. |
| 25 | CROWN / SILENCED | A Crown boss death is settled. |
| 26 | WEAVER / SILENCED | A Weaver boss death is settled. |
| 27 | THE WATCHER IS SILENT · KEEP ACCUMULATING | A legacy type-3 Watcher death is settled; this label has not migrated to the approved enemy naming. |
| 28 | INDIVISIBLE / BREAK THE SHIELD | Final-boss spawn setup completes. |
| 29 | ARTILLERY BARRAGE / {count} BATTERIES SYNCHRONIZED | A barrage is created with at least 6 living artillery units. CURRENT code repeats on every qualifying barrage; approved first-barrage/escalation policy is not implemented. |
| 30 | ARTILLERY SWARM / {count} CONTACTS | A special swarm event successfully spawns type-7 artillery. |
| 31 | SEER SWARM / {count} CONTACTS | A special swarm event successfully spawns type-4 ranged units; legacy label. |
| 32 | SWARM SURGE / {count} CONTACTS | A special swarm event successfully spawns other selected families (current event roster includes types 1 and 6). |
| 33 | ARENA DISCHARGE / UNAVOIDABLE DAMAGE | High-intelligence final encounter reaches 30 s grace, then repeats approximately every 8 s while boss survives; applies 4% maximum-vitality raw damage. |

## Runtime: right of player

| # | Message | Trigger |
|---|---|---|
| 34 | SLC RDY / {key, cost} | Owned SLC transitions from unusable to usable: readiness AND enough NVN. |
| 35 | SWP RDY / {key, cost} | Owned SWP transitions from unusable to usable: readiness AND enough NVN. |
| 36 | NAM RDY / {key, cost} | Owned NAM transitions from unusable to usable: readiness AND enough NVN; also core capacity. |
| 37 | DRN RDY / {key, cost} | Owned DRN transitions from unusable to usable: readiness AND enough NVN. |
| 38 | CLR RDY / {key, cost} | Owned CLR transitions from unusable to usable: readiness AND enough NVN. |
| 39 | OVR RDY / O · {duration}S | OVR transitions from unavailable/recharging to ready. |

## Approved, pending or different from runtime

| # | Message | Channel | Trigger | Status |
|---|---|---|---|---|
| 40 | Parameter Update: / Investigate and report. | Left | Sensor probe spawns during authored opening. | Approved; pending implementation. |
| 41 | Parameter Update. / NVN detected. / Recover NVN. | Left | Last enemy of first authored swarm dies and produces the first NVN drop; discovery/reveal pauses combat. | Approved; pending implementation. |
| 42 | {ABILITY} DISABLED | Unassigned | Every attempt to use an OVR-disabled ability, including repeated attempts. | Approved; routing/implementation pending. |
| 43 | Artillery warning (final copy open) | Left | First barrage, then major escalation; threshold for major escalation still open. | Approved Nov 2; current runtime instead uses >=6 units on every barrage. |

## Routing and contention

- Runtime top-centre: one alert slot, 3.6 s duration; a danger alert blocks a new game-state alert for 1.5 s. Another danger can replace it immediately. No general priority queue/deduplication is implemented.
- Runtime radial notices: six total retained across both sides; 3 s lifetime, newest at player level, older entries swing by 13 degrees. Only `ready` kind goes right; OVR engagement, pickups, level-up and shield messages all currently go left.
- Pickup-origin messages share a single `pickupNotice` value before reaching the HUD. Concurrent events can overwrite one another. HUD also suppresses consecutive identical pickup text while it remains active.
- Special swarm-event schedule: 32/(1+2×intelligence) simulation seconds, approximately 32–10.7 s over the current intelligence range, subject to a valid spawn source and available budgets. Event interval does not guarantee a message if no units spawn.
- Existing copy still uses SPIRE, BATTERIES, SEER and WATCHER, whereas newer design uses Needle/Torrent and revised enemy names. This inventory does not silently rename code or approve replacement copy.
- Approved artillery alert cadence (first barrage plus major escalation) differs from the current >=6-unit repeating runtime trigger.
- Both top-centre INDIVISIBLE and left BREAK THE SHIELD can be emitted for the same final-boss spawn. Multiple simultaneous Mega messages compete for one slot.

## Visual cues and hidden legacy outputs

- Visible non-message warnings: hostile artillery hexes, elite ground telegraphs, damage-direction arc (~1.1 s), low-vitality ring colour/pulse, cooldown/cost/readiness states and final-boss shield/vulnerability bar. These are not separate transient text alerts.
- Approved opening compass arrow appears after 3–5 s without movement; timing anchor remains open. Approved SWP cancelled-cell amber/green feedback is not a text alert and is not yet implemented by the new missile design.
- Legacy hidden DOM notice paths still contain TERMINAL VELOCITY, INDIVISIBLE / DISCHARGE LOCKED and developer level-grant text. They are not additional current radial/top alert types. Older ready-notice arrays are not rendered by the current drawReadyNotices owner.

## Outstanding test work

The Administrator requested a movement/SLC/SWP upgrade matrix to propose artillery warning-floor/ramp tuning, with elite/intelligence/aggression modifiers and reachability/readability checks. He also requested processing/FPS profiling of automatic SWP interception (simulation-time flight and aim slowdown). These tests are pending; the redesigned interceptor is not implemented, so current runtime cannot measure its cost. No FPS burden or numeric warning floor is claimed here. Further design questions are paused until the Administrator reviews the alert table.

## Alert review checkpoint — the Administrator, Nov 2

**[APPROVED; pending implementation]** The decisions below supersede the runtime copy/trigger descriptions for these stable IDs. Runtime tables above remain a source snapshot, not the approved final copy. Retired IDs remain reserved; no renumbering. Omitted #6 and #30–43 remain unreviewed, except #43's existing cadence and #29's new copy. No gameplay/card/editor changes made.

| # | Approved copy / disposition | Trigger or scope |
|---|---|---|
| 1 | RETIRED | Remove insertion alert. |
| 2 | INSERTION: SUCCESSFUL; BEGIN INVESTIGATION | Landing/insertion completion; no new timing chosen. |
| 3 | DELEGATION: HIGH | Existing phase transition; no phase-time change approved. |
| 4 | DELEGATION: MEDIUM | Existing phase transition. |
| 5 | DELEGATION: LOW | Existing phase transition. |
| 7 | DELEGATION: NULL | Boss-Needle alert replacement; no reassignment to a different event inferred. |
| 8 | ANOMALY: STRUCTURAL ACTIVITY DETECTED | Remove direction; no additional suffix approved. |
| 9 | ANOMALY: SEISMIC ACTIVITY DETECTED | Existing discharge-imminent event. |
| 10 | ANOMALY: INDIVISIBLE ENEMY / INTELLIGENCE QUOTIENT {percentage} | Existing final-boss event and run-average intelligence source. |
| 11 | RETIRED | Remove alert; no removal of underlying deadline/end behavior approved. |
| 12 | OVR: ENGAGED | On OVR engagement. |
| 13 | VIT: CRITICAL | Trigger at VIT <=20%; latch against repeats until VIT >=80% (VIT: NOMINAL). |
| 14 | RETIRED | Remove shield-acquisition alert, not shield mechanic. |
| 15 | LVL: INCREASED | On level increase. |
| 16 | {WPN}: OBTAINED | Only first unlock of each weapon; general card-selection integration notice replaced by #44 for specially tagged cards. |
| 17 | SURGE: VIT | Existing Mending pickup event; no effect change approved. |
| 18 | SURGE: DMG | Existing Overcharge pickup event; no effect change approved. |
| 19 | SURGE: ACQ | Existing collection pickup; remove this power-up once arena-wide Acquisition is obtained. Disposition of already-dropped/active pickups remains OPEN. |
| 20 | SURGE: NVN | Existing Reactor Surge pickup event; no effect change approved. |
| 21 | ACTIVE: SAMSARA PROTOCOL | Existing lethal-hit prevention event; no underlying upgrade rename/effect change inferred. |
| 24 | TERMINATED: BREAKER | Existing boss death. |
| 25 | TERMINATED: CROWN | Existing boss death. |
| 26 | TERMINATED: WEAVER | Existing boss death. |
| 27 | RETIRED | Remove legacy Watcher death alert. |
| 28 | RETIRED | Remove duplicate final-boss shield instruction. |
| 29 | ALERT: BARRAGE | First barrage + major escalation per #43; no every-barrage repeat. Escalation threshold OPEN. |
| 44 | {CARD NAME}: INTEGRATED | NEW stable ID: specially tagged cards only, no slash. Tag identity/eligibility and overlap with weapon unlock remain OPEN. |
| 45 | VIT: NOMINAL | NEW stable ID: recovery reaches >=80%, rearming #13. Initial/full-health announcement not approved. |

**[APPROVED] the Administrator, Nov 2:** rename the collection upgrade/category **Accumulation → Acquisition** everywhere. Docs use the new category name; implementation/UI/card/editor migration is a separate Claude task. Do not rename generic physical accumulation concepts or internal identifiers without review.

### Immediate OPEN review: legacy effect and swarm warnings
- **#22:** source-confirmed legacy phase1 Failsafe: after a damaging hit that the player survives, grants temporary invulnerability; 30 s cooldown; source formula 1 + 0.25 × (rank − 1) seconds. These are existing source values, not newly approved tuning or Card Editor data. The separate utilityFailsafeShell implementation also grants timed immunity but does not emit this legacy alert. Keep/remove/rename #22 remains OPEN.
- **#23:** SWARM HORIZON is a camera-zoom-stage notification, triggered by enemy count plus time/DPS gates. It does not announce coordinated swarm behavior. **[APPROVED direction]** the Administrator requests separation of camera and swarm notifications; camera wording/retention and behavior-warning design remain OPEN. #30–32 are already distinct event notices, not a hidden second trigger in #23.
- **#30–32:** priority review requested. Current code reports units successfully spawned, after spawning, not advance warning of an attack. #30 = type-7 artillery/Torrent; #31 = legacy SEER/type-4 ranged; #32 = other selected families (types 1 and 6). Event interval is about 32–10.7 simulation seconds across current intelligence, not an approved new cadence. Copy, advance-versus-spawn timing, routing, priority, repetition/deduplication and relation to #29 remain OPEN.
- **Conflict to review:** #7's new DELEGATION: NULL is attached to boss-Needle emergence, whose current schedule differs from phase transitions #3–5. Do not silently change its trigger or move it onto the phase clock.
- #6 was omitted, not retired. #33–43 still need the Administrator's review. Other design questions remain paused.

## Alert review follow-up — the Administrator, Nov 2

**[APPROVED; pending implementation]** These later explicit decisions supersede the prior checkpoint's OPEN notes for #7, #22, #23 and swarm copy/timing.

| # | Approved copy | Trigger / meaning |
|---|---|---|
| 7 | DELEGATION: NULL | At 14:00 of the round. Replaces the old boss-Needle trigger; no new boss-emergence text approved. #9's existing 14:00 event remains separately recorded; simultaneous presentation/priority OPEN. |
| 22 | SURGE: FAILSAFE | Retain existing Failsafe effect/trigger; copy replacement only, no duration/rank/cooldown change. |
| 23 | HORIZON: INCREASED | Camera stage increases; distinct from coordinated swarm behavior. |
| 30 | ALERT: {UNIT NAME} SWARM | Artillery-family swarm spawns; use approved unit name (Torrent), not artillery/type number/legacy Battery. |
| 31 | ALERT: {UNIT NAME} SWARM | Ranged-family swarm spawns; use approved unit name (Lancer), not ranged/type number/legacy Seer. |
| 32 | ALERT: {UNIT NAME} SWARM | Other swarm spawns; resolve actual spawned unit's approved name, not generic type/family. |
| 46 | ANOMALY: {UNIT NAME} SWARM | NEW stable ID: coordinated behavior begins. Separate from spawn alert. Use unit name, not unit type. Behavior-event eligibility, multi-name mixed-group formatting, repetition and priority OPEN. |

The Administrator's literal template uses {TYPE}; its explicit meaning is the unit's name, represented above as {UNIT NAME}. No generic ARTILLERY/RANGED substitutions. No coordination mechanic, threshold or timing window has been invented. Approved independent behavior for Shiver/Scythe/Vector/Stalker is not replaced with mandatory coordination by this alert rule.

Next: finish #6, #33–42 and tagged-card eligibility #44; #43 already shares #29's copy/cadence, escalation threshold OPEN. #7/#9 simultaneous scheduling needs presentation decision. Current-branch smoke NOT run; artillery matrix and interceptor FPS profiling pending.

## Sources

- [hud-ring.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/hud-ring.js)
- [system-world.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-world.js)
- [system-response.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-response.js)
- [system-ui.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-ui.js)
- [system-combat.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-combat.js)
- [siege.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/siege.js)
- [relic.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/relic.js)
- [design.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/design.js)
- [catalog.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/catalog.js)
- [nevenite.js](https://github.com/rhope-ops/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/nevenite.js)
