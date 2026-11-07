# CC environment check (2026-11-03)

Brief: `docs/tasks/archive/cc-env-check.md`. Commit tested: `main` @ `6e6fae7` (`GAME.version` 53). One browser job at a time.

## Results
| # | Command | Result | Numbers |
|---|---|---|---|
| 1 | `python3 tools/smoke.py` | **PASS** | 300 enemies, sim 0.45 ms, draw 0.34 ms, drafting ok |
| 2 | `python3 tools/equiv.py --ref b02e42c` | **EQUIVALENT** | digest 1db105cf94086246 both sides (44 s) |
| 3a | `python3 tools/bench.py bmr-4000 --label cc-baseline` | ran, 0 page errors | 7.7 fps, p95 200 ms, p99 400 ms, sim 5.73 ms, draw 2.62 ms, WebGL2 100% |
| 3b | `python3 tools/bench.py mixed-4000 --label cc-baseline` | ran, 0 page errors | 5.7 fps, p95 400 ms, p99 450 ms, sim 8.93 ms, draw 4.09 ms, WebGL2 100% |
| 4 | `python3 tools/drawprof.py bmr-4000 mixed-4000 --json docs/audit/cc-env-drawprof.json` | ran | see below |
| 5 | `python3 tools/screens.py --out <scratch>` | 6 screens, **0 page errors** | start, skills, history, settings, pause, results |
| 6 | `python3 tools/music/mixlive.py` | ran | music minus effects while firing **+3.0 dB** (Nov 3 ref +2.0; target ~+2) |

### drawprof (48 frames each, 0 terrain bakes in window)
| | bmr-4000 | mixed-4000 | mixed / bmr |
|---|---|---|---|
| sim | 6.07 ms | 8.29 ms | 1.37x |
| draw | 2.49 ms | 3.75 ms | 1.51x |
| drawGround | 1.44 ms | 0.91 ms | 0.63x |
| drawShields | 0.61 ms | 1.63 ms | 2.67x |
| drawEnemyStates | 0.60 ms | 1.51 ms | 2.52x |
| drawSwarm(GPU) | 0.63 ms | 1.08 ms | 1.71x |
| drawArsenal + drawResponse(+Overlay) | 0.06 ms | 1.37 ms | — |

Top-level `drawBase` 3.48 / 4.87 ms includes its children. mixed-4000: 102 elites, 3647 links, 672 external NVN.

### mixlive detail
| state | music dB RMS | sfx dB RMS |
|---|---|---|
| music only | -24.1 | — |
| BMR firing | -24.0 | -27.0 |

Nov 3 reference (AGENTS.md): music -23.5, BMR fire -25.6 (= +2.1). Today: SFX 1.4 dB quieter, music 0.5 dB quieter → +3.0.
Not investigated (no code change allowed; headless audio timing varies run to run). Candidate for a repeat run; no
decision taken on the trim.

## Versions
- Python 3.13.18, Playwright (Python) 1.63.0, Chromium 153.0.8010.12 (pre-installed `/opt/pw-browsers`), ffmpeg 6.1.1-3ubuntu5
- numpy / scipy 1.18.1 / soundfile 0.14.0 / numba 0.68.1 (llvmlite 0.50.0)
- 4 vCPU, headless SwiftShader: relative comparisons only.

## Setup problems
1. **This session did not run in the "NMB validation" environment** (no setup script ran): Python Playwright, scipy,
   soundfile, numba were missing; repo was not pre-cloned. Installed manually with pip.
2. First `pip install` of all five packages hung >10 min at 0% CPU; a single-package retry with `--timeout 30`
   completed in seconds. Network (pypi.org) was fine.
3. `bench.py` writes `bench/results/<label>-v<version>.json` and the second scenario **overwrites** the first with the
   same label (only mixed-4000 survives). Copied to `docs/audit/cc-env-bench-mixed-4000.json`; bmr-4000 numbers are
   from stdout above. Candidate for a tool fix (merge or per-scenario file) — not done here (no tool edits allowed).
4. Repo attach with push access was denied by the session's auto-mode permission classifier; read access was granted.

## Files
`docs/audit/cc-env-check.md`, `docs/audit/cc-env-drawprof.json`, `docs/audit/cc-env-bench-mixed-4000.json`. No game code changes.
