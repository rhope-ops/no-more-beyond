# Fleet Count and Class-0 Strength Repair (2026-12-31)

## Part A: Strength table repair (`previews/westerlund/strength.js`)
- `STRENGTH.asi.level[0]`: `3.24 -> 1.84` (1 `asi` vs 2 `exu`, size 0: `100%` [N=60] -> `57%` [N=100]; `nmb` vs `asi` size 0 in `strength.test.mjs`: `31% -> 100%`).
- `STRENGTH.jsn.level[0]`: `2.65 -> 1.44` (2 `jsn` vs 3 `exu`, size 0: `100%` [N=60] -> `47%` [N=100]; `nmb` vs `jsn` size 0: `65% -> 100%`).
- Stored table broken by Part A (unrepaired per brief): `intel.test.mjs:10` (`intel-odds.js` 2/16 pairs old; needs `node intel-odds.mjs`). `cooling.test.mjs:77` also reports `jsn-A-ship1` 4 heat stops in 10 fights (limit `<= 3`) at `level[0] = 1.44`; `one-battle.test.mjs`, `research.test.mjs`, and `intel-answer.test.mjs` still pass.

## Part C: Fleet count tables (`fleet-count.mjs`, 206 matchups / 10,780 fights on 4 cores in 257.9 s)
**Typical warships & Table 3 substitutions (24-ship fleet = 1 DN, 2 BC, 1 BC Carrier, 8 Cr, 12 Fr + fighters):** Mainline armed hulls with working primary weapons (avoiding buried spines on `exu-P-ship1/2/4`; `exu-P-ship3` kept as Union DN for its 19 twin rails; Sovereigns match `docs/westerlund/ships.md`). Union lacks armed hulls in 251–500 m (Fr) and 801–1300 m (BC), so Union slots use `exu-P-role3` [Fr], `exu-P-role8` [BC], and `exu-P-role7` [BC Carrier, +48f]. Carriers >1300 m (`exu-P-role7`, `spc-R-role7`, `cng-O-carrier1`) take `clsOverride: 4` so every fleet has 1 DN, 3 BC (1 carrier), 8 Cr, 12 Fr. Union fallbacks: `gfd` (BC), `nmb` (Car), `spc` (BC), `mma` (BC), `uic` (BC, Car, Ftr), `asi` (Fr, Car), `xft` (Fr, BC, Car, Ftr).

### Table 1: 1v1 by class (N=60, max SE ±6.4%; mirrors + vs `exu`)
| Class | Mirror (`exu` / `nmb` / `jsn`) | `nmb` vs `exu` | `jsn` vs `exu` | `gfd` vs `exu` | `mma` / `cng` / `asi` vs `exu` |
|---|---|---|---|---|---|
| Fighter | 46.7% (36s) / 54.2% (10s) / 46.7% (72s) | 96.7% 13s (72/2%hp) | 17.5% 46s (7/47%hp) | 0.0% 50s (0/100%) | 0.0% / 0.0% / 20.8% (`spc` 13.3%) |
| Corvette | 37.5% (34s) / 47.5% (2s) / 55.8% (21s) | 100.0% 2s (100/0%) | 95.0% 24s (59/1%) | 45.8% 34s (8/28%) | 0.0% / 55.8% / 55.0% (`spc` 95.8%, `xft` 1.7%) |
| Frigate | — / 51.7% (27s) / 45.8% (29s) | (`exu` has no 251–500 m hull) | — | — | — |
| Cruiser | 50.0% (50s) / 54.2% (43s) / 50.0% (48s) | 100.0% 44s (100/0%) | 0.0% 48s (0/92%) | 61.7% 50s (31/11%) | 7.5% / 100.0% / 61.7% (`spc` 19.2%, `xft` 0%) |
| BC | — / 47.5% (286s) / 50.0% (39s) | (`exu` has no 801–1300 m hull) | — | — | — |
| Dreadnought | 50.0% (150s) / 50.0% (73s) / 49.2% (102s) | 100.0% 73s (100/0%) | 0.0% 150s (0/95%) | 0.0% 150s (0/52%) | 0.0% / 0.0% / 0.0% (`spc` 0%, `xft` 0%) |
| Sovereign | 50.0% (593s) / 50.0% (65s) / 50.0% (258s) | 100.0% 65s (100/0%) | 100.0% 258s (100/0%) | 100.0% 156s (100/0%) | 100% / 100% / 0.0% (`spc` 100%, `xft` 100%) |

