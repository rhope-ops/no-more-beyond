# Westerlund Combat Base (`ag/combat`, 2026-12-31)

## What works and what was proved
- **Branch base:** merged `origin/main` and `7ad0969e` onto `claude/nmb-rules-41`, keeping rules 41 everywhere they differ (multi-line lock ring, flat 170 railgun, 30% kill/disable windows, single round siege shield, bow-aiming siege gun, chaff alert at ring, `RULES = '41'`).
- **Four strong missiles + no in-battle prose:** Breaker/Torpedo/Pulse/Disruptor picker before each battle; battle briefs and HUD suppress old missile/chaff explanations (`ladder-run.test.mjs` verifies).
- **Hull damage carry-over:** won battles carry own hull % into the next battle (`Run.hull` -> `battle({ hull })` -> `Fight`), shield resets to full each battle, losses grant a fresh ship, `Run.load()` preserves carry-over, and `margin()` / `beaten()` scale by starting `hull0`.
- **All nine faction explosions + break-apart strands + lesson:** UIC open-cell foam, 6 faction strand types (`lock-strands.js`), and repaired lesson merged and tested (`lock-strands.test.mjs`, `fx-tiles.test.mjs`, `lock-compare.test.mjs`, `lock-lesson.test.mjs` all pass).
- **Explosion lightening (`fx-nova.js`, `fx-tiles.js`):** hoisted loop invariants (`LEAN2`, `WARM_IN`), precomputed per-blast arrays in `ready()` (`exu`/`jsn`/`spc`), early-outs before `veins`/`grain` (`gfd`/`uic`/`nmb`/`cng`/`asi`), cached `shard()` planes, trimmed sub-pixel octaves (`grain` 4, `veins` 3), tightened budgets (`NEAR=24, MOST=48, LEAST=16, WORK=2.6e6, STORED=1.6e6`), `q.near = d <= R * 1.05`, relaxed steady-state `round(a)`.

### BEFORE vs AFTER — 12-battle test-player win table (`n=10` seeds/battle, `tested` hand)
| Battle | Before win% (avgHull / avgT) | After win% (avgHull / avgT, strong/fight) | Carry-over 12-run (n=6) |
|---|---|---|---|
| 1. runner | 100% (99 / 39s) | 100% (99 / 34s, 2.2) | 100% (100→92%) |
| 2. tail | 70% (39 / 93s) | 100% (91 / 53s, 2.5) | 100% (92→76%) |
| 3. rockets | 90% (76 / 61s) | 90% (75 / 59s, 3.0) | 100% (76→49%) |
| 4. spinal | 100% (90 / 61s) | 100% (91 / 57s, 3.0) | 83% (49→37%) |
| 5. pack | 90% (62 / 90s) | 80% (63 / 82s, 2.9) | 83% (54→37%) |
| 6. elite | 100% (86 / 63s) | 90% (88 / 56s, 3.3) | 83% (54→48%) |
| 7. screen | 100% (94 / 73s) | 100% (93 / 68s, 3.0) | 100% (64→54%) |
| 8. captain | 80% (68 / 81s) | 100% (80 / 62s, 3.1) | 67% (54→29%) |
| 9. all | 80% (62 / 77s) | 90% (88 / 74s, 2.9) | 83% (63→47%) |
| 10. six | 90% (77 / 87s) | 90% (62 / 83s, 2.9) | 50% (64→24%) |
| 11. pack+2 / rep1 | 70% (41 / 92s) | 80% (40 / 74s, 2.9) | 67% (74→36%) |
| 12. six+2 / rep2 | 90% (53 / 118s) | 80% (45 / 110s, 2.4) | 83% (70→50%) |

### BEFORE vs AFTER — Explosions (`bench_ab.py`, 512x512 WebGL2 SwiftShader, back-to-back)
- Multi-blast `lock-compare` scenarios (`new / old` ratio): `one` **1.65x → 0.99x** (3.55x faster), `three` **1.39x → 1.03x** (2.83x faster), `large` **3.26x → 2.46x** (2.89x faster), `guild` **2.24x → 1.95x** (1.85x faster).
- Single-blast direct speedup & pixel diff (`MAE/255`): `spc` **-55.5%** (MAE 0.27), `mma` **-59.5%** (1.92), `uic` **-39.6%** (1.15), `asi` **-32.9%** (2.48), `gfd` **-28.4%** (0.93), `cng` **-19.8%** (3.41), `nmb` **-16.6%** (1.77), `jsn` **-13.6%** (2.00).

### End-to-end headless Chrome 12-battle playthrough
- Played all 12 battles of `ladder.html` in `/usr/bin/google-chrome` (including reload via `Continue, 6 of 12 done`), finishing with **12/12 rows, 0 console errors, 0 page errors, 0 missing files**. Verified Battle 1 damage (`110→64`, 58%) carried cleanly through Battles 2–12 with full shield (`46/46`) each battle and 4-missile picker active on every brief.

## How to open
- Run `python3 -m http.server 8000` in repo root, then open `http://localhost:8000/previews/westerlund/ladder.html` (12-battle test) or `http://localhost:8000/previews/westerlund/lock.html` (single fight / explosions).

## Choices made
- Kept `RULES = '41'` and rules 41 behavior on all merge conflicts with `7ad0969e`.
- Updated only 2 `lock-few.test.mjs` assumptions that directly conflicted with rules 41 (`tail` cruiser starts bolting; siege ship uses single round shield, so 4-wall Breaker test uses a walled flagship while also testing siege round shield).
- Kept `SMALL = 44`, `STORED = 1.6e6`, and full tiled steps for `uic` to preserve explosion quality; tightened `ladder.css` vertical padding so Battle 1 brief and 12-row results fit without clipping.

## Visual and code checks
- **Screenshots:** `docs/reviews/2026-12-31-combat-base/` (6 JPGs, 680 KB total).
- **Visual check (Round 5):** `MAJOR 1, MINOR 12`. Images 1, 2, 3, 5, 6 have **0 MAJOR** (fixed Battle 1 button clip, combat HUD sharpness/RANGE occlusion, and 12-row results button clip). Remaining 1 MAJOR: Image 4's secondary right-hand green cloud (`fx.gas` half-res + small `pop` edge on `uic`, pre-existing from `7ad0969e`).
- **Code check:** `MAJOR 0, MINOR 3` on initial diff; all 3 MINORs fixed (`hull0`-scaled `margin`/`beaten`, updated `docs/tasks/westerlund-firing-solution.md`) and re-checked on final HEAD.
- **Checks passed:** `scripts/check.sh --fast`, `check_content.py --all`, `ladder-run.test.mjs` (21/21), `lock-strands` + `fx-tiles` + `lock-compare` + `lock-warn` + `lock-hud` + `lock-record` (102/102), `lock-few.test.mjs`, `lock-lesson.test.mjs`, `lock.test.mjs`, `lock-combat.test.mjs`.

## Not run / not proved
- Real desktop/laptop GPU frame times (all WebGL2 numbers measured on SwiftShader CPU renderer).
- Live audio playback and human playtest feel of carried-over hull difficulty across all 12 battles.
- Full GitHub Actions `browser` workflow (runs on PR/workflow dispatch).
