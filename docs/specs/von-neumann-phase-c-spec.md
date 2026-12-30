# Spec: No More Beyond — Phase C (M4) Solar Ecology, Tall-vs-Wide Scale, Orientation & Intelligence Loop, Systemic Deepening & Phase D Seam

Status: Ready for Administrator Review (2026-12-11 · Fable 5.2 Audited + Thinness Refactor + Intel/Thinking Loop Integrated) · Owner: the Administrator · Updated: 2026-12-11

Companion to canonical spec [`docs/specs/von-neumann-pivot.md`](von-neumann-pivot.md) (`R1`–`R43`, `E1`–`E33`, `D1`–`D24`, `A1`–`A28`) and Phase A.5 spec [`docs/specs/von-neumann-m2-5-expansion-spec.md`](von-neumann-m2-5-expansion-spec.md) (`R44`–`R92`, `E34`–`E95`, `D25`–`D72`, `A29`–`A81`). Audit records: [`docs/reviews/2026-12-11-fable-5-2-phase-c-review.md`](../reviews/2026-12-11-fable-5-2-phase-c-review.md) and [`docs/reviews/2026-12-11-fable-5-2-thinness-audit.md`](../reviews/2026-12-11-fable-5-2-thinness-audit.md). All new identifiers continue cleanly from `R93`, `E96`, `D73`, and `A82`. Unapproved numeric tuning constants remain marked `(REC)` until frozen by the Phase C parity and soak gates.

---

## Goal

Give *No More Beyond* decisive, readable strategic agency, deep session-to-session variety, and zero thin-shell mechanics, built in strict gated waves (`C1`–`C6`) on its own isolated branch after Phase A.5 (`GAME.m25`) merges. Phase C unifies six pillars: (1) **Orientation-First Cycle** (`Orientation -> Introspection -> Accumulation` + **Rolling Spatial Recession**) with **4 concrete Map Directions**, **Binary Tall-vs-Wide Scale (`Swarm` vs. `Condensed`)**, **5 crisp Probe Castes**, **Always-On Adaptation**, and **`Pick 2 of 5` Flexible Drafts**; (2) **Physical Solar Ecology** (**Seeded Sky**, **General Flux Pipeline**, **Modular Relays** with faction-neutral Heliostat Solar Burning, **Flux-Coupled Weather & Mass-Conserving Fault Quakes**, **Cold-as-Cognition**, **Frost & Dawn Rush**, and **Umbra Track Eclipses**); (3) **Sited Trials** (unifying Planet Trials, Precursor Spire, and Dyson Trials) + **Doctrine Priority XP Routing** + **Live Solar-Coupled Dyson & Star-Lifting**; (4) **Active Scouting, Continuous Weighted Intelligence (`0–100%`), Ultra-Minimalist Hivemind "Thinking" Overlay & Intel-Gated Card Matchup Feedback**; (5) **`0.1×` Sim-Step Tactical Event Interrupts** + **8-Axis `Int16Array` Policy Genome** with **Behavioural Plasmids** & **Visible Rival Tells**; and (6) **Bloat Collapses + 5 Phase D (`M5`: *Stellar Ecology & Delegated Minds*) Hooks** built cleanly from day one.

Test plan for `A82`–`A96` and waves `C1`–`C6`: [`phase-c-test-plan.md`](phase-c-test-plan.md).

## Done

On a clean feature branch of `/home/antigravity/rhope-ops/no-more-beyond` (after Phase A.5 merges), all acceptance checks `A82`–`A96` pass with `GAME.m4` flag-off reproducing the pre-Phase-C Golden Hash bit-identically, exact finite mass conservation holds across every window boundary, `scripts/check.sh` exits `CHECK PASS`, and an independent fresh-context subagent review reports `0 MAJOR` findings.

---

## Requirements

### Scope, Feature Flag, Performance Discipline & Bloat Collapses

- **R93. Isolated Phase C Scope, `GAME.m4` Flag, Sector-Level Perf Constraint & Deferrals:**
  - Gate all Phase C additions and M1/M2/M3 refactors strictly behind `GAME.m4` (default `false` until Wave `C6` passes) so flag-off reproduces the upstream Golden Hash bit-identically (`REC`).
  - Phase C lives on its own branch after Phase A.5 (`R44`–`R92`) and adds zero requirements to Phase A.5.
  - **Per-sector / per-hive compute constraint:** To hold combined Phase C sim overhead `<= 0.04 ms/step` mean at `131k–512k` probes (`~0.3 ns/probe`), Phase C **must not** add per-probe hot-loop scans. Flux, shelter distance fields, Regional Coordination Tax, rolling Recession settlement, and continuous `intelPct` integration run over `64×48` sectors, per-hive 5-tier histograms, or staggered index strides (`REC`).
  - **Card visual overhaul deferred (`D73`):** Introspection card art/CSS redesign (`v2.html` `.intro-card`) stays deferred until after Phase A.5 gameplay is merged and playtested.