### Table 2: Steps of `docs/westerlund/ships.md` (N=100, goal 40–60%)
| Step | `exu` | `jsn` | `gfd` | `nmb` | `mma` | `cng` |
|---|---|---|---|---|---|---|
| 1 Cr vs 2 Fr | 100.0% ±0.0% 58s 85/0% 0/2L | 0.0% ±0.0% 30s 0/86% 1/0L | 0.0% ±0.0% 40s 0/63% 1/0.2L | 93.0% ±2.6% 38s 65/2% 0.1/1.9L | 85.5% ±3.4% 55s 25/5% 0.2/1.9L | 100.0% ±0.0% 149s 100/0% 0/2L |
| 1 BC vs 3 Cr | 100.0% ±0.0% 91s 96/0% 0/3L | **43.0% ±5.0%** 59s 30/23% 0.6/2.3L | 99.0% ±1.0% 96s 96/1% 0/3L | 0.0% ±0.0% 56s 0/100% 1/0L | 91.0% ±2.9% 98s 50/2% 0.1/2.9L | 0.0% ±0.0% 110s 0/100% 1/0L |
| 1 DN vs 4 BC | 0.0% ±0.0% 72s 0/90% 1/0L | 0.0% ±0.0% 13s 0/100% 1/0L | 0.0% ±0.0% 72s 0/98% 1/0L | 100.0% ±0.0% 88s 99/0% 0/4L | 0.0% ±0.0% 72s 0/95% 1/0L | 50.0% ±0.0% 1800s 86/90% 0/0L (100 draws) |

### Table 4: Each Sovereign alone vs 1, 2, 3, 4 Union fleets (N=40; goal: beat 1, mostly beat 2 badly hurt, die to 3)
| Sovereign | vs 1 `exu` fleet | vs 2 `exu` fleets | vs 3 `exu` fleets | vs 4 `exu` fleets |
|---|---|---|---|---|
| `nmb-P-role10` | **100.0% ±0.0%** 95s 99/0% 0/24L | 0.0% ±0.0% 87s 0/71% 1/37.9L | 0.0% 79s 0/89% 1/38.2L | 0.0% 77s 0/92% 1/38.8L |
| `exu-P-ship5` | 0.0% ±0.0% 94s 0/92% 1/10.3L | 0.0% 92s 0/96% 1/9.8L | 0.0% 90s 0/98% 1/8.8L | 0.0% 84s 0/99% 1/7.7L |
| `jsn-A-ship4` | 0.0% ±0.0% 104s 0/95% 1/4.2L | 0.0% 101s 0/98% 1/4.4L | 0.0% 98s 0/99% 1/3.8L | 0.0% 88s 0/99% 1/3.3L |
| `gfd-A-ship4` | 0.0% ±0.0% 102s 0/92% 1/10.2L | 0.0% 100s 0/96% 1/9.5L | 0.0% 93s 0/98% 1/8.3L | 0.0% 81s 0/99% 1/7.3L |
| `spc`/`mma`/`cng`/`asi`/`xft` | all 0.0% 100–110s (0.1–5.3L) | all 0.0% 91–103s (0.1–5.5L) | all 0.0% 74–101s (0.2–5.8L) | all 0.0% 72–101s (0.1–5.6L) |

