# Phase F Gap Analysis & Remediation Plan (2026-12-13)

## 1. Executive Summary

Phase C gameplay logic is complete (`105/105` requirements LIVE on `main` at `0723739`), and the `swarm64k` K-block GPU pipeline is already wired in `src/sim/swarm64k.js` and `src/renderer.js`. However, **the live game (`v2.html` + `src/renderer.js` + `src/space_renderer.js`) still renders the 2026-12-12 "Blend / Probe Rebuild" look** (`docs/reviews/2026-12-12-probe-rebuild/basin.png`) and suffers from six concrete disconnects against the locked Phase F vision (Picture-Book Concept Style + Iter 3 Photoreal Style 3 graphics, Hybrid Palette diamond probes, smooth kinematic melee, and 4,000 Thinking + 524,288 Swarm probes).

---

## 2. Verified Gaps (Code & Repo Evidence)

| # | Area | Current State on `main` (`0723739`) | Locked Phase F Target | Root Cause & File Evidence |
|---|---|---|---|---|
| **G1** | **Terrain, Core & Structures** | Smooth muddy-olive procedural 81,920-tri sphere, bright neon-cyan ground ribbons, glowing cyan stepped-pyramid Core, pink/white upright kite probes (`basin.png`). `DPR` capped at `2` (`src/renderer.js:3212`). | **Iter 3 Style 3 Photoreal + Picture-Book Concept Style:** silver-gelatin volcanic caldera, baked heightmap/AO/noise, jagged wet shoreline, reflective rain puddles, exact tapered split-obsidian floating Core, monolithic basalt structures, `DPR <= 1.0`, `<= 20` planet draws. | Visual rebuilds on `main` stopped at PR #114 (`Blend` look); Iter 3 shaders/assets were never committed into `src/renderer.js` or `previews/`. |
| **G2** | **Probe Scale (4K Thinking + 524K Swarm)** | `src/sim/probes.js:116` caps player Thinking probes at **`650`**. `m25.swarm64k` (`262,144`–`524,288` cap) receives **0** probes until player count passes `650`. Meanwhile `GAME.maxRenderedProbes = 131072` (`src/catalog.js:65`) over-allocates full SoA arrays in `src/sim/state.js:94`. | **4,000** every-tick flat-SoA Thinking probes (`64×48` spatial hash) + **524,288** K-block Swarm probes (`32,768/tick`) with mandatory GPU velocity extrapolation (`pos + vel * sliceAge`) in `SWARM_VS`, active early enough to feel like a living ant-colony superorganism. | Legacy `650` cap stayed hardcoded in `probes.js:116`; `swarm64k` only triggers on overflow > 650; `maxRenderedProbes` was bumped to 131k without tightening the Thinking tier to 4,000. |
| **G3** | **Melee Combat Feel** | Probes jitter/buzz in place using `weaveAmp` (`0.04..0.10`) + `sepScale` (`6..16`) in `src/sim/probes.js:1883-1905` while `src/sim/combat.js` runs statistical HP subtraction per 3×3 grid cell. | **Smooth, non-quivering kinematic melee:** critically damped orbital-arc lunges, directional contact recoil, crisp flush-contact spark bursts, readable front-line clashes. | Combat movement uses un-damped sinusoidal weave + strong repulsion impulses rather than damped kinematic engagement arcs. |
| **G4** | **Core Gameplay Bugs (Harvest, Aerial Rivals, Slow Start)** | 1) `src/renderer.js:4784` draws harvest/siphon beams up to `0.045` (**10×** `M25_CONTACT_HARVEST_R = 0.0045`); `probes.js:2873` stops probes at `0.008–0.0125`. 2) `probes.js:268` spawns `14–52` flying `isAerial = 1` rival probes in Window 1. 3) Player starts with `1` probe + `12.5–19s` rep cooldown while 14 rivals reach `200+` probes in 40s. | Ant-like flush contact harvesting (`<= 0.0045`), grounded early rivals (`0` flying enemy probes in W1–W2), brisk player colony bootstrap. | Fixed on branch `fix/probe-bugs-and-live-sandbox` (`src/sim/probes.js`, `src/renderer.js`), verified `108/108` M1 E2E PASS + `rAir: 0` in W1. |
| **G5** | **Space View, Dyson Sphere & Gas Giants** | `src/space_renderer.js` draws flat 2D glowing star discs (`_progDisc`) and a simple 2D ring arc; planets are flat shaded circles. | **Concept-Book Space Art (`<= 24` Space draws):** dark 3D Spherical Dyson Shell with progressive obsidian-graphite tiles & golden collector seams, turbulent banded & ringed Gas Giants with planetary ring shadows, light-speed Quorum rings. | `space_renderer.js` was built for M3 functional reachability, not the Picture-Book / Iter 3 visual pass. |
| **G6** | **HUD, Card Draft & Opening Cinematic** | `v2.html` boots into a modal dialog over a bare sphere; card draft uses legacy M1/M2 styling; no Needle Ship opening cinematic exists in `v2.html`. | **Style 1 hairline HUD**, **exact Hybrid Photoreal Pick 2/5 Draft** (dark obsidian glass, `01 // TITLE`, gold accent bar, technical wireframe SVG, tabular telemetry), and **Opening Cinematic** (untouched system → smaller sleek Needle Ship firing light streaks → random streak → impact → half-buried seed → Crater Time-Lapse → Awakening). | Phase F visual UI & intro pipeline has not been authored in `v2.html` / `src/main.js` yet. |

---

## 3. Ordered Remediation Plan (Phase F Execution Waves)

