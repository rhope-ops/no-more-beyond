# No More Beyond: Game Design Document
*Rebuilt October 29, 2026 from the legacy Design Review (revision 35 baseline), then audited against the v37 code the same day (Section 18). The legacy document is preserved in Archive / v35 on Drive. This file in the repository is now the master copy.*

## How to use this document
This is the single source of truth for how the game works. It owns gameplay rules, systems, presentation and technical policy. The Card Editor owns card names, card text and per-rank values; this document describes what each card family is allowed to do, not the exact numbers on each card.
Every rule carries a status tag so that design decisions and code never get confused:

> * **[BUILT]** Implemented in the code (verified against v37).
> * **[APPROVED]** Decided and approved, but not yet in the game.
> * **[OPEN]** Needs a decision, tuning or review. Numbers marked provisional belong here.

Statuses were verified against the v37 code on October 29, 2026. Section 18 lists what changed and why; Section 17 lists what still needs a decision.

## 1. Vision
No More Beyond is a browser-based isometric twin-stick survival roguelike about carving controllable space through an immense swarm of alien self-replicating machines. **[BUILT]**
The player is a small, lithe armored humanoid machine. The enemies are angular, diamond-like von Neumann probes with no legs, visually foreign to the barren world they emerge from. Movement pressure takes its cue from the original Geometry Wars: the player reads trajectories, preserves escape routes and chooses when to cut through danger. Each weapon is a different way of controlling space and breaking formations, and automatic support never replaces the value of a deliberate manual cast.

### Design pillars
> 1. **Overwhelming scale.** An enormous living swarm, progressively revealed by the camera. The swarm must *feel* overwhelming at 20k to 45k enemies; raw count above that is not the goal. **[OPEN]** Swarm readability: at wide zoom, heavy overlap and tiny on-screen size make the population read as noise rather than a swarm.
> 2. **Readable decisions.** Recognizable enemy families, useful weapon counters and previews that show the true result.
> 3. **Earned escalation.** Early power spikes, a pressured middle, then rare transformations that can break the baseline.
> 4. **Alien mystery.** A natural-looking landing site gradually revealed as an enigmatic machine structure.
> 5. **Consistent presentation.** Crisp tactical teal optics, dark probes, a quiet pale surface and intense synth music.
> 6. **FPS first.** Every new weapon, item, enemy, effect or object is optimized before it ships. Decorative cost is cut before playability is.

When two goals conflict, pillar 6 wins.

## 2. Run structure
### Between runs
The start screen offers New Game, Skills, History and Leaderboard, and Settings. Echoes earned in runs buy permanent nodes in the Skills tree. Skills, Echoes, settings and run history (last 50 runs, top 10 by kills) save in the browser. **[BUILT]**

### The run, minute by minute
| When | What happens | Status |
| :---- | :---- | :---- |
| 0:00 | The player arrives at extreme speed, tracing a visible arc across the sky. The impact shudders the ground and one nearby Spire rises and cracks open over about 2 to 3 seconds. | BUILT |
| Opening | The player starts at LVL 1 with BMR and SLC. The first draft happens only after an earned level-up and normally offers one additional weapon. | BUILT |
| First minute | Competent play reaches LVL 2 to 4. | OPEN (tuning target) |
| Throughout | Fight, collect EXP and NVN, draft upgrades, and use weapon counters to open escape routes. More Spires wake as pressure and kills rise. Later, Mega Spires outside the ring send stronger forces across it. | BUILT |
| Every ~3 min | A boss appears and the soundtrack adds a new intensity tier. | APPROVED (music tier); see Section 17 |
| 10:00 | The Watcher, a command threat, appears. It does not end the run. | BUILT |
| ~12:00 | The camera approaches its widest view and the score and music begin their final crescendo. Exceptional DPS can accelerate the reveal. | BUILT (thresholds OPEN) |
| 14:00 | DISCHARGE IMMINENT appears and pulses faster toward 15:00. The player's body is now a faint silhouette inside its own light. | BUILT |
| 14:30 | The body is fully engulfed in light; only a restrained chevron locator remains. | BUILT |
| 15:00 | A gigantic central Spire rises, levitates and transforms into Indivisible, the final boss. All spawning stops; existing enemies remain. The upgrade bank hides and locks. | BUILT |
| Victory | Defeating Indivisible triggers discharge: the player draws in its energy and ascends obliquely into deep space, destroying the enclosing machine and the remaining swarm. | BUILT |
| Results | Echoes recovered (most prominent), survival time, level, eliminations, damage, peak DPS and a sorted per-weapon damage leaderboard. | BUILT |

All times are simulated run time. The clock slows with the simulation during Chrono aiming and stops while paused, so aiming never advances the victory timer at full speed. **[BUILT]**

