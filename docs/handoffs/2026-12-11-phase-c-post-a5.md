# Handoff: Phase C (M4) — Post-Phase-A.5 Execution Brief

Date: 2026-12-11 (America/Chicago) · Repo: `rhope-ops/no-more-beyond` · Spec: [`docs/specs/von-neumann-phase-c-spec.md`](../specs/von-neumann-phase-c-spec.md)

## Prerequisite
Wait for **Phase A.5 (`GAME.m25`, `R44`–`R92`)** to merge to `main` before starting Wave `C1`. Phase C lives on its own branch/flag (`GAME.m4`) and must not be merged into Phase A.5.

## Locked Maintainer Decisions (`D73`–`D81`, 2026-12-11)
1. **Cycle & Drafts (`R96`):** `Orientation -> Introspection -> Accumulation` + **Rolling Spatial Recession** along the solar terminator. **Keep `Pick 2 of 5` per pool** (`1` unweighted off-Direction `+1`-rarity slot; rewrite bare `+X%` filler cards to name map entities/rules).
2. **4 Directions + Binary Scale + Always-On Adaptation (`R94`–`R95`):** `Collection`, `Expansion`, `Aggression`, `Consolidation` × `Swarm` vs. `Condensed` (`Balanced` cut). Adaptation (Plasmids, Phage, Sited Trials, Revelations) stays an always-on emergent layer. `50/50` Orientation-only quotas (run-header `maxProbes` up to `512k`), mass-weighted merges, `25%` Slag Deposit on Forced Condensation, and Regional Coherence Tax over 5-tier histograms.
3. **Physical Solar Ecology (`R97`–`R98`):** Seeded Sky (axial tilt, coprime day length, moon tides), General Flux Pipeline (`-70%` nightside), faction-neutral Heliostat Modules + 3-beam Solar Burning, Flux-Coupled Weather (Dust/Solar/Ion) + mass-conserving Fault Quakes, Cold-as-Cognition, Frost Dawn Surge, and Umbra Track Eclipses.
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

## Combined Master Resume Prompt (M2.5 -> Phase C Sequential)
```
NMB · M2.5 Finish & Phase C Waves C1–C6 · 2026-12-11
Work sequentially across two phases on repo rhope-ops/no-more-beyond:

PART 1 — Finish M2.5 Expansion (branch feat/m25-expansion):
Read docs/status/m25-expansion.md and docs/specs/von-neumann-m2-5-expansion-spec.md first.
M1 (5/5) and M3 (5/5) are complete; M2 (Planet GPU + R62-HW 5-tier up to 524,288 probes) passed 24/24 unit tests, Playwright V1/V2/V3/V9/V10, and lint, and was paused during its final Iter 5 verifier pass.
Continue from:
(1) confirm 524,288 K=16 sim scaling in src/sim/swarm64k.js + benchmark 65k/262k/512k,
(2) finish M4 (UX/HUD/Acoustics/Camera/Codex/Replays/PiP + R62-HW 5-tier UI),
(3) M5 (bundle rebuild + GAME.m25=true + E2E/visual matrix),
(4) M6 (Claude Fable 5.2 audit at effort: medium via $CLAUDE_CODE_API_KEY + probe maximization),
(5) M7 (final E2E + fresh review + scripts/check.sh + Lane B PR merged to main).

PART 2 — Execute Phase C (M4) Sequentially After M2.5 Merges to main:
Ensure PR #85 (docs/phase-c-solar-agency-spec) is merged or read docs/specs/von-neumann-phase-c-spec.md and docs/handoffs/2026-12-11-phase-c-post-a5.md.
Build Phase C behind GAME.m4=false as 1 gated Lane B PR per wave (C1 -> C2 -> C3 -> C4 -> C5 -> C6) from main:
- C1 (feat/phase-c-wave-c1): GAME.m4 flag, m4Version:1 migration, Bloat Collapses (R103), 4 Directions + Binary Swarm/Condensed Scale + 50/50 Quotas + Regional Coherence Tax (A82–A83).
- C2 (feat/phase-c-wave-c2): Seeded Sky, General Flux Pipeline, Modular Heliostats + Solar Burning, Flux-Coupled Weather, Mass-Conserving Fault Quakes, Rolling Recession + Frost, Cold-as-Cognition, Umbra Track (A85–A86, A90 mass conservation).
- C3 (feat/phase-c-wave-c3): Unified Sited Trials, Doctrine Priority XP Routing, M3 8-scalar seam + Live Dyson/Star-Lifting Flux (A84, A92).
- C4 (feat/phase-c-wave-c4): Continuous intelPct + Signal Spoof + Thinking Overlay, Orientation-First cycle, Pick 2 of 5 + card rewrite pass + Intel-Gated Matchup Tags, Domino Collapse, Progressive Disclosure (A84, A93).
- C5 (feat/phase-c-wave-c5): 8-Axis Int16Array Policy Genome + Tells + Targeted Phage + Behavioural Plasmids, Nightside Thermal Signature, 0.1x Sim-Step Interrupts (A87–A88).
- C6 (feat/phase-c-wave-c6): Stratified 400-seed Tall-vs-Wide + B5 (65–75%) calibration, 7-exploit suite, 131k+/512k p99 < 2.0 ms/step soak, flip GAME.m4=true, independent fresh review (0 MAJOR), scripts/check.sh CHECK PASS (A89–A91).
```