- **R103. Systemic Bloat & Overlap Collapses (Tightening `R1`–`R102`):**
  - **6 "Relays" -> 1 Modular Relay Structure:** Unify Forward, Heliostat, Capacitor, Route-3 Broadcast, and Lagrange Relays into **one Relay chassis** with selectable/upgradable **Modules** (`Heliostat Mirror`, `Capacitor Bank`, `Signal Amplifier`, `Lagrange Optics`), removing 5 redundant structure types (`REC`).
  - **4 Ground Pickups -> 1 Unified Deposit Primitive:** Unify Wrecks, Slag/Corrupted Salvage, Frost Deposits, and Black-Boxes into **one `Deposit` SoA pool** with bit flags (`FLAG_WRECK`, `FLAG_CORRUPT`, `FLAG_FROST`, `FLAG_BLACKBOX`) so Dawn Rush and Quarantine hauling obey one clean rule (`REC`).
  - **3 XP Halvings -> 1 Terminator Decay:** Remove redundant window-boundary and Volatile Buffer double-halvings; unconsolidated XP decays **once** via the Rolling Terminator crossing (`R98`) (`REC`).
  - **3 Decode Timers -> 1 Sited-Trial Rule (`R104`):** Active Trials, Precursor Spire decoding, and Dyson Trials all execute through one unified Sited-Trial engine.
  - **3 Attention Tools -> Merge Pings into Gaze:** Tap = Priority Ping, Hold = Focal Coherence Gaze (`R47`), sharing one unified Bandwidth + Interrupt throttle.
  - **5 Castes (`Architect` merged into `Logistic`, `Director` Upgraded):** Fold `Architect` choir-helper/build traits into **`Logistic`** (reducing `6×5 = 30` caste/tier cells to `5×5 = 25`), and make **`Director` a mobile `coherenceCapacity` source** that moves the Regional Tax formula in the field and gives `decapitation` a concrete map target (`REC`).
  - **3-Source HUD Attribution Cap:** Cap Drift and Fidelity attribution on the HUD to the **top 3 named sources** (instead of 7+ stacked modifiers) so players can always diagnose why a Probe Mill or Aberration formed.
  - **Freeze Space Extras Until Flux Wiring Lands:** Hold `Feral Reef`, `Rogue Visitor`, and `Lagrange Jammers` (`R77`–`R78`) frozen until `R104` wires Star-Lifting and Dyson Coverage into the General Flux Pipeline.

---

### Four Concrete Map Directions, Binary Tall-vs-Wide Scale & 512k Cap

- **R94. Four Concrete Map Directions + Binary Swarm Scale (`Swarm` vs. `Condensed`) + Always-On Adaptation:**
  - Narrow the 5 Awakening Directions to **4 visible map-action Directions** (`Collection`, `Expansion`, `Aggression`, `Consolidation`) and retire standalone `Improvisation` (migrating saved `improvisation` enums, card tags, and `Erratic`/`Curious` mappings cleanly in `E103`). **Adaptation** (Plasmids `R53`, Phage Sabotage `R53`, Sited Trials `R104`, and Revelations) stays a **natural, always-on emergent layer** across all 4 Directions — amplified by `Bold` Doctrine, cards, environment, and lineage (`Myxococcus`) rather than locked into one Direction or folded into `Consolidation`. Give all 4 Directions concrete map verbs:
    1. **`Collection` (Raw Mass & Dawn Rush):** Unlocks deep quarry seam priority (`R65`), boosts Dawn Frost Deposit sweep speed (`+25%`), and accelerates Mass-Driver Ring construction (Route 2).
    2. **`Expansion` (Scouting, Reach & Claims):** Boosts `Explorer` stealth/intel gain rate (`+35%` `R105`), Relay module reach, Endospore launch cadence, and orbital rock claims (Routes 1 & 2).
    3. **`Aggression` (Force & Disruption):** Boosts combat power, raid priority on rival **Heliostat Relays & Sited Trials**, 3-beam Solar Burning heat rate, and Core conquest (Route 1).
    4. **`Consolidation` (Infrastructure, Solar Independence & Archive Tech):** Boosts Modular Relay / Biofilm / Quarantine build and repair speed (`+35%`), Capacitor charge (`+30%`), **Cold-as-Cognition** Archive efficiency (folding Logistic Archive Interest into the nightside cold bonus on **fresh Archival inflow** only), and earns Exhaustion recovery (`R31`) strictly from completed **repair and fortification work** (no free flat halving) (`REC`).
  - **Binary Swarm Scale (`Swarm` vs. `Condensed`, cutting `Balanced`):** Remove the dominated `Balanced` middle option; mixed armies emerge naturally from the no-split de-condensation rule (`R95`):
    - **`Swarm` (Wide):** Maximizes physical headcount and headcount-scaled map throughput; pays full Regional Coherence Tax and full per-unit solar draw.
    - **`Condensed` (Tall):** Channels replication into **Tier Condensation** (merging lower tiers into `MK-II..MK-V` elites); grants `+0.08` Fidelity (pre-`R28` `soft()`), `-35%` nightside solar draw per unit of mass, `-40%` Drift, half dusk attrition, and Probe Mill resistance — **counterbalanced** by lower headcount-scaled throughput, DPS overkill waste vs. `MK-I` swarms, and **Nightside Thermal Signature** (`R100`) (`REC`).
  - **Lineage Semantics:** Define `Condensed` cleanly for every lineage (for sessile `Mycelia`, `Condensed` thickens anchored conduit nodes/biofilm hubs rather than deleting network links).

- **R95. Tall-vs-Wide Exchange Table, 512k Pool Quotas, Named-Sink Condensation & Regional Coherence Tax:**
  - **Explicit Tall-vs-Wide Exchange Table (`M4`):**

