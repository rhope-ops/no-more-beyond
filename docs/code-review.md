# Code review: v37 as imported (2026-10-29)

Measured with Chrome DevTools CPU profiling, JS coverage and DOM-write counting in headless Chromium (`bench.js` scenarios plus a natural run). Headless rendering is GPU-bound, so the measurements below concern JavaScript and DOM work, not GPU cost.

## Verdict

The per-frame engineering is mostly sound; the architecture is not. Hot paths were written with care, but every revision was appended as a new layer instead of changing existing code, so the codebase carries large amounts of overridden and duplicated work.

## What was done well

- **Object pooling** for enemies, bullets, particles and gems. Garbage collection is 0.2–0.8% of samples.
- **Spatial grid** with incremental re-bucketing (`density.js`), so collision checks are local.
- **Staggered AI** (`updateConvergenceSwarm`): far enemies update every 4–32 ticks; separation samples 2 neighbors instead of all pairs.
- **Instanced WebGL2 swarm** with a canvas fallback; tile-based overdraw culling.
- **Explicit budgets** for every effect pool, matching the design doc.

## Problems, by evidence

| # | Problem | Evidence | Impact |
|---|---|---|---|
| 1 | Append-only layering | `start()` wrapped 16 times; ~100 functions fully replaced by later files but still shipped | Every change must trace several files; old logic can resurface |
| 2 | Code that never runs | 296 KB of 989 KB JS (30%) never executed in a full benchmark run (upper bound; boss, finale and some casts not exercised). `moon.js` 73%, `pressure.js` 71%, `siege.js` 63% unused | Parse/compile cost and reading cost for every session |
| 3 | Redundant DOM writes | 56 DOM writes per frame. The ability dock is rewritten by 3 layers (`refinement.js`, `convergence-art.js`, `fidelity.js`), about 39 writes/frame, whether values changed or not. The DPS readout is written by 4 layers (2.3 writes/frame) | Style/layout invalidation every frame on real devices |
| 4 | Hottest JS is enemy update + grid rebuild | At 4,000 probes: `updateConvergenceSwarm` 27% and `updateSpatialGrid` 15% of JS time; the full grid pass runs every tick below 10,000 enemies | Main scaling cost; acceptable but improvable |
| 5 | Allocation in formatting | `formatDps` calls `toLocaleString` with options (builds a formatter each call), up to 4 times per frame; 1–2% of JS | Small, trivial to fix |
| 6 | Resolution thrash risk | `adaptResolution` resizes all 3 canvases when displayed FPS < 58 and recovers at ≥ 60, 4–8 s apart. `resize` was 1.4% of samples in a natural run. On a 60 Hz display, rounding jitter around 58–60 can oscillate | Periodic hitches from canvas reallocation; needs a real-device check |
| 7 | Stale configuration | NVN costs 20/35/40 in `catalog.js` and `nevenite.js`, overwritten to 30/50/75 at startup; `GAME.version` set by 9 files; legacy 20-item `upgrades` table in the core | Misleading to anyone reading the obvious file |
| 8 | Dead developer tools | `#qa` panels in 9 files only work on host `terminal.local` | Noise |
| 9 | Missing build tooling | `card-art.js` (261 KB) generator script absent | Card art can only be hand-edited |
| 10 | No automated checks | No tests or smoke check; only manual play | Regressions found late |

## Recommended order

1. **Quick wins (low risk, measurable):** single owner and write-on-change for the ability dock and DPS readout (≈ 56 → under 10 DOM writes/frame); cache number formatters; remove stale constants and `#qa` code; remove NAM Automation. Add a headless smoke test (game loads, run starts, no errors) to catch breakage.
2. **Consolidate while building the three-path split.** The split rewrites card and weapon-upgrade logic anyway. Build it as one owning module per system and delete the superseded layers, rather than adding layer 17. Each consolidation is checked with the benchmark and smoke test.
3. **Adaptive resolution hysteresis** after a real-device benchmark confirms the thrash.
4. **Enemy update / grid:** profile-guided tuning once the structure is consolidated.

A full rewrite is not recommended: the game works, and incremental consolidation removes most of the cost with far less regression risk.
