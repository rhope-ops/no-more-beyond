# No More Beyond: Game Design Document

## 0. How this document works
**Latest approved checkpoint — the Administrator, Nov 3:** [Decision record](tasks/design-decisions-nov3.md) contains the Q1–119 responses and explicit later corrections. Latest: no barrage text alerts, Random-only biome selection for now, revised SWP controls/range clamping, armor/penetration and boss/biome design handoff. Q109 is clarified: immediate LMB casts the smallest strike area (minimum footprint radius) at the selected center, not a minimum distance from player. Q1–119 are reconciled into this document (checked 2026-11-07 with `tools/decisions.py`: remaining low-overlap ledger bullets are reworded, superseded by later answers, or alert copy owned by the alert inventory). The ledger stays as the record of the Administrator's verbatim answers; if a ledger decision is ever found missing here, the ledger wins and this document gets fixed. Unchosen values remain OPEN. This is design approval, not implementation status. The discovery Echo/SLC guarantee and final permanent-node architecture are explicitly HELD. Current main's newer artillery decisions remain preserved.

**Ownership.** Each kind of fact has exactly one owner:

| Owner | Owns |
| :---- | :---- |
| This document | Gameplay rules, systems, base weapon values, the economy, presentation and technical policy. |
| Card Editor | Individual card names, text, effects, ranks, minimum tiers, values, milestones and prerequisite assignments/recipes. This document owns shared system rules and permitted interactions, not a parallel card catalog. |
| `CODEMAP.md` | Where things live in the code. This document names no code files. |
| `docs/changelog.md` | History: what changed, when and why. This document states only current truth. |

**One home per fact.** Every rule appears once. Anywhere else that needs it links to it (for example "see §4") instead of restating it. Facts about a single weapon live on that weapon's sheet (§6); rules shared by all weapons live in §5. When you ask for a change, only the fact's home is edited.

**Status tags** sit on headings and apply to everything under them unless a line carries its own tag:

> * **[BUILT]** In the game.
> * **[APPROVED]** Decided, not yet in the game.
> * **[PROVISIONAL]** A starting value set by a design pass so engineering can build and measure it. Implement it like [APPROVED]; the Administrator confirms or overrides it at the named playtest, and each value names the measurement that confirms it.
> * **[OPEN O-nn]** Undecided. The question itself lives only in the register (§16) under that ID. IDs are permanent: a resolved item is deleted from the register and recorded in the changelog, and its number is never reused.

## 1. Vision [BUILT]
No More Beyond is a browser-based isometric twin-stick survival roguelike about carving controllable space through an immense swarm of alien self-replicating machines.

**[APPROVED]** The player is a lithe human encased in a comprehensive, minimalist armored suit: sleek, technologically advanced and visibly powerful. See the opening sequence (§2). The enemies are angular, diamond-like von Neumann probes with no legs, visually foreign to the barren world they emerge from. Movement pressure takes its cue from the original Geometry Wars: the player reads trajectories, preserves escape routes and chooses when to cut through danger. Each weapon is a different way of controlling space and breaking formations, and automatic support never replaces the value of a deliberate manual cast.

**[APPROVED] Survival loop:** clear space, move into it, deal damage and repeat. Following the Geometry Wars inspiration, survival depends on continually creating and choosing escape routes; damage supports that movement loop.

### Design pillars
> 1. **Overwhelming scale.** An enormous living swarm, progressively revealed by the camera. It must feel overwhelming while preserving readable escape routes and the 60 FPS floor (§15). A population of 20k to 45k enemies is a provisional ambition subordinate to those requirements, not a required population target. **[OPEN O-01]**
> 2. **Readable decisions.** Recognizable enemy families, useful weapon counters and previews that show the true result.
> 3. **Earned escalation.** Early power spikes, a pressured middle, then rare transformations that can break the baseline.
> 4. **Alien mystery.** A natural-looking landing site gradually revealed as an enigmatic machine structure.
> 5. **Consistent presentation.** Crisp tactical teal optics, dark probes, a quiet pale surface and intense synth music.
> 6. **FPS first.** Every new weapon, item, enemy, effect or object is optimized before it ships. Decorative cost is cut before playability is.

When two goals conflict, pillar 6 wins.

## 2. Run structure
### Between runs [BUILT]
The start screen offers New Game, Skills, History and Leaderboard, and Settings. Echoes (§4) buy permanent nodes (§9). Skills, Echoes, settings and run history (last 50 runs, top 10 by kills) save in the browser.

### Timeline
All times are simulated run time. The clock slows with the simulation during Chrono (§3) and stops while paused, so aiming never advances the victory timer at full speed. **[BUILT]**

| When | What happens | Status |
| :---- | :---- | :---- |
| Opening sequence | Orbit → Arrival → Sensor → Alert → Emergence; see the specification below. The combat clock starts with the first hostile spawn, on both normal and skipped openings. Cinematic and pre-hostile exploration time do not advance it. | APPROVED |
| Opening | Start at LVL 1 with BMR and the mobility state defined in §6 SLC/DSH. A new player has DSH, not SLC; permanent NVN activation is defined in §9. The first draft happens only after an earned level-up and normally offers one additional weapon. | APPROVED starting-kit revision; earned draft BUILT |
| First minute | Competent play reaches LVL 2 to 4 (≈11–33 collected kills; spawn schedule in "Normal difficulty" below). | OPEN O-02; Normal curve PROVISIONAL |
| Throughout | Fight, collect EXP and NVN, draft upgrades, and use weapon counters to open escape routes. More Needles wake as pressure and kills rise. Later, Mega Needles (§10) send stronger forces across the ring. | BUILT |
| Boss cadence | Bosses (§11) appear on the schedule in the next row; each appearance adds a soundtrack intensity tier (§14). | APPROVED schedule; encounter details OPEN O-03 |
| 3:00 / 6:00 / 9:00 / 12:00 | Random Breaker/Crown/Weaver, no consecutive repeats, overlap permitted; separate Indivisible slot (§11). Watcher removed. | APPROVED — the Administrator, Nov 3; migration pending |
| ~12:00 | The camera approaches its widest view (§13) and the score and music begin their final crescendo. | BUILT |
| 14:00 | DISCHARGE IMMINENT appears and pulses faster toward 15:00. The player's body is now a faint silhouette inside its own light. | BUILT |
| 14:30 | The body is fully engulfed in light; only a restrained chevron locator remains. | BUILT |
| 15:00 | A gigantic central Needle rises, levitates and transforms into Indivisible (§11). **[BUILT]** New enemy spawning stops; existing enemies remain and Hierarch recruitment continues (§11). The upgrade bank hides and locks. | BUILT |
| Victory | Defeating Indivisible triggers discharge: the player draws in its energy and ascends obliquely into deep space, destroying the enclosing machine and the remaining swarm. | BUILT |
| Results | Echoes recovered (most prominent), survival time, level, eliminations, damage, peak DPS and a sorted per-weapon damage leaderboard. | BUILT |

### Opening sequence [APPROVED]
Target approximately **20 seconds** from the initial fade to free exploration; 30 seconds is more than enough. Player-led exploration is outside that cinematic target.

This is the authoritative specification for the beginning, from the initial fade through the first hostile spawn. It describes intended behavior, not completed implementation. Transitions follow the events below; undecided timing and encounter values are [OPEN O-30].

| Stage | Scene, action and transition |
| :---- | :---- |
| **1. Orbit** | Fade from pitch black into scattered points of light, revealing a massive sea of stars against cosmic dust, with the galactic core visible. Linger briefly, then pan down to reveal a complex, human-like starship: long, skinny and utilitarian. After another brief pause, a small bullet-like cylinder detaches from its belly with a hiss of gas and rockets away. Follow the cylinder downward, revealing a moon. It travels at tremendous speed and disappears into the thin atmosphere. |
| **2. Arrival** | Hard cut. The cylinder enters at the top of the screen and flies toward the ground. Last-moment counter-thrusters hugely reduce its velocity, but impact still creates a small crater. Displaced soil, smoke and debris expose something strangely machine-like beneath the surface. The cylinder's main door retracts, revealing a humanoid suspended in gel. With finesse, the occupant moves forward out of the gel and onto the ground: a lithe human in the suit described in §1. Arrival, including exit, occurs within a few seconds. |
| **3. Sensor** | As the player moves a little to explore, a nearby ping or series of curious beeps sounds. A gleaming metal needle swiftly rises from the soil a short distance from the crater, in a random direction. Once tall enough, a side door irises open and a small probe-like machine smoothly emerges. It quickly moves to the crater's perimeter and investigates the damage with inscrutable mechanical appendages and sensors. It continues investigating indefinitely until the player shoots it. On probe spawn, issue the left-side alert specified under Opening guidance below. The sensor needle subsequently submerges; exact timing remains O-30. |
| **4. Alert** | The first projectile to hit the investigating probe destroys it, without EXP or NVN reward. A pronounced triangulation effect converges on the dead probe: triangle edges or dots align, then a triangle appears and the alert begins. A second set of dots swiftly triangulates on the player, followed by an alarm and emergence of the first regular needle. Exact timing and visual treatment remain O-30; physical collision/damage from this effect is not defined. |
| **5. Emergence** | An additional needle, larger than the sensor needle, erupts at a random direction/position around the crater. It opens and a swarm of enemies streams out. The introductory authored first wave contains Shivers only, streaming through the opening. After that wave the larger regular needle begins normal spawning. Count, release rate and transition timing remain [OPEN O-30]; initial composition does not come from the general family roster. |

**Control and combat transition.** Movement and BMR control begin once the character exits the capsule. A short player movement triggers the sensor sequence, with no automatic timeout forcing it. Rifle activation follows §3. The investigating probe's destruction gates Alert and then Emergence in the unskipped sequence. Cinematic overlays are described below; gameplay HUD visibility is owned by §13.

#### Returning deployments and tutorial retry [APPROVED; not implemented]
After the introductory discovery is completed, subsequent runs omit the investigating probe and one-off Shiver-only swarm. The player impacts and a regular needle immediately begins emerging. If the player dies during the introductory swarm before discovering NVN, repeat the introductory ground sequence on the next deployment; discovery completion, not deployment number alone, controls this gate. Discovery completes when the player actually collects the first NVN; death before collection repeats the introductory ground sequence. Durable checkpoint implementation remains O-42.

#### Opening guidance and NVN discovery [APPROVED; not implemented]
On sensor-probe spawn, the left-side HUD alert displays the following authored text, with a flash and new line between its parts:
> Parameter Update:\
> Investigate and report.

After 3–5 seconds without player movement, a compass arrow outside the HUD, styled similarly to the blue firing-direction indicator, points toward the probe. Exact inactivity-timer start remains O-30. Tutorial alert text preserves the authored case above and below as an exception to the general all-caps rule.

Before discovery, the player starts with zero NVN and the NVN bar hidden. No earlier member of the introductory swarm drops NVN. The last enemy killed in that swarm drops NVN and triggers this left-side alert, with a flash and new line between parts:
> Parameter Update.\
> NVN detected.\
> Recover NVN.

Pause the combat clock, enemies and needle spawning throughout this alert and until the NVN bar has faded in on the left. Hold the discovery pickup out of collection until that reveal completes. On the recovery instruction, the camera makes a small zoom/pan onto the NVN, then returns to the player. Resume normal simulation and collection after the reveal; the dropped NVN remains on the ground for the player to collect and begin filling the bar. The introductory needle begins normal spawning only after that first NVN is collected. Exact camera/reveal synchronization remains O-42. The alert animation and HUD reveal continue while simulation is paused. Alert placement must retain its normal anchor when the NVN bar is hidden. Discovery completion, early-death/retry persistence, camera timing, subsequent starting reserves and remaining automatic-collection edge cases remain O-42. Overall NVN drop policy is owned by §4.

#### Orbit location title [APPROVED]
During the initial fade onto the stars, place a horizontally centered three-line title in the lower third-to-fifth of the screen. Preserve the supplied wording and case, including the lowercase planetary suffix; the third line is italicized:

> Westerlund 1  
> W243 e // Superjovian Satellite Complex  
> *Neven*

Use the Omniversal rarity text treatment: luminous, gleaming white. A luminous-white placeholder is allowed until the exact style values are available. Fade the title out as the downward camera pan begins.

#### Diagnostic feed [APPROVED]
As the downward pan begins, diagnostic text starts at the bottom left, a little above the bottom edge, and scrolls upward. Use a small, gunmetal-colored type treatment, just large enough for an interested player to read. Each line lives for approximately 3–5 seconds before fading. The rate varies with context, moving faster or slower with the process being shown. This is cinematic text, independent of the gameplay HUD. **[APPROVED]** The all-caps rule does not apply to opening text (title, diagnostics, skip bar); the diagnostic feed is expected to be all lowercase.

Before the first system-coming-online text, show these mission records in this order:

1. Previous mission start date and run duration. The date uses the user’s local day and month at mission start, with a fictional year after 2200. Any clock time displayed uses Earth 24-hour notation. Display the start stamp as `YYYY-MM-DD HH:MM:SS` and run duration separately as `HH:MM:SS`. The fictional year advances when the user’s local calendar year advances; its initial value remains [OPEN O-31].
2. NVN extracted in the previous mission: total NVN collected during the run, including NAM-siphoned NVN once collected, whether subsequently spent or retained. Starting fuel does not count.
3. NVN accumulated in total: lifetime sum of collected NVN across missions, including victory, death, retirement and interrupted runs. Spending never reduces this historical total.
4. Current life iteration, starting at **0**: a deployment identifier that advances once for each new run, regardless of the previous outcome. Creating a new run creates the deployment; watching, skipping or leaving the cinematic does not independently change that identifier.

**[APPROVED] Mission-record persistence and first deployment.** Save the deployment start record when a new run is created. Periodically preserve collected NVN and run duration during play; finalize immediately on death, victory or retirement. Closing the game leaves an interrupted mission record rather than erasing the attempt; preserve its collected NVN in lifetime history. On the first deployment, show `previous mission: none`, previous extracted NVN `0`, lifetime NVN `0` and iteration `0`. These are historical records only: they neither create a spendable NVN balance nor change Echoes or in-run fuel. Do not substitute Echoes or the current in-run NVN pool for these records. Exact diagnostic copy, checkpoint cadence and remaining definitions are [OPEN O-31].

The feed follows the depicted process in order:

1. A system comes online and performs its self-diagnostic.
2. Launch preparation initiates; readiness coincides with the cylinder's actual detachment.
3. Exterior sensors describe conditions during spaceflight and atmospheric entry.
4. Status checks begin for the hibernating humanoid. Interior, exterior and humanoid readings are checked against baselines and scanned for anomalies.
5. The humanoid is prepared for consciousness.
6. The cylinder prepares to land.
7. After impact, the cylinder checks its integrity, then reports surface environmental conditions and anomaly detection.
8. The humanoid undergoes an integrity check. A passing result permits the cylinder to open and the humanoid to activate.

Exact diagnostic copy and any numeric readings are [OPEN O-31]; the process above is approved, not a set of invented sensor values.

#### Skipping the opening [APPROVED]
Use the hold input in §3: hold Space for about 2 seconds. Only the opening scene in space is skippable; the ground scene is required. A visible bar drains to empty while held; early release refills and dismisses it. Cut to capsule impact and continue the applicable ground sequence: introductory sensor/swarm/discovery while still needed, or returning-deployment needle emergence as specified above. This supersedes the former skip directly to immediate hostile emergence on every run. Space is skip-only during the skippable space scene; after capsule exit it operates DSH or SLC according to progression. Require Space release before accepting a new mobility activation so holding skip cannot cause an automatic dash on landing. Precise space-to-ground cut point remains O-30.

### Progression target [OPEN O-02]
A baseline successful run ends around LVL 60: levels come quickly early and slow after the halfway mark (curve in `GAME.progression.levelCurve`). Levels come from kills only. Character level, weapon path ranks (§5) and permanent nodes (§9) are three separate systems.

### Normal difficulty [PROVISIONAL — T08, Nov 4; confirm at the v55 playtest]
**[APPROVED — the Administrator, Nov 7]** D6–D10 stay provisional until the T33 playtest. D28: keep `GAME.probeHealth.base` 1.76 (−20%) and judge it in play.
**Normal** is the baseline difficulty: every number in this document assumes it unless a line names another difficulty. No difficulty selector exists yet; later modes are defined as overrides of this sheet. This section is the home of the Normal values below; §4 and §11 link here.

