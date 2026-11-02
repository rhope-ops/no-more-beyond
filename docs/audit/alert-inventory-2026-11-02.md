# Alert inventory — November 2, 2026

Source snapshot: main `4738cbe6b02c52889bfdc550cece6c84458a9b90`; design decisions from `gpt/design-decisions-nov2`. This is a static source/approved-design inventory, not runtime or visual validation. Text alerts/readiness/pickup notices are included; menu/result screens, persistent meters and geometric telegraphs are separate. No new alert is approved by this inventory.

Stable review numbers **1–43** identify individual message variants. Preserve these numbers when replacing wording, changing triggers or retiring an alert; append future entries with new numbers. They are review references, not new runtime IDs. Number 43 is the approved replacement policy for current alert 29.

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
| 15 | LVL {level} / LEVEL UP | Player level increases; latest observed level is displayed. |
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

Tyler requested a movement/SLC/SWP upgrade matrix to propose artillery warning-floor/ramp tuning, with elite/intelligence/aggression modifiers and reachability/readability checks. He also requested processing/FPS profiling of automatic SWP interception (simulation-time flight and aim slowdown). These tests are pending; the redesigned interceptor is not implemented, so current runtime cannot measure its cost. No FPS burden or numeric warning floor is claimed here. Further design questions are paused until Tyler reviews the alert table.

## Sources

- [hud-ring.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/hud-ring.js)
- [system-world.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-world.js)
- [system-response.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-response.js)
- [system-ui.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-ui.js)
- [system-combat.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/system-combat.js)
- [siege.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/siege.js)
- [relic.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/relic.js)
- [design.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/design.js)
- [catalog.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/catalog.js)
- [nevenite.js](https://github.com/Duxalian/no-more-beyond/blob/4738cbe6b02c52889bfdc550cece6c84458a9b90/nevenite.js)
