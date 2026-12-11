# Claude Fable 5.2 Review — Phase C (M4) Spec Audit, Emergent Systems & Phase D Seam

Date: 2026-12-11 · Consultation source: `claude-fable-5-2` (`effort: medium`, `14,657` input / `21,304` output tokens, `14,237` text chars) via Anthropic Messages API auditing Draft `docs/specs/von-neumann-phase-c-spec.md` (`R93–R102`).

---

# Phase C (M4) Review: Audit, Emergent Systems, and the Phase D Seam

**Verdict:** the four pillars are the right ones, but the draft is not ready to freeze. I count eight MAJOR findings; the first three are contradictions in the spec's own model, not tuning problems. Most fixes also deepen the game, because the draft's weak spots are where it uses a global, instantaneous rule and a local, physical one would do better.

---

## 1. Audit

### MAJOR findings

**M1. Two incompatible night models (`R96`/`R97` vs. `R68`).**
- **Problem:** `R68` gives a rotating terminator, so night is spatial and continuous. `R97` treats dusk as a global event at window end. A rival Core 180° away then meets "dusk settlement" at its local noon and plays W1 entirely at `-70%`, while the player gets the "105 s sunlit runway". That breaks equal parity by geography. `E98` also still says "Dusk Introspection", which the new cycle order removes.
- **Fix:** make Recession a rolling front. A sector enters twilight when the terminator is 15 s from it and settles as the line crosses. Window end becomes bookkeeping only. Longitude and campaign direction then matter (fight with the sun behind you).

**M2. Heliostat geometry is undefined under rotation and eclipse.**
- **Problem:** a ground mirror on the dayside rotates into night itself. The spec never says what a valid beam source is, or whether mirrors work during an eclipse (they should not, since there is nothing to bounce).
- **Fix:** a beam needs a sunlit source node, and chains may span the terminator. Also decide whether bounced light is faction-neutral. I recommend yes: light is physical, so rivals can shelter in your beam and attackers fight in the defender's light.

**M3. The `B5` band contradicts the stated active edge (`R99`/`A89`).**
- **Problem:** hands-off at `55–70%` of the best active bot means active is `+43%` to `+82%` over hands-off. An edge of `+30–45%` means hands-off sits at `69–77%`. The two bands overlap only at `69–70%`, so `A89` is nearly unsatisfiable.
- **Fix:** pick one number and state the metric (score ratio or win rate).

**M4. The Tall-vs-Wide exchange function is missing (`R94`/`R95`).**
- **Problem:** `effectiveHeadcount` is undefined (is an MK-V one head or N?), and nothing says how HP and DPS scale with merged mass. With linear scaling, one elite beats N MK-Is of equal mass with about half its hull left, because it keeps full DPS until it dies. Condensed then also gets Fidelity, `-35%` draw, `-40%` Drift, half attrition, and Mill resistance. The only cost is "narrower coverage".
- **Fix:** publish a table of what scales with headcount (contact-mining slots `R65`, fog coverage, chain length, claim count), with mass (HP, cargo), and with tier (DPS, with overkill waste against MK-Is).
- **Also undefined:**
  - De-condensation: condense for dusk, then split at dawn.
  - Merging wounded probes as a free heal; carry mass-weighted HP, XP, and cargo through a merge.
  - A reason to pick `Balanced`, which is a dominated middle as written.

**M5. Mass conservation is violated three times.**
- **Problem:** Forced Condensation at `75%`, `50%` cargo decay, and hull attrition all delete mass in a finite-mass game whose Dyson score is measured against a predetermined optimum.
- **Fix:** every loss needs a named sink. Condensation loss becomes slag (Corrupted Salvage, `R26`) on the tile. Decayed cargo becomes a frost deposit on the tile. Add a ledger assertion to `A90`: total mass is identical at every window boundary.

**M6. Quota shocks and the schism cascade (`R95`).**
- **Problem:** `floor(maxProbes / activeHives)` changes whenever a hive dies, splits (`R17`-style rival split), or schisms (`R91`).
  - A schism shrinks every quota, pushes more hives over the cap, triggers Forced Condensation (`+0.10` Drift), and causes more schisms.
  - A six-hive world caps any swarm at about 85k, so "512k swarm" never exists.
  - If `maxProbes` follows hardware, the same seed plays differently per machine.
- **Fix:**
  - Recompute quotas only at Orientation.
  - Carve a schism child's slots from its parent.
  - Reserve 50% equally and make the other 50% a contested commons.
  - Make `maxProbes` a per-run sim constant stored in the run header.
  - Normalise the tax as `(headcount / quota) / (1 + κ·coverage)` raised to a stated exponent; the current formula has no units and is not pool-size agnostic.