Evidence: seeded auto-play on v54 (`docs/audit/T08-evidence.md`, `T08-curves.md` in PR #36). Bots are not competent players: they only show the shape of the curve. Unhealed loop bots died at 104–127 s (LVL 2–4); births per second by 30 s window were 0.6 / 4.9 / 24 / 65 / 352 / 484 (×800 from the first to the sixth window); the first volley had 3 / 62 / 118 live Torrents; first Torrent birth 84–87 s.

| Topic | Normal value | Rationale | Confirmed by |
| :---- | :---- | :---- | :---- |
| First minute | Unchanged. | LVL 2–4 needs ≈2–6 EXP (≈11–33 collected kills); bots killed 37–41 in minute 1, so the current first minute already supports the target when EXP is collected. | Playtest: LVL 2–4 at 1:00 with ordinary collection. |
| Spawn schedule clock | Every time-based spawn term (Needle pulse size and interval, density ramp, hatch ramp, live-Needle cap, response births) reads a schedule clock *s(t)* instead of run time *t*. *s(t)* is piecewise linear through (0:00, 0:00), (1:00, 1:00), (5:00, 3:00), (10:00, 10:00), and *s = t* after 10:00. Kill-count Needle awakening and EXP value per kill keep run time. | Halves the ramp between 1:00 and 5:00 (3:00 plays like today's 2:00) without changing the first minute or anything after 10:00, so the LVL 60 / 15:00 target (O-33) keeps today's late swarm. One curve, no per-family hacks. | Births/s per 30 s window equals today's births/s at *s(t)* (±25%); unhealed loop bots (seeds 11/29/47) median death ≥ 180 s (today 107 s); playtest: no death before 3:00 on a first attempt. |
| Torrent arrival | First Torrent birth not before 1:30. Until 3:00, Torrents arrive only as one group of 3–6 from one Needle, at most one group per 20 s arena-wide, and swarm events create no Torrents. From 3:00, the normal roster rules apply. | The early deaths came from Torrent count, not timing: the first volley ranged 3–118 Torrents. Caps arrivals without a ring cap or a scripted barrage ramp (the Administrator, Nov 4). | First volley 3–6 Torrents on every seed; ≤ 27 Torrents born by 3:00. |
| Artillery range | 880 (1.6 × today's Torrent hold distance of 550). Only emerged Torrents within 880 of the player join a volley; barrage size follows that count (§11). | Gives the range a defined meaning: today any live Torrent joins regardless of distance. | Volley size equals the in-range count in a seeded T14 scenario. |
| Distance band | 704–880 from the player (0.8–1.0 × artillery range). Inside 704 a Torrent retreats; beyond 880 it approaches at its family speed. | Keeps Torrents at the edge of their range, so the player can reach them on purpose. | Median Torrent distance inside the band; ≥ 80% of Torrent-seconds in band. |
| Retreat speed | 0.9 × the player's current movement-speed stat (base 215 → 193.5). | The player catches a Torrent while running (base 311.75, 1.45× the stat) but not while firing (176.3): closing in is a choice. Scales with movement upgrades. | Chase test: running player closes on a retreating Torrent, firing player does not. |
| Spacing | Prefer ≥ 220 (0.25 × artillery range) from other Torrents; soft steering, never blocks movement. | Spreads Torrents across escape routes (§11). | Median nearest-Torrent distance ≥ 220 in the T14 scenario. |
| Within the swarm | A position is inside the swarm when ≥ 3 non-Torrent enemies are within 300 of it. Torrents take band positions that satisfy this; with none, they move toward the nearest enemy group instead of holding the band. | Makes the §11 rule testable; isolated Torrents stay out of reach of a simple chase. | ≥ 80% of Torrent-seconds inside the swarm. |
| Barrage interval | 10 − 2 × intelligence seconds (intelligence clamped 0–1): 10 s at 0, 8 s at 1. Replaces today's 4.6 / (1 + intelligence) (4.6 → 2.3 s); intelligence is not applied a second time. Warning-to-impact time is separate and unchanged (O-34). Higher difficulties lower the floor later. | −54% to −71% barrage attempts per minute (13–26 → 6–7.5). | Logged volley intervals at intelligence 0 and 1. |
| NVN per ordinary kill | 0.5 (the Administrator, Nov 4, D1), with today's ±25% roll and intelligence reward. Costs unchanged: SLC 30, CLR 50, NAM 75, DAB 90, OVR 100. | — | — |
| NVN drop probability | Ordinary kills drop NVN with probability 0.25 (today 1.0; EXP stays 1.0, satisfying "lower rate than EXP", §4). Elites, Primes, bosses, Hierarch links and external reserves always drop, at ×0.5 of today's values. | One SLC-equivalent per ≈ 30 s: 180 NVN needs ≈ 1,440 collected ordinary kills, inside the 1,000–2,500 kills expected by 3:00 on this curve. | Competent play earns ≈ 180 NVN (6 SLC-equivalents) in the first 3:00 from pickups, starting fuel excluded; 120–270 (4–9 casts) passes. |
| NVN pickup life | 10 s after drop, then the pickup disappears; shimmer rises from ~1 Hz to ~6 Hz over the last 60% of life. Multikill pickups merge once at drop time and share one timer; no later merging (the Administrator, Nov 4, D2). | Rewards collecting during fights instead of sweeping afterward. | Expired share of dropped NVN logged; the Administrator judges readability. |
| Starting NVN | Today's 100 stays until the approved zero start (§4, O-42) is built. The 3-minute budget above counts earned NVN only. | Avoids changing two economy values at once. | — |
| Pickup flight | Built (T09): an attracted EXP or NVN pickup flies at max(620, 1.5 × player speed stat) and accelerates at 2,200 per s², on the player's clock. | Already measured: collected in 0.23–0.33 s while the player flees. | — |

## 3. Controls and Chrono [BUILT: Move, BMR, SLC, SWP, CLR binding, Chrono; per-row tags below; NAM controls, CLR mobile charge and aim movement lock pending]
This table owns every input. Unless individually revised, entries describe existing inputs; the approved mouse flow below retains release-to-fire for SLC and revises the other aimed controls; remaining controller/CLR details are O-43. Weapon sheets (§6) do not repeat inputs. BMR is the Block Materiel Rifle (internal id `BLK` until a save migration renames it).

| Action | Input | Notes |
| :---- | :---- | :---- |
| Move | WASD or arrows | Running without firing is faster. |
| BMR | Hold LMB | Fires while held and slows movement. Double-click and hold the second click to charge CLR instead. |
| Skip space scene | Hold Space (about 2 s) | **[APPROVED]** The ground scene cannot be skipped (§2). Release Space before any DSH/SLC activation after landing. |
| DSH / SLC | DSH: tap Space; SLC: hold Space, release | **[APPROVED]** DSH triggers instantly and cannot be cancelled; movement direction/facing fallback and no Chrono. SLC specifically uses Space to aim and Space release to fire, never left-click; right-click cancels it. Unlock/replacement rules are in §6/§9. |
| SWP | Click RMB to trigger; drag adjusts radius; LMB confirms; RMB cancels | **[APPROVED latest — Q109–110; BUILT (weapon-swp.js; `swpHoldRelease` option)]** Default is click, not hold, and starts only when no other weapon is being triggered. Any subsequent RMB cancels rather than starting another cast. Optional Controls toggle: hold RMB, drag, release to cast. Rejected wholly outside targeting stays open without payment. §6 owns range clamping; immediate LMB casts the minimum-radius strike area at the selected center (Q109 clarified). |
| NAM | Q to enter aim; LMB confirms, RMB cancels | **[APPROVED revision; not implemented]** Releasing Q does neither. Preview placement and current upgrade-adjusted pull/siphon radius (fixed within cast), then throw. |
| DRN | R toggles active | **[BUILT — T31]** Toggle the NVN-draining barrier; no aim preview. Passive sniper behavior is owned by §6. |
| CLR | Double-click LMB to begin charging | **[APPROVED]** Retain the double-click binding unless playtesting calls for another key. BMR is interrupted while charging; full charge remains cancellable. Exact subsequent confirmation/charge-hold sequence remains O-43. |
| OVR | O | §7. |
| Upgrade bank | C (rebindable) | Open and drain all banked selections. |
| Damage ledger | Tab | Sorted per-weapon damage and average DPS. |
| Pause / settings | Escape | Change settings without ending the run. |
| Developer pause | Backquote | Freeze the exact field without the pause screen. |
| Diagnostics | F3 | Live performance stats. |

**[APPROVED — the Administrator, Nov 3]** CLR double-click: hold second click to charge, release fires weaker/full cast as charged; RMB cancels even full charge. Pause preserves aim/charge but fresh confirmation is required after resume; menu releases cannot commit. Keep SLC's Space press/release exception.

### Chrono
**[APPROVED — the Administrator, Nov 2; not implemented]** CLR permits movement throughout charging. Requesting another ability cancels the current aim/charge and enters the newly selected ability; do not silently fire the cancelled cast. The existing RMB cancellation gesture still cancels without starting SWP in the same click.

**[BUILT]** SLC, SWP, NAM and CLR slow the simulation to **0.5%** while aiming/charging (`GAME.shared.chrono.scale` = 0.005; the Administrator, Nov 2, trying 0.5% after 1%). OVR has a separate curve; DRN does not trigger Chrono. BMR slows player movement, not the world.

**[APPROVED revision; not implemented]** Aiming is a decision under slow but visibly continuing simulation, never a full pause. The player cannot move while aiming except during CLR charging, which permits movement throughout [APPROVED — the Administrator, Nov 2]. Allow only one aimed/charged ability at a time and suspend BMR during it. Requesting another ability cancels the current aim/charge and enters the newly selected ability [APPROVED — the Administrator, Nov 2]; never silently fire the cancelled cast. Previews show actual targeting geometry. SWP intentionally previews only the selected footprint, not its random impact locations (§6).

**[APPROVED mouse-control revision; not implemented]** Use the per-ability bindings above. SLC is explicitly the hold-Space/release-Space exception to left-click confirmation; RMB can cancel while aiming it. DSH is immediate and cannot be cancelled. RMB cancels any active aim without NVN/charge/cooldown expenditure and cannot start SWP in that same click. CLR remains on double-click LMB and permits cancellation at full charge. Escape remains for pause/settings; controller mapping and CLR's exact confirmation sequence remain O-43.

**[APPROVED BMR held-input rule; not implemented as this revised aim flow]** BMR fires only while LMB is held. After aiming ends/cancels, it can resume if LMB remains held; otherwise a new press is required. Do not add an unconditional release/repress requirement. During active aiming, BMR stays suspended.

**[APPROVED, the Administrator Nov 2] [BUILT]** Baseline aiming speed is **0.5%** (the Administrator's playtest choice; 1% was the prior step). The old 0.1% was a true 0.1%, but at that speed a 100 unit/s enemy moves about 1 pixel per 10 s, so it looked fully stopped. It must remain visibly moving. Reduced slowdown is an approved difficulty option, with exact settings/values remaining O-43. Aggression does not modify aiming slowdown.

## 4. Resources
### Nevenite (NVN) [BUILT]
**[APPROVED — the Administrator, Nov 7]** D31: runs start with 0 NVN, built now (not with T32). D29: NVN income is retuned around NAM: one enhanced NAM (75 NVN) should take about 150–200 ordinary kills of collected NVN (a good NAM kills 50+). Drop-rate measurements: master-plan Log, Nov 8. **[APPROVED — the Administrator, Nov 8]** Every ordinary kill drops its 0.5 internal NVN (`dropProbability` 1, was 0.25): about 150 kills per NAM before 2:00 in the bot test; start NVN 0 (built v59).
NVN is the in-run fuel for manual power casts. Destroyed enemies drop NVN pickups alongside EXP, at a lower rate than EXP. Each enemy's NVN value is rolled once and conserved when pickups merge; NVN yield is independent of EXP.

> * **[APPROVED activation-cost revision; not implemented]** Activated weapon/ability skills other than BMR pay a flat activation cost, including SWP and DRN. DRN retains its toggled duration and previously approved ongoing drain in addition to the activation fee, preventing costless rapid on/off projectile-defense abuse. Passive attacks do not cost NVN. Previously approved free human DSH is distinct from the NVN-enabled skill forms; this statement does not silently revoke that rule.
> * **Amounts remain provisional [OPEN O-04]:** SLC 30, CLR 50, NAM 75 and OVR's 100-ready threshold are historical baselines, not acceptance of the revised economy. SWP/DRN activation amounts, DRN running drain and OVR activation/drain relationship require definition. Starting capacity/cost-reduction card values remain editor-owned.
> * **When it is spent:** once, when a manual activation commits. Cancelled aiming costs nothing. Without enough NVN the cast does not happen and no cooldown or charge is used. A committed SLC shortened at the Interdict boundary still pays (§6).
> * **One activation payment covers everything that cast generates**, including follow-ups, echoes, shadows and repeat collapses. Explicit sustained drain, such as DRN's ongoing active operation, is separate; do not add per-projectile interception payments.
> * **Refunds:** a cooldown refund does not implicitly refund NVN. An explicitly editor-authored effect may refund both as a defined exception. The reported existing SLC explosion-hit refund needs implementation/editor verification in the migration backlog; do not treat its NVN component as verified here. Upgrades increasing potency or geometry never raise cost by themselves.
> * **Collection:** collection radius, pickup speed, Magnet and arena-wide collection apply to both EXP and NVN. EXP-gain bonuses apply to EXP only. A full NVN pool leaves pickups on the field rather than destroying them.

**[APPROVED] Drop-rate revision:** reduce the overall NVN drop rate. The first-run discovery drop is specified in §2. Ordinary value (0.5, the Administrator Nov 4), drop probability, decay and the 3-minute budget for Normal: §2 "Normal difficulty" [PROVISIONAL]. First-wave exceptions remain O-42.

**[APPROVED economy direction; not implemented]** Start with zero NVN without permanent starting-reserve upgrades. Permanent upgrades are expected to raise starting reserves, potentially to 100% capacity; that full-start endpoint remains provisional, with no node values approved. The first-discovery sequence in §2 remains authoritative for a new player. The economy should support regular, constant but judicious skill use rather than unrestricted casting or rare-only emergency use.

### Nevenite recovery [APPROVED]
Two kinds, each available both as a draft card (§8) and as a permanent node (§9):
> * **Passive recovery:** a small/modest gain over time is unlocked through permanent nodes; there is no innate passive recovery before those nodes. Recovery cards remain approved as upgrades, with values and unlock interactions unresolved.
> * **Active recovery:** more NVN from pickups, through a higher drop rate, more NVN per drop, or both.

Values: Card Editor. **[OPEN O-05]**

### Experience (EXP) [BUILT]
Every kill issues positive EXP through crystals that may merge while conserving value. Magnetized crystals always reach a moving player. Enemy EXP value rises with simulated time. There is no catch-up mechanic: fewer kills means less EXP.

### Echoes [BUILT; T26 income PROVISIONAL — Claude, Nov 5]
**[APPROVED — the Administrator, Nov 7]** D27: first capstone in 8–12 normal runs; every node of every tree in 50+ runs; intermediate nodes several per run.
Recovered at the end of a run, including a retired run, and spent on permanent nodes (§9).
> * **Income (T26):** 1 Echo per 36 s survived, plus 1 per 20,000 kills (at most 8 per run), plus 8 for a victory (`GAME.progression`). New saves start with 3.
> * **Why time-led:** kills scale with the swarm, not with play quality; immortal auto-play (seeds 11/29/47, SLC, loot movement) kills 5,600–42,000 by 3:00, 35,000–190,000 by 8:00 and 70,000–543,000 by 15:00 (a 6–8× spread between seeds with the same rules), so the old formula paid 226–1,692, 1,390–7,599 and 2,819–21,756 Echoes: up to ten full trees in one run. Time survived is the stable signal; kills add a small, capped bonus.
> * **Per run:** ended at 3:00 5–7 Echoes, at 8:00 14–21 (mean 18), a 15:00 victory 36–41 (`tools/echo_income.py`).
> * **Targets:** a weapon's first capstone (T24 tree: 216 Echoes) after about 12 normal runs (a normal run ends around 8:00); the full tree (≈ 2,020) after about 114 normal runs or 52 victories. Measurement: `docs/audit/t26/`. T13's slower early spawn clock lowers kills before 5:00; the kill term is capped, so income moves by at most a few Echoes per run. Confirm after playtest (D27).

## 5. Weapon rules
Rules shared by all six weapons. Each weapon's specifics are on its sheet (§6).

### NVN activation [APPROVED; BUILT for BMR, SLC, SWP, NAM, CLR (T25c, D24) and DRN (T31)]
**[APPROVED — the Administrator, Nov 7]** Clarification: every weapon, SLC included, is its base form until its root is bought for a small Echo cost; the root then replaces the base form with the NVN form for good. There is no fallback: with too little NVN the NVN form cannot fire (no free base throw). D29 is solved by NVN income, not by a fallback.
All six weapons continue to exist before their NVN upgrade. Each weapon gains its NVN effects through the first node of its permanent tree (§9); without it, each base weapon still counters its intended enemy, but less effectively. NVN activation generally adds damage and a significant edge against that counter. Drafted paths improve the currently available base form and support enhanced mechanics after activation; first-run drafts must not invest solely in unavailable effects. Base forms, activated effects and exact counter interactions remain O-41; no new per-rank numbers are implied.
> * **D24 (the Administrator, Nov 4) [BUILT T25c]:** once a weapon's root is bought, its enhanced form **replaces** the base form: every cast pays its NVN cost, and without enough NVN the cast does not happen. Without the root the base form is free. Values in `GAME.permanentNodes.roots` and `GAME.nevenite.costs`.
> * **BMR:** +10% damage and 10% armor penetration (the target's armor value ×0.9) over the base rifle; BMR never pays NVN.
> * **SLC:** the root turns DSH into SLC (30 NVN). Final rule: the very first run is DSH-only and SLC is bought on the post-run upgrade screen. Until the opening cinematic ships (T32), every save has SLC's root granted (not stored, never refunded).
> * **SWP:** enhanced 25 NVN, ×2 missile damage, blast 18 (base 12). **NAM:** base bomb free (throw, delay, explosion; no pull or siphon); enhanced 75 NVN with pull, siphon and the fuel-scaled explosion. **CLR:** base free; enhanced 50 NVN and destroys external NVN in the sector, nearest first: 100% on the first enemy, 25 points less on each next (75/50/25/0%); regeneration then waits the normal delay. Cards later lower the step to 5%, or 0% with Mythic/Omniversal (T22). **DRN (T31):** conventional perimeter free (5 s up, 10 s recharge); enhanced 20 NVN activation + 4 NVN/s, toggled, 280 DPS + 25% slow, destroys ordinary rounds, 1 s shutdown cooldown.

### Upgrade paths [BUILT structure; APPROVED naming revision not implemented]
The path names are **PWR / GEN / AUX** everywhere in current player-facing design, replacing Force / Generation / Recurrence respectively. Runtime labels, editor cards and generated copy require coordinated migration; internal IDs/save compatibility must be preserved or migrated explicitly.

Each weapon has three independent upgrade paths, each ranked 1 to 10. Before its cap, a draft card upgrades one path of one weapon.

**[APPROVED post-cap repeatables; not implemented]** Once a path reaches rank 10, its cards recur as ordinary Common–Legendary-quality repeatables, each improving **one stat only**. This repeatable phase does not raise the path's rank cap or create new numbered milestones. It does not inherit a permanently elevated ordinary-path floor: the full ordinary spectrum is available again. Exact eligible stats, values, selection/offer weights and interactions with minimum-tier fields remain O-07/O-47 and Card Editor work.

| Path | General category; weapon-specific assignments allowed [APPROVED — the Administrator, Nov 2] |
| :---- | :---- |
| PWR | Damage and weapon-appropriate damaging geometry |
| GEN | Generative functionality: output/projectile count, activation frequency and weapon-appropriate travel/deployment gains |
| AUX | Auxiliary enhancements; cooldown and NVN-consumption gains may be assigned here by weapon |

**[APPROVED — the Administrator, Nov 2] Path migration assignments:** SLC PWR improves damage and explosion radius; GEN carries travel range; AUX carries cooldown and NVN consumption. This supersedes the earlier Nov 2 placement of SLC travel range on PWR. SWP PWR improves damage and explosion radius per missile, not the overall telegraph footprint. NAM and CLR PWR are damage-only. **[APPROVED — the Administrator, Nov 2]** NAM pull-radius upgrades belong to GEN; other legacy non-damage geometry destinations remain [OPEN O-07]. Do not restore retired geometry caps or infer new rank values; engine safety budgets are unchanged.

**[APPROVED — the Administrator, Nov 2; migration not implemented]** These are general categories, not rigid branch restrictions. GEN generally owns ordinary cooldown/cycle reductions, but assignments may vary by weapon; SLC explicitly assigns cooldown and NVN consumption to AUX. Migrate duplicated AUX cycle rows toward special enhancements where the general assignment applies; replacement effects/values remain [OPEN O-07]. Specific card gains, milestones and assignments remain Card Editor-owned; no new numbers are implied.

> * Rarity scales every gain. Rank 10 is a capstone.
> * **Milestones:** path ranks 3, 6 and 9 grant an extra effect on top of that rank's normal gain. Each sheet lists its milestones.
> * Per-rank and milestone numbers: Card Editor. **[OPEN O-07]**

### Legendaries [BUILT path gate; APPROVED orphan/time-gate revision not implemented]
> * Rank 10 in the assigned path makes its Legendary eligible as a separately drafted card; it is not granted automatically. Each path has one Legendary. Missing assignments remain **[OPEN O-08]** and will be resolved by the Administrator with Claude in the Card Editor.
> * No time-based eligibility gate substitutes for a missing path assignment. Unassigned/orphaned Legendaries do not appear in offers until assigned to a path. Remove existing time gates rather than treating them as approved.

### Mythics [APPROVED redesign; not implemented]
Each weapon has **two alternative Mythics**, each requiring its own **specific pair of that weapon's Legendaries**. Only one of the two can be acquired per weapon per run; choosing it excludes the other. Each Mythic should fundamentally “break” the weapon in power, making a transformative alternative rather than something intended to stack with its sibling.

Named Legendaries, Mythics and Omniversal cards have fixed, authored ranks and power rather than ordinary random-quality multipliers; this does not imply every such card has only one authored rank.

A Mythic enhances/transforms the weapon while retaining prerequisite Legendaries and their investment; it does not consume them or discard their paid upgrades. Maxing prerequisite Legendaries is a likely balance expectation, **not a universal hard prerequisite**. Exact rank requirements may vary by card and must be explicitly authored in the Card Editor; do not enforce a blanket max-rank requirement from this discussion.

Meeting prerequisites makes the Mythic eligible; it **must still be drafted**, never granted automatically. No time gate applies. This supersedes the all-three-Legendaries gate and old BMR-specific exception. Exact pair assignments and transformation effects remain **[OPEN O-46]**, to be authored with Claude in the editor; they are not duplicated on weapon sheets.

Deprecated Automation never counts toward a Mythic; inherent passive modes are weapon behavior, not separate Automation cards.

### Omniversal prerequisites [APPROVED; not implemented]
Omniversal is a **distinct card tier/type above Mythic**, not a random rarity roll available to ordinary upgrades. Each card names **specific Mythics from at least two distinct weapons**. Only the chosen Mythic from each participating weapon is available under the mutually exclusive rule above; both siblings are not a general prerequisite. Qualifying makes an Omniversal eligible to be **drafted**, never automatically granted. Exact recipes, rank requirements, offer weight and effects remain **[OPEN O-29 / O-46]**. Presentation is owned by §8. No new per-card values or recipes are chosen here.

### Automation [APPROVED deprecation; runtime removal pending]
Separate SWP and DRN Automation cards/behaviors are deprecated: the redesigned weapons' inherent passive modes fill their automatic role. Retain the generic historical behavior below as reference only, not as an active design requirement or card definition. Remove separate offers and old Automation behavior in the implementation/Card Editor migration; do not remove the inherent passive modes. NAM remains manual only.

**Historical Automation reference — deprecated:** SWP automatically struck random enemy positions/formations with reduced geometry and damage, using applicable extra-path/recast effects. DRN provided a smaller persistent micro-drone ring with reduced damage and without manual activation's brief projectile nullification. Both were separately drafted upgrades with automatic readiness separate from manual readiness. Retain these concepts in case a future form returns; do not offer their separate cards or preserve their retired implementation as a requirement. Historical card ranks/values remain in editor/Git history. Any return requires a new design decision.

### Generated-effect contracts
> * Generated follow-ups/repeats retain the shared once-per-cast NVN payment rule (§4).
> * A projectile's descendants must not re-hit targets already hit by their ancestors unless an explicitly approved card rule says otherwise.
> * A delayed replay of player shots reproduces the recorded shots/directions, rather than sampling the current cursor.
> * Additional paths/branches must appear in targeting geometry; SWP random impact locations are the deliberate footprint-only exception (§6).
> * Shield-breaking effects require an actual shield break. Bypassing a shield does not silently count as breaking it; CLR's unresolved specialization interactions remain in the migration/design backlog.

### Base values [OPEN O-12]
Each sheet lists the weapon's starting values. They are pre-balance: one balance pass happens after every weapon and all three paths are implemented. Until then, change them only to match this document or the Card Editor.

### Range and count limits
Each sheet lists its hard limits. Projectile/output-count gains have no independent path-specific count cap: approved gains apply in full, subject to balance (power and synergies) and engine budgets (§15). GEN follows the shared output/count and/or activation-frequency role above.

## 6. Weapons
**Documentation boundary:** weapon sheets define base behavior, NVN enhancement, controls by reference to §3 and system interactions. Individual card definitions, named transformations, path assignments, per-rank values and milestone tables belong only to the Card Editor. Historical versions/audits remain evidence, not current card definitions.

### BMR, Block Materiel Rifle [BUILT firing; APPROVED NVN/fan refinements not implemented]
**[APPROVED — the Administrator, Nov 7]** D35: tight fan width 0.3 rad (the fan-widening milestone then matters more).
**Role:** sustained aimed fire. **NVN:** never required for firing, even after permanent NVN enhancement.

The unenhanced weapon remains a conventional fast-firing projectile rifle, useful against basic probes and its usual counters but less efficient against elite defenses. Permanent NVN enhancement adds damage and small enemy-armor penetration. **[APPROVED Q103]** Penetration ignores a PERCENT of the target's armor, not percentage points of reduction; no card value selected. For illustration only, 20% armor penetration against 50% armor leaves 40% armor reduction, not 30%. It never consumes in-run NVN. Armor's implementation/status distinction is recorded in §11 and the review backlog.

Upgrades can increase range, pierce, spread, projectile count and attack speed. Use a **tight fan**: extra projectiles share and then overlap the available fan space rather than automatically widening it. A milestone explicitly increases the fan arc/width. Exact values and milestone assignments belong to the Card Editor, not new per-weapon path definitions.

Compact rounds leave the visible barrel in the facing direction, and the player keeps a controlled firing pose. Firing slows movement; free running is faster to support run-and-gun play.

| Base | |
| :---- | :---- |
| Damage | 32 per round |
| Geometry | 1 round, 1 pierce |
| Cycle | 0.085 s |

### SLC, Slice [BUILT]
**[APPROVED — the Administrator, Nov 8; not implemented]** The slice deals damage along its path (plus the arrival blast). Aim silhouettes between origin and destination are visual only: their count comes from a dynamic formula while aiming and conveys pending movement, not damage. Path-damage values and the silhouette formula are OPEN (proposal book).
**[APPROVED — the Administrator, Nov 7]** D32a arrival pushes movable enemies to the blast edge (85 + body radius) over 0.25 s; D32b destination clearance = player radius only; D32c no transition protection (0 s).
**Role:** damaging teleport with arrival explosion. **NVN:** yes (§4).

**[APPROVED starting mobility revision; not implemented]** On the very first run, SLC is unavailable. The player instead has DSH: a much shorter, human-like dodge that boosts a modest distance. DSH is a shorter dash with no damage or explosion, costs no NVN and provides brief invulnerability when triggered. It can pass through ordinary enemy bodies but not solid terrain or the arena boundary, and Interdict does not block it. Ending inside enemies leaves the player vulnerable to damage as the dash ends. Its HUD bar reads `DSH` rather than `SLC`. The first permanent node in this weapon’s tree unlocks the NVN-enabled SLC, which replaces DSH. **[APPROVED — the Administrator, T27 bulk answers (O-41–44); copied Nov 7 (T28)]** DSH distance 90, cooldown 1.5 s, dash motion/invulnerability 0.15 s. Migration remains O-41. This supersedes unconditional starting SLC.

**[APPROVED arrival-safety revision; not implemented]** SLC explodes and displaces movable enemies on arrival so the dash itself never causes player damage. Invalid destinations occupied by immovable terrain or immune enemies are blocked by the destination-validation rule below rather than assuming those objects can be displaced. Afterward the player can move and be damaged normally. Exact clearance, displacement, transition protection and routing edge cases remain O-41; the prior suggestion of solving immovable overlaps solely through an immunity window is not an approved replacement for valid destinations.

**SLC behavior once unlocked:** while aiming, phantom figures preview the narrow damaging route and arrival explosion. Space release translates instantly and explodes at the destination. **One charge at base. Charges recover sequentially**, matching the series presentation on the HUD; this supersedes the old independent-recovery wording. An additional charge is earned in-run through editor-authored upgrades; a further charge through a permanent node is a potential extension, not a new approved node value. A possible transformation could alter recovery, but no such exception is invented here. Individual upgrade details belong in the editor.

**[APPROVED routing/preview revision; not implemented]** SLC can translate across rocks and needle structures if its destination is valid. Neither SLC nor DSH may cross the arena boundary. SLC's destination telegraph has a distinctive shimmer and visible blocking treatment when terrain or an immovable/immune enemy occupies the intended destination. Only valid destinations may be committed. DSH remains collision-limited rather than translating through terrain.

**No DSH fallback:** after SLC is unlocked, DSH no longer exists; unavailable SLC fuel/readiness does not revert the input to DSH.

**System limits:** maximum SLC reach 1000 and arrival radius 250 remain the current documented limits pending balance review; upgraded values are editor-owned.

**Interdict:** a committed SLC toward/through an interdiction area travels up to its first intersection with the Interdict radius and stops there. It still spends the charge/cooldown and NVN. The preview must show this shortened route/stop, with distinct blocking feedback rather than imply passage through the field. Generated follow-up translations obey the same obstruction. **[APPROVED — the Administrator, Nov 3]** Inside Interdict, refuse SLC without payment. **[APPROVED — the Administrator, T27 bulk answers (O-41–44); copied Nov 7 (T28)]** The alert is exactly DISABLED: SLC (supersedes BLOCKED: SLC for this condition only); refuse only when the player is physically inside Interdict before SLC triggers, not for other obstructed endpoints. If the shortened endpoint is blocked, retreat along the route to the closest valid location to intended destination and preview it; charge normally. Clearance is the player's collision footprint. No valid location at all remains O-41.

| Base | |
| :---- | :---- |
| Damage | 470 route, 280 blast |
| Geometry | 300 reach, 5 half-width, 85 blast radius |
| Cycle | 5 s |

### SWP, backpack micro-missile artillery [BUILT active salvo (T27, T16) and NVN activation (T25c); passive interception APPROVED, not implemented]
**[APPROVED — the Administrator, Nov 7]** O-45 / D36: counter-missiles come with SWP itself once owned (no card). Base pool at least 3 counters, shared recovery 6 s (needs testing). Amber 0.2 s, bright green 0.2 s, then faint green to impact.
**[APPROVED — the Administrator, Nov 8; BUILT T54]** Counter-missiles cancel one connected patch of strike sites, not scattered single sites: the patch is as many adjacent cells as the pool holds (base 3, so 3–5 cells with upgrades such as Interceptor Rack +2), and at least 3 of them touch each other, so the player gets a safe net rather than one empty hexagon. The patch starts next to the player's cell; at least 3 sites of every barrage still land. This supersedes the "partially random … scattered safe locations" targeting below. Previewed in the Node Previewer (Nov 8). Built in T54: weapon-swp.js `swpInterceptField` (values `GAME.abilities.sweep.counters`: pool 3, recovery 6 s, travel 0.2 s, amber 0.2 s, green 0.2 s, minLand 3); Interceptor Rack hooks in as gain `swpInterceptorRack` once the node exists.
The orbital sweep is superseded by a backpack module generating micro-missiles empowered with NVN payloads. SWP has **no passive attack against enemies**. Its card-unlocked passive role is counter-missile interception of hostile artillery barrages, absent on initial unlock. The base active fires conventional explosive missiles without an NVN cost; the first permanent NVN node adds paid NVN payloads with increased damage and counter effectiveness (§5). Interception-upgrade details remain O-45.

**Base values [APPROVED — the Administrator, T27 (O-41/O-45); BUILT, `GAME.abilities.sweep`]:** 16 missiles per salvo, 60 base damage per missile, blast radius 12 conventional / 18 NVN-enhanced; cast-centre range 600; footprint radius 45–180; cooldown 9 s; missiles return from offscreen to impact in 1 s of world simulation time. NVN-enhanced activation costs 25 NVN and doubles missile damage. Spreading the fixed payload over a larger footprint thins its damage density; concentrating it allows full overlapping damage; resizing changes neither count nor cost. Upgrades may enlarge blasts further (editor-owned values). Per-rank values belong to the Card Editor.

**Shared path roles:** see §5; the earlier weapon-specific PWR/GEN/AUX proposal is superseded. Missile count and other specific enhancements are editor-owned. Cast-centre range and minimum/maximum footprint sizes are expected to remain fixed rather than scale through ordinary ranks; a possible Legendary may modify them, but no such card is approved yet.

**Card-unlocked passive interception:** a separate, limited pool of free counter-missiles responds after a hostile artillery barrage has begun and its red impact telegraphs have appeared. After a very brief delay, some randomly selected sites are cancelled by interception: those red hexes flash yellow/amber, then turn green to show safety. This transient amber treatment is interception feedback, not another hostile warning. SWP waits for the attack rather than pre-emptively targeting enemies or cancelling an unannounced barrage. Intercepted sites remain cancelled for that barrage; surviving markers retain their original positions/timing and no replacement site is generated. Player interceptor missiles visibly launch upward; interception occurs offscreen with no explosion or other interception animation. No per-interception NVN payment. **Rapid decision feedback:** interception must resolve extremely quickly so the player can choose a safe route during the barrage. The Administrator proposed approximately 0.2 s for amber and 0.2 s for green; these are provisional visual-stage timings, not an approved extra reaction delay or a settled total response duration. Do not let the feedback consume the useful escape window. Exact stage durations, total delay, cancellation amount and upgrade values remain O-45; Nov 2 safe-marker persistence is specified below. Enemy targeting belongs to DRN, not SWP; DRN's current immunity-awareness rule is specified on its sheet.

**[APPROVED later interception refinement; not implemented]** Passive SWP instantly launches an upgrade-dependent number of counter-missiles when a hostile barrage fires. Incoming artillery always exceeds available counter-missiles. Targets are partially random, producing scattered safe locations and disrupting prediction rather than guaranteeing a safe predicted path. **[SUPERSEDED — the Administrator, Nov 8: one connected patch, see D36 above.]** Interception remains offscreen. **[APPROVED provisional interception timing — the Administrator, Nov 2]** Cancel a targeted ground strike when its interceptor arrives at the offscreen interception point; bound travel to approximately 0.2 seconds, then flash amber and turn green. Launch remains immediate. **[APPROVED — the Administrator, Nov 2]** Cancelled cells briefly flash bright green, then remain faint green until their originally scheduled impact time. **[APPROVED — the Administrator, Nov 2]** Passive interception is automatic; interceptor flight follows simulation time, so player aiming also delays missiles. The approximately 0.2-second bound is simulation-time travel, not real-time responsiveness during aim. Profile pooled interceptor update/target-cancellation processing before implementation acceptance and explicitly report any FPS burden [OPEN O-45]. Exact amber/bright-green durations remain O-45/O-50; the travel bound is not an extra delay before launch. Player SWP counter-missiles are distinct from the enemy Stalker; the Nov 2 follow-up resolves their travel clock as simulation time.

**Active targeting [APPROVED latest — the Administrator, Q109–110; BUILT]:** default is click RMB, not hold, to trigger SWP only when no other weapon is being triggered. Centre stays fixed while resizing; drag increases the radius and LMB confirms. Subsequent RMB at any time cancels, not a second activation. **[APPROVED Q109 clarification]** Immediate LMB after triggering SWP casts the smallest strike-area footprint, at its minimum radius, around the already-selected center. It does not move the center to a minimum distance from the player. Dragging increases footprint radius before LMB confirmation. Optional Controls toggle: hold RMB, drag and release RMB to cast; the initial release commits only in that alternate mode. For a cursor target beyond maximum cast range but inside the arena, cast at the nearest legal in-range point to the cursor and show the true clamped preview. This does not authorize outside-arena redistribution: existing partial-footprint waste and wholly outside rejection remain. On wholly outside rejection show BLOCKED: SWP, spend nothing and KEEP targeting open for adjustment (Q110). Faint minimum/maximum radius overlays remain; ordinary ranks do not silently change cast-range/footprint bounds (range 600, footprint radius 45–180; base values above). Ground-plane projection remains O-45; immediate-click minimum-radius behavior is settled.

**Payload and footprint:** missile count is constant while resizing a given cast; upgrades change missile count. Resizing also preserves that cast's NVN cost. The largest allowable footprint is always an octagon, even at extremely high upgraded missile counts. Dragging outward decreases the number of sides; the smallest footprint has higher complexity and upgrades can increase that complexity. The number of sides is the density/concentration cue: do not add density dots, shading or an impact-position preview. The footprint is the targeting preview; exact impacts are not. Faint minimum/maximum overlays remain. **[APPROVED — the Administrator, Nov 4; BUILT]** The preview shows the minimum and maximum radius outlines and a footprint whose circumference passes through the cursor, clamped between those bounds; the centre stays fixed. **Approved for the visual prototype:** use side stages `8 → 12 → 16 → 24 → 32 → 48…` when concentrating inward, reversed when expanding. Upgrades may add higher-complexity small-radius stages; the maximum-radius octagon remains fixed. Exact transition thresholds remain provisional (O-45).

**Execution:** the micro-missile swarm launches from the backpack, arcs upward like artillery and attacks the selected ground area, not particular enemies. The barrage remains committed to that area rather than following moving targets. Impact centres are randomly chosen throughout the displayed polygon, not around its perimeter, and never outside that selected skill boundary. Individual missile blast radii may extend beyond the footprint when impact centres land near its edge; the footprint bounds landing positions rather than clipping explosions. Exact landing sites are intentionally random and are not previewed. Each missile has a small damage radius (base values above). Overlapping damage applies at 100% effectiveness, making concentrated small-area casts capable of enormous damage. Per-rank values are not chosen here. Rework individual cards and permanent nodes through the Card Editor/migration workflow.

**Missile flight and aim preview [APPROVED — the Administrator, Nov 4 (T16, tuner v10); BUILT]:** missiles have a readable body (nose, cyan band, fins, dark outline), a short exhaust trail with a flickering flame, and a launch puff and flash at the backpack. The salvo flies one ballistic arc from the character to the footprint centre: it departs pitched along the arc, re-enters on the far side as a tight bundle angled along it, then fans out at once, each missile on its own parabola to its random site. The arc is fixed at launch and does not follow the character. While aiming, the telegraph loops (real time) six ghost missiles along the arc onto random spots in the footprint, each ending in a hollow mock blast; the spots re-roll each loop and are not the real impact sites, so the random-sites rule above still holds. **OVR [APPROVED — the Administrator, Nov 4; supersedes the Q71–72 dome contact]:** no SWP fires during OVR; missiles fired just before OVR escape the bubble; falling missiles are exempt from the bubble and land at their sites on time (their blast still cannot damage inside the bubble). NAM likewise escapes; DRN collapses just before the bubble expands.

**Arena-edge targeting [APPROVED; not implemented]:** missiles assigned outside the arena boundary are wasted. Do not redistribute them into valid ground, concentrate the retained payload or refund part of the activation cost. During SWP targeting, show two distinct overlay treatments: the portion outside the arena visibly marked `OUT-OF-BOUNDS`, and the incoming-strike footprint. Preserve random, unpreviewed exact impact sites and the selected footprint's geometry. This resolves baseline loss versus redistribution; the earlier smart-targeting-node suggestion is not an approved upgrade. Any future node that changes this behavior needs a separate decision. **[APPROVED — the Administrator, Nov 3]** Reject wholly outside selection without payment/cooldown; display BLOCKED: SWP (Q95 correction; wholly outside targeting only, no payment/cooldown). Centre fixed while resizing, cancel/restart to reposition. Counter pool recovers together on shared cooldown, reserves nothing for follow-ups and can be exhausted per barrage; incoming missiles still exceed counters. Exact times/amounts/art remain O-45.

**[APPROVED first-visual-pass direction; not visually accepted]** The footprint should feel complete rather than a plain telegraph. Explore a minimal missile-sprite icon or small formation inside the shape, and/or descending lines carrying a silhouetted missile toward the area. Keep the treatment creative but restrained, with no implied exact landing sites and no density dots/shading. Motif choice and motion need a reviewable first visual pass; this approval does not accept a finished design. Player-owned targeting remains distinct from red hostile danger.

**Implementation status (T28, Nov 7):** the conventional salvo (T27), missile flight and aim preview (T16) and NVN activation (T25c) are built with the base values above. Not built: passive counter-missile interception (card unlock, allowance and recovery values pending O-45). SWP upgrade offers whose orbital/Automation/transformation behavior no longer fits the missile weapon are held by drafting until the Card Editor has replacements (T22); acquisition and plain damage/recovery bonuses still apply.

### NAM, Nevenium Arc Bomb [BUILT base bomb + enhanced siphon (T25c); conformity gaps: siphon drains internal NVN, explosion scale capped 2.5, multiple cores without a Mythic; Mythic revisions not implemented]
**[APPROVED — the Administrator, Nov 7]** D33: with the explosion-scale cap removed, blast growth with fuel is linear without limit (400 fuel → ×5.8 radius).
**Role:** a thrown grenade with an NVN **enhancement**. **[APPROVED — the Administrator, Nov 2]** Basic and enhanced NAM share throw → delay → explosion behavior and the same detonation delay. Enhancement adds attraction/siphoning; it does not replace the base sequence. Manual cast only, automatic detonation, no early manual detonation. The first permanent NVN activation grants the magnetic enhancement and paid enhanced use (§4/§5). Exact fuse, cost and damage values remain OPEN/editor-owned.

The unmerged combat branch implements the siphon model replacing capture/mass, but not this complete base-form/Mythic restriction. Main still retains the older capture behavior. Base-system tuning remains provisional; Card Editor migration remains O-37.

After NVN enhancement, the player throws NAM into a pack. Its pull/siphon field slows enemies and pulls them toward its centre. **[APPROVED — the Administrator, Nov 2]** Large enemies resist the slow more strongly. Existing size/displacement resistance remains: smallest enemies may reach the centre immediately; top-tier elites/bosses are almost immune to displacement. **[APPROVED — the Administrator, Nov 3, Q84]** No additional size-based resistance to NVN extraction. Larger reserves can take longer to drain; existing size-based slow/displacement resistance remains separate. Reaching the centre never captures, consumes or automatically kills enemies. Pulling respects solid terrain/Needles. **[APPROVED]** Upgrades can increase pull radius; it remains fixed during a cast rather than growing from siphoned fuel. **[APPROVED — the Administrator, Nov 2]** Pull-radius upgrades belong to GEN; values and any cast-time radius modifiers remain OPEN/editor-owned.

**[APPROVED correction — the Administrator, Nov 2]** Internal NVN is dropped on death and scales with unit size/type; external NVN is siphoned/"attracted" by NAM and destroyed by CLR. This supersedes the earlier NAM internal-extraction/deduction-from-kill-drop model: internal death reward is not a NAM siphon source under this revised partition. **[APPROVED — the Administrator, Nov 2]** Aggression tiers grant greater external NVN at spawn, strengthening units in every way; elites are enhanced with external NVN by default and receive substantially more through aggression. Surviving external NVN drops on death alongside internal NVN, except external NVN already destroyed by CLR. **[APPROVED — the Administrator, Nov 2]** Shield generation is a byproduct of external NVN and does not consume/drain the reserve. NAM weakens shield units by siphoning that external NVN, providing a use beyond Hierarch disruption. CLR destroys external NVN in proportion to damage dealt; exact coefficient and which damage basis applies remain OPEN. Hierarch aura empowerment does not grant more external NVN; it is a temporary buff. **[APPROVED]** Depleting external NVN immediately weakens the enhancements it provides. Lowest-aggression ordinary units have no external NVN; elites retain default external enhancement. **[APPROVED — the Administrator, Nov 3]** Enhancements weaken smoothly; reduce max health and clamp current health (60/100 -> 50/50). Shield max/current decrease proportionally. CLR NVN destruction uses actual shield/hull damage; coefficients remain O-37/O-38/O-50. EXP remains unaffected. **[APPROVED]** More external NVN siphoned means more explosion damage and radius, using the same uncapped growth model for both; no maximum. **[APPROVED continued direction — the Administrator, Nov 2]** Keep growth uncapped and adjust through tuning as needed; exact function/coefficients stay OPEN without further maximum-selection questions (no invented linearity or rank values). Siphoned fuel drops at detonation, not continuously. Pull radius does not grow from fuel; upgrades may increase it. Explosion power does not depend on absorbed enemy count/mass. Finite external reserves must still be conserved; uncapped blast growth does not create infinite fuel or authorize unbounded rendering objects.

Ordinary enemies' depleted siphonable reserves do not regenerate. Aggression can give ordinary units greater external NVN at spawn; lowest-aggression ordinary units have no external NVN. **[APPROVED — the Administrator, Nov 2]** Ordinary elite external-NVN regeneration delay starts from its last siphoning contact, not NAM detonation. Top-tier elites and bosses retain immediate regeneration once siphoning ends. No affected enemy regenerates NVN while actively siphoned. **[APPROVED — the Administrator, Nov 3, Q78]** Regenerating elites/bosses may recreate siphoned external NVN up to their original spawn reserve, recording regeneration as generated fuel. External NVN destroyed by CLR cannot regenerate: CLR destruction permanently reduces the recoverable reserve ceiling for that unit. Retain existing regeneration eligibility/delays and active-siphon suppression; this does not grant ordinary enemies regeneration.

Against Hierarch, hitting the brain siphons its network; hitting a subordinate siphons that individual's link and is much less effective. Links visibly pull away from enslaved units into NAM, freeing them. Hierarch formation, funding and recovery are owned by §11. **[APPROVED correction — the Administrator, Nov 3]** Rapid per-second siphoning applies to any overlapping link, including segment overlap. Sever only on NVN exhaustion. Explosion is ordinary unit damage, with no specific NVN destruction or instant severance; endpoint-only/detonation-clearance rules superseded.

**[APPROVED recovery balance target; not implemented as accepted tuning]** Base NAM begins relatively ineffective at recouping its cost; permanent nodes improve recovery. A well-placed developed NAM should ideally recoup most of its cost. Perfect use against a rich Hierarch network may recover its full cost and a small surplus. This is a tuning target, not a guaranteed refund or a new extraction cap; depleted-target conservation still applies.

**[APPROVED core-count/Mythic rule; not implemented]** NAM has one core per cast until a Mythic explicitly grants additional cores; ordinary paths and non-Mythic upgrades cannot add cores. In the described two-core Mythic behavior, throw the first core, then the second slightly later. The second arcs randomly off the first into a nearby location, without travelling too far away; exact delay, separation bounds and trajectory remain O-37 and editor-owned effects/values. Normal casts are not intended to create overlapping cores. **[APPROVED — the Administrator, Nov 2]** Two overlapping Mythic cores double total extraction rate rather than splitting one core's rate; conserve finite external reserves without double credit. Each follows the same fuse after its own consecutive throw, so the second detonates slightly later, not simultaneously with the first. **[APPROVED — the Administrator, Nov 3, Q77]** When a shared reserve runs out, divide its remaining fuel proportionally to each core's extraction rate, with no duplicate credit. Throw offset and numeric extraction rates remain OPEN O-37. This is a shared count restriction and approved behavior direction, not a new named-card definition or recipe.

**Values and upgrades:** base damage, siphon rates, resistance curves, shared fuse duration and uncapped explosion-growth coefficients require balance work (O-37). **[APPROVED — the Administrator, Nov 2]** Claude may migrate confirmed capture/mass wording now to siphoned NVN and fuel-enhanced explosion damage/radius, distinguishing pull radius (upgradeable, fixed within a cast) from uncapped fuel-driven explosion radius and preserving one ordinary core with additional cores only through an explicit Mythic. Hold individual effects/rows requiring replacement designs or new values, including ordinary extra-core gains, repeated-collapse effects and projectile-conversion values; these are not approved by this wording migration. Capture/mass-based cards and permanent-node effects need migration against this model. Do not invent replacement card values or silently retain capture-based mechanics. Card values remain owned by the Card Editor. NAM is never automated.

### DRN, Drone Array [APPROVED; BUILT T31 (Nov 7); pending: sniper stop during OVR, drone collapse visual on OVR entry]
**[APPROVED — the Administrator, Nov 7]** D41/O-gaps: fix now: the sniper stops during OVR; drones collapse onto the player when OVR starts. Minimum drones on acquisition: 3. **[APPROVED — the Administrator, Nov 8; replaces D42e fixed polygon]** The perimeter turns like the Node Previewer's triangle (`GAME.abilities.drone.spin` 1.6 rad per simulation second) and its links draw as one additive dashed line, NVN colour while enhanced.
- **[APPROVED — the Administrator, Nov 7, D42 build defaults]** Sniper pace 2.52 s with no cards (old 14 s base × 0.18; not the new 10 s perimeter cooldown). Convergent Orbit closing pulse = one 0.1 s hit interval × 35%. Drone count = 3 + (DRN cards − 1). Persistent Array lengthens only the conventional 5 s deployment. Sniper keeps its on-screen rule; fixed polygon (no rotation); link half-width 5; the closing pulse also fires when OVR or empty NVN ends the perimeter.
- Passive target order: elite with highest current health (furthest breaks ties); then ranged; then nearest ordinary enemy. Can target immune enemies; no automatic immunity detection.
- Drones sit around a circle and form a closed polygon of straight links, dynamically configured by total drone count. Perfect player following/no lag retained. **[APPROVED — the Administrator, T27 bulk answers (O-41–44); copied Nov 7 (T28)]** Base: three drones with closed triangular links, radius 150; upgrades are editor-owned.
- Conventional pre-NVN perimeter: free timed deployment and cooldown, damage only. Enhanced perimeter: activation fee + ongoing NVN drain, toggled; cooldown begins at shutdown and is BRIEF, strictly <2 s. **[APPROVED — the Administrator, T27 bulk answers (O-41–44); copied Nov 7 (T28)]** Conventional: free 5 s deployment, 10 s recharge starting when it ends. Enhanced: 20 NVN activation + 4 NVN per simulation second (100 fuel = 20 s before other gains/reductions), 1 s shutdown cooldown. Deployment, drain and recovery follow world simulation time, including aim slowdown.
- Damage repeats while touching, with per-enemy interval preventing duplicate corner hits. Slow applies only during contact. **[APPROVED — the Administrator, T27 bulk answers (O-41–44); copied Nov 7 (T28)]** Base 140 DPS; enhanced 280 DPS plus 25% slow while touching; per-enemy hit interval 0.1 s (base numbers precede shared scaling/upgrades).
- Enhanced perimeter destroys ordinary rounds, not artillery/ground zones. Sustained beams cross by default; upgrades may stop beams, with effects/values editor-owned. Inside-origin non-crossing attacks remain unblocked.
- CLR: double-click, hold second click to charge, release fires; early release weaker; RMB cancels even fully charged. Mobile charge and ability-switch cancellation retained.
- Pause preserves aim/charge but requires fresh confirmation after resume. Releasing in menu cannot commit; retain SLC's Space press/release exception, never substitute LMB.
- DRN OVR rules retained: passive auto-resumes, active stops/drain stops and needs manual reactivation.

Passive sniper remains free. Enhanced active pays a flat activation fee and ongoing drain, has empty-fuel off latch and no per-interception fee; separate Automation deprecated. Links damage/slow crossing enemies and destroy ordinary rounds; no artillery missile/ground-zone interception or non-crossing inside-origin protection. Shared path roles §5; orbit cards/nodes require editor migration, no new values inferred.


**Base form and NVN activation:** before permanent NVN activation, DRN provides the free sniper and a conventional damaging laser perimeter. The first permanent node adds the NVN-linked enhanced barrier, projectile destruction and stronger damage/slowing. This follows the shared base/enhanced structure (§5), with paid enhanced activation/drain under §4. Base values: O-44 (bullets above).

**Retained DRN presentation — the Administrator, Nov 1–2:** Drones fan out into a complete perimeter around the player and interlock via NVN links, visually akin to Hierarch links. Slight rotation/adjustment is allowed without creating tracking gaps. Drones hover above the ground so enemies/projectiles visibly pass beneath the bodies; effective barriers lie in the links. Upgrades increase potency; no values are chosen here. Passive sniper and active barrier coexist.

The rotating ground-laser presentation is superseded. Rework individual cards and permanent nodes for the barrier; do not silently reinterpret orbit-based values.

### CLR, Concurrent Limit Removal [APPROVED revision; not implemented]
**[APPROVED — the Administrator, Nov 7]** D34a: 85% of the energy carries through each obstructing enemy. D34b: every enemy gets a shield reduction against CLR that scales with aggression (values need testing); CLR is the shield breaker, and with upgrades excess damage carries into the body. D37: 60% movement speed while charging.
**Role:** instantaneous massive burst across a charged sector. **[APPROVED presentation — the Administrator, Nov 3; BUILT v52]** CLR is not a narrow beam: on release one powerful flash travels instantly through the whole telegraphed sector and affects everything in it (energy still drops at each obstructing enemy). While charging, a line climbs one edge of the sector past tick marks; the ½ and ¾ power marks are distinct. **NVN:** §4. Existing base charge duration (1.50 s), minimum full-charge duration (0.50 s), reach/sector upgrades and documented geometry limits remain pending balance/editor migration; no new per-rank values are chosen.

Early release fires at the current sector width with reduced damage. Nonlinear charge scaling rewards full charge. Aim locks at release; no post-release steering. Full charge remains cancellable. The player may move while charging with an upgrade-modified movement penalty. **[APPROVED — the Administrator, Nov 2]** Movement remains allowed throughout CLR charging; requesting another ability cancels CLR and enters that ability, superseding stationary charging and trigger suppression.

Damage diminishes through successive obstructing enemies, rather than merely with distance. A target counts as behind another when at least 50% is obscured from the firing direction. A large percentage carries through each target; upgrades improve penetration, potentially through more or all units and shields. Shields consume energy; excess can damage their underlying enemy and subsequent targets. **[APPROVED — the Administrator, Nov 2]** CLR deals 100% damage against shields unless that shield has an explicit percentage damage-reduction effect; shield reduction increases with elite status and aggression, with coefficients still open. Full damage to shield health is not unconditional shield bypass. Remaining energy dissipates without valid further targets. Needles physically block CLR and its preview must show the obstruction. Use spatial filtering and efficient target ordering; profile before weakening the intended 50% obstruction rule.

This supersedes the unconditional shield-bypass description, but the precise migration of existing CLR/shield-breaking interactions remains O-50. Monolith projected shields are countered by CLR; Ramparts take bonus CLR damage (§11). **[APPROVED — the Administrator, Nov 2]** Delta P improves CLR's energy efficiency through shields, preserving more energy for the underlying and subsequent targets; it is not assigned a shield-break payoff by this decision. No shield energy/penetration coefficients are approved.

| Retained base, pre-balance | Value |
| :---- | :---- |
| Damage | 640 at full charge |
| Geometry | 360 reach, 40° arc; limits 1200 reach / 170° fan |
| Cycle | 9 s |

### Final weapon [OPEN — options in the proposal book]
**[APPROVED — the Administrator, Nov 8]** The final weapon (the "?" slot on the Node Previewer) costs NVN. It is not a dedicated counter to any family (Stalker keeps "no new dedicated counter approved", §11). Its mechanic is undecided.

### DAB, Directed Antimatter Blast [APPROVED — the Administrator, Nov 7 (D30, answers below); not implemented]
**[APPROVED — the Administrator, Nov 7]** D30 approved with: (a) instant fire toward the cursor, no aim state (its large cost and cooldown pay for that); (b) no base form, NVN only, offered once the root is owned; (c) band 900 × 120; (d) 1,600 to every unshielded enemy, no falloff; (e) 14 s cooldown, 90 NVN, retuned with the NAM drop rate; (f) Needles cut the band (draw the cut at the Needle's angle), Ramparts normal damage, Hierarch links unaffected, Interdict no effect; (g) acquisition card + PWR/GEN/AUX paths. Build (T19) after T30.
**Approved inputs:** 90 NVN per cast (D1); a wide, long-range energy blast with tremendous damage; it **passes through NVN shields**: shielded enemies take no damage, and upgrades add damage to shields (D3). Its tree sits north-east of BMR (§9 T29); its capstones are Shield Rupture and Sweeping Annihilation (§9 T29 table). Red stays reserved for danger: the visual is an inverted dark core with a bright rim.

**Proposal (each line is a D30 choice; the first value is the default the build would use, `// PROVISIONAL D30x`):**
- **D30a Activation:** Chrono aim like SLC/SWP (0.5%, §3): a hotkey enters aim, a direction line and the blast footprint show, LMB fires, RMB cancels without payment. Alternatives: (2) hold-and-release charge like CLR, damage scaling with charge; (3) instant fire toward the cursor, no aim state.
- **D30b Base form before the root:** none: DAB is NVN-only and the draft offers it only once its root is bought (matches D26g). Alternative: a free weaker base form like the other weapons (§5), with the root adding the shield pass-through and full damage.
- **D30c Geometry:** a straight band from the player, length 900 (1.5× SWP range 600, 2.5× CLR reach 360), width 120 (3× CLR's 40° arc width at its 360 reach ≈ 250 at the tip; a band keeps the near end wide too). Alternative: a cone, 900 long, 30°.
- **D30d Damage:** 1,600 to every non-shielded enemy in the band, no falloff through bodies (CLR: 640 with falloff per obstructing enemy; SWP: 16 × 60 = 960 spread over a footprint). Alternative: 2,400 with CLR-style falloff (stronger single line, weaker in crowds).
- **D30e Cooldown:** 14 s after firing, simulation time (CLR 9 s, SWP 9 s). At 0.5 NVN per kill (D1) a cast costs about 180 ordinary kills of fuel, so fuel is the real limit; the cooldown only stops back-to-back casts.
- **D30f Interactions:** Needles block the band at the first Needle (like CLR; the footprint shows the cut). Ramparts take normal damage, no bonus (CLR keeps the anti-Rampart role). Hierarch links: no effect at base (CLR owns link severance). Bosses and Indivisible: full damage unless shielded. Interdict (blocks only SLC today, O-18): no effect on DAB; alternative: the band stops at the Interdict radius like SLC's route.
- **D30g Draft placement:** a new weapon acquisition card plus three ordinary paths (PWR damage/width, GEN length/charge speed, AUX cost/cooldown); Legendaries and Mythics come with T22 in the Card Editor. No card values here.

Performance: one band test per cast against the enemy spatial grid (segment-to-point distance, bounded by the band's bounding box); one pooled flash effect. Profile before it ships.

## 7. OVR, Overdrive Time Dilation [APPROVED redesign; not implemented]
**[APPROVED — the Administrator, Nov 7]** D38 replaced: Needles do not interact with OVR (no displacement). A Needle inside the bubble at any moment stops spawning enemies while inside (the bubble inhibits it).
Acquired through an in-run card; its HUD remains hidden until acquisition. **[APPROVED — the Administrator, Nov 4, T24 D14/D15]** The card is eligible in drafts only after the utility root node Overdrive (§9) is bought; the node does not grant OVR by itself. Eligibility, rarity and all card values remain O-14. OVR uses a separate dilation curve from aiming, starting near 99% slowdown and returning toward normal. Player movement gains a corresponding relative speed advantage that diminishes as simulation speed returns. **[APPROVED — the Administrator, Nov 2]** Aimed abilities cannot be used during OVR until an Omniversal upgrade unlocks that interaction. **[APPROVED — the Administrator, Nov 2]** Once unlocked, aiming uses the normal 0.5% simulation speed. The OVR countdown proceeds at simulation speed during aiming, so it advances at 0.5% of normal pace; the duration value is not increased, though expiry takes longer in real time. **[APPROVED — the Administrator, Nov 2]** Outside aiming, the OVR countdown advances in real time: one countdown second per real second, independent of its world slowdown. Duration-upgrade/cooldown normalization remains [OPEN O-50].

**Resource and cooldown:** pay NVN once on activation, never continuously; later empty fuel does not shorten OVR. Enemy NVN drops on the ground for collection. OVR cannot reactivate until fully recharged. Pressing its activation key again ends it early. **[APPROVED — the Administrator, Nov 2]** The provisional 2-second duration is a base, not a fixed maximum; duration/capacity upgrades may extend it. Exact editor-owned gains remain open. Retained provisional cooldown baseline: cooldown starts on ending and follows simulation time, `C(t) = 10 - 2.5t` seconds for `0 ≤ t ≤ 2`. Reduction caps at 5 seconds; full use gives a 5-second cooldown. Aiming therefore slows recharge. These replace three-times-duration recharge. Extension of active duration is approved, but cooldown normalization beyond the old 2-second baseline and the exact active-duration clock remain O-14/O-50; do not extrapolate new cooldown/card values.

**Bubble:** expands almost instantly from near the player's centre of mass. It displaces ordinary and elite enemies outward, around Needles rather than through them. Indivisible is immune to displacement and collapse damage; Needles are invulnerable. Existing shared visual/slow radius and Time Echo art remain baseline pending the expansion/geometry integration review: screen circle centred on the HUD ring at 1.5× its on-screen radius, one radius for visual and slowing. The Time Echo treatment (art-style §9a) uses hue-split echoes outside and a clear interior, full strength until ending then easing over the existing 0.85 s collapse. Existing outer world/enemy/artillery clocks dilate while inner player/projectile/cooldown clocks keep real time; reconcile those clocks with the new explicit post-end simulation cooldown under O-50 rather than silently changing other cooldowns. OVR visually subdues artillery telegraphs with the rest of the simulation; combat readability remains required.

**BMR:** projectiles crossing the bubble boundary become empowered, slow with simulation and deal greatly increased collision damage both during OVR and afterward. Ending OVR gives empowered projectiles an enormous speed multiplier. Ordinary enemies normally cannot remain inside, so ordinary interior BMR impacts are not a standard case. Projectile accumulation has no new gameplay cap unless profiling demonstrates a need; existing finite engine budgets require explicit review rather than silent damage loss (§15/O-50). No damage/speed multiplier is selected.

**Ability restrictions [APPROVED — the Administrator, Nov 2]:** aimed abilities are disabled during OVR until an Omniversal upgrade unlocks their use, including SLC and CLR. Exact upgrade recipe and effect values remain editor-owned/open. NAM, SWP and DRN cannot cross the bubble boundary because OVR disrupts their electronics. **[APPROVED — the Administrator, Nov 2]** The bubble expands from zero radius at a point centred on the player; no new SWP projectiles fire during OVR, and SWP projectiles should not overlap the bubble. NAM's fast throw outruns the expanding bubble: describe expansion as propelling NAM outward and, if needed, increasing its projectile speed to keep it ahead. This is not permission to cross an established boundary. **[APPROVED — the Administrator, Nov 2]** Starting OVR cancels the unlaunched remainder of an already-committed SWP salvo; passive SWP counter-missiles are also disabled during OVR. An existing NAM core remains outside, while any part of its pull/siphon field that overlaps the bubble is clipped. If the moving/expanding bubble later catches NAM, it continues pushing the core away to keep it outside. Drones collapse onto the player as OVR begins. **[APPROVED — the Administrator, Nov 2]** Both DRN sniper and active perimeter stop during OVR. The active deactivates and stops draining NVN, then requires manual reactivation after OVR; do not automatically resume it. **[APPROVED correction — the Administrator, Nov 2]** Passive sniper resumes automatically when OVR ends; only the active perimeter requires manual reactivation. This supersedes the preceding manual-passive restart decision. No separate passive restart input or fee is approved. **[APPROVED — the Administrator, Nov 2; supersedes tentative destruction]** Initial SWP ascent/launch is so fast that OVR bubble formation cannot catch or overlap already-launched missiles. Once offscreen in the air, active missiles take time to return/descend; upgrades can increase that return speed. Initial ascent and later return are separate phases, not an instant impact. **[APPROVED provisional tuning — the Administrator, Nov 2]** Active return/strike delay is approximately 1.5–2 simulation seconds, measured from when the missile rockets out of sight to impact, so targeted units cannot move far. **[APPROVED clarification — the Administrator, Nov 2]** Launch is instantaneous and ascent extremely fast; this delay is not measured from pressing SWP or starting a salvo. Exact phase velocities and editor-owned return-speed upgrade values remain OPEN. This initial-ascent protection is distinct from the descending contact rule below. **[APPROVED — the Administrator, Nov 2]** Cancelled SWP launches receive no refund. **[APPROVED latest clarification — the Administrator, Nov 2]** The salvo launches instantly and rockets extremely fast out of sight, superseding the earlier ~0.2 s-or-instant choice. Cancellation/no-refund applies to any committed launches not yet emitted when OVR starts; do not invent an intentional burst window. **[APPROVED — the Administrator, Nov 2]** Already-airborne SWP counter-missiles likewise launch quickly enough to clear bubble formation. Starting OVR slows simulation and those missiles while they are outside the bubble; they continue their existing interception rather than cancelling or becoming exempt from simulation slowdown. No new launches during OVR. **[SUPERSEDED — the Administrator, Nov 4: falling SWP missiles are exempt from the bubble; see §SWP "Missile flight and aim preview". The descending-contact text below is history.]** **[APPROVED — the Administrator, Nov 2]** Descending active SWP missiles are slow at simulation speed while outside OVR; do not give the return leg initial ascent's guaranteed bubble-clearance behavior. If bubble expansion reaches a descending missile, it explodes on contact. If a descending missile reaches the fully expanded bubble, it likewise explodes on contact, rather than crossing or waiting. The Administrator described contact as unlikely because of slow descent, not impossible: both cases are expressly covered. **[APPROVED — the Administrator, Nov 2]** Use the missile's normal damaging explosion at the contact point, replacing its intended ground impact. Apply its existing normal damage/radius rules; no second ground explosion. **[APPROVED — the Administrator, Nov 3, Q71–72]** Descending missiles collide with the surface of a three-dimensional OVR dome, potentially before ground impact, rather than using projected ground-position contact alone. Their normal contact explosion is clipped at the OVR boundary and cannot damage inside. Outside damage/radius remain normal and replace the intended ground impact with no duplicate blast. Exact dome dimensions/collision geometry remain OPEN; no new friendly-fire rule or special damage modifier is inferred. Omniversal aim permission does not silently override the explicit SWP restriction. Every attempted disabled activation, including repeated attempts, flashes an all-caps `BLOCKED: {ABILITY}` alert, substituting the ability label. No Omniversal recipe/effect values are authored here.

**Collapse [APPROVED — the Administrator, Nov 3, Q67–70]:** damages the entire disk, extending modestly beyond the bubble and increasing slightly at full duration. Damage is uniform throughout the affected area, with no radial falloff. Damage grows continuously but is back-loaded with elapsed channel time: the final portion contributes disproportionately more; early cancellation gives a smaller explosion. When OVR ends, an instant shockwave originates at the player and an expanding damage front hits each enemy once as it reaches them, rather than applying area-wide damage instantly. Do not infer a separate second damage hit from the instant shockwave. Exact growth curve, damage coefficients, front speed/clock, radius and presentation remain O-37; the existing collapse art is not a selected damage-front timing. Indivisible remains immune. Baseline no-knockback collapse remains; expansion displacement is separate. Duration/cooldown normalization remains HELD.

## 8. Drafts and universal cards
### Drafts [BUILT]
> * Each level-up offers three cards by default. Editor-authored card effects and permanent upgrades may increase choices, up to six; individual bonus values and prerequisites are not duplicated here.
> * Offers are reshuffled on each new draft, but positions and number-key mapping stay fixed while one draft is open.
> * Weapon affinity: a weapon's offer weight grows 20% per invested upgrade, capped at 3×. Cards show affinity without making offers deterministic.
> * **Displayed quality names:** Planetary, Stellar, Cluster, Intergalactic, Supercluster, Cosmic are the approved names corresponding to the internal discussion shorthand Common, Uncommon, Rare, Epic, Legendary, Mythic respectively. Internal shorthand is not a request to rename the presentation back. Ordinary repeatable quality is Common–Legendary (Planetary–Supercluster), not Mythic/Cosmic or Omniversal. Transformative card kinds have fixed authored ranks/power; Omniversal is not an ordinary random-quality roll.
> * **[APPROVED] Omniversal** is the distinct tier/type defined in §5, beyond Mythic power; this supersedes the former description as a seventh ordinary rarity. It uses a "transcendent light" palette (white with warm gold and faint lilac and aqua tints) and a slowly pulsing halo of light that spills outside the card edge; the frame itself stays clean. Their cross-weapon Mythic prerequisite is defined in §5. Exact recipes, offer weight and power budget remain **[OPEN O-29 / O-46]**.
> * **[APPROVED] Innate** cards (shown at their own rank's rarity rather than scaled by the offered rarity) use a spectrum treatment: multicolor diamond and label, spectrum top edge.
> * Rerolls, banishes and free redraws come from permanent utility nodes (§9).

### Minimum offer tiers [APPROVED direction; implementation audit pending]
The Card Editor currently defines each card's minimum tier. That data is authoritative; do not infer or hard-code a minimum from a generic path-rank formula. The third-path-upgrade Uncommon example illustrates the floor concept rather than overriding current editor data.

Roll only among ordinary qualities at or above the authored minimum, retaining their relative weights; do not roll below the floor and clamp failed rolls upward. An additional **offset beyond the minimum** is approved in direction, but final ordinary quality must **never exceed Legendary** (Supercluster). Exact offset values/application and eligible quality weights remain **[OPEN O-47]**. Do not invent a full rank-by-rank floor/offset table or overwrite editor-owned minimum-tier fields.

**Repeatable categories:** universal stat families are repeatables, separate from the three ranked weapon paths. After a weapon path reaches rank 10, it enters the one-stat repeatable phase specified in §5 and returns to the ordinary Common–Legendary spectrum.

### Universal families [BUILT]
| Family | Effect |
| :---- | :---- |
| Precision | Critical chance and critical damage for all weapons. Base crit chance 5% (provisional). |
| Acquisition | EXP and NVN collection radius only; collection upgrades may extend to arena-wide collection under §4. |
| Assimilation | EXP gain only. |
| Vitality | Maximum health and regeneration. |
| Plating | Percentage mitigation and flat damage reduction. |
| Mobility | Player speed only. |
| Precognition | Better rarity weights; individual ranks/values are editor-owned. |
| Convergence | All-weapon percentage damage, available after an ordinary family is mastered. |
| Nevenite recovery | Passive and active recovery (§4). **[APPROVED]** |

## 9. Permanent progression [BUILT] [OPEN O-15]
96 permanent nodes bought with Echoes, displayed as a seven-sector astral diagram around a central Echo hub: six weapon sectors and one utility sector. Large translucent weapon symbols sit behind each sector over restrained stars and nebula. The view supports cursor-centered zoom, drag to pan, fit-all, sector focus and keyboard navigation, with a fixed node inspector.

> * **[APPROVED revision; not implemented]** The very first node of each weapon tree unlocks that weapon’s NVN upgrade (§5), including DSH becoming SLC (§6). These effects derive from NVN found on this Jovian moon. This supersedes the blanket rule that nodes never unlock weapons/effects. Base weapons still exist without activation. No cross-weapon dependencies; nodes do not unlock Automation, Legendaries or Mythics. Activation nodes still cost Echoes. **[HOLD — the Administrator, Nov 3]** The discovery Echo/SLC affordability guarantee must change because the future node/card may not exist. Do not implement the former SLC-price guarantee. Existing saves retain SLC access; granting a particular node is provisional pending architecture review. Exact payout/top-up accounting, node costs, tree prerequisites, existing-save migration and reset behavior remain O-41/O-15.
> * Each weapon has two routes (A and B). Each route is three foundations, two specializations and one mastery, converging on one shared apex. Either route unlocks the apex.
> * Links: A4 needs A1 and A2; A5 needs A2 and A3; A6 needs A4 and A5. Route B mirrors this. The apex needs A6 or B6.
> * Costs: foundation 3, specialization 8, mastery 15, apex 30 Echoes. One route plus apex costs 70; the second route adds 40. Additional ranks cost 2 more than the previous rank.
> * Same-kind percentages add within a stat bucket. Reset refunds actual investment.
> * Selecting an apex highlights the cheapest valid route.

Full node roster: Appendix A. Values are initial and subject to the balance pass (O-12).

### T24 tree overhaul [APPROVED — the Administrator, Nov 4 (D13–D20); T25a BUILT: data, Skills screen, full-refund migration, OVR card gate; T25b BUILT: capstones, Reserve, Second Wind and new/remapped node effects; T25c BUILT: five NVN roots (D24); T31 BUILT: DRN root and Low Drain]
Every weapon's tree is a pyramid of three branches meeting at an Omniversal-tier capstone; a separate utility tree holds OVR's node. Preview: `previews/node-tree-t24.html`. T25 replaces the [BUILT] two-route tree above and Appendix A's legacy roster with this; until it ships, the [BUILT] tree describes the game.
> * **Weapon pyramid (per weapon, 14 nodes):** root = the weapon's NVN activation (keeps the [APPROVED] first-node rule; SLC's root turns DSH into SLC). Three branches rise from the root: **PWR / GEN / AUX** (answers O-15: routes follow PWR / GEN / AUX, with the weapon-specific assignments of §5). Each branch is a chain of four nodes; tier 1 needs the root, each later tier needs the one below; tier 4 is the branch mastery. **The capstone needs all three masteries (D13).** One rank per node.
> * **Capstone:** a permanent, run-defining effect on that weapon, active from the start of every run once bought. Distinct from in-run Mythic and Omniversal cards, which stay drafted per run with their card prerequisites (§5). **[PROVISIONAL — D16]** The six capstones in Appendix A are built as written; the Administrator reviews them after playtesting.
> * **Costs [APPROVED provisional — D17; income sized by T26]:** root 6, tiers 4 / 8 / 14 / 24, capstone 60. One branch 50; a full weapon 216; six weapons 1,296. Today: 110 per weapon, 660 for six (+96%).
> * **Utility tree:** its own tab beside the weapons. **Root = Overdrive (10 Echoes, D14/D15):** buying it makes the OVR card eligible in drafts; it does not grant OVR, and OVR stays an in-run card per §7. Every utility node needs the root. Drafting (D1–D6), Survival (S1–S6) and Collection (C1–C6) keep their effects, costs, ranks and internal links. **Reserve (D18, new):** N1 Starting Reserve, N2 Passive Recovery, N3 Active Recovery (§4 permanent starting-reserve and recovery nodes; values provisional, Appendix A). **Utility capstone:** Second Wind (60; needs D6, S6, C6).
> * **New nodes (D17 approved):** 6 NVN roots, 8 weapon nodes without a legacy source (SLC Lean Vector, Phase Arrival; SWP Second Rack, Fast Return, Wide Bracket; NAM Clean Burn; DRN Low Drain, Persistent Array), 6 capstones, Overdrive, Reserve N1–N3, Second Wind.
> * **Mapping:** of 78 legacy weapon nodes, 75 keep their effect or are merged/remapped into a slot; 3 are removed as deprecated-Automation effects (SWP B3, SWP B6, DRN B5). Old apex effects become branch masteries (BMR Ricochet Lattice, SLC Return Vector, DRN Convergent Orbit → GEN 4; SWP Ion Trace → PWR 4 Scorch Trace; NAM Tidal Wake, CLR Pressure Lance → PWR 4). Merges sum the old values. SWP, NAM and DRN entries are remapped to the redesigned weapons (§6). Per-weapon tables: Appendix A and the preview.
> * **Saves (D19):** on migration every permanent node, weapon and utility, is refunded in full (actual Echoes spent, including extra ranks) and the tree starts empty. SLC's root stays granted and cannot be refunded (D24b; the Administrator, Nov 8, replaces "no free nodes"); the Overdrive root is bought again from the refund. This supersedes Q47 "existing saves retain SLC access" (the Administrator: full refund).
> * **DAB (D20):** gets its own pyramid in the same shape once T18 is approved; built with T25 if T18 is approved by then.
> * **Still HELD:** the discovery Echo guarantee (Q45/Q48; it interacts with SLC's root cost and Starting Reserve), exact node values (balance pass, O-12), Echo income (T26).

### T29 node field [APPROVED — the Administrator, Nov 7 (spec for T30); D26b–f defaults PROVISIONAL; CLR root requires the BMR root (the Administrator, Nov 7)]
**[APPROVED — the Administrator, Nov 7]** D26b/c: both capstones of a tree can be owned; switch between them only between runs: click an owned capstone on the field to make it active, with no separate button (the Administrator, Nov 8). D26d: OVR is its own tree with no utility gate; its root costs 18, 3× another root (the Administrator, Nov 8). D26e: the four old capstones (Materiel Breach, Overpressure, Vector Seam, Event Horizon) stay as filler-node candidates. D26f: base costs ×1.0 (root 6, tiers 4/8/14, merge 30, capstone 50), but the D27 target (first capstone in 8–12 runs) wins if the two disagree. First run (replaces D26g): the run ends with exactly enough Echoes for the BMR root; it must be bought first, and only then do other nodes (including the CLR and DAB paths) unlock (tutorial).
Replaces the T24 tabbed pyramids once approved (build: T30). Preview: Node Previewer artifact (`previews/node-previewer.html`).
> * **Screen revision (the Administrator, Nov 5):** the centre draws the player, the enemies (Shivers only) and the HUD ring with the game's own code, 1:1; the backdrop is photorealistic deep space (the galaxy swirl, stars, and Westerlund 1 with the luminous blue variable Wd1-243, which slowly brightens and fades); trees get more room; nodes are small polished stars joined like a constellation (dim points until integrated, then four-pointed and lit), capstones only a little larger than other nodes; only each tree's first node is named; the screen uses the start screen's font and chrome. The player can zoom, pan and (an easter egg) tilt and turn the arena. Hovering a node plays the game's hover sound; integrating plays Purchase (Keystone for capstones).
> * **Screen:** the centre is the game's own isometric ground plane (same projection and HUD ring as a run), big enough to show enemies coming; the nodes form a flat 2D ring around it, zoomed out so every tree is visible and the trees make a clean circle (the Administrator, Nov 4). The player idles at the centre; VIT, NVN and a readout follow what the owned nodes grant. Scattered enemies arrive from random directions and attack; the player answers with a random arsenal weapon, scaled by the owned nodes. A square-within-square turns slowly on the arena floor between the player and the nodes. Backdrop: the arena as space made solid (a dark glass disc that shows the sky through it) over a sprawling galaxy with dust, stars and nebulae, and Westerlund 1 with its luminous blue variable Wd1-243, where the game takes place. All-caps text.
> * **Backdrop revision (the Administrator, Nov 8) [APPROVED]:** replaces the galaxy swirl and the photographic look. The sky is the inside of Westerlund 1, drawn as a tactical sensor view (blackbody colours remapped to the cyan-led palette, no red or red-leaning hues; red stays danger-only). The cluster core sits behind the arena centre; two mirrored logarithmic spiral streams trail up and away above the arena and down and away below it, with a slow vortex flow. Wd1-243 sits in the upper-left third (about 35% from the left), the brightest discrete object, with a compact shell and a slow breath (40–90 s, ±10–15%). Optional far-field hypergiant (warm yellow) and red supergiant with a cometary nebula, shown in amber. ≤12 foreground stars with one thin 4-point spike style. A low-opacity tactical overlay (range rings / polar grid on the core, reticle labelled WD1-243 // LBV) can be switched off. Readability: backdrop luminance under the arena p99 ≤ 0.040 (danger ≥ 3.5:1); twinkle only outside the arena, on < 5% of stars, slow. Static layers baked per size, fixed seed, quality tiers, off-toggle. Arena glass disc slightly more transparent. Checked by `tools/sky_check.py`.
> * **Layout:** north, BMR's root splits into three trees: CLR (left), the rest of BMR (middle), DAB (right). South, the three utility roots (Drafting, Survival, Collection). West: SLC, SWP, NAM. East: DRN, a placeholder for the undecided final weapon ("?" first node, the rest in silhouette), OVR (the Administrator: one side 3, the other 2 until the final weapon is chosen).
> * **Weapon trees (BMR, CLR, DAB, SLC, SWP, NAM, DRN, OVR):** root (the NVN activation; OVR's root is Overdrive), two branches of three nodes, one merge node needing both branches, then two capstones. Only one capstone per tree is active at a time; the player can switch between them in game (D26b, D26c). Capstones change how the weapon is used.
> * **Utility:** each root fans into three branches of four, which merge into one node; the three merge nodes merge into the final node (Second Wind). Reserve (N1–N3) folds into Survival as its third branch.
> * **Drafting capstone, Opening Armory [the Administrator, Nov 5; replaces Prescience]:** owning it gives the player a guaranteed weapon at run start. Before the run begins, a special selection offers every weapon the player does not already carry, all at once, with the Innate card face (Card Editor) and shrunk just enough to fit every card on one screen without crowding it; the player takes one and deploys with it. The first earned level-up draft then deals its normal weapon draft, never offering a weapon already owned. Open (D26g): whether OVR (an ability card) and DAB before its root is bought are offered; proposal: weapons only, DAB only once its root is owned.
> * **Buying:** double-click any node to integrate it with every missing prerequisite when the Echoes cover the whole path (the inspector shows the path cost). Refund returns a node and every owned node that depends on it, at full value; Refund all empties the field. Granted nodes (SLC's root, D24b) cannot be refunded.
> * **Costs [PROPOSED, D26f]:** weapon root 6 (OVR root 18, the Administrator, Nov 8), tiers 4 / 8 / 14, merge 30, capstone 50 (root to first capstone 138; both 188). Utility root 6, tiers 3 / 5 / 8 / 12, merge 24, final 60. Whole field ≈ 1,900 Echoes at first ranks (T24 tree: 2,020). Echo income: §4 Echoes (T26).

| Tree | Capstone A | Capstone B |
| :---- | :---- | :---- |
| BMR | Rail Conversion: no stream; holding fire charges one rail every 0.5 s, infinite pierce to full range, damage = 0.5 s of stream DPS ×1.3 | Saturation Fan: fan opens to 120°, 3× rounds at 45% damage, range −40% |
| CLR | Held Limit: hold to channel the sector up to 3 s at 40% of full-charge damage per second; enhanced drains 15 NVN/s instead of 50 per cast | Cascade Failure: each CLR kill ruptures for 30% of the hit in radius 70; a rupture kill chains once more |
| DAB | Shield Rupture: DAB breaks every NVN shield it crosses and shielded enemies take 50% (reverses D3's pass-through) | Sweeping Annihilation: the blast is held 1.5 s and follows the cursor across up to 90°, 60% damage per enemy per pass |
| SLC | Chain Vector: a killing arrival slices on to the nearest enemy within 300, up to 4 hops at 70%, no extra NVN | Phase Decoy: each cast leaves a decoy at the start that draws enemy fire 3 s, then detonates for 100% arrival damage |
| SWP | Cluster Warheads (built T25b) | Creeping Barrage: the footprint becomes a line along the drag; missiles land in order along it over 1.2 s |
| NAM | Singularity: no fuse detonation; the core holds 6 s pulling and siphoning, then collapses with all fuel ×1.5 | Fission: the explosion throws 3 child cores 220 out; each pulls 1 s and detonates at 40% (no siphon) |
| DRN | Cage: while the perimeter is up no enemy crosses it, and enemies inside take +25% from every weapon (Kill Box extended) | Hunter Swarm: no perimeter; each drone hunts the highest-HP enemy within 600 with double sniper damage |
| OVR | Time Theft: each kill during OVR adds 0.1 s, up to +2 s per activation | Stasis Release: damage dealt during OVR is held per enemy and lands at once, +30%, when OVR ends |
| Utility | Second Wind (final merge, no pair) | — |
| Drafting | Opening Armory: a run-start selection of every weapon not carried (Innate faces, shrunk to fit one screen); take one | — |

Filler nodes (branches and merges): **[PLACEHOLDER — Nov 7, D43]** the Administrator asked for entirely new designs instead of the T24 roster (the T29 sizes leave no slot for 28 T24 nodes). Node Previewer v7 holds 94 new placeholder nodes (56 weapon branch/merge nodes, 36 utility branch nodes, the Survival and Collection merges), tagged PLACEHOLDER; every name, effect and number waits for the Administrator's per-node feedback. Roots, capstones, Opening Armory and Second Wind are unchanged. DAB's nodes follow T18 (D3): long-range, wide, massive damage, passes through NVN shields.

## 10. World and Needles [BUILT]
### The Enclosing Machine
The arena is a very large enclosed circle. At first it looks natural: barren, dark, decaying lunar ground (the Ashen relic tile: cratered basalt grey with rimmed craters and scattered boulders). As the camera pulls back, repeating plates, channels and immense ring geometry reveal an alien construction. Art direction fuses the Ashen Relic and Obsidian Array looks.

**[APPROVED direction — the Administrator, Nov 2; not implemented]** Multiple level types: **volcanic, lunar, earth-like and venusian**, each with its own visual identity. Every level is an apparently inert world with machinery lurking subtly beneath its surface. There is no separate main arena: the enclosing ring is realized semi-organically within each level (e.g. caldera wall, crater rim, ridge, corona). Machinery reveals itself both as the camera zooms out and as the run progresses toward 15:00; it must never be visually disruptive or confusable with enemy visual language. Volcanic uses cooled crust and ash with only dim, desaturated ember deep in cracks, keeping red reserved for danger. Ground stays dark enough that obsidian enemy hulls separate from it. **[APPROVED — the Administrator, Nov 3, Q87–88]** **[APPROVED latest — Q116–117]** Biome selection is RANDOM ONLY for now, superseding the earlier player selector/Random-option plan. Use independent equal chances among the available biome pool; consecutive repeats are allowed. Exact supported pool/unlock availability was not selected. Biomes have distinct gameplay through terrain hazards or combat modifiers; each specific hazard/modifier requires a separate approved design. Q118 assigns Claude to propose each biome's specific mechanics for separate approval. Available pool/unlock rules and exact biome mechanics remain OPEN O-51; no hazard or value is selected here. Final visuals remain [OPEN O-51]; visuals are tuned in the Omniversal Tuner artifact (`previews/omniversal-tuner.html`; was the Visual Tuner).
**[APPROVED — the Administrator, Nov 3; BUILT v52 for volcanic only (`terrain.js`, `GAME.terrain`); other biome implementations and Random-only selection integration remain pending under O-51]** Terrain must not visibly repeat. Hybrid construction: large landmarks unique to each biome (e.g. lava flows, cinder cones, crater fields, river systems, coronae) are placed once per run from a seed, over a fine detail layer stitched from hex-shaped variants that never sit next to an identical variant, with blended, invisible seams. Machinery lives inside the landmarks (cones are vents, coronae are ring machines) plus faint hex plate seams revealed with the machinery.

> * The ring keeps the player inside and stops friendly projectiles.
> * Terrain has relief but never falsely implies blocked movement.
> * Space outside the ring is visible: jagged shelves, erosion and large geological forms.
> * The main surface stays quiet. Enemies read against it by their rims (bone or violet role colour) and danger by vermilion with a white-hot core, not by body brightness. No isolated hex tiles or busy decorative circles.

### Needles
**[APPROVED naming/art revision; not implemented]** Rename all player-facing Spire terminology to Needle, including Mega/boss variants. Make the base slightly narrower; retain the approved base-arch/door emergence concept. Exact proportions and visual/collision/spawn alignment require review (O-36). Internal identifiers and historical reports need not be renamed.

**[APPROVED — the Administrator, Nov 3]** Periodically reevaluate normal Needle counter rosters using a blend of weapon investment and recent actual damage. Announce changes before new compositions spawn; refresh interval, weights and tie-breaks remain O-16.

The opening’s special sensor needle submerges; the larger regular needle switches to normal spawning after the authored wave (§2).

> * Needles are real isometric structures with height, depth and openings, not flat decals. Most begin buried; waking Needles rise, fracture and pour probes out of real openings.
> * Each normal Needle spawns exactly three types: the basic enemy plus the two families that best counter the player's current upgrades. Colored tips show its roster. **[OPEN O-16]**
> * Needles are indestructible, show no health bars and take no combat damage. Normal Needles shrink slightly as more of them persist.
> * Mega Needles sit outside the ring with a white glow, emit every family and stronger ranks, and send units across the ring. Enemies never appear from empty ground.
> * **[BUILT] Spawning from the arch (the Administrator, October 31):** enemies leave a Needle through the angular arch at its base, never from the top or sides. While the Needle rises the arch stays sealed. When the Needle has fully erupted, the arch slices open along its centre seam, the two door panels retract into the base, and enemies pour out of the opening onto the ground in front of it. Implemented: probes emerge at the base arch and move out onto the ground. Normal Needles have visible door panels beneath the arch: after full eruption, a seam slices down the arch for 0.45 s, holds 0.2 s, the panels retract for 0.5 s, and only then release enemies (the Administrator, Nov 4, Visual Tuner T17 option a; was 0.2 s split, 0.5 s retract). While rising, smoke and debris kick out at the base only; nothing falls from the top. Boss and Mega Needles use longer seam/hold/retract sequences as provisional ominous variants (O-36).

## 11. Enemies
Players should recognize an enemy's role and its counter without reading numbers. Counters are efficient answers, never a requirement to deal damage. **[APPROVED]** The appropriate source generally removes or bypasses 90% of relevant defense, with weapon-specific exceptions below (CLR shield-energy interaction is specified on its sheet). BMR remains all-purpose; SLC is repositioning, not a dedicated enemy counter. No enemy damage numbers are ever shown.

### Families [APPROVED naming/role revisions; integration pending]
**[APPROVED — the Administrator, Nov 7]** D39a reserve by aggression tier 0–6: 0, 1, 2, 4, 6, 9, 12 NVN. D39b NVN shield 2 HP per NVN of reserve (provisional; set after baseline round tests). D40a Stalker dash 260 / 4 s. D40b Monolith arc +20° per elite tier. D40c Lancer burst 3 rounds 0.12 s apart every 3 s. D41 Hierarch subordinates: ordinary 4, elite 6, +1 per aggression tier.
This table owns weapon counters.

| Family | Behavior | Best answer |
| :---- | :---- | :---- |
| Shiver (basic) | Independently attempts to physically intercept the player. | BMR and movement |
| Scythe (mobile melee) | Rapid forward slicing movements toward the player. | DRN perimeter |
| Vector (evasive) | Circles the player and dodges incoming BMR projectiles. | DRN perimeter |
| Stalker (close ranged) | Dashes behind/beside the player, then fires up close; predicts current velocity and tries to dash along with DSH/SLC. | No new dedicated counter approved |
| Lancer (ranged) | Laser-like projectile bursts; hides in small packs within the swarm. Elite variant fires a massive sustained beam. Aggression improves prediction, projectile speed and attack patterns. | SWP missile bombardment; DRN passive within its targeting reach |
| Hierarch (command) | Permanent NVN enslavement and intelligence influence; see below. | NAM aimed at the brain/network links |
| Monolith (formerly Bulwark A / Colossus) | Massive, slow, relentless advance; directional projected shield shelters units behind, including Ramparts. Shield absorbs BMR; death removes shield/obstruction. | CLR counters projected shield; flank exposed core |
| Rampart (formerly Bulwark B / Lesser Bulwark) | Smaller mobile, highly durable physical body screens ranged units/elites, encircles or protects; absorbs BMR; body obstruction ends on death. | CLR bonus damage |
| Torrent (artillery; formerly Battery/Barrage) | Relatively fragile; maximizes distance from player and other Torrents while staying within the swarm; synchronized predictive barrages. | SWP missiles/interception; SLC or OVR escape at high intelligence |

Shiver, Scythe, Vector and Stalker act independently; complex patterns emerge from their combined behavior rather than mandatory group coordination. These player-facing names do not authorize renaming compatibility-sensitive internal IDs or saves. Monolith and Rampart separate projected shielding from physical screening; their approved subtype rules supersede treating both as one shield family.

**Enemy projectiles [BUILT]:** every enemy projectile is a neon red that takes visual priority over everything else, so the player can always read it for positioning. Artillery fires missiles; other ranged units fire laser-like rounds. **[APPROVED — the Administrator, Nov 7; BUILT T35]** Rounds start short (a dot-length tail) and their tail grows with aggression (intelligence 0 → 1) up to the previous lengths; values `GAME.presentation.hostileTail`.
**Artillery telegraphs [APPROVED]:** hostile impact zones are distinctly red hexagonal cells with a smooth progress fill and a red central dot expanding smoothly outward to fill the cell. Neighboring incoming impacts tessellate into larger movement-denial shapes. Damage tests match the hostile hexagons exactly. **[APPROVED exception; not implemented]** A site cancelled by upgraded SWP interception flashes yellow/amber then changes to the green safe treatment defined in §6 SWP; it no longer represents incoming damage.
**Adaptive synchronized artillery [BUILT, provisional tuning]:** Torrents spawn in groups scattered across the arena and coordinate their attacks. Usually they share a barrage; alternatively one marker appears beneath the player first, observes the initial movement direction, then the remaining Torrents place predictive markers. Placed telegraphs never chase or relocate. Both common-impact volleys and individually timed strikes are supported. Normal values for Torrent arrival, artillery range, distance band, retreat speed, spacing, "within the swarm" and the barrage interval: §2 "Normal difficulty" [PROVISIONAL].

**[APPROVED pacing direction]** Barrage time-to-impact decreases over the run, giving the player less time to evade and increasing the importance of strategic positioning. This does not choose new timing values or override readable, rapid interception feedback (§6 SWP).

**[SUPERSEDED — the Administrator, Nov 4]** Barrage size has no ring cap and no barrage-specific ramp: it follows the live Torrent count (`ringsBase + ceil(count/2)` rings, bounded only by the cell budget in §15). A safe early barrage comes from tuning early Torrent spawn rates, not from a scripted escalation. Previously:  the first barrage has approximately 9–12 impact cells total and a 3-second warning-to-impact interval at normal world speed. Gradually increase density/speed with elapsed run time over the first two minutes, rather than counting survived barrages. **[APPROVED testing direction — the Administrator, Nov 2]** Later density follows surviving Torrent count rather than a fixed total; choose the warning curve through testing, approaching a floor over the round, with elites, intelligence and aggression lowering that floor further. Run a matrix of builds with differing movement, SLC and SWP upgrades before proposing numeric floor/curve values; record escape/readability and performance results. The Administrator's preceding playtest died at the first barrage, with excessive telegraph count and extremely fast impacts. Exact ramp, density coefficient, floor/modifiers and clock anchor remain [OPEN O-34]; no 2.5/2/1.5-second endpoint was selected.

Attack success affects their choice between simultaneous saturation and continued prediction; learning sophistication follows intelligence. Higher intelligence improves prediction and field coverage. Elite rank and intelligence can make impacts much faster. Very high intelligence may leave only one specific SLC-reachable safe pocket in the entire barrage: walking is no longer guaranteed to escape. OVR may provide a different escape opportunity. Telegraphs remain readable and committed. Timing, learning, geometry and difficulty curves remain O-34.

**[APPROVED artillery refinement; integration pending]** Predict future player position from current velocity; intelligence improves accuracy/responsiveness. Normal Torrents synchronize barrages globally; more survivors cover more potential escape routes. Elite Torrents fire a delayed second barrage to exploit exhausted movement abilities. Adjacent individual hexagons never overlap. **[APPROVED — the Administrator, Nov 2]** Even extreme artillery saturation must preserve a reachable SLC escape pocket when SLC is available; at extreme intelligence and higher difficulty, successful execution may require almost perfect timing. Aggression improves projectile speed/prediction and reduces dodge time. This supersedes total coverage with no guaranteed SLC route; exact geometry, resource assumptions and timing margins remain O-34/O-50.

**Enemy art [APPROVED]:** replace placeholder sprites with original geometric probe designs, three candidates per type from least to most corrupted. Rising angular complexity signals rank. Silhouettes stay readable at swarm scale. **[OPEN O-17]**
**[APPROVED — the Administrator, Nov 3; partly BUILT v52: new family bodies for all current probe ids, Prime tick ring, Hierarch eye-halo, external NVN glow. Not yet in game: sensor flare and tuner rank-size steps (need per-rank/tier sprite bakes in the GPU atlas; the existing elite ×1.35 scale is kept), NVN shield outline (no NVN shields in game yet), Stalker and Monolith (no game ids yet)]** Rank reads through size (each rank slightly bigger), eye count and, from the third rank (Innumeral) up, a rotating tick ring; the dashed/broken outline is retired. Hierarchs have no ring: an NVN glow pulses and grows steadily with the number of links they hold. An enemy's spawn-time aggression tier is shown by sensor flare (longer, brighter eye slits). **[APPROVED direction — the Administrator, Nov 3]** External NVN reads as a powered-up state in NVN colour, not body colour: an NVN halo, NVN light filling the hull, a bright seam and drifting motes that fade as the reserve drains, with a 1-pixel NVN dot at wide zoom. NVN shields are a gleaming neon blue outline offset just barely from the body silhouette; strength follows shield health. Hierarchs carry a sharp, angular NVN eye-halo over the crown (replacing the body pulse); its strength, size and slow pulse grow with links. Scythe keeps its body with only a small crest and wing-tip barbs (no sickles). Rampart's W plate is a thick physical slab (lit top face, bolts), clearly unlike Monolith's energy shield. NAM's field and detonation read as violent (jagged rotating field, crackling siphon arcs, spiked shockwave). **[APPROVED — the Administrator, Nov 3; BUILT v52]** Chrono (aiming) presentation: the world cools and desaturates with a soft vignette, a slowed clock ring ticks around the player and moving enemies leave short trails; the HUD stays crisp. Body revisions: Stalker is a V (inverted triangle); Torrent takes the former Stalker body (twin launch prongs, rear thrusters); Monolith's projected shield is wider; Rampart carries a W-shaped physical plate in front of its lower body, clear of its sensors. NVN never appears as an edge, because NVN purple and the violet rim are close (ΔE 16–18). Exact scales and intensities are tuned in the Visual Tuner.

### Rampart movement blocking [APPROVED correction — the Administrator, Nov 3; implementation not verified]
The separate Wall enemy is removed from intended design; use Rampart's existing physical-screening family. SLC crosses Rampart if destination valid. Preserve Rampart art/physical screen; elongated-body geometry or new formation behavior is not approved. **[APPROVED Q104]** Rampart's living body physically blocks walking/DSH; SLC can cross if its destination is valid. Exact collision/escape geometry remains O-40. A source-only check of current main finds ordinary-enemy contact damage without hard player/enemy body blocking or player-driven push-aside; enemy separation is enemy-to-enemy only. See [contact audit](audit/normal-enemy-contact-2026-11-03.md). This is not runtime/visual acceptance or permission to change ordinary enemies; intended Rampart blocking remains future implementation.

### Defense and linked formations [BUILT, provisional tuning]
**Armor [APPROVED — Q102–103; implementation acceptance pending]:** enemy armor uses percentage damage reduction. BMR penetration ignores a percent of that armor, not percentage points; coefficients remain balance/editor-owned. The unmerged combat-response branch already has provisional family/elite percentage damage reduction with source-counter bypass; this does not establish completion or acceptance of the intended armor system. Do not silently add a second armor layer or treat that provisional implementation as human-accepted. **[APPROVED — the Administrator, Nov 2]** Units spawn with NVN shields according to type and aggression. Rampart's shielding is physical damage screening, not an NVN shield. CLR's 100%-damage rule and explicit shield percentage reductions are defined on its weapon sheet; do not conflate physical screening and NVN shielding. Shield eligibility, health and reduction curves remain open. The player's shield instead absorbs damage before health.

**Retained Hierarch baseline [APPROVED — the Administrator, Nov 2; not implemented]:** the dedicated command unit. Enslavement takes time and uses visible external NVN links so the player can aim NAM. Enslavement persists when units leave the influence radius; each unit belongs to exactly one Hierarch. Capacity is finite, but its exact unit count is unchosen. Units contribute differing base intelligence; command activates at accumulated intelligence of at least 100% and continues scaling above it. Approximately 200% is a provisional ordinary-capacity direction, potentially higher with aggression; elite Hierarch capacity is substantially higher, with no approved final cap. The Hierarch creates the link; funding is resolved by the Nov 3 rules below, not left OPEN.

A regular Hierarch boosts intelligence of nearby enemies across a very large radius, independently of global aggression and compounding with it. It requests physical defensive screens such as Shivers and Ramparts. This command influence is distinct from the permanence of enslavement and from temporary elite auras. **[APPROVED clarification — the Administrator, Nov 2]** Hierarchs temporarily empower through their aura without adding external NVN to affected units. **[APPROVED — the Administrator, Nov 2]** Units moving out of range return to their baseline intelligence over 2 simulation seconds; interpolation/re-entry details remain OPEN, no linear curve assumed. Leaving range does not itself sever ownership or cause berserk under the retained permanent-link rule; severance/depletion does. Exact stat-buff coefficients remain OPEN; link funding/accounting follows the Nov 3 finite-reserve rules below.

**[APPROVED — the Administrator, Nov 2; not implemented] Hierarch command:** on the baseline difficulty, accumulated command intelligence comes entirely from enslaved units' differing base intelligence, with no growth from time enslaved. Command influence activates immediately at 100%; overlapping ordinary Hierarch command bonuses use the strongest influence only. Sophisticated tactical choices approach near certainty at high intelligence rather than retaining a mandatory meaningful mistake rate. This does not add behavior unlock thresholds.

**[APPROVED future higher-difficulty direction — the Administrator, Nov 2; difficulty modes not implemented]:** allow intelligence growth over enslavement time, stacking ordinary Hierarch command bonuses and added fusion durability; the linked-merger process can be faster at higher difficulties (the new baseline remains vulnerable throughout). These are future difficulty variants, not baseline behavior. Rates, stacking/health multipliers and fusion times remain [OPEN O-48].

**Retained migration [APPROVED — the Administrator, Nov 2; not implemented]:** exclusive ownership and close-range linked pairing replace remote takeovers and nested-brain chains. Ordinary Hierarchs cannot enslave elites; elite Hierarchs can. This recruitment rule is distinct from the approved Nov 3 inheritance exception below. A baseline Hierarch starts alone; higher difficulty or higher intelligence gives it additional already-enslaved units at spawn. Escort counts and the intelligence-to-starting-population rule remain OPEN O-49. Permanently damaged berserk units are not eligible for reacquisition.

**Retained ordinary death rule — the Administrator, Nov 2:** Destroying a normal Hierarch makes its enslaved survivors berserk simultaneously: mindless behavior rushing the player. Paired-body death follows the Nov 3 intact-partner inheritance rules below instead of silently applying the ordinary death rule.

**Retained approach/defense — the Administrator, Nov 2:** Higher aggression makes the tactical decision to merge faster; no minimum eligibility wait is required (the option to add one later remains unselected). Once an approach starts, falling below 100% does not cancel it. The decision remains tactical rather than an automatic merge at threshold. Both Hierarchs remain vulnerable throughout, with no protected, invulnerable or uninterruptible final stage; NAM is especially effective during this close approach, without a new damage multiplier. As they converge, lightning-like effects appear and close-range interlinking forms a visible, potent NVN link. They do not physically collapse into one body: retain two bodies moving in unison, orbiting each other with unsettling spider-like motion. They gain a powerful NVN-based shield. Killing all enslaved units removes their linked-unit reduction but does not expose unshielded full damage: the new shield must also be destroyed/removed. Nov 3 independent health/shields, experienced-pair eligibility and Q100 close/tandem movement govern the pair; the retained orbital presentation does not select exact separation/motion values or revive the old shared-health question. Exact decision rates, link range, shield values, approach geometry and effect budgets remain OPEN.

**Hierarch [APPROVED — the Administrator, Nov 3; not implemented]:**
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

**[APPROVED — the Administrator, Nov 2]** Retain linked defenders' physical interception and the following provisional brain damage-reduction table:

| Links remaining | Brain damage reduction | Damage received |
| :---- | :---- | :---- |
| 3 or more | 90% | 10% |
| 2 | 60% | 40% |
| 1 | 30% | 70% |
| 0 | 0% | 100% |

Linked units respond more fluidly, coordinate better, deal more damage and gain a modest amount of health. The previous implementation's independent release and slow reassertion after NAM are superseded [APPROVED — the Administrator, Nov 2]: survivors become berserk and permanently damaged, with no re-enslavement. The damage-reduction table above is retained [APPROVED — the Administrator, Nov 2] for linked protection; it does not replace the linked pair's newly approved NVN shield. Zero enslaved links means 0% linked-unit reduction, not removal of that shield. Siphoning is owned by §6.

**Retained projected-shield baseline (Monolith; integration pending):** normal shield coverage starts around 120°, growing toward 270° or more with elite tier, leaving progressively less exposed area. CLR counters this shield under its revised energy/penetration rule (§6); unconditional bypass is superseded. **[APPROVED — the Administrator, Nov 2]** The exposed core is extremely fragile: a brief follow-up after the shield breaks should usually kill the Monolith. Exact core health/damage values remain open. Sustained BMR can eventually break the shield; flanking reaches exposed areas. Ordinary regeneration pauses under fire and resumes after a delay; elites regenerate even under fire. A broken shield creates a vulnerability window before rebuilding. Exact curves and timing remain O-38.

### Aggression and intelligence [BUILT, provisional tuning]
**[APPROVED refinements; integration pending]** Aggression is global and affects newly spawned enemies. The controlling sentience assumes more direct control at high aggression and delegates more at low aggression. DPS and kill rate use the existing design formulas; rapid mass kills produce substantial spikes. Aggression decreases only when DPS and kill rate decline. Higher aggression improves movement, intelligence, tactical sophistication and unpredictability. Elites remain relatively uncommon, increasing with aggression. Implement/profile tactics before adjusting the sprite budget. **[APPROVED — the Administrator, Nov 2]** Global aggression applies only as enemies spawn and does not upgrade existing enemies. **[APPROVED — the Administrator, Nov 2]** Higher aggression tiers grant more external NVN at spawn, making units stronger in every way and yielding more death NVN if the reserve survives. Elites have external NVN enhancement by default and gain substantially more with aggression. Hierarch influence temporarily buffs already-existing enemies through its aura, without granting additional external NVN. **[APPROVED — the Administrator, Nov 2]** Reserve depletion immediately weakens external-NVN enhancements; internal death reserve scales with unit size/type. Lowest-aggression ordinary units have no external NVN. Exact reserve/stat/reward coefficients remain OPEN.

The autonomous enemy system responds to being attacked. A fixed time-based spawn system remains; a dynamic layer responds to sustained DPS and kill rate relative to expectations for the current simulated minute. Track weapon investment and damage as inputs to composition and counterplay. Aggression follows a curve through VERY LOW, LOW, MEDIUM, HIGH, VERY HIGH, EXTREME and CRITICAL. Poor kill rate or struggling play reduces aggression relatively quickly.

Aggression raises spawn pressure, tactical intelligence and the frequency of partly random swarm events. Higher aggression noticeably but modestly increases both EXP and NVN yields in addition to the extra enemies. Critical aggression is sustainable with a sufficiently lucky card build.

**[APPROVED probability model; not implemented]** All tactical behaviors can occur at any intelligence level. Higher intelligence makes complex choices more probable rather than unlocking new behaviors at thresholds; Hierarchs raise these probabilities. Defining family behaviors exist at baseline. Flankers become faster/more effective with aggression. Independent units may encircle then converge or form dense pursuing masses; weak/protective units screen valuable ranged enemies. Predictive specialists use long-range repositioning dashes; feigned retreats are not required. Intelligence improves flanking, interception, predictive targeting, range management, volleys and cooperation between families. Bulwarks turn faster, making a successful rear SLC demanding; Lancers scatter and predict movement; Torrents use adaptive barrages. Bulwarks can screen ranged units while fast units steer the player toward artillery danger. **[APPROVED — the Administrator, Nov 2]** Existing enemies can gain and lose Hierarch-aura influence; global aggression does not upgrade them after spawn. Finish committed attacks before switching tactics, with readable transitions.

Elite rank is separate: elites are empowered normal units, not commanders. Their temporary auras do not permanently enslave units. Hierarch is the command archetype. Elites gain stats and abilities, including distinct ground-telegraphed attacks across families, not just artillery. Aggression and intelligence curves, event selection, stat values and elite attacks require development and tuning (O-38).

### Ranks [BUILT]
Standard, then the elite ranks Numeral, Innumeral and Prime. Indivisible is the final-boss tier.

> * **Numeral:** stronger, 4× health, somewhat resistant to its normal counter. Unlocks only after rolling DPS stays at or above 5,000 for 10 consecutive simulated seconds. Then spawns at 2.5%, plus 1 point per doubling of sustained DPS, capped at 7% (provisional).
> * **Innumeral:** telegraphed, delayed evasions and committed choices. Never perfect dodges. Population cap of 16 (provisional).
> * **Prime:** layered defenses, combined auras and an escort of 16 to 48 mostly aura-free Numerals.
> * Innumeral and Prime deaths shatter into large fragments with a red explosion.
> * Giants appear as the view widens; size alone is not a rank.

### Temporary elite auras
**[APPROVED revision; not implemented]** Intelligence-enhancing auras require a visible/measurable link to charge fully. Benefits disappear outside influence range. This is temporary linking, separate from permanent Hierarch enslavement.

| Aura | Effect |
| :---- | :---- |
| Anchor | Inhibits player mobility. |
| Frenzy | Enhances nearby enemies. |
| Sanctum | Protection and recovery. Must fracture under sustained fire. |
| Null | Suppresses one weapon. Must fracture under sustained fire. |
| Interdict | Blocks SLC (§6). **[OPEN O-18]** |

> * **[BUILT]** Auras are sparse problems, not a blanket. Same-type fields do not stack endlessly. Bosses may combine several.
> * **[APPROVED — the Administrator, Nov 3]** Baseline Numeral/Innumeral/Prime have fixed 1/2/3 auras. Difficulty/aggression raise counts; preserve spawn-only aggression, not baseline age growth. **[APPROVED — the Administrator, Nov 3, Q89–90]** The local source cap counts sources whose aura reaches the player, rather than all sources within a fixed distance. If too many qualify, strongest effects remain effective and excess effects are suppressed without deleting enemies. **[APPROVED Q105]** Compare competing effects by elite rank first, then effect potency. Exact source count, cross-type potency comparison within equal rank, ties and reevaluation stability remain O-18; do not invent a fixed aura-type priority. Interdict is boss-only at baseline, extending to more elite tiers on higher difficulties (reconfirmed, the Administrator, Nov 7). Values/tier maps remain O-18.

### Bosses [BUILT]
| Boss | Attack identity |
| :---- | :---- |
| Breaker | Locks a crimson charge lane before lunging. |
| Crown | Annular siege blasts and radial emitters. |
| Weaver | Probe replication and converging crimson faultlines. |

**[APPROVED — the Administrator, Nov 7; not implemented]** Bosses are one enemy family at Innumeral rank. Titles Breaker, Crown, Weaver and Watcher (Watcher returns; supersedes "Watcher removed" below), each in two similar versions A and B (8 bosses). Each version's kit: 2 CORE moves shared by A and B, 1 UNIQUE and 1 ULTIMATE move; the kit is modular so difficulty can add moves. On spawn a boss pulls in all field enemies and consumes their NVN; enemy spawning stops until it dies. Proposals: `previews/proposal-book/`; open follow-ups O-52–O-58.
**[APPROVED — the Administrator, Nov 8; not implemented]** Consumption is thematic: consumed NVN does not convert 1:1 into boss power. Each consumed enemy adds its EXP value to the boss's EXP reward, paid on boss death. The boss leaks NVN pickups as it takes damage. Before a boss spawns, the alert reads `ANOMALY: NVN CONCENTRATION` (exact wording may be refined). The Indivisible does not consume enemies on spawn: the player must kill them (§11 Indivisible rule unchanged). Open: O-55, O-57.
**[APPROVED — the Administrator, Nov 8; replaces O-56]** Each ordinary boss slot picks its title and its version (A or B) at random. Run intelligence scales the boss: projectile count, cast speed, cooldown, telegraph width/length, health and similar values (curves OPEN).

[APPROVED — the Administrator, Nov 3] Up to four ordinary bosses, plus a separate reserved Indivisible slot at 15:00. Ordinary appearances at 3/6/9/12 minutes randomly select Breaker/Crown/Weaver without consecutive repeats and occur even if earlier bosses survive. Watcher removed.

### Indivisible, the final boss [BUILT, provisional tuning]
At 15:00 stop new enemy spawning, but leave existing enemies fighting and permit Hierarch recruitment of existing units. Surviving enemies retain their intelligence at transition. Stop adapting aggression/intelligence during the encounter. The boss is determined by the simulated-time-weighted average intelligence across the run, preventing last-minute manipulation. **[APPROVED Q107]** Measure the full run, sampling every 1–3 simulation seconds and favoring the most accurate value. Do not substitute final instantaneous intelligence. Current main already integrates intelligence * dt every simulation update and freezes integral/time at spawn, a finer-grained time-weighted estimate; do not discard that accuracy just to downsample. Whether the deadline uses a shared versus boss-specific tier table was not selected by this response; exact reference/tier mapping remains balance work.

Remove resistance based on the player's most/least-upgraded weapon and the fixed CLR resistance. A competent average build should usually reach the encounter but struggle to kill the boss before dying. Weak builds need not survive the preceding swarm and intelligence pressure.

The existing shield-break vulnerability window (3× damage) and Interdict plus additional auras remain the baseline; this review did not remove them. **[APPROVED Q106]** Arena contraction follows elapsed fraction of the encounter deadline, with intelligence determining severity, not remaining boss health; exact curve remains tuning. **[APPROVED Q108]** Claude must propose a redesigned Indivisible attack roster for the Administrator's approval BEFORE encounter implementation; keeping the existing attack roster is not the chosen design path. Shield/auras and contraction constraints remain requirements for that proposal; no new attacks or values are invented here. Their values and encounter interactions remain O-19.

**[APPROVED — the Administrator, Nov 2; pending implementation]** Every Indivisible encounter has a deadline, including low intelligence. Baseline is three minutes from fully spawned; difficulty and intelligence reduce it separately and additively, not multiplicatively. **[APPROVED provisional tuning — the Administrator, Nov 2]** begin conservatively at 10 seconds removed per difficulty level and 10 seconds per intelligence tier; minimum duration 60 s. Provisional duration T = max(60, 180 − 10D − 10I) seconds. D/I count levels/tiers above their baseline references; exact reference and tier boundaries remain OPEN, not inferred. This supersedes a universal combined 15 s/level rule; do not assume player LVL. **[APPROVED — the Administrator, Nov 2]** Snapshot the run's average intelligence at boss spawn to determine its skills, damage and decision making, rather than the instantaneous intelligence tier. Exact tier mapping for the deadline remains OPEN; no mid-fight intelligence rescale inferred. Replace unavoidable damage with timed auto-loss: at expiry, a cataclysm/overwhelming white Indivisible blast blacks out the screen with a disconnection effect, then shows `SIGNAL: LOST` on the normal defeat screen. Arena-contraction rules are not changed by this decision. **[APPROVED — the Administrator, Nov 2]** countdown uses simulation time, including aim/OVR slowdown. **[APPROVED — the Administrator, Nov 2]** Resolve timer/combat with increments as fine as 0.01 s: killing the boss while remaining time is >0 is victory; if it is alive at 0.00, defeat/cataclysm. No grace period or victory at zero is approved; do not use a rounded display as a positive-time substitute.

**[APPROVED — the Administrator, Nov 2]** Density-warning copy (#48–50) escalates through `ANOMALY: INCREASING NVN DENSITY`, `ANOMALY: CRITICAL NVN DENSITY`, and `ANOMALY: SUPERCRITICAL NVN DENSITY`. For encounter duration T, #48 fires at T/6, 2T/6, 3T/6; #49 at 4T/6; #50 at 5T/6; expiry at T, all simulation-time. Baseline: 30/60/90/120/150 s notices, defeat at 180 s. First notice is delayed. **[APPROVED clarification — the Administrator, Nov 2]** At the provisional T=60 s floor, notices at 10/20/30/40/50 s and expiry at 60 s are accepted. This supersedes the earlier provisional 15 s first-delay lower target; first notice must simply not fire instantly.

## 12. Powerups [BUILT]
| Pickup | Effect | Duration |
| :---- | :---- | :---- |
| Mending | Regenerate 3% max vitality per second | 8 s |
| Overcharge | Double damage | 10 s |
| Magnet | Attract all EXP and NVN until collected before arena-wide Acquisition unlocks. [APPROVED — the Administrator, Nov 3, Q76/Q79] After that unlock, replace Magnet with a temporary +100% EXP pickup rather than removing it or granting the upgrade a permanent EXP bonus. **[APPROVED Q85–86]** Convert already-dropped Magnets into the temporary EXP pickup at unlock. The buff adds +100% of base EXP collected while active, including crystals already on the ground; it does not permanently increase crystals generated during the buff for later collection. **[APPROVED latest — Q101 clarification]** Stack additively with other EXP bonuses: base 100 with +50% upgrades and the +100% pickup yields 250, not 300. This resolves the earlier contradictory "B, multiplicative" response. **[APPROVED Q113]** Replacement pickup alert is SURGE: EXP. Duration remains OPEN. | Instant collection before unlock; EXP buff duration OPEN |
| Reactor Surge | [APPROVED — the Administrator, Nov 3, Q73–75] Skill NVN activation costs AND ongoing DRN drain -50%, including an already-active perimeter; multiply remaining cost after other reductions by 0.5, retaining a positive minimum for paid skills. Replaces recharge-speed effect. Minimum value/rounding remain OPEN. | 6 s |

Uncommon, sporadic drops starting around 48 seconds, with long random gaps and at most four on the field. Refreshing a buff never stacks multiplicatively. Icons stay visible as the camera widens. **[OPEN O-20]**

## 13. Presentation
### Art direction [BUILT]
**Tactical Neon** (`docs/art-style.md` owns the palette, line, type and motion rules; approved October 30, 2026). Dark lunar ground, obsidian two-tone diamond probes with a crisp rim in their role colour (bone = comes at you, violet = shoots you), and one owner per colour: cyan is the player's systems, vermilion with a white-hot core is danger and nothing else, NVN keeps its original purple (`#c8a6ff`), VIT mint, OVR ice blue, LVL pale periwinkle, Omniversal white for transcendent tiers. Danger never relies on hue alone: it also has a white core and a distinct shape, so it reads in greyscale.

> * Enemy size follows the hitbox: on-screen size is a fixed multiple of each probe's radius (`GAME.art.probeSize`), so size reads threat.
> * Edges are the art: fills transparent or near black, 1-1.5 px edges at every zoom.
> * The player is a placeholder Innate diamond (the Innate rarity's pastel spectrum, white edges, gentle hover) until a CC0 rigged 3D character replaces it. **[APPROVED]** The real character must have correct proportions, a real walk cycle in the move direction, and torso and rifle turning together toward the cursor.
> * Weapon effects, menus, cards and the opening still use the previous art; converting them is tracked in `docs/tasks/archive/art-overhaul.md`.

### Camera [BUILT] [OPEN O-02]
Camera distance follows simulated time, real visible population and exceptional DPS; exceptional DPS can accelerate the reveal. It starts close enough to recognize shapes; each wider stage must reveal real threat, not empty ground. Widest dramatic view near 12:00.

### HUD [BUILT]
Tactical Neon ground ring (`docs/art-style.md` §5a, §5b; preview variant A is the reference). Built in `hud-ring.js`; layout values in `GAME.hud`. **[OPEN O-22]**

> * The ring and its text lie in the ground plane around the player and keep a fixed on-screen size at every camera zoom. Text curves along the ring and always reads left to right; digits are fixed width so text never shifts.
> * VIT right (fills from the near end; mint, amber below 50%, vermilion with a pulse at 25% or less) with `XXX VIT` inside; the shield is a cyan overlay on the VIT bar in the same units, with `XXX SHD` outside while it is up. SLC segments just outside VIT's near end (`SLC RDY` or `SLC n/m`).
> * NVN left (fills upward) with `XXX NVN` inside. Each owned weapon's cost is a half-triangle flag on the NVN bar's outer edge (solid when affordable, faint otherwise) with a radial label (`SWP 25`).
> * OVR south arc in ice blue: drains from both ends while active, refills symmetrically, a tick every 0.25 s of capacity; text `−97%  1.32S` (slowdown and remaining time), `OVR RDY`, or `OVR nn%`. No layout jump.
> * LVL/EXP on the far arc with `LVL XXX` in pale periwinkle; the arc shows progress toward the next level. An aim chevron sits inside the ring.
> * One-off notices run radially from the player: ready messages on the right, alerts on the left. Intermittent artillery/swarm events use the left channel. The newest appears level with the player; older ones swing up 13° and fade after 3 s; arrival pulses.
> * Critical alerts sit centred between the phase line and the top of the ring inside corner brackets for 3.6 s: vermilion for major danger (aggression increases, discharge imminent), periwinkle for game state (phase changes, insertion, landing).
> * Top centre: run clock with the phase name under it. Top left: kills. Top right: actual-damage DPS with the tier word (powers of 1,000), smoothed with a fast rise and slow fall. FPS small at the bottom right.
> * Bottom skill bar: clipped-corner cells with icon, tick-ring cooldown with seconds, NVN cost, key label, `AUTO` chip and a ready flash.
> * **[APPROVED revision; not implemented]** Reveal the combat HUD with the first hostile spawn on either route, but permit the sensor-stage left-side guidance channel and compass arrow beforehand (§2). This is an explicit exception to the former blanket HUD-hidden rule. On the first run, the NVN bar remains hidden until its discovery sequence; OVR stays hidden until its in-run card is acquired (§7). Alert anchors remain valid when bars are hidden. Before the first hostile, show guidance/compass without the combat ring.
> * A vermilion damage-direction arc outside the ring points at the source of the last hit and fades over about 1 s.
> * Critical alerts in use: boss spawn imminent (a boss Needle wakes; names the boss and its screen direction), Mega Needle awakened (Omniversal white, direction, outside the ring), aggression increases, phase changes, discharge imminent, insertion and landing. A new danger alert cannot be replaced by a game-state alert for 1.5 s.
> * **[BUILT]** Aggression and swarm-event notifications use the three channels below. Wording, priorities and playtest tuning remain **[OPEN O-35]**.
> * Review three states: healthy, low VIT and shielded.
> * **[BUILT] Opening-zoom clearance and sharpness:** the LVL label sits outside the far arc with clearance reserved for the opening-view player. Its position stays fixed as the camera pulls back. The player is baked for its projected canvas resolution rather than enlarged from a small bitmap. Browser renders cover close/normal zoom and DPR 1/1.5/2; real-device acceptance remains O-22.

#### Notification channels [BUILT, provisional tuning]
Top-centre alerts announce major, infrequent events such as aggression thresholds and boss events; exact current routing is owned by the active alert inventory. **[APPROVED latest — Q114–115]** Remove ALL barrage-specific text alerts, including first-barrage, escalation and elite-barrage warnings. The player learns barrage behavior from visual language; existing swarm-behavior/spawn alerts when elite Torrents swarm provide sufficient warning. Do not emit a new swarm alert merely for an ordinary barrage or every artillery shot. Retire alert ID29 and its ID43 cadence policy without reusing IDs; all previous barrage-text/elite-sequence notice plans are superseded. Keep impact telegraphs, SWP cancellation colors and gameplay timing. Always display current aggression tier with a narrow bar and percentage toward the next threshold.

**[APPROVED correction — the Administrator, Nov 3; implementation pending] Alert revision:** exact text, stable IDs, locations and triggers are owned by [active alert inventory](audit/alert-inventory-2026-11-02.md). Latest decisions are in [session record](tasks/design-decisions-nov3.md#alerts-and-reactor-surge-q4956-and-latest-id-specific-review). Retired IDs absent from active view. Arrival-order ordinary notices use provisional 1 simulation second each. **[APPROVED latest — Q98 clarification]** Display swarm events separately and consecutively in occurrence order, even when close together; do not combine them merely because they are close or identical. Simultaneous multiple swarms constitute ABBERANT swarming and use the existing ANOMALY: ABBERANT SWARM alert (ID 52), not a new summary alert; exact simultaneous-event qualification remains OPEN. Retain identical-pending coalescing/approved counted overflow summaries for other ordinary event types only when applicable; this is not permission to summarize nearby swarm events. Revisit additional clutter/grouping changes only if playtesting shows distraction. Queue bounds/overflow implementation and summary copy remain OPEN; no priority reordering. Center has own queue, max two simultaneously visible, third replaces oldest. BLOCKED wording supersedes DISABLED. **[APPROVED latest — Q96]** RDY requires BOTH sufficient NVN and completed cooldown/recharge. Announce the transition into usable readiness whichever requirement completes last; being off cooldown while NVN is insufficient is not ready. This supersedes the earlier affordability-change-only rule. Insertion/boss paired lines 1 simulation second apart. **[APPROVED Q97 A]** Each authored pair expires together, with its shared display lifetime starting when the second line appears; retain the two-visible-row/third-replaces-oldest rule. #44 Legendary+ upgrades only, excluding acquisition/capstones. **[APPROVED Q91–94]** Boss NVN-density warnings and VIT: CRITICAL are center critical; aggression decrease is center; BLOCKED and wholly outside SWP-target rejection are left. Exact critical styling, queue bounds/allowed non-swarm summary format, shared lifetime duration and simultaneous-swarm qualification remain O-35. Q97 settles expiry behavior; Q98 latest clarification preserves separate consecutive swarm announcements and the existing ABBERANT alert for simultaneous swarms. Opening alerts 40/41 stay suspended; simulation clock retained.

### Cards [BUILT]
> * The approved Xenoform Relic card treatment is the design reference.
> * Each card has detailed minimalist vector art showing its specific mechanic.
> * Card backgrounds use the Recursive Fractal Animation: a static recursive triangular fractal whose complexity scales with rarity.
> * Fixed positions for heading, rarity, metrics, affinity and footer regardless of text length. INTEGRATE and its number key top right.
> * Three before-and-after stats, plus a fourth row when a milestone is earned. The exact rank transition appears in the family line. Never replace concrete numbers with vague summaries.
> * Hover shows a perceptible glass sheen lightly tinted by rarity, plus a restrained techno-grid bloom.
> * Complete descriptions never clip.
> * **[APPROVED] Card subtitle.** One short line per card (the same on every rank) sits directly under the card name with a very small gap. Card text stays below the stat rows' divider, above the flavor. The subtitle line is always reserved (one line), so the stat divider sits at the same height whether or not a card has a subtitle. Edited in the Card Editor as "Card subtitle".
> * **[APPROVED] Stat area.** The stat block always reserves room for three rows with equal space above the first row and below the last; a fourth or fifth row tightens the spacing instead of moving the divider down.

### Title screen [BUILT]
Typography is NMB / Barlow Semi Condensed, all caps, and sets the style for every menu. In-game HUD text is all caps too; numeric unit suffixes (e.g. DPS "1.52k") may stay lowercase **[APPROVED — the Administrator, Nov 7]**. A tight gap before the second title line.

**Main menu redesign [APPROVED — the Administrator, Nov 8]** (Design canvas "NMB Menus — Tactical Neon Redesign", board "Main menu"; built in v62). A fixed 1600×900 stage scaled to the window. Everything centres on the title's period:
* **Period:** the Innate diamond (the player model, `NEON.drawPlayer`), 30×39 px, with its bob; the "." glyph stays invisible to hold the anchor.
* **Fractal:** `assets/menu-fractal.mp4`, a seamless 8 s Julia deep zoom into the α fixed point (tactical-neon palette, 1080 px; renderer `tools/fractal/jdz.c`), 62% opacity, screen-blended, radial fade. It replaces the GPT 192 px loop on the menu only; cards keep `julia-deep-*`.
* **Sigil** (single source of truth; the Node Previewer arena uses the same spec at A = ARENA = 400): anchor A = edge ring; corner circle RO = A/φ; outer square half-side HO = RO/√2 (corners ride RO); inner square half-side HI = HO/√2 = A/(2φ); half-step ring RM = RO·√φ. Ticks on A every 6°, majors every 30°: minor = A/φ⁷, major = A/φ⁵ (ratio φ² ≈ 2.6). Ring opacity .17 at RO, ÷φ per step outward (.105, .065; HI .065); ticks .065 major / .04 minor. Outer square cyan .30 with .55 corner dots turns 1 rev / 52.4 s; inner square violet .24 at 45° turns back at 2× (−0.00036 rad/ms relative). The √2 steps stay because a square's corners must touch its circle. Menu: A = 120 px. Squares, rings and fractal sit behind the title letters.
* **Passage** under the title (sentence case, the opening-cinematic exception): the Controller / Straits of Gibraltar excerpt with "GEADE" redacted by a flat black bar; an 18 px cyan rule above it; each paragraph has its own soft dark backdrop (80% black, 10 px blur); aligned to the ink of the "N".
* **Menu:** 01 NEW MEMORY / FALL AWAKE ACROSS THE PROBABILITY CURVE · 02 SCHEMAS / {n} NODES WITHIN YOUR GRASP (nodes whose lowest-cost path is affordable now; Echo balance badge) · 03 OLD MEMORIES / {n} XENOFORM THREATS ELIMINATED (lifetime kills, `meta.lifetimeKills`) · 04 CONFIGURATIONS / FOR ANOTHER PERSPECTIVE. Keys ENTER, S, H, O. No header, controls legend or rules text.
* Other screens keep their current names until the Administrator reviews their boards on the canvas.

### Effects [BUILT]
Manual effects are weighty, distinct and geometrically identical to their previews and collisions. Use cached stamps, bounded bloom and cheap distant detail. No generic opaque circles, leftover rectangular decals or per-enemy damage text.

## 14. Audio
### Weapon sound [BUILT]
A cohesive technological identity with weight that does not become tiring. BMR keeps its sharp attack, impact noise and low-frequency body; harmonics stay quiet supporting layers. SWP should feel devastating. SLC, NAM, DRN and CLR get distinct charge, release and impact cues. Keep caching, loudness control and voice budgets.
> * **[BUILT, the Administrator Nov 2]** Hybrid sound effects (the Administrator picked hybrid over live synthesis): a rendered sample per sound plus a small live variation layer, owned by `system-sfx.js` (51 sounds, 0.54 MB, `audio/sfx/`). BMR's thud is unpitched and thins out as fire gets denser so it never stacks into a drone or swamps the music. A distinct **threat alert** plays when an elite or boss telegraphs an important attack (the Administrator). Per-category voice caps and per-frame budgets apply.

### Soundtrack [BUILT playback] [OPEN O-23]
> * An original, long, evolving electronic score: dark synthwave intensity, driving trance momentum and drum-and-bass energy, with a hesitant opening and strong melodic and rhythmic variation.
> * Reference listening: Carpenter Brut, Sean Tyas, Matrix & Futurebound and Ilan Bluestone. Never copy existing compositions.
> * A new intensity tier joins with each boss appearance (§2), peaking at the 15:00 final boss. Use stems, transitions and event-driven layering so the player never hears a short loop.
> * During pause and card selection, a muted compatible loop continues.
> * The prototype "The Last Circuit" (128 BPM) is not approved and does not constrain the direction.
> * **[BUILT, the Administrator Nov 2, later]** In-run music is Claude's layered score. Perihelion is approved and is the only run track for now; Claude's further tracks join the rotation one by one after the Administrator approves them. GPT's tracks (Core Collapse, Kaleidoscope, Tidal Dominion, Siege Mind and the drafts) are removed from the game (archived Nov 2; deleted from the repository Nov 4 by the Administrator's decision). Claude re-imagines Core Collapse, Kaleidoscope and Tidal Dominion (renamed **Tidal Lock**) with new melodies.
> * **[APPROVED, the Administrator Nov 2]** Boss score: fades in with the DELEGATION: NULL alert and really starts when the Needle is fully emerged; it escalates with the encounter deadline and must develop fully even in a 60–90 s fight. A start-screen theme (60–90 s loop, no dynamic layering) defines the game: the unknown waiting in the stars. **[APPROVED — the Administrator, Nov 8]** The start-screen theme is The Long Fall (replaces No More Beyond); it plays on the start screen, its sub-screens (Schemas, Old Memories, Configurations) and the run-end screen. **[APPROVED correction — the Administrator, Nov 2]** DELEGATION: NULL fires at 14:50 (890 s). The former 14:55 conflict is resolved. Runtime `GAME.music.bossApproachAt` = 895 still requires a separate Claude implementation update; no game-code edit in this docs-only PR.
> * Still open (O-23): full-length development (current loops are 33–98 s), roles for Jovian Mass, Great Red Silence and Celestial Ascendant, and a boss-emergence passage.

### Skill-tree audio [OPEN O-24]
A sharp metallic tick on hover, fuller confirmation on purchase and a stronger keystone variant.

## 15. Performance and tuning
### Policy [BUILT]
**[APPROVED]** Secondary effects simplify automatically under heavy load while preserving combat-critical information.
**[APPROVED]** FPS target: never below 60 FPS on capable hardware; above that, use any headroom up to the display's refresh rate (for example 144 Hz). Quality is cut only to protect the 60 FPS floor, never to chase a higher refresh rate. Optimize every new feature before it ships. When frames drop: reduce decorative load first, then internal resolution, then the new-spawn budget. Never despawn existing enemies. No invisible artificial swarm is ever injected. **[OPEN O-25]**

### Swarm density setting [BUILT]
| Mode | Ceiling |
| :---- | :---- |
| Auto (default) | Learns from real combat. Starts at 45k on WebGL or 30k on Canvas and grows toward 60k with sustained headroom. |
| Standard | 45k ceiling with protection. |
| Extended | 60k ceiling with protection. |

Adaptive controller (provisional): five-second windows; grow by 2,500 after 20 seconds of headroom at normal speed; hold 30 seconds after a reduction; 10k floor; each reduction cuts 15% of the current limit, rounded up to the next multiple of 2,500 (about 6% at 40k, 25% at 10k). Pauses, hidden tabs and Chrono never authorize growth.

### Engine budgets [BUILT]
| Budget | Limit |
| :---- | :---- |
| Enemy capacity | 60,000 |
| Friendly / hostile projectiles | 1,600 / 1,800 |
| Short Division fracture queue / emissions per tick | 1,600 / 120 |
| EXP sprites after merging | 768 |
| Particles | 180 |
| Concurrent NAM cores | 32 |
| Legacy sweep effects (runtime only; missile budgets pending O-45) / delayed cast jobs | 48 / 64 |
| NAM intake sprites / rifle echoes | 128 / 128 |
| Legacy artillery shell budget / SLC shadows | 32 (retired; hex-cell budget below) / 64 |
| Plate debris / death cleanups per frame | 36 / 768 |
| Response elite telegraphs / drawn NVN links | 24 / 96 |
| Hierarch direct links / nested depth (provisional) | 96 per brain / 8 |
| Synchronized artillery hex cells (replaces shell count for this system) | 4096 (GPU-instanced; bounds field size only, no ring cap — the Administrator, Nov 4) |
| Additional response births per frame | 8, within the shared birth budget |

Budgets are safety limits, not power ceilings. If a budget ever visibly reduces gameplay output, it is disclosed and reviewed rather than silently dropping damage.

### Validation standard
> * Test real startup order, including GPU initialization before the player exists.
> * Validation tiers, measured on real devices with the benchmark (`#bench`):
>   * **4k enemies:** effects stress with hundreds of projectiles, including overlap, mass kills, repeated casts and recovery.
>   * **30k enemies:** Canvas starting ceiling; must hold 60 FPS on capable hardware.
>   * **45k enemies:** Standard ceiling; must hold 60 FPS on capable hardware.
>   * **60k enemies:** browser cap, not a design target. Check only for no crash, no memory growth and bounded GPU submission.
> * Compile real shaders and inspect real renders when visuals change.
> * Never present a simulation benchmark as proof of player-device FPS, or a valid waveform as proof of a good sound.
> * Before declaring a visual feature done, compare it against its approved mockup.

## 16. Open items register
The only place an open question is written. Inline tags point here by ID.

| ID | Topic | Question |
| :---- | :---- | :---- |
| O-01 | Swarm readability | How should an immense swarm remain readable at wide zoom, with useful escape routes? Population ambitions are subordinate to the acceptance priorities in §1. |
| O-02 | Pacing curve | Level curve (LVL 2–4 in the first minute, ~LVL 60 at a successful end) and camera zoom thresholds. Deferred to the balance pass. Normal early spawn curve: §2 "Normal difficulty" [PROVISIONAL]. |
| O-03 | Boss cadence | APPROVED Nov 3: 3/6/9/12 minutes; random Breaker/Crown/Weaver, no consecutive repeat, overlap, separate final slot; Watcher removed. Selection weights/tuning OPEN. |
| O-04 | NVN costs | Set flat activation costs for NVN-enabled active skills including SWP/DRN, DRN running drain and OVR activation/readiness/drain relationship. Earlier SLC/CLR/NAM/OVR values remain provisional baselines. Preserve BMR/passive free use and existing free DSH rule unless explicitly revised. |
| O-05 | NVN recovery values | Passive accumulation rate and active drop-rate/amount gains, for cards and nodes. |
| O-07 | Missing card data and migration | Resolve missing per-rank/milestone values, minimum-tier fields and old path-role mappings in the Card Editor with Claude. Do not invent values in code or duplicate card stat rows here; preserve historical discrepancies in audit/migration reports. |
| O-08 | Missing path Legendary assignments | Complete editor-owned path assignments with Claude. Unassigned Legendaries stay unavailable under §5; the design doc does not maintain a candidate-card catalog. |
| O-12 | Weapon balance | Base values are pre-balance; DRN sniper damage is unset. One pass after all weapons and paths are implemented. |

| O-14 | OVR | Once-per-activation cost, acquisition eligibility/rarity/values and duration upgrade gains remain open. [APPROVED] (the Administrator, Nov 2): 2 seconds is upgradeable base duration, not a maximum. Define OVR-specific active clock and reconcile cooldown beyond the old 2-second/10-to-5-second provisional baseline, without inventing card values. |
| O-15 | Permanent tree rework | Structure resolved by T24 (the Administrator, Nov 4: §9 "T24 tree overhaul", PWR / GEN / AUX branches). Open: capstone review after playtest (D16), node values (O-12), build (T25). |
| O-16 | Needle roster tuning | APPROVED Nov 3: periodic refresh, advance notice; blend investment/recent damage. Cadence/weights/tie-breaks OPEN. |
| O-17 | Enemy size | The player was specified as smaller than ordinary enemies; newer art direction says the smallest probes are about half the player's size. |
| O-18 | Aura tuning | APPROVED: baseline 1/2/3, difficulty/aggression raises count; local cap counts sources whose aura reaches player, strongest effects retained. Q105 comparison: elite rank first, effect potency second. Equal-rank cross-type potency/ties/stability/count OPEN; Interdict bosses baseline/more elite tiers higher difficulty. Values/tier maps OPEN. |
| O-19 | Indivisible tuning | 180 s baseline from full spawn; separate additive difficulty/intelligence reductions. Provisional 10 s per difficulty level and 10 s per intelligence tier, 60 s floor; reference/tier boundaries OPEN. Simulation clock and sixths-based warning positions approved; 10 s first notice at 60 s floor explicitly accepted. Victory requires boss death at time >0; boss alive at 0.00 is defeat (0.01 s resolution). Q106 contraction follows encounter-deadline elapsed fraction, intelligence controls severity. Q107 confirms full-run average, measured every 1–3s prioritizing accuracy (current per-update integral is finer); tier table remains undecided. Q108 redesigned attack roster required from Claude before encounter implementation; exact contraction curve, shield rules and auras need review against §11. Unavoidable damage replaced by deadline/cataclysm. |
| O-20 | Reactor Surge tuning | APPROVED Nov 3 Q73–75: activation costs and DRN ongoing drain -50%, including active perimeter; multiply cost after other reductions by 0.5, positive minimum for paid skills. Existing duration retained; exact positive minimum and rounding OPEN. Q76/Q79 replace post-arena-wide-Acquisition Magnet with a temporary +100% EXP pickup; Q85 converts existing Magnets at unlock; Q86 applies the +100% EXP pickup at collection, including preexisting crystals; Q101 latest clarifies ADDITIVE bonus stacking (base100/+50%/+100%=250). Q113 alert SURGE: EXP. Duration OPEN. No upgrade-wide permanent EXP bonus. |
| O-22 | HUD review | Compare the Tactical Neon HUD against the approved preview (variant A) on a real device; LVL/EXP meaning is resolved in §13; real-device visual review remains. |
| O-23 | Score | Rotation and boss score chosen (§14, Nov 2). Open: full-length development, roles for the other three songs, emergence passage, per-boss intensity tiers. |
| O-24 | Skill-tree audio | Not built. |
| O-25 | Fallback order | The code trims cosmetics, then cuts the population limit directly; internal resolution is not in that loop. Revisit after the real-device benchmark (plan step 3). |
| O-26 | Card count | The visual review has 61 designs (44 active, 17 catalog-only); revision 34 checks cover 45 definitions; the Card Editor has 61 cards (44 active). Reconcile. |
| O-27 | Card art generator | Card art claims to be generated by a script that was never exported. Card art can only be edited by hand until it is recovered or rebuilt. |
| O-29 | Omniversal | Distinct transformative card tier/type above Mythic, with specific cross-weapon Mythic prerequisites and drafted acquisition defined in §5. Define exact recipes, offer weight, rank requirements and effects; no offers should be enabled without defined recipes. |
| O-30 | Opening timing and first encounter | Set shot durations within the approved ~20-second cinematic target, short-movement threshold, guidance inactivity-timer start, needle placement bounds, triangulation timing/behavior, sensor-needle submergence timing, Shiver-wave count/release rate and transition to normal spawning. Define whether triangulation has physical effects. Set the precise space-to-ground cut and capsule exit/player-ready timing; release-to-rearm is already approved in §2. |
| O-31 | Opening diagnostics and mission records | Write the diagnostic lines and establish sensor baselines/anomalies. Choose the initial fictional year after 2200. Define periodic-save cadence and any remaining interruption/recovery edge cases. These new records do not yet define changes to Echoes or in-run NVN. |
| O-33 | Balance targets | Competent average builds should usually reach 15:00 but struggle to beat the boss; weak builds fail to keep up with swarm/intelligence pressure. Critical aggression is sustainable with lucky cards. LVL 60 at 15:00 remains the progression target. Derive damage, health, armor, rewards and time-normalized performance expectations through per-minute reports and experimentation. |
| O-34 | Adaptive artillery tuning | [SUPERSEDED in part — the Administrator, Nov 4: no ring cap and no scripted early ramp; early difficulty comes from Torrent spawn-rate tuning. Remaining items stay OPEN.] Previously [APPROVED provisional tuning] (the Administrator, Nov 2): first barrage approximately 9–12 impact cells total, 3-second warning at normal world speed, gradual time-based density/speed escalation over the first two minutes. [OPEN]: exact ramp/clock anchor and later endpoints, intelligence/elite curves, shared versus individual impact timing, probing/strategy selection, arena-wide coordination and SLC-pocket placement. Prior v48 constants are baselines, not constraints. Normal barrage interval, artillery range and Torrent arrival/positioning: §2 "Normal difficulty" [PROVISIONAL]. |
| O-35 | Alert implementation | Q91–94 routing approved: density/VIT-critical center critical, aggression-decrease center, BLOCKED/invalid-SWP left. Q95 renames wholly outside SWP rejection BLOCKED: SWP, stable ID 51 retained. Q96 readiness requires sufficient NVN AND completed cooldown/recharge, transition notice whichever completes last; supersedes affordability-only trigger. Q98 latest: ordinary alerts occur consecutively in occurrence order; close swarm events stay separate, simultaneous multiple swarms use existing ABBERANT ID52. Retain counted overflow summaries for non-swarm events where applicable; revisit clutter after playtesting, no new proximity-driven grouping. Q114–115 SUPERSEDE Q99: retire ALL barrage text alerts, ID29 and policy43; existing elite-Torrent swarm alerts and visual barrage language retained. No new barrage-warning copy/cadence needed. Q97 pairs expire together, shared lifetime starts with second line. Shared duration, queue bounds/allowed summary order, simultaneous-swarm qualification, exact style and suffix OPEN. Preserve two visible center rows/third replaces oldest and simulation time. |
| O-36 | Needle emergence | [APPROVED] (the Administrator, Nov 2): boss and Mega emergence progresses throughout all 4 seconds while warnings flash concurrently; no separate warning-only prelude plus emergence split. Normal timing unchanged. [OPEN]: visual curve/seam/door choreography within that interval, release rate and density. |

| O-37 | NAM and OVR tuning | [APPROVED] NAM enhancement shares base throw/delay/explosion and fuse; internal NVN death drops, external NAM-siphon/CLR-destroyed (supersedes internal extraction/death deduction). Uncapped fuel-driven damage/radius, same model, adjust in testing; GEN upgrades pull radius, no fuel-driven growth. Aggression provides spawn external NVN (elites enhanced by default), surviving external drops on death unless CLR destroys it; shields generated as non-consuming byproduct of external NVN; depletion immediately weakens enhancements, internal death reserve scales size/type, lowest-aggression ordinary units have no external NVN. CLR external destruction proportional to damage (coefficient OPEN). Hierarch aura adds no external reserve; out-of-range intelligence returns to baseline over 2 simulation seconds. Larger units resist slow/displacement; Q84 rejects additional size-based siphon resistance. Elite regeneration delay from last siphon contact; two overlapping Mythic cores double extraction, staggered throws/fuses mean staggered detonations. Nov 3 depletion/health/shield/link corrections in §6/§11 supersede older unresolved summaries. [OPEN]: base/shared fuse values, reserve/stat and shield curves, proportional CLR coefficient/damage basis, link-allocation coefficients (funding source approved Nov 3), growth coefficients and remaining upgrade mapping, recovery duration, Mythic arc/delay/separation. Q77 approves proportional final-reserve allocation among draining cores; Q78 permits eligible elite/boss regeneration of siphoned NVN to original spawn reserve minus permanent CLR destruction, with generation explicitly accounted. One core until explicit Mythic; finite external reserves conserved; EXP unchanged, fuel drops on detonation. No manual detonation. Card migration editor-owned. OVR whole-disk uniform damage, back-loaded channel-time growth and player-origin shockwave/expanding once-per-enemy damage front approved Nov 3 (Q67–70); exact coefficients/radii/front speed/clock remain OPEN. Duration/cooldown normalization HELD. |
| O-38 | Aggression, defenses and formations | Time-normalized performance curves, smoothing and decay; reward gains; learning and event cadence; elite telegraphs; Bulwark coverage/regeneration; Hierarch capacity scaling and bounded networks; reconcile older formation assumptions under O-49. |

| O-40 | Rampart movement blocking | Q104: living body blocks walking/DSH; SLC crosses with valid endpoint. Source-only ordinary-enemy audit finds contact damage but no hard body blocking/player-driven push-aside (not a runtime test). Exact Rampart collision/escape geometry OPEN; no ordinary-enemy mechanic change implied. |

| O-41 | NVN activation nodes and DSH [progression guarantee HOLD Nov 3; see checkpoint] | Define each weapon’s base and NVN-enabled form, relative elite effectiveness, first-node Echo costs/prerequisites, first-mission SLC affordability guarantee and migration/reset rules. Define DSH distance/cooldown/invulnerability duration; SLC shimmer/blocking destination clearance, immovable/immune target validity, arrival displacement/transition protection, Interdict already-inside-field/shortened-endpoint handling; and exact discovery-qualified Echo guarantee accounting. No numeric values or replacement card rows approved.  **T25b (Nov 4):** roots remain EFFECT PENDING; approved inputs (DSH 90 / 1.5 s / 0.15 s; SWP 25 NVN, ×2 damage, blast 18; DRN per O-44) and the remaining questions are batched as D24 in `docs/tasks/master-plan.md`. |
| O-42 | First-run NVN tutorial and HUD | Define durable collection-completion checkpoint, early-death/retry persistence, later-run starting reserves, automatic-collection edge cases, camera pan/return and pause/reveal synchronization, and remaining transition edge cases after collection enables normal spawning. Preserve approved alert copy and hidden-bar anchors in §2/§13. T27 approved: resume the world only after the NVN bar is shown and the camera has returned to the player; the player must approach the first NVN pickup manually (Magnet/arena-wide collection cannot complete discovery). |

| O-43 | Aim/controller tuning | CLR hold second double-click/release fires; pause preserves aim/charge with fresh confirmation (Nov 3). Q111 controller mapping deferred to a separate pass after keyboard/mouse stability; Q112 difficulty uses fixed aim-slowdown presets; T27: test fixed 1%, 2% and 5% presets (choice pending testing). Baseline 0.5%, aggression independence retained. |
| O-44 | DRN tuning | Nov 3 rules and T27 base values (3 drones, radius 150, 5 s/10 s conventional, 20 NVN + 4 NVN/s enhanced, 1 s shutdown, 140/280 DPS, 25% slow, 0.1 s interval) approved in §6. Upgrade values OPEN (Card Editor). |

| O-45 | SWP missile artillery | [APPROVED provisional tuning] (the Administrator, Nov 2): active delay ~1.5–2 simulation seconds from disappearing offscreen to impact; initial salvo launches instantly. Descending missile's normal damaging explosion occurs on OVR contact, replacing ground impact; blast clipped outside OVR and 3D-dome contact approved Nov 3 (Q71–72); exact dome/collision dimensions OPEN (O-50). Define card-unlocked barrage-interception amount, extremely rapid response, safe-marker persistence and interceptor timing and separate limited counter-missile pool capacity/recovery; red→yellow/amber flash→green is approved. Interpret the provisional ~0.2 s amber/~0.2 s green stages and total response timing without consuming the movement decision window. SWP has no passive enemy attack. Set active payment/cooldown/missile-count budgets, Q109 default click-trigger/drag-radius/LMB-confirm/RMB-cancel and optional hold/drag/release mode approved; keep rejected targeting open (Q110). Q109 clarified: immediate LMB uses minimum footprint radius at selected center, not minimum distance from player. Remaining ground-plane projection, side-stage thresholds/higher upgrade complexity, random-area sampling and missile-impact radii. Baseline outside-arena missiles are wasted with no redistribution/refund; define exact two-overlay art and wholly invalid-selection handling. Any future smart boundary node requires a new decision. Review the minimal interior missile/descending-path visual motif; edge blasts may extend beyond the footprint. Count/payment stay constant while resizing; immediate no-drag LMB casts the smallest strike-area/minimum footprint radius at the selected center; exact impacts are not previewed. Conventional pre-NVN active is free; paid NVN enhancement adds potency. Redesign editor-owned cards/nodes without inventing rank values. |

| O-46 | Paired Mythics and cross-weapon Omniversal | Author specific Legendary pairs and transformation effects for each of two alternative Mythics per weapon. Set per-card rank requirements without a blanket max-rank rule. Define specific cross-weapon chosen-Mythic recipes/ranks and effects for Omniversal. Mythic exclusivity, retained Legendary investment and drafted acquisition are approved in §5. No per-card values or completed recipes approved. |

| O-47 | Ordinary offer tiers and path floors | Define editor-owned offset amounts/application above each authored minimum, constrained to the ordinary Legendary ceiling, and eligible roll weights. Define post-cap path repeatable single-stat choices/values, offer weights and editor representation so rank-10 repeatables return to the full ordinary spectrum. Preserve approved display-name mapping; do not impose a generic rank-floor formula or invent per-rank values. |

| O-48 | Hierarch pairing tuning | Retain Nov 2 baseline command, strongest-only ordinary influence, vulnerable tactical approach and future higher-difficulty variants in §11; these are not superseded by the pairing clarifications. Nov 3 ownership/independent HP-shields/death inheritance/relink/no-cascade rules approved in §11. Q80: no inheritance after prior partner severance. Q81: gradual interruptible pairing shield rebuild after reconnection. Q82: immediate combined intelligence at reconnection completion. Q100 paired Hierarchs stay close/move in tandem; no additional inheritance distance limit while connection intact. Exact timings/geometry/numeric scaling OPEN. |
| O-49 | Hierarch link tuning | Retain §11 permanent exclusive ownership, recruitment eligibility/spawn rules, ordinary-death berserk and provisional 0/30/60/90% linked-brain reduction plus physical interception; the pairing shield is separate. Nov 3 allocation-funded segment siphoning, damage-only NAM explosion, direct CLR severance/returned allocation, brain-damage random allocation loss and subordinate capacity rules approved in §11. Q83 forces lowest-remaining-NVN links to break first on capacity loss, distinct from random CLR-damage allocation destruction; coefficients/sampling/ties/escort values OPEN. |

| O-50 | Remaining interaction details after Nov 2 decisions | [APPROVED] (the Administrator, Nov 2): mobile CLR charge and cancel/switch aim; CLR 100% damage to shields unless explicit shield reduction (increasing with elites/aggression), physical Rampart screening distinct from type/aggression-based NVN shields; OVR aimed abilities gated by Omniversal, upgradeable 2-second base with no actual timer extension from unlocked aiming; guaranteed SLC artillery pocket, near-perfect timing at extreme intelligence/higher difficulty; global aggression affects spawns only, Hierarch aura can upgrade existing units. [APPROVED] (the Administrator, Nov 2): Monolith exposed core extremely fragile; Omniversal-unlocked aim uses 0.5% simulation speed and OVR countdown advances at that speed without increasing its duration value. Bubble starts at zero radius centred on player; new SWP projectiles do not fire or overlap bubble. Expanding bubble propels NAM outward, speeding it if needed to outrun expansion. Interception cancels strikes on offscreen arrival, travel approximately 0.2 s maximum, then amber→green. [APPROVED] (the Administrator, Nov 2): OVR cancels remaining unlaunched SWP salvo missiles and disables passive SWP interception; NAM stays outside with overlapping field clipped and is continually pushed away when the bubble catches it; drones collapse onto player on OVR entry. [APPROVED latest] (the Administrator, Nov 2): active SWP initial ascent and counter-missile launch clear bubble formation too fast for overlap; active return takes time and can speed up with upgrades. Airborne outside counter-missiles follow OVR simulation slowdown and continue interception. Passive DRN resumes automatically at OVR end; active perimeter requires manual input (latest correction). [APPROVED latest] descending SWP explodes on contact with expanding or fully formed bubble; provisional return/strike delay 1.5–2 s. [APPROVED latest] launch instant, delay measured offscreen-to-impact in simulation time; normal damaging contact explosion replaces ground impact. [APPROVED — the Administrator, Nov 3, Q71–72]: SWP contact blast clipped outside OVR; descending contact on a 3D dome. [OPEN]: exact dome/collision dimensions and phase/upgrade values; shield coefficients/energy ordering, OVR duration-upgrade cooldown scaling/projectile budgets, interception stage durations and pocket details; interceptor travel clock is approved simulation time, profiling demand remains open. [APPROVED] (the Administrator, Nov 2): no SWP cancellation refund; whole salvo launches instantly (supersedes earlier short-burst option); DRN sniper/perimeter stop, active deactivates without drain and requires manual reactivation; OVR countdown real-time outside aim; bright-green cancellation flash then faint green until scheduled impact. No numeric card values inferred. |
| O-51 | Level types | Q116–117 latest: Random-only for now, independent equal chances among available biomes, repeats allowed; supersedes player selection. Supported pool/unlock availability OPEN. Q118 Claude proposes each biome's hazards/modifiers for separate approval, no mechanics invented here. Visual approval and real-device terrain budget profiling remain required. **[APPROVED — the Administrator, Nov 8]** Pool is 2 terrains for now: the fused hex-network terrains (basin-caldera and riverlands-corona in the proposal book); final names OPEN. |
| O-55 | Boss kit tiers and triggers | Difficulty tier names for move-kit add-ons (mockups: NORMAL, D+1..D+3); one ultimate trigger rule for all bosses: HP threshold, NVN charge full, or both. (NVN source answered Nov 8: bosses leak NVN when damaged, §11.) |
| O-57 | Indivisible versions | Band edges of run-average intelligence for Indivisible versions I/II/III: equal thirds, aggression tier names, or after playtest data (PB-07); auras per version beyond Interdict; how the contracting wall reads. |
| O-58 | Proposal-book detail questions | Per-weapon VFX, terrain and boss detail questions are listed with options in the book's OPEN ITEMS table (`previews/proposal-book/`). The Administrator decides; each answered item moves into its section. (Final weapon NVN cost and Stalker counter answered Nov 8, §6.) |

## 17. Excluded ideas
Kept for reference only; not in the game.
> * Hybrid cards: Vector Rail (BMR + SLC), Event Gate (NAM + CLR), Orbital Cage (SWP + DRN) and Tidal Shear (NAM + SWP).
> * NAM Automation.
> * Aggression-exclusive resource idea shelved (Q119; former O-39). Retain approved NVN economy; no new aggression-only currency or weapon approved.
> * Separate DRN/SWP Automation: deprecated for now; generic historical behavior retained under §5 in case a future form is approved.

## Appendix A. Permanent node roster [OPEN O-15]
The following legacy permanent-node names and values are retained pending the separate §9 tree review; draft-card definitions have been removed from weapon sheets. These are node references pending migration, they are not exceptions to the current PWR / GEN / AUX path labels. Do not rename editor-owned nodes by hand.
Each weapon: two routes (A and B) and one shared apex (P). A1 to A3 and B1 to B3 are foundations, A4, A5, B4 and B5 are specializations, A6 and B6 are masteries.

### BMR: Penetration / Ballistics
| Code | Node | Effect |
| :---- | :---- | :---- |
| A1 | Dense Rounds | +15% BMR damage |
| A2 | Muzzle Energy | +15% projectile speed |
| A3 | Piercing Thought | +1 pierce (stacks with milestones) |
| A4 | Impact Mass | +15% BMR damage |
| A5 | Throughput | +10% projectile speed |
| A6 | Penetrator | +20% damage on hits after the first pierce |
| B1 | Long Barrel | +15% travel range |
| B2 | Broad Rounds | +10% projectile width |
| B3 | Cycle Rate | -5% firing interval |
| B4 | Field of Fire | +15% projectile width |
| B5 | Rapid Cycling | -5% firing interval |
| B6 | Extended Ballistics | +20% travel range |
| P | Ricochet Lattice | After exhausting pierce, an original round ricochets once to a nearby enemy for 35% damage. Short Division children cannot ricochet. |

### SLC: Arrival / Traversal
| Code | Node | Effect |
| :---- | :---- | :---- |
| A1 | Arrival Force | +15% explosion damage |
| A2 | Blast Envelope | +10% explosion radius |
| A3 | Cutting Edge | +15% route damage |
| A4 | Impact Focus | +15% explosion damage |
| A5 | Expanding Arrival | +10% explosion radius |
| A6 | Terminal Force | +20% explosion damage |
| B1 | Long Vector | +10% travel range |
| B2 | Quick Recovery | -5% charge cooldown |
| B3 | Wider Cut | +10% route width |
| B4 | Far Reach | +15% travel range |
| B5 | Recovery Rate | -5% charge cooldown |
| B6 | Traversal Mastery | +20% route damage |
| P | Return Vector | After arriving, briefly offers a free return along the same route for 25% route damage. No explosion, refunds or Legion. Obeys ring and Interdict. |

### SWP: Intensity / Coverage
| Code | Node | Effect |
| :---- | :---- | :---- |
| A1 | Beam Energy | +15% damage |
| A2 | Fast Alignment | -5% manual cooldown |
| A3 | Long Meridian | +10% path range |
| A4 | Focused Energy | +15% damage |
| A5 | Rapid Retargeting | -5% manual cooldown |
| A6 | Orbital Intensity | +20% damage |
| B1 | Extended Path | +15% path range |
| B2 | Orbital Yield | +10% damage |
| B3 | Aligned Support | +10% damage |
| B4 | Far Incision | +15% path range |
| B5 | Support Yield | -5% manual and automatic cooldowns |
| B6 | Sustained Output | +20% manual and automatic damage |
| P | Ion Trace | Leaves a one-second damaging trace along actual paths totaling 15% damage. Recasts refresh rather than stack. |

### NAM: legacy Collapse / Capture roster (pending redesign, O-37)
| Code | Node | Effect |
| :---- | :---- | :---- |
| A1 | Collapse Force | +15% collapse damage |
| A2 | Dense Core | +10% captured-mass damage |
| A3 | Quick Deployment | -5% manual cooldown |
| A4 | Core Pressure | +15% collapse damage |
| A5 | Mass Efficiency | +10% captured-mass damage |
| A6 | Terminal Collapse | +20% collapse damage |
| B1 | Capture Field | +10% capture radius |
| B2 | Long Throw | +15% throw range |
| B3 | Persistent Pull | +0.15 s pull duration |
| B4 | Expanded Horizon | +10% capture radius |
| B5 | Support Recovery | -5% manual and automatic cooldowns |
| B6 | Deep Capture | +15% captured-mass damage |
| P | Tidal Wake | The final collapse emits a shockwave reaching 25% past the capture radius for 20% collapse damage. |

### DRN: Sniper / Orbit
| Code | Node | Effect |
| :---- | :---- | :---- |
| A1 | Sniper Energy | +15% sniper damage |
| A2 | Long Sight | +15% sniper search range |
| A3 | Quick Shot | -5% sniper interval |
| A4 | Heavy Sniper | +15% sniper damage |
| A5 | Rapid Acquisition | -5% sniper interval |
| A6 | Longshot Array | +20% sniper damage |
| B1 | Wall Energy | +15% laser damage |
| B2 | Orbit Radius | +10% orbit radius |
| B3 | Deploy Again | -5% deployment cooldown |
| B4 | Dense Wall | +15% laser damage |
| B5 | Micro Energy | +15% laser and micro-drone damage |
| B6 | Orbital Yield | +20% laser damage |
| P | Convergent Orbit | At the end of the final orbit, drones sweep inward for one closing pulse at 35% damage. Once per deployment. |

### CLR: Pressure / Projection
| Code | Node | Effect |
| :---- | :---- | :---- |
| A1 | Rupture Energy | +15% damage |
| A2 | Shield Pressure | +15% shield-fracture pressure |
| A3 | Ready Rupture | -5% cooldown (not charge time) |
| A4 | Pressure Gain | +15% damage |
| A5 | Fracture Gain | +15% shield-fracture pressure |
| A6 | Peak Pressure | +20% damage |
| B1 | Long Rupture | +15% reach |
| B2 | Wide Rupture | +10% fan angle |
| B3 | Release Energy | +10% damage |
| B4 | Far Rupture | +15% reach |
| B5 | Broad Front | +10% fan angle |
| B6 | Projection Mastery | +20% damage |
| P | Pressure Lance | A full-charge cast also fires a narrow lance 25% past the fan's reach for 25% damage. |

### Utility: Drafting, Survival, Collection
| Code | Node | Effect |
| :---- | :---- | :---- |
| D1 | Possibility | +1 card choice (one purchase, 8 Echoes) |
| D2 | Revision | +1 reroll per run per rank (10 ranks) |
| D3 | Erasure | +1 banish per run per rank (10 ranks) |
| D4 | Guided Thought | Weapon affinity grows 35% per upgrade instead of 20%, capped at 3× |
| D5 | Foresight | +10% relative weight toward higher ordinary rarities |
| D6 | Consideration | One free redraw of one unselected card per draft |
| S1 | Vital Frame | +10% max vitality |
| S2 | Recovery Cycle | +0.25 vitality per second |
| S3 | Plated Frame | +1 flat damage guard |
| S4 | Reinforced Frame | +10% max vitality |
| S5 | Glancing Impact | -10% hostile projectile damage |
| S6 | Failsafe Shell | 1 s immunity after damage, 30 s cooldown. Five ranks, +0.25 s each up to 2 s |
| C1 | Assimilation Reserve | +5% EXP gain |
| C2 | Collection Reach | +10% EXP and NVN collection radius |
| C3 | Light Frame | +5% movement speed |
| C4 | Experience Reserve | +5% EXP gain |
| C5 | Crystal Transit | +20% pickup travel speed |
| C6 | Collection Pulse | Every 30 s, attract all EXP and NVN on the field |

### T24 roster [APPROVED — the Administrator, Nov 4; capstones provisional (D16); BUILT T25a/T25b; NVN roots T25c; DRN root and Low Drain T31]
Replaces the legacy tables above when T25 ships (§9 "T24 tree overhaul"). **Build status (T25b, Nov 4):** every row below has its effect in game except the six NVN roots (O-41; open questions D24 in `docs/tasks/master-plan.md`) and DRN Low Drain (no perimeter drain exists until DRN's enhanced perimeter is built). **Update:** five NVN roots built in T25c; the DRN root and Low Drain built in T31 (Nov 7). SWP Support Yield and Starting Reserve are built but act only once SWP costs NVN and runs start below full NVN. Interpretations made while building the capstones and new nodes: D25. Slots: Root, PWR1–4, GEN1–4, AUX1–4 (4 = mastery), Capstone. "From" cites the legacy code; merged values are the sums of the old nodes; "new" nodes have no legacy source (approved, D17).

### BMR
| Slot | Node | Effect | From |
| :---- | :---- | :---- | :---- |
| Root | NVN Activation | Unlocks BMR's NVN-enabled form (§6 BMR NVN/fan refinements, O-41). | new |
| PWR1 | Dense Rounds | +15% BMR damage | A1 |
| PWR2 | Broad Rounds | +25% projectile width | B2+B4 merged |
| PWR3 | Impact Mass | +15% BMR damage | A4 |
| PWR4 | Penetrator | +20% damage on hits after the first pierce | A6 |
| GEN1 | Cycle Rate | -5% firing interval | B3 |
| GEN2 | Piercing Thought | +1 pierce (stacks with milestones) | A3 |
| GEN3 | Rapid Cycling | -5% firing interval | B5 |
| GEN4 | Ricochet Lattice | After exhausting pierce, an original round ricochets once to a nearby enemy for 35% damage. Short Division children cannot ricochet. | P |
| AUX1 | Long Barrel | +15% travel range | B1 |
| AUX2 | Muzzle Energy | +15% projectile speed | A2 |
| AUX3 | Throughput | +10% projectile speed | A5 |
| AUX4 | Extended Ballistics | +20% travel range | B6 |
| Capstone | Materiel Breach | A round that has exhausted its pierce keeps flying to its full range at 50% damage, hitting each enemy at most once. Short Division children and ricochets are excluded. | new |

### SLC
| Slot | Node | Effect | From |
| :---- | :---- | :---- | :---- |
| Root | NVN Activation | DSH becomes SLC (§6 SLC/DSH, O-41). No free ownership (D19). | new |
| PWR1 | Arrival Force | +15% explosion damage | A1 |
| PWR2 | Blast Envelope | +20% explosion radius | A2+A5 merged |
| PWR3 | Cutting Edge | +35% route damage | A3+B6 merged |
| PWR4 | Terminal Force | +35% explosion damage | A4+A6 merged |
| GEN1 | Long Vector | +10% travel range | B1 |
| GEN2 | Wider Cut | +10% route width | B3 |
| GEN3 | Far Reach | +15% travel range | B4 |
| GEN4 | Return Vector | After arriving, briefly offers a free return along the same route for 25% route damage. No explosion, refunds or Legion. Obeys ring and Interdict. | P |
| AUX1 | Quick Recovery | -5% charge cooldown | B2 |
| AUX2 | Lean Vector | -10% SLC NVN cost | new |
| AUX3 | Recovery Rate | -5% charge cooldown | B5 |
| AUX4 | Phase Arrival | 0.4 s damage immunity after each arrival | new |
| Capstone | Vector Seam | Each arrival leaves its route as a seam for 2 s. An enemy crossing a seam takes 50% route damage, once per seam. At most 3 seams exist; the oldest is replaced. | new |

### SWP
| Slot | Node | Effect | From |
| :---- | :---- | :---- | :---- |
| Root | NVN Activation | Unlocks enhanced SWP (D11/T27: 25 NVN, ×2 explosions; held until T24). | new |
| PWR1 | Warhead | +15% missile damage | A1 Beam Energy remapped |
| PWR2 | Blast Shaping | +10% missile blast radius | B2 Orbital Yield remapped |
| PWR3 | Focused Warhead | +35% missile damage | A4+A6 merged |
| PWR4 | Scorch Trace | Each impact leaves burning ground for 1 s totaling 15% damage. Recasts refresh rather than stack. | P Ion Trace remapped |
| GEN1 | Fast Alignment | -5% cooldown | A2 |
| GEN2 | Long Meridian | +25% cast range | A3+B1 merged |
| GEN3 | Rapid Retargeting | -5% cooldown | A5 |
| GEN4 | Second Rack | +4 missiles per salvo | new |
| AUX1 | Fast Return | -10% missile return time | new |
| AUX2 | Far Incision | +15% maximum footprint radius | B4 remapped |
| AUX3 | Support Yield | -10% SWP NVN cost | B5 remapped |
| AUX4 | Wide Bracket | +20% maximum footprint radius | new |
| Capstone | Cluster Warheads | Each missile impact scatters 3 bomblets inside its blast radius, each 25% damage with blast 6. Bomblets share the missile pool and shot limit. | new |

Removed (refunded): B3 Aligned Support (tied to deprecated Automation); B6 Sustained Output (manual + automatic damage; Automation deprecated).

### NAM
| Slot | Node | Effect | From |
| :---- | :---- | :---- | :---- |
| Root | NVN Activation | Unlocks NAM's NVN-enhanced form: siphon and fuel-scaled explosion (§6 NAM, O-37). | new |
| PWR1 | Collapse Force | +15% explosion damage | A1 |
| PWR2 | Core Pressure | +35% explosion damage | A4+A6 merged |
| PWR3 | Dense Core | +20% fuel-to-damage scaling | A2+A5 remapped |
| PWR4 | Tidal Wake | The explosion emits a shockwave reaching 25% past the pull radius for 20% explosion damage. | P remapped |
| GEN1 | Pull Field | +10% pull radius | B1 Capture Field remapped |
| GEN2 | Persistent Pull | +0.15 s pull duration | B3 |
| GEN3 | Expanded Horizon | +10% pull radius | B4 remapped |
| GEN4 | Deep Siphon | +15% siphon rate | B6 Deep Capture remapped |
| AUX1 | Quick Deployment | -5% cooldown | A3 |
| AUX2 | Long Throw | +15% throw range | B2 |
| AUX3 | Support Recovery | -5% cooldown | B5 remapped |
| AUX4 | Clean Burn | -10% NAM NVN cost | new |
| Capstone | Event Horizon | After the explosion, the core keeps pulling for 2 s at 50% strength (no damage, no siphon). Outside OVR rules unchanged. | new |

### DRN
| Slot | Node | Effect | From |
| :---- | :---- | :---- | :---- |
| Root | NVN Activation | Unlocks DRN's NVN-enabled active perimeter (§6 DRN, O-41): 20 NVN + 4 NVN/s, toggled (T31). | new |
| PWR1 | Sniper Energy | +15% sniper damage | A1 |
| PWR2 | Wall Energy | +15% perimeter laser damage | B1 |
| PWR3 | Heavy Payload | +15% sniper and laser damage | A4+B4 merged |
| PWR4 | Longshot Array | +20% sniper and laser damage | A6+B6 merged |
| GEN1 | Quick Shot | -5% sniper interval | A3 |
| GEN2 | Orbit Radius | +10% perimeter radius | B2 |
| GEN3 | Rapid Acquisition | -5% sniper interval | A5 |
| GEN4 | Convergent Orbit | When the perimeter ends, drones sweep inward for one closing pulse at 35% damage. Once per activation. | P |
| AUX1 | Long Sight | +15% sniper search range | A2 |
| AUX2 | Deploy Again | -5% perimeter cooldown | B3 |
| AUX3 | Low Drain | -10% perimeter NVN drain | new |
| AUX4 | Persistent Array | +15% perimeter duration | new |
| Capstone | Kill Box | While the active perimeter is up, enemies inside it take +25% damage from every weapon. | new |

Removed (refunded): B5 Micro Energy (micro-drone ring is deprecated Automation).

### CLR
| Slot | Node | Effect | From |
| :---- | :---- | :---- | :---- |
| Root | NVN Activation | Unlocks CLR's NVN-enabled form (destroys external NVN, §6 CLR, O-41). | new |
| PWR1 | Rupture Energy | +15% damage | A1 |
| PWR2 | Release Energy | +10% damage | B3 |
| PWR3 | Pressure Gain | +35% damage | A4+A6 merged |
| PWR4 | Pressure Lance | A full-charge cast also fires a narrow lance 25% past the fan reach for 25% damage. | P |
| GEN1 | Long Rupture | +15% reach | B1 |
| GEN2 | Wide Rupture | +10% fan angle | B2 |
| GEN3 | Far Rupture | +15% reach | B4 |
| GEN4 | Broad Front | +10% fan angle and +10% reach | B5 remapped |
| AUX1 | Ready Rupture | -5% cooldown (not charge time) | A3 |
| AUX2 | Shield Pressure | +15% shield-fracture pressure | A2 |
| AUX3 | Fracture Gain | +15% shield-fracture pressure | A5 |
| AUX4 | Projection Mastery | +20% damage to shielded enemies | B6 remapped |
| Capstone | Overpressure | A shield broken by CLR stays broken for 3 s, and its enemy takes +30% damage from every weapon for those 3 s. | new |

### Utility additions
| Code | Node | Effect | Cost |
| :---- | :---- | :---- | :---- |
| Root | Overdrive | Utility root: makes the OVR card eligible in drafts; it does not grant OVR. Every utility node needs it. | 10 |
| N1 | Starting Reserve | Start each run with +10% of NVN capacity per rank (10 ranks, up to 100%) | 3 (+2 per extra rank) |
| N2 | Passive Recovery | +0.1 NVN per second per rank (5 ranks) | 3 (+2 per extra rank) |
| N3 | Active Recovery | +5% NVN per pickup per rank (5 ranks); needs N1 or N2 | 8 (+2 per extra rank) |
| Capstone | Second Wind | Once per run, lethal damage leaves 1 VIT and 2 s of immunity. Needs D6, S6 and C6. | 60 |

Drafting, Survival and Collection (D1–D6, S1–S6, C1–C6) keep the effects, costs, ranks and links in the Utility table above; their foundations now also need the root.