### Progression target
A baseline successful run should end around LVL 100. Levels come from kills only. Character level, weapon upgrade rank and permanent node purchases are three separate systems. **[OPEN]** Curve tuning is deferred.

## 3. Controls and Chrono
| Action | Input | Intent |
| :---- | :---- | :---- |
| Move | WASD or arrows | Read the swarm and preserve space. Running without firing is faster. |
| BMR | Hold LMB | Continuous aimed rifle fire. Slows only the player's movement. |
| SLC | Hold Space, release | Aim the route and arrival explosion, release to translate. |
| SWP | Hold RMB, drag a direction, release | Point a full-length orbital sweep. Dragging farther is unnecessary. |
| NAM | Hold Q, release | Preview placement and capture radius, then throw. |
| DRN | Press R | Deploy immediately. No preview, no Chrono. |
| CLR | Double-click LMB, hold second click, release | Interrupt BMR to charge the shield-breaking fan. |
| OVR | O | Time-dilation bubble (Section 6). |
| Upgrade bank | C (rebindable) | Open and drain all banked selections. |
| Damage ledger | Tab | Sorted per-weapon damage and average DPS. |
| Pause / settings | Escape | Change settings without ending the run. |
| Developer pause | Backquote | Freeze the exact field without the pause screen. |
| Diagnostics | F3 | Live performance stats. |

### Chrono (shared manual-cast behavior)
SLC, SWP, NAM and CLR slow the simulation to 12% while aiming or charging. DRN never triggers Chrono. BMR slows the player, not the world. Every preview shows the actual result, not a decorative approximation. **[BUILT]**

## 4. Resources
### Nevenite (NVN)
NVN is the in-run fuel for manual power casts. Destroyed enemies drop NVN pickups alongside EXP; each enemy's NVN value is rolled once and conserved when pickups merge. NVN yield is independent of EXP. **[BUILT]**

> * **Who spends it:** SLC, NAM, CLR and OVR. BMR, SWP and DRN are free.
> * **When it is spent:** once, when a manual activation commits. Cancelled aiming costs nothing. Without enough NVN, the cast does not happen and no cooldown or charge is used. A committed SLC blocked by Interdict still pays.
> * **One payment covers everything the cast generates:** SLC echoes, Legion shadows and Return Vector; NAM multi-core output and Singularity's repeat collapses; CLR follow-ups, Pressure Lance and Culmination.
> * **Refunds:** cooldown refunds never refund NVN. Upgrades that increase potency or geometry never raise the cost.
> * **Collection:** collection radius, pickup speed, Magnet and arena-wide collection apply to both EXP and NVN. XP-gain bonuses apply to EXP only. A full NVN pool keeps pickups on the field rather than destroying them.

Provisional costs **[OPEN]**: SLC 30, CLR 50, NAM 75. OVR readiness threshold 100. These are the live values in v37 (set in `live-interface.js`); older values in `catalog.js` and `nevenite.js` (20 / 35 / 40) are overwritten at startup. Starting capacity and cost reductions live in the Card Editor.

### Experience (EXP)
Every kill issues positive EXP through crystals that may merge while conserving value. Magnetized crystals must always reach a moving player. Enemy EXP value rises with simulated time. There is no catch-up mechanic: fewer kills means less EXP. NAM kills earn normal EXP. **[BUILT]**

### Echoes
Echoes are recovered at the end of a run (including a retired run) and spent on permanent nodes (Section 9). **[BUILT]**

## 5. Weapons
Six weapons, each a different way of controlling space. Every weapon has three upgrade paths (Section 8). Upgrades 3, 6 and 9 grant the milestones listed below. Base values are provisional **[OPEN]** and are listed in Section 15.

| Weapon | Role | NVN | Counters | Automation |
| :---- | :---- | :---- | :---- | :---- |
| BMR, Block Rifle | Sustained aimed fire | No | Basic swarm | None |
| SLC, Slice | Damaging teleport with arrival explosion | Yes | Escape and burst | None |
| SWP, Orbital Sweep | Long orbital incision across the ground | No | Dispersed artillery | Legendary after upgrade 10 |
| NAM, Nevenium Attractor Module | Gravity well that captures then collapses | Yes | Dense Conclaves | None |
| DRN, Drone Array | Passive sniper plus orbiting laser wall | No | Skitters and Darts | Legendary after upgrade 10 |
| CLR, Concurrent Limit Removal | Charged shield-breaking fan | Yes | Bulwark shields | None |

### BMR, Block Rifle [BUILT]
Hold LMB for sustained aimed fire. Compact rounds leave the visible barrel in the facing direction, and the player keeps a controlled firing pose. Firing slows movement; free running is faster to support run-and-gun play. **Milestones:** the Force path adds +1 pierce at upgrades 3, 6 and 9. Generation and Recurrence paths do not gain pierce.