**M7. Interrupt time is specified in wall-clock terms (`R99`, `E107`).**
- **Problem:** "8 s real time" and the 25 s cooldown cannot live in a deterministic sim, and 25 s means 6 s of real time at 4×. After `[Focus & Intervene]` there is no limit on how long the player stays at `0.1×`; that is the real APM-farming hole.
- **Fix:**
  - Dilation is scheduler-only and never hashed.
  - Eligibility, cap, and cooldown are counted in sim steps.
  - Each interrupt has a dilated budget (for example 200 steps).
  - Only commands are recorded as inputs, not Focus or Ignore.
  - Add a priority order so three "Living Chain under attack" prompts cannot consume the Eclipse's slot.
  - Rendering needs interpolation at 10 steps per second.

**M8. Phase C ignores shipped M3.**
- **Problem:** the spec never says how `swarmScale`, Heliostats, tiers, or eclipse state survive the 64-scalar dehydrate, or whether dehydrated worlds pay Coordination Tax. Shade Arrays already are artificial eclipses and should share the eclipse code path.
- **Fix:** see the Phase D hooks in section 3.

### Lesser findings by pillar

**Directions and Scale**
- **Draft fishing:** Guard 1 does not stop it. Locking the Direction does not force matching behaviour. Scale each Direction-weighted card's effect by realised activity, or keep the weighting modest.
- **Lost surprise:** Orientation-first removes the "cards pulled me sideways" moments, which works against the no-two-sessions goal. Keep one unweighted off-Direction slot at +1 rarity.
- **Consolidation is overloaded:** it carries infrastructure, solar, Archive Interest, `+35%` XP, halved Exhaustion, and Fragmentation healing. Condensed + Consolidation is an unpunished compounding turtle for Route 3. Make interest pay on fresh inflow only.
- **Exhaustion metronome:** if "halves Exhaustion" means the stock, Aggression/Consolidation alternation becomes the solved rhythm. Make it earned by repair work.
- **Stacked penalties:** the tax hits Energy, Drift, Mills, and Schism at once, on top of `R31`'s convexity. I would tax Energy and Drift only, and let Mills and Schism follow from accumulated Drift.
- **Improvisation retirement:** card tags, the saved enum value, and personality mappings (Erratic, Curious) all need a migration in `E103`.
- **Lineage coverage:** `A89` should stratify by lineage. What does Condensed mean for sessile Mycelia?

**Solar**
- **`-70%` ambiguity:** "70% of energy from sunlight" and "`-70%` solar" multiply to a 49% total drop. State which is meant. "Per-power solar draw" is also undefined.
- **Shelter lists disagree:** `R97` lists Core, Relay, Heliostat, and Vent; `R101` lists Core, Cache, Relay, and Heliostat. Biofilm plates, Mycelial mats, Quarries, abyssal probes, Living Chain links, and orbital claims are unclassified. Permanently stationed units would take compounding attrition every window.
- **Shelter capacity:** it is infinite as written, so one Relay shelters 85k probes. Tie capacity to capacitor charge.
- **Settlement cliff:** a single-tick settlement with a hard radius invites edge-juggling and a performance spike at 131k+ probes. Stagger it across the 15 s by index stride and read shelter from a low-resolution sector distance field.
- **Unguarded cargo dodges:** in-flight cargo (Whip-Sling, Endospores, Mass Driver packets) and converting cargo to hull by replicating at T-1 s.
- **Forced sprint:** it removes agency and creates predictable kill corridors at hubs. Let Doctrine govern it (Bold ignores the sprint).
- **Eclipse refractory (`E101`):** it guards against the wrong threat, since there are only 1–2 eclipses per run. The real dark-lock is Heliostat sniping every window. Add a capacitor afterglow and rebuildable wrecks. The `1.0 E/s` floor is meaningless past W3; scale it with Core tier.
- **Global dimming is symmetric:** it produces little real choice. See the umbra track in section 2.

**Rival AI**
- **Step thresholds are readable and exploitable:** `+40` at `> 0.55` lets the player predict the pivot exactly from the Intelligence Brief.
- **Inputs are almost all self-state:** there is no route intent, no leader check, no grudge memory, and no commitment inertia. "Rival utility memory" is saved but never defined.
- **Decision order is unspecified:** all hives must commit simultaneously against the prior-window snapshot.
- **Tie-break:** use a stateless hash of (seed, window, hive), not `rng.world`, so ties do not perturb downstream draws. Likewise give Eclipses their own substream instead of `weather`.
- **`A88` "mirror":** state what is mirrored.

**Performance**
- **Budget:** `0.04 ms/step` at 131k probes is about 0.3 ns per probe, so Phase C cannot touch the per-probe loop. Everything must be a per-sector or per-hive field. Say so as a constraint.
- **`A91`:** it should name the probe count and gate p99 through a settlement, not only the mean.

