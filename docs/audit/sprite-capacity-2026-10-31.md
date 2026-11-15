# Maximum-upgrade enemy capacity — October 31, 2026

**WITHDRAWN FROM GAMEPLAY PLANNING:** the Administrator rejected these test conditions. Retain this report only as historical diagnostic evidence. Do not use its enemy-count recommendations, FPS boundary or provisional budget for balance or gameplay caps. Benchmark redesign is deferred while code cleanup resumes.

Measured on the NVIDIA RTX 3080 through native Edge/D3D11, at 2560×1263 CSS pixels and DPR 1.5 (approximately 3840×1895 rendered pixels). Game implementation: `f503bb3`, v48. Browser audio was forcibly muted.

## Result

The current doubled-emission, maximum-upgrade workload has a roughly **100–250 enemy average-60-FPS boundary** in this deliberately concentrated scene. 100 averaged 62–65 FPS across the original and confirmation samples; 250 was already just below 60, with substantially worse tails. **This is not a locked-60 guarantee**: at 100 enemies p95/p99 frame times were approximately 20.9/27.8 ms. There is little reliable headroom even at low enemy counts. Do not lock gameplay to a claimed universal maximum from this one sweep.

The limiting cost is primarily simulation under the combined weapon/AI workload. The results do not support blaming the new sprite art alone. Profile the active weapon collision, repeat and siphon paths before choosing a large population cap. A practical temporary design assumption is roughly 100 simultaneous on-screen enemies for this extreme build on this PC, followed by optimization and repeat testing; that is an experimental planning value, not a production cap change.

## Corrected doubled-workload sweep

| Live enemies | Average submitted sprites | Average FPS | p95 frame ms | p95 total CPU ms | p95 simulation ms | p95 drawing + HUD ms | Samples |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 67.8 | 20.8 | 8.4 | 6.0 | 3.4 | 814 |
| 25 | 25 | 61.3 | 20.9 | 19.4 | 16.5 | 4.6 | 737 |
| 50 | 50 | 62.8 | 20.9 | 18.0 | 13.8 | 4.5 | 754 |
| 100 | 100 | 62.1 | 20.9 | 18.2 | 14.3 | 4.5 | 746 |
| 250 | 250 | 59.9 | 27.7 | 24.3 | 19.8 | 4.7 | 719 |
| 500 | 500 | 43.2 | 41.7 | 39.4 | 35.9 | 5.9 | 517 |
| 1,000 | 1,000 | 29.6 | 62.5 | 60.3 | 55.2 | 6.4 | 355 |
| 2,000 | 2,000 | 15.6 | 90.3 | 86.2 | 80.4 | 7.1 | 187 |
| 4,000 | 4,000 | 8.6 | 166.7 | 167.1 | 161.0 | 6.8 | 102 |
| 8,000 | 8,000 | 4.9 | 326.4 | 325.1 | 317.8 | 7.9 | 59 |
| 16,000 | 15,981 | 2.8 | 423.5 | 421.1 | 412.8 | 10.7 | 33 |

### Hard-floor invulnerability confirmation

The first corrected sweep completed through 16,000 enemies; its 32,000 setup aborted when a test enemy died. Those completed lower-count samples retained their population. A hard positive health floor was then added, and 100/250 enemies plus the 32,000 extreme were tested separately. This is explicit test-method provenance, not a seamless single run. Overflow floor events can suppress later same-tick health-change effects and are reported below. The health accessor itself adds fixture overhead at high population; the 32,000 case proves retained/submitted population, not exact worst-case throughput. Both boundary confirmations had zero floor events.

| Live enemies | Average submitted sprites | Average FPS | p95 frame ms | Floor events |
|---:|---:|---:|---:|---:|
| 100 | 100 | 64.6 | 20.9 | 0 |
| 250 | 250 | 58.7 | 27.8 | 0 |
| 32,000 | 32,000 | 0.8 | 1409.8 | 53616 |

The largest tested population was **32,000 live enemies**. Larger broken cases are included to show scaling, not playability. The renderer has a 60,000-entry configured population capacity; that allocation limit is not evidence of playable capacity. Beyond the frame budget, the production-style 50 ms catch-up cap slows simulated time, so the highest-count cases do not sustain full-speed weapon/AI clocks. Low-sample high-count percentiles are descriptive only. No GPU-only FPS ceiling is inferred from CPU drawing/submission time.

## Workload verification

- All 18 weapon paths rank 10 at Cosmic, the highest implemented positive-power rarity; all eight weapon legendary types at their rank caps; all six weapon mythics; both supported automations; all 96 current permanent nodes. 202 card applications recorded. Omniversal is an inert zero-power display tier and was excluded.
- Normal full-max count fields were doubled: BMR 61→122 requested rounds, NAM 61→122 requested cores, DRN 24→48, CLR follow-ups 60→120, SLC shadows 12→24. SWP mythic paths, arrival echoes, CLR mythic repeats and the sniper stream were also doubled. Engine emission budgets were increased in the isolated test to permit doubled work; observed live peaks reached roughly 3,200 projectiles and 32 NAM cores. Singleton effects and some secondary caps remain; this is a doubled-emission stress test, not literally two independently simulated players.
- All six manual weapons triggered; normal automatic sweeps, micro-drone effects, snipers, shadows, rifle echoes, recasts and NAM repeats ran through real game update paths. Manual inputs overlap deliberately. CLR includes full-charge time. SLC arrival attacks run while player/camera position is restored, preserving an on-screen test population.
- Player invulnerable and resources unlimited. Enemies use replenished 1e12 health; every completed sample retains exactly the requested population, with zero density culling. Viewport clipping can still exclude a small number of displaced enemies; average submitted counts are reported separately. This preserves measurable health changes needed by hit-triggered effects.
- Mixed active enemy families, periodic elites and fixed maximum intelligence; concentrated pursuit/NAM attraction creates heavy collision work and overdraw. Quality remains 100%, zoom .55, HUD included.
- Four simulated seconds of warm-up plus three wall-clock seconds, followed by 12 wall-clock seconds per population. Native presentation follows the production 90 Hz gate and 60 Hz fixed-step simulation. Independent p95 simulation/draw values must not be added; total CPU has its own measured percentile.

## Scope and rejected setup results

The first setup probes are **not valid gameplay limits**. They exposed software graphics in the bundled browser, the zero-power Omniversal sentinel, omitted HUD work, display-rate-dependent simulation, stock density culling, and finally the 1e100-health precision problem. The last problem can suppress effects that compare health before/after a hit. Those probes were discarded as capacity evidence. The corrected hardware sweep above uses replenished 1e12 HP and raw sprite submission.

OVR was excluded because slowing enemy clocks would make this capacity test easier. Kill/death/pickup churn is absent. All permanent branches are granted together. Ordinary gameplay layouts, spread-out enemies, lower rarity builds, different GPUs/resolutions and longer thermal runs will differ. No gameplay balance, Card Editor data, source engine caps or art assets were changed.

## Reproduce and validate

See [benchmark instructions](../../bench/capacity/README.md). Raw evidence: [corrected hardware run](../../bench/results/capacity-rtx3080-hit-accurate.json). The validator checks unchanged population, zero culling, actual submitted sprites, max paths/mythics/automation, and all manual triggers. Baseline and final normal-game smoke passed. The completed hard-floor confirmation passes the capacity workload validator; the primary source file honestly retains its aborted-32,000 error. [Confirmation evidence](../../bench/results/capacity-rtx3080-invulnerability-confirm.json).