### SLC, Slice [BUILT]
Available from the start. Hold Space to slow time and preview the narrow damaging route and arrival explosion with phantom figures; release to translate instantly and explode at the destination. **Milestones:** at upgrades 3, 6 and 9, each enemy hit by the destination explosion reduces cooldown by 1%, 2% and 3% respectively. Route hits do not count. The Force path's ranks 3, 6 and 9 each reduce NVN cost by 5% of the starting cost. One charge at base; Long Goodbye adds a second. Charges recover independently.
**Interdict:** blocks SLC at first contact with its aura, spends the cooldown and NVN, and turns the preview red with an X. Legion shadows obey the same obstruction.

### SWP, Orbital Sweep [BUILT]
Hold RMB and drag a direction; release casts the full available path length. An orbital emitter pivots its barrel and sweeps a visible incision across the ground. The preview shows the true maximum path and all branches. Ordinary casts leave no persistent decal. **Milestones:** upgrades 3, 6 and 9 each add one same-path recast (not a wider hitbox).

### NAM, Nevenium Attractor Module [BUILT]
Hold Q to preview placement and capture radius, then throw a sphere that becomes a gravitational distortion, captures eligible enemies and charges for two seconds before collapsing. Damage grows with captured mass; survivors are thrown outward. Bosses resist capture but take collapse damage. All repeat collapses happen at the original position. Shows a bounded sample of intake sprites, hides the ground beneath without hiding the player, and never shows counters or progress bars. **Milestones:** upgrades 3, 6 and 9 each add 0.33 seconds of pull.

### DRN, Drone Array [BUILT]
Three distinct modes. **Passive:** while owned, fires sniper bullets at the highest-health nearby target. **Manual:** press R to deploy drones that orbit the player twice, lasering the terrain beneath them as a moving wall; activation nullifies enemy projectiles for 0.25 seconds. Two seconds per orbit initially. No connecting line between drones. **Automation:** see Section 7. **Milestones:** upgrades 3, 6 and 9 each add one orbit (3, 4, 5 total).

### CLR, Concurrent Limit Removal [BUILT]
Double-click LMB, hold the second click to charge, release a destructive fan. BMR is interrupted while charging. The preview shows full reach, a growing charged inner sector and a step-by-step ticker. The fan starts at 40° and can grow toward a 170° limit. **Milestones:** base full-charge time 1.50 s, reduced to 1.17 s, 0.84 s and exactly 0.50 s at upgrades 3, 6 and 9. Nothing can reduce charge time below 0.50 s.

## 6. OVR, Overdrive Time Dilation [BUILT]
A new ability for rapid repositioning and burst damage inside a time-dilation bubble.

> * The world starts at about 99% slowdown and returns toward real time on a back-loaded curve. The player moves much faster relative to the world.
> * Projectiles fired while moving inherit the player's relative speed until they leave the bubble. Cooldowns keep ticking normally.
> * Base capacity 2.00 seconds, increased by upgrades (the review mockup shows 3.00). Capacity shows in 0.25-second ticks.
> * Recharge takes three times the consumed duration and fills symmetrically.
> * Consumes NVN; readiness threshold 100 NVN (provisional).
> * When the bubble collapses it emits an outward radiant explosion.

Bound to O. **[OPEN]** NVN drain rate and how OVR is acquired (starting kit, draft or permanent node).

## 7. Automation [BUILT]
SWP and DRN each have an Automation card: a separate one-rank Legendary that becomes eligible only after that weapon reaches upgrade 10. It is never granted automatically. BMR, SLC, NAM and CLR have no Automation. Manual and automatic behavior are independent; Automation never consumes manual readiness.

| Automation | Behavior | Damage and geometry |
| :---- | :---- | :---- |
| SWP | Strikes random enemy positions and formations. Recasts and Refraction apply. | 25% source damage; 60% width and length (provisional). |
| DRN | A smaller, permanent ring of micro-drones around the player. | 50% damage, continuous. No 0.25 s projectile nullification. |

**[OPEN]** Additional Automation tiers are deferred to balance review.

## 8. In-run upgrades
### Drafts [BUILT]
> * Each level-up offers three cards by default. Dyson Swarm adds one, Dyson Sphere adds one more and the permanent Possibility node adds one, for a maximum of six.
> * Offers are reshuffled on each new draft, but positions and number-key mapping stay fixed while one draft is open.
> * Weapon affinity: a weapon's offer weight grows 20% per invested upgrade, capped at 3×. Cards show affinity without making offers deterministic.
> * Rarity ladder: Common, Uncommon, Rare, Epic, Legendary, Mythic.
> * Rerolls, banishes and free redraws come from permanent utility nodes.

### Weapon paths [APPROVED]
Each weapon has three independent upgrade paths, each ranked 1 to 10. This split was approved after revision 35 and is not yet in the game.

