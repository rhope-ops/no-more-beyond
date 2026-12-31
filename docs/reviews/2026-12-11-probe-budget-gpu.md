# Probe budget on a real GPU (2026-12-11, benchmark page v3)

Input for the "probe scale" stage. CPU-only numbers for the same scene: `docs/reviews/2026-12-11-probe-budget.md` (on the M2.5 branch until it merges).

- Run: the Administrator's PC, 2026-12-11 17:17 CST. Chrome 158, 144.9 Hz, screen 2560×1440 at 1.5×, 0.1 ms timer, GPU timer available. Results relayed from the Administrator's paste.
- GPU model not confirmed: the relay says RTX 3080; the page reported "NVIDIA GeForce GTX 980" in the earlier Firefox run on the same PC.
- Page: https://claude.ai/artifact/CPmZDsTkvpciNYqzJn6UeG, version 1797030725-50c5 (builder: `tools/build_bench_page.py`).
- Scene: Window 10, Hostile, seed 20261211, Eco bot, M2.5 on, Basin camera; 2 s warm-up and 10 s per case.
- Validity: game speed 0.99–1.00× in every case; swarm drawn in 100% of frames.

| regular | swarm (live avg) | sim mean (ms) | draw mean (ms, CPU) | GPU mean (ms) | dropped frames | FPS |
|---|---|---|---|---|---|---|
| 650 | 42,730 | 1.24 | 2.56 | 3.19 | 1.7% | 141.5 |
| 650 | 65,139 | 1.59 | 2.50 | 3.32 | 1.5% | 141.8 |
| 650 | 129,634 | 1.64 | 2.40 | 3.36 | 1.4% | 142.0 |
| 650 | 257,718 | 2.05 | 2.90 | 4.44 | 7.8% | 132.8 |
| 650 | 521,034 | 2.19 | 2.92 | 4.87 | 5.5% | 136.2 |
| 1,300 | 42,058 | 2.02 | 2.30 | 3.50 | 1.0% | 142.6 |
| 2,600 | 42,489 | 2.62 | 2.28 | 3.48 | 3.2% | 139.5 |
| 5,200 | 42,562 | 3.78 | 2.34 | 4.44 | 8.4% | 132.0 |

## Notes for the probe scale stage

- The page's "fits" adds CPU work p95 and GPU mean, but CPU and GPU work overlap. Judge on dropped frames too.
- The live game runs one full sim step per frame (the 1× timing issue in `docs/reviews/2026-12-11-truth-audit.md`). Fix that first, then rerun the same page for the per-refresh-rate limits.