Each wave ships as a bounded PR on a feature branch with `scripts/check.sh`, `tools/build_v2_bundle.py --verify`, and before/after in-game visual proof (per `docs/DECISIONS.md` Visual Gate):

### Wave F0 — Land Gameplay Bug Fixes & Live Engine Sandbox (In Progress on `fix/probe-bugs-and-live-sandbox`)
- **Files:** `src/sim/probes.js`, `src/renderer.js`, `src/ux/sandbox_drawer.js`, `src/main.js`, `v2.html`, `tools/build_v2_bundle.py`.
- **Scope:** Merge flush ant-like contact harvesting (`<= 0.0044` sim / `<= 0.0068` contact spark), grounded early rivals (`0` aerial rivals W1–W2), faster early player replication bootstrap, and the 6-tab Live Sandbox Drawer (`SBX` / `?sandbox=1`) wired directly to the real WebGL2 engine.
- **Proof:** `108/108` M1 E2E PASS, M2.5 functional/Contract-E PASS, live browser verification on bundled `nmb_live_sandbox.html`.

### Wave F1 — Lock the 4,000 Thinking + 524,288 Swarm Budget & GPU Extrapolation
- **Files:** `src/catalog.js`, `src/sim/state.js`, `src/sim/probes.js`, `src/sim/swarm64k.js`, `src/renderer.js`.
- **Scope:**
  1. Right-size Thinking probe pool (`4,000` every-tick flat-SoA, `64×48` spatial hash) instead of allocating `131,072` unused full-SoA slots while capping player probes at `650`.
  2. Feed `swarm64k` (`524,288` pool, `32,768/tick` K-block) smoothly from Window 1 onward as colony mass scales, so players see thousands of real probes flowing like ants early and hundreds of thousands late.
  3. Audit & verify `SWARM_VS` GPU velocity extrapolation (`pos + vel * sliceAge`) in `src/renderer.js` for zero K-block stutter, and lock `DPR <= 1.0`.
- **Proof:** Bench page / `drawprof.py` confirms `<= 20` planet draws, `0%` dropped frames at 4K Thinking + 524K Swarm, and `m4: false` Golden Hash preserved.

### Wave F2 — Smooth Non-Quivering Kinematic Melee Combat
- **Files:** `src/sim/probes.js`, `src/sim/combat.js`, `src/renderer.js`.
- **Scope:**
  1. Replace un-damped `weaveAmp` / `sepScale` melee jitter with critically damped kinematic engagement arcs (approach → curved lunge → flush contact strike → brief recoil).
  2. Add pooled, zero-new-draw contact clash sparks in the existing line/particle batch so melee front lines read cleanly at Surface, Basin, and Region zoom.
- **Proof:** In-game Basin combat capture (before/after) + zero regression on `T3-PAIR-02` and `m4_parity.test.mjs`.

### Wave F3 — Iter 3 Photoreal Style 3 Planet Renderer (Caldera, Wet Shoreline, Split-Obsidian Core, Monoliths, Hybrid Diamond Probes)
- **Files:** `src/renderer.js`, `src/tokens.js`.
- **Scope:**
  1. Replace the muddy-olive sphere shader with **baked heightmap + AO + volcanic basalt noise textures** (`0` per-frame raymarching) producing the silver-gelatin volcanic caldera, jagged wet shoreline, and specular rain puddles.
  2. Replace the cyan pyramid Core and structures with the **exact tapered split-obsidian floating Core** and **monolithic faceted basalt structures** (Core, Hub, Relay, Foundry, Cache, Heliostat, Mass Driver, Tether, Avatar, Rift Tap, Trial Array).
  3. Replace the pink/white flat kite billboards with **Hybrid Palette faceted diamond probes** + ground/puddle specular reflection pass inside the existing instanced probe batch (`<= 20` planet draw calls total).
- **Proof:** Side-by-side in-game screenshot vs Iter 3 reference image at Surface, Basin, Region, and Orbit zoom (`docs/DECISIONS.md` Visual Gate).

### Wave F4 — Concept-Book Space Renderer (3D Dark Spherical Dyson Shell & Banded Gas Giants)
- **Files:** `src/space_renderer.js`.
- **Scope:**
  1. Replace the flat 2D star disc with a **3D-shaded incandescent star + progressive dark obsidian-graphite Spherical Dyson Shell** with golden-amber collector seams, ring closure glow, and light-speed Quorum rings.
  2. Add baked turbulent atmospheric band textures + anticyclonic storms + tilted translucent icy rings with planetary shadows for Gas Giants (`<= 24` Space draw calls total).
- **Proof:** Space zoom screenshots (System, Dyson close-up, Gas Giant close-up) + `drawprof.py` `<= 24` Space draws.

### Wave F5 — Style 1 Hairline HUD, Exact Hybrid Photoreal Pick 2/5 Draft & Needle Ship Opening Cinematic
- **Files:** `v2.html`, `src/main.js`, `src/ux/intro_cinematic.js` (new).
- **Scope:**
  1. Restyle top HUD to **Style 1 hairline telemetry** (`>= 88%` unobstructed canvas, `R80`).
  2. Restyle Introspection Pick 2/5 Card Draft to match the **exact Hybrid Photoreal reference** (dark obsidian glass, `01 // TITLE`, gold accent bar, technical wireframe SVG, tabular telemetry).
  3. Implement the skippable **Opening Cinematic** (untouched system → smaller sleek Needle Ship firing fine light streaks → follow random streak → crater impact → half-buried seed → Crater Time-Lapse → Split-Obsidian Core Awakening).
- **Proof:** Full desktop E2E visual run (`1440×900`, `0` console errors, `0` overlaps) + Maintainer visual sign-off.