| Path | Improves | Never includes |
| :---- | :---- | :---- |
| Force | Damage, width and length | Count or speed |
| Generation | Projectile or output count | Damage, geometry or cooldown |
| Recurrence | Attack speed (firing interval or cooldown) | Count, damage or geometry |

**Implementation model** (`GAME.paths` in `catalog.js`): each weapon tracks three independent ranks. Force raises damage, reach and width (+20% / +4.5% / +5% per rarity unit). Generation raises count (BMR rounds up to 8, NAM cores up to 12, DRN drones up to 24, CLR ruptures up to 12). Recurrence shortens the cycle (×0.94 per rarity unit, floored per weapon). Rarity scales every gain; rank 10 is a capstone at triple strength. These rates carry over from the pre-split code.

| Weapon | Force milestones (3/6/9) | Generation milestones | Recurrence milestones | Rank-10 Legendary |
| :---- | :---- | :---- | :---- | :---- |
| BMR | +1 pierce each | — | Extra round every 20 / 12 / 8 rounds | none named (Short Division keeps the time gate) |
| SLC | NVN cost −5% of base each | not offered yet | Destination refund 1% / 2% / 3% per enemy | Generation → Long Goodbye |
| SWP | — | Same-path recasts 1 / 2 / 3 (not offered yet) | Store 2 / 3 / 4 manual charges | Generation → Refraction |
| NAM | — | — | +0.33 s pull each | Force → Event Horizon; Generation → Tidal Lock |
| DRN | — | — | 3 / 4 / 5 orbits | Generation → Diffraction |
| CLR | — | — | Full charge 1.17 / 0.84 / 0.50 s | Force → Delta P |

Completing a path to rank 10 unlocks that path's Legendary as a separate card. Owning all three of a weapon's path Legendaries at max rank unlocks the weapon's Mythic. Exception: BMR's Mythic requires two specific Legendaries. Automation never counts toward a Mythic.

### Universal families [BUILT]
| Family | Effect |
| :---- | :---- |
| Precision | Critical chance and critical damage for all weapons. Base crit chance 5% (provisional). |
| Accumulation | EXP and NVN collection radius only. After five upgrades a Legendary doubling radius becomes eligible; the next upgrade grants arena-wide collection. |
| Assimilation | EXP gain only. |
| Vitality | Maximum health and regeneration. |
| Plating | Percentage mitigation and flat damage reduction. |
| Mobility | Player speed only. |
| Precognition | Better rarity weights; ten upgrades. |
| Convergence | All-weapon percentage damage, available after an ordinary family is mastered. |
| Nevenite Recovery | Improves NVN recovery. |

### Legendaries
| Weapon | Card | Ranks | Effect |
| :---- | :---- | :---- | :---- |
| BMR | Short Division | 3 | On a projectile's first enemy hit, it fractures into children: 2 at 25%, 3 at 50% or 5 at 75% of the parent's damage at ranks 1 to 3. Children split for 0, 1 or 2 further generations using the same rule. Each projectile fractures once; descendants skip targets their ancestors hit. Adds no pierce. |
| SLC | Long Goodbye | 1 | Doubles SLC range and grants a second charge. |
| SLC | Terminal Bloom | 1 | +5% SLC damage per enemy inside the destination explosion. |
| SWP | Refraction | 3 | 3, 5 or 7 total paths in a narrow arc. Extra paths deal 33.3%, 66.6% or 100% damage. All paths preview. Applies to Automation. |
| NAM | Event Horizon | 2 | Rank 1 doubles NAM radius; rank 2 triples it (replacing, not stacking with, rank 1). |
| NAM | Tidal Lock | 1 | Captures hostile projectiles; each adds 1% to NAM size and damage. |
| DRN | Diffraction | 2 | Rank 1 nullifies, rank 2 reflects, hostile projectiles anywhere inside the orbit of both manual drones and micro-drones. Passive sniper mode creates no area. |
| CLR | Delta P | 1 | Breaking a shield transfers fracture pressure into nearby shields and exposed units. |
| Universal | Dyson Swarm | 1 | +1 card choice for the run. |

**[OPEN]** Several weapons need additional Legendaries so that each path has one. Proposals live in the Card Editor.

**NAM Automation is removed** (decided October 29, 2026): NAM is manual only and has no Automation card. Section 7's NAM row is retired.

### Mythics
| Weapon | Mythic | Transformation |
| :---- | :---- | :---- |
| BMR | Postcognition | A slightly offset ghost rifle replays your actual shots toward previous cursor directions after 0.33 s, each at 100% source damage. |
| SLC | Legion | Every manual SLC releases twelve shadows in random directions, each exploding with full upgraded arrival power. |
| SWP | Sunshard | Replaces Refraction's 7 paths with 12 paths at 100% damage, and doubles maximum range and damage. Recasts remain. |
| NAM | Singularity | A core survives three collapses at the same position, expanding between detonations. NAM damage doubles. |
| DRN | Lightcrown | Three concentric drone formations, tripled drone count and doubled damage (provisional). |
| CLR | Culmination | CLR executes three times per cast. |
| Universal | Dyson Sphere | Requires Dyson Swarm. +1 further card choice. |

