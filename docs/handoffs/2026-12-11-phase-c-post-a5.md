# Handoff: Phase C (M4) — Post-Phase-A.5 Execution Brief

Date: 2026-12-11 (America/Chicago) · Repo: `rhope-ops/no-more-beyond` · Spec: [`docs/specs/von-neumann-phase-c-spec.md`](../specs/von-neumann-phase-c-spec.md)

## Prerequisite
Wait for **Phase A.5 (`GAME.m25`, `R44`–`R92`)** to merge to `main` before starting Wave `C1`. Phase C lives on its own branch/flag (`GAME.m4`) and must not be merged into Phase A.5.

## Locked Maintainer Decisions (`D73`–`D81`, 2026-12-11)
1. **Cycle & Drafts (`R96`):** `Orientation -> Introspection -> Accumulation` + **Rolling Spatial Recession** along the solar terminator. **Keep `Pick 2 of 5` per pool** (`1` unweighted off-Direction `+1`-rarity slot; rewrite bare `+X%` filler cards to name map entities/rules).
2. **4 Directions + Binary Scale + Always-On Adaptation (`R94`–`R95`):** `Collection`, `Expansion`, `Aggression`, `Consolidation` × `Swarm` vs. `Condensed` (`Balanced` cut). Adaptation (Plasmids, Phage, Sited Trials, Revelations) stays an always-on emergent layer. `50/50` Orientation-only quotas (run-header `maxProbes` up to `512k`), mass-weighted merges, `25%` Slag Deposit on Forced Condensation, and Regional Coherence Tax over 5-tier histograms.
3. **Physical Solar Ecology (`R97`–`R98`):** Seeded Sky (axial tilt, coprime day length, moon tides), General Flux Pipeline (`-70%` nightside), faction-neutral Heliostat Modules + 3-beam Solar Burning, Flux-Coupled Weather (Dust/Solar/Ion) + mass-conserving Fault Quakes, Cold-as-Cognition, Frost Dawn Rush, and Umbra Track Eclipses.
4. **Sited Trials, Doctrine Routing & Live Dyson Flux (`R104`):** Unified Sited Trials (Planet + Spire + Dyson reading sector Flux/heat/Drift), Doctrine Priority = physical XP routing (`Archive` Core / `Field` Relay / `Autonomy` in-place), Star-Lifting lowering `L_star`, and Dyson Coverage raising `sysOcclusion`.
5. **Active Scouting, Intel, Signal Spoof & Thinking Overlay (`R105`):** Continuous window-weighted `intelPct` (`0–100%`) with `-20%` spy-kill drop + `-8%/s` decay, `Director`/Phage **Signal Spoof**, ultra-minimalist live Hivemind **Thinking Overlay**, Orientation intel summary + `intelPct >= 50%` card matchup tags, **Domino Collapse** (W8–W10 anti-mop-up), and W1–W4+ **Progressive Disclosure Ladder**.
6. **Interrupts, 8-Axis Policy Genome & Bloat Cuts (`R99`–`R103`):** Scheduler-only `0.1×` sim-step interrupts (`<= 3`/window, `250`-step CD, `200`-step budget, `B5 = 65–75%`), 9 Archetype Seeds -> 8-axis `Int16Array` Policy Genome (`±15%` jitter, visible top-2 tells, targeted Phage, Behavioural Plasmids, Nightside Thermal Signature), 1 Modular Relay, 1 Unified Deposit pool, 1 Terminator XP decay, 5 Castes (`Director` mobile coherence, `Architect` merged into `Logistic`), tap/hold Gaze-Ping, 3-source HUD cap, and 5 Phase D (`M5`: *Stellar Ecology & Delegated Minds*) hooks.
7. **Deferrals:** Introspection card visual overhaul (`v2.html`) stays deferred until after Phase A.5 gameplay is merged and playtested.

## Gated Wave Execution Plan (1 PR per Wave, Flag-Gated on `GAME.m4`)
- **Wave `C1`:** `GAME.m4` flag, `m4Version: 1` save migration, Bloat Collapses (`R103`), 4 Directions + Binary Scale + `50/50` Quotas + Regional Coherence Tax (`A82`, `A83`).
- **Wave `C2`:** Seeded Sky, General Flux Pipeline, Modular Heliostats + Solar Burning, Flux-Coupled Weather, Mass-Conserving Fault Quakes, Rolling Recession + Frost, Cold-as-Cognition, Umbra Track (`A85`, `A86`, `A90` mass conservation).
- **Wave `C3`:** Unified Sited Trials, Doctrine Priority XP Routing, Phase B `M3` 8-scalar seam + Live Dyson/Star-Lifting Flux (`A84`, `A92`).
- **Wave `C4`:** Continuous `intelPct` + Signal Spoof + Thinking Overlay, Orientation-First cycle, `Pick 2 of 5` + card rewrite pass + Intel-Gated Matchup Tags, Domino Collapse, Progressive Disclosure (`A84`, `A93`).
- **Wave `C5`:** 8-Axis `Int16Array` Policy Genome + Tells + Targeted Phage + Behavioural Plasmids, Nightside Thermal Signature, `0.1×` Sim-Step Interrupts (`A87`, `A88`).
- **Wave `C6`:** Stratified `400`-seed Tall-vs-Wide + `B5` (`65–75%`) parity calibration, `7`-exploit suite, `131k+`-probe `p99 < 2.0 ms/step` soak, flip `GAME.m4 = true`, independent fresh review (`0 MAJOR`) (`A89`, `A90`, `A91`).

## Next Session Start Prompt
```
NMB · Phase C Wave C1 · YYYY-MM-DD
Read docs/specs/von-neumann-phase-c-spec.md and docs/handoffs/2026-12-11-phase-c-post-a5.md. Confirm Phase A.5 (GAME.m25) is merged on main, then execute Wave C1 behind GAME.m4=false on a clean branch (feat/phase-c-wave-c1) through A82-A83 and scripts/check.sh CHECK PASS.
```