---

## 2. Emergent systems

All of these are uniforms or per-sector fields with no new draw calls.

1. **Seeded sky.** Each run rolls axial tilt, a day length that is not a multiple of the window length, and a moon orbit.
   - Tilt yields polar peaks of eternal light (contested Heliostat sites) and permanently dark craters (cold traps).
   - The moon drives both eclipses and tides on the Oceanic frontier (`R89`).
   - Dusk lands at a different phase every window.
   - This is the largest single source of variety per line of code.

2. **Umbra track instead of global dimming.** The eclipse is a shadow disc sweeping a seeded, forecastable path (one `vec4` uniform, one dot product per sector). It becomes positional and asymmetric: someone's border is in the path and someone else's is not.

3. **Light as a shared physical field.**
   - Beams light everyone, so rivals can steal them.
   - Three or more beams focused on one sector produce heat, which burns Biofilm and feeds the existing thermal systems (`R25`).
   - With the 8-mirror cap, a burn is a real commitment that leaves your own nightside dark.

4. **Cold as a resource.** On the nightside, Drift falls and Archive and heat-sink efficiency rise. Day is for metabolism and night is for cognition. The terminator becomes a trade-off front, and Route 3 gets a geography.

5. **Frost and the dawn surge.** Decayed cargo and dead hulls become frost and salvage deposits along the dusk line. Whoever reaches them at dawn takes them. This conserves mass, feeds Stigmergy (`R71`), and creates a scavenger niche.

6. **Behavioural plasmids.**
   - Store each rival's weight matrix as data.
   - Plasmid transfer (`R53`) copies rows between hives.
   - Schism children inherit a mutated copy.
   - Phage sabotage scrambles a row for one window.
   - Seed a ±15% temperament jitter per run.
   - Rivals then evolve within a run, and the same Hegemon never plays twice the same way.

7. **Thermal signature.** High-tier elites glow through fog at night. Tall is strong but cannot hide; Wide is diffuse and cool. This adds an information axis to Scale.

8. **Regional tax.** Compute Coordination Tax per region so that over-extended lobes fracture along geography (`R91`), rather than the hive suffering one global penalty.

---

## 3. Phase D prediction and hooks

**The ceiling:** once Phase C plays well, the planet will be the deepest part of the game and the Phase 1 → Phase 2 seam will be the weakest. Scale, light, and tactical agency all stop at orbit. The player also cannot run tactical interrupts on 4–6 worlds, so attention becomes the bottleneck.

**Phase D (M5): Stellar Ecology and Delegated Minds.**
- **One light economy from sector to star:**
  - The Heliostat is the smallest Dyson element.
  - Shade Arrays are eclipses.
  - Dyson coverage dims every planet's solar constant, so building toward victory starves the worlds below it.
- **Delegated worlds:** each of the player's worlds is governed by a daughter mind running the `R100` policy with player-authored weights, under light-lag (`R40`). A neglected daughter can drift and schism into a rival.
- **Tall/Wide at system scale:** a few developed worlds versus many seeded rocks.

A runner-up candidate is inter-hive relations (symbiosis, parasitism). I rank it second because the seam problem will be felt sooner.

**Hooks to build into Phase C now:**

1. **Policy genome as data.** Implement the `R100` weights as an `Int16Array` per hive, and drive the `B5` hands-off bot and Auto-Cycle from the same structure. Phase D then exposes editing, and the behavioural plasmids above come free.
2. **A general flux pipeline.** Define sector flux as `L_star × (1 − systemOcclusion) × geometry × (1 − Σ occluders) + Σ reflectors`, with fixed-size occluder and reflector lists. In Phase C, `L_star = 1`, system occlusion is 0, and the moon is occluder 0. Shade Arrays and Dyson shading plug in later.
3. **Tier histogram as the canonical army.** Keep five counters per hive and write Coordination Tax in closed form over them. Reserve about eight heartbeat scalars (scale, histogram, capacitor reserve, light independence) so dehydrated worlds pay the same tax. This also fixes M8 and pool-size agnosticism.
4. **One coherence formula.** Define tax over mass-weighted headcount divided by coherence capacity, where any relay type contributes capacity with a latency term. Lagrange Relays then slot in without a second system.
5. **Mass and heat ledger with an event bus.** Use named sinks (slag, frost, waste heat) and give interrupts a `scope` field and a priority. Phase D reuses both: waste heat becomes a system-scale constraint, and interrupts from remote worlds arrive light-delayed.

---

**Before approval:** resolve M1–M3 in the spec text, add the M4 scaling table and the M5 ledger check to `A83`/`A90`, and state the M7 step-based definitions in `R99`. The rest can stay `(REC)` and go through the parity gates.