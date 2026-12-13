# Phase 8 All-Phases Reachability & Playtest Audit (2026-12-13)

## Summary

- **Requirements Audited:** `106` (`R1`–`R105`, `R62-HW`)
- **Live Reachability Status:** **`105 / 105` LIVE** (`0 PARTIAL`, `0 STUB`, plus `1 MAINTAINER_ACTION`: `R1` `legacy-twin-stick` git tag owned by Release Manager/Maintainer)
- **Phase C Acceptance Checks (`A82`–`A96`):** **`15 / 15` LIVE** (`0 PARTIAL`, `0 STUB`)
- **Single-File Bundle (`tools/build_v2_bundle.py`):** `56 / 56` `src/**/*.js` modules in `BUNDLE_ORDER`, `0` missing, `0` extra, `vm.Script` syntax & top-level scope check PASS
- **Automated Playtest Scenarios (A–F):** **`6 / 6` PASS** (`0` console errors, `0` console warnings, `0` page errors, `0` NaNs)

## Final 3 Phase C Reachability Wires Closed (`phase-8-reachability-complete`)

1. **`R97` / `A85` — Modular Heliostats (`placeHeliostat` / `destroyHeliostat`):**
   - Wired `Place Heliostat` radial action in `src/main.js` (`renderRadialOverrides`), unlocked at Window III+ via `progressiveDisclosureStage(engine.windowNum || 1).modularRelays` (cap 8 per faction, sunlit site required), calling `placeHeliostat(...)` toward the player Core.
   - Wired hostile rival raid/siege destruction of active player modular relays in `src/sim/combat.js` under `this.m4?.enabled`, calling `destroyHeliostat(relay, this)` (0 execution when `m4: false`, preserving `A82-01` Golden Hash bit-identically).
2. **`R105` / `A93` — Signal Spoof (`activateSignalSpoof`):**
   - Wired `Signal Spoof` radial action in `src/main.js` (`renderRadialOverrides`), unlocked at Window IV+ via `isSignalSpoofUnlocked(engine)` and `spoofUsesLeft(engine, 0) > 0`, calling `activateSignalSpoof(engine, 0, { shownDirection, shownScale })` with a decoy direction distinct from `engine.windowDirective`.
   - Wired deterministic cautious/opportunist rival hive Signal Spoof activation on Window IV+ rollover in `src/sim/economy.js` under `this.m4?.enabled` (without touching `rng.world` or `{ m4: false }`).
3. **`R103` / `A95` — Drift/Fidelity HUD Attribution Display (`m25Hud.getM4Attribution`):**
   - Added `#m4AttributionStats` inside `#railMemorySec` (`v2.html`) and populated it in `src/main.js` (`renderChronicle`) via `m25Hud.getM4Attribution(engine)` with up to 3 named Drift sources and up to 3 named Fidelity sources (hidden when `!engine.m4?.enabled`, 0 new GPU draws, preserves R80 `>= 88%` unobstructed viewport).

## Phase-by-Phase Reachability Matrix (`v2.html` -> `src/main.js`)

| Phase | Requirements | LIVE | PARTIAL | STUB | Maintainer Action |
|---|---|---|---|---|---|
| M1 | `R1`–`R22` (22) | 21 | 0 | 0 | 1 (`R1` git tag) |
| M2 | `R23`–`R36` (14) | 14 | 0 | 0 | 0 |
| M2.5 + Probe Scale | `R44`–`R92`, `R62-HW` (50) | 50 | 0 | 0 | 0 |
| M3 + D1 Space | `R37`–`R43`, `R74`–`R78`, `R83` (13) | 13 | 0 | 0 | 0 |
| Phase C / M4 | `R93`–`R105` (13) | 13 | 0 | 0 | 0 |
| **Total** | **106** | **105** | **0** | **0** | **1 (`R1`)** |

## Automated Playtest Results (Scenarios A–F on Live `v2.html`)

- **Scenario A (Fresh Game Boot):** PASS — `m4: true`, `m25Live: true`, Orientation -> Introspection -> Accumulation transitions, active moving probes, 0 console/page errors.
- **Scenario B (10-Hour-Old Save Catch-Up):** PASS — bounded offline catch-up (`<= 1` window, 0 queued drafts), finite resources, 0 NaNs.
- **Scenario C (Esc Menu & New Game):** PASS — `Escape` pause/resume, `M` mute toggle, 2-click New Game confirmation resets cleanly to Window I Orientation.
- **Scenario D (Full M2.5 + Phase C Live Loops):** PASS — Tap=Ping / Hold=Gaze, Thinking Overlay (`0` extra GPU draws, `<= 3` lines, hidden in Theater `H`), Interrupts & Threat Ticker, Umbra Eclipse, Space cards in Introspection.
- **Scenario E (Space Transition, Space Actions & NG+):** PASS — all 5 Space HUD tabs (`orbital`, `fleet`, `dyson`, `hazards`, `ngplus`), O2S, Mass Driver, Shepherd, Jammer, Star-Lifting, Dyson Trial, Megastructure, Whip-Sling, Interstellar Seed, and NG+ jump (`ngCycle: 1`).
- **Scenario F (Frame-Time & Telemetry):** PASS — `NMBEngine` ownProps `262 <= 268`, GPU planet draw calls `11 <= 20`, `0` NaNs across probes/resources/swarm, `0` console/page errors.