## 9. Permanent progression [BUILT]
96 permanent nodes bought with Echoes, displayed as a seven-sector astral diagram around a central Echo hub: six weapon sectors and one utility sector. Large translucent weapon symbols sit behind each sector over restrained stars and nebula. The view supports cursor-centered zoom, drag to pan, fit-all, sector focus and keyboard navigation, with a fixed node inspector.

### Rules
> * A weapon node improves only its own weapon. No cross-weapon dependencies, and nodes never unlock weapons, Automation, Legendaries or Mythics.
> * Each weapon has two routes (A and B). Each route is three foundations, two specializations and one mastery, converging on one shared apex. Either route unlocks the apex.
> * Links: A4 needs A1 and A2; A5 needs A2 and A3; A6 needs A4 and A5. Route B mirrors this. The apex needs A6 or B6.
> * Costs: foundation 3, specialization 8, mastery 15, apex 30 Echoes. One route plus apex costs 70; the second route adds 40. Additional ranks cost 2 more than the previous rank. Possibility costs 8.
> * Same-kind percentages add within a stat bucket. Reset refunds actual investment.
> * Selecting an apex highlights the cheapest valid route.

Full node roster: Appendix A. Values are initial and subject to the balance pass **[OPEN]**.

## 10. World and Spires [BUILT]
### The Enclosing Machine
The arena is a very large enclosed circle. At first it looks natural: barren, pale, decaying lunar terrain. As the camera pulls back, repeating plates, channels and immense ring geometry reveal an alien construction. Art direction fuses the Ashen Relic and Obsidian Array looks.

> * The ring keeps the player inside and stops friendly projectiles.
> * Terrain has relief but never falsely implies blocked movement.
> * Space outside the ring is visible: jagged shelves, erosion and large geological forms.
> * The main surface stays quiet and high-contrast against dark enemies. No isolated hex tiles or busy decorative circles.

### Spires
> * Spires are real isometric structures with height, depth and openings, not flat decals. Most begin buried; waking Spires rise, fracture and pour probes out of real openings.
> * Each normal Spire spawns exactly three types: the basic enemy plus the two families that best counter the player's current upgrades. Colored tips show its roster.
> * Spires are indestructible, show no health bars and take no combat damage. Normal Spires shrink slightly as more of them persist.
> * Mega Spires sit outside the ring with a white glow, emit every family and stronger ranks, and send units across the ring. Enemies never appear from empty ground.

**[OPEN]** Spire counter scoring, tie-breaking and whether rosters refresh after later upgrades.

## 11. Enemies
Players should recognize an enemy's role and its counter without reading numbers. Counters are efficient answers, never a requirement to deal damage. No enemy damage numbers are ever shown.

### Families [BUILT]
| Family | Behavior | Best answer |
| :---- | :---- | :---- |
| Shard (basic) | Numerous pursuing probes. Threatening but reactable. | BMR and movement |
| Seer (ranged) | Independent sniper fire with sharp orange or red bullets. | Positioning; DRN passive |
| Conclave (ranged swarm) | Dense clumps firing synchronized pulses. | NAM |
| Bulwark (shield) | Directional shield protecting the bearer and units behind it. Wears down under sustained damage. | CLR, or flanking |
| Skitter (speed) | Zig-zags toward the player. | DRN laser wall |
| Dart (speed swarm) | Fast encircling rush from many angles. | DRN laser wall |
| Battery (artillery) | Small dispersed groups (2 to 3, growing) firing telegraphed missiles. | SWP |

**Artillery telegraphs [APPROVED]:** impact zones are distinctly red hexagonal cells with a smooth progress fill and a small central triangle. Neighboring incoming impacts tessellate into larger movement-denial shapes. Damage tests match the hexagons exactly.
**Enemy art [APPROVED]:** replace placeholder sprites with original geometric probe designs, three candidates per type from least to most corrupted. Rising angular complexity signals rank. Silhouettes must stay readable at swarm scale. Artillery fires missiles; other ranged units fire laser-like rounds.

### Ranks [BUILT]
Standard, Numeral, Innumeral, Prime. Indivisible is the final-boss tier.

> * **Numeral:** stronger, 4× health, somewhat resistant to its normal counter. Unlocks only after rolling DPS stays at or above 5,000 for 10 consecutive simulated seconds. Then spawns at 2.5%, plus 1 point per doubling of sustained DPS, capped at 7% (provisional).
> * **Innumeral:** telegraphed, delayed evasions and committed choices. Never perfect dodges. Population cap of 16 (provisional).
> * **Prime:** layered defenses, combined auras and an escort of 16 to 48 mostly aura-free Numerals.
> * Innumeral and Prime deaths shatter into large fragments with a red explosion.
> * Giants appear as the view widens; size alone is not a rank.

