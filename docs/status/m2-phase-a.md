# Milestone 2 (Phase A) — Planet Core Overhaul & Emergent Swarm Depth

- Branch: `feat/m2-phase-a`
- Spec: `docs/specs/von-neumann-pivot.md` (Phase A: `R23`–`R36`, `E13`–`E18`, `E24`–`E27`, `E29`, `A15`–`A22`)
- Standalone bundle: `/tmp/nmb_playable_m2.html` (rebuilt via `python3 tools/build_v2_bundle.py`, `1,139,695` bytes, `16` ES modules inlined with zero network fetches)

## Completed Waves (A0–A7)

- **Wave A0–A1:** Closed all four PR #78 minor items (`R36`, `A21`), split `src/sim.js` into zero-cycle ES modules under `src/sim/` with byte-identical Golden Hash parity (`A20`), added named seeded RNG streams, and bumped save schema to `v: 2` with automatic `v: 1` backup (`R35`, `E18`).
- **Wave A2:** Implemented locked 10-window planetary pacing (`105/120/135/135/150/150/150/180/180/180 s`), expanded `src/catalog.js` to 96 Era-gated cards (`32` per pool, `14/10/8` Era split, rank scaling, soft-cap saturation), and added Core Blueprint unslot with 20% temporary fragmentation (`R27`–`R29`, `A17`).
- **Wave A3:** Implemented equal-parity deployed-role Soldier scarcity (`+0.8` Uncommon / `+1.2` Rare), `0.30` off-caste combat cap, Core Transmutation, W1–W2 home-field defense, `<= 60%` salvage clamp, live Supply factor, convex Hivemind Exhaustion with HUD/Chronicle gauge and fog-gated `- Overextended` / `+ Recovered` floaters, and rival counter-adaptation (`R30`–`R32`, `A18`).
- **Wave A4:** Implemented three balanced planetary victory routes (Hegemony, Metabolic Singularity, Cognitive Divergence), convergence state machine (`contested -> converging -> split -> sabotage -> converged`), `tau` Dynamic Split matrix, 1-window Sabotage Assault with 50% pause on ring/relay loss, and frozen Phase A `spaceTransition` launch stub (`R33`–`R34`, `A19`).
- **Wave A5:** Implemented all four emergent biological swarm systems in zero-GC SoA pools: Probe Mills and Vortex Lures, *Physarum* self-pruning arterial networks with 1 batched 3D ribbon draw call, Shimmering Defense Waves and Thermal Sink Balls, and Corrupted Salvage with Quarantine Smelters (`R23`–`R26`, `A15`–`A16`).
- **Wave A6:** Passed the 400-run policy-bot parity gate (`4` bots × `5` species × `20` seeds) and extended `RG-10` performance benchmark to W10 Standard and Hostile (`< 2.0 ms/step`, `A19`–`A20`).
- **Wave A7:** Added `tools/build_v2_bundle.py`, built `/tmp/nmb_playable_m2.html`, added and passed `tests/m2_visual_e2e.py` (`A22`) and `tests/m1_visual_e2e.py` on both HTTP server and `file://` standalone bundle, and verified `scripts/check.sh`.

## Verified Metrics

- Draw calls (W9 active Physarum arteries, Surface / Region / Orbit): `12` (`<= 20` cap).
- In-page W9 sim step time: `0.45 ms` (server) / `0.70 ms` (bundle) (`< 2.0 ms/step` gate).
- Visual E2E (`tests/m2_visual_e2e.py`): `8/8 PASS` on server and `8/8 PASS` on `/tmp/nmb_playable_m2.html` (`0` console errors, `0` page errors, `0` external requests, `0` horizontal overflow).

## Next Step

Run fresh-context verification review on `feat/m2-phase-a` HEAD, merge the Lane B PR into `origin/main`, and start Phase B (Milestone 3: Space and Dyson Sphere).
