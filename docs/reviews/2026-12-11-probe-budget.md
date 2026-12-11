# Probe budget measurement (2026-12-11, CPU sim only)

As of 2026-12-11 16:29 CST. Code: 64bc707. Machine: 4 vCPU Xeon 2.1 GHz, Node 22, no GPU; render cost not measured.
Scene: RG-10 (Eco bot, myrmidon, m25 on, played to W10), 200 warm-up + 6,000 timed `eng.step(0.1)` calls.
Harness choices: victory switch disabled on the instance; probe counts held by direct spawn/trim. Normal play does neither.

## Cost per probe (least-squares fit)

| kind | p50 | mean | p99 |
|---|---|---|---|
| regular probe | 0.87–1.27 µs | 0.88–1.34 µs | 1.32–2.45 µs |
| 1,000 swarm probes | 0.76 µs | 0.71 µs | 1.17 µs |

Swarm cost is nearly flat because each tick integrates at most about 32,768 swarm probes (K-block time slicing).

## Step time at the current 650 regular probes

p50 1.32–1.47 ms, mean 1.35–1.50 ms, p99 2.26–3.35 ms. The 2.0 ms p99 target (R-spec) is **not met** today. Run-to-run p99 noise: about ±0.6 ms.

## Largest counts per budget (straight-line fits)

| budget (step only) | regular, p99 | regular, mean | swarm (650 regular) |
|---|---|---|---|
| 2.0 ms | not met at 650 | 1,126–1,431 | mean: about 366,000; p99: none |
| 60 Hz (13.3 ms) | 5,155–8,657 | 9,596–14,173 | 524,288 (pool cap) |
| 120 Hz (6.7 ms) | 2,439–3,596 | 4,617–6,617 | 524,288 |
| 144 Hz (5.6 ms) | 1,987–2,753 | 3,788–5,357 | 524,288 |

Frame budgets = 80% of one frame, with zero render cost. Swarm rows are a worst case (every cell contested).
Scripts and raw results stayed in the session scratchpad (probe_budget.mjs, run_all.sh, analyze.mjs, 21 JSON files).