### Auras (Command Fields) [BUILT]
| Aura | Effect |
| :---- | :---- |
| Anchor | Inhibits player mobility. |
| Frenzy | Enhances nearby enemies. |
| Sanctum | Protection and recovery. Must fracture under sustained fire. |
| Null | Suppresses one weapon. Must fracture under sustained fire. |
| Interdict | Blocks SLC. Prime and Indivisible only. |

Auras are sparse problems, not a blanket. At most two ordinary aura sources alive at once. Same-type fields do not stack endlessly. Bosses may combine several.

### Bosses [BUILT]
| Boss | Attack identity |
| :---- | :---- |
| Breaker | Locks a crimson charge lane before lunging. |
| Crown | Annular siege blasts and radial emitters. |
| Weaver | Probe replication and converging crimson faultlines. |
| The Watcher | Ten-minute command threat. Does not end the run. |

Up to four boss entities can exist at once.

### Indivisible, the final boss [BUILT]
> * Its shield resists the player's most-upgraded weapon most and the least-upgraded weapon least. CLR resistance is fixed at 50%.
> * Breaking the shield opens a vulnerability window taking 3× damage.
> * Always has Interdict plus zero to three random additional auras.

**[OPEN]** Shield values, tie-breaking, vulnerability duration, attacks and clock behavior during the fight.

## 12. Powerups [BUILT]
| Pickup | Effect | Duration |
| :---- | :---- | :---- |
| Mending | Regenerate 3% max vitality per second | 8 s |
| Overcharge | Double damage | 10 s |
| Magnet | Attract all EXP and NVN until collected | Instant |
| Reactor Surge | Double manual recharge speed | 6 s |

Uncommon, sporadic drops starting around 48 seconds, with long random gaps and at most four on the field. Refreshing a buff never stacks multiplicatively. Icons stay visible as the camera widens. **[OPEN]** Whether Reactor Surge stays.

## 13. Presentation
### Art direction [BUILT]
Weathered alien machinery on quiet pale lunar ground, dark angular probes and intense accumulated player light. The Falling Frontier overlay is the tactical reference: transparent teal and blue interiors, thick crisp vector edges, restrained local bloom, precise geometry. The player is a small humanoid with a restrained chevron and an energy glow that starts at the first EXP pickup and grows through the run.

### Camera [BUILT]
Camera distance follows simulated time, real visible population and exceptional DPS. It starts close enough to recognize shapes; each wider stage must reveal real threat, not empty ground. Widest dramatic view near 12:00. **[OPEN]** Exact thresholds.

### HUD [BUILT, pending mockup comparison]
The approved Best HUD Proposal is the visual reference, and the game must be compared against it directly rather than approximated.

> * Mirrored NVN and VIT arcs around the player, with LVL above VIT and SLC below VIT. Shield overlay, cost wedges and radially aligned readiness labels.
> * OVR occupies the southern arc between NVN and VIT, draining from both ends, in ethereal blue and gunmetal. The slowdown percentage sits above the arc (without the word "slow"), and its center aligns exactly with the OVR countdown/RDY row. No layout jump between countdown and RDY. The bubble stays outside the HUD bars.
> * Readiness notices: when an owned skill becomes usable, its abbreviation plus RDY (for example NAM RDY) flashes near the NVN arc. Newest first; each fades after about 2.25 s (selectable 1.5 to 3 s). Labels stay faint below cost and flash when affordable.
> * Keep the bottom skill bar.
> * Top right: actual-damage DPS with MEGA, GIGA, TERA tier names (powers of 1,000), smoothed with a 0.15 to 0.25 s rise and 0.5 to 0.75 s fall. Small FPS counter.
> * Arc tracks are visible immediately, keep minimum on-screen stroke and text sizes, and grow more opaque as the camera zooms out.
> * Review three states: healthy, low VIT and shielded.

### Cards [BUILT]
> * The approved Xenoform Relic card treatment is the design reference.
> * Each card has detailed minimalist vector art showing its specific mechanic.
> * Card backgrounds use the Recursive Fractal Animation: a static recursive triangular fractal whose complexity scales with rarity.
> * Fixed positions for heading, rarity, metrics, affinity and footer regardless of text length. INTEGRATE and its number key top right.
> * Three before-and-after stats, plus a fourth row when a milestone is earned. The exact rank transition appears in the family line. Never replace concrete numbers with vague summaries.
> * Hover shows a perceptible glass sheen lightly tinted by rarity, plus a restrained techno-grid bloom.
> * Complete descriptions never clip.
> * **[APPROVED] Card subtitle.** One short line per card (the same on every rank) sits directly under the card name with a very small gap. Card text stays below the stat rows' divider, above the flavor. A card with no subtitle closes the space so it looks as it does today. Edited in the Card Editor as "Card subtitle"; not yet shown in the game.
> * **[APPROVED] Stat area.** The stat block always reserves room for three rows with equal space above the first row and below the last; a fourth or fifth row tightens the spacing instead of moving the divider down.