### Table 5: 3 fleets + Sovereign vs 3 fleets (N=20, goal > 50%; `sovSolo` = survival after escorts die)
- **All 9/9 factions win 100.0% ±0.0%:** `exu` 167s (48/0%hp, 66.5/72L); `jsn` 177s (59/0%, 63.3/72L, `sovSolo=93.5s` 1/20); `gfd` 153s (60/0%, 63.8/72L); `nmb` 98s (64/0%, 65.7/72L); `spc` 225s (63/0%, 63.5/72L); `mma` 200s (64/0%, 62.0/72L); `cng` 1387s (55/0%, 46.3/72L); `asi` 338s (62/0%, 40.0/72L); `xft` 309s (63/0%, 65.1/72L). Escorts outlived the battle in 8/9 factions (`sovSolo` triggered only 1/20 on `jsn`, `93.5s`).

### Table 6: Tactical toggles on 1v1 fleets (N=40, max SE ±8.0%)
| Matchup | Base (focus, F+T) | No fighters | No torpedoes | A=focus vs B=spread | Both spread |
|---|---|---|---|---|---|
| `exu` vs `exu` | 50.0% 142s (5/5%, 23.1/23.1L) | 48.8% 180s (8/7%) | 38.8% 141s (4/6%) | **92.5%** 152s (29/0%, 21.5/23.9L) | 45.0% 161s (10/11%) |
| `jsn` vs `exu` | 0.0% 92s (0/78%, 24/15.6L) | 0.0% 141s (0/62%) | 0.0% 108s (0/76%) | 2.5% 151s (1/41%, 23.9/21.2L) | 0.0% 144s (0/68%) |
| `gfd` vs `exu` | 87.5% 155s (11/2%, 22.2/23.8L) | 100.0% 148s (35/0%) | 80.0% 155s (11/2%) | 100.0% 144s (36/0%, 20.1/24L) | **0.0%** 185s (0/51%) |
| `nmb` vs `exu` | 100.0% 129s (26/0%, 22.9/24L) | 100.0% 158s (36/0%) | 100.0% 129s (25/0%) | 100.0% 126s (68/0%, 18.4/24L) | 100.0% 126s (68/0%) |
| `exu`+Sov vs `exu` | 100.0% 131s (69/0%, 21.9/24L) | 100.0% 152s (72/0%) | 100.0% 130s (68/0%) | 100.0% 144s (79/0%, 21.5/24L) | 100.0% 146s (78/0%) |

### Table 7: Sensitivity of Tables 2 (N=60) and 4 (N=30, vs 2 `exu` fleets)
- **T2 `jsn` 1BC vs 3Cr:** base `36.7%` -> `speed x0.5` `98.3%`, `speed x2` `6.7%`, `start 8km` `11.7%`, `start 25km` `58.3%`, `noMove` `100.0%`. (`nmb` 1Cr vs 2Fr: `98.3%` -> `82.5%` at `x2`, `70.0%` at `8km`; other T2 cells stay 0% or 100%).
- **T4 `nmb-P-role10` vs 2 `exu`:** base `0.0%` (87s, 38.3L) -> **`speed x0.5` `100.0%`** (195s, 46%hp, 48L), **`start 25km` `53.3%`** (182s, 17/32%hp, 0.5/43.9L), `speed x2` `0.0%` (45s), `start 8km` `0.0%` (32s), `noMove` `50.0% ±0.0%` (30 draws, 1800s, 38/5%hp, 0/36L). Other 3 Sovereigns stay `0.0%` across all 6 variants.