| Mechanic | Scales With | Tall (`Condensed`) vs. Wide (`Swarm`) Tradeoff |
|---|---|---|
| Contact-mining rim slots (`R65`), fog/intel coverage (`R105`), Living Chain length (`R55`), orbital claims | **Physical Headcount** | `Swarm` strips wide veins, saturates scouting, and extends long Chains much faster. |
| Probe HP, cargo capacity, finite mass body | **Merged Mass (`M`)** | Conserved 1:1 on merge; merging carries **mass-weighted HP, cargo, and XP** (zero free heal). |
| Combat DPS | **Tier (`M^0.85` sublinear + overkill waste)** | Single `MK-V` wastes excess shot damage against `MK-I`s; `Swarm` wins sunlit open-field attrition unless countered by AoE/chokes (`REC`). |
| Nightside energy draw & Drift | **Headcount × Regional Tax** | `Condensed` thrives on the nightside and in Umbra Eclipses; `Swarm` needs Heliostats or Vents. |
| Nightside stealth (`R100`) | **Inverse Tier Heat** | `Condensed` elites emit Thermal Signatures visible through fog at night; `Swarm` stays diffuse and cool. |

  - **No-Split De-Condensation:** Switching `Condensed -> Swarm` keeps existing elites at tier while new mass spawns `MK-I`s (producing organic mixed armies and preventing dusk-condense / dawn-split cheese).
  - **Pool-Size-Agnostic `512k` Quotas & Schism Stability (`M6`):**
    - Store `maxProbes` as a **per-run sim constant in the run header** (`65,535`, `131,072`, or `524,288`), independent of host hardware.
    - Split slots **50% equal per-hive reserve** (`floor(0.5 * maxProbes / activeHives)`) + **50% contested global commons**; recompute quotas **only at Orientation**; carve Rogue Schism child slots strictly from its **parent hive** (zero cascade shocks).
  - **Named-Sink Tier Condensation at Cap (`M5`):** Reaching quota triggers Tier Condensation (`100%` mass into hull in `Condensed`; `75%` into hull + **`25%` dropped as Slag Deposit (`FLAG_CORRUPT`)** + `+0.08` Regional Drift in `Swarm`). Zero mass is ever deleted.
  - **Unified Regional Coherence Tax (Phase D Hooks #3 & #4):**
    - Track each hive's canonical army as a **5-tier integer histogram** (`tierCount[5]` per hive + per region) and evaluate closed-form Regional Tax:
      `tax_r = ((massWeightedHeadcount_r / quota_r) / (1 + κ · coherenceCapacity_r))^γ` (`REC`, `γ ≈ 1.35`).
    - `coherenceCapacity_r` sums local Core, Modular Relays, Biofilm hubs, **mobile `Director` probes (`R103`)**, and (in Space) Lagrange Relays with a latency term.
    - Tax penalizes **Energy upkeep and Drift (`λ`) only**; Probe Mills (`R23`, warning) and geographic Rogue Schisms (`R91`, consequence) emerge naturally from sustained regional Drift (Ecotypes reduced to a clean visual/lore layer or cut from Drift).

---

### Orientation-First Cycle, Sharper Drafts & Active Scouting / Thinking Loop

- **R96. Orientation-First Cycle, `Pick 2 of 5` Drafts & Intel-Gated Card Matchups:**
  - Reorder the planetary window cycle to **`Orientation -> Introspection -> Accumulation`** (with **Rolling Spatial Recession** continuous along the terminator):
    1. **`Orientation` (Phase 1):**
       - *Window 1:* All hives commit `(Direction, Scale)` simultaneously from Seeded Sky & starting terrain alone (`E105`).
       - *Windows 2+:* Present the **Orientation Intelligence Brief** built from continuous window-weighted `intelPct` (`R105`): top rival hives' realized Direction/Scale, top 2 visible Genome Tells, predicted next-window pivot, Seeded Sky Umbra Track & Fault Quake forecast, and Frost losses.
    2. **`Introspection` (Phase 2 — Keep `Pick 2 of 5` per Pool):**
       - Keep 3 sequential pools (`Accumulation`, `Hivemind/Memory`, `Blueprint`), `5` offered, **`Pick 2` per pool** (`6` picks/window, preserving build flexibility), with `1` guaranteed single-card Reroll per pool.
       - Rewrite bare `+X%` filler cards to name a concrete map entity or rule change; weight `4` slots modestly to the newly chosen Orientation `(Direction, Scale)` (scaling card bonus with realized activity) and reserve **`1` unweighted off-Direction slot at `+1` rarity** for organic pivots.
       - **Intel-Gated Card Matchup Tags:** Whenever `intelPct >= 50%` on a top rival, offered cards display compact matchup feedback (e.g., `EFFECTIVE VS ECITON (SWARM)` / `INEFFECTIVE VS MELIPONA (CONDENSED)`) computed directly from the rival's scouted Scale, Direction, and visible Genome Tells (`R105`). Low/stale intel (`< 50%`) hides or dims matchup tags with `INTEL INSUFFICIENT` (`REC`).
    3. **`Accumulation` (Phase 3):** Real-time simulation; window boundary handles clean bookkeeping (leveling, quota recomputation, Orientation commit).

- **R105. Continuous Weighted Scouting (`intelPct`), Counter-Intel, Signal Spoof, Thinking Overlay, Domino Collapse & Progressive Disclosure:**
  - **Why `Explorer` Matters Every Window:** `Explorer` probes (plus Sky-Scouts and Hydro-Gliders) actively patrol rival borders, Modular Relays, Sited Trials, and Cores to build **Continuous Weighted Intelligence (`intelPct[observer][target] ∈ [0, 100]`)** integrated over the entire window (`< 0.01 ms/step` via sector visibility counters):
    - Observing a rival Core, active Sited Trial, Relay chain, or main swarm increments `intelPct` continuously (weighted by observation recency and sector density; boosted `+35%` under `Expansion` Direction).
    - **Counter-Intelligence & Rapid Failure:** When a scouting probe is **detected and killed** (by rival Soldiers, `Director` counter-sweeps, Biofilm perimeters, or Ion disruption), `intelPct` suffers an immediate **compromise drop (`-20%` per lost scout cluster)** and decays rapidly (`-8%/s` while unmonitored), marking older readings **`STALE`** so acting on stale intel produces noisy/wrong Orientation predictions (`REC`).
    - **Active Deception — Signal Spoof:** A `Director` or Phage-equipped Relay can broadcast a **Signal Spoof** (`1`/window, bounded Energy upkeep) that disguises a hive's active Scale/Direction (e.g., making a `Condensed` ambush read as `Collection`) in rival Orientation Briefs and Thinking Overlays; pierced cleanly by `intelPct >= 85%` or direct combat contact (`REC`).
    - **Equal Parity:** All rival hives track `intelPct` and use Signal Spoof via the identical rules — hunting down a rival's `Explorer` scouts blinds their next Orientation decision!
  - **Ultra-Minimalist Live Hivemind "Thinking" Overlay (`0` new GPU draws, collapsible DOM glass strip):**
    - Displays a sleek, non-intrusive live telemetry strip (`<= 3` lines for your own Hivemind + top `3` scouted rivals) narrating moment-by-moment deterministic decisions, active ideas, and goals in Clinical Telemetry Voice (`2A`):
      - *Player own stream:* `SELF · ROUTING 42% MASS TO QUARRY 07 · HELIOSTAT CHAIN 2/3 ONLINE · HOLDING CONDENSED FOR UMBRA`
      - *High intel (`>= 70%`):* `ECITON-02 [INTEL 86% · LIVE] · "MASSING SWARM AT SECTOR 14 · PREPARING ECLIPSE RAID ON HELIOSTAT 02"`
      - *Medium intel (`35–69%`):* `MELIPONA-04 [INTEL 52% · PARTIAL] · "CONSOLIDATION / CONDENSED · SITED TRIAL IN POLAR COLD TRAP"`
      - *Low / compromised intel (`< 35%`):* `POLYERGUS-01 [INTEL 18% · STALE] · "SCOUTS LOST · INTENT UNCONFIRMED"`
    - Hides cleanly in Theater Mode (`H`) and summarizes directly into the **Orientation Intelligence Brief** (`R96`) at window end (`REC`).
  - **Late-Game Domino Collapse (Zero Mop-Up Drag):** When any leader holds `>= 65%` planetary dominance and a crippled rival's sunlit territory + `coherenceCapacity` drops below its collapse threshold for `1` window, that rival automatically enters `R34` Dynamic Split / Domino Vassalage so W8–W10 stay sharp rather than dragging into polar cleanup (`REC`).
  - **Phase C Progressive Disclosure Ladder:**
    - `W1`: Sun + Core + `1` Explorer Scout (clean baseline).
    - `W2`: Minimalist **Thinking Overlay** unlocks on first rival contact.
    - `W3`: **Modular Relays** (Heliostat/Capacitor modules) + **Sited Trials**.
    - `W4+`: **Umbra Track Eclipses**, **Nightside Thermal Signatures**, and **Signal Spoof** (`REC`).

---

### Physical Solar Ecology, Flux-Coupled Weather, Sited Trials & Live Dyson Coupling

- **R97. Seeded Sky, General Flux Pipeline, Modular Heliostats, Solar Burning & Flux-Coupled Weather/Quakes:**
  - **Seeded Sky (`0` new draws):** Each run deterministically seeds **Axial Tilt** (`0°–28°`: polar peaks of eternal light + permanently dark cold-trap craters), **Coprime Solar Day Length** (dusk lands at a different phase every window), and **Moon Orbit** (driving both Umbra Eclipses and `R89` Oceanic Tides).
  - **General Flux Pipeline (Phase D Hook #2):** Compute per-sector solar flux (`64×48` grid) as:
    `Flux(c) = L_star · (1 - sysOcclusion) · sunGeom(c) · (1 - Σ occluders(c)) + Σ reflectors(c)`
    - Local solar generation drops **`-70%`** at `Flux = 0`; Core baseline scales with Core tier (`>= 1.0 + 0.5·(coreTier - 1)` E/s `E64`); Geothermal/Abyssal Vents stay solar-independent.
  - **Faction-Neutral Heliostat Modules & 3-Beam Solar Burning:** Modular Relays equipped with `Heliostat Mirror` (`<= 8`/faction, `0` new draws) require a **sunlit source node** (chains may span the terminator), project **faction-neutral physical light**, and trigger **Solar Burning** when `>= 3` beams focus on one sector (scorching Biofilm plates and feeding `R25` Thermal Sink Balls). Destroyed Heliostats drop `50%`-refund rebuildable Deposit wrecks + `10 s` capacitor afterglow (`E101`).
  - **Flux-Coupled Weather & Mass-Conserving Fault Quakes (fixes `src/sim/events.js`):**
    - Route **Dust Storms** into the Flux Pipeline as moving occluders, **Solar Storms** as `L_star` spikes (`+40%` Flux + Aberration), and **Ion Storms** as a local `0` on `coherenceCapacity` (blind-spotting scouts and spiking Regional Drift).
    - Replace `events.js`'s mass-minting `Tectonic Quake` (`960–1,180` free mass!) with a **Seeded Fault-Line Quake** (forecast in Orientation Intel Brief) that **shifts existing crust mass** along the fault (zero minted mass!) and **severs crossing Physarum Arteries and Living Chains** (`REC`).

- **R98. Rolling Spatial Recession, Cold-as-Cognition, Frost Dawn Rush & Umbra Track Eclipses:**
  - **Rolling Spatial Recession (Equal Parity Across All Longitudes):** Each sector enters local `15 s` Twilight as the terminator approaches and settles via staggered sector/index stride (zero single-tick spike at `512k` probes).
    - **Shelter & Capacity:** Powered shelter = Core, powered Modular Relay, sunlit Heliostat sector, Thermal Vent, or Biofilm hub (capacity bounded by local **Capacitor charge**). Stationed `MAT`/`CHAIN`/deep-quarry/abyssal units are exempt from dusk hull attrition (`E97`).
    - **Doctrine Sprint:** `Conservative`/`Measured` probes outside shelter sprint for powered hubs; `Bold` probes hold position.
    - **Zero-Deletion Hybrid Settlement:** Exposed probes take bounded `-15–25%` hull attrition (half for `Condensed`, casualties drop Deposit wrecks); unhauled carried, ground-dropped, and T-1s uncompleted escrow cargo outside shelter converts `50%` into a **Frost Deposit (`FLAG_FROST`)** on the tile (`0` deleted mass!), and unconsolidated field XP decays `50%` (the single XP halving in the game `R103`).
  - **Frost & Dawn Rush:** Dawn sweepers race along the rising terminator to harvest Frost and wreck Deposits, feeding Stigmergy (`R71`).
  - **Cold as a Resource (Day = Metabolism, Night = Cognition):** Where `Flux < 0.25`, Drift drops `-20%` and Sited-Trial Revelation odds / Archive consolidation rise `+25%` — giving Route 3 (*Cognitive Divergence*) a real geographic home in polar cold traps and nightside hubs.
  - **Umbra Track Eclipses (`0` new draws):** Seeded forecastable Moon Umbra Disc (`vec4` uniform, dedicated `eclipse` RNG substream, `1–2`/run, `20–30 s` transit) sweeping an asymmetric path across the globe.

- **R104. Sited Trials, Doctrine Priority XP Routing & Live Solar-Coupled Dyson/Star-Lifting:**
  - **Sited Trials (Unifies Active Trials, Precursor Spire & Dyson Trials):** Every trial occupies a **physical sector** (or orbital body in Space). Outcome odds (`Revelation / Insight / Anomaly / Aberration`) read that sector's live `Flux`, heat, `Drift`, and contested status: cold-trap / low-Drift sectors favor **Revelation**, while hot / contested sectors favor **Aberration**. Rivals can scout (`R105`) and physically raid a trial site to steal or corrupt it (`< 0.01 ms/step`, `0` new draws) (`REC`).
  - **Doctrine Priority = Physical XP Routing Rule (replaces flat XP multipliers in `catalog.js:419-423`):**
    - **`Archive`:** XP banks **only at Core** (safest, highest schema fidelity, longest haul exposure at dusk).
    - **`Field`:** XP banks at any **powered Modular Relay** (shorter haul, faster Applied leveling, exposes Relays as raid targets).
    - **`Autonomy`:** XP banks **in place** without hauling, but remains **Volatile** longer (vulnerable to rolling terminator decay unless sheltered) (`REC`).
  - **Live Solar-Coupled Dyson & Star-Lifting (Phase D Hook #2 Pulled Forward):** In Phase B Space (`src/sim/system/dyson.js`), **Star-Lifting** lowers the star's `L_star`, and **Dyson Coverage** writes directly into `sysOcclusion` per planet in the `R97` Flux Pipeline — building toward Dyson victory physically dims the worlds below (yours included), and where you build arcs decides whose worlds freeze first (`REC`).

---

### Sim-Step Interrupts, 8-Axis Policy Genome & Space Seam

- **R99. `0.1×` Sim-Step Tactical Event Interrupts, Scoped Priority Bus & Consistent `B5` Band:**
  - Scheduler-only `0.1×` dilation (never hashed; smooth render interpolation at `10` steps/s) on a **Scoped Priority Event Bus** (`{ scope: 'planet'|'space', priority: 1..5, eventId, coord }`: `1` Umbra Eclipse / Bolide / Fault Quake, `2` Heliostat/Frontier Breach or Rogue Schism, `3` Sited Trial or Living Chain Raid, `4` Scout Network Compromised).
  - Cap `<= 3`/window, cooldown `>= 250` sim steps, dilated budget **`200` sim steps max** per `[Focus & Intervene]`, recording **only actual commands** (never Focus/Ignore), bypassed under `Auto-Cycle` (`E100`).
  - Consistent **`B5` Hands-Off Parity Gate (`65–75%` of best active bot -> `+33–54%` active edge)** driven by the same `Int16Array` Policy Genome (`R100`).

- **R100. 8-Axis `Int16Array` Policy Genome, Visible Rival Tells, Behavioural Plasmids & Thermal Signature (Phase D Hook #1):**
  - Keep Species as hardwired anatomy; turn the 9 Personalities into starting seeds for an **8-Axis `Int16Array` Policy Genome** (`aggression`, `expansion`, `solarCaution`, `scaleAffinity`, `riskAdaptation`, `grudgeMemory`, `opportunism`, `archiveFocus`) with **`±15%` per-run jitter**, simultaneous smooth Orientation commit (plus route intent, leader check, grudge, commitment inertia), and stateless `hash(seed, window, hiveId)` tie-break (`E104`).
  - **Player-Facing Tells & Targeted Phage:** Scouted rivals (`intelPct >= 50%`) expose their **top 2 genome axes** as readable tells in the Thinking Overlay and Orientation Intel Brief; when injecting **Phage Sabotage (`R53`)**, the player chooses **which genome axis** to scramble for `1` window (`REC`).
  - **Behavioural Plasmids:** Plasmid transfer copies 1 weighted genome row between hives; Schism children inherit mutated copies.
  - **Nightside Thermal Signature (`0` new draws):** High-tier `Condensed` elites (`MK-IV/V`) glow through fog on the nightside (strong in the dark, cannot hide).

- **R101. Explicit Exploit Threat Model & Structural Guards:**
  1. *Orientation / Draft Fishing:* Direction & Scale lock for the window; Direction card bonuses scale with realized activity; 1 off-Direction `+1`-rarity slot preserves pivots (`R96`).
  2. *Dusk-Condense / Dawn-Split / Merge-Heal:* Physical gradual Condensation carrying mass-weighted HP/cargo/XP; no-split de-condensation (`R95`).
  3. *`0.1×` Slow-Mo APM Farming:* Sim-step caps (`<= 3`/window, `250`-step CD, `200`-step dilated budget) + full Bandwidth/`Q` costs (`R99`).
  4. *Dusk-Edge Cargo / T-1s Escrow Dodge:* Carried, ground-dropped, and uncompleted escrow cargo outside shelter all convert `50%` into Frost Deposits (`E99`).
  5. *Heliostat Dark-Lock:* Tier-scaled Core solar floor (`E64`), `50%`-refund rebuildable wrecks + `10 s` capacitor afterglow, Biofilm defense (`R97`).
  6. *512k Cap-Camping / Schism Cascade:* Orientation-only `50/50` quotas, Schism carved from parent, Forced Condensation drops `25%` Slag + Regional Drift (`R95`).
  7. *Zero-Scout Intel Cheese:* Card matchup tags and rival Genome Tells strictly require live `intelPct >= 50%`; losing scouts drops `intelPct` immediately (`R105`).

- **R102. Phase B (`M3`) Space Dehydration Seam & `m4Version: 1` Save Sub-Block (Phase D Hook #3):**
  - Reserve **8 `O(1)` scalars** in the Phase B dehydrated record (`scale`, `tierHist[5]` packed, `capacitorReserve`, `lightIndependence`) so dehydrated Space worlds evaluate identical Regional Coherence Tax and `R97`/`R104` Dyson/Shade-Array Flux.
  - Persist all Phase C fields (`maxProbesHeader`, `seededSky`, `swarmScale`, `modularRelays`, `policyGenomes`, `intelMatrix`, `sitedTrials`, `depositPool`, `interruptCounters`) in an optional clamped `m4` sub-block of `v: 2` saves.

---

## Edge cases and errors

- **E96.** Switching `Swarm -> Condensed` while holding `> 2×` Condensed target headcount -> Zero probes deleted; transitional Regional Tax decays smoothly as probes physically merge (mass-weighted HP/cargo/XP) or attrite.
- **E97.** Permanently stationed units (`MAT`/`CHAIN`/deep quarries/abyssal skimmers) crossed by rolling terminator -> Exempt from dusk hull attrition; severed Heliostats emit `10 s` capacitor afterglow before `-70%` drop.
- **E98.** Umbra Track Eclipse overlaps rolling Twilight or Dust Storm -> Flux clamps cleanly at `0` (`-70%` floor, never negative Energy); Eclipse Interrupt defers cleanly behind blocking modals.
- **E99.** Probe drops cargo, dies, or opens T-1s replication escrow outside shelter at terminator crossing -> All unhauled mass outside shelter converts `50%` into a tile `FLAG_FROST` Deposit (exact finite mass conserved).
- **E100.** Tactical Event Interrupt fires under `Auto-Cycle` or behind a blocking modal -> `Auto-Cycle` bypasses silently; blocking modal degrades prompt to Threat Ticker without sticking scheduler at `0.1×`.
- **E101.** Rival Heliostat or Core raided during Umbra Eclipse -> Core tier-scaled energy floor (`E64`) and `W1–2` `25%` HP cap hold; destroyed Heliostat leaves `50%`-refund rebuildable wreck + `10 s` afterglow.
- **E102.** Lone `1`-probe hive caught outside shelter at dusk -> Bounded attrition never kills a full-HP seed probe; `E1` Core respawn stays intact.
- **E103.** Pre-M4 `v: 2` save (including legacy `improvisation` Directive, `Architect` caste, or old personalities) loads with `GAME.m4 = true` -> Migrates `improvisation -> consolidation` (keeping Mastery XP), `Architect -> Logistic`, `Balanced -> Swarm/Condensed` default (`Swarm` if high headcount else `Condensed`), initializes 8-axis genomes + `intelMatrix`, and clamps all fields.
- **E104.** Rival AI utility scorer ties -> Stateless `hash(seed, window, hiveId)` tie-break (zero `rng.world` drift).
- **E105.** Window 1 `Orientation` opens -> Zero leaked rival fog intel; Thinking Overlay hides uncontacted rivals cleanly.
- **E106.** `prefers-reduced-motion` on `[Focus & Intervene]` -> `<= 600 ms` crossfade instead of whip-pan.
- **E107.** Headless replay with `GAME.m4 = true` -> Scheduler dilation excluded from hash; only actual commands recorded (bit-identical replay).
- **E108.** All scouting `Explorer` probes watching a rival are killed simultaneously -> `intelPct` drops immediately (`-20%` per lost cluster, clamped `>= 0`), Thinking Overlay flips to `STALE`, and Introspection hides matchup tags for that rival until fresh scouts re-establish contact.
- **E109.** A Sited Trial's sector is captured or destroyed mid-trial -> Trial aborts cleanly with `50%` escrow dropped as a `FLAG_BLACKBOX` Deposit on the tile (stealable by the raider; zero mass or XP deleted).

---

## Constraints

- Inherits all constraints from `docs/specs/von-neumann-pivot.md` and `docs/specs/von-neumann-m2-5-expansion-spec.md`: 100% pure-code zero-build ES modules + WebGL2/Canvas 2D + procedural Web Audio; `<= 20` Planet / `<= 24` Space GPU draw calls (`0` new draw calls added by Phase C); deterministic Node.js 22 core with zero hot-loop GC allocations; ASD-STE100 UI text.
- Combined Phase C sim overhead: `<= 0.04 ms/step` mean (`< 0.02 ms/window` AI genome scorer; `< 0.01 ms/step` continuous `intelPct` integration; zero per-probe hot-loop additions), holding `p99 < 2.0 ms/step` through rolling terminator settlements at full pool count.

---

## Decisions

| ID | Decision | By | Date | Alternatives rejected, and why |
|---|---|---|---|---|
| D73 | Keep Phase C (`M4`) on its own separate branch/spec (gated waves `C1`–`C6`, do not bloat Phase A.5 `R44`–`R92`), and defer Introspection card visual polish (`v2.html`) until after Phase A.5 gameplay is merged and playtested. | the Administrator | 2026-12-11 | Appending Phase C into Phase A.5; fixing cards before Phase A.5 playtest. |
| D74 | Narrow to **4 Concrete Map Directions** (`Collection`, `Expansion`, `Aggression`, `Consolidation`) + **Binary Tall-vs-Wide Scale (`Swarm` vs. `Condensed`)**, keeping **Adaptation** as an always-on emergent layer and cutting the dominated `Balanced` middle. | the Administrator | 2026-12-11 | Weak 5th `Improvisation` Direction; dominated `Balanced` option; passive Consolidation. |
| D75 | Balance the `512k` cap via **50/50 Reserve+Commons Orientation Quotas** (run-header `maxProbes`, Schism carved from parent), **Named-Sink Tier Condensation** (`25%` Slag Deposit, mass-weighted HP/cargo/XP), and **Regional Coherence Tax** over 5-tier histograms. | the Administrator | 2026-12-11 | Silent `logicalMultiplier` inflation; mid-window quota shocks; deleting finite mass. |
| D76 | Reorder cycle to **`Orientation -> Introspection -> Accumulation`** with **Rolling Spatial Recession**, **`Pick 2 of 5` per pool** (`1` off-Direction `+1`-rarity slot), and **Intel-Gated Card Matchup Tags**. | the Administrator | 2026-12-11 | Global window-end dusk; `Pick 1` (reduces build flexibility). |
| D77 | Build a unified **Physical Solar Ecology**: **Seeded Sky**, **General Flux Pipeline** (`-70%` nightside), **Modular Relays** (Heliostat Solar Burning), **Flux-Coupled Weather & Mass-Conserving Fault Quakes**, **Cold-as-Cognition**, **Frost & Dawn Rush**, **Umbra Track Eclipses**, and **Live Solar-Coupled Dyson/Star-Lifting**. | the Administrator | 2026-12-11 | Mass-minting `events.js` Quakes; passive Dyson counter; 6 separate Relay types. |
| D78 | Add **Sited Trials** (Planet + Spire + Dyson), **Doctrine Priority XP Routing** (`Archive` Core / `Field` Relay / `Autonomy` in-place), scheduler-only **`0.1×` Sim-Step Interrupts** on a Scoped Priority Bus, and **`B5 = 65–75%`** (`+33–54%` active edge). | the Administrator | 2026-12-11 | Background RNG trial timers; flat XP-multiplier Doctrine Priority; wall-clock interrupts. |
| D79 | Replace flat rival personalities with **9 Archetype Seeds -> 8-Axis `Int16Array` Policy Genome** (`±15%` jitter, **Behavioural Plasmids**, visible top-2 Genome Tells, targeted Phage scrambling) + **Nightside Thermal Signature**. | the Administrator | 2026-12-11 | 55/45 random Directive rolls; invisible AI jitter nobody can read or counter. |
| D80 | Fold in all **Bloat Collapses** (`R103`: 1 Modular Relay, 1 Unified Deposit pool, 1 Terminator XP decay, 1 Sited-Trial rule, 5 castes with mobile-Coherence `Director` & merged `Logistic`, tap/hold Gaze-Ping, 3-source HUD attribution cap, frozen Space extras) + **5 Phase D Hooks**. | the Administrator | 2026-12-11 | Shipping 102 overlapping subsystems with double XP halvings and 7+ Drift modifiers. |
| D81 | Add **Active `Explorer` Scouting & Continuous Weighted Intel (`intelPct` `0–100%`)** with rapid spy-kill decay, an **Ultra-Minimalist Live Hivemind "Thinking" Overlay**, and **Orientation/Introspection Matchup Feedback** (`R105`). | the Administrator | 2026-12-11 | One-shot fog reveals where `Explorer` probes become useless after Window 2. |

---

## Acceptance checks

| ID | Covers | Check (command or observation) | Pass when |
|---|---|---|---|
| A82 | R93, R102, E103 | Flag-off Golden Hash & `m4Version: 1` migration (`tests/m4_core.test.mjs` (REC)) | `GAME.m4 = false` matches pre-Phase-C Golden Hash bit-identically; legacy `improvisation`/`Architect`/`Balanced` saves migrate cleanly with `0` loss. |
| A83 | R94, R95, R103, E96 | 4 Directions, Binary Scale, 5 Castes & Quota test (`tests/m4_core.test.mjs` (REC)) | `4` Directions + `2` Scales (`Swarm`/`Condensed`) + `5` Castes (`Director` mobile coherence, `Architect` merged) hold; merges carry mass-weighted HP/cargo/XP (`0` free heal); `50/50` Orientation quotas + parent-carved Schism + `25%` Slag Deposit hold. |
| A84 | R96, R104, E105 | Orientation-First, `Pick 2 of 5` Draft, Doctrine Routing & Sited Trials (`tests/m4_core.test.mjs` (REC)) | `Orientation -> Introspection -> Accumulation` executes; `Pick 2 of 5`/pool + `1` off-Direction `+1` rarity slot; Doctrine Priority routes XP physically (Core / Relay / in-place); Sited Trials read sector Flux/heat/Drift and drop `FLAG_BLACKBOX` Deposit on raid (`E109`). |
| A85 | R97, R98, R103, E97, E99 | Seeded Sky, General Flux, Modular Relays, Fault Quakes & Rolling Recession (`tests/m4_solar.test.mjs` (REC)) | Rolling terminator settles equally across longitudes (`fac >= 0`); 1 Modular Relay + 1 Deposit pool + 1 Terminator XP decay hold; sunlit Heliostats project faction-neutral light + 3-beam Solar Burning; Dust/Solar/Ion storms wire into Flux/Coherence; Fault Quakes conserve exact mass (`0` minted) and sever Arteries/Chains; window-boundary mass delta `=== 0`. |
| A86 | R98, E98, E101 | Umbra Track Eclipse & Draw-Call test (`tests/m4_visual_e2e.py` (REC)) | Seeded Umbra Disc (`vec4`, `eclipse` substream) sweeps asymmetrically without negative Energy; `0` new GPU draw calls (`<= 20` Planet total). |
| A87 | R99, E100, E106, E107 | Sim-Step Interrupt, Tap/Hold Gaze-Ping & Replay test (`tests/m4_visual_e2e.py` (REC)) | Priority bus obeys `<= 3`/window, `250`-step CD, `200`-step dilated budget; tap=Ping / hold=Gaze; dilation never hashes; recorded command replays are bit-identical. |
| A88 | R100, E104 | 8-Axis Policy Genome, Tells, Targeted Phage & Mirror test (`tests/m4_parity.test.mjs` (REC)) | `Int16Array` genomes commit simultaneously with `±15%` jitter, stateless tie-break, live Plasmid/Schism evolution, and targeted Phage row scramble (`50`-seed bit-identical hash, `0` cheats); mirrored genomes win within `50 ± 7%`. |
| A89 | R94, R99, R100 | Stratified 5-Bot Parity, `B5` (`65–75%`) & Tall-vs-Wide Gate (`tests/m4_parity.test.mjs` (REC)) | `B5` Hands-Off scores `65–75%` of best active bot (`+33–54%` active edge); across `400` seeds stratified by all `7` lineages, neither `Swarm` nor `Condensed` exceeds `62%` win share. |
| A90 | R101 | Anti-Exploit & Window-Boundary Mass Conservation Suite (`tests/m4_solar.test.mjs` (REC)) | All `7` exploits in `R101` fail automated assertions; finite mass ledger delta `=== 0` across every window boundary. |
| A91 | R93–R105 | Performance & Rolling-Settlement `p99` Gate (`tests/m4_parity.test.mjs` (REC)) | Combined Phase C overhead `<= 0.04 ms/step` mean (`< 0.02 ms/window` genome scorer, `< 0.01 ms/step` `intelPct`) at `131k+` probes; W10 Hostile `6,000`-step soak holds `p99 < 2.0 ms/step` with `0` hot-loop GC allocs. |
| A92 | R102, R104 | Phase B (`M3`) Space Dehydration & Live Dyson Flux Seam (`tests/m3_m4_seam.test.mjs` (REC)) | All `8` reserved M3 scalars round-trip bit-identically; Star-Lifting lowers `L_star` and Dyson coverage raises `sysOcclusion` per world; `Shade Arrays` share `R97` Flux; frozen Space extras stay gated off until green. |
| A93 | R105, R96, E108 | Continuous Weighted `intelPct`, Counter-Intel & Thinking Overlay (`tests/m4_intel.test.mjs`, `tests/m4_visual_e2e.py` (REC)) | `Explorer` shadowing raises `intelPct` continuously; killing scouts drops `intelPct` (`-20%` spike + `-8%/s` decay) and flips Thinking Overlay to `STALE`; rivals obey equal-parity scouting/blinding; Introspection card matchup tags appear iff `intelPct >= 50%`; Thinking Overlay adds `0` GPU draws and hides in Theater Mode (`H`). |

---

## Phased Delivery Waves (Post-Phase A.5, Gated on `GAME.m4`)

| Wave | Scope | Hard Exit Gate |
|---|---|---|
| **C1 (Foundations & Bloat Cuts)** | `GAME.m4` flag, `m4Version: 1` migration, **Bloat Collapses (`R103`)**: 1 Modular Relay, 1 Unified Deposit pool, 1 Terminator XP decay, 5 Castes (mobile-Coherence `Director`, merged `Logistic`), tap/hold Gaze-Ping, 3-source HUD attribution cap; 4 Concrete Directions + Binary `Swarm`/`Condensed` Scale + `50/50` Orientation Quotas + Regional Coherence Tax (`R93`–`R95`). | `A82`, `A83` green; flag-off Golden Hash bit-identical. |
| **C2 (Solar Ecology & Flux-Coupled World)** | Seeded Sky, General Flux Pipeline, faction-neutral Heliostat Modules + 3-beam Solar Burning, Flux-Coupled Weather (Dust/Solar/Ion), Mass-Conserving Fault Quakes, Rolling Spatial Recession + Frost Dawn Rush, Cold-as-Cognition, and Umbra Track Eclipses (`R97`–`R98`). | `A85`, `A86`, `A90` (mass conservation) green; `<= 20` Planet draws. |
| **C3 (Sited Trials, Doctrine Routing & Live Dyson Flux)** | Unified Sited Trials (Planet + Spire + Dyson), Doctrine Priority physical XP routing (`Archive`/`Field`/`Autonomy`), and Phase B `M3` 8-scalar dehydration + Live Solar-Coupled Dyson/Star-Lifting Flux wiring (`R102`, `R104`). | `A84` (trials/routing), `A92` green; `0` regression on M3. |
| **C4 (Active Scouting, Thinking Overlay & Orientation Loop)** | Continuous weighted `intelPct` + counter-intel spy-kill decay (`R105`), Ultra-Minimalist Hivemind "Thinking" Overlay, Orientation-First cycle, `Pick 2 of 5` + card rewrite pass + Domino Collapse + Progressive Disclosure, and Intel-Gated Card Matchup Tags (`R96`, `R105`). | `A84` (full), `A93` green; `0` GPU draws added. |
| **C5 (Policy Genome, Interrupts & Thermal Signature)** | 8-Axis `Int16Array` Policy Genome + `±15%` jitter + Visible Rival Tells + Targeted Phage + Behavioural Plasmids, Nightside Thermal Signature, and `0.1×` Sim-Step Tactical Event Interrupts on Scoped Priority Bus (`R99`–`R100`). | `A87`, `A88` green; `0` replay hash drift. |
| **C6 (Calibration, Anti-Exploit & Ship Gate)** | Stratified `400`-seed Tall-vs-Wide + `B5` (`65–75%`) parity calibration, full `7`-exploit suite, `131k+`-probe `p99 < 2.0 ms/step` soak, flip `GAME.m4 = true`, independent fresh-context review (`0 MAJOR`), Lane B PR. | `A89`, `A90`, `A91` green; `scripts/check.sh` `CHECK PASS`. |

---

## Assumptions

- Phase A.5 (`GAME.m25`, `R44`–`R92`) merges cleanly before Wave `C1` starts · verified from [`docs/specs/von-neumann-m2-5-expansion-spec.md`](von-neumann-m2-5-expansion-spec.md) · **high**
- `maxProbes` is parameterized as a per-run header constant (`65,535`, `131,072`, or `524,288`) so the parallel `512k`-probe kernel work slots directly into Phase C · **medium**
- All `(REC)` numeric constants (`γ = 1.35`, `M^0.85` DPS, `-70%` nightside solar, `-15–25%` dusk attrition, `50%` Frost conversion, `200`-step dilated budget, `65–75%` `B5` band, `-20%` spy-kill / `-8%/s` intel decay) will be calibrated and frozen in Wave `C6` (`A88`–`A91`, `A93`) · **medium**

---

## Risks

- **6-Wave Scope Size:** Phase C is now a major post-A.5 overhaul touching M1/M2/M3 foundations behind `GAME.m4` · **REC:** Enforce strict wave-by-wave exit gates (`C1`–`C6`) so each wave is playable, testable, and reviewable on its own commit/PR slice without big-bang integration.
- **UI/Cognitive Density:** Rolling Recession, Umbra Track, Solar Burning, Thermal Signatures, Sited Trials, and the Thinking Overlay can crowd new players if shown all at once · **REC:** Gate HUD surfaces strictly by progressive disclosure (W1: Sun + Core + 1 Scout; W2: Thinking Overlay unlocks on first rival contact; W3: Modular Relays + Sited Trials; W4+: Umbra + Thermal Signatures).
- **Card Rewrite Pass (`R96`):** Bare `+X%` filler cards dilute `Pick 2 of 5` build identity · **REC:** Audit and rewrite filler cards in Wave `C4` against a rule that every card names a map entity or alters a mechanical rule.