### Title screen [BUILT]
Typography is NMB / Barlow Semi Condensed, all caps, and sets the style for every menu. The Recursive Fractal Animation plays subtly behind the period in "NO MORE BEYOND." at common-card rotation speed. Reduce the gap before the second title line by about one third. Keep the continuous rotating square-in-square motif.

### Effects [BUILT]
Manual effects must be weighty, distinct and geometrically identical to their previews and collisions. Use cached stamps, bounded bloom and cheap distant detail. No generic opaque circles, leftover rectangular decals or per-enemy damage text.

## 14. Audio
### Weapon sound [BUILT]
A cohesive technological identity with weight that does not become tiring. BMR keeps its sharp attack, impact noise and low-frequency body; harmonics stay quiet supporting layers. SWP should feel devastating. SLC, NAM, DRN and CLR get distinct charge, release and impact cues. Keep caching, loudness control and voice budgets.

### Soundtrack [OPEN: playback system BUILT, score not delivered]
> * An original, long, evolving electronic score: dark synthwave intensity, driving trance momentum and drum-and-bass energy, with a hesitant opening and strong melodic and rhythmic variation.
> * Reference listening: Carpenter Brut, Sean Tyas, Matrix & Futurebound and Ilan Bluestone. Never copy existing compositions.
> * A new intensity tier joins with each boss appearance (about every 3 minutes), peaking at the 15:00 final boss. Use stems, transitions and event-driven layering so the player never hears a short loop.
> * During pause and card selection, a muted compatible loop continues. This replaces the old rule that music stops when paused.
> * The prototype "The Last Circuit" (128 BPM) is not approved and does not constrain the new direction.
> * v37 already has tiered playback (`ring.js`) using six placeholder tracks in `audio/` plus a boss stinger (`convergence-art.js`). The original score replaces those files; the playback system can stay.

**[OPEN]** Skill-tree node audio: a sharp metallic tick on hover, fuller confirmation on purchase and a stronger keystone variant.

## 15. Performance and tuning
### Policy [BUILT]
Aim for 60+ FPS on capable hardware. Optimize every new feature before it ships. When frames drop: reduce decorative load first, then internal resolution, then the new-spawn budget. Never despawn existing enemies. No invisible artificial swarm is ever injected.

**[OPEN: deferred]** The code's fallback order does not match this policy: `adaptive-swarm.js` trims cosmetics, then cuts the population limit directly; internal resolution is not part of that loop. Revisit after the real-device benchmark (plan step 3).

### Swarm density setting [BUILT]
| Mode | Ceiling |
| :---- | :---- |
| Auto (default) | Learns from real combat. Starts at 45k on WebGL or 30k on Canvas and grows toward 60k with sustained headroom. |
| Standard | 45k ceiling with protection. |
| Extended | 60k ceiling with protection. |

Adaptive controller (provisional): five-second windows; grow by 2,500 after 20 seconds of headroom at normal speed; hold 30 seconds after a reduction; 10k floor; each reduction cuts 15% of the current limit, rounded up to the next multiple of 2,500 (about 6% at 40k, 25% at 10k). Pauses, hidden tabs and Chrono never authorize growth.

### Base weapon values [OPEN: pre-balance]
Starting values only; the weapons are not balanced. One balance pass happens after every weapon and all three upgrade paths are implemented. Until then, change these only to match the design doc or Card Editor.

| Weapon | Damage | Geometry | Cycle |
| :---- | :---- | :---- | :---- |
| BMR | 32 per round | 1 round, 1 pierce, 8-round limit | 0.085 s |
| SLC | 470 route, 280 blast | 300 reach, 5 half-width, 85 blast radius | 5 s |
| SWP | 460 | 420 length, 14 half-width | 9 s |
| NAM | 18 + 8 × mass^0.5 × 1.8 | 260 throw, 110 capture | 14 s |
| DRN | 42 laser (sniper TBD) | 190 reach, 5 half-width | 14 s |
| CLR | 640 full charge | 360 reach, 40° arc | 9 s |

### Geometry limits
| System | Limit |
| :---- | :---- |
| BMR projectiles | 8 |
| SWP activations | 12 |
| NAM cores per volley | 12 |
| DRN drones and orbit effects | 24 |
| CLR aftershocks | 12 |
| SLC range / arrival radius | 780 / 220 |
| NAM throw / radius | 520 / 280 before Event Horizon |
| SWP range | 920 |
| CLR range / arc | 850 / 170° |