## Missed goals, single-number proposals (none tuned), and biggest drivers
- **Table 4 missed (8/9 Sovereigns lose to 1 `exu` fleet; `nmb-P-role10` beats 1 at 99%hp, dies to 2 at 87s):** 1 Union fleet carries `219` torpedoes (`197,100` armor-ignoring dmg at `t ~ 95s` vs `36,400` Sov HP+shield). Read-only `noTorps` check flips `exu`/`jsn`/`gfd` to `100%` vs 1f (`54/36/63%` hp) and `nmb-P-role10` to exact goal (`1f: 100% [99%hp]`, `2f: 100% [59%hp]`, `3f: 10% [0/22%hp]`). **Smallest 1-number change:** lower `TORPEDO.dmg` from `900` to `150` (or raise `TORPEDO.cellsPerTorp` from `8` to `32`).
- **Table 2 missed (only `jsn` 1BC vs 3Cr at `43.0%` genuinely hits 40–60%; `cng` DN vs 4BC is a 100/100 stalemate draw at 1800s, not a met goal):** Hull gun-count spread and BC torpedoes dominate class HP ratios (`exu`/`gfd`/`mma` DN all die to 4 torpedo-heavy BCs at `72s`). **Smallest 1-number change:** raise `Dreadnought` `hp` from `6500` to `11000` (after lowering `TORPEDO.dmg`).
- **What moved results most:** (1) **Torpedoes** (decided Table 4 completely at `t ~ 95s` and Table 2 DN vs 4BC at `72s`), (2) **Closing time / speed** (halving speed or starting at 25 km flipped `jsn` 1BC vs 3Cr from `37%` to `98%/58%` and `nmb-P-role10` vs 2f from `0%` to `100%/53%`), (3) **Focus vs Spread** (`exu` vs `exu` `A=focus` vs `B=spread` won `92.5%`; `gfd` vs `exu` swung from `87.5%` to `0.0%` when both spread).

## Review findings
- **Review 1 (`4e86b159`, 6 MAJOR, 2 MINOR) — all 8 repaired in `83fe5082`:** carrier `clsOverride: 4` on all fleets; stranded fighters end battle immediately on warship loss; gun-only `optRange`; PD `gunCanSee` arc check on torpedoes; spread penalty counts distinct engaged targets; Proof 5 verifies actual final ship HP/shield states plus `hits*dmg`; guarded secondary fighter pick; moved all engine constants to `SIM`.
- **Review 2 (`83fe5082`, 3 MAJOR, 1 MINOR) — all 4 repaired on HEAD:** (1) lowered great-gun probe range `11500 -> 11000` so `11000 * 1.05 = 11550 < 12000` (great-gun Sovereign mirror `jsn-A-ship4` now closes and kills at `258s`, tested); (2) unified `optRange` and `bestBearing` using exact `gunCanSee` free-bit + spinal-cone checks so blocked spinals cannot steer range (tested); (3) set `gfd`/`mma` non-carrier BC slots to Union fallback so every fleet has exactly 1 carrier (asserted by test); (4) tracked draw counts + sample SE in `fleet-count.mjs` and marked `cng` DN vs 4BC as a missed stalemate.

## Not run and not proved
- **Post-Review-2 code diff:** Repaired all 4 Review 2 findings and re-ran tests, lint, content check, and all 7 tables on HEAD; no 3rd API review was run (2-review limit reached).
- **Proof 7 partial red (outside allowed files; unrepaired per brief):** `gun-list.test.mjs:34` fails because its hardcoded allowlist `['gun-list.js', 'gun-list.mjs', 'gun-list.test.mjs']` flags `fleet-count.mjs` and `fleet-count.test.mjs`; `cooling.test.mjs:77` fails on `jsn-A-ship1` (`4` heat stops in 10 fights vs `<= 3`) after Part A lowered `jsn.level[0]` from `2.65` to `1.44`; `intel.test.mjs:10` fails (`intel-odds.js` 2/16 pairs old after Part A).
- **Passed on HEAD (`THREE_DIR` set, 0 skipped):** `fleet-count.test.mjs` (10/10, `10.3s` < `60s`), `strength.test.mjs` (10/10), `battle.test.mjs` (66/66), `tools/check.py --lint`, `scripts/check_content.py --all`; `fleet-count.mjs` all 7 tables (`257.9s` < `600s` on 4 cores).