### Engine budgets
| Budget | Limit |
| :---- | :---- |
| Enemy capacity | 60,000 |
| Friendly / hostile projectiles | 1,600 / 1,800 |
| Short Division fracture queue / emissions per tick | 1,600 / 120 |
| EXP sprites after merging | 768 |
| Particles | 180 |
| Concurrent NAM cores | 32 |
| Sweep effects / delayed cast jobs | 48 / 64 |
| NAM intake sprites / rifle echoes | 128 / 128 |
| Artillery shells / SLC shadows | 32 / 64 |
| Plate debris / death cleanups per frame | 36 / 768 |

Budgets are safety limits, not power ceilings. If a budget ever visibly reduces gameplay output, it must be disclosed and reviewed rather than silently dropping damage.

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

## 16. Removed ideas
Hybrid cards are excluded from the game and kept only for reference: Vector Rail (BMR + SLC), Event Gate (NAM + CLR), Orbital Cage (SWP + DRN) and Tidal Shear (NAM + SWP).

## 17. Open questions and conflicts
Each needs a decision. Items 1–12 came from consolidating the legacy document; 13–17 came from the v37 code audit.

> 1. **BMR or BLK.** The design and Card Editor use BMR; the code and the in-game menu use BLK. Pick one code.
> 2. **Enemy size.** The player was specified as smaller than ordinary enemies, but the newer art direction says the smallest probes are about half the player's size.
> 3. **Boss cadence.** The soundtrack plan assumes a boss about every 3 minutes, while the boss section describes three archetypes plus the 10-minute Watcher without a schedule.
> 4. **OVR.** NVN drain rate and how the player acquires it. (Input binding is settled: O.)
> 5. **HUD labels.** The meaning of the LVL arc versus EXP needs confirming against the approved mockup.
> 6. **Card count.** The visual review has 61 designs (44 active, 17 catalog-only); the revision 34 checks cover 45 card definitions. The Card Editor snapshot in v37 has 62.
> 7. **Missing Legendaries.** Each weapon needs one Legendary per path under the new three-path system.
> 8. **BMR Mythic.** Which two Legendaries it requires.
> 9. **Spire rosters.** Counter scoring, ties and refresh behavior.
> 10. **Indivisible tuning.** Shield values, vulnerability window, attacks.
> 11. **Balance.** Level curve, camera thresholds, crit, Automation tiers, geometry budgets.
> 12. *Removed October 29, 2026 (6 FPS report withdrawn). Number kept so later item numbers stay stable.*
> 13. **Postcognition values.** This document says 0.33 s delay at 100% damage; the code and in-game card say 0.35 s at 150% for both rifles. **Decided:** the design doc and Card Editor override the code; the code changes to match.
> 14. **Card text vs card behavior.** In-game card text comes from a Card Editor snapshot written for the three-path system (Force / Generation / Recurrence), but gameplay still runs the two-path system (Force / Multiplicity). **Decided:** build the three-path split in gameplay; wherever code values differ from the design doc or Card Editor, the doc and editor win.
> 15. **SLC charges.** Section 5 previously said two charges; v37 has one at base and a second from Long Goodbye. Corrected in Section 5; confirm that is the intent.
> 16. **Missing art generator.** `card-art.js` says it is generated by `scripts/build-card-art.cjs`, which was not exported from the old environment. Card art can only be edited by hand until it is recovered or rebuilt.
> 17. **Old QA tools.** Several developer test panels only activate on the old environment's host (`terminal.local`) and are inert now. Remove them or re-gate them to `#qa` on any host.

> 18. **SLC Generation values.** The editor defines arrival echoes but no count, damage or delay per rank. Until set, SLC Generation is not offered and Long Goodbye uses the time gate.
> 19. **SWP Generation values.** The editor defines same-path recasts at 3/6/9 and "reduce the interval between recasts" on other ranks, with no interval values. Until set, SWP Generation is not offered, so **SWP recasts are temporarily unavailable**, and Refraction uses the time gate.
> 20. **Secondary path effects without numbers.** Editor text also mentions BMR round speed, NAM core travel speed, DRN sniper projectile speed, CLR rupture delay and SLC echo delay. Not implemented until values exist.
> 21. **Generation and Recurrence stat rows.** Card Editor stat rows are the authoritative per-rank values. Force rows match the game exactly (+20% damage, +5% width, +4.5% reach per rarity unit). Every Generation card's rows still include CYCLE (cooldown), which Section 8 forbids, and every Recurrence card has no rows. Until the editor is updated, the game keeps the old cycle rate (×0.94 per rarity unit) on Recurrence and none on Generation, so Generation cards currently show a count change only.
> 22. **Legendaries no path names.** Short Division and Terminal Bloom are not named by any path's rank 10. They keep the 4:00 time gate.

## 18. Code audit (v37, October 29, 2026)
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

## Appendix A. Permanent node roster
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

### NAM: Collapse / Capture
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

